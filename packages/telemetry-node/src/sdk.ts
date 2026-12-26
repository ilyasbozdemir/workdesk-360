import os from 'node:os';
import {
  DEFAULT_MASKED_FIELDS,
  computeErrorFingerprint,
  createEventId,
  parseStackTrace,
  sanitizeValue,
  type DatabaseOperation,
  type Environment,
  type ErrorSeverity,
  type EventContext,
  type EventEnvelope,
  type EventSink,
  type FieldChange,
  type JsonValue,
  type MonitoringModule,
  type PerformanceCategory,
  type ProcessType,
} from '@worksuite-360/telemetry-core';
import { HttpEventTransport } from '@worksuite-360/telemetry-client';

export interface NodeSdkOptions {
  projectId: string;
  environment?: Environment;
  release?: string;
  sink: EventSink;
  modules?: readonly MonitoringModule[];
  processType?: ProcessType;
  maskedFields?: readonly string[];
  captureUncaughtExceptions?: boolean;
  captureUnhandledRejections?: boolean;
  defaultTags?: Record<string, string>;
  beforeSend?: (event: EventEnvelope) => EventEnvelope | null;
  onInternalError?: (error: unknown) => void;
}

export interface CaptureExtra {
  severity?: ErrorSeverity;
  handled?: boolean;
  processType?: ProcessType;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

export interface ElectronAppLike {
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  removeListener?(event: string, listener: (...args: unknown[]) => void): unknown;
  getVersion?: () => string;
}

export interface ElectronIpcMainLike {
  handle(channel: string, listener: (event: unknown, payload: unknown) => unknown): unknown;
  on?(channel: string, listener: (event: unknown, payload: unknown) => void): unknown;
}

export interface TelemetryRendererPayload {
  kind: 'error' | 'message' | 'performance' | 'analytics';
  name?: string;
  message?: string;
  stack?: string;
  severity?: ErrorSeverity;
  operation?: string;
  category?: string;
  durationMs?: number;
  properties?: Record<string, unknown>;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

function buildHostMetadata(): EventContext['host'] {
  return {
    hostname: os.hostname(),
    platform: process.platform,
    arch: process.arch,
    osRelease: os.release(),
    nodeVersion: process.versions.node,
    electronVersion: process.versions.electron,
  };
}

function coerceError(value: unknown): Error {
  if (value instanceof Error) return value;
  if (typeof value === 'string') return new Error(value);
  try {
    return new Error(JSON.stringify(value));
  } catch {
    return new Error(String(value));
  }
}

export class TelemetryNodeClient {
  private readonly projectId: string;
  private readonly environment: Environment;
  private readonly release?: string;
  private readonly sink: EventSink;
  private readonly modules: readonly MonitoringModule[];
  private readonly processType: ProcessType;
  private readonly maskedFields: readonly string[];
  private readonly defaultTags: Record<string, string>;
  private readonly beforeSend?: (event: EventEnvelope) => EventEnvelope | null;
  private readonly onInternalError?: (error: unknown) => void;
  private readonly captureUncaughtExceptions: boolean;
  private readonly captureUnhandledRejections: boolean;
  private readonly hostMeta: EventContext['host'];

  private started = false;
  private uncaughtHandler: ((error: Error) => void) | null = null;
  private rejectionHandler: ((reason: unknown) => void) | null = null;

  constructor(options: NodeSdkOptions) {
    this.projectId = options.projectId;
    this.environment = options.environment ?? (process.env.NODE_ENV === 'production' ? 'production' : 'development');
    this.release = options.release;
    this.sink = options.sink;
    this.modules = options.modules ?? [];
    this.processType = options.processType ?? (process.versions.electron ? 'main' : 'node');
    this.maskedFields = options.maskedFields ?? DEFAULT_MASKED_FIELDS;
    this.defaultTags = options.defaultTags ?? {};
    this.beforeSend = options.beforeSend;
    this.onInternalError = options.onInternalError;
    this.captureUncaughtExceptions = options.captureUncaughtExceptions ?? true;
    this.captureUnhandledRejections = options.captureUnhandledRejections ?? true;
    this.hostMeta = buildHostMetadata();
  }

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    if (typeof (this.sink as unknown as { start?: () => void }).start === 'function') {
      (this.sink as unknown as { start: () => void }).start();
    }

