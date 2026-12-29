import React from 'react'
import { AlertTriangle } from 'lucide-react'
import type { OverlapWarningItem } from './types'

interface KomisyonOverlapWarningProps {
  warnings: OverlapWarningItem[]
}

export const KomisyonOverlapWarning: React.FC<KomisyonOverlapWarningProps> = ({ warnings }) => {
  if (!warnings || warnings.length === 0) return null

  return (
    <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 shadow-2xs animate-in fade-in">
      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
      <div className="space-y-1">
        <p className="font-bold">
          Görevler Ayrılığı Uyarısı (4734 KİK / Doğrudan Temin Tebliği)
        </p>
        <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
          Muayene Kabul ve Tespit Komisyonu ile bu sekmede aynı personel görevlendirilmiş:{' '}
          <span className="font-bold">
            {warnings
              .map((w) => `${w.adSoyad} (${w.maliyetGorev} / ${w.muayeneGorev})`)
              .join(', ')}
          </span>
          . Denetim ve görevler ayrılığı ilkesi gereği bu kişilerin farklı komisyonlarda ayrıştırılması önerilir.
        </p>
      </div>
    </div>
  )
}
