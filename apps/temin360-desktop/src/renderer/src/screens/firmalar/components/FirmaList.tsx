import React from 'react'
import { Building2, CreditCard, Edit2, MapPin, Phone, Star, Trash2, User } from 'lucide-react'
import { maskIban } from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'

interface FirmaListProps {
  filtered: any[]
  dataViewMode: 'list' | 'table' | string
  handleViewClick: (firma: any) => void
  openEditModal: (e: React.MouseEvent, firma: any) => void
  handleDelete: (e: React.MouseEvent, id: number) => void
}

export const FirmaList: React.FC<FirmaListProps> = ({
  filtered,
  dataViewMode,
  handleViewClick,
  openEditModal,
  handleDelete
}) => {
  if (dataViewMode === 'list') {
    return (
      <div className="flex flex-col gap-2.5">
        {filtered.map((firma) => (
          <div
            key={firma.id}
            onClick={() => handleViewClick(firma)}
            className={`flex flex-col sm:flex-row px-4 py-3 border rounded-xl hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-xs transition-all group relative cursor-pointer gap-3 sm:items-center ${
              firma.kara_liste === 1
                ? 'bg-rose-50/20 border-rose-200 dark:border-rose-900/50'
                : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <div
              className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center ${
                firma.kara_liste === 1
                  ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-600'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
              }`}
            >
              <Building2 className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-[200px]">
              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {firma.unvan}
                </h3>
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
                {firma.kara_liste === 1 && (
                  <span className="font-bold text-[10px] text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/80 px-2 py-0.5 rounded-full">
                    Kara Liste
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {firma.firma_kodu && (
                  <span className="font-mono font-semibold text-[10px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.2 rounded">
                    {firma.firma_kodu}
                  </span>
                )}
                {firma.il && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>{firma.il}</span>
                  </span>
                )}
                {Boolean(firma.deneyim_skoru) && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-1.5 py-0.2 rounded">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    <span>{firma.deneyim_skoru}/5</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0 flex-wrap">
              {(firma.vergi_no || firma.tc_kimlik_no) && (
                <span className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md text-slate-700 dark:text-slate-300">
                  {firma.firma_tipi === 'GERCEK'
                    ? `TCKN: ${firma.tc_kimlik_no || '—'}`
                    : `VKN: ${firma.vergi_no || '—'}`}
                </span>
              )}
              {(firma.birincil_kisi_adi || firma.ilgili_adi) && (
                <span className="hidden lg:inline-flex items-center gap-1 text-[11px] max-w-[160px] truncate">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{firma.birincil_kisi_adi || firma.ilgili_adi}</span>
                </span>
              )}
              {(firma.birincil_kisi_telefon || firma.telefon) && (
                <span className="hidden md:inline-flex items-center gap-1 text-[11px]">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{firma.birincil_kisi_telefon || firma.telefon}</span>
                </span>
              )}
              {firma.varsayilan_iban && (
                <span className="hidden xl:inline-flex items-center gap-1 font-mono text-[10px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md">
                  <CreditCard className="w-3 h-3 shrink-0" />
                  <span>{maskIban(firma.varsayilan_iban)}</span>
                </span>
              )}
            </div>

            <div
              className="flex items-center gap-0.5 border-l border-slate-200 dark:border-slate-800 pl-2 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                title="Düzenle"
                variant="ghost"
                size="sm"
                onClick={(e) => openEditModal(e, firma)}
                className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </Button>
              <Button
                title="Sil"
                variant="ghost"
                size="sm"
                onClick={(e) => handleDelete(e, firma.id)}
                className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    )
  }

  // Table view fallback
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm text-slate-600 dark:text-slate-400">
        <thead className="bg-slate-50 dark:bg-slate-900/50 text-xs uppercase font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
          <tr>
            <th className="px-4 py-3">Ünvan</th>
            <th className="px-4 py-3">Firma Kodu</th>
            <th className="px-4 py-3">CRM & Skor</th>
            <th className="px-4 py-3">Vergi No</th>
            <th className="px-4 py-3">Şehir</th>
            <th className="px-4 py-3">Telefon</th>
            <th className="px-4 py-3 text-right">İşlemler</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((firma) => (
            <tr
              key={firma.id}
              onClick={() => handleViewClick(firma)}
              className={`hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group cursor-pointer ${
                firma.kara_liste === 1 ? 'bg-red-50/10' : ''
              }`}
            >
              <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                <div className="flex items-center gap-2">
                  <span>{firma.unvan}</span>
                  {firma.kara_liste === 1 && (
                    <span className="font-bold text-[9px] text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950 px-1.5 py-0.5 rounded">
                      KARA LİSTE
                    </span>
                  )}
                </div>
              </td>
              <td className="px-4 py-3 font-mono">{firma.firma_kodu || '-'}</td>
              <td className="px-4 py-3">
                {Boolean(firma.deneyim_skoru) ? (
                  <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                    ⭐ {firma.deneyim_skoru}/5
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">-</span>
                )}
              </td>
              <td className="px-4 py-3">{firma.vergi_no || '-'}</td>
              <td className="px-4 py-3">{firma.il || '-'}</td>
              <td className="px-4 py-3">{firma.telefon || '-'}</td>
              <td className="px-4 py-3 text-right">
                <div className="flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => openEditModal(e, firma)}
                    className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => handleDelete(e, firma.id)}
                    className="h-7 w-7 p-0 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
