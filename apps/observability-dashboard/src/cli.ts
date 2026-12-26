import path from 'node:path';
import { createTelemetryServer } from './server.js';

const host = process.env.HOST ?? '0.0.0.0';
const port = Number.parseInt(process.env.PORT ?? '4318', 10);
const dbPath =
  process.env.TELEMETRY_DB_PATH ??
  path.resolve(process.cwd(), 'data', 'telemetry.sqlite');
const apiKeys = (process.env.TELEMETRY_API_KEYS ?? 'dev-local-key')
  .split(',')
  .map((k) => k.trim())
  .filter(Boolean);

const running = await createTelemetryServer({
  host,
  port,
  dbPath,
  apiKeys,
  allowUnauthenticatedLocal: process.env.TELEMETRY_ALLOW_LOCAL === 'true',
});

console.log(`[Observability] Dashboard : ${running.dashboardUrl}`);
console.log(`[Observability] Ingest API: ${running.endpoint}`);
console.log(`[Observability] SQLite DB : ${dbPath}`);
console.log(`[Observability] API Keys  : ${apiKeys.join(', ')}`);

const shutdown = async () => {
  await running.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
