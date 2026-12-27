import { useCallback, useEffect, useState } from 'react'
import { getProcurementClient } from '@renderer/services/procurement/procurementClient'
import {
  extractInspectionCommissionSummary,
  resolveProcurementKind
} from '@temin360/direct-procurement-core'
import { useSettingsStore } from '../../../../../../store/settingsStore'
import { useWorkspaceStore } from '../../../../../../store/workspaceStore'
import { useDosyaAsamasiSablons } from '../../useDosyaAsamasiSablons'
import { FirmaStats, KabulTutanakItem, KomisyonUye } from '../components/types'
import { computeKabulTutanakOzet } from '../components/tutanaklar/kabulTutanakHesaplama'
import { formatCurrency, formatDate } from '@renderer/utils/formatters'
import { resolveCommissionCategory } from '@temin360/document-templates'
import {
  FaturaKayit
} from '@renderer/screens/mali-yonetim/components/tabs/DosyalarVeFaturalariTab'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import {
  parseSablonTercihleri,
  reconcileDeleteTutanaklar,
  reconcileSaveTutanak
} from './tutanakInvoiceSync'
import { fetchCanonicalDossierPricing } from '../../../../../../services/dossier/dossierPriceSyncService'
import { useAppEventListener } from '../../../../../../utils/appEvents'

interface KabulDataCacheEntry {
  kazananFirmaId: number | null
  kazananFirmaUnvan: string
  komisyonBaskani: string
  komisyonUyeleri: KomisyonUye[]
  teslimYeri: string
  firmaStats: FirmaStats
  faturaNo: string
  faturaTarihi: string
  tutanaklar?: KabulTutanakItem[]
}

const kabulDataCache = new Map<number, KabulDataCacheEntry>()

