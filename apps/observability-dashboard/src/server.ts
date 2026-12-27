import { existsSync, readFileSync, statSync } from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isValidEventEnvelope,
  type EventEnvelope,
  type IssueStatus,
} from '@worksuite-360/telemetry-core';
import { TelemetryStore } from './store.js';
import { renderDashboardHtml } from './ui.js';

const __serverDir = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_UI_DIST_DIR = path.resolve(__serverDir, '../../observability-dashboard-ui/dist');

const STATIC_MIME_TYPES: Record<string, string> = {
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
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function tryServeStaticUi(
  uiDistDir: string,
  pathname: string,
  res: ServerResponse,
): boolean {
  if (!existsSync(uiDistDir)) return false;

  const cleanPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const candidate = path.resolve(uiDistDir, cleanPath);
  if (!candidate.startsWith(uiDistDir + path.sep) && candidate !== uiDistDir) {
    return false;
  }

  let filePath = candidate;
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    // SPA fallback for non-API routes without file extension
    if (path.extname(cleanPath)) return false;
    const indexPath = path.join(uiDistDir, 'index.html');
    if (!existsSync(indexPath)) return false;
    filePath = indexPath;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = STATIC_MIME_TYPES[ext] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': contentType });
  res.end(readFileSync(filePath));
  return true;
}

export interface TelemetryServerOptions {
  host?: string;
  port?: number;
  dbPath?: string;
  apiKeys?: readonly string[];
  allowUnauthenticatedLocal?: boolean;
  maxBodyBytes?: number;
  uiDistDir?: string;
}

export interface RunningTelemetryServer {
  server: http.Server;
  store: TelemetryStore;
  host: string;
  port: number;
  endpoint: string;
  dashboardUrl: string;
  close(): Promise<void>;
}

function getLocalLanIp(): string {
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        return info.address;
      }
    }
  }
  return '127.0.0.1';
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const raw = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-api-key, authorization',
    'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
  });
  res.end(raw);
}

function readBody(req: IncomingMessage, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function isAuthorized(
  req: IncomingMessage,
  allowedKeys: Set<string>,
  allowUnauthenticatedLocal: boolean,
): boolean {
  if (allowedKeys.size === 0) return true;
  const headerKey = req.headers['x-api-key'];
  const authHeader = req.headers.authorization;
  const token =
    typeof headerKey === 'string'
      ? headerKey.trim()
      : typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

  if (token && allowedKeys.has(token)) return true;

  if (allowUnauthenticatedLocal) {
    const addr = req.socket.remoteAddress ?? '';
    if (addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1') {
      return !token;
    }
  }
  return false;
}

export async function createTelemetryServer(
  options: TelemetryServerOptions = {},
): Promise<RunningTelemetryServer> {
  const host = options.host ?? '0.0.0.0';
  const requestedPort = options.port ?? 4318;
  const maxBodyBytes = options.maxBodyBytes ?? 2 * 1024 * 1024;
  const allowedKeys = new Set((options.apiKeys ?? []).filter(Boolean));
  const store = new TelemetryStore(options.dbPath ?? ':memory:');
  const startedAt = Date.now();
  const displayHost = host === '0.0.0.0' ? getLocalLanIp() : host;
  const apiKeyHint = options.apiKeys?.[0] ?? 'dev-local-key';

  const uiDistDir = options.uiDistDir ?? DEFAULT_UI_DIST_DIR;

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        sendJson(res, 204, {});
        return;
      }

      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const pathname = url.pathname;

      if (
        req.method === 'GET' &&
        !pathname.startsWith('/api/') &&
        pathname !== '/health'
      ) {
        if (tryServeStaticUi(uiDistDir, pathname, res)) {
          return;
        }
        if (pathname === '/') {
          const addr = server.address();
          const actualPort = typeof addr === 'object' && addr ? addr.port : requestedPort;
          const html = renderDashboardHtml({
            hostDisplay: displayHost,
            port: actualPort,
            apiKeyHint,
          });
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
          res.end(html);
          return;
        }
      }

      if (req.method === 'GET' && pathname === '/health') {
        const summary = store.getSummary();
        sendJson(res, 200, {
          status: 'ok',
          uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
          events: summary.totalEvents,
          openIssues: summary.openIssues,
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/ingest/events') {
        if (!isAuthorized(req, allowedKeys, options.allowUnauthenticatedLocal ?? false)) {
          sendJson(res, 401, { accepted: 0, rejected: 0, errors: ['Invalid or missing API key'] });
          return;
        }

        const raw = await readBody(req, maxBodyBytes);
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          sendJson(res, 400, { accepted: 0, rejected: 0, errors: ['Invalid JSON body'] });
          return;
        }

        const list: unknown[] = Array.isArray((parsed as { events?: unknown[] })?.events)
          ? ((parsed as { events: unknown[] }).events)
          : [parsed];

        let accepted = 0;
        let rejected = 0;
        const errors: string[] = [];

        for (const item of list) {
          if (isValidEventEnvelope(item)) {
            store.ingestOne(item as EventEnvelope);
            accepted += 1;
          } else {
            rejected += 1;
            if (errors.length < 5) {
              errors.push('Invalid EventEnvelope shape');
            }
          }
        }

        sendJson(res, accepted > 0 ? 202 : 400, {
          accepted,
          rejected,
          ...(errors.length > 0 ? { errors } : {}),
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/summary') {
        sendJson(res, 200, store.getSummary());
        return;
      }

      if (req.method === 'GET' && pathname === '/api/projects') {
        sendJson(res, 200, store.listProjects());
        return;
      }

      if (req.method === 'GET' && pathname === '/api/issues') {
        const issues = store.listIssues({
          projectId: url.searchParams.get('projectId') ?? undefined,
          status: url.searchParams.get('status') ?? undefined,
          q: url.searchParams.get('q') ?? undefined,
          limit: Number(url.searchParams.get('limit') ?? '50'),
        });
        sendJson(res, 200, issues);
        return;
      }

      if (req.method === 'PATCH' && pathname.startsWith('/api/issues/')) {
        const fingerprint = decodeURIComponent(pathname.slice('/api/issues/'.length));
        const raw = await readBody(req, 16 * 1024);
        const body = JSON.parse(raw || '{}') as { status?: IssueStatus };
        if (!body.status || !['open', 'resolved', 'ignored'].includes(body.status)) {
          sendJson(res, 400, { error: 'status must be open | resolved | ignored' });
          return;
        }
        const ok = store.updateIssueStatus(fingerprint, body.status);
        sendJson(res, ok ? 200 : 404, { updated: ok, fingerprint, status: body.status });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/events') {
        const events = store.listEvents({
          kind: url.searchParams.get('kind') ?? undefined,
          projectId: url.searchParams.get('projectId') ?? undefined,
          limit: Number(url.searchParams.get('limit') ?? '50'),
        });
        sendJson(res, 200, events);
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(requestedPort, host, () => resolve());
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : requestedPort;

  return {
    server,
    store,
    host,
    port,
    endpoint: `http://${displayHost}:${port}/api/ingest/events`,
    dashboardUrl: `http://${displayHost}:${port}/`,
    async close() {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      store.close();
    },
  };
}