    if (this.captureUncaughtExceptions) {
      this.uncaughtHandler = (err: Error) => {
        void this.captureException(err, { severity: 'fatal', handled: false });
        void this.flush();
      };
      process.on('uncaughtException', this.uncaughtHandler);
    }

    if (this.captureUnhandledRejections) {
      this.rejectionHandler = (reason: unknown) => {
        void this.captureException(reason, { severity: 'error', handled: false });
      };
      process.on('unhandledRejection', this.rejectionHandler);
    }

    for (const mod of this.modules) {
      try {
        await mod.start();
      } catch (err) {
        this.onInternalError?.(err);
      }
    }
  }

  async flush(): Promise<void> {
    if (typeof (this.sink as unknown as { flush?: () => Promise<void> }).flush === 'function') {
      try {
        await (this.sink as unknown as { flush: () => Promise<void> }).flush();
      } catch (err) {
        this.onInternalError?.(err);
      }
    }
  }

  async stop(): Promise<void> {
    if (!this.started) return;
    this.started = false;

    if (this.uncaughtHandler) {
      process.removeListener('uncaughtException', this.uncaughtHandler);
      this.uncaughtHandler = null;
    }

    if (this.rejectionHandler) {
      process.removeListener('unhandledRejection', this.rejectionHandler);
      this.rejectionHandler = null;
    }

    for (const mod of this.modules) {
      try {
        await mod.stop();
      } catch (err) {
        this.onInternalError?.(err);
      }
    }

    if (typeof (this.sink as unknown as { stop?: () => Promise<void> }).stop === 'function') {
      try {
        await (this.sink as unknown as { stop: () => Promise<void> }).stop();
      } catch (err) {
        this.onInternalError?.(err);
      }
    } else {
      await this.flush();
    }
  }

  private buildContext(extra?: CaptureExtra): EventContext {
    const sanitizedExtra = extra?.extra
      ? (sanitizeValue(extra.extra, this.maskedFields) as Record<string, JsonValue>)
      : undefined;

    return {
      projectId: this.projectId,
      environment: this.environment,
      timestamp: new Date().toISOString(),
      release: this.release,
      processType: extra?.processType ?? this.processType,
      host: this.hostMeta,
      tags: { ...this.defaultTags, ...(extra?.tags ?? {}) },
      extra: sanitizedExtra,
    };
  }

  private async emit(envelope: EventEnvelope): Promise<void> {
    try {
      const finalEnvelope = this.beforeSend ? this.beforeSend(envelope) : envelope;
      if (!finalEnvelope) return;
      await this.sink.publish(finalEnvelope);
    } catch (err) {
      this.onInternalError?.(err);
    }
  }

  async captureException(errorInput: unknown, extra?: CaptureExtra): Promise<string> {
    const err = coerceError(errorInput);
    const frames = parseStackTrace(err.stack);
    const fingerprint = computeErrorFingerprint({
      projectId: this.projectId,
      name: err.name || 'Error',
      message: err.message || 'Unknown error',
      frames,
    });

    const id = createEventId();
    await this.emit({
      id,
      kind: 'error',
      context: this.buildContext(extra),
      payload: {
        name: err.name || 'Error',
        message: err.message || 'Unknown error',
        fingerprint,
        frames: frames as unknown as JsonValue,
        stack: err.stack ?? null,
        severity: extra?.severity ?? 'error',
        handled: extra?.handled ?? true,
      },
    });
    return id;
  }

