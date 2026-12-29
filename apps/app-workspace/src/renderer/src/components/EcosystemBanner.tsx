import React from 'react'
import { ShieldCheck, Layers, FolderSync, Sparkles } from 'lucide-react'

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: 'Temin 360 Koruma Altında',
    description:
      'Mevcut .temin arşivleri, SQLite veritabanı, NSIS kurulum altyapısı ve release kanalı bağımsız ve güvendedir.',
    iconStyle: {
      backgroundColor: 'var(--theme-badge-installed-bg)',
      color: 'var(--theme-badge-installed-text)'
    }
  },
  {
    icon: FolderSync,
    title: 'Birleşik Dosya 360',
    description:
      'Hızlı Arama, Etiketler/Koleksiyonlar, Yinelenen Dosyalar ve Temizlik/Karantina tek bir güçlü masaüstü aracında birleşmektedir.',
    iconStyle: {
      backgroundColor: 'var(--theme-badge-planned-bg)',
      color: 'var(--theme-badge-planned-text)'
    }
  },
  {
    icon: Layers,
    title: 'Doğrulanabilir Manifestolar',
    description:
      'Tüm ürünler sürümlü, benzersiz appId ve şema denetimine sahip yerel manifestolar üzerinden doğrulanır.',
    iconStyle: {
      backgroundColor: 'var(--theme-bg-300)',
      color: 'var(--theme-text-100)'
    }
  }
]

export const EcosystemBanner: React.FC = () => {
  return (
    <section
      style={{
        backgroundColor: 'var(--theme-card-bg)',
        borderColor: 'var(--theme-border-100)'
      }}
      className="relative rounded-2xl border overflow-hidden shadow-xs backdrop-blur-md"
    >
      <div className="h-[3px] w-full bg-gradient-to-r from-blue-600 via-sky-400 to-emerald-500" />

      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 mb-1.5">
              <Sparkles size={11} />
              WorkSuite 360 Ekosistemi
            </div>
            <h2
              className="text-lg sm:text-xl font-bold tracking-tight"
              style={{ color: 'var(--theme-text-100)' }}
            >
              Tüm Kamu Uygulamaları Tek Çalışma Alanında
            </h2>
            <p className="text-xs mt-1 max-w-2xl" style={{ color: 'var(--theme-text-200)' }}>
              Kurulu araçları tek tıkla başlatın, geliştirme aşamasındaki modülleri takip edin ve
              manifesto ayrıntılarını inceleyin.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                style={{
                  backgroundColor: 'var(--theme-bg-100)',
                  borderColor: 'var(--theme-border-100)'
                }}
                className="flex items-start gap-3 p-3.5 rounded-xl border transition-colors"
              >
                <div style={item.iconStyle} className="p-2 rounded-lg shrink-0">
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <h4
                    className="text-xs font-semibold"
                    style={{ color: 'var(--theme-text-100)' }}
                  >
                    {item.title}
                  </h4>
                  <p
                    className="text-[11px] mt-1 leading-relaxed"
                    style={{ color: 'var(--theme-text-200)' }}
                  >
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
