import { useEffect, useMemo, useState } from 'react'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import { useQueryClient } from '@tanstack/react-query'
import { emitAppEvent, onAppEvent } from '@renderer/utils/appEvents'
import { documentPreloadService } from '@renderer/services/documentPreloadService'
import { DEFAULT_MALIYET_ROLES, DEFAULT_MUAYENE_ROLES, getRoleDefaults } from './constants'
import type {
  AlimYontemiModu,
  KomisyonRow,
  KomisyonType,
  KurumInfo,
  OverlapWarningItem,
  PersonelItem
} from './types'
import { resolveCommissionCategory, isTaskEligibleForMuayene } from '@temin360/document-templates'
import {
  seedDossierCommission,
  markDossierAsDeliberatelyCleared,
  getLastDossierCommissions
} from '@renderer/services/commission/commissionSeedService'
import { proposeOrApplyCommissionToAllDossiers } from '@renderer/services/commission/commissionProposalService'
import { syncDossierCommissionSnapshots } from '@renderer/services/commission/syncCommissionSnapshots'
import {
  mergePersonnelSourceMeta,
  parsePersonnelSourceMeta
} from '@renderer/services/dossier/dossierPersonnelResolutionService'

interface UseKomisyonAtamaParams {
  isOpen: boolean
  onClose: () => void
  initialType?: KomisyonType
  activeDosyaId?: number | null
  onOpenDocument?: (docName: string) => void
}

export function detectAlimYontemi(row?: {
  ihale_sekli?: string | null
  ihale_tipi?: string | null
}): AlimYontemiModu {
  const combined = [row?.ihale_sekli, row?.ihale_tipi]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  if (!combined) return 'dogrudan_temin'
  if (combined.includes('doğrudan') || combined.includes('dogrudan') || combined.includes('22/')) {
    return 'dogrudan_temin'
  }
  if (
    combined.includes('açık ihale') ||
    combined.includes('acik ihale') ||
    combined.includes('belli istekli') ||
    combined.includes('pazarlık') ||
    combined.includes('pazarlik') ||
    combined.includes('19') ||
    combined.includes('20') ||
    combined.includes('21/') ||
    combined.includes('ihale')
  ) {
    return 'ihale'
  }
  return 'dogrudan_temin'
}

export function sanitizeGorevName(val: unknown, fallback = 'Üye'): string {
  if (typeof val !== 'string') return fallback
  const trimmed = val.trim()
  if (!trimmed || trimmed.includes('[object Object]')) return fallback
  return trimmed
}

