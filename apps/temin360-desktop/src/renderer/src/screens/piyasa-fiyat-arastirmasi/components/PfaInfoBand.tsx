import React from 'react'
import { ShieldCheck } from 'lucide-react'
import { formatPfaCurrency } from '../index.utils'

interface PfaInfoBandProps {
  toplamYaklasikMaliyet: number
}

export function PfaInfoBand({ toplamYaklasikMaliyet }: PfaInfoBandProps): React.JSX.Element {
  return (
    <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-900 dark:text-blue-200">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
        <span>
          <strong>KİK Madde 22/d Kuralı:</strong> İhtiyaç duyulan mal ve hizmet alımlarında piyasa
          fiyat araştırması yapılarak en az 3 geçerli teklif toplanması ve Harcama Yetkilisi onayına
          sunulması esastır. Bu masa, kayıtlı teklif mektuplarının havuz yeterliliğini takip eder.
        </span>
      </div>
      <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300 shrink-0">
        Toplam Yaklaşık Maliyet Hacmi: {formatPfaCurrency(toplamYaklasikMaliyet)}
      </div>
    </div>
  )
}
