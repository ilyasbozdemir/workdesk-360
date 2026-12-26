import { describe, expect, it } from 'vitest';
import { createTelemetryServer } from './server.js';
import {
  computeErrorFingerprint,
  parseStackTrace,
  sanitizeValue,
} from '@worksuite-360/telemetry-core';
import { HttpEventTransport } from '../../../packages/telemetry-client/dist/index.js';
import { TelemetryNodeClient } from '../../../packages/telemetry-node/dist/index.js';

describe('Telemetry end-to-end (core + client + node SDK + ingest server)', () => {
  it('sanitizes sensitive fields and parses V8 stack traces', () => {
    const masked = sanitizeValue({
      user: 'ali',
      password: '123',
      tcKimlik: '11111111111',
      nested: { apiKey: 'abc', ok: true },
    });
    expect(masked).toEqual({
      user: 'ali',
      password: '[REDACTED]',
      tcKimlik: '[REDACTED]',
      nested: { apiKey: '[REDACTED]', ok: true },
    });

    const frames = parseStackTrace(
      'Error: boom\n    at doWork (D:\\app\\index.ts:12:5)\n    at D:\\app\\main.ts:4:1',
    );
    expect(frames).toHaveLength(2);
    expect(frames[0]).toEqual({
      functionName: 'doWork',
      filename: 'D:\\app\\index.ts',
      line: 12,
      column: 5,
    });

    const fp1 = computeErrorFingerprint({
      projectId: 'temin360-desktop',
      name: 'Error',
      message: 'Row 123456 failed for 123e4567-e89b-12d3-a456-426614174000',
      frames,
    });
    const fp2 = computeErrorFingerprint({
      projectId: 'temin360-desktop',
      name: 'Error',
      message: 'Row 999999 failed for 00000000-0000-0000-0000-000000000000',
      frames,
    });
    expect(fp1).toBe(fp2);
  });

  it('delivers errors, performance, DB changes and Electron IPC events over real HTTP', async () => {
    const running = await createTelemetryServer({
      host: '127.0.0.1',
      port: 0,
      dbPath: ':memory:',
      apiKeys: ['test-key-1'],
    });

    try {
      const endpoint = `http://127.0.0.1:${running.port}/api/ingest/events`;

      // 1. Unauthorized request must be rejected with 401
      const badTransport = new HttpEventTransport({
        endpoint,
        apiKey: 'wrong-key',
        maxRetries: 0,
      });
      const rejected = await badTransport.send([
        {
          id: 'evt-bad',
          kind: 'analytics',
          context: {
            projectId: 'temin360-desktop',
            environment: 'development',
            timestamp: new Date().toISOString(),
          },
          payload: { name: 'x', category: 'y', properties: {} },
        },
      ]);
      expect(rejected.accepted).toBe(0);
      expect(rejected.status).toBe(401);

      // 2. Real Node/Electron SDK with HttpEventTransport
      const transport = new HttpEventTransport({
        endpoint,
        apiKey: 'test-key-1',
        batchSize: 50,
        flushIntervalMs: 60_000,
      });
      const sdk = new TelemetryNodeClient({
        projectId: 'temin360-desktop',
        environment: 'production',
        release: '1.0.0-rc.122',
        sink: transport,
        captureUncaughtExceptions: false,
        captureUnhandledRejections: false,
      });

      await sdk.start();

      // Capture same logical error twice -> grouped into 1 issue with count = 2
      const err1 = new Error('SQLite busy for record 12345');
      const err2 = new Error('SQLite busy for record 67890');
      err1.stack = 'Error: SQLite busy\n    at query (D:\\temin\\db.ts:44:7)';
      err2.stack = 'Error: SQLite busy\n    at query (D:\\temin\\db.ts:44:7)';

      await sdk.captureException(err1, { extra: { password: 'secret', page: 'ihale' } });
      await sdk.captureException(err2);
      await sdk.capturePerformance({
        operation: 'pdf.generate',
        category: 'job',
        durationMs: 142.5,
      });
      await sdk.captureDatabaseChange({
        operation: 'UPDATE',
        table: 'DATA_IhaleDosya',
        recordId: '42',
        changedFields: [{ field: 'tckn', before: '11111111111', after: '22222222222' }],
        durationMs: 4.2,
      });

      // Simulated Electron IPC bridge from renderer
      let ipcHandler: ((event: unknown, payload: unknown) => unknown) | null = null;
      sdk.attachElectronIpc({
        handle(_channel, fn) {
          ipcHandler = fn;
        },
      });
      expect(ipcHandler).not.toBeNull();
      await ipcHandler!(null, {
        kind: 'error',
        name: 'RendererTypeError',
        message: 'Cannot read property of undefined',
        severity: 'error',
      });

      await sdk.stop();

      // 3. Assert server stored, masked and grouped everything properly
      const sumRes = await fetch(`http://127.0.0.1:${running.port}/api/summary`);
      const summary = (await sumRes.json()) as Record<string, number>;
      expect(summary.totalEvents).toBe(5);
      expect(summary.errorEvents).toBe(3);
      expect(summary.performanceEvents).toBe(1);
      expect(summary.databaseEvents).toBe(1);
      expect(summary.openIssues).toBe(2);
      expect(summary.avgDurationMs).toBe(142.5);

      const issuesRes = await fetch(`http://127.0.0.1:${running.port}/api/issues`);
      const issues = (await issuesRes.json()) as Array<{
        fingerprint: string;
        name: string;
        count: number;
        status: string;
      }>;
      const sqliteIssue = issues.find((i) => i.name === 'Error');
      expect(sqliteIssue).toBeDefined();
      expect(sqliteIssue?.count).toBe(2);

      // 4. Triage: mark resolved
      const patchRes = await fetch(
        `http://127.0.0.1:${running.port}/api/issues/${encodeURIComponent(sqliteIssue!.fingerprint)}`,
        {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ status: 'resolved' }),
        },
      );
      expect(patchRes.status).toBe(200);

      // 5. Verify dashboard HTML renders
      const htmlRes = await fetch(`http://127.0.0.1:${running.port}/`);
      const html = await htmlRes.text();
      expect(htmlRes.status).toBe(200);
      expect(html).toContain('WorkDesk 360 Observability');

      // 6. Verify sensitive fields were masked before reaching server
      const dbEventsRes = await fetch(`http://127.0.0.1:${running.port}/api/events?kind=database`);
      const dbEvents = (await dbEventsRes.json()) as Array<{
        payload: { changedFields: Array<{ before: string; after: string }> };
      }>;
      expect(dbEvents[0].payload.changedFields[0].before).toBe('[REDACTED]');
    } finally {
      await running.close();
    }
  });
});
