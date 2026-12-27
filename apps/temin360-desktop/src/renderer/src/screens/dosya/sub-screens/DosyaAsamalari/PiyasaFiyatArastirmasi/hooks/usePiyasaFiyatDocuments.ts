import { useState } from 'react'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import { BiddingFirm, BiddingKalem } from './types'
import { formatDateString } from '../../../../CiktiMerkezi.contextBuilder'
import { paraYaziyaCevir } from '../../../../../../constants/sayiEslesmeleri'
import { emitAppEvent } from '../../../../../../utils/appEvents'
import {
  evaluateDossierPricing,
  resolveMatrixBidPrice,
  roundCurrency
} from '@temin360/direct-procurement-core'
import { resolveCommissionCategory } from '@temin360/document-templates'
import { executeSetWinnerTransaction } from '../../../../../../services/dossier/winnerSyncService'
import { getProcurementClient } from '../../../../../../services/procurement/procurementClient'

export function usePiyasaFiyatDocuments(
  activeDosyaId: number | null,
  invitedFirms: BiddingFirm[],
  items: BiddingKalem[],
  bids: Record<string, number>,
  hesaplamaEsasi: string,
  dosyaDefaultDate: string,
  maliyetCetveliTarihi: string,
  setMaliyetCetveliTarihi: (val: string) => void,
  tutanakTarihi: string,
  setTutanakTarihi: (val: string) => void,
  manualWinnerFirmaId: number | null,
  setManualWinnerFirmaId: (val: number | null) => void,
  setSavedDocuments: (docs: any[]) => void,
  stageSablons: any[],
  contextsByPath: Record<string, any>,
  dosyaContext: any,
  setLowestFirmAsWinner: boolean,
  setSetLowestFirmAsWinner: (val: boolean) => void,
  handleOpenPreviewForSablon: (sablon: any, title: string) => void,
  getEstimatedCostTotal: () => number
) {
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false)
  const [formMode, setFormMode] = useState<'maliyet' | 'tutanak'>('maliyet')
  const [syncTutanak, setSyncTutanak] = useState<boolean>(true)
  const [belgeleriKaydet, setBelgeleriKaydet] = useState<boolean>(true)

  const handleNewDocument = (mode: 'maliyet' | 'tutanak'): void => {
    setFormMode(mode)
    const today = new Date().toISOString().split('T')[0]
    const defaultTarih = dosyaDefaultDate || today
    if (!maliyetCetveliTarihi) setMaliyetCetveliTarihi(defaultTarih)
    if (!tutanakTarihi) setTutanakTarihi(defaultTarih)
    setSyncTutanak(true)
    setBelgeleriKaydet(true)
    setIsFormOpen(true)
  }

  const handleSaveToDosya = async (
    docType?: 'maliyet' | 'tutanak' | 'save_only'
  ): Promise<void> => {
    const targetMode = docType || formMode
    const total = getEstimatedCostTotal()

    if (targetMode !== 'save_only' && total === 0) {
      await dialogs.alert({
        message: 'Yaklaşık maliyet ₺0.00 olamaz. Lütfen önce teklif fiyatları girin.',
        variant: 'warning'
      })
      return
    }

    try {
      const saveFileRes = await getProcurementClient().updateFile(activeDosyaId!, {
        estimatedCost: total,
        calculationBasis: hesaplamaEsasi || 'Ortalama fiyat esasına göre',
        estimatedCostDate: maliyetCetveliTarihi || null
      })
      if (!saveFileRes.success) {
        throw new Error(saveFileRes.error?.message || 'Yaklaşık maliyet bilgileri güncellenemedi.')
      }

      const effectiveMode = targetMode === 'save_only' ? formMode || 'tutanak' : targetMode

      if (effectiveMode === 'tutanak' || targetMode === 'tutanak') {
        const dateRes = await getProcurementClient().updateFile(activeDosyaId!, {
          procurementDate: tutanakTarihi || null
        })
        if (!dateRes.success) {
          throw new Error(dateRes.error?.message || 'Temin tarihi güncellenemedi.')
        }

        const pricingForWinner = evaluateDossierPricing({
          items,
          firms: invitedFirms,
          bids,
          hesaplamaEsasi,
          manualWinnerFirmaId: !setLowestFirmAsWinner ? manualWinnerFirmaId : null,
          invalidQuantityFallback: 0
        })

        const lowestBidFirmMasterId =
          pricingForWinner.lowestFirm?.masterFirmaId ??
          pricingForWinner.lowestFirm?.firmaId ??
          null

        const winnerToSet =
          !setLowestFirmAsWinner && manualWinnerFirmaId
            ? manualWinnerFirmaId
            : lowestBidFirmMasterId || null

        if (winnerToSet && activeDosyaId) {
          const syncRes = await executeSetWinnerTransaction({
            activeDosyaId,
            teminFirmaId: winnerToSet
          })
          if (syncRes.success) {
            setManualWinnerFirmaId(syncRes.masterFirmaId)
          }
        }
      }

      const docName =
        effectiveMode === 'maliyet' ? 'Yaklaşık Maliyet Cetveli' : 'Piyasa Fiyat Araştırma Tutanağı'
      const docDate = effectiveMode === 'maliyet' ? maliyetCetveliTarihi : tutanakTarihi

      const sablon = stageSablons.find((s) => {
        const lowerAd = s.ad.toLowerCase()
        const lowerDocName = docName.toLowerCase()
        return lowerAd.includes(lowerDocName) || lowerDocName.includes(lowerAd)
      })

      let mergedCtxStr: string | null = null
      if (sablon) {
        const processPath = sablon.route_path || sablon.dosya_adi || ''
        const baseCtx = contextsByPath[processPath] || dosyaContext || {}

        const formatTR = (val: number): string =>
          new Intl.NumberFormat('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
          }).format(val)

        // Merkezi Kanonik Domain Fiyatlandırma Motoru (P2.3)
        const pricingEval = evaluateDossierPricing({
          items,
          firms: invitedFirms,
          bids,
          hesaplamaEsasi,
          manualWinnerFirmaId: !setLowestFirmAsWinner ? manualWinnerFirmaId : null,
          invalidQuantityFallback: 0
        })

        const calculatedTeklifler = invitedFirms
          .map((f, index: number) => {
            const sum = pricingEval.firms[index]?.calculatedTotal ?? 0
            return {
              siraNo: index + 1,
              istekliUnvani: f.unvan,
              teklifBedeli: formatTR(sum),
              teklifBedeliRaw: sum,
              yaziIle: paraYaziyaCevir(sum)
            }
          })
          .sort((a, b) => a.teklifBedeliRaw - b.teklifBedeliRaw)

        const firmaToplamlari = invitedFirms.map((_f, index: number) => ({
          toplam: formatTR(pricingEval.firms[index]?.calculatedTotal ?? 0)
        }))

        const enAvantajliTeklifSahibi =
          pricingEval.winner.unvan || calculatedTeklifler[0]?.istekliUnvani || ''
        const enAvantajliTeklifBedeli =
          pricingEval.winner.total > 0
            ? formatTR(pricingEval.winner.total)
            : calculatedTeklifler[0]?.teklifBedeli || ''

        const needItems = items.map((k, index: number) => {
          const ev = pricingEval.items[index]
          const miktarVal = ev ? ev.miktar : Number(k.miktar) || 0

          const firmaTeklifleri = invitedFirms.map((f) => {
            const price = resolveMatrixBidPrice(bids, k.id, f)
            return {
              fiyat: price > 0 ? formatTR(price) : '-'
            }
          })

          const firmaTeklifleriDetay = invitedFirms.map((f) => {
            const price = resolveMatrixBidPrice(bids, k.id, f)
            const itemTotal = price > 0 ? roundCurrency(price * miktarVal) : 0
            return {
              birimFiyat: price > 0 ? formatTR(price) : '-',
              tutar: itemTotal > 0 ? formatTR(itemTotal) : '-',
              hasPrice: price > 0
            }
          })

          const minPrice = ev?.lowestUnitPrice ?? 0
          const lineTotal = ev?.selectedLineTotal ?? 0

          return {
            siraNo: index + 1,
            kodu: k.tasinir_kodu || k.okas_kodu || '-',
            malzemeAdi: k.kalem_adi,
            ozelligi: k.aciklama || '',
            birimi: k.birim,
            kdvOrani: k.kdv_orani,
            miktar: formatTR(k.miktar || 0),
            firmaTeklifleri,
            firmaTeklifleriDetay,
            enUygunFirmaAdi: ev?.lowestFirmaAdi || 'Teklif Yok',
            enDusukFiyat: minPrice > 0 ? formatTR(minPrice) : '-',
            ortalamaFiyat:
              ev?.averageUnitPrice && ev.averageUnitPrice > 0
                ? formatTR(ev.averageUnitPrice)
                : '-',
            toplamBedel: lineTotal > 0 ? formatTR(lineTotal) : '-'
          }
        })

        const formattedDocDate = formatDateString(docDate) || baseCtx.tarih || baseCtx.dosyaTarihi
        let tutanakTarihiVal = baseCtx.tutanakTarihi || formattedDocDate
        if (targetMode === 'tutanak') {
          tutanakTarihiVal = formattedDocDate
        }

        let maliyetCetveliTarihiVal = baseCtx.maliyetCetveliTarihi || formattedDocDate
        if (targetMode === 'maliyet') {
          maliyetCetveliTarihiVal = formattedDocDate
        }

        let komisyonListesi: any[] = []
        try {
          const komsRes = await window.electron.ipcRenderer.invoke(
            'db:query',
            `SELECT tk.*, 
                    COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as adSoyad,
                    COALESCE(NULLIF(tk.unvan, ''), NULLIF(p.unvan, ''), '') as unvan,
                    COALESCE(NULLIF(tk.gorev, ''), NULLIF(k.ad, ''), 'Üye') as gorevi
             FROM DATA_TeminKomisyon tk 
             LEFT JOIN TANIM_Personel p ON tk.personel_id = p.id 
             LEFT JOIN TANIM_Komisyon k ON tk.komisyon_id = k.id
             WHERE tk.temin_dosya_id = ?`,
            [activeDosyaId]
          )
          if (komsRes.success && komsRes.data && komsRes.data.length > 0) {
            komisyonListesi = komsRes.data.filter(
              (tk: any) => resolveCommissionCategory(tk) === 'maliyet'
            )
          }
        } catch (e) {
          console.error('Komisyon çekme hatası:', e)
        }

        const formattedKomisyon = komisyonListesi.map((c: any) => ({
          adSoyad: c.adSoyad || c.ad_soyad || '',
          unvan: c.unvan || '',
          gorevi: c.gorevi || 'Üye',
          gorev: c.gorevi || 'Üye'
        }))

        const filteredGorevliler = formattedKomisyon.filter((c: any) => {
          const combined = `${c.adSoyad} ${c.unvan} ${c.gorevi || ''}`.toLowerCase()
          return (
            !combined.includes('harcama yetkili') &&
            !combined.includes('gerçekleştirme') &&
            !combined.includes('gerceklestirme') &&
            !combined.includes('muhasebe') &&
            !combined.includes('satın alma harcama') &&
            !combined.includes('talep eden') &&
            !combined.includes('hazırlayan') &&
            c.adSoyad.trim() !== ''
          )
        })
        const gorevlendirilenListesi =
          filteredGorevliler.length > 0 ? filteredGorevliler : formattedKomisyon

        const mergedCtx = {
          ...baseCtx,
          tarih: formattedDocDate,
          dosyaTarihi: formattedDocDate,
          tutanakTarihi: tutanakTarihiVal,
          maliyetCetveliTarihi: maliyetCetveliTarihiVal,
          yaklasikMaliyet: formatTR(total),
          genelToplam: formatTR(total),
          firmalar: invitedFirms.map((f) => ({ unvan: f.unvan })),
          firmaListesi: invitedFirms.map((f) => ({ unvan: f.unvan })),
          firmalarColspan: invitedFirms.length + 2,
          firmaToplamlari,
          firmaToplamlariDetay: firmaToplamlari,
          calculatedTeklifler,
          enAvantajliTeklifSahibi,
          enAvantajliTeklifBedeli,
          ikinciAvantajliTeklifSahibi: calculatedTeklifler[1]?.istekliUnvani || '',
          ikinciAvantajliTeklifBedeli: calculatedTeklifler[1]?.teklifBedeli || '',
          items: needItems,
          kalemler: needItems,
          ihtiyacKalemleri: needItems,
          komisyon: formattedKomisyon.length > 0 ? formattedKomisyon : baseCtx.komisyon || [],
          komisyonUyeleri:
            formattedKomisyon.length > 0
              ? formattedKomisyon
              : baseCtx.komisyonUyeleri || baseCtx.komisyon || [],
          fiyatKomisyonu:
            formattedKomisyon.length > 0 ? formattedKomisyon : baseCtx.fiyatKomisyonu || [],
          gorevlendirilenler:
            gorevlendirilenListesi.length > 0
              ? gorevlendirilenListesi
              : baseCtx.gorevlendirilenler || [],
          dagitimListesi:
            gorevlendirilenListesi.length > 0
              ? gorevlendirilenListesi
              : baseCtx.dagitimListesi || [],
          yukleniciFirma:
            targetMode === 'tutanak'
              ? enAvantajliTeklifSahibi
              : baseCtx.yukleniciFirma || enAvantajliTeklifSahibi
        }
        mergedCtxStr = JSON.stringify(mergedCtx)

        const tplKey = (sablon.route_path || sablon.dosya_adi || String(sablon.id)).replace(/\.html$/, '')
        const saveSnapRes = await getProcurementClient().saveDocumentInstance({
          dosyaId: activeDosyaId,
          templateKey: tplKey,
          sablonId: sablon.id,
          data: mergedCtx,
          revisionReason: 'REFRESH_SOURCE'
        })
        if (!saveSnapRes.success) {
          console.warn('Belge snapshot senkronizasyonu atlandı:', saveSnapRes.error)
        }
      }

      const existingDocRes = await window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT id FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi = ? ORDER BY id DESC LIMIT 1',
        [activeDosyaId, docName]
      )

      if (existingDocRes.success && existingDocRes.data && existingDocRes.data.length > 0) {
        const existingId = existingDocRes.data[0].id
        await window.electron.ipcRenderer.invoke(
          'db:run',
          'UPDATE DATA_TeminBelge SET belge_tarihi = ?, veri_json = ? WHERE id = ?',
          [docDate || null, mergedCtxStr, existingId]
        )
      } else {
        await window.electron.ipcRenderer.invoke(
          'db:run',
          'INSERT INTO DATA_TeminBelge (temin_dosya_id, belge_adi, belge_tarihi, dosya_yolu, veri_json) VALUES (?, ?, ?, ?, ?)',
          [activeDosyaId, docName, docDate || null, '', mergedCtxStr]
        )
      }

      await dialogs.alert({
        message: `${docName} başarıyla üretildi ve güncellendi: ₺ ${total.toLocaleString('tr-TR', {
          minimumFractionDigits: 2
        })}`,
        variant: 'success'
      })

      const resBelgelerNew = await window.electron.ipcRenderer.invoke(
        'db:query',
        "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
        [activeDosyaId]
      )
      if (resBelgelerNew.success && resBelgelerNew.data) {
        setSavedDocuments(resBelgelerNew.data)
      }

      emitAppEvent('documents:changed', { dosyaId: activeDosyaId, payload: { docName } })
      emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      emitAppEvent('bids:changed', { dosyaId: activeDosyaId })

      setIsFormOpen(false)
    } catch (err: unknown) {
      await dialogs.alert({
        message: err instanceof Error ? err.message : String(err),
        variant: 'danger'
      })
    }
  }

  const handleUpdateDocumentDate = async (
    docId: number,
    newDate: string,
    docName: string
  ): Promise<void> => {
    try {
      await window.electron.ipcRenderer.invoke(
        'db:run',
        'UPDATE DATA_TeminBelge SET belge_tarihi = ? WHERE id = ?',
        [newDate || null, docId]
      )

      if (docName === 'Yaklaşık Maliyet Cetveli') {
        setMaliyetCetveliTarihi(newDate)
      } else if (docName === 'Piyasa Fiyat Araştırma Tutanağı') {
        setTutanakTarihi(newDate)
      }

      const sablon = stageSablons.find((s: any) => {
        const lowerAd = s.ad.toLowerCase()
        const lowerDocName = docName.toLowerCase()
        return lowerAd.includes(lowerDocName) || lowerDocName.includes(lowerAd)
      })

      if (sablon) {
        const processPath = sablon.route_path || sablon.dosya_adi || ''
        const tplKey = processPath.replace(/\.html$/, '') || String(sablon.id)
        const baseCtx = contextsByPath[processPath] || dosyaContext

        const existingRes = await getProcurementClient().getDocumentInstance({
          dosyaId: activeDosyaId,
          templateKey: tplKey
        })

        let currentVeri: any = { ...baseCtx }
        if (existingRes.success && existingRes.data?.data && typeof existingRes.data.data === 'object') {
          currentVeri = { ...currentVeri, ...existingRes.data.data }
        }

        const mergedCtx = {
          ...currentVeri,
          tarih: newDate ? formatDateString(newDate) : currentVeri.tarih,
          dosyaTarihi: newDate ? formatDateString(newDate) : currentVeri.dosyaTarihi
        }

        const saveRes = await getProcurementClient().saveDocumentInstance({
          dosyaId: activeDosyaId,
          templateKey: tplKey,
          sablonId: sablon.id,
          data: mergedCtx,
          revisionReason: 'REFRESH_SOURCE'
        })
        if (!saveRes.success) {
          console.warn('Tarih değişikliği belge snapshot kaydına yazılamadı:', saveRes.error)
        }
      }

      const resBelgelerNew = await window.electron.ipcRenderer.invoke(
        'db:query',
        "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
        [activeDosyaId]
      )
      if (resBelgelerNew.success && resBelgelerNew.data) {
        setSavedDocuments(resBelgelerNew.data)
      }
    } catch (err) {
      console.error('Error updating document date:', err)
    }
  }

  const handleDeleteDocument = async (docId: number): Promise<void> => {
    if (
      !(await dialogs.confirm({
        message: 'Bu belgeyi silmek istediğinize emin misiniz?',
        variant: 'danger'
      }))
    ) {
      return
    }
    try {
      const res = await window.electron.ipcRenderer.invoke(
        'db:run',
        'DELETE FROM DATA_TeminBelge WHERE id = ?',
        [docId]
      )
      if (res.success) {
        const resBelgelerNew = await window.electron.ipcRenderer.invoke(
          'db:query',
          "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
          [activeDosyaId]
        )
        if (resBelgelerNew.success && resBelgelerNew.data) {
          setSavedDocuments(resBelgelerNew.data)
        }
      } else {
        await dialogs.alert({
          message: 'Belge silinirken hata oluştu: ' + res.error,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({ message: 'Hata: ' + err.message, variant: 'danger' })
    }
  }

  return {
    isFormOpen,
    setIsFormOpen,
    formMode,
    setFormMode,
    syncTutanak,
    setSyncTutanak,
    setLowestFirmAsWinner,
    setSetLowestFirmAsWinner,
    belgeleriKaydet,
    setBelgeleriKaydet,
    handleNewDocument,
    handleSaveToDosya,
    handleUpdateDocumentDate,
    handleDeleteDocument
  }
}
