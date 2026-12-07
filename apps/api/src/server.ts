import { buildApiServer } from './app';
import { parseApiConfig, requireDatabaseUrl } from './config';
import { createPgDatabaseClient } from './db/client';

async function main(): Promise<void> {
  const config = parseApiConfig(process.env);
  const databaseUrl = requireDatabaseUrl(config);
  const db = createPgDatabaseClient(databaseUrl, {
    sslMode: config.databaseSsl,
    maxConnections: config.databasePoolMax,
  });

  const server = buildApiServer({
    db,
    config,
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
  console.log(
    `[perceptron-api] Listening on http://${config.host}:${config.port} (v${config.appVersion})`
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown startup error';
  console.error(`[perceptron-api] Fatal startup error: ${message}`);
  process.exit(1);
});
