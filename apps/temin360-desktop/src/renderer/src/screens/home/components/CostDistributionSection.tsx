import React from 'react'
import { Cell, Pie, PieChart as RechartsPieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { PieChart } from 'lucide-react'
import type { DashboardStats } from '../home.hooks'

interface CostDistributionSectionProps {
  stats: DashboardStats
  totalCat: number
  malPct: number
  hizmetPct: number
  yapimPct: number
  danismanlikPct: number
  formatCurrency: (value: number) => string
}

const CHART_ITEMS = [
  { key: 'mal', label: 'Mal Alımı', color: '#3b82f6' },
  { key: 'hizmet', label: 'Hizmet Alımı', color: '#6366f1' },
  { key: 'yapim', label: 'Yapım İşi', color: '#f59e0b' },
  { key: 'danismanlik', label: 'Danışmanlık', color: '#a855f7' }
] as const

export const CostDistributionSection: React.FC<CostDistributionSectionProps> = ({
  stats,
  totalCat,
  malPct,
  hizmetPct,
  yapimPct,
  danismanlikPct,
  formatCurrency
}) => {
  const pieData = [
    { name: 'Mal Alımı', value: Number(stats.malYaklasikMaliyet || 0), pct: malPct, color: CHART_ITEMS[0].color },
    { name: 'Hizmet Alımı', value: Number(stats.hizmetYaklasikMaliyet || 0), pct: hizmetPct, color: CHART_ITEMS[1].color },
    { name: 'Yapım İşi', value: Number(stats.yapimYaklasikMaliyet || 0), pct: yapimPct, color: CHART_ITEMS[2].color },
    { name: 'Danışmanlık', value: Number(stats.danismanlikYaklasikMaliyet || 0), pct: danismanlikPct, color: CHART_ITEMS[3].color }
  ].filter((d) => d.value > 0)

  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <PieChart className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Alım Türlerine Göre Maliyet Dağılımı
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            4734 Sayılı Kanun kapsamındaki Mal, Hizmet, Yapım ve Danışmanlık harcamaları
          </p>
        </div>
        <span className="text-xs font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 font-mono">
          {formatCurrency(totalCat)}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* Donut Chart */}
        <div className="md:col-span-5 h-52 min-w-0 min-h-[208px] relative">
          {pieData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={208} minWidth={0} initialDimension={{ width: 280, height: 208 }}>
                <RechartsPieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name, item) => [
                      `${formatCurrency(Number(value || 0))} (%${item?.payload?.pct ?? 0})`,
                      String(name || '')
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      fontWeight: 600
                    }}
                  />
                </RechartsPieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Toplam
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-white font-mono leading-tight mt-0.5">
                  {formatCurrency(totalCat)}
                </span>
              </div>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-4">
              <PieChart className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs font-semibold">Dağılım verisi yok</p>
            </div>
          )}
        </div>

        {/* Dağılım İstatistik Kutuları */}
        <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
            <div className="flex items-center justify-between text-xs text-blue-700 dark:text-blue-400 font-bold mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                Mal Alımı
              </span>
              <span>%{malPct}</span>
            </div>
            <div className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {formatCurrency(stats.malYaklasikMaliyet)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {stats.malDosyaSayisi || 0} dosya
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50">
            <div className="flex items-center justify-between text-xs text-indigo-700 dark:text-indigo-400 font-bold mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                Hizmet Alımı
              </span>
              <span>%{hizmetPct}</span>
            </div>
            <div className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {formatCurrency(stats.hizmetYaklasikMaliyet)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {stats.hizmetDosyaSayisi || 0} dosya
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
            <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 font-bold mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                Yapım İşi
              </span>
              <span>%{yapimPct}</span>
            </div>
            <div className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {formatCurrency(stats.yapimYaklasikMaliyet)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {stats.yapimDosyaSayisi || 0} dosya
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/50">
            <div className="flex items-center justify-between text-xs text-purple-700 dark:text-purple-400 font-bold mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                Danışmanlık
              </span>
              <span>%{danismanlikPct}</span>
            </div>
            <div className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {formatCurrency(stats.danismanlikYaklasikMaliyet)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {stats.danismanlikDosyaSayisi || 0} dosya
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
