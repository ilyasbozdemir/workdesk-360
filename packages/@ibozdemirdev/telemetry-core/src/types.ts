export type Environment = 'production' | 'staging' | 'development';
export type EventKind = 'database' | 'error' | 'performance' | 'analytics';
export type ErrorSeverity = 'fatal' | 'error' | 'warning' | 'info';
export type IssueStatus = 'open' | 'resolved' | 'ignored';
export type ProcessType = 'main' | 'renderer' | 'utility' | 'node';

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface EventContext {
  projectId: string;
  environment: Environment;
  timestamp: string;
  release?: string;
  processType?: ProcessType;
  host?: {
    hostname?: string;
    platform?: string;
    arch?: string;
    osRelease?: string;
    nodeVersion?: string;
    electronVersion?: string;
  };
  tags?: Record<string, string>;
  extra?: Record<string, JsonValue>;
}

export interface EventEnvelope<T extends JsonValue = JsonValue> {
  id: string;
  kind: EventKind;
  context: EventContext;
  payload: T;
}

export interface EventSink {
  publish(event: EventEnvelope): Promise<void>;
}

export interface MonitoringModule {
  readonly name: string;
  start(): Promise<void>;
  stop(): Promise<void>;
}

// Errors
export interface StackFrame {
  filename: string;
  functionName?: string;
  line?: number;
  column?: number;
}

export interface ErrorEventPayload {
  [key: string]: JsonValue | undefined;
  name: string;
  message: string;
  fingerprint: string;
  frames: StackFrame[] & JsonValue;
  severity: ErrorSeverity;
  stack?: string | null;
  handled?: boolean;
}

export interface ErrorEvent {
  context: EventContext;
  name: string;
  message: string;
  fingerprint: string;
  frames: StackFrame[];
  severity: ErrorSeverity;
  stack?: string;
  handled?: boolean;
}

export interface ErrorCaptureOptions {
  includeStackTrace?: boolean;
  maskedFields?: string[];
}

// Performance
export type PerformanceCategory = 'http' | 'database' | 'ipc' | 'job' | 'ui';

export interface PerformanceEvent {
  context: EventContext;
  operation: string;
  category: PerformanceCategory;
  durationMs: number;
  traceId?: string;
  status?: 'ok' | 'error';
  metadata?: Record<string, JsonValue>;
}

export interface PerformanceMonitorOptions {
  slowThresholdMs: number;
  sampleRate: number;
}

// Database
export type DatabaseOperation = 'INSERT' | 'UPDATE' | 'DELETE' | 'QUERY';

export interface FieldChange {
  field: string;
  before: JsonValue;
  after: JsonValue;
}

export interface DatabaseChangeEvent {
  context: EventContext;
  operation: DatabaseOperation;
  table: string;
  recordId: string;
  changedFields: FieldChange[];
  durationMs?: number;
}

export interface DatabaseMonitorOptions {
  includedTables?: string[];
  excludedFields?: string[];
}

// Analytics
export interface AnalyticsEvent {
  context: EventContext;
  name: string;
  category: string;
  properties: Record<string, JsonValue>;
}

export interface EventAggregation {
  category: string;
  count: number;
  periodStart: string;
  periodEnd: string;
}

// Client / Transport
export interface ClientOptions {
  endpoint: string;
  apiKey: string;
  timeoutMs?: number;
  batchSize?: number;
  flushIntervalMs?: number;
  maxQueueSize?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  headers?: Record<string, string>;
  onError?: (error: unknown) => void;
}

export interface DeliveryResult {
  accepted: number;
  rejected: number;
  status?: number;
  errors?: string[];
}

export interface EventTransport {
  send(events: readonly EventEnvelope[]): Promise<DeliveryResult>;
  flush(): Promise<void>;
}

// Dashboard read models
export interface TelemetryProject {
  projectId: string;
  eventCount: number;
  errorCount: number;
  openIssueCount: number;
  lastSeenAt: string;
}

export interface IssueSummary {
  fingerprint: string;
  projectId: string;
  name: string;
  message: string;
  severity: ErrorSeverity;
  status: IssueStatus;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  release?: string;
  environment?: Environment;
  lastFrames: StackFrame[];
  lastStack?: string;
}

export interface DashboardSummary {
  totalEvents: number;
  openIssues: number;
  resolvedIssues: number;
  errorEvents: number;
  performanceEvents: number;
  databaseEvents: number;
  analyticsEvents: number;
  avgDurationMs: number;
  activeProjects: number;
  byKind: Record<EventKind, number>;
}
