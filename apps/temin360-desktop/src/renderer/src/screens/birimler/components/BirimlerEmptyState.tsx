import React from 'react'
import { Building2, Plus, Sparkles } from 'lucide-react'
import { Button } from '../../../components/ui/Button'

interface BirimlerEmptyStateProps {
  configuredDetsisNo: string
  configuredInstName: string
  onOpenCreateModal: () => void
  onOpenDetsisImporter: () => void
}

export const BirimlerEmptyState: React.FC<BirimlerEmptyStateProps> = ({
  configuredDetsisNo,
  configuredInstName,
  onOpenCreateModal,
  onOpenDetsisImporter
}) => (
  <div className="text-center py-12 px-4 max-w-xl mx-auto space-y-5">
    <div className="w-16 h-16 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-3xl mx-auto flex items-center justify-center shadow-inner border border-blue-100 dark:border-blue-900/40">
      <Building2 className="w-8 h-8" />
    </div>
    <div className="space-y-2">
      <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
        Kayıtlı Birim Bulunmuyor
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
        {configuredDetsisNo ? (
          <>
            Tanımlı kurumunuz{' '}
            <strong className="text-slate-700 dark:text-slate-200">{configuredInstName}</strong>{' '}
            (DETSİS No: {configuredDetsisNo}) tespit edildi. Alt birimlerinizi DETSİS üzerinden
            tek tıkla yükleyebilir veya kendiniz manuel yeni birim ekleyebilirsiniz.
          </>
        ) : (
          <>
            Kurumunuza ait idari birimleri ve müdürlükleri hemen manuel ekleyebilir veya DETSİS
            üzerinden otomatik çekebilirsiniz.
          </>
        )}
      </p>
    </div>

    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
      <Button
        type="button"
        onClick={onOpenCreateModal}
        className="bg-blue-600 hover:bg-blue-700 text-white shadow-md text-xs flex items-center gap-2 px-5 py-2.5 w-full sm:w-auto justify-center rounded-xl"
      >
        <Plus className="w-4 h-4" />
        Manuel Yeni Birim Ekle
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={onOpenDetsisImporter}
        className="border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs flex items-center gap-2 px-5 py-2.5 w-full sm:w-auto justify-center rounded-xl shadow-sm"
      >
        <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        {configuredDetsisNo ? "DETSİS'ten Alt Birimleri Getir" : "DETSİS'te Kurum / Birim Ara"}
      </Button>
    </div>
  </div>
)
