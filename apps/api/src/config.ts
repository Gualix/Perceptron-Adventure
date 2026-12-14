import { z } from 'zod';

export const DatabaseSslModeSchema = z.enum(['disable', 'require', 'verify-full']);
export type DatabaseSslMode = z.infer<typeof DatabaseSslModeSchema>;

export const MailProviderModeSchema = z.enum([
  'unconfigured',
  'dev-preview',
  'resend',
  'brevo',
]);
export type MailProviderMode = z.infer<typeof MailProviderModeSchema>;

const ApiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().min(1).default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_URL: z.string().url().optional(),
  CORS_ORIGIN: z
    .string()
    .url()
    .refine((value) => !value.endsWith('/'), {
      message: 'CORS_ORIGIN must not include a trailing slash.',
    })
    .default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_SSL: DatabaseSslModeSchema.optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  PGLITE_DATA_DIR: z.string().min(1).optional(),
  APP_VERSION: z.string().min(1).default('0.14.0-server-auth'),
  AUTH_ENCRYPTION_KEY: z.string().min(32).optional(),
  SESSION_COOKIE_NAME: z.string().min(3).max(64).default('perceptron_session'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  COOKIE_SAME_SITE: z.enum(['lax', 'none']).optional(),
  ALLOW_INSECURE_HTTP_STAGING: z.enum(['true', 'false']).optional(),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(3).max(500).default(20),
  TELEMETRY_RATE_LIMIT_MAX: z.coerce.number().int().min(3).max(500).default(30),
  ADMIN_RATE_LIMIT_MAX: z.coerce.number().int().min(5).max(500).default(60),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  ADMIN_EMAIL: z.string().trim().email().max(254).optional(),
  MAIL_PROVIDER: MailProviderModeSchema.optional(),
  MAIL_API_KEY: z.string().min(1).optional(),
  MAIL_FROM: z.string().trim().min(3).max(254).optional(),
});

export interface ApiConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly host: string;
  readonly port: number;
  readonly appUrl: string;
  readonly corsOrigin: string;
  readonly allowedOrigins: readonly string[];
  readonly databaseUrl: string | undefined;
  readonly ignoredPreviewDockerDatabaseUrl: boolean;
  readonly databaseSsl: DatabaseSslMode;
  readonly databasePoolMax: number;
  readonly pgliteDataDir: string | undefined;
  readonly appVersion: string;
  readonly authEncryptionKey: string;
  readonly sessionCookieName: string;
  readonly sessionTtlHours: number;
  readonly cookieSecure: boolean;
  readonly cookieSameSite: 'lax' | 'none';
  readonly allowInsecureHttpStaging: boolean;
  readonly authRateLimitMax: number;
  readonly telemetryRateLimitMax: number;
  readonly adminRateLimitMax: number;
  readonly googleClientId: string | undefined;
  readonly googleClientSecret: string | undefined;
  readonly adminEmail: string | undefined;
  readonly mailProvider: MailProviderMode;
  readonly mailApiKey: string | undefined;
  readonly mailFrom: string;
}

const DEV_PLACEHOLDER_PATTERNS: readonly RegExp[] = [
  /CHANGE_ME/i,
  /LOCAL_DEV_ONLY/i,
  /\bperceptron_dev\b/i,
];

const DEV_ONLY_FALLBACK_ENCRYPTION_KEY =
  'LOCAL_DEV_ONLY_EPHEMERAL_MFA_KEY_DO_NOT_USE_IN_PRODUCTION_32B';

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

const UNCONFIGURED_ENV_PLACEHOLDER = /^(?:MY_|YOUR_|CHANGE_ME|REPLACE_ME|TODO_)/i;

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) {
    return true;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed === 'undefined' || trimmed === 'null') {
    return true;
  }
  return UNCONFIGURED_ENV_PLACEHOLDER.test(trimmed);
}

