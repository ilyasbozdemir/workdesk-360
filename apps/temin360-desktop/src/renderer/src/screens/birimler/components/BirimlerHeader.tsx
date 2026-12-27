import React from 'react'
import { LayoutGrid, Plus, Sparkles } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { ExcelActions } from '../../../components/ui/ExcelActions'
import { ViewToggle, type DataViewMode } from '../../../components/ui/ViewToggle'

interface BirimlerHeaderProps {
  dataViewMode: DataViewMode
  onChangeViewMode: (mode: DataViewMode) => void
  onOpenDetsisImporter: () => void
  onOpenCreateModal: () => void
}

export const BirimlerHeader: React.FC<BirimlerHeaderProps> = ({
  dataViewMode,
  onChangeViewMode,
  onOpenDetsisImporter,
  onOpenCreateModal
}) => (
  <div className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 pt-2 -mt-2">
    <div>
      <h1 className="text-3xl font-bold tracking-tight text-slate-855 dark:text-slate-100 flex items-center gap-3">
        <LayoutGrid className="w-8 h-8 text-blue-600" />
        Birim &amp; Müdürlük Yönetimi
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
        Kurumunuza ait idari birimleri ve müdürlükleri buradan tanımlayabilir veya
        DETSİS&apos;ten tek tıkla aktarabilirsiniz.
      </p>
    </div>
    <div className="flex items-center gap-3 flex-wrap">
      <ExcelActions tableName="TANIM_Birim" title="Birimler" uniqueCol="id" />
      <ViewToggle viewMode={dataViewMode} onChange={onChangeViewMode} />

      <Button
        type="button"
        variant="outline"
        onClick={onOpenDetsisImporter}
        className="border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 flex items-center gap-2 px-3.5 py-2 text-xs font-semibold shadow-sm"
      >
        <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        <span>DETSİS&apos;ten Birimleri Çek</span>
      </Button>

      <Button
        onClick={onOpenCreateModal}
        className="bg-blue-600 hover:bg-blue-700 shadow-md flex items-center gap-2 px-4 py-2 text-sm shrink-0"
      >
        <Plus className="w-4 h-4" />
        Yeni Birim Ekle
      </Button>
    </div>
  </div>
)
