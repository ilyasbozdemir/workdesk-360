import React from 'react'
import { Coins, Moon, Settings, Sun } from 'lucide-react'
import type { PlanTipi } from '../../../../shared/types'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'

interface HeaderProps {
  kurumAdi: string
  maliYil: number
  planTipi: PlanTipi
  darkMode: boolean
  onToggleDarkMode: () => void
  onOpenSettings: () => void
}

export const Header: React.FC<HeaderProps> = ({
  kurumAdi,
  maliYil,
  planTipi,
  darkMode,
  onToggleDarkMode,
  onOpenSettings
}) => {
  return (
    <header className="h-11 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between gap-3 select-none">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0">
          <Coins size={14} />
        </div>
        <span className="font-extrabold text-xs tracking-tight text-slate-900 dark:text-white">
          MUHASEBE 360
        </span>
        <span className="text-slate-300 dark:text-slate-700">|</span>
        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">{kurumAdi}</span>
        <Badge variant="secondary" className="font-mono">
          {maliYil}
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="emerald">{planTipi === 'kamu' ? 'Kamu (5018)' : 'Özel (THP)'}</Badge>
        <Button
          variant="outline"
          size="sm"
          onClick={onToggleDarkMode}
          className="h-7 px-2.5 gap-1.5 text-[11px]"
          title={darkMode ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
        >
          {darkMode ? <Sun size={13} className="text-amber-400" /> : <Moon size={13} />}
          <span>{darkMode ? 'Light' : 'Dark'}</span>
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={onOpenSettings}
          className="h-7 w-7"
          title="Ayarlar"
        >
          <Settings size={13} />
        </Button>
      </div>
    </header>
  )
}
