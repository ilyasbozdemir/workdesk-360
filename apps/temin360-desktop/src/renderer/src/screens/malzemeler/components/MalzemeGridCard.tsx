import React from 'react'
import { Edit2, Trash2, Building2, Briefcase, Package, FolderOpen, Lock } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../utils/cn'
import { Kalem } from '../malzemeler.hooks'
import { MalzemeDosyalariPopover } from './MalzemeDosyalariPopover'

interface MalzemeGridCardProps {
  item: Kalem
  isSelected: boolean
  linkedDossierCount?: number
  onToggleSelect: (id: number) => void
  onEdit: (item: Kalem) => void
  onDelete: (item: Kalem) => void
}

export function MalzemeGridCard({
  item,
  isSelected,
  linkedDossierCount = 0,
  onToggleSelect,
  onEdit,
  onDelete
}: MalzemeGridCardProps): React.JSX.Element {
  const rawType = (item.tipi || '').toLowerCase()
  const isYapim = rawType === 'yapım' || rawType === 'yapim' || !!item.poz_no
  const isHizmet = rawType.startsWith('hizmet') || !!item.hizmet_sinifi
  const isLocked = linkedDossierCount > 0

  const typeLabel = isYapim ? 'Yapım İşi' : isHizmet ? 'Hizmet' : 'Mal Alımı'

  return (
    <div
      className={cn(
        'flex flex-col p-4 bg-white dark:bg-slate-900 border rounded-2xl hover:border-blue-400 dark:hover:border-blue-700 hover:shadow-md transition-all group relative cursor-pointer overflow-hidden',
        isSelected
          ? 'border-blue-500 dark:border-blue-700 bg-blue-50/20 dark:bg-blue-950/30 ring-1 ring-blue-500/20'
          : 'border-slate-200/90 dark:border-slate-800'
      )}
      onClick={() => onToggleSelect(item.id)}
    >
      {/* Üst Satır: Seçim + Tür Rozeti + Hızlı Aksiyonlar */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div onClick={(e) => e.stopPropagation()} className="flex items-center">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggleSelect(item.id)}
              className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </div>

          <span
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold',
              isYapim
                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                : isHizmet
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                  : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
            )}
          >
            {isYapim ? (
              <Building2 className="w-3 h-3 shrink-0" />
            ) : isHizmet ? (
              <Briefcase className="w-3 h-3 shrink-0" />
            ) : (
              <Package className="w-3 h-3 shrink-0" />
            )}
            <span>{typeLabel}</span>
          </span>
        </div>

        <div
          className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          <MalzemeDosyalariPopover
            malzeme={item}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                title="Kullanıldığı Doğrudan Temin Dosyaları"
                className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg"
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </Button>
            }
          />
          <Button
            variant="ghost"
            size="sm"
            title="Düzenle"
            onClick={() => onEdit(item)}
            className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg"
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

      {item.gorsel_url && (
        <div className="w-full h-32 mb-3 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800 flex items-center justify-center">
          <img
            src={item.gorsel_url}
            alt={item.kalem_adi}
            className="w-full h-full object-contain"
          />
        </div>
      )}

      <h4
        className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1.5 leading-snug line-clamp-2"
        title={item.kalem_adi}
      >
        {item.kalem_adi}
      </h4>

      {item.ozelligi && (
        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-2.5">
          {item.ozelligi}
        </p>
      )}

      {(item.tasinir_kodu || item.poz_no || item.hizmet_sinifi || item.okas_kodu) && (
        <div className="flex flex-wrap gap-1 mb-3">
          {item.tasinir_kodu && (
            <span className="font-mono font-semibold text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200/60 dark:border-emerald-800/40 px-1.5 py-0.5 rounded-md">
              T: {item.tasinir_kodu}
            </span>
          )}
          {item.poz_no && (
            <span className="font-mono font-semibold text-[10px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 border border-amber-200/60 dark:border-amber-800/40 px-1.5 py-0.5 rounded-md">
              Poz: {item.poz_no} {item.poz_yili ? `(${item.poz_yili})` : ''}
            </span>
          )}
          {item.hizmet_sinifi && (
            <span className="font-semibold text-[10px] text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200/60 dark:border-indigo-800/40 px-1.5 py-0.5 rounded-md">
              {item.hizmet_sinifi}
            </span>
          )}
          {item.okas_kodu && (
            <span className="font-mono font-semibold text-[10px] text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30 border border-purple-200/60 dark:border-purple-800/40 px-1.5 py-0.5 rounded-md">
              OKAS: {item.okas_kodu}
            </span>
          )}
        </div>
      )}

      <div className="mt-auto border-t border-slate-100 dark:border-slate-800/80 pt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md shrink-0">
            {item.birim}
          </span>
          {item.barkod_id && (
            <span
              className="font-mono text-[10px] text-slate-400 dark:text-slate-500 truncate"
              title={`Barkod / ID: ${item.barkod_id}`}
            >
              #{item.barkod_id}
            </span>
          )}
        </div>
        <div onClick={(e) => e.stopPropagation()} className="shrink-0">
          <MalzemeDosyalariPopover malzeme={item} />
        </div>
      </div>
    </div>
  )
}
