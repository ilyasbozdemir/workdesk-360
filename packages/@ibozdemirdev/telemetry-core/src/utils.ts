import { createHash, randomUUID } from 'node:crypto';
import type { EventEnvelope, EventKind, JsonValue, StackFrame } from './types.js';

export const DEFAULT_MASKED_FIELDS = [
  'password',
  'parola',
  'sifre',
  'secret',
  'token',
  'apikey',
  'api_key',
  'authorization',
  'cookie',
  'session',
  'tckimlik',
  'tc_kimlik',
  'tckn',
  'iban',
] as const;

export function createEventId(): string {
  return randomUUID();
}

export function normalizeErrorMessage(message: string): string {
  return message
    .trim()
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    .replace(/\b0x[0-9a-f]+\b/gi, '<hex>')
    .replace(/[A-Za-z]:\\[^\s'"]+/g, '<path>')
    .replace(/\b\d{4,}\b/g, '<num>')
    .replace(/\s+/g, ' ')
    .slice(0, 240);
}

const V8_FRAME_WITH_FN = /^\s*at\s+(?:async\s+)?(.+?)\s+\((.+):(\d+):(\d+)\)\s*$/;
const V8_FRAME_NO_FN = /^\s*at\s+(?:async\s+)?(.+):(\d+):(\d+)\s*$/;

export function parseStackTrace(stack?: string, maxFrames = 30): StackFrame[] {
  if (!stack || typeof stack !== 'string') return [];

  const frames: StackFrame[] = [];
  const lines = stack.split(/\r?\n/);

  for (const line of lines) {
    if (frames.length >= maxFrames) break;

    const withFn = V8_FRAME_WITH_FN.exec(line);
    if (withFn) {
      frames.push({
        functionName: withFn[1].trim(),
        filename: withFn[2].trim(),
        line: Number.parseInt(withFn[3], 10),
        column: Number.parseInt(withFn[4], 10),
      });
      continue;
    }

    const noFn = V8_FRAME_NO_FN.exec(line);
    if (noFn) {
      frames.push({
        filename: noFn[1].trim(),
        line: Number.parseInt(noFn[2], 10),
        column: Number.parseInt(noFn[3], 10),
      });
    }
  }

  return frames;
}

export function computeErrorFingerprint(input: {
  projectId: string;
  name: string;
  message: string;
  frames?: readonly StackFrame[];
}): string {
  const topFrame = input.frames?.[0];
  const frameKey = topFrame
    ? `${topFrame.filename}:${topFrame.functionName ?? ''}:${topFrame.line ?? 0}`
    : 'no-frame';
  const normalizedMsg = normalizeErrorMessage(input.message);
  const raw = `${input.projectId}|${input.name}|${normalizedMsg}|${frameKey}`;
  return createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

export function sanitizeValue(
  value: unknown,
  maskedFields: readonly string[] = DEFAULT_MASKED_FIELDS,
  depth = 0,
): JsonValue {
  if (depth > 8) return '[Truncated]';
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'bigint') return value.toString();

  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => sanitizeValue(item, maskedFields, depth + 1));
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack ?? null,
    };
  }

  if (typeof value === 'object') {
    const normalizedMask = new Set(maskedFields.map((f) => f.toLowerCase()));
    const out: Record<string, JsonValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      const shouldMask =
        normalizedMask.has(lower) ||
        Array.from(normalizedMask).some((m) => lower.includes(m));
      out[k] = shouldMask ? '[REDACTED]' : sanitizeValue(v, maskedFields, depth + 1);
    }
    return out;
  }

  return String(value);
}

const VALID_KINDS = new Set<EventKind>(['database', 'error', 'performance', 'analytics']);

export function isValidEventEnvelope(input: unknown): input is EventEnvelope {
  if (!input || typeof input !== 'object') return false;
  const candidate = input as Partial<EventEnvelope>;
  if (typeof candidate.id !== 'string' || candidate.id.trim().length === 0) return false;
  if (!candidate.kind || !VALID_KINDS.has(candidate.kind)) return false;
  if (!candidate.context || typeof candidate.context !== 'object') return false;
  if (typeof candidate.context.projectId !== 'string' || !candidate.context.projectId.trim()) {
    return false;
  }
  if (typeof candidate.context.timestamp !== 'string' || !candidate.context.timestamp.trim()) {
    return false;
  }
  if (candidate.payload === undefined || candidate.payload === null || typeof candidate.payload !== 'object') {
    return false;
  }
  return true;
}
