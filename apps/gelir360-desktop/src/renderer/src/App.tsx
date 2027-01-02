import React, { useState } from 'react'
import {
  Landmark,
  FileText,
  Gavel,
  ScrollText,
  LayoutDashboard,
  MapPin
} from 'lucide-react'
import {
  DesktopShell,
  DesktopTitlebar,
  DesktopFooter,
  SidebarShell,
  Badge,
  Card
} from '@worksuite-360/ui'

const STAGES = [
  {
    title: '1. İhale Öncesi Hazırlık',
    badge: '5393 / Tapu',
    icon: ScrollText,
    items: [
      'Kıymet Takdir Komisyonu Kararı (Muhammen Bedel)',
      'Meclis / Encümen Karar Taslakları (Md. 18/e, Md. 34/g)',
      'Cins Tashihi ve Kadastro/Tapu Yazışmaları'
    ]
  },
  {
    title: '2. 2886 İhale Süreci',
    badge: 'Md. 35 / Md. 45',
    icon: Gavel,
    items: [
      'İhale Onay Belgesi, BİK & Askı-İndirme Tutanakları',
      'İdari ve Teknik Şartname Seti (%3 Geçici Teminat)',
      'Zarf Açma, Pey Sürme ve Komisyon Karar Tutanakları'
    ]
  },
  {
    title: '3. Tescil ve Teslim',
    badge: 'Sözleşme / Tapu',
    icon: FileText,
    items: [
      'Kesinleşen İhale Kararı Tebligatı (15 Gün)',
      'Satış / Kira Sözleşmesi ve Yer Teslim Tutanağı (%6 Kesin Teminat)',
      'Tapu Ferağ / Tescil Üst Yazısı'
    ]
  }
]

const PLANNED_MODULES = [
  'Taşınmaz Kartları',
  '2886 İhale Dosyaları',
  'Evrak Zinciri',
  'Meclis & Encümen'
]

export const App: React.FC = () => {
  const [isDark, setIsDark] = useState(false)

  const toggleTheme = (): void => {
    setIsDark((prev) => {
      const next = !prev
      document.documentElement.classList.toggle('dark', next)
      return next
    })
  }

  return (
    <DesktopShell
      titlebar={
        <DesktopTitlebar
          title="GELİR 360"
          subtitle="2886 Devlet İhale Yönetimi"
          icon={
            <div
              style={{ backgroundColor: 'var(--theme-primary)' }}
              className="w-5 h-5 rounded-md flex items-center justify-center text-white"
            >
              <Landmark size={12} />
            </div>
          }
          isDark={isDark}
          onToggleTheme={toggleTheme}
          windowControls={{
            onMinimize: () => window.gelirAPI?.minimizeWindow(),
            onMaximize: () => window.gelirAPI?.maximizeWindow(),
            onClose: () => window.gelirAPI?.closeWindow()
          }}
        />
      }
      sidebar={
        <SidebarShell
          showCollapseToggle={false}
          expandedWidthClassName="w-56"
          className="shadow-none"
        >
          <div className="p-3 flex flex-col gap-1">
            <button
              type="button"
              style={{ backgroundColor: 'var(--theme-primary)', color: '#fff' }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <LayoutDashboard size={15} />
              <span>Ana Ekran</span>
            </button>
            <div
              className="mt-4 px-3 text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--theme-text-200)' }}
            >
              Planlanan Modüller
            </div>
            {PLANNED_MODULES.map((label) => (
              <div
                key={label}
                style={{ color: 'var(--theme-text-200)' }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs opacity-65 select-none"
              >
                <MapPin size={14} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </SidebarShell>
      }
      footer={
        <DesktopFooter
          institutionName="KAMU 360 · Gelir & Taşınmaz Modülü"
          metaItems={[{ label: 'Mevzuat', value: '2886 Sayılı Kanun' }]}
          version="1.0.0-alpha.1"
        />
      }
      mainClassName="p-6 space-y-6"
    >
      <Card
        style={{
          backgroundColor: 'var(--theme-card-bg)',
          borderColor: 'var(--theme-card-border)'
        }}
        className="p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <Badge variant="default" className="text-[11px] px-2.5 py-1">
            2886 Sayılı Devlet İhale Kanunu · Ortak UI Kabuğu
          </Badge>
          <h1 className="text-xl font-bold mt-3">Gelir 360 Çalışma Masası</h1>
          <p className="text-xs mt-1 max-w-2xl" style={{ color: 'var(--theme-text-200)' }}>
            Tek veri girişi (Ada / Parsel / Yüzölçümü / Mevcut &amp; Yeni Cinsi) ile ihale
            öncesi idari kararlardan tapu ferağ üst yazısına kadar tüm evrak zincirini
            üretecek modüler kabuk hazır.
          </p>
        </div>
        <code
          style={{
            backgroundColor: 'var(--theme-bg-300)',
            color: 'var(--theme-text-200)'
          }}
          className="text-[11px] px-3 py-1.5 rounded-lg font-mono self-start md:self-center"
        >
          dev.ilyasbozdemir.gelir360
        </code>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {STAGES.map((stage) => {
          const Icon = stage.icon
          return (
            <Card
              key={stage.title}
              style={{
                backgroundColor: 'var(--theme-card-bg)',
                borderColor: 'var(--theme-card-border)'
              }}
              className="p-5 rounded-2xl space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon size={17} style={{ color: 'var(--theme-primary)' }} />
                  <h2 className="text-sm font-semibold">{stage.title}</h2>
                </div>
                <Badge variant="secondary" className="text-[10px] px-2 py-0.5 rounded">
                  {stage.badge}
                </Badge>
              </div>
              <ul className="space-y-1.5 text-xs" style={{ color: 'var(--theme-text-200)' }}>
                {stage.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      style={{ backgroundColor: 'var(--theme-primary)' }}
                      className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )
        })}
      </div>
    </DesktopShell>
  )
}

export default App
