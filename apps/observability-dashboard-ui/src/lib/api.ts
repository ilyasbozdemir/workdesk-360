export type EventKind = 'error' | 'performance' | 'database' | 'analytics';
export type ErrorSeverity = 'fatal' | 'error' | 'warning' | 'info' | 'debug';
export type IssueStatus = 'open' | 'resolved' | 'ignored';

export interface StackFrame {
  functionName?: string;
  fileName?: string;
  lineNumber?: number;
  columnNumber?: number;
  inApp?: boolean;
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
  environment?: string;
  lastFrames: StackFrame[];
  lastStack?: string;
}

export interface StoredEventRow {
  id: string;
  kind: EventKind;
  projectId: string;
  environment: string;
  release: string | null;
  processType: string | null;
  timestamp: string;
  receivedAt: string;
  context: Record<string, unknown>;
  payload: Record<string, unknown>;
}

export interface HealthResponse {
  status: string;
  uptimeSeconds: number;
  events: number;
  openIssues: number;
}

const API_BASE_STORAGE_KEY = 'workdesk-observability-api-base';

export function getApiBase(): string {
  try {
    const saved = localStorage.getItem(API_BASE_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  } catch {
    // ignore storage errors
  }
  const envUrl = import.meta.env.VITE_TELEMETRY_API_URL as string | undefined;
  return envUrl ? envUrl.replace(/\/+$/, '') : '';
}

export function setApiBase(url: string): void {
  try {
    if (url.trim()) {
      localStorage.setItem(API_BASE_STORAGE_KEY, url.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem(API_BASE_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export const telemetryApi = {
  getHealth: () => fetchJson<HealthResponse>('/health'),
  getSummary: () => fetchJson<DashboardSummary>('/api/summary'),
  getProjects: () => fetchJson<TelemetryProject[]>('/api/projects'),
  listIssues: (params?: { projectId?: string; status?: string; q?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.projectId && params.projectId !== 'all') qs.set('projectId', params.projectId);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    if (params?.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return fetchJson<IssueSummary[]>(`/api/issues${q ? `?${q}` : ''}`);
  },
  updateIssueStatus: (fingerprint: string, status: IssueStatus) =>
    fetchJson<{ updated: boolean; fingerprint: string; status: IssueStatus }>(
      `/api/issues/${encodeURIComponent(fingerprint)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
    ),
  listEvents: (params?: { kind?: string; projectId?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.kind && params.kind !== 'all') qs.set('kind', params.kind);
    if (params?.projectId && params.projectId !== 'all') qs.set('projectId', params.projectId);
    if (params?.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return fetchJson<StoredEventRow[]>(`/api/events${q ? `?${q}` : ''}`);
  },
};

export function formatRelativeTime(iso: string, locale: 'tr' | 'en'): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return locale === 'tr' ? `${diffSec} sn önce` : `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return locale === 'tr' ? `${min} dk önce` : `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return locale === 'tr' ? `${hr} sa önce` : `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return locale === 'tr' ? `${day} gün önce` : `${day}d ago`;
}
