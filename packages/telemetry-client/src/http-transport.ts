import type {
  ClientOptions,
  DeliveryResult,
  EventEnvelope,
  EventSink,
  EventTransport,
} from '@worksuite-360/telemetry-core';

const DEFAULT_TIMEOUT_MS = 5_000;
const DEFAULT_BATCH_SIZE = 20;
const DEFAULT_FLUSH_INTERVAL_MS = 5_000;
const DEFAULT_MAX_QUEUE_SIZE = 500;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_BASE_DELAY_MS = 250;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

export class HttpEventTransport implements EventTransport, EventSink {
  private readonly endpoint: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly batchSize: number;
  private readonly flushIntervalMs: number;
  private readonly maxQueueSize: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly extraHeaders: Record<string, string>;
  private readonly onError?: (error: unknown) => void;

  private queue: EventEnvelope[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private flushing: Promise<void> | null = null;
  private droppedCount = 0;

  constructor(options: ClientOptions) {
    this.endpoint = options.endpoint.trim();
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.batchSize = Math.max(1, options.batchSize ?? DEFAULT_BATCH_SIZE);
    this.flushIntervalMs = Math.max(500, options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS);
    this.maxQueueSize = Math.max(10, options.maxQueueSize ?? DEFAULT_MAX_QUEUE_SIZE);
    this.maxRetries = Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES);
    this.retryBaseDelayMs = Math.max(50, options.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS);
    this.extraHeaders = options.headers ?? {};
    this.onError = options.onError;
  }

  get queueLength(): number {
    return this.queue.length;
  }

  get totalDropped(): number {
    return this.droppedCount;
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.flush();
    }, this.flushIntervalMs);
    // Do not prevent Node/Electron from exiting when only telemetry timer remains
    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    await this.flush();
  }

  async publish(event: EventEnvelope): Promise<void> {
    if (this.queue.length >= this.maxQueueSize) {
      this.queue.shift();
      this.droppedCount += 1;
    }
    this.queue.push(event);

    if (this.queue.length >= this.batchSize) {
      void this.flush();
    }
  }

  async send(events: readonly EventEnvelope[]): Promise<DeliveryResult> {
    if (events.length === 0) {
      return { accepted: 0, rejected: 0 };
    }

    let attempt = 0;
    let lastError: unknown;

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const response = await fetch(this.endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': this.apiKey,
            ...this.extraHeaders,
          },
          body: JSON.stringify({ events }),
          signal: controller.signal,
        });

        clearTimeout(timeoutHandle);

        if (response.ok) {
          let body: Partial<DeliveryResult> = {};
          try {
            body = (await response.json()) as Partial<DeliveryResult>;
          } catch {
            // Empty or non-JSON 2xx response
          }
          return {
            accepted: typeof body.accepted === 'number' ? body.accepted : events.length,
            rejected: typeof body.rejected === 'number' ? body.rejected : 0,
            status: response.status,
            errors: body.errors,
          };
        }

        if (!isRetryableStatus(response.status)) {
          const text = await response.text().catch(() => '');
          const err = new Error(`Telemetry ingest rejected (${response.status}): ${text}`);
          this.onError?.(err);
          return {
            accepted: 0,
            rejected: events.length,
            status: response.status,
            errors: [err.message],
          };
        }

        lastError = new Error(`Telemetry ingest transient error (${response.status})`);
      } catch (err) {
        clearTimeout(timeoutHandle);
        lastError = err;
      }

      attempt += 1;
      if (attempt <= this.maxRetries) {
        const delay = this.retryBaseDelayMs * Math.pow(2, attempt - 1);
        await sleep(delay);
      }
    }

    this.onError?.(lastError);
    return {
      accepted: 0,
      rejected: events.length,
      errors: [lastError instanceof Error ? lastError.message : String(lastError)],
    };
  }

  async flush(): Promise<void> {
    if (this.flushing) {
      await this.flushing;
      return;
    }
    if (this.queue.length === 0) return;

    this.flushing = this.drainQueue().finally(() => {
      this.flushing = null;
    });

    await this.flushing;
  }

  private async drainQueue(): Promise<void> {
    while (this.queue.length > 0) {
      const batch = this.queue.splice(0, this.batchSize);
      const result = await this.send(batch);

      // Re-queue on transient/network failure (no 4xx status) so offline events aren't lost
      if (result.accepted === 0 && (!result.status || isRetryableStatus(result.status))) {
        const available = this.maxQueueSize - this.queue.length;
        if (available > 0) {
          this.queue.unshift(...batch.slice(0, available));
        }
        const lost = Math.max(0, batch.length - available);
        if (lost > 0) this.droppedCount += lost;
        break;
      }
    }
  }
}

/**
 * Combines multiple sinks so an Electron app can simultaneously
 * write locally (embedded dashboard / SQLite) AND forward to a remote IP.
 */
export class MultiEventSink implements EventSink {
  private readonly sinks: EventSink[];
  private readonly onError?: (error: unknown) => void;

  constructor(sinks: readonly EventSink[], onError?: (error: unknown) => void) {
    this.sinks = [...sinks];
    this.onError = onError;
  }

  async publish(event: EventEnvelope): Promise<void> {
    await Promise.all(
      this.sinks.map(async (sink) => {
        try {
          await sink.publish(event);
        } catch (err) {
          this.onError?.(err);
        }
      }),
    );
  }
}
