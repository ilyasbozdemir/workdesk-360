import React from 'react'
import { Archive, Boxes, TrendingUp, ShieldCheck, FileText } from 'lucide-react'
import { Ambar, AmbarStok, AmbarHareket, TifKayit } from '../ambar.hooks'
import type { AmbarTabType } from './AmbarTabsHeader'

interface AmbarMetricsProps {
  ambarlar: Ambar[]
  stoklar: AmbarStok[]
  hareketler: AmbarHareket[]
  tifler: TifKayit[]
  activeTab: AmbarTabType
  onSelectTab: (tab: AmbarTabType) => void
}

export const AmbarMetrics: React.FC<AmbarMetricsProps> = ({
  ambarlar,
  stoklar,
  hareketler,
  tifler,
  activeTab,
  onSelectTab
}) => {
  const totalStockItems = stoklar.reduce((sum, s) => sum + (Number(s.toplam_miktar) || 0), 0)
  const totalStockValue = stoklar.reduce((sum, s) => sum + (Number(s.toplam_tutar) || 0), 0)
  const zimmetCount = hareketler.filter((h) => h.hareket_turu === 'zimmet').length

  const cards: Array<{
    tab: AmbarTabType
    title: string
    subtitle: string
    value: string
    icon: React.ElementType
    iconClass: string
    activeClass: string
    hoverClass: string
    monoSmall?: boolean
  }> = [
    {
      tab: 'ambarlar',
      title: 'Tanımlı Ambarlar',
      subtitle: 'Aktif depo havuzu',
      value: String(ambarlar.length),
      icon: Archive,
      iconClass: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
      activeClass: 'border-blue-500 ring-1 ring-blue-500/30 bg-blue-50/30 dark:bg-blue-950/20',
      hoverClass: 'hover:border-blue-400'
    },
    {
      tab: 'stoklar',
      title: 'Stok Kalem Çeşidi',
      subtitle: `${totalStockItems.toLocaleString('tr-TR')} birim mevcut`,
      value: String(stoklar.length),
      icon: Boxes,
      iconClass: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
      activeClass:
        'border-emerald-500 ring-1 ring-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-950/20',
      hoverClass: 'hover:border-emerald-400'
    },
    {
      tab: 'hareketler',
      title: 'Zimmet & Hareket',
      subtitle: `${hareketler.length} toplam hareket`,
      value: String(zimmetCount),
      icon: ShieldCheck,
      iconClass: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400',
      activeClass:
        'border-indigo-500 ring-1 ring-indigo-500/30 bg-indigo-50/30 dark:bg-indigo-950/20',
      hoverClass: 'hover:border-indigo-400'
    },
    {
      tab: 'tifler',
      title: 'Toplam Stok Değeri',
      subtitle: `${tifler.length} TİF belgesi`,
      value: `${totalStockValue.toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })} ₺`,
      icon: totalStockValue > 0 ? TrendingUp : FileText,
      iconClass: 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
      activeClass:
        'border-amber-500 ring-1 ring-amber-500/30 bg-amber-50/30 dark:bg-amber-950/20',
      hoverClass: 'hover:border-amber-400',
      monoSmall: true
    }
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 shrink-0">
      {cards.map((card) => {
        const Icon = card.icon
        const isActive = activeTab === card.tab
        return (
          <button
            key={card.tab}
            type="button"
            onClick={() => onSelectTab(card.tab)}
            className={`px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-3 transition-all cursor-pointer ${
              card.hoverClass
            } ${
              isActive ? card.activeClass : 'border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.iconClass}`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {card.title}
                </div>
                <div className="text-[10px] text-slate-400 truncate">{card.subtitle}</div>
              </div>
              <div
                className={`font-extrabold text-slate-900 dark:text-white font-mono shrink-0 ${
                  card.monoSmall ? 'text-xs sm:text-sm' : 'text-base'
                }`}
              >
                {card.value}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
