import React from 'react'
import { Building2, CheckCircle2, Plus } from 'lucide-react'
import { TeklifMatrisi } from '../../components/TeklifMatrisi'
import { PricesSummaryDashboard } from '../../components/PricesSummaryDashboard'
import { FiyatIstenenFirmalarınSecilmesi } from '../../components/FiyatIstenenFirmalarınSecilmesi'

interface PiyasaWorkAreaProps {
  activeSection: 'matrix' | 'firms'
  setActiveSection: (val: 'matrix' | 'firms') => void
  setIsEditingPrices: (val: boolean) => void
  showEditableMatrix: boolean
  isApproved: boolean
  invitedFirms: any[]
  items: any[]
  bids: Record<string, number>
  getEstimatedCostTotal: () => number
  getLowestBidInfo: (kalemId: number) => any
  getAverageBid: (kalemId: number) => number
  handlePriceChange: (kalemId: number, teminFirmaId: number, priceStr: string) => Promise<void>
  handleClearBids?: (teminFirmaId?: number) => Promise<void>
  hesaplamaEsasi: string
  setHesaplamaEsasi?: (val: string) => Promise<void> | void
  handleSaveToDosya: (docType?: 'maliyet' | 'tutanak' | 'save_only') => Promise<void> | void
  manualWinnerFirmaId: number | null
  handleSetWinnerFirma?: (id: number | null) => Promise<void>
  handleProtectedAction: (action: () => void) => void
  formattedFirms: any[]
  firmaColumns: any[]
  handleCreateNewFirm?: any
  handleOpenEkapSorgu: (firma?: any) => void
  setIsFirmModalOpen?: (val: boolean) => void
  handleRemoveFirm?: (id: number) => void
  handleAddSingleFirm?: (firma: any) => void
}

export function PiyasaWorkArea({
  activeSection,
  setActiveSection,
  setIsEditingPrices,
  showEditableMatrix,
  isApproved,
  invitedFirms,
  items,
  bids,
  getEstimatedCostTotal,
  getLowestBidInfo,
  getAverageBid,
  handlePriceChange,
  handleClearBids,
  hesaplamaEsasi,
  setHesaplamaEsasi,
  handleSaveToDosya,
  manualWinnerFirmaId,
  handleSetWinnerFirma,
  handleProtectedAction,
  formattedFirms,
  firmaColumns,
  handleCreateNewFirm,
  handleOpenEkapSorgu,
  setIsFirmModalOpen,
  handleRemoveFirm,
  handleAddSingleFirm
}: PiyasaWorkAreaProps): React.JSX.Element {
  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-4">
      {activeSection === 'matrix' ? (
        invitedFirms.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Fiyat girişi için önce istekli firma ekleyin
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Teklif toplanacak firmaları seçtiğinizde fiyat matrisi burada doğrudan açılır.
              </p>
            </div>
            <button
              type="button"
              onClick={(): void => {
                if (setIsFirmModalOpen) setIsFirmModalOpen(true)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer border-0"
            >
              <Plus className="w-4 h-4" />
              <span>İstekli Firma Ekle</span>
            </button>
          </div>
        ) : showEditableMatrix ? (
          <TeklifMatrisi
            invitedFirms={invitedFirms}
            items={items}
            bids={bids}
            getEstimatedCostTotal={getEstimatedCostTotal}
            getLowestBidInfo={getLowestBidInfo}
            getAverageBid={getAverageBid}
            handlePriceChange={handlePriceChange}
            onClearBids={handleClearBids}
            hesaplamaEsasi={hesaplamaEsasi}
            onSetHesaplamaEsasi={setHesaplamaEsasi}
            handleSaveToDosya={handleSaveToDosya}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {isApproved && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                <span className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    Araştırma onaylı ve kilitli. Fiyatları değiştirmek için üstten{' '}
                    <strong>Kilidi Aç &amp; Düzenle</strong> butonunu kullanın.
                  </span>
                </span>
              </div>
            )}
            <PricesSummaryDashboard
              invitedFirms={invitedFirms}
              items={items}
              bids={bids}
              manualWinnerFirmaId={manualWinnerFirmaId}
              handleSetWinnerFirma={handleSetWinnerFirma}
              hesaplamaEsasi={hesaplamaEsasi}
              onManageFirmsClick={(): void => {
                handleProtectedAction(() => {
                  setActiveSection('matrix')
                  setIsEditingPrices(true)
                })
              }}
            />
          </div>
        )
      ) : (
        <FiyatIstenenFirmalarınSecilmesi
          title="Fiyat İstenen İstekli Firmalar"
          firms={formattedFirms}
          columns={firmaColumns}
          winnerFirmaId={manualWinnerFirmaId}
          onSetWinnerFirma={(f): void => {
            handleProtectedAction(() => {
              if (handleSetWinnerFirma) {
                const targetId = (f.firma_id as number) || f.id
                handleSetWinnerFirma(manualWinnerFirmaId === targetId ? null : targetId)
              }
            })
          }}
          onCreateNewFirm={handleCreateNewFirm}
          onFiyatGir={(): void => {
            handleProtectedAction(() => {
              setActiveSection('matrix')
              setIsEditingPrices(true)
            })
          }}
          onEkapSorgula={handleOpenEkapSorgu}
          onOpenFirmaSecmeModali={(): void => {
            handleProtectedAction(() => {
              if (setIsFirmModalOpen) setIsFirmModalOpen(true)
            })
          }}
          onFirmaCikar={(f): void => {
            handleProtectedAction(() => {
              if (handleRemoveFirm) {
                const targetId = (f as any).temin_firma_id || f.id
                handleRemoveFirm(targetId)
              }
            })
          }}
          onFirmaEkle={(f): void => {
            handleProtectedAction(() => {
              if (handleAddSingleFirm) handleAddSingleFirm(f)
            })
          }}
        />
      )}
    </div>
  )
}
