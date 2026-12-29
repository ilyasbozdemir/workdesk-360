import React from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { TrendingUp } from 'lucide-react'
import type { DashboardStats } from '../home.hooks'

interface HomeChartsSectionProps {
  stats: DashboardStats
  isLoading: boolean
  formatCurrency: (value: number) => string
}

function formatCompactTRY(value: number): string {
  if (!value) return '0'
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.', ',')}M`
  if (value >= 1_000) return `${Math.round(value / 1_000)}B`
  return String(Math.round(value))
}

export const HomeChartsSection: React.FC<HomeChartsSectionProps> = ({
  stats,
  isLoading,
  formatCurrency
}) => {
  const aylikData = stats.aylikHarcamalar || []
  const hasAylikData = aylikData.some((d) => (d.tutar || 0) > 0)
  const yillikToplam = aylikData.reduce((acc, d) => acc + (d.tutar || 0), 0)

  if (isLoading) {
    return (
      <div className="h-80 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 animate-pulse" />
    )
  }

  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Aylık Harcama Trendi
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Dönem içi aylara göre yaklaşık maliyet / harcama dağılımı
          </p>
        </div>
        <span className="text-xs font-black text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-3 py-1 rounded-xl border border-blue-200 dark:border-blue-900/60 font-mono whitespace-nowrap">
          {formatCurrency(yillikToplam)}
        </span>
      </div>

      <div className="w-full h-64 min-w-0 min-h-[256px]">
        {hasAylikData ? (
          <ResponsiveContainer width="100%" height={256} minWidth={0} initialDimension={{ width: 600, height: 256 }}>
            <AreaChart data={aylikData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="homeSpendingGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} vertical={false} />
              <XAxis
                dataKey="ay"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactTRY}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={50}
              />
              <Tooltip
                formatter={(value) => [formatCurrency(Number(value || 0)), 'Harcama']}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  fontWeight: 600
                }}
              />
              <Area
                type="monotone"
                dataKey="tutar"
                stroke="#2563eb"
                strokeWidth={2.5}
                fill="url(#homeSpendingGradient)"
                activeDot={{ r: 5, strokeWidth: 0, fill: '#1d4ed8' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-4">
            <TrendingUp className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-xs font-semibold">Henüz aylık harcama verisi bulunmuyor.</p>
          </div>
        )}
      </div>
    </div>
  )
}
