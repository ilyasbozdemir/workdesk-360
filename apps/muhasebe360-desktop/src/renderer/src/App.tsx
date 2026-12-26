import React, { useEffect, useState } from 'react'
import {
  BookMarked,
  BookOpen,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Coins,
  FileText,
  Library,
  PieChart,
  Receipt,
  Scale,
  Settings,
  ShieldCheck
} from 'lucide-react'
import { Header } from './components/layout/Header'
import { TabsBar } from './components/layout/TabsBar'
import { Badge } from './components/ui/Badge'
import type { PlanTipi } from '../../shared/types'
import { DashboardScreen, type NavTabKey } from './screens/DashboardScreen'
import { ChartOfAccountsScreen } from './screens/ChartOfAccountsScreen'
import { JournalEntriesScreen } from './screens/JournalEntriesScreen'
import { LedgerScreen } from './screens/LedgerScreen'
import { TrialBalanceScreen } from './screens/TrialBalanceScreen'
import { BudgetTrackingScreen } from './screens/BudgetTrackingScreen'
import { TaxDeductionsScreen } from './screens/TaxDeductionsScreen'
import { GuaranteesEscrowScreen } from './screens/GuaranteesEscrowScreen'
import {
  SettingsScreen,
  loadAccountingSettings,
  type AccountingSettings
} from './screens/SettingsScreen'

interface NavItem {
  id: NavTabKey
  label: string
  tabTitle: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  badge?: string
  badgeClass?: string
  sectionLabel: string
  breadcrumb: string
}

const DASHBOARD_ITEM: NavItem = {
  id: 'dashboard',
  label: 'Mali Dashboard',
  tabTitle: 'Dashboard',
  icon: PieChart,
  sectionLabel: 'Genel',
  breadcrumb: 'Mali Hizmetler & Muhasebe Dashboard'
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Harcama İşlemleri',
    items: [
      {
        id: 'budget-tracking',
        label: 'Bütçe & Ödenek',
        tabTitle: 'Bütçe & Ödenek',
        icon: Coins,
        badge: 'Tertip',
        badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        sectionLabel: 'Harcama İşlemleri',
        breadcrumb: 'Analitik Bütçe & Ödenek Masası'
      },
      {
        id: 'tax-deductions',
        label: 'Vergi & Kesintiler',
        tabTitle: 'Vergi & Kesintiler',
        icon: Calculator,
        badge: '‰ 9,48',
        badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
        sectionLabel: 'Harcama İşlemleri',
        breadcrumb: 'Vergi, Karar Pulu & Tevkifat'
      }
    ]
  },
  {
    title: 'Ödeme İşlemleri',
    items: [
      {
        id: 'oeb-drafts',
        label: 'ÖEB Masası',
        tabTitle: 'ÖEB Masası',
        icon: Receipt,
        badge: 'ÖEB',
        badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        sectionLabel: 'Ödeme İşlemleri',
        breadcrumb: 'Ödeme Emri Belgesi (ÖEB)'
      },
      {
        id: 'guarantees-escrow',
        label: 'Teminat & Emanet',
        tabTitle: 'Teminat & Emanet',
        icon: ShieldCheck,
        badge: 'Banka',
        badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
        sectionLabel: 'Ödeme İşlemleri',
        breadcrumb: 'Teminat Mektupları & Emanetler'
      }
    ]
  },
  {
    title: 'Muhasebe İşlemleri',
    items: [
      {
        id: 'mif-drafts',
        label: 'MİF Masası',
        tabTitle: 'MİF Masası',
        icon: FileText,
        badge: 'MİF',
        badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
        sectionLabel: 'Muhasebe İşlemleri',
        breadcrumb: 'Muhasebe İşlem Fişi (MİF)'
      },
      {
        id: 'journal',
        label: 'Yevmiye Kayıtları',
        tabTitle: 'Yevmiye Defteri',
        icon: BookMarked,
        badge: 'Yevmiye',
        badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
        sectionLabel: 'Muhasebe İşlemleri',
        breadcrumb: 'Yevmiye Defteri & Fiş Kayıtları'
      },
      {
        id: 'accounts',
        label: 'Hesap Planı',
        tabTitle: 'Hesap Planı',
        icon: BookOpen,
        badge: 'Plan',
        badgeClass: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
        sectionLabel: 'Muhasebe İşlemleri',
        breadcrumb: 'Hesap Planı'
      }
    ]
  },
  {
    title: 'Defterler & Raporlar',
    items: [
      {
        id: 'ledger',
        label: 'Defter-i Kebir',
        tabTitle: 'Defter-i Kebir',
        icon: Library,
        sectionLabel: 'Defterler & Raporlar',
        breadcrumb: 'Defter-i Kebir (Büyük Defter)'
      },
      {
        id: 'trial-balance',
        label: 'Mizan',
        tabTitle: 'Mizan',
        icon: Scale,
        sectionLabel: 'Defterler & Raporlar',
        breadcrumb: 'Mizan'
      }
    ]
  },
  {
    title: 'Sistem',
    items: [
      {
        id: 'settings',
        label: 'Ayarlar',
        tabTitle: 'Ayarlar',
        icon: Settings,
        sectionLabel: 'Sistem',
        breadcrumb: 'Muhasebe Ayarları & Parametreler'
      }
    ]
  }
]

