import React, { useMemo } from 'react'
import {
  Archive,
  Boxes,
  Edit2,
  FileText,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  User
} from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { DataViewMode } from '../../../components/ui/ViewToggle'
import { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../ambar.hooks'

interface AmbarStats {
  stokCesidi: number
  toplamBirim: number
  toplamDeger: number
  zimmetSayisi: number
  tifSayisi: number
}

interface AmbarDepolariTabProps {
  ambarlar: Ambar[]
  stoklar: AmbarStok[]
  hareketler: AmbarHareket[]
  tifler: TifKayit[]
  dataViewMode: DataViewMode
  isLoadingAmbarlar: boolean
  onSelectAmbar: (ambar: Ambar) => void
  onOpenEdit: (ambar: Ambar) => void
  onDeleteAmbar: (id: number) => void
}

const formatCurrency = (val: number): string =>
  val.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })

export const AmbarDepolariTab: React.FC<AmbarDepolariTabProps> = ({
  ambarlar,
  stoklar,
  hareketler,
  tifler,
  dataViewMode,
  isLoadingAmbarlar,
  onSelectAmbar,
  onOpenEdit,
  onDeleteAmbar
}) => {
  const statsByAmbar = useMemo(() => {
    const map = new Map<number, AmbarStats>()
    const ensure = (id: number): AmbarStats => {
      let entry = map.get(id)
      if (!entry) {
        entry = { stokCesidi: 0, toplamBirim: 0, toplamDeger: 0, zimmetSayisi: 0, tifSayisi: 0 }
        map.set(id, entry)
      }
      return entry
    }

    for (const s of stoklar) {
      const st = ensure(s.ambar_id)
      st.stokCesidi += 1
      st.toplamBirim += Number(s.toplam_miktar) || 0
      st.toplamDeger += Number(s.toplam_tutar) || 0
    }
    for (const h of hareketler) {
      if (h.hareket_turu === 'zimmet') {
        ensure(h.ambar_id).zimmetSayisi += 1
      }
    }
    for (const t of tifler) {
      ensure(t.ambar_id).tifSayisi += 1
    }
    return map
  }, [stoklar, hareketler, tifler])

  if (isLoadingAmbarlar) {
    return (
      <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-44 rounded-2xl bg-slate-100/70 dark:bg-slate-800/40 animate-pulse border border-slate-200/60 dark:border-slate-800"
          />
        ))}
      </div>
    )
  }

  if (ambarlar.length === 0) {
    return (
      <div className="p-16 flex flex-col items-center justify-center text-center text-slate-500">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
          <Archive className="w-6 h-6 text-slate-400" />
        </div>
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Kayıtlı Ambar Bulunmuyor
        </h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Arama kriterine uygun depo bulunamadı veya henüz bir ambar tanımlanmadı.
        </p>
      </div>
    )
  }

  if (dataViewMode === 'list') {
    return (
      <div className="p-4 sm:p-5 flex flex-col gap-2.5">
        {ambarlar.map((ambar) => {
          const st = statsByAmbar.get(ambar.id) || {
            stokCesidi: 0,
            toplamBirim: 0,
            toplamDeger: 0,
            zimmetSayisi: 0,
            tifSayisi: 0
          }
          const isPasif = ambar.aktif_mi === 0
          return (
            <div
              key={ambar.id}
              onClick={() => onSelectAmbar(ambar)}
              className={`flex flex-col sm:flex-row px-4 py-3 border rounded-xl hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-xs transition-all group relative cursor-pointer gap-3 sm:items-center ${
                isPasif
                  ? 'bg-slate-50/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 opacity-85'
                  : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="w-9 h-9 shrink-0 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Archive className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-[200px]">
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {ambar.ambar_adi}
                  </h3>
                  {ambar.tasinir_kodu && (
                    <span className="font-mono font-bold text-[10px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-md">
                      {ambar.tasinir_kodu}
                    </span>
                  )}
                  {isPasif && (
                    <span className="font-bold text-[10px] text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                      Pasif
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                  {ambar.sehir && (
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>{[ambar.semt, ambar.sehir].filter(Boolean).join(', ')}</span>
                    </span>
                  )}
                  {ambar.tasinir_adi && (
                    <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                      <User className="w-3 h-3 shrink-0" />
                      <span className="truncate">{ambar.tasinir_adi}</span>
                    </span>
                  )}
                  {ambar.telefon && (
                    <span className="hidden md:inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3 shrink-0" />
                      <span>{ambar.telefon}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] shrink-0 flex-wrap">
                <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md font-semibold">
                  <Boxes className="w-3 h-3" />
                  {st.stokCesidi} çeşit
                </span>
                <span className="inline-flex items-center gap-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  {st.zimmetSayisi} zimmet
                </span>
                <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md font-semibold">
                  <FileText className="w-3 h-3" />
                  {st.tifSayisi} TİF
                </span>
                <span className="font-mono font-bold text-xs text-slate-800 dark:text-slate-100 min-w-[92px] text-right">
                  {formatCurrency(st.toplamDeger)} ₺
                </span>
              </div>

              <div
                className="flex items-center gap-0.5 border-l border-slate-200 dark:border-slate-800 pl-2 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  title="Düzenle"
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenEdit(ambar)}
                  className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  title="Sil"
                  variant="ghost"
                  size="sm"
                  onClick={() => onDeleteAmbar(ambar.id)}
                  className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  if (dataViewMode === 'table') {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-400">
          <thead className="bg-slate-50 dark:bg-slate-900/50 text-[11px] uppercase font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3">Ambar Adı</th>
              <th className="px-4 py-3">Taşınır Kodu</th>
              <th className="px-4 py-3">Şehir</th>
              <th className="px-4 py-3">Telefon</th>
              <th className="px-4 py-3 text-center">Stok Çeşidi</th>
              <th className="px-4 py-3 text-center">Zimmet / TİF</th>
              <th className="px-4 py-3 text-right">Stok Değeri (₺)</th>
              <th className="px-4 py-3 text-right">İşlemler</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {ambarlar.map((ambar) => {
              const st = statsByAmbar.get(ambar.id) || {
                stokCesidi: 0,
                toplamBirim: 0,
                toplamDeger: 0,
                zimmetSayisi: 0,
                tifSayisi: 0
              }
              return (
                <tr
                  key={ambar.id}
                  onClick={() => onSelectAmbar(ambar)}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors group cursor-pointer"
                >
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    {ambar.ambar_adi}
                    {ambar.tasinir_adi && (
                      <span className="block text-[10px] font-normal text-slate-400 truncate max-w-[240px]">
                        {ambar.tasinir_adi}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-blue-600 dark:text-blue-400">
                    {ambar.tasinir_kodu || '—'}
                  </td>
                  <td className="px-4 py-3">{ambar.sehir || '—'}</td>
                  <td className="px-4 py-3 font-mono">{ambar.telefon || '—'}</td>
                  <td className="px-4 py-3 text-center font-semibold text-emerald-700 dark:text-emerald-400">
                    {st.stokCesidi}
                  </td>
                  <td className="px-4 py-3 text-center text-slate-500">
                    {st.zimmetSayisi} / {st.tifSayisi}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                    {formatCurrency(st.toplamDeger)} ₺
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex gap-1 justify-end opacity-75 group-hover:opacity-100 transition-opacity">
                      <Button
                        title="Düzenle"
                        variant="ghost"
                        size="sm"
                        onClick={() => onOpenEdit(ambar)}
                        className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        title="Sil"
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeleteAmbar(ambar.id)}
                        className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  // Grid View (FirmaGrid style)
  return (
    <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {ambarlar.map((ambar) => {
        const st = statsByAmbar.get(ambar.id) || {
          stokCesidi: 0,
          toplamBirim: 0,
          toplamDeger: 0,
          zimmetSayisi: 0,
          tifSayisi: 0
        }
        const isPasif = ambar.aktif_mi === 0
        return (
          <div
            key={ambar.id}
            onClick={() => onSelectAmbar(ambar)}
            className={`flex flex-col p-4 bg-white dark:bg-slate-900 border rounded-2xl hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-md transition-all duration-200 group relative cursor-pointer overflow-hidden ${
              isPasif
                ? 'border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60'
                : 'border-slate-200/85 dark:border-slate-800'
            }`}
          >
            {/* Üst Satır: İkon + Rozetler + Aksiyonlar */}
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isPasif
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                  }`}
                >
                  <Archive className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-1 flex-wrap min-w-0">
                  {ambar.tasinir_kodu && (
                    <span className="font-mono font-semibold text-[10px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-md">
                      {ambar.tasinir_kodu}
                    </span>
                  )}
                  {isPasif && (
                    <span className="font-bold text-[10px] text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                      Pasif
                    </span>
                  )}
                  {ambar.sehir && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span>{ambar.sehir}</span>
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
                  onClick={() => onOpenEdit(ambar)}
                  className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg border-0"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  title="Sil"
                  variant="ghost"
                  size="sm"
                  onClick={() => onDeleteAmbar(ambar.id)}
                  className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg border-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {/* Başlık & Açıklama */}
            <h4
              className="font-bold text-sm text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
              title={ambar.ambar_adi}
            >
              {ambar.ambar_adi}
            </h4>
            {ambar.aciklama ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                {ambar.aciklama}
              </p>
            ) : ambar.tasinir_adi ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-1">
                {ambar.tasinir_adi}
              </p>
            ) : null}

            {/* Mini KPI Şeridi */}
            <div className="grid grid-cols-3 gap-1.5 my-3">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800/80 px-2 py-1.5 text-center">
                <div className="text-xs font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                  {st.stokCesidi}
                </div>
                <div className="text-[9px] font-semibold text-slate-400 uppercase tracking-wide">
                  Stok
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800/80 px-2 py-1.5 text-center">
                <div className="text-xs font-extrabold font-mono text-indigo-700 dark:text-indigo-400">
                  {st.zimmetSayisi}
                </div>
                <div className="text-[9px] font-semibold text-slate-400 uppercase tracking-wide">
                  Zimmet
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800/80 px-2 py-1.5 text-center">
                <div className="text-xs font-extrabold font-mono text-blue-700 dark:text-blue-400">
                  {st.tifSayisi}
                </div>
                <div className="text-[9px] font-semibold text-slate-400 uppercase tracking-wide">
                  TİF
                </div>
              </div>
            </div>

            {/* Alt Bilgi Alanı */}
            <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {ambar.adres && (
                <div className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="line-clamp-1" title={ambar.adres}>
                    {ambar.adres}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                {ambar.telefon ? (
                  <span className="inline-flex items-center gap-1 font-mono truncate">
                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{ambar.telefon}</span>
                  </span>
                ) : ambar.email ? (
                  <span className="inline-flex items-center gap-1 truncate">
                    <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{ambar.email}</span>
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-300 dark:text-slate-600">
                    İletişim yok
                  </span>
                )}
                <span className="font-mono font-bold text-[11px] text-slate-800 dark:text-slate-200 shrink-0">
                  {formatCurrency(st.toplamDeger)} ₺
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
