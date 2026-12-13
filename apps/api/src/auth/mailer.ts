import type { ApiConfig } from '../config';

/**
 * Pluggable MailDeliveryAdapter for recovery and email verification (PLAN_MAESTRO §8 & §9).
 * Supports Resend HTTP API, Brevo HTTP API, memory adapter (tests), and development-only preview fallback.
 * Never logs raw tokens in production and never invents third-party credentials.
 */

export interface OutgoingMailMessage {
  readonly kind: 'password_reset' | 'email_verify';
  readonly toEmail: string;
  readonly username: string;
  readonly token: string;
  readonly expiresAtIso: string;
}

export interface MailDeliveryResult {
  readonly devPreviewToken?: string;
  readonly devPreviewUrl?: string;
}

export interface MailDeliveryAdapter {
  readonly mode: 'memory-test' | 'dev-preview' | 'resend' | 'brevo' | 'unconfigured';
  send(message: OutgoingMailMessage): Promise<MailDeliveryResult | void>;
}

export interface MemoryMailAdapter extends MailDeliveryAdapter {
  readonly mode: 'memory-test';
  readonly messages: OutgoingMailMessage[];
  clear(): void;
}

export function buildActionLink(appUrl: string, message: OutgoingMailMessage): string {
  const base = appUrl.replace(/\/+$/, '');
  const param = message.kind === 'password_reset' ? 'resetToken' : 'verifyEmailToken';
  return `${base}/?${param}=${encodeURIComponent(message.token)}`;
}

function buildMailCopy(appUrl: string, message: OutgoingMailMessage) {
  const actionUrl = buildActionLink(appUrl, message);
  const safeUsername = message.username.replace(/[<>]/g, '');
  if (message.kind === 'password_reset') {
    return {
      subject: 'PERCEPTRON — Recuperación de contraseña',
      actionUrl,
      text: [
        `Hola ${safeUsername},`,
        '',
        'Recibimos una solicitud para restablecer la contraseña de tu cuenta de PERCEPTRON.',
        `Abre este enlace seguro (válido hasta ${message.expiresAtIso}):`,
        actionUrl,
        '',
        'Si no realizaste esta solicitud, puedes ignorar este correo.',
      ].join('\n'),
      html: `<p>Hola <strong>${safeUsername}</strong>,</p><p>Recibimos una solicitud para restablecer tu contraseña en PERCEPTRON.</p><p><a href="${actionUrl}">Restablecer contraseña</a></p><p>Válido hasta ${message.expiresAtIso}. Si no solicitaste este cambio, ignora este correo.</p>`,
    };
  }
  return {
    subject: 'PERCEPTRON — Verificación de correo electrónico',
    actionUrl,
    text: [
      `Hola ${safeUsername},`,
      '',
      'Confirma tu correo electrónico para proteger tu cuenta de PERCEPTRON.',
      `Abre este enlace seguro (válido hasta ${message.expiresAtIso}):`,
      actionUrl,
    ].join('\n'),
    html: `<p>Hola <strong>${safeUsername}</strong>,</p><p>Confirma tu correo electrónico en PERCEPTRON:</p><p><a href="${actionUrl}">Verificar correo</a></p><p>Válido hasta ${message.expiresAtIso}.</p>`,
  };
}

export function createMemoryMailAdapter(): MemoryMailAdapter {
  const messages: OutgoingMailMessage[] = [];
  return {
    mode: 'memory-test',
    messages,
    async send(message: OutgoingMailMessage): Promise<void> {
      messages.push(message);
    },
    clear(): void {
      messages.length = 0;
    },
  };
}

export function createUnconfiguredMailAdapter(): MailDeliveryAdapter {
  return {
    mode: 'unconfigured',
    async send(_message: OutgoingMailMessage): Promise<void> {
      // Intentionally does not log raw tokens or invent external endpoints.
    },
  };
}

export function createDevPreviewMailAdapter(appUrl: string): MailDeliveryAdapter {
  return {
    mode: 'dev-preview',
    async send(message: OutgoingMailMessage): Promise<MailDeliveryResult> {
      return {
        devPreviewToken: message.token,
        devPreviewUrl: buildActionLink(appUrl, message),
      };
    },
  };
}

export function createResendMailAdapter(options: {
  readonly apiKey: string;
  readonly from: string;
  readonly appUrl: string;
  readonly fetchImpl?: typeof fetch;
}): MailDeliveryAdapter {
  const fetchFn = options.fetchImpl ?? fetch;
  return {
    mode: 'resend',
    async send(message: OutgoingMailMessage): Promise<void> {
      const copy = buildMailCopy(options.appUrl, message);
      const response = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: options.from,
          to: [message.toEmail],
          subject: copy.subject,
          text: copy.text,
          html: copy.html,
        }),
      });
      if (!response.ok) {
        throw new Error(`Resend mail delivery failed with HTTP ${response.status}.`);
      }
    },
  };
}

function parseFromHeader(from: string): {
  readonly name: string;
  readonly email: string;
} {
  const match = /^(.+?)\s*<([^>]+)>$/.exec(from.trim());
  if (match && match[1] && match[2]) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: 'PERCEPTRON', email: from.trim() };
}

export function createBrevoMailAdapter(options: {
  readonly apiKey: string;
  readonly from: string;
  readonly appUrl: string;
  readonly fetchImpl?: typeof fetch;
}): MailDeliveryAdapter {
  const fetchFn = options.fetchImpl ?? fetch;
  const sender = parseFromHeader(options.from);
  return {
    mode: 'brevo',
    async send(message: OutgoingMailMessage): Promise<void> {
      const copy = buildMailCopy(options.appUrl, message);
      const response = await fetchFn('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': options.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender,
          to: [{ email: message.toEmail, name: message.username }],
          subject: copy.subject,
          textContent: copy.text,
          htmlContent: copy.html,
        }),
      });
      if (!response.ok) {
        throw new Error(`Brevo mail delivery failed with HTTP ${response.status}.`);
      }
    },
  };
}

export function createMailAdapterFromConfig(
  config: ApiConfig,
  fetchImpl?: typeof fetch
): MailDeliveryAdapter {
  if (config.mailProvider === 'resend' && config.mailApiKey) {
    return createResendMailAdapter({
      apiKey: config.mailApiKey,
      from: config.mailFrom,
      appUrl: config.appUrl,
      fetchImpl,
    });
  }
  if (config.mailProvider === 'brevo' && config.mailApiKey) {
    return createBrevoMailAdapter({
      apiKey: config.mailApiKey,
      from: config.mailFrom,
      appUrl: config.appUrl,
      fetchImpl,
    });
  }
  if (config.nodeEnv === 'development' && config.mailProvider === 'dev-preview') {
    return createDevPreviewMailAdapter(config.appUrl);
  }
  return createUnconfiguredMailAdapter();
}
