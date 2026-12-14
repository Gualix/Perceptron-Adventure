import { buildApiServer } from './app';
import { createMailAdapterFromConfig } from './auth/mailer';
import { assertSafeProductionConfig, parseApiConfig } from './config';
import { resolveServerDatabaseClient } from './db/client';

async function main(): Promise<void> {
  const config = parseApiConfig(process.env);
  assertSafeProductionConfig(config);
  if (config.nodeEnv === 'production' && config.allowInsecureHttpStaging) {
    console.warn(
      '[perceptron-api] WARNING: Running in temporary HTTP staging mode (ALLOW_INSECURE_HTTP_STAGING=true). Enable HTTPS and remove this flag before public launch.'
    );
  }
  const db = await resolveServerDatabaseClient(config);
  const mailer = createMailAdapterFromConfig(config);

  const server = buildApiServer({
    db,
    config,
    mailer,
    logger: config.nodeEnv !== 'test',
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`[perceptron-api] Received ${signal}, shutting down gracefully...`);
    await server.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  await server.listen({ host: config.host, port: config.port });
  const engineLabel = db.engine === 'pg' ? 'PostgreSQL' : 'PGlite';
  const storageMode =
    db.storageMode ?? (db.engine === 'pg' ? 'remote-postgres' : 'in-memory');
  console.log(
    `[perceptron-api] Listening on http://${config.host}:${config.port} (env=${config.nodeEnv}, engine=${engineLabel}, storage=${storageMode}, mail=${mailer.mode}, v${config.appVersion})`
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown startup error';
  console.error(`[perceptron-api] Fatal startup error: ${message}`);
  process.exit(1);
});
