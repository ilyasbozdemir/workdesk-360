import { useCallback, useEffect, useState } from 'react';
import { LocaleProvider } from '@/lib/i18n';
import {
  telemetryApi,
  type DashboardSummary,
  type HealthResponse,
  type IssueStatus,
  type IssueSummary,
  type StoredEventRow,
  type TelemetryProject,
} from '@/lib/api';
import {
  ObservabilityShell,
  type RoutePath,
  type ScopeState,
} from '@/components/observability-shell';
import {
  AnalyticsPage,
  DatabasePage,
  ErrorsPage,
  OverviewPage,
  PerformancePage,
  ProjectsPage,
  SettingsPage,
  SetupPage,
} from '@/components/pages';

function readHashRoute(): RoutePath {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const valid: RoutePath[] = [
    '/',
    '/projects',
    '/database',
    '/errors',
    '/performance',
    '/analytics',
    '/setup',
    '/settings',
  ];
  return valid.includes(raw as RoutePath) ? (raw as RoutePath) : '/';
}

function DashboardApp() {
  const [route, setRoute] = useState<RoutePath>(() => readHashRoute());
  const [scope, setScope] = useState<ScopeState>({ project: 'all', environment: 'all' });
  const [online, setOnline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [projects, setProjects] = useState<TelemetryProject[]>([]);
  const [issues, setIssues] = useState<IssueSummary[]>([]);
  const [events, setEvents] = useState<StoredEventRow[]>([]);

  useEffect(() => {
    const onHash = () => setRoute(readHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((next: RoutePath) => {
    window.location.hash = next;
    setRoute(next);
  }, []);

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [h, s, p, i, e] = await Promise.all([
        telemetryApi.getHealth(),
        telemetryApi.getSummary(),
        telemetryApi.getProjects(),
        telemetryApi.listIssues({ limit: 100 }),
        telemetryApi.listEvents({ limit: 200 }),
      ]);
      setHealth(h);
      setSummary(s);
      setProjects(p);
      setIssues(i);
      setEvents(e);
      setOnline(true);
    } catch {
      setOnline(false);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const timer = window.setInterval(() => {
      void loadAll();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const handleUpdateStatus = useCallback(
    async (fingerprint: string, status: IssueStatus) => {
      await telemetryApi.updateIssueStatus(fingerprint, status);
      await loadAll();
    },
    [loadAll],
  );

  return (
    <ObservabilityShell
      route={route}
      onNavigate={navigate}
      projects={projects}
      summary={summary}
      online={online}
      refreshing={refreshing}
      onRefresh={() => void loadAll()}
      scope={scope}
      onScopeChange={setScope}
    >
      {route === '/' && (
        <OverviewPage
          online={online}
          summary={summary}
          health={health}
          issues={issues}
          events={events}
          onNavigate={navigate}
          onRetry={() => void loadAll()}
          onUpdateStatus={handleUpdateStatus}
        />
      )}
      {route === '/errors' && (
        <ErrorsPage
          online={online}
          issues={issues}
          onRetry={() => void loadAll()}
          onUpdateStatus={handleUpdateStatus}
        />
      )}
      {route === '/database' && (
        <DatabasePage online={online} events={events} onRetry={() => void loadAll()} />
      )}
      {route === '/projects' && (
        <ProjectsPage
          online={online}
          projects={projects}
          onNavigate={navigate}
          onSelectProject={(projectId) => setScope((s) => ({ ...s, project: projectId }))}
          onRetry={() => void loadAll()}
        />
      )}
      {route === '/performance' && (
        <PerformancePage online={online} events={events} onRetry={() => void loadAll()} />
      )}
      {route === '/analytics' && (
        <AnalyticsPage online={online} events={events} onRetry={() => void loadAll()} />
      )}
      {route === '/setup' && <SetupPage />}
      {route === '/settings' && <SettingsPage onSaved={() => void loadAll()} />}
    </ObservabilityShell>
  );
}

export default function App() {
  return (
    <LocaleProvider>
      <DashboardApp />
    </LocaleProvider>
  );
}
