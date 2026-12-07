import React, { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { FolderOpen, FolderTree, HardHat, PackageSearch, Plus, Tag, Trash2 } from 'lucide-react'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { Button } from '../../../components/ui/Button'
import { ExcelActions } from '../../../components/ui/ExcelActions'
import { MalzemeDosyaAramaModal } from './MalzemeDosyaAramaModal'

interface MalzemelerHeaderProps {
  totalCount: number
  selectedCount: number
  onDeleteSelected: () => void
}

export function MalzemelerHeader({
  totalCount,
  selectedCount,
  onDeleteSelected
}: MalzemelerHeaderProps): React.JSX.Element {
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false)

  return (
    <div className="flex flex-col gap-3 shrink-0">
      <MalzemeDosyaAramaModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
      />

      <div className="sticky top-0 z-20 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <PackageSearch className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Mal, Hizmet &amp; Yapım Kataloğu
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                  {totalCount} Kayıt
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Doğrudan temin süreçlerinde kullanılan malzeme, hizmet ve yapım kalemleri
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 justify-end">
          {selectedCount > 0 && (
            <Button
              variant="outline"
              onClick={onDeleteSelected}
              className="h-8 gap-1.5 border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 px-2.5 text-xs font-semibold rounded-xl"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Seçilenleri Sil ({selectedCount})</span>
            </Button>
          )}

          <Button
            variant="outline"
            onClick={() => setIsSearchModalOpen(true)}
            className="h-8 shrink-0 gap-1.5 border-blue-200/80 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 px-2.5 text-xs font-semibold rounded-xl"
            title="Tüm doğrudan temin dosyalarındaki kalemleri ara ve fiyat geçmişini gör"
          >
            <FolderOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="whitespace-nowrap">Dosyalarda Ara</span>
          </Button>

          <ExcelActions
            tableName="TANIM_Kalem"
            title="Malzemeler / Kalemler"
            uniqueCol="barkod_id"
            onImportSuccess={() => window.location.reload()}
          />

          <div className="hidden sm:flex items-center gap-1 p-0.5 rounded-xl bg-slate-100/80 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
            <Link
              to="/tasinirkod"
              title="Taşınır Kodları Rehberi (Mal Alımları)"
              className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-emerald-700 transition-colors"
            >
              <FolderTree className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Taşınır</span>
            </Link>
            <Link
              to="/okaskod"
              title="OKAS Kodları Rehberi (Hizmet Alımları)"
              className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-indigo-700 transition-colors"
            >
              <Tag className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>OKAS</span>
            </Link>
            <Link
              to={APP_ROUTES.POZLAR}
              title="Birim Fiyat Pozları Kitapları (Yapım İşleri)"
              className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-amber-700 transition-colors"
            >
              <HardHat className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Pozlar</span>
            </Link>
          </div>

          <Link to="/malzemeler/yeni" className="shrink-0">
            <Button className="h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 shadow-xs px-3 text-xs font-semibold text-white rounded-xl">
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">Yeni Kalem Ekle</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
