import crypto from 'node:crypto';
import type { ApiConfig } from '../config';
import { constantTimeEqual } from './crypto';

export const OAUTH_NONCE_COOKIE_NAME = 'oauth_state_nonce';
const OAUTH_STATE_TTL_MS = 10 * 60_000;
const OAUTH_STATE_MAX_ENTRIES = 500;

interface PendingOAuthState {
  readonly nonceHash: string;
  readonly codeVerifier: string;
  readonly expiresAt: number;
}

export interface GoogleUserProfile {
  readonly subject: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly displayName: string;
}

const globalStateContainer = globalThis as typeof globalThis & {
  __perceptronGoogleOAuthStates?: Map<string, PendingOAuthState>;
};

function getStateStore(): Map<string, PendingOAuthState> {
  if (!globalStateContainer.__perceptronGoogleOAuthStates) {
    globalStateContainer.__perceptronGoogleOAuthStates = new Map<
      string,
      PendingOAuthState
    >();
  }
  return globalStateContainer.__perceptronGoogleOAuthStates;
}

function pruneExpiredStates(store: Map<string, PendingOAuthState>): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.expiresAt <= now) {
      store.delete(key);
    }
  }
  if (store.size > OAUTH_STATE_MAX_ENTRIES) {
    const excess = store.size - OAUTH_STATE_MAX_ENTRIES;
    let removed = 0;
    for (const key of store.keys()) {
      store.delete(key);
      removed += 1;
      if (removed >= excess) {
        break;
      }
    }
  }
}

function sha256Base64Url(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('base64url');
}

export function isGoogleOAuthConfigured(config: ApiConfig): boolean {
  return Boolean(config.googleClientId && config.googleClientSecret);
}

export function getGoogleRedirectUri(config: ApiConfig): string {
  const baseUrl = config.appUrl.replace(/\/+$/, '');
  return `${baseUrl}/auth/callback`;
}

export function createGoogleOAuthRequest(config: ApiConfig): {
  readonly url: string;
  readonly state: string;
  readonly nonceCookieValue: string;
} {
  if (!config.googleClientId || !config.googleClientSecret) {
    throw new Error('Google OAuth is not configured on the server.');
  }

  const store = getStateStore();
  pruneExpiredStates(store);

  const state = crypto.randomBytes(24).toString('base64url');
  const nonceCookieValue = crypto.randomBytes(24).toString('base64url');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = sha256Base64Url(codeVerifier);

  store.set(state, {
    nonceHash: sha256Base64Url(nonceCookieValue),
    codeVerifier,
    expiresAt: Date.now() + OAUTH_STATE_TTL_MS,
  });

  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: getGoogleRedirectUri(config),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  return {
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    state,
    nonceCookieValue,
  };
}

export function consumeGoogleOAuthState(
  state: string | undefined,
  nonceCookieValue: string | undefined
): { readonly ok: true; readonly codeVerifier: string } | { readonly ok: false } {
  if (!state || !nonceCookieValue) {
    return { ok: false };
  }
  const store = getStateStore();
  pruneExpiredStates(store);
  const entry = store.get(state);
  if (!entry) {
    return { ok: false };
  }
  store.delete(state);
  if (entry.expiresAt <= Date.now()) {
    return { ok: false };
  }
  const providedNonceHash = sha256Base64Url(nonceCookieValue);
  if (!constantTimeEqual(providedNonceHash, entry.nonceHash)) {
    return { ok: false };
  }
  return { ok: true, codeVerifier: entry.codeVerifier };
}

export type GoogleCodeExchangeFn = (options: {
  readonly config: ApiConfig;
  readonly code: string;
  readonly codeVerifier: string;
}) => Promise<GoogleUserProfile>;

export async function exchangeGoogleAuthorizationCode(
  options: {
    readonly config: ApiConfig;
    readonly code: string;
    readonly codeVerifier: string;
  },
  fetchImpl: typeof fetch = fetch
): Promise<GoogleUserProfile> {
  const { config, code, codeVerifier } = options;
  if (!config.googleClientId || !config.googleClientSecret) {
    throw new Error('Google OAuth credentials are missing.');
  }

  const tokenBody = new URLSearchParams({
    code,
    client_id: config.googleClientId,
    client_secret: config.googleClientSecret,
    redirect_uri: getGoogleRedirectUri(config),
    grant_type: 'authorization_code',
    code_verifier: codeVerifier,
  });

  const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenBody.toString(),
  });
  if (!tokenRes.ok) {
    throw new Error(`Google token exchange failed with status ${tokenRes.status}.`);
  }

  const tokenJson = (await tokenRes.json()) as {
    readonly access_token?: unknown;
  };
  if (typeof tokenJson.access_token !== 'string' || tokenJson.access_token.length < 8) {
    throw new Error('Google token response did not include an access token.');
  }

  const userinfoRes = await fetchImpl(
    'https://openidconnect.googleapis.com/v1/userinfo',
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: 'application/json',
      },
    }
  );
  if (!userinfoRes.ok) {
    throw new Error(`Google userinfo request failed with status ${userinfoRes.status}.`);
  }

  const profileJson = (await userinfoRes.json()) as {
    readonly sub?: unknown;
    readonly email?: unknown;
    readonly email_verified?: unknown;
    readonly name?: unknown;
  };

  if (typeof profileJson.sub !== 'string' || profileJson.sub.length < 3) {
    throw new Error('Google userinfo missing subject.');
  }
  if (typeof profileJson.email !== 'string' || !profileJson.email.includes('@')) {
    throw new Error('Google userinfo missing email.');
  }

  return {
    subject: profileJson.sub,
    email: profileJson.email.trim().toLowerCase(),
    emailVerified: profileJson.email_verified === true,
    displayName:
      typeof profileJson.name === 'string' && profileJson.name.trim().length > 0
        ? profileJson.name.trim().slice(0, 60)
        : (profileJson.email.split('@')[0] ?? 'Explorador'),
  };
}

export function renderOAuthCallbackHtml(
  result: { readonly ok: true } | { readonly ok: false; readonly errorCode: string }
): string {
  const payload = result.ok
    ? JSON.stringify({ type: 'OAUTH_AUTH_SUCCESS' })
    : JSON.stringify({ type: 'OAUTH_AUTH_ERROR', error: result.errorCode });

  const statusText = result.ok
    ? 'Autenticación completada. Esta ventana se cerrará automáticamente.'
    : 'No se pudo completar el inicio de sesión con Google. Puedes cerrar esta ventana.';

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>PERCEPTRON — Google Auth</title>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; padding: 24px; text-align: center; }
      p { max-width: 360px; line-height: 1.5; font-size: 14px; }
    </style>
  </head>
  <body>
    <p>${statusText}</p>
    <script>
      (function () {
        var msg = ${payload};
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(msg, window.location.origin);
          }
        } catch (_) {}
        window.close();
      })();
    </script>
  </body>
</html>`;
}
