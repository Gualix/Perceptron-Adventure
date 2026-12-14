import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { buildApiServer } from './apps/api/src/app';
import { createMailAdapterFromConfig } from './apps/api/src/auth/mailer';
import { assertSafeProductionConfig, parseApiConfig } from './apps/api/src/config';
import { resolveServerDatabaseClient } from './apps/api/src/db/client';
import { runMigrations, runSeeds } from './apps/api/src/db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function loadDotEnvIfPresent(): void {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) {
    return;
  }
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    if (!key || process.env[key] !== undefined) {
      continue;
    }
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function isBackendPath(rawUrl: string | undefined): boolean {
  if (!rawUrl) {
    return false;
  }
  const pathname = rawUrl.split('?')[0] ?? '/';
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/auth/callback' ||
    pathname === '/auth/callback/'
  );
}

function serveStaticDist(req: http.IncomingMessage, res: http.ServerResponse): void {
  const rawPath = (req.url ?? '/').split('?')[0] ?? '/';
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }

  const candidate = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const resolved = path.resolve(DIST_DIR, candidate);
  const safeWithinDist = resolved === DIST_DIR || resolved.startsWith(`${DIST_DIR}${path.sep}`);

  let filePath: string | null = null;
  if (safeWithinDist && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    filePath = resolved;
  } else {
    const fallback = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(fallback)) {
      filePath = fallback;
    }
  }

  if (!filePath) {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (filePath.endsWith('index.html')) {
    res.setHeader('Cache-Control', 'no-cache');
  } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
  fs.createReadStream(filePath).pipe(res);
}

async function startUnifiedServer(): Promise<void> {
  loadDotEnvIfPresent();

  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const port =
    nodeEnv === 'production'
      ? Number(process.env.APP_PORT ?? process.env.PORT ?? 3000)
      : Number(process.env.APP_PORT ?? 3000);
  const host = '0.0.0.0';

  const config = parseApiConfig({
    ...process.env,
    NODE_ENV: nodeEnv,
  });

  if (config.nodeEnv === 'production') {
    assertSafeProductionConfig(config);
  }

  if (config.ignoredPreviewDockerDatabaseUrl) {
    console.warn(
      '[perceptron] Preview sandbox detected: ignoring provisional Docker Compose DATABASE_URL template and using persistent PGlite.'
    );
  }

  const db = await resolveServerDatabaseClient(config);
  const engineLabel = db.engine === 'pg' ? 'PostgreSQL' : 'PGlite';
  const storageMode =
    db.storageMode ?? (db.engine === 'pg' ? 'remote-postgres' : 'in-memory');
  const migrationResult = await runMigrations(db, MIGRATIONS_DIR);
  await runSeeds(db, SEEDS_DIR);

  const mailer = createMailAdapterFromConfig(config);
  const fastifyApp = buildApiServer({
    db,
    config,
    mailer,
    logger: false,
  });
  await fastifyApp.ready();

  let viteServer: Awaited<ReturnType<typeof import('vite').createServer>> | null = null;
  if (config.nodeEnv !== 'production') {
    const { createServer } = await import('vite');
    viteServer = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        allowedHosts: true,
      },
      appType: 'spa',
    });
  }

  const httpServer = http.createServer((req, res) => {
    if (isBackendPath(req.url)) {
      fastifyApp.server.emit('request', req, res);
      return;
    }

    if (viteServer) {
      viteServer.middlewares(req, res, () => {
        res.statusCode = 404;
        res.end('Not Found');
      });
      return;
    }

    serveStaticDist(req, res);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`[perceptron] Received ${signal}, shutting down gracefully...`);
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    if (viteServer) {
      await viteServer.close();
    }
    await fastifyApp.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(port, host, () => resolve());
  });

  console.log(
    `[perceptron] Unified server running on http://${host}:${port} (env=${config.nodeEnv}, engine=${engineLabel}, storage=${storageMode}, migrations=${migrationResult.totalApplied}, mail=${mailer.mode})`
  );
}

startUnifiedServer().catch((error: unknown) => {
  const rawMessage = error instanceof Error ? error.message : 'Unknown startup error';
  const sanitized = rawMessage.replace(/postgres(?:ql)?:\/\/\S+/gi, '[REDACTED_URL]');
  console.error(`[perceptron] Fatal startup error: ${sanitized}`);
  process.exit(1);
});
