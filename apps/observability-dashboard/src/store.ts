import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  computeErrorFingerprint,
  type DashboardSummary,
  type ErrorSeverity,
  type EventEnvelope,
  type EventKind,
  type EventSink,
  type IssueStatus,
  type IssueSummary,
  type StackFrame,
  type TelemetryProject,
} from '@worksuite-360/telemetry-core';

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

export class TelemetryStore implements EventSink {
  private readonly db: DatabaseSync;

  constructor(dbPath = ':memory:') {
    if (dbPath !== ':memory:') {
      mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS telemetry_events (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        project_id TEXT NOT NULL,
        environment TEXT NOT NULL,
        release TEXT,
        process_type TEXT,
        timestamp TEXT NOT NULL,
        received_at TEXT NOT NULL,
        context_json TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_events_project_ts
        ON telemetry_events(project_id, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_events_kind_ts
        ON telemetry_events(kind, timestamp DESC);

      CREATE TABLE IF NOT EXISTS telemetry_issues (
        fingerprint TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        name TEXT NOT NULL,
        message TEXT NOT NULL,
        severity TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        count INTEGER NOT NULL DEFAULT 1,
        first_seen_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        release TEXT,
        environment TEXT,
        last_frames_json TEXT NOT NULL,
        last_stack TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_issues_status_last
        ON telemetry_issues(status, last_seen_at DESC);
    `);
  }

  async publish(event: EventEnvelope): Promise<void> {
    this.ingestOne(event);
  }

  ingestOne(event: EventEnvelope): void {
    const receivedAt = new Date().toISOString();
    const projectId = event.context.projectId;
    const environment = event.context.environment ?? 'development';
    const release = event.context.release ?? null;
    const processType = event.context.processType ?? null;

    this.db
      .prepare(
        `INSERT OR IGNORE INTO telemetry_events
          (id, kind, project_id, environment, release, process_type, timestamp, received_at, context_json, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        event.id,
        event.kind,
        projectId,
        environment,
        release,
        processType,
        event.context.timestamp,
        receivedAt,
        JSON.stringify(event.context),
        JSON.stringify(event.payload),
      );

    if (event.kind === 'error' && event.payload && typeof event.payload === 'object') {
      const p = event.payload as Record<string, unknown>;
      const name = typeof p.name === 'string' ? p.name : 'Error';
      const message = typeof p.message === 'string' ? p.message : 'Unknown error';
      const severity = (typeof p.severity === 'string' ? p.severity : 'error') as ErrorSeverity;
      const frames = Array.isArray(p.frames) ? (p.frames as StackFrame[]) : [];
      const stack = typeof p.stack === 'string' ? p.stack : null;
      const fingerprint =
        typeof p.fingerprint === 'string' && p.fingerprint.trim().length > 0
          ? p.fingerprint
          : computeErrorFingerprint({ projectId, name, message, frames });

      const existing = this.db
        .prepare(`SELECT fingerprint, count, status FROM telemetry_issues WHERE fingerprint = ?`)
        .get(fingerprint) as { fingerprint: string; count: number; status: string } | undefined;

      if (existing) {
        this.db
          .prepare(
            `UPDATE telemetry_issues
             SET count = count + 1,
                 last_seen_at = ?,
                 severity = ?,
                 release = COALESCE(?, release),
                 environment = ?,
                 last_frames_json = ?,
                 last_stack = COALESCE(?, last_stack),
                 status = CASE WHEN status = 'resolved' THEN 'open' ELSE status END
             WHERE fingerprint = ?`,
          )
          .run(
            event.context.timestamp,
            severity,
            release,
            environment,
            JSON.stringify(frames),
            stack,
            fingerprint,
          );
      } else {
        this.db
          .prepare(
            `INSERT INTO telemetry_issues
              (fingerprint, project_id, name, message, severity, status, count, first_seen_at, last_seen_at, release, environment, last_frames_json, last_stack)
             VALUES (?, ?, ?, ?, ?, 'open', 1, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            fingerprint,
            projectId,
            name,
            message,
            severity,
            event.context.timestamp,
            event.context.timestamp,
            release,
            environment,
            JSON.stringify(frames),
            stack,
          );
      }
    }
  }

  getSummary(): DashboardSummary {
    const kindRows = this.db
      .prepare(`SELECT kind, COUNT(*) as cnt FROM telemetry_events GROUP BY kind`)
      .all() as Array<{ kind: EventKind; cnt: number }>;

    const byKind: Record<EventKind, number> = {
      error: 0,
      performance: 0,
      database: 0,
      analytics: 0,
    };
    let totalEvents = 0;
    for (const row of kindRows) {
      if (row.kind in byKind) {
        byKind[row.kind] = Number(row.cnt);
      }
      totalEvents += Number(row.cnt);
    }

    const issueRows = this.db
      .prepare(`SELECT status, COUNT(*) as cnt FROM telemetry_issues GROUP BY status`)
      .all() as Array<{ status: IssueStatus; cnt: number }>;
    let openIssues = 0;
    let resolvedIssues = 0;
    for (const r of issueRows) {
      if (r.status === 'open') openIssues = Number(r.cnt);
      if (r.status === 'resolved') resolvedIssues = Number(r.cnt);
    }

    const projectRow = this.db
      .prepare(`SELECT COUNT(DISTINCT project_id) as cnt FROM telemetry_events`)
      .get() as { cnt: number };

    const perfRow = this.db
      .prepare(
        `SELECT AVG(CAST(json_extract(payload_json, '$.durationMs') AS REAL)) as avg_ms
         FROM telemetry_events
         WHERE kind = 'performance'`,
      )
      .get() as { avg_ms: number | null };

    return {
      totalEvents,
      openIssues,
      resolvedIssues,
      errorEvents: byKind.error,
      performanceEvents: byKind.performance,
      databaseEvents: byKind.database,
      analyticsEvents: byKind.analytics,
      avgDurationMs: perfRow?.avg_ms ? Math.round(perfRow.avg_ms * 100) / 100 : 0,
      activeProjects: Number(projectRow?.cnt ?? 0),
      byKind,
    };
  }

  listIssues(filter?: { projectId?: string; status?: string; q?: string; limit?: number }): IssueSummary[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filter?.projectId) {
      clauses.push('project_id = ?');
      params.push(filter.projectId);
    }
    if (filter?.status && ['open', 'resolved', 'ignored'].includes(filter.status)) {
      clauses.push('status = ?');
      params.push(filter.status);
    }
    if (filter?.q && filter.q.trim()) {
      clauses.push('(name LIKE ? OR message LIKE ? OR project_id LIKE ?)');
      const like = `%${filter.q.trim()}%`;
      params.push(like, like, like);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = Math.min(200, Math.max(1, filter?.limit ?? 50));
    params.push(limit);

    const rows = this.db
      .prepare(
        `SELECT * FROM telemetry_issues ${where} ORDER BY last_seen_at DESC LIMIT ?`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      fingerprint: String(r.fingerprint),
      projectId: String(r.project_id),
      name: String(r.name),
      message: String(r.message),
      severity: String(r.severity) as ErrorSeverity,
      status: String(r.status) as IssueStatus,
      count: Number(r.count),
      firstSeenAt: String(r.first_seen_at),
      lastSeenAt: String(r.last_seen_at),
      release: r.release ? String(r.release) : undefined,
      environment: r.environment ? (String(r.environment) as IssueSummary['environment']) : undefined,
      lastFrames: JSON.parse(String(r.last_frames_json || '[]')) as StackFrame[],
      lastStack: r.last_stack ? String(r.last_stack) : undefined,
    }));
  }

  updateIssueStatus(fingerprint: string, status: IssueStatus): boolean {
    const result = this.db
      .prepare(`UPDATE telemetry_issues SET status = ? WHERE fingerprint = ?`)
      .run(status, fingerprint);
    return Number(result.changes) > 0;
  }

  listEvents(filter?: { kind?: string; projectId?: string; limit?: number }): StoredEventRow[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filter?.kind && ['error', 'performance', 'database', 'analytics'].includes(filter.kind)) {
      clauses.push('kind = ?');
      params.push(filter.kind);
    }
    if (filter?.projectId) {
      clauses.push('project_id = ?');
      params.push(filter.projectId);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = Math.min(200, Math.max(1, filter?.limit ?? 50));
    params.push(limit);

    const rows = this.db
      .prepare(
        `SELECT * FROM telemetry_events ${where} ORDER BY timestamp DESC LIMIT ?`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      kind: String(r.kind) as EventKind,
      projectId: String(r.project_id),
      environment: String(r.environment),
      release: r.release ? String(r.release) : null,
      processType: r.process_type ? String(r.process_type) : null,
      timestamp: String(r.timestamp),
      receivedAt: String(r.received_at),
      context: JSON.parse(String(r.context_json || '{}')) as Record<string, unknown>,
      payload: JSON.parse(String(r.payload_json || '{}')) as Record<string, unknown>,
    }));
  }

  listProjects(): TelemetryProject[] {
    const rows = this.db
      .prepare(
        `SELECT
           e.project_id,
           COUNT(*) as event_count,
           SUM(CASE WHEN e.kind = 'error' THEN 1 ELSE 0 END) as error_count,
           MAX(e.timestamp) as last_seen_at,
           (SELECT COUNT(*) FROM telemetry_issues i WHERE i.project_id = e.project_id AND i.status = 'open') as open_issue_count
         FROM telemetry_events e
         GROUP BY e.project_id
         ORDER BY last_seen_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      projectId: String(r.project_id),
      eventCount: Number(r.event_count),
      errorCount: Number(r.error_count),
      openIssueCount: Number(r.open_issue_count),
      lastSeenAt: String(r.last_seen_at),
    }));
  }

  close(): void {
    this.db.close();
  }
}
