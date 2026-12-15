import React from 'react'
import { Briefcase, Building2, Edit2, Lock, Package, Trash2 } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../utils/cn'
import { Kalem } from '../malzemeler.hooks'
import { MalzemeDosyalariPopover } from './MalzemeDosyalariPopover'

interface MalzemeListCardProps {
  item: Kalem
  isSelected: boolean
  linkedDossierCount?: number
  onToggleSelect: (id: number) => void
  onEdit: (item: Kalem) => void
  onDelete: (item: Kalem) => void
}

export function MalzemeListCard({
  item,
  isSelected,
  linkedDossierCount = 0,
  onToggleSelect,
  onEdit,
  onDelete
}: MalzemeListCardProps): React.JSX.Element {
  const rawType = (item.tipi || '').toLowerCase()
  const isYapim = rawType === 'yapım' || rawType === 'yapim' || !!item.poz_no
  const isHizmet = rawType.startsWith('hizmet') || !!item.hizmet_sinifi
  const typeLabel = isYapim ? 'Yapım İşi' : isHizmet ? 'Hizmet' : 'Mal Alımı'
  const isLocked = linkedDossierCount > 0

  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-3 bg-white dark:bg-slate-900 border rounded-xl hover:border-blue-300 dark:hover:border-blue-800 hover:shadow-xs transition-all cursor-pointer',
        isSelected
          ? 'border-blue-500 dark:border-blue-700 bg-blue-50/20 dark:bg-blue-950/20'
          : 'border-slate-200/80 dark:border-slate-800'
      )}
      onClick={() => onToggleSelect(item.id)}
    >
      <div onClick={(e) => e.stopPropagation()} className="flex items-center shrink-0">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(item.id)}
          className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-blue-600 focus:ring-blue-500 cursor-pointer"
        />
      </div>

      {item.gorsel_url ? (
        <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0 bg-slate-100 dark:bg-slate-900">
          <img
            src={item.gorsel_url}
            alt={item.kalem_adi}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div
          className={cn(
            'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
            isYapim
              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600'
              : isHizmet
                ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600'
                : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600'
          )}
        >
          {isYapim ? (
            <Building2 className="w-4 h-4" />
          ) : isHizmet ? (
            <Briefcase className="w-4 h-4" />
          ) : (
            <Package className="w-4 h-4" />
          )}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <h4
          className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate"
          title={item.kalem_adi}
        >
          {item.kalem_adi}
        </h4>
        {(item.ozelligi || item.poz_no || item.tasinir_kodu || item.okas_kodu) && (
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            {item.ozelligi && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[320px]">
                {item.ozelligi}
              </span>
            )}
            {item.poz_no && (
              <span className="font-mono font-semibold text-[10px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 px-1.5 py-0.2 rounded">
                POZ: {item.poz_no}
              </span>
            )}
            {item.tasinir_kodu && (
              <span className="font-mono font-semibold text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-1.5 py-0.2 rounded">
                T: {item.tasinir_kodu}
              </span>
            )}
            {item.okas_kodu && (
              <span className="font-mono font-semibold text-[10px] text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-1.5 py-0.2 rounded">
                OKAS: {item.okas_kodu}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
        <span
          className={cn(
            'text-[10px] font-semibold px-2 py-0.5 rounded-full',
            isYapim
              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
              : isHizmet
                ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
          )}
        >
          {typeLabel}
        </span>
        <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
          {item.birim}
        </span>

        <MalzemeDosyalariPopover malzeme={item} />

        <div className="flex items-center gap-0.5 border-l border-slate-200 dark:border-slate-800 pl-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(item)}
            className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg"
            title="Düzenle"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </Button>
          <Button
            title={
              isLocked
                ? `${linkedDossierCount} doğrudan temin dosyasıyla ilişkili olduğu için silinemez`
                : 'Sil'
            }
            variant="ghost"
            size="sm"
            disabled={isLocked}
            onClick={() => onDelete(item)}
            className={cn(
              'h-7 w-7 p-0 rounded-lg',
              isLocked
                ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
            )}
          >
            {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>
    </div>
  )
}
