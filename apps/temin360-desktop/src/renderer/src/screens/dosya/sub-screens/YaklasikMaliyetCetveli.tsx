import React from 'react'
import { FileSpreadsheet, Loader2, Mail } from 'lucide-react'
import { SubScreen } from '../SubScreen'
import { TeklifMatrisi } from './DosyaAsamalari/components/TeklifMatrisi'
import { usePiyasaFiyatArastirmasiLogic } from './DosyaAsamalari/hooks/usePiyasaFiyatArastirmasi'
import { findSablonByAlias } from './DosyaAsamalari/constants/sablonAliases'
import { useGlobalDocumentPreviewStore } from '../../../store/globalDocumentPreviewStore'

export function YaklasikMaliyetCetveli(): React.JSX.Element {
  const logic = usePiyasaFiyatArastirmasiLogic()
  const { activeDosyaId, sablons, handleOpenPreviewForSablon } = logic.sablonsContext

  const openYaklasikDoc = (targetKey: string, fallbackTitle: string): void => {
    const foundSablon = findSablonByAlias(sablons, targetKey)
    if (foundSablon && handleOpenPreviewForSablon) {
      handleOpenPreviewForSablon(foundSablon, foundSablon.ad)
      return
    }
    useGlobalDocumentPreviewStore.getState().openDocument({
      documentId: targetKey,
      documentTitle: foundSablon?.ad || fallbackTitle,
      dosyaId: activeDosyaId || undefined,
      invitedFirms: logic.invitedFirms || []
    })
  }

  return (
    <SubScreen
      title="Yaklaşık Maliyet Hesap Cetveli"
      icon={FileSpreadsheet}
      description="İstekli tedarikçilerin fiyat tekliflerini girin ve piyasa yaklaşık maliyetini hesaplayarak dosyaya aktarın."
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={(): void =>
              openYaklasikDoc('arastirma-mektubu', 'Yaklaşık Maliyet Araştırma Mektubu')
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Yaklaşık Maliyet Araştırma Mektubu</span>
          </button>
          <button
            type="button"
            onClick={(): void =>
              openYaklasikDoc('yaklasik-maliyet-cetveli', 'Yaklaşık Maliyet Hesap Cetveli')
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 transition-colors cursor-pointer shadow-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Yaklaşık Maliyet Cetvelini Aç</span>
          </button>
        </div>

        {logic.loading ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            <span className="text-xs font-semibold">Teklifler ve maliyet verileri yükleniyor...</span>
          </div>
        ) : (
          <TeklifMatrisi
            invitedFirms={logic.invitedFirms}
            items={logic.items}
            bids={logic.bids}
            getEstimatedCostTotal={logic.getEstimatedCostTotal}
            getLowestBidInfo={logic.getLowestBidInfo}
            getAverageBid={logic.getAverageBid}
            handlePriceChange={logic.handlePriceChange}
            hesaplamaEsasi={logic.hesaplamaEsasi}
            onSetHesaplamaEsasi={logic.setHesaplamaEsasi}
            handleSaveToDosya={logic.handleSaveToDosya}
            showSaveButton={true}
          />
        )}
      </div>
    </SubScreen>
  )
}
