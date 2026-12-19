import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  PRICING_BASIS_EN_DUSUK,
  calculateMatrixEstimatedCost,
  findLowestTotalMatrixFirm,
  getAverageMatrixBid,
  getLowestMatrixBidInfo,
  isLowestPriceBasis,
  normalizePricingBasis,
  resolvePricingQuantity,
  roundCurrency
} from '@temin360/direct-procurement-core'
import { BiddingFirm, BiddingKalem } from './types'
import { emitAppEvent } from '../../../../../../utils/appEvents'
import { documentPreloadService } from '../../../../../../services/documentPreloadService'
import { executeSetWinnerTransaction } from '../../../../../../services/dossier/winnerSyncService'
import { getProcurementClient } from '../../../../../../services/procurement/procurementClient'

export function calculateEstimatedCost(
  items: BiddingKalem[],
  isLowestBasis: boolean,
  getLowestBidInfo: (kalemId: number) => { price: number; firmaId: number | null },
  getAverageBid: (kalemId: number) => number,
  lowestBidTotal?: number | null
): number {
  if (isLowestBasis && lowestBidTotal && lowestBidTotal > 0) {
    return roundCurrency(lowestBidTotal)
  }

  let total = 0
  items.forEach((item) => {
    const price = isLowestBasis ? getLowestBidInfo(item.id).price : getAverageBid(item.id)
    const m = resolvePricingQuantity(item.miktar, 1)
    total = roundCurrency(total + roundCurrency(m * price))
  })
  return roundCurrency(total)
}

