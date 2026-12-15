import React from 'react'
import { Building2, CreditCard, Edit2, Mail, MapPin, Phone, Star, Trash2, User } from 'lucide-react'
import { maskIban } from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'

interface FirmaGridProps {
  filtered: any[]
  handleViewClick: (firma: any) => void
  openEditModal: (e: React.MouseEvent, firma: any) => void
  handleDelete: (e: React.MouseEvent, id: number) => void
}

export const FirmaGrid: React.FC<FirmaGridProps> = ({
  filtered,
  handleViewClick,
  openEditModal,
  handleDelete
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {filtered.map((firma) => {
        const isBlacklisted = firma.kara_liste === 1
        return (
          <div
            key={firma.id}
            onClick={() => handleViewClick(firma)}
            className={`flex flex-col p-4 bg-white dark:bg-slate-900 border rounded-2xl hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-md transition-all duration-200 group relative cursor-pointer overflow-hidden ${
              isBlacklisted
                ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/10'
                : 'border-slate-200/85 dark:border-slate-800'
            }`}
          >
            {/* Üst Satır: İkon + Rozetler + Aksiyonlar */}
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isBlacklisted
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                      : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-1 flex-wrap min-w-0">
                  <span
                    className={`font-bold text-[10px] px-2 py-0.5 rounded-md ${
                      firma.firma_tipi === 'GERCEK'
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                        : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                    }`}
                  >
                    {firma.firma_tipi === 'GERCEK' ? 'Gerçek' : 'Tüzel'}
                  </span>
                  {firma.aktif_mi === 0 && (
                    <span className="font-bold text-[10px] text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                      Pasif
                    </span>
                  )}
                  {isBlacklisted && (
                    <span className="font-bold text-[10px] text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/80 px-2 py-0.5 rounded-full">
                      Kara Liste
                    </span>
                  )}
                  {firma.firma_kodu && (
                    <span className="font-mono font-semibold text-[10px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-md">
                      {firma.firma_kodu}
                    </span>
                  )}
                  {firma.il && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span>{firma.il}</span>
                    </span>
                  )}
                </div>
              </div>

              <div
                className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 transition-opacity shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  title="Düzenle"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => openEditModal(e, firma)}
                  className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg border-0"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  title="Sil"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => handleDelete(e, firma.id)}
                  className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg border-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {/* Ünvan & İştigal */}
            <h4
              className="font-bold text-sm text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
              title={firma.unvan}
            >
              {firma.unvan}
            </h4>
            {firma.istigal_konusu && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-1">
                {firma.istigal_konusu}
              </p>
            )}

            {/* Alt Bilgi Alanı */}
            <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {firma.vergi_no && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">VKN</span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300 truncate">
                    {firma.vergi_no}
                    {firma.vergi_dairesi ? ` · ${firma.vergi_dairesi}` : ''}
                  </span>
                </div>
              )}
              {(firma.birincil_kisi_adi || firma.ilgili_adi) && (
                <div className="flex items-center gap-1.5 truncate">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{firma.birincil_kisi_adi || firma.ilgili_adi}</span>
                </div>
              )}
              {firma.varsayilan_iban && (
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400 truncate">
                  <CreditCard className="w-3 h-3 shrink-0" />
                  <span className="truncate">{maskIban(firma.varsayilan_iban)}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                {firma.telefon ? (
                  <span className="inline-flex items-center gap-1 truncate">
                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{firma.telefon}</span>
                  </span>
                ) : firma.email ? (
                  <span className="inline-flex items-center gap-1 truncate">
                    <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{firma.email}</span>
                  </span>
                ) : (
                  <span />
                )}
                {Boolean(firma.deneyim_skoru) && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-md shrink-0">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    <span>{firma.deneyim_skoru}/5</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
