import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Bell,
  Box,
  Bug,
  ChevronsUpDown,
  CircleHelp,
  Database,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Wrench,
  Zap,
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useTranslation } from '@/lib/i18n';
import type { DashboardSummary, TelemetryProject } from '@/lib/api';

export type RoutePath =
  | '/'
  | '/projects'
  | '/database'
  | '/errors'
  | '/performance'
  | '/analytics'
  | '/setup'
  | '/settings';

export interface ScopeState {
  project: string;
  environment: string;
}

const ScopeContext = createContext<ScopeState>({ project: 'all', environment: 'all' });
export const useScope = () => useContext(ScopeContext);

export const NAVIGATION: Array<{ to: RoutePath; label: string; icon: typeof LayoutDashboard }> = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: Layers },
  { to: '/database', label: 'Database', icon: Database },
  { to: '/errors', label: 'Errors', icon: Bug },
  { to: '/performance', label: 'Performance', icon: Zap },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/setup', label: 'Installation', icon: Wrench },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Picker({
  value,
  onChange,
  items,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  items: { value: string; label: string }[];
  label: string;
}) {
  const { t } = useTranslation();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={t(label)} className="picker">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {t(item.label)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ObservabilityShell({
  route,
  onNavigate,
  projects,
  summary,
  online,
  refreshing,
  onRefresh,
  scope,
  onScopeChange,
  children,
}: {
  route: RoutePath;
  onNavigate: (r: RoutePath) => void;
  projects: TelemetryProject[];
  summary: DashboardSummary | null;
  online: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  scope: ScopeState;
  onScopeChange: (s: ScopeState) => void;
  children: ReactNode;
}) {
  const { t, locale, setLocale } = useTranslation();
  const [light, setLight] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [help, setHelp] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('light-mode', light);
    document.documentElement.classList.toggle('dark', !light);
    return () => {
      document.documentElement.classList.remove('light-mode', 'dark');
    };
  }, [light]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const current = NAVIGATION.find((n) => n.to === route)?.label ?? 'Overview';

  useEffect(() => {
    document.title = `${t(current)} · WorkDesk 360 Observability`;
  }, [current, locale, t]);

  const openIssues = summary?.openIssues ?? 0;

  return (
    <ScopeContext.Provider value={scope}>
      <div className={`app-shell ${light ? 'light-mode' : ''}`}>
        {mobile && (
          <button
            className="sidebar-scrim"
            aria-label={t('Close navigation')}
            onClick={() => setMobile(false)}
          />
        )}

        <aside className={`sidebar ${mobile ? 'mobile-open' : ''}`}>
          <a
            href="#/"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
              setMobile(false);
            }}
          >
            <span className="brand-mark">
              <Box size={23} strokeWidth={1.8} />
            </span>
            <span>
              workdesk<span className="brand-ts">360</span>
            </span>
            <span className="beta">OBS</span>
          </a>

          <button className="workspace" onClick={() => setHelp(true)}>
            <span className="workspace-avatar">W</span>
            <span>
              <strong>WorkDesk 360</strong>
              <small>{online ? (locale === 'tr' ? 'Canlı sunucu' : 'Live server') : locale === 'tr' ? 'Çevrimdışı' : 'Offline'}</small>
            </span>
            <ChevronsUpDown size={14} />
          </button>

          <div className="nav-label">{t('WORKSPACE')}</div>
          <nav aria-label={t('Main navigation')}>
            {NAVIGATION.map(({ to, label, icon: Icon }) => (
              <a
                key={to}
                href={`#${to}`}
                className={`nav-item ${route === to ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(to);
                  setMobile(false);
                }}
              >
                <Icon size={18} />
                <span>{t(label)}</span>
                {label === 'Errors' && openIssues > 0 && (
                  <span className="nav-count">{openIssues}</span>
                )}
                {route === to && <span className="nav-active-dot" />}
              </a>
            ))}
          </nav>

          <div className="sidebar-bottom">
            <div className="setup-card">
              <span className="setup-icon">
                <Activity size={17} />
              </span>
              <strong>{locale === 'tr' ? 'Electron & Node SDK' : 'Electron & Node SDK'}</strong>
              <p>
                {locale === 'tr'
                  ? 'apps/observability-dashboard (:4318) ile canlı bağlı.'
                  : 'Connected to apps/observability-dashboard (:4318).'}
              </p>
              <button onClick={() => onNavigate('/setup')}>
                {locale === 'tr' ? 'Kurulum rehberi' : 'Setup guide'}
                <ArrowUpRight size={14} />
              </button>
            </div>
            <div className="profile">
              <span className="profile-avatar">WD</span>
              <span>
                <strong>WorkDesk Telemetry</strong>
                <small>{online ? 'SQLite · :4318' : locale === 'tr' ? 'Bağlantı yok' : 'Disconnected'}</small>
              </span>
            </div>
          </div>
        </aside>

        <div className="main-area">
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="mobile-menu"
                aria-label={t('Open navigation')}
                onClick={() => setMobile(true)}
              >
                <Menu size={19} />
              </button>
              <span className="breadcrumb-workspace">{t('Workspace')}</span>
              <span className="slash">/</span>
              <span>{t(current)}</span>
            </div>
            <div className="topbar-actions">
              <button
                className="icon-button theme-toggle"
                aria-label={t(light ? 'Switch to dark mode' : 'Switch to light mode')}
                onClick={() => setLight((v) => !v)}
              >
                {light ? <Moon size={16} /> : <Sun size={16} />}
              </button>
              <button
                className="icon-button theme-toggle"
                aria-label={locale === 'tr' ? 'Yenile' : 'Refresh'}
                onClick={onRefresh}
                disabled={refreshing}
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>
              <Picker
                label={t('Language')}
                value={locale}
                onChange={(value) => setLocale(value === 'en' ? 'en' : 'tr')}
                items={[
                  { value: 'tr', label: 'TR · Türkçe' },
                  { value: 'en', label: 'EN · English' },
                ]}
              />
              <button className="search-trigger" onClick={() => setSearch(true)}>
                <Search size={15} />
                <span>{t('Search anything...')}</span>
                <kbd>⌘ K</kbd>
              </button>
              <span className="topbar-divider" />
              <button
                className="icon-button notification-button"
                aria-label={t('Notifications')}
                onClick={() => setNotifications(true)}
              >
                <Bell size={18} />
                {openIssues > 0 && <i />}
              </button>
              <span className="top-avatar">WD</span>
            </div>
          </header>

          <div className="scope-bar">
            <div className="scope-selectors">
              <span className="scope-label">
                <Layers size={15} />
                {t('Project')}
              </span>
              <Picker
                label={t('Project')}
                value={scope.project}
                onChange={(project) => onScopeChange({ ...scope, project })}
                items={[
                  { value: 'all', label: 'All projects' },
                  ...projects.map((p) => ({ value: p.projectId, label: p.projectId })),
                ]}
              />
              <span className="scope-divider" />
              <span
                className="environment-dot"
                style={{ background: online ? 'var(--lime)' : 'var(--red)' }}
              />
              <Picker
                label={t('Environment')}
                value={scope.environment}
                onChange={(environment) => onScopeChange({ ...scope, environment })}
                items={[
                  { value: 'all', label: 'All environments' },
                  { value: 'production', label: 'production' },
                  { value: 'staging', label: 'staging' },
                  { value: 'development', label: 'development' },
                ]}
              />
            </div>
            <span className="demo-label">
              <span style={{ background: online ? 'var(--lime)' : 'var(--red)' }} />
              {online
                ? locale === 'tr'
                  ? 'Canlı veri · node:sqlite'
                  : 'Live data · node:sqlite'
                : locale === 'tr'
                  ? 'Sunucu çevrimdışı'
                  : 'Server offline'}
              <CircleHelp size={13} />
            </span>
          </div>

          <main>{children}</main>

          <footer className="main-footer">
            <span>
              <span
                className="environment-dot"
                style={{ background: online ? 'var(--lime)' : 'var(--red)' }}
              />
              {online
                ? locale === 'tr'
                  ? 'Observability API sağlıklı'
                  : 'Observability API healthy'
                : locale === 'tr'
                  ? 'apps/observability-dashboard başlatılmalı'
                  : 'Start apps/observability-dashboard'}
            </span>
            <span>
              WorkDesk 360 Observability <span className="muted">·</span> v0.1.0
            </span>
          </footer>
        </div>

        <Dialog open={help} onOpenChange={setHelp}>
          <DialogContent className="app-dialog">
            <DialogTitle>{locale === 'tr' ? 'Sunucu bağlantısı' : 'Server connection'}</DialogTitle>
            <DialogDescription>
              {locale === 'tr'
                ? 'Bu arayüz apps/observability-dashboard REST API uç noktalarından canlı veri okur.'
                : 'This UI reads live telemetry from apps/observability-dashboard REST API endpoints.'}
            </DialogDescription>
            <div className="code-block">
              pnpm --filter observability-dashboard dev{'\n'}
              pnpm --filter observability-dashboard-ui dev
            </div>
            <button className="button primary" onClick={() => setHelp(false)}>
              {t('Got it')}
            </button>
          </DialogContent>
        </Dialog>

        <Dialog open={notifications} onOpenChange={setNotifications}>
          <DialogContent className="app-dialog">
            <DialogTitle>{t('Notifications')}</DialogTitle>
            <DialogDescription>
              {locale === 'tr'
                ? `Toplam ${openIssues} açık hata grubu bulunuyor.`
                : `${openIssues} open issue groups currently tracked.`}
            </DialogDescription>
            <div className="notification-item">
              <Bug size={18} />
              <div>
                <strong>{locale === 'tr' ? 'Açık hata grupları' : 'Open issue groups'}</strong>
                <p>
                  {openIssues} {locale === 'tr' ? 'açık kayıt' : 'open issues'} ·{' '}
                  {summary?.errorEvents ?? 0} {locale === 'tr' ? 'toplam hata olayı' : 'total error events'}
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={search} onOpenChange={setSearch}>
          <DialogContent className="app-dialog">
            <DialogTitle>{t('Search workspace')}</DialogTitle>
            <DialogDescription>{locale === 'tr' ? 'Sayfa veya modül arayın.' : 'Find a section.'}</DialogDescription>
            <input
              className="text-input"
              placeholder={t('Search pages...')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {NAVIGATION.filter((n) =>
              t(n.label).toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale)),
            ).map((n) => (
              <a
                className="search-result"
                key={n.to}
                href={`#${n.to}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(n.to);
                  setSearch(false);
                }}
              >
                <n.icon size={18} />
                {t(n.label)}
                <ArrowUpRight size={15} />
              </a>
            ))}
          </DialogContent>
        </Dialog>
      </div>
    </ScopeContext.Provider>
  );
}