export function useKomisyonAtama({
  isOpen,
  onClose,
  initialType = 'yaklasik_maliyet',
  activeDosyaId,
  onOpenDocument
}: UseKomisyonAtamaParams) {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<KomisyonType>(initialType)
  const [personeller, setPersoneller] = useState<PersonelItem[]>([])
  const [gorevler, setGorevler] = useState<string[]>([])
  const [kurumInfo, setKurumInfo] = useState<KurumInfo | null>(null)
  const [alimYontemi, setAlimYontemi] = useState<AlimYontemiModu>('dogrudan_temin')

  const [maliyetRows, setMaliyetRows] = useState<KomisyonRow[]>(
    DEFAULT_MALIYET_ROLES.map((item, idx) => ({
      sira: idx + 1,
      gorev: item.gorev,
      personelId: null,
      belgedeGoster: item.belgedeGoster
    }))
  )

  const [muayeneRows, setMuayeneRows] = useState<KomisyonRow[]>(
    DEFAULT_MUAYENE_ROLES.map((item, idx) => ({
      sira: idx + 1,
      gorev: item.gorev,
      personelId: null,
      belgedeGoster: item.belgedeGoster
    }))
  )

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [syncToGlobalCommission, setSyncToGlobalCommission] = useState(false)
  const [dataLoaded, setDataLoaded] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)
  const [sourceDossierInfo, setSourceDossierInfo] = useState<{
    dosyaId: number
    dosyaNo: string
  } | null>(null)

  useEffect(() => {
    if (initialType) {
      setActiveTab(initialType)
    }
  }, [initialType])

  useEffect(() => {
    if (!isOpen || !activeDosyaId) return
    return onAppEvent('commissions:changed', (event) => {
      if (!event.payload?.dosyaId || event.payload.dosyaId === activeDosyaId) {
        setReloadTick((t) => t + 1)
      }
    })
  }, [isOpen, activeDosyaId])

  // Personel listesi, kurum bilgisi, görev tanımları ve mevcut komisyon üyelerini yükle
  useEffect(() => {
    if (!isOpen) return

    let isMounted = true

    const loadData = async () => {
      setLoading(true)
      try {
        // 1. Kurum bilgisi
        try {
          const kInfoRes = await (window as any).electron.ipcRenderer.invoke(
            'db:query',
            'SELECT kurum_adi, makam_adi, kurum_tipi, alt_kurum_tipi FROM TANIM_Kurum LIMIT 1'
          )
          if (kInfoRes.success && kInfoRes.data?.[0] && isMounted) {
            setKurumInfo({
              kurumAdi: kInfoRes.data[0].kurum_adi,
              makamAdi: kInfoRes.data[0].makam_adi,
              kurumTipi: kInfoRes.data[0].kurum_tipi || kInfoRes.data[0].alt_kurum_tipi
            })
          }
        } catch (e) {
          console.warn('Kurum bilgisi okunamadı:', e)
        }

        // 2. Personel listesi (Kurum -> Birim -> Personel)
        const pRes = await (window as any).electron.ipcRenderer.invoke(
          'db:query',
          'SELECT id, ad_soyad, unvan, birim, birim_id FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY ad_soyad ASC'
        )
        const pList: PersonelItem[] = pRes.success && pRes.data ? pRes.data : []
        if (isMounted) setPersoneller(pList)

        // 3. Görev tanımları (TANIM_KomisyonGorevi)
        try {
          const gRes = await (window as any).electron.ipcRenderer.invoke(
            'db:query',
            'SELECT ad FROM TANIM_KomisyonGorevi WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY id ASC'
          )
          if (gRes.success && gRes.data && isMounted) {
            const list = gRes.data.map((item: { ad: string }) => item.ad)
            setGorevler(list)
          }
        } catch (e) {
          console.warn('Görev tanımları yüklenemedi:', e)
        }

        // 3. Mevcut DATA_TeminKomisyon kayıtları ve dosya alım yöntemi
        if (activeDosyaId) {
          try {
            const dRes = await (window as any).electron.ipcRenderer.invoke(
              'db:query',
              'SELECT ihale_sekli, ihale_tipi FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
              [activeDosyaId]
            )
            if (dRes?.success && dRes.data?.[0] && isMounted) {
              setAlimYontemi(detectAlimYontemi(dRes.data[0]))
            }
          } catch (e) {
            console.warn('Dosya alım yöntemi okunamadı:', e)
          }

          const kRes = await (window as any).electron.ipcRenderer.invoke(
            'db:query',
            'SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC',
            [activeDosyaId]
          )

          if (kRes.success && kRes.data && kRes.data.length > 0) {
            const allK = kRes.data

            // Maliyet komisyonu üyeleri
            const mList = allK.filter((k: any) => resolveCommissionCategory(k) === 'maliyet')

            // Muayene komisyonu üyeleri: Merkezi resolveCommissionCategory ile kategori,
            // ayrı merkezi isTaskEligibleForMuayene politikası ile görev uygunluğu denetlenir.
            const muList = allK.filter(
              (k: any) => resolveCommissionCategory(k) === 'muayene' && isTaskEligibleForMuayene(k)
            )

            if (isMounted) {
              if (mList.length > 0) {
                const newMaliyet = mList.map((matched: any, idx: number) => {
                  const hasBelgedeGoster =
                    matched?.belgede_goster !== undefined && matched?.belgede_goster !== null

                  let parsedHedefBelgeler: string[] = []
                  if (matched?.hedef_belgeler) {
                    try {
                      parsedHedefBelgeler =
                        typeof matched.hedef_belgeler === 'string'
                          ? JSON.parse(matched.hedef_belgeler)
                          : matched.hedef_belgeler
                    } catch {
                      parsedHedefBelgeler = []
                    }
                  }

                  const asliYedek: 'Asil' | 'Yedek' =
                    matched?.asli_yedek === 'Yedek' ||
                    String(matched?.gorev || '').toLowerCase().includes('yedek')
                      ? 'Yedek'
                      : 'Asil'

                  return {
                    sira: idx + 1,
                    gorev: sanitizeGorevName(matched?.gorev, 'Fiyat Araştırma Görevlisi'),
                    personelId: matched?.personel_id || null,
                    belgedeGoster: hasBelgedeGoster ? matched.belgede_goster === 1 : true,
                    imzaTuru: (matched?.imza_turu as any) || 'İmza',
                    asliYedek,
                    vekaletUnvani: matched?.vekalet_unvani || '',
                    baslangicTarihi: matched?.baslangic_tarihi || '',
                    bitisTarihi: matched?.bitis_tarihi || '',
                    belgeKapsami: matched?.belge_kapsami || 'tumu',
                    hedefBelgeler: parsedHedefBelgeler
                  }
                })
                setMaliyetRows(newMaliyet)
              }

              if (muList.length > 0) {
                const newMuayene = muList.map((matched: any, idx: number) => {
                  const hasBelgedeGoster =
                    matched?.belgede_goster !== undefined && matched?.belgede_goster !== null

                  let parsedHedefBelgeler: string[] = []
                  if (matched?.hedef_belgeler) {
                    try {
                      parsedHedefBelgeler =
                        typeof matched.hedef_belgeler === 'string'
                          ? JSON.parse(matched.hedef_belgeler)
                          : matched.hedef_belgeler
                    } catch {
                      parsedHedefBelgeler = []
                    }
                  }

                  const asliYedek: 'Asil' | 'Yedek' =
                    matched?.asli_yedek === 'Yedek' ||
                    String(matched?.gorev || '').toLowerCase().includes('yedek')
                      ? 'Yedek'
                      : 'Asil'

                  return {
                    sira: idx + 1,
                    gorev: sanitizeGorevName(matched?.gorev, idx === 0 ? 'Komisyon Başkanı' : 'Üye'),
                    personelId: matched?.personel_id || null,
                    belgedeGoster: hasBelgedeGoster ? matched.belgede_goster === 1 : true,
                    imzaTuru: (matched?.imza_turu as any) || 'İmza',
                    asliYedek,
                    vekaletUnvani: matched?.vekalet_unvani || '',
                    baslangicTarihi: matched?.baslangic_tarihi || '',
                    bitisTarihi: matched?.bitis_tarihi || '',
                    belgeKapsami: matched?.belge_kapsami || 'tumu',
                    hedefBelgeler: parsedHedefBelgeler
                  }
                })
                setMuayeneRows(newMuayene)
              }
            }
          } else if (isMounted) {
            // Bu dosyada henüz komisyon atanmamış: Bir önceki dosyanın kadrosunu default olarak getir
            const prevData = await getLastDossierCommissions(activeDosyaId)
            if (prevData && prevData.members.length > 0 && isMounted) {
              setSourceDossierInfo({ dosyaId: prevData.dosyaId, dosyaNo: prevData.dosyaNo })
              const prevMList = prevData.members.filter(
                (k: any) => resolveCommissionCategory(k) === 'maliyet'
              )
              const prevMuList = prevData.members.filter(
                (k: any) =>
                  resolveCommissionCategory(k) === 'muayene' && isTaskEligibleForMuayene(k)
              )

              if (prevMList.length > 0) {
                const newMaliyet = prevMList.map((matched: any, idx: number) => {
                  let parsedHedefBelgeler: string[] = []
                  if (matched?.hedef_belgeler) {
                    try {
                      parsedHedefBelgeler =
                        typeof matched.hedef_belgeler === 'string'
                          ? JSON.parse(matched.hedef_belgeler)
                          : matched.hedef_belgeler
                    } catch {
                      parsedHedefBelgeler = []
                    }
                  }
                  const asliYedek: 'Asil' | 'Yedek' =
                    matched?.asli_yedek === 'Yedek' ||
                    String(matched?.gorev || '').toLowerCase().includes('yedek')
                      ? 'Yedek'
                      : 'Asil'
                  return {
                    sira: idx + 1,
                    gorev: sanitizeGorevName(matched?.gorev, 'Fiyat Araştırma Görevlisi'),
                    personelId: matched?.personel_id || null,
                    belgedeGoster: matched?.belgede_goster !== 0,
                    imzaTuru: (matched?.imza_turu as any) || 'İmza',
                    asliYedek,
                    vekaletUnvani: matched?.vekalet_unvani || '',
                    baslangicTarihi: matched?.baslangic_tarihi || '',
                    bitisTarihi: matched?.bitis_tarihi || '',
                    belgeKapsami: matched?.belge_kapsami || 'tumu',
                    hedefBelgeler: parsedHedefBelgeler
                  }
                })
                setMaliyetRows(newMaliyet)
              }

              if (prevMuList.length > 0) {
                const newMuayene = prevMuList.map((matched: any, idx: number) => {
                  let parsedHedefBelgeler: string[] = []
                  if (matched?.hedef_belgeler) {
                    try {
                      parsedHedefBelgeler =
                        typeof matched.hedef_belgeler === 'string'
                          ? JSON.parse(matched.hedef_belgeler)
                          : matched.hedef_belgeler
                    } catch {
                      parsedHedefBelgeler = []
                    }
                  }
                  const asliYedek: 'Asil' | 'Yedek' =
                    matched?.asli_yedek === 'Yedek' ||
                    String(matched?.gorev || '').toLowerCase().includes('yedek')
                      ? 'Yedek'
                      : 'Asil'
                  return {
                    sira: idx + 1,
                    gorev: sanitizeGorevName(matched?.gorev, idx === 0 ? 'Komisyon Başkanı' : 'Üye'),
                    personelId: matched?.personel_id || null,
                    belgedeGoster: matched?.belgede_goster !== 0,
                    imzaTuru: (matched?.imza_turu as any) || 'İmza',
                    asliYedek,
                    vekaletUnvani: matched?.vekalet_unvani || '',
                    baslangicTarihi: matched?.baslangic_tarihi || '',
                    bitisTarihi: matched?.bitis_tarihi || '',
                    belgeKapsami: matched?.belge_kapsami || 'tumu',
                    hedefBelgeler: parsedHedefBelgeler
                  }
                })
                setMuayeneRows(newMuayene)
              }
            }
          }
        }
      } catch (err) {
        console.error('Komisyon verileri yüklenirken hata:', err)
      } finally {
        if (isMounted) {
          setLoading(false)
          setDataLoaded(true)
        }
      }
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [isOpen, activeDosyaId, reloadTick])

  // Komisyon Yönetimi (TANIM_KomisyonUye) üzerinden güncelle
  const handleSyncFromKomisyonYonetimi = async () => {
    const isMaliyet = activeTab === 'yaklasik_maliyet'
    try {
      const findRes = await (window as any).electron.ipcRenderer.invoke(
        'db:query',
        isMaliyet
          ? `SELECT id FROM TANIM_Komisyon 
             WHERE LOWER(TRIM(ad)) LIKE '%yaklaşık%' OR LOWER(TRIM(ad)) LIKE '%fiyat%' OR id = 1
             ORDER BY CASE WHEN id = 1 THEN 0 ELSE 1 END, id ASC LIMIT 1`
          : `SELECT id FROM TANIM_Komisyon 
             WHERE LOWER(TRIM(ad)) LIKE '%muayene%' OR LOWER(TRIM(ad)) LIKE '%kabul%' OR id = 2
             ORDER BY CASE WHEN id = 2 THEN 0 ELSE 1 END, id ASC LIMIT 1`
      )
      const komId =
        findRes.success && findRes.data?.[0]?.id ? findRes.data[0].id : isMaliyet ? 1 : 2

      const res = await (window as any).electron.ipcRenderer.invoke(
        'db:query',
        `SELECT u.*, p.ad_soyad, p.unvan, g.ad as gorev_adi
         FROM TANIM_KomisyonUye u
         JOIN TANIM_Personel p ON u.personel_id = p.id
         LEFT JOIN TANIM_KomisyonGorevi g ON u.gorev_id = g.id
         WHERE u.komisyon_id = ?
         ORDER BY u.id ASC`,
        [komId]
      )

      if (res.success && res.data && res.data.length > 0) {
        const members = res.data
        if (isMaliyet) {
          const next = members.map((m: any, idx: number) => ({
            sira: idx + 1,
            gorev: m.gorev_adi || 'Fiyat Araştırma Görevlisi',
            personelId: m.personel_id || null,
            belgedeGoster: m.belgede_goster !== 0,
            imzaTuru: (m.imza_turu as any) || 'İmza',
            asliYedek: m.asil_mi === 0 ? ('Yedek' as const) : ('Asil' as const),
            vekaletUnvani: '',
            baslangicTarihi: '',
            bitisTarihi: '',
            belgeKapsami: 'tumu'
          }))
          setMaliyetRows(next)
        } else {
          const next = members.map((m: any, idx: number) => ({
            sira: idx + 1,
            gorev: m.gorev_adi || (idx === 0 ? 'Komisyon Başkanı' : 'Üye'),
            personelId: m.personel_id || null,
            belgedeGoster: m.belgede_goster !== 0,
            imzaTuru: (m.imza_turu as any) || 'İmza',
            asliYedek: m.asil_mi === 0 ? ('Yedek' as const) : ('Asil' as const),
            vekaletUnvani: '',
            baslangicTarihi: '',
            bitisTarihi: '',
            belgeKapsami: 'tumu'
          }))
          setMuayeneRows(next)
        }
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 2000)
      } else {
        await dialogs.alert({
          message:
            'Komisyon Yönetiminde bu komisyon için atanmış personel bulunamadı. Lütfen Komisyon Yönetimi ekranından üyeleri atayınız.',
          variant: 'warning'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Komisyon Yönetiminden aktarım yapılırken hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  // Seçilen komisyonu DATA_TeminKomisyon tablosuna kaydet
  const handleSave = async (tabToSave: KomisyonType = activeTab): Promise<boolean> => {
    if (!activeDosyaId) return false

    if (!dataLoaded || personeller.length === 0) {
      console.warn('[KomisyonAtamaModal] Veri yüklenmeden kayıt engellendi.')
      return false
    }

    setSaving(true)
    try {
      const isMaliyet = tabToSave === 'yaklasik_maliyet'
      const komId = isMaliyet ? 1 : 2
      const komTitle = isMaliyet
        ? 'Yaklaşık Maliyet Tespit Komisyonu'
        : 'Muayene Kabul ve Tespit Komisyonu'
      const rows = isMaliyet ? maliyetRows : muayeneRows

      const txQueries: Array<{ sql: string; params: any[] }> = []

      if (isMaliyet) {
        txQueries.push({
          sql: `DELETE FROM DATA_TeminKomisyon 
           WHERE temin_dosya_id = ? 
           AND (komisyon_id = 1 OR komisyon_turu LIKE '%maliyet%' OR komisyon_turu LIKE '%fiyat%')`,
          params: [activeDosyaId]
        })
      } else {
        txQueries.push({
          sql: `DELETE FROM DATA_TeminKomisyon 
           WHERE temin_dosya_id = ? 
           AND (komisyon_id = 2 OR komisyon_turu LIKE '%muayene%' OR komisyon_turu LIKE '%kabul%')`,
          params: [activeDosyaId]
        })
      }

      const assignedMembers: Array<{ row: KomisyonRow; p: PersonelItem }> = []

      for (const row of rows) {
        if (!row.personelId) continue
        const p = personeller.find((item) => item.id === row.personelId)
        if (!p) continue
        assignedMembers.push({ row, p })

        const isYedekRow =
          row.asliYedek === 'Yedek' || row.gorev.toLowerCase().includes('yedek')
        const rol = isYedekRow
          ? 'Yedek Üye'
          : row.gorev.toLowerCase().includes('başkan') ||
              row.gorev.toLowerCase().includes('yetkili')
            ? 'Başkan'
            : 'Üye'

        const finalUnvan = row.vekaletUnvani?.trim() || p.unvan || null
        const hedefBelgelerJson = JSON.stringify(row.hedefBelgeler || ['*'])
        const imzaTuruVal = row.imzaTuru || 'İmza'
        const asliYedekVal = isYedekRow ? 'Yedek' : 'Asil'

        txQueries.push({
          sql: `INSERT INTO DATA_TeminKomisyon 
           (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster, vekalet_unvani, baslangic_tarihi, bitis_tarihi, belge_kapsami, hedef_belgeler, asli_yedek, imza_turu, birim_id, birim)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          params: [
            activeDosyaId,
            komId,
            p.id,
            p.ad_soyad,
            finalUnvan,
            row.gorev,
            rol,
            komTitle,
            row.belgedeGoster ? 1 : 0,
            row.vekaletUnvani?.trim() || null,
            row.baslangicTarihi || null,
            row.bitisTarihi || null,
            row.belgeKapsami || 'tumu',
            hedefBelgelerJson,
            asliYedekVal,
            imzaTuruVal,
            p.birim_id || null,
            p.birim || null
          ]
        })
      }

      const txRes = await (window as any).electron.ipcRenderer.invoke('db:transaction', txQueries)
      if (!txRes?.success) {
        throw new Error(txRes?.error || 'Komisyon atomik kayıt işlemi başarısız.')
      }

      for (const { row, p } of assignedMembers) {
        if (isMaliyet) {
          const isHarcamaRow = row.gorev === 'Harcama Yetkilisi'
          const isGerceklestirmeRow = row.gorev === 'Gerçekleştirme Görevlisi'
          if (isHarcamaRow || isGerceklestirmeRow) {
            const dosyaRes = await (window as any).electron.ipcRenderer.invoke(
              'db:query',
              'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?',
              [activeDosyaId]
            )
            const rawPrefs = dosyaRes?.success && dosyaRes.data?.[0]?.sablon_tercihleri
            const sourceMeta = parsePersonnelSourceMeta(rawPrefs)
            const targetField = isHarcamaRow ? 'onay_personel_id' : 'sunan_personel_id'

            if (!sourceMeta[targetField]?.lockedByManual) {
              const nextPrefs = mergePersonnelSourceMeta(rawPrefs, {
                [targetField]: {
                  source: 'komisyon_maliyet',
                  sourceLabel: 'Piyasa Fiyat Araştırma Komisyonu kaydından getirildi',
                  lockedByManual: false
                }
              })
              await (window as any).electron.ipcRenderer.invoke(
                'db:run',
                `UPDATE DATA_TeminDosyasi SET ${targetField} = ?, sablon_tercihleri = ? WHERE id = ?`,
                [p.id, nextPrefs, activeDosyaId]
              )
            }
          }
        }
      }

      // Audit / History Snapshot (Fiş Bazlı)
      try {
        const fisNo = `FIS-${Date.now().toString().slice(-6)}`
        const snapshotMembers = rows
          .filter((r) => r.personelId)
          .map((r) => {
            const p = personeller.find((item) => item.id === r.personelId)
            const isYedek =
              r.asliYedek === 'Yedek' || r.gorev.toLowerCase().includes('yedek')
            return {
              fisNo,
              komisyon_id: komId,
              personelId: r.personelId,
              personel_id: r.personelId,
              ad_soyad: p?.ad_soyad || '',
              personel_ad_soyad: p?.ad_soyad || '',
              unvan: r.vekaletUnvani?.trim() || p?.unvan || '',
              vekalet_unvani: r.vekaletUnvani || '',
              baslangic_tarihi: r.baslangicTarihi || '',
              bitis_tarihi: r.bitisTarihi || '',
              belge_kapsami: r.belgeKapsami || 'tumu',
              gorev: r.gorev,
              gorev_adi: r.gorev,
              asil_mi: isYedek ? 0 : 1,
              asli_yedek: isYedek ? 'Yedek' : 'Asil',
              imza_turu: r.imzaTuru || 'İmza',
              imzaTuru: r.imzaTuru || 'İmza',
              birim_id: p?.birim_id || null,
              birim: p?.birim || null,
              komisyon_turu: komTitle,
              belgedeGoster: r.belgedeGoster,
              belgede_goster: r.belgedeGoster ? 1 : 0
            }
          })

        await (window as any).electron.ipcRenderer.invoke(
          'db:run',
          `INSERT INTO DATA_TeminKomisyonHistory (temin_dosya_id, komisyon_turu, islem_turu, snapshot_data) VALUES (?, ?, ?, ?)`,
          [
            activeDosyaId,
            komTitle,
            `[${fisNo}] Kadro Ataması / Güncelleme`,
            JSON.stringify(snapshotMembers)
          ]
        )
      } catch (histErr) {
        console.warn('DATA_TeminKomisyonHistory kaydedilirken hata:', histErr)
      }

      if (syncToGlobalCommission) {
        try {
          const findRes = await (window as any).electron.ipcRenderer.invoke(
            'db:query',
            isMaliyet
              ? `SELECT id FROM TANIM_Komisyon 
                 WHERE LOWER(TRIM(ad)) LIKE '%yaklaşık%' OR LOWER(TRIM(ad)) LIKE '%fiyat%' OR id = 1
                 ORDER BY CASE WHEN id = 1 THEN 0 ELSE 1 END, id ASC LIMIT 1`
              : `SELECT id FROM TANIM_Komisyon 
                 WHERE LOWER(TRIM(ad)) LIKE '%muayene%' OR LOWER(TRIM(ad)) LIKE '%kabul%' OR id = 2
                 ORDER BY CASE WHEN id = 2 THEN 0 ELSE 1 END, id ASC LIMIT 1`
          )
          const targetKomId =
            findRes.success && findRes.data?.[0]?.id ? findRes.data[0].id : isMaliyet ? 1 : 2

          const gorevRes = await (window as any).electron.ipcRenderer.invoke(
            'db:query',
            'SELECT id, ad FROM TANIM_KomisyonGorevi'
          )
          const existingGorevler: { id: number; ad: string }[] =
            gorevRes.success && gorevRes.data ? gorevRes.data : []

          await (window as any).electron.ipcRenderer.invoke(
            'db:run',
            'DELETE FROM TANIM_KomisyonUye WHERE komisyon_id = ?',
            [targetKomId]
          )

          for (const row of rows) {
            if (!row.personelId) continue

            let gorevId = existingGorevler.find(
              (g) => g.ad.trim().toLowerCase() === row.gorev.trim().toLowerCase()
            )?.id

            if (!gorevId) {
              const insertGorevRes = await (window as any).electron.ipcRenderer.invoke(
                'db:run',
                'INSERT INTO TANIM_KomisyonGorevi (ad) VALUES (?)',
                [row.gorev.trim()]
              )
              if (insertGorevRes.success && insertGorevRes.lastInsertRowid) {
                const newGorevId = Number(insertGorevRes.lastInsertRowid)
                gorevId = newGorevId
                existingGorevler.push({ id: newGorevId, ad: row.gorev.trim() })
              }
            }

            const isAsil =
              row.asliYedek === 'Yedek' || row.gorev.toLowerCase().includes('yedek') ? 0 : 1
            const p = personeller.find((item) => item.id === row.personelId)

            if (gorevId) {
              await (window as any).electron.ipcRenderer.invoke(
                'db:run',
                'INSERT INTO TANIM_KomisyonUye (komisyon_id, personel_id, gorev_id, asil_mi, imza_turu, birim_id, birim) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [
                  targetKomId,
                  row.personelId,
                  gorevId,
                  isAsil,
                  row.imzaTuru || 'İmza',
                  p?.birim_id || null,
                  p?.birim || null
                ]
              )
            }
          }

          queryClient.invalidateQueries({ queryKey: ['komisyonlar'] })
          queryClient.invalidateQueries({ queryKey: ['komisyon_detay', targetKomId] })
          queryClient.invalidateQueries({ queryKey: ['tanim_komisyonlar'] })
          queryClient.invalidateQueries({ queryKey: ['tanim_komisyonlar_with_sablons'] })
        } catch (globalErr) {
          console.warn('Global komisyon senkronizasyonu sırasında hata:', globalErr)
        }
      }

      if (activeDosyaId) {
        await syncDossierCommissionSnapshots(activeDosyaId)
        documentPreloadService.invalidateCache(activeDosyaId)
        emitAppEvent('commissions:changed', { dosyaId: activeDosyaId })
      }
      queryClient.invalidateQueries({ queryKey: ['document_preview'] })
      // Komisyon yaşam döngüsü durumunu güncelle
      const countRes = await (window as any).electron.ipcRenderer.invoke(
        'db:query',
        'SELECT COUNT(*) as cnt FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?',
        [activeDosyaId]
      )
      const totalRemaining = countRes?.data?.[0]?.cnt || 0
      if (totalRemaining === 0) {
        await markDossierAsDeliberatelyCleared(activeDosyaId)
      } else {
        await (window as any).electron.ipcRenderer.invoke(
          'db:run',
          'UPDATE DATA_TeminDosyasi SET komisyon_seed_edildi = 1 WHERE id = ?',
          [activeDosyaId]
        )
      }

      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 2500)
      return true
    } catch (err: any) {
      await dialogs.alert({
        message: 'Komisyon üyeleri kaydedilirken hata: ' + err.message,
        variant: 'danger'
      })
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleOpenDoc = async (targetDoc?: string) => {
    if (!onOpenDocument) return

    if (dataLoaded) {
      const ok = await handleSave(activeTab)
      if (ok) {
        onClose()
        const docToOpen = targetDoc
          ? targetDoc
          : activeTab === 'yaklasik_maliyet'
            ? alimYontemi === 'ihale'
              ? 'yaklasik-maliyet-cetveli'
              : 'piyasa-fiyat-arastirma-tutanagi'
            : 'muayene-kabul-komisyonu'
        onOpenDocument(docToOpen)
      }
    } else {
      onClose()
      const docToOpen = targetDoc
        ? targetDoc
        : activeTab === 'yaklasik_maliyet'
          ? alimYontemi === 'ihale'
            ? 'yaklasik-maliyet-cetveli'
            : 'piyasa-fiyat-arastirma-tutanagi'
          : 'muayene-kabul-komisyonu'
      onOpenDocument(docToOpen)
    }
  }

  const currentRows = activeTab === 'yaklasik_maliyet' ? maliyetRows : muayeneRows

  const handlePersonelChange = (sira: number, personelId: number | null) => {
    if (activeTab === 'yaklasik_maliyet') {
      setMaliyetRows((prev) => prev.map((r) => (r.sira === sira ? { ...r, personelId } : r)))
    } else {
      setMuayeneRows((prev) => prev.map((r) => (r.sira === sira ? { ...r, personelId } : r)))
    }
  }

  const handleGorevChange = (sira: number, newGorev: string) => {
    const defaults = getRoleDefaults(newGorev)
    if (activeTab === 'yaklasik_maliyet') {
      setMaliyetRows((prev) =>
        prev.map((r) =>
          r.sira === sira
            ? {
                ...r,
                gorev: newGorev,
                belgeKapsami: defaults.belgeKapsami,
                belgedeGoster: defaults.belgedeGoster
              }
            : r
        )
      )
    } else {
      setMuayeneRows((prev) =>
        prev.map((r) =>
          r.sira === sira
            ? {
                ...r,
                gorev: newGorev,
                belgeKapsami: defaults.belgeKapsami,
                belgedeGoster: defaults.belgedeGoster
              }
            : r
        )
      )
    }
  }

  const handleToggleBelgedeGoster = (sira: number) => {
    if (activeTab === 'yaklasik_maliyet') {
      setMaliyetRows((prev) =>
        prev.map((r) => (r.sira === sira ? { ...r, belgedeGoster: !r.belgedeGoster } : r))
      )
    } else {
      setMuayeneRows((prev) =>
        prev.map((r) => (r.sira === sira ? { ...r, belgedeGoster: !r.belgedeGoster } : r))
      )
    }
  }

  const handleRowFieldChange = (sira: number, field: keyof KomisyonRow, value: any) => {
    if (activeTab === 'yaklasik_maliyet') {
      setMaliyetRows((prev) => prev.map((r) => (r.sira === sira ? { ...r, [field]: value } : r)))
    } else {
      setMuayeneRows((prev) => prev.map((r) => (r.sira === sira ? { ...r, [field]: value } : r)))
    }
  }

  const handleAddRow = (gorevName?: unknown) => {
    const defaultGorev =
      activeTab === 'yaklasik_maliyet'
        ? alimYontemi === 'dogrudan_temin'
          ? 'Görevli'
          : 'Komisyon Üyesi'
        : 'Üye'
    const resolvedGorev = sanitizeGorevName(gorevName ?? defaultGorev, defaultGorev)
    if (activeTab === 'yaklasik_maliyet') {
      setMaliyetRows((prev) => [
        ...prev,
        {
          sira: prev.length + 1,
          gorev: resolvedGorev,
          personelId: null,
          belgedeGoster: true,
          vekaletUnvani: '',
          baslangicTarihi: '',
          bitisTarihi: '',
          belgeKapsami: 'tumu'
        }
      ])
    } else {
      setMuayeneRows((prev) => [
        ...prev,
        {
          sira: prev.length + 1,
          gorev: resolvedGorev,
          personelId: null,
          belgedeGoster: true,
          vekaletUnvani: '',
          baslangicTarihi: '',
          bitisTarihi: '',
          belgeKapsami: 'tumu'
        }
      ])
    }
  }

  const handleRemoveRow = (sira: number) => {
    if (activeTab === 'yaklasik_maliyet') {
      setMaliyetRows((prev) =>
        prev.filter((r) => r.sira !== sira).map((r, idx) => ({ ...r, sira: idx + 1 }))
      )
    } else {
      setMuayeneRows((prev) =>
        prev.filter((r) => r.sira !== sira).map((r, idx) => ({ ...r, sira: idx + 1 }))
      )
    }
  }

  // Açık kullanıcı işlemi: "Varsayılan Komisyonları Aktar"
  const handleSeedDefaultCommissions = async () => {
    if (!activeDosyaId) return
    try {
      const existingRes = await (window as any).electron.ipcRenderer.invoke(
        'db:query',
        'SELECT COUNT(*) as cnt FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?',
        [activeDosyaId]
      )
      const existingCount = existingRes?.data?.[0]?.cnt || 0

      let selectedMode: 'missing_only' | 'replace' = 'missing_only'

      if (existingCount > 0) {
        const ok = await dialogs.confirm({
          message:
            `Bu dosyada halihazırda ${existingCount} adet komisyon kaydı bulunmaktadır.\n\n` +
            `• TAMAM: Mevcut atamaları korur, sadece eksik olan kurumsal varsayılan üyeleri ekler (Önerilen).\n` +
            `• İPTAL: İşlemi iptal eder.`,
          variant: 'warning'
        })
        if (!ok) return
        selectedMode = 'missing_only'
      }

      setLoading(true)
      const result = await seedDossierCommission(activeDosyaId, {
        mode: selectedMode,
        force: true
      })

      if (result.success) {
        await dialogs.alert({
          message:
            result.seededCount !== undefined && result.seededCount > 0
              ? `Kurumsal varsayılan komisyonlardan ${result.seededCount} üye başarıyla aktarıldı.`
              : 'Tüm kurumsal varsayılan üyeler zaten dosyada mevcut veya eklenecek yeni üye bulunamadı.',
          variant:
            result.seededCount !== undefined && result.seededCount > 0 ? 'success' : 'info'
        })
        // Verileri tekrar yükle
        const kRes = await (window as any).electron.ipcRenderer.invoke(
          'db:query',
          'SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC',
          [activeDosyaId]
        )
        if (kRes.success && Array.isArray(kRes.data)) {
          const allK = kRes.data
          const mList = allK.filter((k: any) => resolveCommissionCategory(k) === 'maliyet')
          const muList = allK.filter(
            (k: any) => resolveCommissionCategory(k) === 'muayene' && isTaskEligibleForMuayene(k)
          )
          if (mList.length > 0) {
            setMaliyetRows(
              mList.map((matched: any, idx: number) => ({
                sira: idx + 1,
                gorev: matched?.gorev || 'Fiyat Araştırma Görevlisi',
                personelId: matched?.personel_id || null,
                belgedeGoster: matched?.belgede_goster !== 0,
                vekaletUnvani: matched?.vekalet_unvani || '',
                baslangicTarihi: matched?.baslangic_tarihi || '',
                bitisTarihi: matched?.bitis_tarihi || '',
                belgeKapsami: matched?.belge_kapsami || 'tumu',
                hedefBelgeler: matched?.hedef_belgeler
                  ? typeof matched.hedef_belgeler === 'string'
                    ? JSON.parse(matched.hedef_belgeler)
                    : matched.hedef_belgeler
                  : []
              }))
            )
          }
          if (muList.length > 0) {
            setMuayeneRows(
              muList.map((matched: any, idx: number) => ({
                sira: idx + 1,
                gorev: matched?.gorev || (idx === 0 ? 'Komisyon Başkanı' : 'Üye'),
                personelId: matched?.personel_id || null,
                belgedeGoster: matched?.belgede_goster !== 0,
                vekaletUnvani: matched?.vekalet_unvani || '',
                baslangicTarihi: matched?.baslangic_tarihi || '',
                bitisTarihi: matched?.bitis_tarihi || '',
                belgeKapsami: matched?.belge_kapsami || 'tumu',
                hedefBelgeler: matched?.hedef_belgeler
                  ? typeof matched.hedef_belgeler === 'string'
                    ? JSON.parse(matched.hedef_belgeler)
                    : matched.hedef_belgeler
                  : []
              }))
            )
          }
        }
        queryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
        queryClient.invalidateQueries({ queryKey: ['komisyonlar'] })
        queryClient.invalidateQueries({ queryKey: ['komisyon_detay'] })
      } else {
        await dialogs.alert({
          message:
            'Varsayılan komisyon aktarımı başarısız oldu: ' + (result.error || 'Bilinmeyen hata'),
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Varsayılan aktarımı hatası: ' + err.message,
        variant: 'danger'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleCopyFromLastDossier = async () => {
    try {
      setLoading(true)
      const prevData = await getLastDossierCommissions(activeDosyaId)
      if (!prevData || prevData.members.length === 0) {
        await dialogs.alert({
          message: 'Daha önce komisyon atanmış bir dosya bulunamadı.',
          variant: 'warning'
        })
        return
      }

      setSourceDossierInfo({ dosyaId: prevData.dosyaId, dosyaNo: prevData.dosyaNo })
      const prevMList = prevData.members.filter(
        (k: any) => resolveCommissionCategory(k) === 'maliyet'
      )
      const prevMuList = prevData.members.filter(
        (k: any) => resolveCommissionCategory(k) === 'muayene' && isTaskEligibleForMuayene(k)
      )

      if (prevMList.length > 0) {
        setMaliyetRows(
          prevMList.map((matched: any, idx: number) => {
            let parsedHedefBelgeler: string[] = []
            if (matched?.hedef_belgeler) {
              try {
                parsedHedefBelgeler =
                  typeof matched.hedef_belgeler === 'string'
                    ? JSON.parse(matched.hedef_belgeler)
                    : matched.hedef_belgeler
              } catch {
                parsedHedefBelgeler = []
              }
            }
            return {
              sira: idx + 1,
              gorev: matched?.gorev || 'Fiyat Araştırma Görevlisi',
              personelId: matched?.personel_id || null,
              belgedeGoster: matched?.belgede_goster !== 0,
              vekaletUnvani: matched?.vekalet_unvani || '',
              baslangicTarihi: matched?.baslangic_tarihi || '',
              bitisTarihi: matched?.bitis_tarihi || '',
              belgeKapsami: matched?.belge_kapsami || 'tumu',
              hedefBelgeler: parsedHedefBelgeler
            }
          })
        )
      }

      if (prevMuList.length > 0) {
        setMuayeneRows(
          prevMuList.map((matched: any, idx: number) => {
            let parsedHedefBelgeler: string[] = []
            if (matched?.hedef_belgeler) {
              try {
                parsedHedefBelgeler =
                  typeof matched.hedef_belgeler === 'string'
                    ? JSON.parse(matched.hedef_belgeler)
                    : matched.hedef_belgeler
              } catch {
                parsedHedefBelgeler = []
              }
            }
            return {
              sira: idx + 1,
              gorev: matched?.gorev || (idx === 0 ? 'Komisyon Başkanı' : 'Üye'),
              personelId: matched?.personel_id || null,
              belgedeGoster: matched?.belgede_goster !== 0,
              vekaletUnvani: matched?.vekalet_unvani || '',
              baslangicTarihi: matched?.baslangic_tarihi || '',
              bitisTarihi: matched?.bitis_tarihi || '',
              belgeKapsami: matched?.belge_kapsami || 'tumu',
              hedefBelgeler: parsedHedefBelgeler
            }
          })
        )
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Önceki dosyadan aktarma hatası: ' + err.message,
        variant: 'danger'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleApplyToAllDossiers = async () => {
    const selectedCount =
      maliyetRows.filter((r) => Boolean(r.personelId)).length +
      muayeneRows.filter((r) => Boolean(r.personelId)).length

    const confirmed = await dialogs.confirm({
      message:
        selectedCount > 0
          ? `Bu dosyadaki seçili komisyon kadrosu (${selectedCount} görevli kaydı):\n\n• Komisyonu BOŞ olan dosyalara doğrudan uygulanır.\n• Komisyonu zaten DOLU olan dosyalarda mevcut personel korunur; dosya açılışında onay bekleyen öneri olarak gösterilir.\n\nDevam etmek istiyor musunuz?`
          : 'Sistemdeki aktif dosyalara varsayılan komisyon kadrosu öneri olarak gönderilecek (boş dosyalara doğrudan uygulanır).\n\nDevam etmek istiyor musunuz?',
      variant: 'warning'
    })
    if (!confirmed) return

    try {
      setSaving(true)
      // Önce mevcut ekrandaki seçili üyeleri birleştir
      const allCustomMembers: any[] = []

      for (const r of maliyetRows) {
        if (!r.personelId) continue
        const p = personeller.find((item) => item.id === r.personelId)
        if (!p) continue
        allCustomMembers.push({
          komisyon_id: 1,
          personel_id: p.id,
          ad_soyad: p.ad_soyad,
          unvan: r.vekaletUnvani?.trim() || p.unvan || null,
          gorev: r.gorev,
          komisyon_turu: 'Yaklaşık Maliyet Tespit Komisyonu',
          belgede_goster: r.belgedeGoster ? 1 : 0,
          vekalet_unvani: r.vekaletUnvani?.trim() || null,
          baslangic_tarihi: r.baslangicTarihi || null,
          bitis_tarihi: r.bitisTarihi || null,
          belge_kapsami: r.belgeKapsami || 'tumu',
          hedef_belgeler: r.hedefBelgeler || ['*'],
          asli_yedek:
            r.asliYedek === 'Yedek' || r.gorev.toLowerCase().includes('yedek') ? 'Yedek' : 'Asil',
          imza_turu: r.imzaTuru || 'İmza',
          birim_id: p.birim_id || null,
          birim: p.birim || null
        })
      }

      for (const r of muayeneRows) {
        if (!r.personelId) continue
        const p = personeller.find((item) => item.id === r.personelId)
        if (!p) continue
        allCustomMembers.push({
          komisyon_id: 2,
          personel_id: p.id,
          ad_soyad: p.ad_soyad,
          unvan: r.vekaletUnvani?.trim() || p.unvan || null,
          gorev: r.gorev,
          komisyon_turu: 'Muayene Kabul ve Tespit Komisyonu',
          belgede_goster: r.belgedeGoster ? 1 : 0,
          vekalet_unvani: r.vekaletUnvani?.trim() || null,
          baslangic_tarihi: r.baslangicTarihi || null,
          bitis_tarihi: r.bitisTarihi || null,
          belge_kapsami: r.belgeKapsami || 'tumu',
          hedef_belgeler: r.hedefBelgeler || ['*'],
          asli_yedek:
            r.asliYedek === 'Yedek' || r.gorev.toLowerCase().includes('yedek') ? 'Yedek' : 'Asil',
          imza_turu: r.imzaTuru || 'İmza',
          birim_id: p.birim_id || null,
          birim: p.birim || null
        })
      }

      const res = await proposeOrApplyCommissionToAllDossiers({
        sourceDosyaId: activeDosyaId || null,
        customMembers: allCustomMembers.length > 0 ? allCustomMembers : undefined,
        islemAciklama: 'Dosya Kadrosundan Toplu Öneri'
      })

      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
        queryClient.invalidateQueries({ queryKey: ['komisyonlar'] })
        queryClient.invalidateQueries({ queryKey: ['komisyon_detay'] })
        queryClient.invalidateQueries({ queryKey: ['komisyon-dosya-bazli-v2'] })
        queryClient.invalidateQueries({ queryKey: ['komisyon-global-history-v2'] })
        queryClient.invalidateQueries({ queryKey: ['dosya-komisyon-history'] })
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 2500)
        await dialogs.alert({
          message:
            `✅ [${res.fisNo}] ${res.memberCount} görevli kadrosu işlendi:\n` +
            `• ${res.appliedEmptyCount || 0} boş dosyaya doğrudan uygulandı.\n` +
            `• ${res.proposedExistingCount || 0} dolu dosyaya onay bekleyen öneri gönderildi (mevcut kadrolar korundu).`,
          variant: 'success'
        })
      } else {
        await dialogs.alert({
          message: 'Hata: ' + (res.error || 'Toplu aktarım başarısız oldu'),
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Tüm dosyalara uygulama hatası: ' + err.message,
        variant: 'danger'
      })
    } finally {
      setSaving(false)
    }
  }

  const overlapWarnings = useMemo<OverlapWarningItem[]>(() => {
    const personelById = new Map(personeller.map((p) => [p.id, p]))
    const muayeneByPersonelId = new Map<number, KomisyonRow>()
    for (const row of muayeneRows) {
      if (row.personelId != null && !muayeneByPersonelId.has(row.personelId)) {
        muayeneByPersonelId.set(row.personelId, row)
      }
    }

    const warnings: OverlapWarningItem[] = []
    const seen = new Set<number>()
    for (const row of maliyetRows) {
      if (row.personelId == null || seen.has(row.personelId)) continue
      const muRow = muayeneByPersonelId.get(row.personelId)
      if (!muRow) continue
      seen.add(row.personelId)
      const p = personelById.get(row.personelId)
      warnings.push({
        personelId: row.personelId,
        adSoyad: p?.ad_soyad || `Personel #${row.personelId}`,
        maliyetGorev: row.gorev || 'Görevli',
        muayeneGorev: muRow.gorev || 'Üye'
      })
    }
    return warnings
  }, [maliyetRows, muayeneRows, personeller])

  return {
    activeTab,
    setActiveTab,
    alimYontemi,
    overlapWarnings,
    personeller,
    gorevler,
    kurumInfo,
    currentRows,
    loading,
    saving,
    saveSuccess,
    syncToGlobalCommission,
    setSyncToGlobalCommission,
    sourceDossierInfo,
    handleCopyFromLastDossier,
    handlePersonelChange,
    handleGorevChange,
    handleToggleBelgedeGoster,
    handleRowFieldChange,
    handleAddRow,
    handleRemoveRow,
    handleSyncFromKomisyonYonetimi,
    handleSeedDefaultCommissions,
    handleApplyToAllDossiers,
    handleSave,
    handleOpenDoc
  }
}
