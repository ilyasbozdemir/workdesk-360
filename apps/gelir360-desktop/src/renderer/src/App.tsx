import React, { useState } from 'react'
import {
  Landmark,
  Sun,
  Moon,
  Minus,
  Square,
  X,
  FileText,
  Gavel,
  ScrollText,
  LayoutDashboard,
  MapPin
} from 'lucide-react'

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
    <div
      style={{ backgroundColor: 'var(--theme-bg-100)', color: 'var(--theme-text-100)' }}
      className="h-screen flex flex-col overflow-hidden transition-colors duration-200"
    >
      {/* Üst Başlık / Pencere Kontrolleri (TEMİN 360 WindowControls standardı) */}
      <header
        style={{
          backgroundColor: 'var(--theme-bg-200)',
          borderColor: 'var(--theme-border-100)'
        }}
        className="h-9 pl-3 pr-0 border-b flex items-center justify-between app-drag-region shrink-0"
      >
        <div className="flex items-center gap-2">
          <div
            style={{ backgroundColor: 'var(--theme-primary)' }}
            className="w-5 h-5 rounded-md flex items-center justify-center text-white"
          >
            <Landmark size={12} />
          </div>
          <span className="text-xs font-bold tracking-tight">GELİR 360</span>
          <span className="text-[11px]" style={{ color: 'var(--theme-text-200)' }}>
            — 2886 Devlet İhale Yönetimi
          </span>
        </div>

        <div className="flex items-center h-9 mr-0 shrink-0 app-no-drag">
          <button
            onClick={toggleTheme}
            aria-label={isDark ? 'Açık Tema' : 'Koyu Tema'}
            className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={isDark ? 'Açık Tema' : 'Koyu Tema'}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => window.gelirAPI?.minimizeWindow()}
            aria-label="Simge Durumuna Küçült"
            className="w-9 h-9 sm:w-10 sm:h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Simge Durumuna Küçült"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.gelirAPI?.maximizeWindow()}
            aria-label="Ekranı Kapla / Geri Getir"
            className="w-9 h-9 sm:w-10 sm:h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Ekranı Kapla / Geri Getir"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            onClick={() => window.gelirAPI?.closeWindow()}
            aria-label="Pencereyi Kapat"
            className="w-9 h-9 sm:w-10 sm:h-9 flex items-center justify-center text-slate-500 hover:text-white hover:bg-rose-600 transition-colors cursor-pointer"
            title="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Yan Menü (Modül Hazırlık Kabuğu) */}
        <aside
          style={{
            backgroundColor: 'var(--theme-bg-200)',
            borderColor: 'var(--theme-border-100)'
          }}
          className="w-56 border-r p-3 flex flex-col gap-1 shrink-0"
        >
          <button
            style={{ backgroundColor: 'var(--theme-primary)', color: '#fff' }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold"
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
          {['Taşınmaz Kartları', '2886 İhale Dosyaları', 'Evrak Zinciri', 'Meclis & Encümen'].map(
            (label) => (
              <div
                key={label}
                style={{ color: 'var(--theme-text-200)' }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs opacity-65 select-none"
              >
                <MapPin size={14} />
                <span>{label}</span>
              </div>
            )
          )}
        </aside>

        {/* Tek Ana Ekran */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          <div
            style={{
              backgroundColor: 'var(--theme-card-bg)',
              borderColor: 'var(--theme-card-border)'
            }}
            className="p-6 rounded-2xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div>
              <span
                style={{
                  backgroundColor: 'rgba(37, 99, 235, 0.1)',
                  color: 'var(--theme-primary)'
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
              >
                2886 Sayılı Devlet İhale Kanunu · Temiz Başlangıç Kabuğu
              </span>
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
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {STAGES.map((stage) => {
              const Icon = stage.icon
              return (
                <div
                  key={stage.title}
                  style={{
                    backgroundColor: 'var(--theme-card-bg)',
                    borderColor: 'var(--theme-card-border)'
                  }}
                  className="p-5 rounded-2xl border space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon size={17} style={{ color: 'var(--theme-primary)' }} />
                      <h2 className="text-sm font-semibold">{stage.title}</h2>
                    </div>
                    <span
                      style={{
                        backgroundColor: 'var(--theme-bg-300)',
                        color: 'var(--theme-text-200)'
                      }}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded"
                    >
                      {stage.badge}
                    </span>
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
                </div>
              )
            })}
          </div>
        </main>
      </div>
    </div>
  )
}

export default App