  async captureMessage(message: string, severity: ErrorSeverity = 'info', extra?: CaptureExtra): Promise<string> {
    const fingerprint = computeErrorFingerprint({
      projectId: this.projectId,
      name: 'Message',
      message,
      frames: [],
    });
    const id = createEventId();
    await this.emit({
      id,
      kind: 'error',
      context: this.buildContext(extra),
      payload: {
        name: 'Message',
        message,
        fingerprint,
        frames: [],
        stack: null,
        severity,
        handled: true,
      },
    });
    return id;
  }

  async capturePerformance(input: {
    operation: string;
    category: PerformanceCategory;
    durationMs: number;
    traceId?: string;
    status?: 'ok' | 'error';
    metadata?: Record<string, unknown>;
    tags?: Record<string, string>;
  }): Promise<string> {
    const id = createEventId();
    await this.emit({
      id,
      kind: 'performance',
      context: this.buildContext({ tags: input.tags }),
      payload: {
        operation: input.operation,
        category: input.category,
        durationMs: Math.round(input.durationMs * 100) / 100,
        traceId: input.traceId ?? null,
        status: input.status ?? 'ok',
        metadata: input.metadata
          ? (sanitizeValue(input.metadata, this.maskedFields) as Record<string, JsonValue>)
          : null,
      },
    });
    return id;
  }

  async captureDatabaseChange(input: {
    operation: DatabaseOperation;
    table: string;
    recordId: string;
    changedFields?: FieldChange[];
    durationMs?: number;
  }): Promise<string> {
    const id = createEventId();
    const normalizedMask = this.maskedFields.map((m) => m.toLowerCase());
    const safeFields = (input.changedFields ?? []).map((f) => {
      const lower = f.field.toLowerCase();
      const shouldMask = normalizedMask.some((m) => lower === m || lower.includes(m));
      return {
        field: f.field,
        before: shouldMask ? '[REDACTED]' : sanitizeValue(f.before, this.maskedFields),
        after: shouldMask ? '[REDACTED]' : sanitizeValue(f.after, this.maskedFields),
      };
    });

    await this.emit({
      id,
      kind: 'database',
      context: this.buildContext(),
      payload: {
        operation: input.operation,
        table: input.table,
        recordId: input.recordId,
        changedFields: safeFields as unknown as JsonValue,
        durationMs: input.durationMs ?? null,
      },
    });
    return id;
  }

  async captureAnalytics(input: {
    name: string;
    category?: string;
    properties?: Record<string, unknown>;
    tags?: Record<string, string>;
  }): Promise<string> {
    const id = createEventId();
    await this.emit({
      id,
      kind: 'analytics',
      context: this.buildContext({ tags: input.tags }),
      payload: {
        name: input.name,
        category: input.category ?? 'app',
        properties: input.properties
          ? (sanitizeValue(input.properties, this.maskedFields) as Record<string, JsonValue>)
          : {},
      },
    });
    return id;
  }

  async measureAsync<T>(
    operation: string,
    category: PerformanceCategory,
    fn: () => Promise<T>,
  ): Promise<T> {
    const start = performance.now();
    try {
      const result = await fn();
      void this.capturePerformance({
        operation,
        category,
        durationMs: performance.now() - start,
        status: 'ok',
      });
      return result;
    } catch (err) {
      void this.capturePerformance({
        operation,
        category,
        durationMs: performance.now() - start,
        status: 'error',
      });
      void this.captureException(err, { tags: { operation, category } });
      throw err;
    }
  }

