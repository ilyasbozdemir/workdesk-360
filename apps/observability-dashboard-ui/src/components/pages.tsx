import { useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bug,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Database,
  EyeOff,
  Filter,
  Info,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { useTranslation } from '@/lib/i18n';
import {
  formatRelativeTime,
  getApiBase,
  setApiBase,
  type DashboardSummary,
  type HealthResponse,
  type IssueStatus,
  type IssueSummary,
  type StoredEventRow,
  type TelemetryProject,
} from '@/lib/api';
import { Picker, useScope, type RoutePath } from './observability-shell';

function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="page-heading">
      <div>
        <div className="page-eyebrow">{t('YOUR APPLICATION, IN FOCUS')}</div>
        <h1>{t(title)}</h1>
        <p>{t(description)}</p>
      </div>
      <div className="page-actions">{children}</div>
    </div>
  );
}

function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

function Panel({
  title,
  subtitle,
  children,
  action,
  className = '',
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{t(title)}</h2>
          {subtitle && <p>{t(subtitle)}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ title, message }: { title?: string; message?: string }) {
  const { locale } = useTranslation();
  return (
    <div className="empty-state">
      <Search size={25} />
      <h3>{title ?? (locale === 'tr' ? 'Kayıt bulunamadı' : 'No matching activity')}</h3>
      <p>
        {message ??
          (locale === 'tr'
            ? 'Bu filtreye uygun telemetri verisi yok. Uygulamanızdan olay gönderildiğinde burada görünecektir.'
            : 'No telemetry events match this filter yet.')}
      </p>
    </div>
  );
}

function OfflineBanner({ onRetry }: { onRetry: () => void }) {
  const { locale } = useTranslation();
  return (
    <div className="demo-banner" style={{ borderColor: 'color-mix(in oklch, var(--red) 35%, var(--border))' }}>
      <span className="demo-banner-icon red">
        <Info size={17} />
      </span>
      <p>
        <strong>{locale === 'tr' ? 'Sunucuya bağlanılamadı.' : 'Cannot reach telemetry server.'}</strong>{' '}
        {locale === 'tr'
          ? 'apps/observability-dashboard sunucusunu başlatın (pnpm --filter observability-dashboard dev).'
          : 'Start apps/observability-dashboard (pnpm --filter observability-dashboard dev).'}
      </p>
      <button className="button" onClick={onRetry}>
        <RefreshCw size={13} />
        {locale === 'tr' ? 'Tekrar dene' : 'Retry'}
      </button>
    </div>
  );
}

function Spark({ color = 'lime' }: { color?: string }) {
  return (
    <svg className={`spark ${color}`} viewBox="0 0 115 34" aria-hidden="true">
      <path
        d="M0 24 L12 22 L24 26 L36 16 L48 21 L60 12 L72 18 L84 9 L96 14 L115 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function IssueDialog({
  issue,
  onClose,
  onUpdateStatus,
}: {
  issue: IssueSummary | null;
  onClose: () => void;
  onUpdateStatus: (fingerprint: string, status: IssueStatus) => Promise<void>;
}) {
  const { t, locale } = useTranslation();
  const [busy, setBusy] = useState(false);

  const change = async (status: IssueStatus) => {
    if (!issue) return;
    setBusy(true);
    try {
      await onUpdateStatus(issue.fingerprint, status);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!issue} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="app-dialog wide-dialog">
        <DialogTitle>
          {issue?.name}: {issue?.message}
        </DialogTitle>
        <DialogDescription>
          {issue?.projectId} · {issue?.fingerprint.slice(0, 12)}
        </DialogDescription>
        {issue && (
          <>
            <div className="detail-grid">
              <div>
                <small>{t('Occurrences')}</small>
                <strong>{issue.count}</strong>
              </div>
              <div>
                <small>{t('Environment')}</small>
                <strong>{issue.environment ?? '—'}</strong>
              </div>
              <div>
                <small>{t('Release')}</small>
                <strong>{issue.release ?? '—'}</strong>
              </div>
              <div>
                <small>{locale === 'tr' ? 'Durum' : 'Status'}</small>
                <Badge
                  tone={
                    issue.status === 'resolved'
                      ? 'lime'
                      : issue.status === 'ignored'
                        ? 'neutral'
                        : 'red'
                  }
                >
                  {issue.status}
                </Badge>
              </div>
            </div>
            <div className="detail-times">
              <span>
                {t('First seen:')} {new Date(issue.firstSeenAt).toLocaleString()}
              </span>
              <span>
                {t('Last seen:')} {new Date(issue.lastSeenAt).toLocaleString()}
              </span>
            </div>
            <h3>{t('Stack trace')}</h3>
            <pre className="code-block">
              {issue.lastStack ||
                issue.lastFrames
                  .map(
                    (f) =>
                      `  at ${f.functionName ?? '<anon>'} (${f.fileName ?? '?'}:${f.lineNumber ?? '?'}:${f.columnNumber ?? '?'})`,
                  )
                  .join('\n') ||
                (locale === 'tr' ? 'Stack trace kaydı yok.' : 'No stack trace captured.')}
            </pre>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              <button className="button primary" disabled={busy} onClick={() => change('resolved')}>
                <CheckCircle2 size={14} />
                {locale === 'tr' ? 'Çözüldü işaretle' : 'Mark resolved'}
              </button>
              <button className="button" disabled={busy} onClick={() => change('ignored')}>
                <EyeOff size={14} />
                {locale === 'tr' ? 'Yoksay' : 'Ignore'}
              </button>
              <button className="button" disabled={busy} onClick={() => change('open')}>
                <Bug size={14} />
                {locale === 'tr' ? 'Tekrar aç' : 'Reopen'}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function IssuesTable({
  rows,
  compact = false,
  onUpdateStatus,
}: {
  rows: IssueSummary[];
  compact?: boolean;
  onUpdateStatus: (fingerprint: string, status: IssueStatus) => Promise<void>;
}) {
  const { t, locale } = useTranslation();
  const [selected, setSelected] = useState<IssueSummary | null>(null);
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{t('Issue')}</th>
              <th>{t('Project')}</th>
              <th>{t('Events')}</th>
              <th>{locale === 'tr' ? 'Durum' : 'Status'}</th>
              <th>{t('Last seen')}</th>
              {!compact && <th>{t('Environment')}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.fingerprint}>
                <td>
                  <button className="issue-link" onClick={() => setSelected(row)}>
                    <span
                      className={`issue-icon ${row.severity === 'warning' ? 'amber' : row.severity === 'info' ? 'blue' : 'red'}`}
                    >
                      <Bug size={15} />
                    </span>
                    <span>
                      <strong>
                        {row.name}: {row.message}
                      </strong>
                      <small>{row.fingerprint.slice(0, 12)}</small>
                    </span>
                  </button>
                </td>
                <td>
                  <span className="project-tag">{row.projectId}</span>
                </td>
                <td className="mono">{row.count}</td>
                <td>
                  <Badge
                    tone={
                      row.status === 'resolved'
                        ? 'lime'
                        : row.status === 'ignored'
                          ? 'neutral'
                          : 'red'
                    }
                  >
                    {row.status}
                  </Badge>
                </td>
                <td className="muted">{formatRelativeTime(row.lastSeenAt, locale)}</td>
                {!compact && <td className="muted">{row.environment ?? '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <EmptyState />}
      <IssueDialog
        issue={selected}
        onClose={() => setSelected(null)}
        onUpdateStatus={onUpdateStatus}
      />
    </>
  );
}

function EventBucketsChart({ events }: { events: StoredEventRow[] }) {
  const { locale } = useTranslation();
  const buckets = useMemo(() => {
    const count = 24;
    const now = Date.now();
    const list = Array.from({ length: count }, (_, i) => ({
      hourLabel: `${String(new Date(now - (count - 1 - i) * 3600_000).getHours()).padStart(2, '0')}:00`,
      error: 0,
      database: 0,
      other: 0,
    }));
    for (const ev of events) {
      const ts = new Date(ev.timestamp).getTime();
      const diffHours = Math.floor((now - ts) / 3600_000);
      const idx = count - 1 - diffHours;
      if (idx >= 0 && idx < count) {
        if (ev.kind === 'error') list[idx].error += 1;
        else if (ev.kind === 'database') list[idx].database += 1;
        else list[idx].other += 1;
      }
    }
    return list;
  }, [events]);

  const max = Math.max(1, ...buckets.map((b) => b.error + b.database + b.other));
  const [hover, setHover] = useState<number | null>(null);

  return (
    <div className="activity-chart">
      <div className="chart-y">
        <span>{max}</span>
        <span>{Math.round(max * 0.75)}</span>
        <span>{Math.round(max * 0.5)}</span>
        <span>{Math.round(max * 0.25)}</span>
        <span>0</span>
      </div>
      <div className="chart-body">
        <div className="chart-grid">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="chart-bars" onMouseLeave={() => setHover(null)}>
          {buckets.map((b, i) => {
            const total = b.error + b.database + b.other;
            const pct = total === 0 ? 2 : Math.max(8, (total / max) * 100);
            return (
              <div
                className="bar-group"
                key={i}
                onMouseEnter={() => setHover(i)}
                style={{ height: `${pct}%`, opacity: total === 0 ? 0.25 : 1 }}
              >
                {b.other > 0 && <div className="bar-event" style={{ flex: b.other }} />}
                {b.database > 0 && <div className="bar-database" style={{ flex: b.database }} />}
                {b.error > 0 && <div className="bar-error" style={{ flex: b.error }} />}
                {total === 0 && <div className="bar-event" />}
              </div>
            );
          })}
        </div>
        {hover !== null && (
          <div className="chart-tooltip">
            {buckets[hover].hourLabel}
            <strong>
              {buckets[hover].error + buckets[hover].database + buckets[hover].other}{' '}
              {locale === 'tr' ? 'olay' : 'events'}
            </strong>
          </div>
        )}
        <div className="chart-x">
          <span>{buckets[0]?.hourLabel}</span>
          <span>{buckets[6]?.hourLabel}</span>
          <span>{buckets[12]?.hourLabel}</span>
          <span>{buckets[18]?.hourLabel}</span>
          <span>{buckets[23]?.hourLabel}</span>
        </div>
      </div>
    </div>
  );
}

export function OverviewPage({
  online,
  summary,
  health,
  issues,
  events,
  onNavigate,
  onRetry,
  onUpdateStatus,
}: {
  online: boolean;
  summary: DashboardSummary | null;
  health: HealthResponse | null;
  issues: IssueSummary[];
  events: StoredEventRow[];
  onNavigate: (r: RoutePath) => void;
  onRetry: () => void;
  onUpdateStatus: (fingerprint: string, status: IssueStatus) => Promise<void>;
}) {
  const { t, locale, formatNumber } = useTranslation();
  const scope = useScope();

  const filteredEvents = events.filter(
    (e) =>
      (scope.project === 'all' || e.projectId === scope.project) &&
      (scope.environment === 'all' || e.environment === scope.environment),
  );
  const filteredIssues = issues.filter(
    (i) =>
      (scope.project === 'all' || i.projectId === scope.project) &&
      (scope.environment === 'all' || i.environment === scope.environment),
  );

  const errorRate =
    summary && summary.totalEvents > 0
      ? `${((summary.errorEvents / summary.totalEvents) * 100).toFixed(2)}%`
      : '0.00%';

  return (
    <div className="page-content">
      <PageHeader
        title="Overview"
        description="A clear picture of what's happening in your applications."
      />
      {!online && <OfflineBanner onRetry={onRetry} />}

      <div className="metric-grid">
        {[
          {
            label: 'Total events',
            value: formatNumber(summary?.totalEvents ?? 0),
            note: locale === 'tr' ? 'node:sqlite deposunda' : 'stored in node:sqlite',
            icon: Activity,
            color: 'lime',
          },
          {
            label: 'Total errors',
            value: formatNumber(summary?.openIssues ?? 0),
            note: `${formatNumber(summary?.errorEvents ?? 0)} ${locale === 'tr' ? 'hata olayı' : 'error events'}`,
            icon: Bug,
            color: 'red',
          },
          {
            label: 'Database operations',
            value: formatNumber(summary?.databaseEvents ?? 0),
            note: `${formatNumber(summary?.performanceEvents ?? 0)} ${locale === 'tr' ? 'performans olayı' : 'perf events'}`,
            icon: Database,
            color: 'purple',
          },
          {
            label: 'Active projects',
            value: formatNumber(summary?.activeProjects ?? 0),
            note: `${formatNumber(summary?.avgDurationMs ?? 0)} ms ${locale === 'tr' ? 'ort. süre' : 'avg duration'}`,
            icon: Layers,
            color: 'blue',
          },
        ].map((m) => (
          <section className="metric-card" key={m.label}>
            <div className="metric-label">
              <span>{t(m.label)}</span>
              <m.icon size={17} />
            </div>
            <div className="metric-value">
              {m.value}
              <Spark color={m.color} />
            </div>
            <div className="metric-bottom">
              <span>{m.note}</span>
            </div>
          </section>
        ))}
      </div>

      <Panel
        title="Event activity"
        subtitle="All your application events, over time."
        action={
          <div className="chart-legend">
            <span>
              <i className="lime" />
              {t('Events')}
            </span>
            <span>
              <i className="purple" />
              {t('Database')}
            </span>
            <span>
              <i className="red" />
              {t('Errors')}
            </span>
            <span className="legend-divider" />
            <Badge>{t('1 hour intervals')}</Badge>
          </div>
        }
      >
        <EventBucketsChart events={filteredEvents} />
        <div className="chart-footer">
          <span>
            <Activity size={13} />
            {locale === 'tr'
              ? `Son 24 saatte ${filteredEvents.length} olay listelendi.`
              : `${filteredEvents.length} recent events loaded.`}
          </span>
          <span>UTC</span>
        </div>
      </Panel>

      <div className="overview-middle">
        <Panel
          title="Recent activity"
          subtitle="The latest signals from your applications."
          action={
            <button className="text-link" onClick={() => onNavigate('/analytics')}>
              {t('View all')}
              <ArrowUpRight size={14} />
            </button>
          }
        >
          <div className="activity-list">
            {filteredEvents.slice(0, 8).map((ev) => (
              <div
                key={ev.id}
                className="activity-row"
                style={{ cursor: 'pointer' }}
                onClick={() =>
                  onNavigate(
                    ev.kind === 'error'
                      ? '/errors'
                      : ev.kind === 'database'
                        ? '/database'
                        : ev.kind === 'performance'
                          ? '/performance'
                          : '/analytics',
                  )
                }
              >
                <span
                  className={`activity-icon ${
                    ev.kind === 'error' ? 'red' : ev.kind === 'database' ? 'purple' : 'lime'
                  }`}
                >
                  {ev.kind === 'error' ? (
                    <Bug size={16} />
                  ) : ev.kind === 'database' ? (
                    <Database size={16} />
                  ) : (
                    <Zap size={16} />
                  )}
                </span>
                <div>
                  <strong>
                    {String(ev.payload.message ?? ev.payload.name ?? ev.payload.table ?? ev.kind)}
                  </strong>
                  <p>
                    <span className="activity-project">{ev.projectId}</span>
                    <span>·</span>
                    <code>{ev.kind}</code>
                  </p>
                </div>
                <time>{formatRelativeTime(ev.timestamp, locale)}</time>
              </div>
            ))}
            {!filteredEvents.length && <EmptyState />}
          </div>
        </Panel>

        <Panel
          title="System health"
          subtitle="A quick pulse on your workspace."
          action={
            <span
              className="health-dot"
              style={{ background: online ? 'var(--lime)' : 'var(--red)' }}
            />
          }
        >
          <div className="health-summary">
            <span className="health-check">
              <ShieldCheck size={23} />
            </span>
            <div>
              <strong>{online ? t('Systems operational') : locale === 'tr' ? 'Bağlantı yok' : 'Offline'}</strong>
              <p>
                {online
                  ? locale === 'tr'
                    ? `Çalışma süresi: ${health?.uptimeSeconds ?? 0} sn`
                    : `Uptime: ${health?.uptimeSeconds ?? 0}s`
                  : locale === 'tr'
                    ? 'Observability API bekleniyor.'
                    : 'Waiting for observability API.'}
              </p>
            </div>
          </div>
          <div className="health-line">
            <span>{t('Error rate')}</span>
            <strong>
              {errorRate}
              <Badge tone={(summary?.errorEvents ?? 0) > 0 ? 'amber' : 'lime'}>
                {(summary?.errorEvents ?? 0) > 0 ? 'Active' : t('Low')}
              </Badge>
            </strong>
          </div>
          <div className="health-line">
            <span>{t('Avg. response time')}</span>
            <strong>
              {summary?.avgDurationMs ?? 0} <small>ms</small>
            </strong>
          </div>
          <div className="health-line">
            <span>{locale === 'tr' ? 'Çözülen hatalar' : 'Resolved issues'}</span>
            <strong>
              {summary?.resolvedIssues ?? 0}
              <CheckCircle2 size={13} />
            </strong>
          </div>
        </Panel>
      </div>

      <Panel
        title="Issues to keep an eye on"
        subtitle="The most frequent errors in your workspace."
        action={
          <button className="text-link" onClick={() => onNavigate('/errors')}>
            {t('View all issues')}
            <ArrowUpRight size={14} />
          </button>
        }
      >
        <IssuesTable
          rows={filteredIssues.slice(0, 5)}
          compact
          onUpdateStatus={onUpdateStatus}
        />
        <div className="table-footer">
          <span>
            {filteredIssues.length} {locale === 'tr' ? 'gruplanmış hata' : 'grouped issues'}
          </span>
          <button className="text-link" onClick={() => onNavigate('/errors')}>
            {t('Explore error tracking')}
            <ChevronRight size={14} />
          </button>
        </div>
      </Panel>
    </div>
  );
}

export function ErrorsPage({
  online,
  issues,
  onRetry,
  onUpdateStatus,
}: {
  online: boolean;
  issues: IssueSummary[];
  onRetry: () => void;
  onUpdateStatus: (fingerprint: string, status: IssueStatus) => Promise<void>;
}) {
  const { t, locale } = useTranslation();
  const scope = useScope();
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const rows = useMemo(() => {
    return issues.filter((i) => {
      if (scope.project !== 'all' && i.projectId !== scope.project) return false;
      if (scope.environment !== 'all' && i.environment !== scope.environment) return false;
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (q.trim()) {
        const needle = q.trim().toLocaleLowerCase(locale);
        return (
          i.name.toLocaleLowerCase(locale).includes(needle) ||
          i.message.toLocaleLowerCase(locale).includes(needle) ||
          i.projectId.toLocaleLowerCase(locale).includes(needle)
        );
      }
      return true;
    });
  }, [issues, scope, statusFilter, q, locale]);

  return (
    <div className="page-content">
      <PageHeader
        title="Error tracking"
        description="Find the root cause. Fix what matters."
      />
      {!online && <OfflineBanner onRetry={onRetry} />}
      <div className="section-summary">
        <div>
          <span>{t('Grouped issues')}</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span>{t('Occurrences')}</span>
          <strong>{rows.reduce((n, r) => n + r.count, 0)}</strong>
        </div>
        <div>
          <span>{locale === 'tr' ? 'Açık hatalar' : 'Open issues'}</span>
          <strong className="summary-demo">{rows.filter((r) => r.status === 'open').length}</strong>
        </div>
      </div>

      <Panel
        title="Issues"
        subtitle="Errors grouped by exception and source location."
      >
        <div className="filter-bar">
          <div className="filter-search">
            <Search size={16} />
            <input
              placeholder={t('Search errors...')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Filter size={15} />
          <Picker
            label={locale === 'tr' ? 'Durum' : 'Status'}
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { value: 'all', label: 'All types' },
              { value: 'open', label: 'open' },
              { value: 'resolved', label: 'resolved' },
              { value: 'ignored', label: 'ignored' },
            ]}
          />
          {(q || statusFilter !== 'all') && (
            <button
              className="text-link"
              onClick={() => {
                setQ('');
                setStatusFilter('all');
              }}
            >
              <X size={13} />
              {t('Clear filters')}
            </button>
          )}
        </div>
        <IssuesTable rows={rows} onUpdateStatus={onUpdateStatus} />
      </Panel>
    </div>
  );
}

export function DatabasePage({
  online,
  events,
  onRetry,
}: {
  online: boolean;
  events: StoredEventRow[];
  onRetry: () => void;
}) {
  const { t, locale } = useTranslation();
  const scope = useScope();
  const [selected, setSelected] = useState<StoredEventRow | null>(null);
  const rows = events.filter(
    (e) =>
      e.kind === 'database' &&
      (scope.project === 'all' || e.projectId === scope.project) &&
      (scope.environment === 'all' || e.environment === scope.environment),
  );

  return (
    <div className="page-content">
      <PageHeader
        title="Database monitoring"
        description="Every change, with the context you need."
      />
      {!online && <OfflineBanner onRetry={onRetry} />}
      <Panel title="Database changes" subtitle="Live record-level database operations.">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{locale === 'tr' ? 'İşlem' : 'Operation'}</th>
                <th>{locale === 'tr' ? 'Tablo' : 'Table'}</th>
                <th>{t('Project')}</th>
                <th>{locale === 'tr' ? 'Süre' : 'Duration'}</th>
                <th>{locale === 'tr' ? 'Zaman' : 'Time'}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Badge tone="purple">{String(r.payload.operation ?? 'QUERY')}</Badge>
                  </td>
                  <td className="mono">{String(r.payload.table ?? '—')}</td>
                  <td>
                    <span className="project-tag">{r.projectId}</span>
                  </td>
                  <td className="mono">{String(r.payload.durationMs ?? 0)} ms</td>
                  <td className="muted">{formatRelativeTime(r.timestamp, locale)}</td>
                  <td>
                    <button className="text-link" onClick={() => setSelected(r)}>
                      {locale === 'tr' ? 'Detay' : 'View'}
                      <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <EmptyState />}
      </Panel>
      <Dialog open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <DialogContent className="app-dialog wide-dialog">
          <DialogTitle>
            {String(selected?.payload.operation ?? 'DATABASE')} ·{' '}
            {String(selected?.payload.table ?? '')}
          </DialogTitle>
          <DialogDescription>{selected?.projectId}</DialogDescription>
          <pre className="code-block">{JSON.stringify(selected?.payload, null, 2)}</pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ProjectsPage({
  online,
  projects,
  onNavigate,
  onSelectProject,
  onRetry,
}: {
  online: boolean;
  projects: TelemetryProject[];
  onNavigate: (r: RoutePath) => void;
  onSelectProject: (projectId: string) => void;
  onRetry: () => void;
}) {
  const { locale, formatNumber } = useTranslation();
  return (
    <div className="page-content">
      <PageHeader
        title="Projects"
        description="One workspace. A complete view of your applications."
      />
      {!online && <OfflineBanner onRetry={onRetry} />}
      {projects.length > 0 ? (
        <div className="project-grid">
          {projects.map((p) => (
            <section className="panel project-card" key={p.projectId}>
              <div className="project-card-top">
                <span className="project-platform lime">
                  <Code2 size={24} />
                </span>
                <Badge tone={p.openIssueCount > 0 ? 'amber' : 'lime'}>
                  <span className="environment-dot" />
                  {p.openIssueCount > 0
                    ? `${p.openIssueCount} ${locale === 'tr' ? 'açık' : 'open'}`
                    : 'Healthy'}
                </Badge>
              </div>
              <h2>{p.projectId}</h2>
              <p>
                {locale === 'tr' ? 'Son olay:' : 'Last seen:'}{' '}
                {formatRelativeTime(p.lastSeenAt, locale)}
              </p>
              <div className="project-metrics">
                <div>
                  <small>{locale === 'tr' ? 'Toplam olay' : 'Total events'}</small>
                  <strong>{formatNumber(p.eventCount)}</strong>
                </div>
                <div>
                  <small>{locale === 'tr' ? 'Hata olayı' : 'Errors'}</small>
                  <strong>{formatNumber(p.errorCount)}</strong>
                </div>
              </div>
              <button
                className="project-open"
                onClick={() => {
                  onSelectProject(p.projectId);
                  onNavigate('/errors');
                }}
              >
                {locale === 'tr' ? 'Hataları incele' : 'Explore errors'}
                <ArrowUpRight size={16} />
              </button>
            </section>
          ))}
        </div>
      ) : (
        <Panel title="Projects">
          <EmptyState />
        </Panel>
      )}
    </div>
  );
}

export function PerformancePage({
  online,
  events,
  onRetry,
}: {
  online: boolean;
  events: StoredEventRow[];
  onRetry: () => void;
}) {
  const { locale, t } = useTranslation();
  const scope = useScope();
  const rows = events.filter(
    (e) =>
      e.kind === 'performance' &&
      (scope.project === 'all' || e.projectId === scope.project) &&
      (scope.environment === 'all' || e.environment === scope.environment),
  );
  const avg =
    rows.length > 0
      ? Math.round(rows.reduce((n, r) => n + Number(r.payload.durationMs ?? 0), 0) / rows.length)
      : 0;

  return (
    <div className="page-content">
      <PageHeader
        title="Performance"
        description="Spot bottlenecks before they become problems."
      />
      {!online && <OfflineBanner onRetry={onRetry} />}
      <div className="section-summary">
        <div>
          <span>{t('Average response')}</span>
          <strong>{avg} ms</strong>
        </div>
        <div>
          <span>{locale === 'tr' ? 'Ölçülen işlem' : 'Recorded spans'}</span>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <span>{locale === 'tr' ? 'Yavaş (>500ms)' : 'Slow (>500ms)'}</span>
          <strong>{rows.filter((r) => Number(r.payload.durationMs ?? 0) > 500).length}</strong>
        </div>
      </div>
      <Panel title="Performance trends" subtitle="Captured operations from telemetry SDK.">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{locale === 'tr' ? 'İşlem' : 'Operation'}</th>
                <th>{t('Project')}</th>
                <th>{locale === 'tr' ? 'Süre' : 'Duration'}</th>
                <th>{locale === 'tr' ? 'Zaman' : 'Time'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{String(r.payload.name ?? r.payload.operation ?? 'span')}</td>
                  <td>
                    <span className="project-tag">{r.projectId}</span>
                  </td>
                  <td className="amber mono">{String(r.payload.durationMs ?? 0)} ms</td>
                  <td className="muted">{formatRelativeTime(r.timestamp, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <EmptyState />}
      </Panel>
    </div>
  );
}

export function AnalyticsPage({
  online,
  events,
  onRetry,
}: {
  online: boolean;
  events: StoredEventRow[];
  onRetry: () => void;
}) {
  const { t, locale } = useTranslation();
  const scope = useScope();
  const rows = events.filter(
    (e) =>
      (scope.project === 'all' || e.projectId === scope.project) &&
      (scope.environment === 'all' || e.environment === scope.environment),
  );
  const categories = [
    { name: 'error', count: rows.filter((r) => r.kind === 'error').length, color: 'red' },
    { name: 'database', count: rows.filter((r) => r.kind === 'database').length, color: 'purple' },
    { name: 'performance', count: rows.filter((r) => r.kind === 'performance').length, color: 'amber' },
    { name: 'analytics', count: rows.filter((r) => r.kind === 'analytics').length, color: 'lime' },
  ];

  return (
    <div className="page-content">
      <PageHeader
        title="Analytics"
        description="Turn application activity into meaningful insights."
      />
      {!online && <OfflineBanner onRetry={onRetry} />}
      <Panel title="Activity trends" subtitle="Live event stream distribution.">
        <EventBucketsChart events={rows} />
      </Panel>
      <div className="analytics-grid">
        <Panel title="Event categories">
          <div className="category-list">
            {categories.map((c) => (
              <div key={c.name}>
                <div className="category-label">
                  <span>
                    <i className={c.color} />
                    {c.name}
                  </span>
                  <strong>
                    {c.count}{' '}
                    <small>({rows.length ? Math.round((c.count / rows.length) * 100) : 0}%)</small>
                  </strong>
                </div>
                <div className="category-track">
                  <i
                    className={c.color}
                    style={{ width: `${rows.length ? (c.count / rows.length) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Event stream">
          <div className="usage-list">
            {rows.slice(0, 8).map((ev) => (
              <div key={ev.id}>
                <span>
                  <Badge tone={ev.kind === 'error' ? 'red' : ev.kind === 'database' ? 'purple' : 'lime'}>
                    {ev.kind}
                  </Badge>
                  {ev.projectId}
                </span>
                <strong>{formatRelativeTime(ev.timestamp, locale)}</strong>
              </div>
            ))}
            {!rows.length && <EmptyState />}
          </div>
        </Panel>
      </div>
    </div>
  );
}

export function SetupPage() {
  const { locale } = useTranslation();
  return (
    <div className="page-content">
      <PageHeader
        title="Installation"
        description={
          locale === 'tr'
            ? 'WorkDesk 360 uygulamalarını bu izleme paneline bağlayın.'
            : 'Connect WorkDesk 360 apps to this observability dashboard.'
        }
      />
      <div className="installation-grid">
        <section className="panel installation-panel">
          <header>
            <Code2 size={22} />
            <div>
              <h2>1. {locale === 'tr' ? 'Sunucuyu başlat' : 'Start collector server'}</h2>
              <p>apps/observability-dashboard (:4318)</p>
            </div>
          </header>
          <ol className="installation-steps">
            <li>
              <strong>{locale === 'tr' ? 'Merkezi izleme sunucusu' : 'Central collector'}</strong>
              <pre className="code-block">pnpm --filter observability-dashboard dev</pre>
            </li>
            <li>
              <strong>{locale === 'tr' ? 'React arayüzü' : 'React UI dashboard'}</strong>
              <pre className="code-block">pnpm --filter observability-dashboard-ui dev</pre>
            </li>
          </ol>
        </section>

        <section className="panel installation-panel">
          <header>
            <Layers size={22} />
            <div>
              <h2>2. Electron / Node SDK</h2>
              <p>@worksuite-360/telemetry-node</p>
            </div>
          </header>
          <ol className="installation-steps">
            <li>
              <strong>{locale === 'tr' ? 'Main Process entegrasyonu' : 'Main process setup'}</strong>
              <pre className="code-block">{`import { initTelemetry } from '@worksuite-360/telemetry-node';

const telemetry = await initTelemetry({
  projectId: 'temin360-desktop',
  endpoint: 'http://127.0.0.1:4318/api/ingest/events',
  apiKey: 'dev-local-key',
});
telemetry.attachElectronHandlers(app);
telemetry.attachElectronIpc(ipcMain);`}</pre>
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}

export function SettingsPage({ onSaved }: { onSaved: () => void }) {
  const { locale } = useTranslation();
  const [apiUrl, setApiUrl] = useState(getApiBase());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [saved, setSaved] = useState(false);

  return (
    <div className="page-content settings-page">
      <PageHeader
        title="Settings"
        description={
          locale === 'tr'
            ? 'API bağlantı adresini ve panel tercihlerini yapılandırın.'
            : 'Configure the API endpoint and dashboard preferences.'
        }
      />
      <Panel title="General" subtitle={locale === 'tr' ? 'REST API bağlantısı' : 'REST API connection'}>
        <div className="settings-body">
          <label className="field-label" htmlFor="api-base-url">
            {locale === 'tr' ? 'Observability API URL (boş = Vite proxy /api)' : 'Observability API URL (blank = Vite proxy /api)'}
          </label>
          <input
            className="text-input"
            id="api-base-url"
            placeholder="http://127.0.0.1:4318"
            value={apiUrl}
            onChange={(e) => {
              setApiUrl(e.target.value);
              setSaved(false);
            }}
          />
          <p className="field-help">
            {locale === 'tr'
              ? 'Varsayılan olarak Vite dev proxy /api ve /health isteklerini 127.0.0.1:4318 adresine yönlendirir.'
              : 'By default Vite proxies /api and /health to 127.0.0.1:4318.'}
          </p>
        </div>
        <div className="settings-row">
          <div>
            <strong>{locale === 'tr' ? 'Otomatik yenileme' : 'Auto refresh'}</strong>
            <p>{locale === 'tr' ? 'Her 10 saniyede bir canlı veri yenile.' : 'Refresh live data every 10 seconds.'}</p>
          </div>
          <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} />
        </div>
      </Panel>
      <div className="settings-save">
        <span className="muted">
          {saved
            ? locale === 'tr'
              ? 'Kaydedildi.'
              : 'Saved.'
            : locale === 'tr'
              ? 'Değişiklikler tarayıcıda saklanır.'
              : 'Settings are stored in your browser.'}
        </span>
        <button
          className="button primary"
          onClick={() => {
            setApiBase(apiUrl);
            setSaved(true);
            onSaved();
          }}
        >
          {saved ? <Check size={16} /> : <SlidersHorizontal size={16} />}
          {locale === 'tr' ? 'Kaydet ve bağlan' : 'Save & reconnect'}
        </button>
      </div>
    </div>
  );
}