const ALL_NAV_ITEMS: NavItem[] = [DASHBOARD_ITEM, ...NAV_GROUPS.flatMap((g) => g.items)]

export function App(): React.JSX.Element {
  const [settings, setSettings] = useState<AccountingSettings>(() => loadAccountingSettings())
  const [planTipi, setPlanTipi] = useState<PlanTipi>(() => settings.varsayilanPlan)
  const [openTabs, setOpenTabs] = useState<NavTabKey[]>(['dashboard'])
  const [activeTab, setActiveTab] = useState<NavTabKey>('dashboard')
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('muhasebe360_theme')
    return saved ? saved === 'dark' : true
  })

  useEffect(() => {
    const root = document.documentElement
    if (darkMode) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    localStorage.setItem('muhasebe360_theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  const openOrFocusTab = (tabId: NavTabKey) => {
    setOpenTabs((prev) => (prev.includes(tabId) ? prev : [...prev, tabId]))
    setActiveTab(tabId)
  }

  const closeTab = (tabId: NavTabKey, e: React.MouseEvent) => {
    e.stopPropagation()
    if (openTabs.length <= 1) return
    const nextTabs = openTabs.filter((t) => t !== tabId)
    setOpenTabs(nextTabs)
    if (activeTab === tabId) {
      setActiveTab(nextTabs[nextTabs.length - 1])
    }
  }

  const currentNav = ALL_NAV_ITEMS.find((i) => i.id === activeTab) ?? DASHBOARD_ITEM

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        kurumAdi={settings.kurumAdi}
        maliYil={settings.maliYil}
        planTipi={planTipi}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenSettings={() => openOrFocusTab('settings')}
      />

      <TabsBar
        openTabs={openTabs}
        activeTab={activeTab}
        items={ALL_NAV_ITEMS.map((i) => ({ id: i.id, title: i.tabTitle, icon: i.icon }))}
        onSelect={setActiveTab}
        onClose={closeTab}
      />

      {/* Ana Gövde: Sol Sidebar + İçerik */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <aside
          className={`h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 flex flex-col justify-between shrink-0 select-none z-30 relative ${
            isCollapsed ? 'w-16' : 'w-64'
          }`}
        >
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="absolute -right-3 top-6 z-50 w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md hover:scale-110 transition-transform"
            title={isCollapsed ? 'Menüyü Genişlet' : 'Menüyü Daralt'}
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>

          <div className="flex-1 p-3 overflow-y-auto space-y-3 min-h-0 custom-scrollbar">
            {/* Hesap Planı Modu */}
            {!isCollapsed && (
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-950 p-1">
                <button
                  onClick={() => setPlanTipi('kamu')}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                    planTipi === 'kamu'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Kamu (5018)
                </button>
                <button
                  onClick={() => setPlanTipi('ozel')}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                    planTipi === 'ozel'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Özel (THP)
                </button>
              </div>
            )}

            {/* Mali Dashboard */}
            <button
              onClick={() => openOrFocusTab('dashboard')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-emerald-600 text-white font-bold shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Mali Hizmetler & Muhasebe Dashboard"
            >
              <PieChart size={16} className="shrink-0" />
              {!isCollapsed && <span className="flex-1">Mali Dashboard</span>}
            </button>

            {/* Grup Menüleri */}
            <div className="space-y-3 pt-1">
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1">
                  {!isCollapsed && (
                    <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      {group.title}
                    </div>
                  )}
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const isActive = activeTab === item.id
                    return (
                      <button
                        key={item.id}
                        onClick={() => openOrFocusTab(item.id)}
                        title={item.label}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                          isActive
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/25'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                        }`}
                      >
                        <Icon size={15} className="shrink-0" />
                        {!isCollapsed && (
                          <>
                            <span className="flex-1 truncate">{item.label}</span>
                            {item.badge && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                  item.badgeClass ?? ''
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
            {!isCollapsed && <span>WorkDesk 360 • v1.0.0-alpha.1</span>}
            <Badge variant="amber" className="px-1.5 py-0 text-[8px] font-black">
              BETA
            </Badge>
          </div>
        </aside>

        {/* Çalışma Alanı */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <div className="px-4 sm:px-6 py-2 bg-white/70 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-500">Muhasebe 360</span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {currentNav.sectionLabel}
              </span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {currentNav.breadcrumb}
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase text-slate-400">
              Çift Kayıt: Aktif
            </span>
          </div>

          <main className="flex-1 p-4 sm:p-6 overflow-y-auto custom-scrollbar min-h-0 min-w-0">
            {activeTab === 'dashboard' && (
              <DashboardScreen planTipi={planTipi} onNavigate={openOrFocusTab} />
            )}
            {activeTab === 'budget-tracking' && <BudgetTrackingScreen />}
            {activeTab === 'tax-deductions' && (
              <TaxDeductionsScreen
                planTipi={planTipi}
                onCreatedDraft={() => openOrFocusTab('journal')}
              />
            )}
            {activeTab === 'mif-drafts' && (
              <JournalEntriesScreen
                planTipi={planTipi}
                filterFisTuru="mif"
                title="Muhasebe İşlem Fişi (MİF) Masası"
                subtitle="Doğrudan temin ve mali süreçlerden üretilen resmî MİF kayıtları"
              />
            )}
            {activeTab === 'oeb-drafts' && (
              <JournalEntriesScreen
                planTipi={planTipi}
                filterFisTuru="oeb"
                title="Ödeme Emri Belgesi (ÖEB) Masası"
                subtitle="Hazine ve Maliye Bakanlığı Muhasebat GM standartlarında ÖEB kayıtları"
              />
            )}
            {activeTab === 'guarantees-escrow' && <GuaranteesEscrowScreen />}
            {activeTab === 'journal' && <JournalEntriesScreen planTipi={planTipi} />}
            {activeTab === 'accounts' && <ChartOfAccountsScreen planTipi={planTipi} />}
            {activeTab === 'ledger' && <LedgerScreen planTipi={planTipi} />}
            {activeTab === 'trial-balance' && <TrialBalanceScreen planTipi={planTipi} />}
            {activeTab === 'settings' && (
              <SettingsScreen
                settings={settings}
                darkMode={darkMode}
                onToggleDarkMode={() => setDarkMode((d) => !d)}
                onSave={(next) => {
                  setSettings(next)
                  setPlanTipi(next.varsayilanPlan)
                }}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  )
}

export default App