  /**
   * Hooks Electron crash events safely (keeps working in tray/background "stay" mode).
   */
  attachElectronHandlers(electronApp: ElectronAppLike): () => void {
    const onRenderGone = (_event: unknown, _webContents: unknown, details: unknown) => {
      const d = (details ?? {}) as { reason?: string; exitCode?: number };
      void this.captureMessage(
        `Renderer process gone: ${d.reason ?? 'unknown'} (exitCode=${d.exitCode ?? 'n/a'})`,
        'fatal',
        { processType: 'renderer', extra: { details: d } },
      );
      void this.flush();
    };

    const onChildGone = (_event: unknown, details: unknown) => {
      const d = (details ?? {}) as { type?: string; reason?: string; exitCode?: number };
      void this.captureMessage(
        `Child process gone: ${d.type ?? 'unknown'} / ${d.reason ?? 'unknown'} (exitCode=${d.exitCode ?? 'n/a'})`,
        'error',
        { processType: 'utility', extra: { details: d } },
      );
    };

    electronApp.on('render-process-gone', onRenderGone);
    electronApp.on('child-process-gone', onChildGone);

    return () => {
      electronApp.removeListener?.('render-process-gone', onRenderGone);
      electronApp.removeListener?.('child-process-gone', onChildGone);
    };
  }

  /**
   * Bridges renderer process errors/events into the Main process SDK over IPC.
   * Renderer never touches API keys or remote IPs directly.
   */
  attachElectronIpc(ipcMain: ElectronIpcMainLike, channel = 'telemetry:capture'): void {
    ipcMain.handle(channel, async (_event, rawPayload) => {
      if (!rawPayload || typeof rawPayload !== 'object') {
        return { accepted: false };
      }
      const payload = rawPayload as TelemetryRendererPayload;

      if (payload.kind === 'error') {
        const err = new Error(payload.message ?? 'Renderer error');
        err.name = payload.name ?? 'RendererError';
        if (payload.stack) err.stack = payload.stack;
        const id = await this.captureException(err, {
          severity: payload.severity ?? 'error',
          processType: 'renderer',
          tags: payload.tags,
          extra: payload.extra,
        });
        return { accepted: true, id };
      }

      if (payload.kind === 'message') {
        const id = await this.captureMessage(payload.message ?? '', payload.severity ?? 'info', {
          processType: 'renderer',
          tags: payload.tags,
          extra: payload.extra,
        });
        return { accepted: true, id };
      }

      if (payload.kind === 'performance' && payload.operation && typeof payload.durationMs === 'number') {
        const id = await this.capturePerformance({
          operation: payload.operation,
          category: (payload.category as PerformanceCategory) ?? 'ui',
          durationMs: payload.durationMs,
          tags: payload.tags,
          metadata: payload.extra,
        });
        return { accepted: true, id };
      }

      if (payload.kind === 'analytics' && payload.name) {
        const id = await this.captureAnalytics({
          name: payload.name,
          category: payload.category ?? 'ui',
          properties: payload.properties,
          tags: payload.tags,
        });
        return { accepted: true, id };
      }

      return { accepted: false };
    });
  }
}

export interface InitTelemetryOptions extends Omit<NodeSdkOptions, 'sink'> {
  endpoint?: string;
  apiKey?: string;
  sink?: EventSink;
  batchSize?: number;
  flushIntervalMs?: number;
  timeoutMs?: number;
}

let activeClient: TelemetryNodeClient | null = null;

export function createNodeSdk(options: NodeSdkOptions): TelemetryNodeClient {
  return new TelemetryNodeClient(options);
}

export async function initTelemetry(options: InitTelemetryOptions): Promise<TelemetryNodeClient> {
  const sink =
    options.sink ??
    new HttpEventTransport({
      endpoint: options.endpoint ?? 'http://127.0.0.1:4318/api/ingest/events',
      apiKey: options.apiKey ?? 'dev-local-key',
      batchSize: options.batchSize,
      flushIntervalMs: options.flushIntervalMs,
      timeoutMs: options.timeoutMs,
      onError: options.onInternalError,
    });

  const client = new TelemetryNodeClient({
    ...options,
    sink,
  });

  await client.start();
  activeClient = client;
  return client;
}

export function getTelemetryClient(): TelemetryNodeClient | null {
  return activeClient;
}
