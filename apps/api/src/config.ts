import { z } from 'zod';

export const DatabaseSslModeSchema = z.enum(['disable', 'require', 'verify-full']);
export type DatabaseSslMode = z.infer<typeof DatabaseSslModeSchema>;

const ApiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().min(1).default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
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
  APP_VERSION: z.string().min(1).default('0.13.0-e13'),
  AUTH_ENCRYPTION_KEY: z.string().min(32).optional(),
  SESSION_COOKIE_NAME: z.string().min(3).max(64).default('perceptron_session'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(3).max(500).default(20),
  TELEMETRY_RATE_LIMIT_MAX: z.coerce.number().int().min(3).max(500).default(30),
  ADMIN_RATE_LIMIT_MAX: z.coerce.number().int().min(5).max(500).default(60),
});

export interface ApiConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly host: string;
  readonly port: number;
  readonly corsOrigin: string;
  readonly databaseUrl: string | undefined;
  readonly databaseSsl: DatabaseSslMode;
  readonly databasePoolMax: number;
  readonly appVersion: string;
  readonly authEncryptionKey: string;
  readonly sessionCookieName: string;
  readonly sessionTtlHours: number;
  readonly cookieSecure: boolean;
  readonly authRateLimitMax: number;
  readonly telemetryRateLimitMax: number;
  readonly adminRateLimitMax: number;
}

const DEV_PLACEHOLDER_PATTERNS: readonly RegExp[] = [
  /CHANGE_ME/i,
  /LOCAL_DEV_ONLY/i,
  /\bperceptron_dev\b/i,
];

const DEV_ONLY_FALLBACK_ENCRYPTION_KEY =
  'LOCAL_DEV_ONLY_EPHEMERAL_MFA_KEY_DO_NOT_USE_IN_PRODUCTION_32B';

export function parseApiConfig(
  env: Record<string, string | undefined> = process.env
): ApiConfig {
  const parsed = ApiEnvSchema.parse({
    NODE_ENV: env.NODE_ENV || undefined,
    API_HOST: env.API_HOST || undefined,
    API_PORT: env.API_PORT || undefined,
    CORS_ORIGIN: env.CORS_ORIGIN || undefined,
    DATABASE_URL: env.DATABASE_URL || undefined,
    DATABASE_SSL: env.DATABASE_SSL || undefined,
    DATABASE_POOL_MAX: env.DATABASE_POOL_MAX || undefined,
    APP_VERSION: env.APP_VERSION || undefined,
    AUTH_ENCRYPTION_KEY: env.AUTH_ENCRYPTION_KEY || undefined,
    SESSION_COOKIE_NAME: env.SESSION_COOKIE_NAME || undefined,
    SESSION_TTL_HOURS: env.SESSION_TTL_HOURS || undefined,
    COOKIE_SECURE: env.COOKIE_SECURE || undefined,
    AUTH_RATE_LIMIT_MAX: env.AUTH_RATE_LIMIT_MAX || undefined,
    TELEMETRY_RATE_LIMIT_MAX: env.TELEMETRY_RATE_LIMIT_MAX || undefined,
    ADMIN_RATE_LIMIT_MAX: env.ADMIN_RATE_LIMIT_MAX || undefined,
  });

  const defaultSsl: DatabaseSslMode =
    parsed.NODE_ENV === 'production' ? 'require' : 'disable';
  const cookieSecure =
    parsed.COOKIE_SECURE !== undefined
      ? parsed.COOKIE_SECURE === 'true'
      : parsed.NODE_ENV === 'production';

  const authEncryptionKey =
    parsed.AUTH_ENCRYPTION_KEY ??
    (parsed.NODE_ENV === 'production' ? '' : DEV_ONLY_FALLBACK_ENCRYPTION_KEY);

  return {
    nodeEnv: parsed.NODE_ENV,
    host: parsed.API_HOST,
    port: parsed.API_PORT,
    corsOrigin: parsed.CORS_ORIGIN,
    databaseUrl: parsed.DATABASE_URL,
    databaseSsl: parsed.DATABASE_SSL ?? defaultSsl,
    databasePoolMax: parsed.DATABASE_POOL_MAX,
    appVersion: parsed.APP_VERSION,
    authEncryptionKey,
    sessionCookieName: parsed.SESSION_COOKIE_NAME,
    sessionTtlHours: parsed.SESSION_TTL_HOURS,
    cookieSecure,
    authRateLimitMax: parsed.AUTH_RATE_LIMIT_MAX,
    telemetryRateLimitMax: parsed.TELEMETRY_RATE_LIMIT_MAX,
    adminRateLimitMax: parsed.ADMIN_RATE_LIMIT_MAX,
  };
}

export function assertSafeProductionConfig(config: ApiConfig): void {
  if (config.nodeEnv !== 'production') {
    return;
  }
  if (!config.corsOrigin.startsWith('https://')) {
    throw new Error('Production CORS_ORIGIN must use https://.');
  }
  if (!config.cookieSecure) {
    throw new Error('Production COOKIE_SECURE must be true.');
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