export function useKabulVeOdemeData() {
  const {
    activeStarredDocs,
    sablons,
    ciktiLoading,
    dosyaContext,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled
  } = useDosyaAsamasiSablons()

  const { disableDocumentGuidance } = useSettingsStore()
  const { activeDosyaId } = useWorkspaceStore()

  const cached = activeDosyaId ? kabulDataCache.get(activeDosyaId) : undefined
  const optimisticFirmaId =
    cached?.kazananFirmaId ??
    (dosyaContext?.firma_id ||
      (dosyaContext?.enAvantajliTeklifSahibi ? 1 : undefined))

  const optimisticUnvan =
    cached?.kazananFirmaUnvan ||
    dosyaContext?.enAvantajliTeklifSahibi ||
    dosyaContext?.kazanan_firma ||
    dosyaContext?.firma_unvani ||
    ''

  const [kazananFirmaId, setKazananFirmaId] = useState<number | null | undefined>(optimisticFirmaId)
  const [kazananFirmaUnvan, setKazananFirmaUnvan] = useState<string>(optimisticUnvan)
  const [komisyonBaskani, setKomisyonBaskani] = useState<string>(cached?.komisyonBaskani || '')
  const [komisyonUyeleri, setKomisyonUyeleri] = useState<KomisyonUye[]>(
    cached?.komisyonUyeleri || []
  )
  const [teslimYeri, setTeslimYeri] = useState<string>(
    cached?.teslimYeri || dosyaContext?.ihtiyac_yeri || ''
  )

  const [firmaStats, setFirmaStats] = useState<FirmaStats>(
    cached?.firmaStats || {
      teklifToplami: dosyaContext?.enAvantajliTeklifBedeli
        ? Number(dosyaContext.enAvantajliTeklifBedeli)
        : null,
      yaklasikMaliyet: dosyaContext?.yaklasikMaliyet ? Number(dosyaContext.yaklasikMaliyet) : null,
      teslimTarihi: null,
      yasaklilikDurumu: null,
      vergiNo: null,
      alimTuru: (dosyaContext?.alimTuru || 'mal') as 'mal' | 'hizmet' | 'yapim'
    }
  )

  const [faturaNo, setFaturaNo] = useState<string>(cached?.faturaNo || '')
  const [faturaTarihi, setFaturaTarihi] = useState<string>(cached?.faturaTarihi || '')
  const [dosyaFaturalari, setDosyaFaturalari] = useState<FaturaKayit[]>([])
  const [isTifModalOpen, setIsTifModalOpen] = useState(false)
  const [isKomisyonModalOpen, setIsKomisyonModalOpen] = useState(false)

  const [tutanaklar, setTutanaklar] = useState<KabulTutanakItem[]>(cached?.tutanaklar || [])
  const [dosyaKalemler, setDosyaKalemler] = useState<any[]>([])
  const [dosyaKdvDahil, setDosyaKdvDahil] = useState<boolean>(
    Number(dosyaContext?.yaklasik_maliyet_kdv_dahil_mi) === 1
  )
  const [isTutanakModalOpen, setIsTutanakModalOpen] = useState(false)
  const [editingTutanak, setEditingTutanak] = useState<KabulTutanakItem | null>(null)

  const { kind: alimTuru, isMal, isHizmet, isYapim } = resolveProcurementKind({
    alimTuru: firmaStats?.alimTuru,
    alim_turu: dosyaContext?.alimTuru || dosyaContext?.alim_turu,
    tur: dosyaContext?.tur,
    ihale_tipi: dosyaContext?.ihale_tipi
  })

  const handleOpenAddTutanak = (): void => {
    setEditingTutanak(null)
    setIsTutanakModalOpen(true)
  }

  const handleOpenEditTutanak = (item: KabulTutanakItem): void => {
    setEditingTutanak(item)
    setIsTutanakModalOpen(true)
  }

  const handleSaveTutanak = async (tutanakItem: KabulTutanakItem): Promise<void> => {
    if (!activeDosyaId || !window.electron) {
      const exists = tutanaklar.some((t) => t.id === tutanakItem.id)
      const updated = exists
        ? tutanaklar.map((t) => (t.id === tutanakItem.id ? tutanakItem : t))
        : [...tutanaklar, tutanakItem]
      setTutanaklar(updated)
      setFaturaNo(tutanakItem.faturaNo?.trim() || '')
      setFaturaTarihi(tutanakItem.faturaNo?.trim() ? tutanakItem.faturaTarihi || '' : '')
      return
    }

    try {
      const prefRes = await getProcurementClient().getDosyaSummaryFields(activeDosyaId)
      const fileRes = {
        success: prefRes.success,
        data: prefRes.success && prefRes.data ? [prefRes.data] : []
      }
      const parsedPrefs = parseSablonTercihleri(fileRes)
      if (!parsedPrefs.ok) {
        console.error('Failed to read sablon_tercihleri:', parsedPrefs.error)
        await dialogs.alert({
          title: 'Kayıt Hatası',
          message: `Tutanak kaydedilemedi: ${parsedPrefs.error}`,
          variant: 'danger'
        })
        return
      }

      const reconciled = reconcileSaveTutanak({
        existingPrefs: parsedPrefs.data,
        prevTutanaklar: tutanaklar,
        tutanakItem,
        dosyaKdvDahil
      })

      const updateRes = await getProcurementClient().updateSablonTercihleriRaw(
        activeDosyaId,
        JSON.stringify(reconciled.nextPrefs)
      )
      if (!updateRes?.success) {
        console.error('Failed to save kabulTutanaklari:', updateRes?.error)
        await dialogs.alert({
          title: 'Kayıt Hatası',
          message: `Tutanak veritabanına kaydedilemedi: ${updateRes?.error || 'Bilinmeyen hata'}`,
          variant: 'danger'
        })
        return
      }

      setTutanaklar(reconciled.nextTutanaklar)
      setDosyaFaturalari(reconciled.nextFaturalar)
      setFaturaNo(reconciled.faturaNo)
      setFaturaTarihi(reconciled.faturaTarihi)

      window.dispatchEvent(
        new CustomEvent('dossier:updated', {
          detail: { dosyaId: activeDosyaId }
        })
      )
    } catch (e) {
      console.error('Failed to save kabulTutanaklari:', e)
      await dialogs.alert({
        title: 'Kayıt Hatası',
        message: `Tutanak kaydedilirken beklenmeyen hata oluştu: ${e instanceof Error ? e.message : String(e)}`,
        variant: 'danger'
      })
    }
  }

  const handleDeleteTutanak = async (id: string): Promise<void> => {
    await handleBulkDeleteTutanaklar([id])
  }

  const handleBulkDeleteTutanaklar = async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return

    if (!activeDosyaId || !window.electron) {
      const idSet = new Set(ids)
      const reconciled = reconcileDeleteTutanaklar({
        existingPrefs: { kabulTutanaklari: tutanaklar, faturalar: dosyaFaturalari },
        prevTutanaklar: tutanaklar,
        deleteIds: Array.from(idSet)
      })
      setTutanaklar(reconciled.nextTutanaklar)
      setDosyaFaturalari(reconciled.nextFaturalar)
      setFaturaNo(reconciled.faturaNo)
      setFaturaTarihi(reconciled.faturaTarihi)
      return
    }

    try {
      const prefRes = await getProcurementClient().getDosyaSummaryFields(activeDosyaId)
      const fileRes = {
        success: prefRes.success,
        data: prefRes.success && prefRes.data ? [prefRes.data] : []
      }
      const parsedPrefs = parseSablonTercihleri(fileRes)
      if (!parsedPrefs.ok) {
        console.error('Failed to read sablon_tercihleri:', parsedPrefs.error)
        await dialogs.alert({
          title: 'Silme Hatası',
          message: `Tutanak silinemedi: ${parsedPrefs.error}`,
          variant: 'danger'
        })
        return
      }

      const reconciled = reconcileDeleteTutanaklar({
        existingPrefs: parsedPrefs.data,
        prevTutanaklar: tutanaklar,
        deleteIds: ids
      })

      const updateRes = await getProcurementClient().updateSablonTercihleriRaw(
        activeDosyaId,
        JSON.stringify(reconciled.nextPrefs)
      )
      if (!updateRes?.success) {
        console.error('Failed to delete kabulTutanaklari:', updateRes?.error)
        await dialogs.alert({
          title: 'Silme Hatası',
          message: `Tutanak veritabanından silinemedi: ${updateRes?.error || 'Bilinmeyen hata'}`,
          variant: 'danger'
        })
        return
      }

      setTutanaklar(reconciled.nextTutanaklar)
      setDosyaFaturalari(reconciled.nextFaturalar)
      setFaturaNo(reconciled.faturaNo)
      setFaturaTarihi(reconciled.faturaTarihi)

      window.dispatchEvent(
        new CustomEvent('dossier:updated', {
          detail: { dosyaId: activeDosyaId }
        })
      )
    } catch (e) {
      console.error('Failed to delete kabulTutanaklari:', e)
      await dialogs.alert({
        title: 'Silme Hatası',
        message: `Tutanak silinirken beklenmeyen hata oluştu: ${e instanceof Error ? e.message : String(e)}`,
        variant: 'danger'
      })
    }
  }

  const handleToggleApproveTutanak = async (id: string): Promise<void> => {
    const todayStr = new Date().toISOString().split('T')[0]
    const updated = tutanaklar.map((t) => {
      if (t.id === id) {
        const nextApproved = !(t.onaylandi ?? true) // varsayılan olarak true değilse toggle
        return {
          ...t,
          onaylandi: nextApproved,
          islenmisMi: nextApproved,
          onayTarihi: nextApproved ? t.onayTarihi || todayStr : undefined
        }
      }
      return t
    })
    setTutanaklar(updated)

    if (activeDosyaId && window.electron) {
      try {
        const prefRes = await getProcurementClient().getDosyaSummaryFields(activeDosyaId)
        const fileRes = {
          success: prefRes.success,
          data: prefRes.success && prefRes.data ? [prefRes.data] : []
        }
        let existingObj: any = {}
        if (fileRes.success && fileRes.data?.[0]?.sablon_tercihleri) {
          try {
            existingObj =
              typeof fileRes.data[0].sablon_tercihleri === 'string'
                ? JSON.parse(fileRes.data[0].sablon_tercihleri) || {}
                : fileRes.data[0].sablon_tercihleri || {}
          } catch {}
        }
        existingObj.kabulTutanaklari = updated
        await getProcurementClient().updateSablonTercihleriRaw(
          activeDosyaId,
          JSON.stringify(existingObj)
        )
      } catch (e) {
        console.error('Failed to toggle approve tutanak:', e)
      }
    }
  }

  const handleBulkApproveTutanaklar = async (ids: string[], approved = true): Promise<void> => {
    const idSet = new Set(ids)
    const todayStr = new Date().toISOString().split('T')[0]
    const updated = tutanaklar.map((t) => {
      if (idSet.has(t.id)) {
        return {
          ...t,
          onaylandi: approved,
          islenmisMi: approved,
          onayTarihi: approved ? t.onayTarihi || todayStr : undefined
        }
      }
      return t
    })
    setTutanaklar(updated)

    if (activeDosyaId && window.electron) {
      try {
        const prefRes = await getProcurementClient().getDosyaSummaryFields(activeDosyaId)
        const fileRes = {
          success: prefRes.success,
          data: prefRes.success && prefRes.data ? [prefRes.data] : []
        }
        let existingObj: any = {}
        if (fileRes.success && fileRes.data?.[0]?.sablon_tercihleri) {
          try {
            existingObj =
              typeof fileRes.data[0].sablon_tercihleri === 'string'
                ? JSON.parse(fileRes.data[0].sablon_tercihleri) || {}
                : fileRes.data[0].sablon_tercihleri || {}
          } catch {}
        }
        existingObj.kabulTutanaklari = updated
        await getProcurementClient().updateSablonTercihleriRaw(
          activeDosyaId,
          JSON.stringify(existingObj)
        )
      } catch (e) {
        console.error('Failed to bulk approve tutanaklar:', e)
      }
    }
  }

  const allStageSablons = sablons.filter(
    (s) =>
      s.kategori === '4-kabul-ve-odeme-islemleri' ||
      s.kategori === '4. Muayene & Kabul & Ödeme İşlemleri'
  )

  const stageSablons = allStageSablons.filter((s) => {
    const key = String(s.dosya_adi || s.id || '').toLowerCase()
    if (isYapim) {
      return (
        !key.includes('tasinir-islem-fisi') &&
        !key.includes('hizmet-isleri') &&
        !key.includes('muayene-kabul-tutanagi') &&
        !key.includes('muayene-kabul-komisyonu')
      )
    }
    if (isHizmet) {
      return (
        !key.includes('muayene-kabul-tutanagi') &&
        !key.includes('muayene-kabul-komisyonu') &&
        !key.includes('tasinir-islem-fisi') &&
        !key.includes('yapim') &&
        !key.includes('kik048') &&
        !key.includes('kik049') &&
        !key.includes('kik050') &&
        !key.includes('kik051')
      )
    } else {
      return (
        !key.includes('hizmet-isleri') &&
        !key.includes('hakedis-raporu') &&
        !key.includes('puantaj') &&
        !key.includes('yapim') &&
        !key.includes('kik048') &&
        !key.includes('kik049') &&
        !key.includes('kik050') &&
        !key.includes('kik051')
      )
    }
  })

  const handleQuickPreview = (sablonKey: string, tutanakItem?: KabulTutanakItem): void => {
    const found =
      sablons.find(
        (s) =>
          String(s.dosya_adi || s.id || '').toLowerCase() === sablonKey.toLowerCase() ||
          String(s.dosya_adi || s.id || '')
            .toLowerCase()
            .includes(sablonKey.toLowerCase())
      ) || ({ dosya_adi: sablonKey, ad: sablonKey } as any)

    // Build a per-tutanak override context when a specific row is opened
    let overrideCtx: Record<string, any> | undefined
    if (tutanakItem) {
      const fmt = (val: number | null | undefined) =>
        val != null
          ? new Intl.NumberFormat('tr-TR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2
            }).format(val)
          : null

      const hasKalemler = Array.isArray(tutanakItem.kalemler) && tutanakItem.kalemler.length > 0
      const tutanakOzet = hasKalemler
        ? computeKabulTutanakOzet(tutanakItem.kalemler || [], dosyaKdvDahil)
        : null
      const effectiveTutanakTutar =
        tutanakItem.tutar !== undefined && tutanakItem.tutar !== null
          ? tutanakItem.tutar
          : tutanakOzet?.teslimatTutari

      overrideCtx = {
        ...(dosyaContext || {}),
        // Evrak kimliği
        evrakSayisi: tutanakItem.tutanakNo,
        dosyaTarihi: tutanakItem.tutanakTarihi,
        kabulTarihi: tutanakItem.tutanakTarihi,
        tutanakTarihi: tutanakItem.tutanakTarihi,
        // Fatura / irsaliye
        faturaNo: tutanakItem.faturaNo,
        faturaTarihi: tutanakItem.faturaTarihi,
        irsaliyeNo: tutanakItem.irsaliyeNo,
        irsaliyeTarihi: tutanakItem.irsaliyeTarihi,
        // Firma / Yüklenici
        yukleniciFirma: kazananFirmaUnvan,
        yukleniciAdi: kazananFirmaUnvan,
        yukleniciUnvani: kazananFirmaUnvan,
        // Tutarlar (dosya KDV ayarına göre: KDV Hariç dosyalarda matrah/KDV hariç esas alınır)
        genelToplam: fmt(effectiveTutanakTutar),
        kdvHaricToplam: fmt(tutanakOzet ? tutanakOzet.kdvHaricToplam : effectiveTutanakTutar),
        kdvToplam: tutanakOzet ? fmt(tutanakOzet.kdvToplam) : null,
        kdvDahilToplam: fmt(tutanakOzet ? tutanakOzet.kdvDahilToplam : effectiveTutanakTutar),
        tutar: fmt(effectiveTutanakTutar),
        kabulEdilenTutar: fmt(effectiveTutanakTutar),
        tutanakNo: tutanakItem.tutanakNo,
        // Yapım Kabul Özel Alanları (KİK048, KİK049, KİK050, KİK051)
        isinAdi: dosyaContext?.is_adi || dosyaContext?.konu || dosyaContext?.ad || 'Yapım İşi',
        sozlesmeTarihi:
          dosyaContext?.sozlesme_tarihi || dosyaContext?.karar_tarihi || tutanakItem.tutanakTarihi,
        sozlesmeBedeli: fmt(tutanakItem.tutar || firmaStats?.teklifToplami),
        isinSuresi: dosyaContext?.isin_suresi || dosyaContext?.teslim_suresi || '30 Takvim Günü',
        isinBitirilmesiGerekenTarih:
          dosyaContext?.bitis_tarihi || dosyaContext?.teslim_tarihi || tutanakItem.tutanakTarihi,
        varsaSureUzatimlari: dosyaContext?.sure_uzatimi || 'Bulunmamaktadır.',
        sureUzatimiDahilBitisTarihi:
          dosyaContext?.sure_uzatimi_bitis ||
          dosyaContext?.bitis_tarihi ||
          tutanakItem.tutanakTarihi,
        isinBitirildigiTarih: tutanakItem.tutanakTarihi,
        geciciKabulItibarTarihi: tutanakItem.tutanakTarihi,
        geciciKabulTarihi: tutanakItem.tutanakTarihi,
        kesinKabulTarihi: tutanakItem.tutanakTarihi,
        teminatSuresi: dosyaContext?.teminat_suresi || '12 Ay',
        kusurVeNoksanlar: tutanakItem.notlar || '',
        onayTarihi: tutanakItem.onayTarihi || tutanakItem.tutanakTarihi,
        // Teslim
        ambarId: tutanakItem.ambarId,
        teslimYeri: tutanakItem.teslimYeri,
        // Notlar
        tutanakNotu: tutanakItem.notlar,
        // Mal kalemleri → muayene-kabul-tutanagi şablonu için
        ihtiyacKalemleri: (tutanakItem.kalemler || []).map((k, i) => ({
          siraNo: k.siraNo || i + 1,
          malzemeAdi: k.malzemeAdi,
          ozelligi: k.ozelligi,
          birimi: k.birimi,
          miktar: k.miktari,
          buguneKadarKabulEdilen: k.oncekiTeslimAlinan ?? 0,
          bugunKabulEdilenMiktar: k.kabulMiktari,
          kalanMiktar: Math.max(0, k.miktari - (k.kabulMiktari || 0)),
          birimFiyat: k.birimFiyati,
          birimFiyati: fmt(k.birimFiyati),
          kalemTutari: fmt(k.toplamTutar || (k.kabulMiktari || 0) * (k.birimFiyati || 0)),
          teslimYeri: tutanakItem.teslimYeri
        })),
        // Komisyon heyeti
        komisyonUyeleri: komisyonUyeleri.map((u) => ({
          gorev: u.gorev || 'Üye',
          gorevi: u.gorev || 'Üye',
          adSoyad: u.ad_soyad,
          ad_soyad: u.ad_soyad,
          unvan: u.unvan || '',
          personel_id: (u as any).personel_id || (u as any).personelId,
          personelId: (u as any).personel_id || (u as any).personelId,
          id: (u as any).personel_id || u.id
        })),
        muayeneKomisyonu: komisyonUyeleri.map((u) => ({
          gorevi: u.gorev || 'Üye',
          adSoyad: u.ad_soyad,
          unvan: u.unvan || '',
          personel_id: (u as any).personel_id || (u as any).personelId,
          personelId: (u as any).personel_id || (u as any).personelId,
          id: (u as any).personel_id || u.id
        }))
      }
    }

    handleOpenPreviewForSablon(found, (found as any).ad || sablonKey, overrideCtx)
  }

  const reloadKomisyonUyeleri = async (): Promise<void> => {
    if (!activeDosyaId) return
    try {
      const allKomRes = await getProcurementClient().listKabulKomisyonMembers(activeDosyaId)
      if (allKomRes.success && Array.isArray(allKomRes.data)) {
        const muayeneMembers = allKomRes.data.filter(
          (k: any) => resolveCommissionCategory(k) === 'muayene'
        ) as unknown as KomisyonUye[]
        setKomisyonUyeleri(muayeneMembers)
        const baskan = muayeneMembers.find(
          (k: any) =>
            k.gorev?.toLowerCase().includes('başkan') || k.gorev?.toLowerCase().includes('baskan')
        )
        setKomisyonBaskani(baskan ? baskan.ad_soyad : muayeneMembers[0]?.ad_soyad || '')
      }
    } catch (e) {
      console.error('Failed to reload komisyon:', e)
    }
  }

  const loadKabulData = useCallback(async (isMountedRef?: { current: boolean }): Promise<void> => {
    if (!activeDosyaId) {
      setKazananFirmaId(null)
      setKazananFirmaUnvan('')
      setTutanaklar([])
      setDosyaFaturalari([])
      setFaturaNo('')
      setFaturaTarihi('')
      setDosyaKalemler([])
      return
    }

    try {
      const [dosyaRawRes, komRes, canonical] = await Promise.all([
        getProcurementClient().getKabulDosyaSummary(activeDosyaId),
        getProcurementClient().listKabulKomisyonMembers(activeDosyaId),
        fetchCanonicalDossierPricing(activeDosyaId)
      ])
      const dosyaRes = {
        success: dosyaRawRes.success,
        data: dosyaRawRes.success && dosyaRawRes.data ? [dosyaRawRes.data as Record<string, any>] : []
      }

      if (isMountedRef && !isMountedRef.current) return

      if (dosyaRes.success && dosyaRes.data && dosyaRes.data.length > 0) {
        const row = dosyaRes.data[0]
        setDosyaKdvDahil(Number(row.yaklasik_maliyet_kdv_dahil_mi) === 1)
        const winner = canonical?.kazananFirma || null
        const effectiveFirmaId = winner
          ? Number(winner.master_firma_id || winner.temin_firma_id)
          : row.firma_id || null
        const effectiveUnvan = winner?.unvan || row.unvan || ''
        const effectiveVergiNo = winner?.vergi_no || row.vergi_no || null
        const teklifToplami = canonical?.kazananTeklifToplami ?? null
        const yasaklilikDurumu = winner?.yasaklilik_durumu || null
        const canonicalKalemler = canonical?.kalemler || []

        // Yeni dosyaya geçildiğinde önceki dosyanın tutanak/fatura verilerinin taşınmasını engelle
        let nextTutanaklar: KabulTutanakItem[] = []
        let nextFaturalar: FaturaKayit[] = []
        let nextFaturaNo = ''
        let nextFaturaTarihi = ''

        if (row.sablon_tercihleri) {
          try {
            const prefs =
              typeof row.sablon_tercihleri === 'string'
                ? JSON.parse(row.sablon_tercihleri)
                : row.sablon_tercihleri

            if (Array.isArray(prefs?.kabulTutanaklari)) {
              // Tutanak içindeki kalem birim fiyatları 0 kalmışsa güncel teklif fiyatlarıyla senkronize et
              nextTutanaklar = prefs.kabulTutanaklari.map((tut: KabulTutanakItem) => {
                if (!Array.isArray(tut.kalemler) || canonicalKalemler.length === 0) {
                  if ((!tut.tutar || tut.tutar <= 0) && teklifToplami && teklifToplami > 0) {
                    return { ...tut, tutar: teklifToplami }
                  }
                  return tut
                }
                let recomputedSum = 0
                const syncedKalemler = tut.kalemler.map((tk, idx) => {
                  const matchCanon =
                    canonicalKalemler.find((ck) => ck.sira_no === tk.siraNo) ||
                    canonicalKalemler[idx]
                  const canonPrice = Number(matchCanon?.birim_fiyat || 0)
                  const currentPrice = Number(tk.birimFiyati || 0)
                  // Yalnızca birim fiyatı 0 kalmışsa güncel teklif fiyatıyla doldur; kayıtlı fiyatı ezme
                  const finalPrice = currentPrice > 0 ? currentPrice : canonPrice
                  const kabulMik = Number(tk.kabulMiktari ?? tk.miktari ?? 0)
                  const lineTotal = Number((kabulMik * finalPrice).toFixed(2))
                  recomputedSum += lineTotal
                  return {
                    ...tk,
                    birimFiyati: finalPrice,
                    toplamTutar: lineTotal
                  }
                })
                return {
                  ...tut,
                  kalemler: syncedKalemler,
                  // Kayıtlı tutar varsa koru; yalnızca boş/sıfır ise hesaplanan veya sözleşme toplamını kullan
                  tutar:
                    tut.tutar && Number(tut.tutar) > 0
                      ? Number(tut.tutar)
                      : recomputedSum > 0
                        ? Number(recomputedSum.toFixed(2))
                        : teklifToplami || undefined
                }
              })
            }

            if (Array.isArray(prefs?.faturalar)) {
              nextFaturalar = prefs.faturalar
              if (prefs.faturalar.length > 0) {
                const firstFat = prefs.faturalar[0]
                if (firstFat.faturaNo) nextFaturaNo = firstFat.faturaNo
                if (firstFat.faturaTarihi) nextFaturaTarihi = firstFat.faturaTarihi.slice(0, 10)
              }
            }
            if (prefs?.faturaNo && !nextFaturaNo) {
              nextFaturaNo = prefs.faturaNo
              if (prefs.faturaTarihi) nextFaturaTarihi = prefs.faturaTarihi.slice(0, 10)
            }
          } catch (err) {
            console.warn('Failed to parse kabulTutanaklari from prefs:', err)
          }
        }

        setTutanaklar(nextTutanaklar)
        setDosyaFaturalari(nextFaturalar)
        setFaturaNo(nextFaturaNo)
        setFaturaTarihi(nextFaturaTarihi)
        setDosyaKalemler(canonicalKalemler)

        const komSummary =
          komRes.success && Array.isArray(komRes.data) && komRes.data.length > 0
            ? extractInspectionCommissionSummary<KomisyonUye>(
                komRes.data as unknown as readonly KomisyonUye[],
                (k) => resolveCommissionCategory(k) === 'muayene'
              )
            : { uyeler: [], baskan: '' }

        const fetchedKomUyeleri = komSummary.uyeler
        const fetchedBaskan = komSummary.baskan

        const nextStats: FirmaStats = {
          teklifToplami,
          yaklasikMaliyet: canonical?.toplamYaklasikMaliyet || row.yaklasik_maliyet || null,
          teslimTarihi: row.teslim_tarihi || null,
          yasaklilikDurumu,
          vergiNo: effectiveVergiNo || row.vergi_no || null,
          fiyatFarkiDayanagi: row.fiyat_farki_dayanagi || null,
          alimTuru: row.alim_turu || null,
          dosyaTarihi: row.temin_tarihi || row.dosya_acilis_tarihi || row.tarih || null
        }

        setKazananFirmaId(effectiveFirmaId)
        setKazananFirmaUnvan(effectiveUnvan)
        setTeslimYeri(row.ihtiyac_yeri || '')
        setKomisyonUyeleri(fetchedKomUyeleri)
        setKomisyonBaskani(fetchedBaskan)
        setFirmaStats(nextStats)

        kabulDataCache.set(activeDosyaId, {
          kazananFirmaId: effectiveFirmaId,
          kazananFirmaUnvan: effectiveUnvan,
          komisyonBaskani: fetchedBaskan,
          komisyonUyeleri: fetchedKomUyeleri,
          teslimYeri: row.ihtiyac_yeri || '',
          firmaStats: nextStats,
          faturaNo: nextFaturaNo,
          faturaTarihi: nextFaturaTarihi,
          tutanaklar: nextTutanaklar
        })
      } else {
        setKazananFirmaId(null)
        setTutanaklar([])
        setDosyaFaturalari([])
        setFaturaNo('')
        setFaturaTarihi('')
        setDosyaKalemler([])
      }
    } catch {
      if (!isMountedRef || isMountedRef.current) {
        setKazananFirmaId(null)
      }
    }
  }, [activeDosyaId])

  useEffect(() => {
    const isMountedRef = { current: true }
    loadKabulData(isMountedRef)
    return () => {
      isMountedRef.current = false
    }
  }, [activeDosyaId, loadKabulData])

  useAppEventListener(
    ['items:changed', 'bids:changed', 'dossier:updated', 'workspace:refreshed'],
    () => {
      if (activeDosyaId) {
        kabulDataCache.delete(activeDosyaId)
      }
      loadKabulData()
    }
  )

  return {
    activeDosyaId,
    activeStarredDocs,
    sablons,
    stageSablons,
    ciktiLoading,
    dosyaContext,
    dosyaKalemler,
    dosyaKdvDahil,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    disableDocumentGuidance,
    kazananFirmaId,
    kazananFirmaUnvan,
    komisyonBaskani,
    komisyonUyeleri,
    teslimYeri,
    firmaStats,
    faturaNo,
    setFaturaNo,
    faturaTarihi,
    setFaturaTarihi,
    dosyaFaturalari,
    setDosyaFaturalari,
    isTifModalOpen,
    setIsTifModalOpen,
    isKomisyonModalOpen,
    setIsKomisyonModalOpen,
    tutanaklar,
    isTutanakModalOpen,
    setIsTutanakModalOpen,
    editingTutanak,
    setEditingTutanak,
    alimTuru,
    isMal,
    isHizmet,
    isYapim,
    handleOpenAddTutanak,
    handleOpenEditTutanak,
    handleSaveTutanak,
    handleDeleteTutanak,
    handleBulkDeleteTutanaklar,
    handleToggleApproveTutanak,
    handleBulkApproveTutanaklar,
    handleQuickPreview,
    reloadKomisyonUyeleri,
    handleReloadKomisyon: reloadKomisyonUyeleri,
    formatCurrency,
    formatDate
  }
}