export function usePiyasaFiyatCalculation(
  activeDosyaId: number | null,
  invitedFirms: BiddingFirm[],
  items: BiddingKalem[],
  bids: Record<string, number>,
  hesaplamaEsasi: string,
  setHesaplamaEsasiState: (val: string) => void,
  setManualWinnerFirmaId: (val: number | null) => void,
  setSetLowestFirmAsWinner: (val: boolean) => void,
  manualWinnerFirmaId: number | null = null,
  setLowestFirmAsWinner: boolean = true,
  isApproved: boolean = false
) {
  const getLowestBidInfo = useCallback(
    (kalemId: number): { price: number; firmaId: number | null } =>
      getLowestMatrixBidInfo(invitedFirms, bids, kalemId),
    [invitedFirms, bids]
  )

  const getAverageBid = useCallback(
    (kalemId: number): number => getAverageMatrixBid(invitedFirms, bids, kalemId),
    [invitedFirms, bids]
  )

  const lowestFirmSummary = useMemo(
    () => findLowestTotalMatrixFirm(invitedFirms),
    [invitedFirms]
  )

  const lowestBidFirmTotal = lowestFirmSummary.total
  const lowestTotalFirmaId = lowestFirmSummary.firmaId

  const lastAutoSyncedRef = useRef<string | null>(null)

  // Fiyatlar girildikçe / değiştikçe en düşük teklifi veren firmayı otomatik kazanan yap
  useEffect(() => {
    if (
      !activeDosyaId ||
      isApproved ||
      !setLowestFirmAsWinner ||
      !lowestTotalFirmaId ||
      lowestBidFirmTotal == null ||
      lowestBidFirmTotal <= 0
    ) {
      return
    }

    const lowestFirmObj = invitedFirms.find(
      (f) => f.id === lowestTotalFirmaId || f.firma_id === lowestTotalFirmaId
    )
    const alreadyWinner =
      manualWinnerFirmaId != null &&
      lowestFirmObj != null &&
      (lowestFirmObj.id === manualWinnerFirmaId || lowestFirmObj.firma_id === manualWinnerFirmaId)

    const syncKey = `${activeDosyaId}:${lowestTotalFirmaId}`
    if (alreadyWinner || lastAutoSyncedRef.current === syncKey) {
      return
    }
    lastAutoSyncedRef.current = syncKey

    let cancelled = false
    executeSetWinnerTransaction({
      activeDosyaId,
      teminFirmaId: lowestTotalFirmaId
    })
      .then((res) => {
        if (!cancelled && res.success) {
          setManualWinnerFirmaId(res.masterFirmaId)
        }
      })
      .catch((err) => {
        console.error('Otomatik kazanan senkronizasyonu hatası:', err)
      })

    return () => {
      cancelled = true
    }
  }, [
    activeDosyaId,
    isApproved,
    setLowestFirmAsWinner,
    lowestTotalFirmaId,
    lowestBidFirmTotal,
    invitedFirms,
    manualWinnerFirmaId,
    setManualWinnerFirmaId
  ])

  const getEstimatedCostTotal = useCallback((): number => {
    return calculateMatrixEstimatedCost({
      items,
      firms: invitedFirms,
      bids,
      hesaplamaEsasi,
      lowestBidFirmTotal
    })
  }, [items, invitedFirms, bids, hesaplamaEsasi, lowestBidFirmTotal])

  const handleSetHesaplamaEsasi = useCallback(
    async (newEsas: string): Promise<void> => {
      const canonicalEsas = normalizePricingBasis(newEsas)
      setHesaplamaEsasiState(canonicalEsas)
      if (!activeDosyaId) return
      try {
        const previousTotal = calculateMatrixEstimatedCost({
          items,
          firms: invitedFirms,
          bids,
          hesaplamaEsasi,
          lowestBidFirmTotal
        })

        const total = calculateMatrixEstimatedCost({
          items,
          firms: invitedFirms,
          bids,
          hesaplamaEsasi: canonicalEsas,
          lowestBidFirmTotal
        })

        const snapshotPayload = {
          dosyaId: activeDosyaId,
          oncekiHesaplamaEsasi: hesaplamaEsasi,
          hesaplamaEsasi: canonicalEsas,
          oncekiYaklasikMaliyet: previousTotal,
          yaklasikMaliyet: total,
          kalemSayisi: items.length,
          firmaSayisi: invitedFirms.length,
          snapshotAt: new Date().toISOString(),
          kalemler: items.map((it) => ({
            id: it.id,
            siraNo: it.sira_no ?? null,
            kalemAdi: it.kalem_adi,
            miktar: it.miktar,
            birim: it.birim
          })),
          firmalar: invitedFirms.map((f) => ({
            id: f.id,
            unvan: f.unvan,
            teklifToplami: f.teklif_toplami ?? 0
          })),
          bids
        }
        const snapshotJson = JSON.stringify(snapshotPayload)

        const updateRes = await getProcurementClient().updateFile(activeDosyaId, {
          calculationBasis: canonicalEsas,
          ...(total > 0 ? { estimatedCost: total } : {})
        })
        if (!updateRes.success) {
          console.warn('Hesaplama esası güncellenemedi:', updateRes.error)
        }

        // Temin ID bazlı aktif hesaplama esası snapshot'ını merkezi DocumentInstanceService üzerinden kaydet
        const saveSnapRes = await getProcurementClient().saveDocumentInstance({
          dosyaId: activeDosyaId,
          templateKey: 'piyasa-hesaplama-esasi-snapshot',
          title: `Hesaplama Esası Snapshot (${canonicalEsas})`,
          data: snapshotPayload,
          revisionReason: 'REFRESH_SOURCE'
        })
        if (!saveSnapRes.success) {
          console.warn('Hesaplama esası snapshot kaydı atlandı:', saveSnapRes.error)
        }

        // Değişiklik geçmişi için kalıcı revizyon kaydı oluştur
        const revRes = await window.electron.ipcRenderer.invoke(
          'db:query',
          `SELECT COALESCE(MAX(versiyon), 0) as maxVer
           FROM DATA_DosyaRevizyon
           WHERE temin_dosya_id = ? AND belge_kodu = 'piyasa-hesaplama-esasi-snapshot'`,
          [activeDosyaId]
        )
        const nextVer =
          (revRes?.success && revRes.data?.[0]?.maxVer ? Number(revRes.data[0].maxVer) : 0) + 1

        await window.electron.ipcRenderer.invoke(
          'db:run',
          `INSERT INTO DATA_DosyaRevizyon (temin_dosya_id, modul_adi, surec_kodu, belge_kodu, versiyon, baslik, veri_json, olusturan)
           VALUES (?, 'piyasa_fiyat_arastirmasi', 'hesaplama_esasi', 'piyasa-hesaplama-esasi-snapshot', ?, ?, ?, 'SYSTEM')`,
          [
            activeDosyaId,
            nextVer,
            `Hesaplama Esası Snapshot (${canonicalEsas})`,
            snapshotJson
          ]
        )

        try {
          documentPreloadService.invalidateCache(activeDosyaId)
        } catch {}
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
        emitAppEvent('bids:changed', { dosyaId: activeDosyaId })
      } catch (err) {
        console.error('Error updating hesaplama esasi:', err)
      }
    },
    [activeDosyaId, items, invitedFirms, bids, hesaplamaEsasi, setHesaplamaEsasiState, lowestBidFirmTotal]
  )

  const handleSetWinnerFirma = useCallback(
    async (targetIdentifier: number | null): Promise<void> => {
      if (!activeDosyaId) return
      try {
        const result = await executeSetWinnerTransaction({
          activeDosyaId,
          teminFirmaId: targetIdentifier
        })

        if (!result.success) {
          console.error('Kazanan firma güncellenemedi:', result.error)
          return
        }

        setManualWinnerFirmaId(result.masterFirmaId)
        if (result.masterFirmaId !== null) {
          setSetLowestFirmAsWinner(false)
        }

        if (targetIdentifier) {
          const winnerFirma = invitedFirms.find(
            (f) => f.id === targetIdentifier || f.firma_id === targetIdentifier
          )
          const isLowestBasis =
            isLowestPriceBasis(hesaplamaEsasi) ||
            normalizePricingBasis(hesaplamaEsasi) === PRICING_BASIS_EN_DUSUK

          if (winnerFirma && winnerFirma.teklif_toplami && winnerFirma.teklif_toplami > 0) {
            if (isLowestBasis) {
              const costRes = await getProcurementClient().updateFile(activeDosyaId, {
                estimatedCost: winnerFirma.teklif_toplami
              })
              if (!costRes.success) {
                console.warn('Kazanan firma yaklaşık maliyeti güncellenemedi:', costRes.error)
              }
            }
          }
        }

        documentPreloadService.invalidateCache(activeDosyaId)
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
        emitAppEvent('bids:changed', { dosyaId: activeDosyaId })
      } catch (err) {
        console.error('Error setting winner firma:', err)
      }
    },
    [activeDosyaId, setManualWinnerFirmaId, setSetLowestFirmAsWinner, invitedFirms, hesaplamaEsasi]
  )

  return {
    getLowestBidInfo,
    getAverageBid,
    getEstimatedCostTotal,
    handleSetHesaplamaEsasi,
    lowestTotalFirmaId,
    handleSetWinnerFirma
  }
}