function sanitizeDevOptional(
  value: string | undefined,
  isDev: boolean
): string | undefined {
  if (!value || value.trim().length === 0) {
    return undefined;
  }
  if (isDev && isPlaceholderValue(value)) {
    return undefined;
  }
  return value.trim();
}

export function isPreviewSandboxEnvironment(
  env: Record<string, string | undefined>
): boolean {
  if (typeof env.APPLET_ID === 'string' && env.APPLET_ID.trim().length > 0) {
    return true;
  }
  const appUrl = env.APP_URL?.trim().toLowerCase() ?? '';
  return /^https:\/\/ais-(?:dev|pre)-[^/]+\.run\.app(?:\/|$)/.test(appUrl);
}

function isDockerComposeDevTemplateUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.hostname.toLowerCase() === 'postgres' &&
      parsed.pathname.toLowerCase() === '/perceptron_dev'
    );
  } catch {
    return false;
  }
}

export function parseApiConfig(
  env: Record<string, string | undefined> = process.env
): ApiConfig {
  const rawNodeEnv = env.NODE_ENV?.trim();
  const isDev = rawNodeEnv !== 'production' && rawNodeEnv !== 'test';
  const isPreviewSandbox = isDev && isPreviewSandboxEnvironment(env);

  const rawDatabaseSsl = sanitizeDevOptional(env.DATABASE_SSL, isDev);
  const safeDatabaseSsl =
    isDev &&
    rawDatabaseSsl !== undefined &&
    !DatabaseSslModeSchema.safeParse(rawDatabaseSsl).success
      ? undefined
      : rawDatabaseSsl;

  const rawAuthKey = sanitizeDevOptional(env.AUTH_ENCRYPTION_KEY, isDev);
  const safeAuthKey =
    isDev && rawAuthKey !== undefined && rawAuthKey.length < 32 ? undefined : rawAuthKey;

  const trimmedDatabaseUrl = env.DATABASE_URL?.trim();
  const isUnconfiguredDbPlaceholder =
    isPreviewSandbox &&
    trimmedDatabaseUrl !== undefined &&
    (isPlaceholderValue(trimmedDatabaseUrl) ||
      /CHANGE_ME|LOCAL_DEV_ONLY/i.test(trimmedDatabaseUrl) ||
      isDockerComposeDevTemplateUrl(trimmedDatabaseUrl));
  const safeDatabaseUrl =
    trimmedDatabaseUrl &&
    trimmedDatabaseUrl.length > 0 &&
    trimmedDatabaseUrl !== 'undefined' &&
    trimmedDatabaseUrl !== 'null' &&
    !isUnconfiguredDbPlaceholder
      ? trimmedDatabaseUrl
      : undefined;

  const rawMailProvider = sanitizeDevOptional(env.MAIL_PROVIDER, isDev);
  const safeMailProvider =
    isDev &&
    rawMailProvider !== undefined &&
    !MailProviderModeSchema.safeParse(rawMailProvider).success
      ? undefined
      : rawMailProvider;

  const rawCookieSecure = sanitizeDevOptional(env.COOKIE_SECURE, isDev);
  const safeCookieSecure =
    isDev &&
    rawCookieSecure !== undefined &&
    rawCookieSecure !== 'true' &&
    rawCookieSecure !== 'false'
      ? undefined
      : rawCookieSecure;

  const rawCookieSameSite = sanitizeDevOptional(env.COOKIE_SAME_SITE, isDev);
  const safeCookieSameSite =
    isDev &&
    rawCookieSameSite !== undefined &&
    rawCookieSameSite !== 'lax' &&
    rawCookieSameSite !== 'none'
      ? undefined
      : rawCookieSameSite;

  const rawAllowInsecureHttp = sanitizeDevOptional(
    env.ALLOW_INSECURE_HTTP_STAGING,
    isDev
  );
  const safeAllowInsecureHttp =
    rawAllowInsecureHttp === 'true' || rawAllowInsecureHttp === 'false'
      ? rawAllowInsecureHttp
      : undefined;

  const rawAdminEmail = sanitizeDevOptional(env.ADMIN_EMAIL, isDev);
  const safeAdminEmail =
    isDev && rawAdminEmail !== undefined && !rawAdminEmail.includes('@')
      ? undefined
      : rawAdminEmail;

  const rawAppUrl = sanitizeDevOptional(env.APP_URL, isDev);
  const safeAppUrl =
    rawAppUrl && (!isDev || /^https?:\/\//i.test(rawAppUrl))
      ? stripTrailingSlash(rawAppUrl)
      : undefined;

  const rawCorsOrigin = sanitizeDevOptional(env.CORS_ORIGIN, isDev);
  const safeCorsOrigin =
    rawCorsOrigin && (!isDev || /^https?:\/\//i.test(rawCorsOrigin))
      ? stripTrailingSlash(rawCorsOrigin)
      : undefined;

  const parsed = ApiEnvSchema.parse({
    NODE_ENV: rawNodeEnv || undefined,
    API_HOST: sanitizeDevOptional(env.API_HOST, isDev),
    API_PORT: sanitizeDevOptional(env.API_PORT, isDev),
    APP_URL: safeAppUrl,
    CORS_ORIGIN: safeCorsOrigin,
    DATABASE_URL: safeDatabaseUrl,
    DATABASE_SSL: safeDatabaseSsl,
    DATABASE_POOL_MAX: sanitizeDevOptional(env.DATABASE_POOL_MAX, isDev),
    PGLITE_DATA_DIR: sanitizeDevOptional(env.PGLITE_DATA_DIR, isDev),
    APP_VERSION: sanitizeDevOptional(env.APP_VERSION, isDev),
    AUTH_ENCRYPTION_KEY: safeAuthKey,
    SESSION_COOKIE_NAME: sanitizeDevOptional(env.SESSION_COOKIE_NAME, isDev),
    SESSION_TTL_HOURS: sanitizeDevOptional(env.SESSION_TTL_HOURS, isDev),
    COOKIE_SECURE: safeCookieSecure,
    COOKIE_SAME_SITE: safeCookieSameSite,
    ALLOW_INSECURE_HTTP_STAGING: safeAllowInsecureHttp,
    AUTH_RATE_LIMIT_MAX: sanitizeDevOptional(env.AUTH_RATE_LIMIT_MAX, isDev),
    TELEMETRY_RATE_LIMIT_MAX: sanitizeDevOptional(env.TELEMETRY_RATE_LIMIT_MAX, isDev),
    ADMIN_RATE_LIMIT_MAX: sanitizeDevOptional(env.ADMIN_RATE_LIMIT_MAX, isDev),
    GOOGLE_CLIENT_ID: sanitizeDevOptional(env.GOOGLE_CLIENT_ID, isDev),
    GOOGLE_CLIENT_SECRET: sanitizeDevOptional(env.GOOGLE_CLIENT_SECRET, isDev),
    ADMIN_EMAIL: safeAdminEmail,
    MAIL_PROVIDER: safeMailProvider,
    MAIL_API_KEY: sanitizeDevOptional(env.MAIL_API_KEY, isDev),
    MAIL_FROM: sanitizeDevOptional(env.MAIL_FROM, isDev),
  });

  const appUrl = stripTrailingSlash(parsed.APP_URL ?? parsed.CORS_ORIGIN);
  const appOrigin = new URL(appUrl).origin;
  const corsOrigin = stripTrailingSlash(parsed.CORS_ORIGIN);
  const allowedOriginSet = new Set<string>([corsOrigin, appOrigin]);
  const allowedOrigins = Array.from(allowedOriginSet);

  const allowInsecureHttpStaging = parsed.ALLOW_INSECURE_HTTP_STAGING === 'true';
  const isHttpsPreview = Boolean(parsed.APP_URL?.startsWith('https://'));
  const defaultSsl: DatabaseSslMode =
    parsed.NODE_ENV === 'production' ? 'require' : 'disable';
  const cookieSecure =
    parsed.COOKIE_SECURE !== undefined
      ? parsed.COOKIE_SECURE === 'true'
      : (parsed.NODE_ENV === 'production' && !allowInsecureHttpStaging) || isHttpsPreview;
  const cookieSameSite: 'lax' | 'none' =
    parsed.COOKIE_SAME_SITE ?? (isHttpsPreview && cookieSecure ? 'none' : 'lax');

  const authEncryptionKey =
    parsed.AUTH_ENCRYPTION_KEY ??
    (parsed.NODE_ENV === 'production' ? '' : DEV_ONLY_FALLBACK_ENCRYPTION_KEY);

  const resolvedMailProvider: MailProviderMode =
    parsed.MAIL_PROVIDER ??
    (parsed.MAIL_API_KEY
      ? 'resend'
      : parsed.NODE_ENV === 'development'
        ? 'dev-preview'
        : 'unconfigured');

  return {
    nodeEnv: parsed.NODE_ENV,
    host: parsed.API_HOST,
    port: parsed.API_PORT,
    appUrl,
    corsOrigin,
    allowedOrigins,
    databaseUrl: parsed.DATABASE_URL,
    ignoredPreviewDockerDatabaseUrl: Boolean(isUnconfiguredDbPlaceholder),
    databaseSsl: parsed.DATABASE_SSL ?? defaultSsl,
    databasePoolMax: parsed.DATABASE_POOL_MAX,
    pgliteDataDir: parsed.PGLITE_DATA_DIR,
    appVersion: parsed.APP_VERSION,
    authEncryptionKey,
    sessionCookieName: parsed.SESSION_COOKIE_NAME,
    sessionTtlHours: parsed.SESSION_TTL_HOURS,
    cookieSecure,
    cookieSameSite,
    allowInsecureHttpStaging,
    authRateLimitMax: parsed.AUTH_RATE_LIMIT_MAX,
    telemetryRateLimitMax: parsed.TELEMETRY_RATE_LIMIT_MAX,
    adminRateLimitMax: parsed.ADMIN_RATE_LIMIT_MAX,
    googleClientId: parsed.GOOGLE_CLIENT_ID,
    googleClientSecret: parsed.GOOGLE_CLIENT_SECRET,
    adminEmail: parsed.ADMIN_EMAIL ? parsed.ADMIN_EMAIL.trim().toLowerCase() : undefined,
    mailProvider: resolvedMailProvider,
    mailApiKey: parsed.MAIL_API_KEY,
    mailFrom: parsed.MAIL_FROM ?? 'PERCEPTRON <no-reply@perceptron.local>',
  };
}

export function assertSafeProductionConfig(config: ApiConfig): void {
  if (config.nodeEnv !== 'production') {
    return;
  }
  if (!config.allowInsecureHttpStaging) {
    if (!config.corsOrigin.startsWith('https://')) {
      throw new Error('Production CORS_ORIGIN must use https://.');
    }
    if (!config.cookieSecure) {
      throw new Error('Production COOKIE_SECURE must be true.');
    }
  }
  if (
    !config.authEncryptionKey ||
    config.authEncryptionKey.length < 32 ||
    DEV_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(config.authEncryptionKey))
  ) {
    throw new Error(
      'Production AUTH_ENCRYPTION_KEY must be a unique secret of at least 32 characters.'
    );
  }
  if (
    config.databaseUrl &&
    DEV_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(config.databaseUrl!))
  ) {
    throw new Error(
      'Production DATABASE_URL must not reuse development credentials or placeholder database names.'
    );
  }
}

export function requireDatabaseUrl(config: ApiConfig): string {
  if (!config.databaseUrl) {
    throw new Error(
      'DATABASE_URL is required to connect to PostgreSQL. Configure it in your server environment.'
    );
  }
  assertSafeProductionConfig(config);
  return config.databaseUrl;
}
