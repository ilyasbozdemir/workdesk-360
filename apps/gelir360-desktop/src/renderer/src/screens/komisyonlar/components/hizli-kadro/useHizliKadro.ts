import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { emitAppEvent } from '@renderer/utils/appEvents'
import { syncDossierCommissionSnapshots } from '@renderer/services/commission/syncCommissionSnapshots'
import { getProcurementClient } from '@renderer/services/procurement/procurementClient'
import { DOC_GROUPS } from '@temin360/document-templates'
import {
  DEFAULT_MUAYENE_ROLES,
  DEFAULT_YAKLASIK_ROLES,
  GorevItem,
  MemberRow,
  PersonelItem,
  getDefaultScopeForRole
} from './types'

interface UseHizliKadroProps {
  isOpen: boolean
  onClose: () => void
  komisyonId: number | null
  komisyonAdi: string
  activeDosyaId?: number | null
}

export function useHizliKadro({
  isOpen,
  onClose,
  komisyonId,
  komisyonAdi,
  activeDosyaId
}: UseHizliKadroProps) {
  const queryClient = useQueryClient()
  const [rows, setRows] = useState<MemberRow[]>([])
  const [syncToActiveFile, setSyncToActiveFile] = useState(true)
  const [searchPersonelTerm, setSearchPersonelTerm] = useState('')
  const [activeDropdownRowId, setActiveDropdownRowId] = useState<string | number | null>(null)
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const { data: personeller = [] } = useQuery<PersonelItem[]>({
    queryKey: ['tum_personel_hizli_kadro'],
    queryFn: async () => {
      const res = await getProcurementClient().listCommissionActivePersonnel()
      if (res && res.success && Array.isArray(res.data)) return res.data as PersonelItem[]
      return []
    },
    enabled: isOpen
  })

  const { data: gorevler = [] } = useQuery<GorevItem[]>({
    queryKey: ['tum_gorevler_hizli_kadro'],
    queryFn: async () => {
      const res = await getProcurementClient().listCommissionTasks()
      if (res && res.success && Array.isArray(res.data)) return res.data as GorevItem[]
      return []
    },
    enabled: isOpen
  })

  useEffect(() => {
    if (!isOpen || !komisyonId) return
    let isMounted = true
    setStatusMessage(null)

    const fetchCurrentMembers = async () => {
      try {
        // 1. & 2. Kurumsal TANIM_KomisyonUye ve (varsa) aktif dosya DATA_TeminKomisyon kayıtlarını al
        const bundleRes = await getProcurementClient().getCommissionHizliKadroBundle({
          komisyonId,
          komisyonAdi,
          activeDosyaId: activeDosyaId ?? null
        })
        const masterData: any[] =
          bundleRes.success && Array.isArray(bundleRes.data?.masterData)
            ? bundleRes.data.masterData
            : []
        const fileData: any[] =
          bundleRes.success && Array.isArray(bundleRes.data?.fileData)
            ? bundleRes.data.fileData
            : []

        const parseDocs = (raw: any): string[] => {
          if (!raw) return []
          if (Array.isArray(raw)) return raw
          try {
            const p = JSON.parse(raw)
            return Array.isArray(p) ? p : []
          } catch {
            return []
          }
        }

        const extractBelgeSablonIds = (m: any): string[] | null => {
          const isShow =
            m.belgede_goster !== 0 &&
            m.belgede_goster !== false &&
            m.belgede_goster !== '0' &&
            m.belgede_goster !== 'false'

          const scope = m.belge_kapsami ? String(m.belge_kapsami).trim().toLowerCase() : ''
          const parsedDocs = parseDocs(m.hedef_belgeler)

          if (scope === 'gizli' || !isShow) {
            return []
          }
          if (scope === 'tumu' || parsedDocs.includes('*') || parsedDocs.includes('all')) {
            return null
          }
          if (parsedDocs.length > 0) {
            return parsedDocs
          }
          if (scope && DOC_GROUPS[scope as keyof typeof DOC_GROUPS]) {
            return [...DOC_GROUPS[scope as keyof typeof DOC_GROUPS]]
          }
          return null
        }

        // 3. Birleştirme (Dosyaya özel veriler varsa onları, eksik kalan kadroları master'dan tamamla)
        let finalMembers: MemberRow[] = []

        if (fileData.length > 0) {
          const fileMapped: MemberRow[] = fileData.map((m: any) => {
            const sablonIds = extractBelgeSablonIds(m)
            return {
              id: m.id,
              dbUyeId: m.id,
              gorevId: null,
              gorevAd: m.gorev || 'Üye',
              personelId: m.personel_id || null,
              asilMi:
                m.asli_yedek === 'Yedek' || (m.rol || '').toLowerCase().includes('yedek') ? 0 : 1,
              imzaTuru: (m.imza_turu as any) || 'İmza',
              belgedeGoster: sablonIds === null || sablonIds.length > 0,
              belgeSablonIds: sablonIds
            }
          })

          // Master'da tanımlı olup dosyaya yansımamış Onay Veren / Belgede Gösterilmeyen rolleri de ekle
          const existingPids = new Set(fileMapped.map((r) => r.personelId).filter(Boolean))
          const existingGorevs = new Set(fileMapped.map((r) => r.gorevAd.toLowerCase()))

          for (const m of masterData) {
            const mGorev = (m.gorev_adi || 'Üye').toLowerCase()
            const mPid = m.personel_id || null
            if (
              (mPid && existingPids.has(mPid)) ||
              (mGorev.includes('yetkili') && existingGorevs.has(mGorev))
            ) {
              continue
            }
            const sablonIds = extractBelgeSablonIds(m)
            fileMapped.push({
              id: `master_extra_${m.db_id}`,
              dbUyeId: m.db_id,
              gorevId: m.gorev_id || null,
              gorevAd: m.gorev_adi || 'Üye',
              personelId: mPid,
              asilMi: m.asil_mi ?? 1,
              imzaTuru: (m.imza_turu as any) || 'İmza',
              belgedeGoster: sablonIds === null || sablonIds.length > 0,
              belgeSablonIds: sablonIds
            })
          }
          finalMembers = fileMapped
        } else if (masterData.length > 0) {
          finalMembers = masterData.map((m: any) => {
            const sablonIds = extractBelgeSablonIds(m)
            return {
              id: m.db_id,
              dbUyeId: m.db_id,
              gorevId: m.gorev_id || null,
              gorevAd: m.gorev_adi || 'Üye',
              personelId: m.personel_id || null,
              asilMi: m.asil_mi ?? 1,
              imzaTuru: (m.imza_turu as any) || 'İmza',
              belgedeGoster: sablonIds === null || sablonIds.length > 0,
              belgeSablonIds: sablonIds
            }
          })
        } else {
          const lower = komisyonAdi.toLowerCase()
          const isMaliyet = lower.includes('maliyet') || lower.includes('fiyat') || komisyonId === 1
          const defaultTemplate = isMaliyet ? DEFAULT_YAKLASIK_ROLES : DEFAULT_MUAYENE_ROLES
          finalMembers = defaultTemplate.map((t, idx) => ({
            id: `init_${Date.now()}_${idx}`,
            dbUyeId: null,
            gorevId: null,
            gorevAd: t.ad,
            personelId: null,
            asilMi: t.asil,
            imzaTuru: 'İmza',
            belgedeGoster: t.belgedeGoster,
            belgeSablonIds: t.belgeSablonIds
          }))
        }

        if (isMounted) {
          setRows(finalMembers)
        }
      } catch (err) {
        console.error('Komisyon üyeleri çekilirken hata:', err)
      }
    }

    fetchCurrentMembers()
    return () => {
      isMounted = false
    }
  }, [isOpen, komisyonId, komisyonAdi, activeDosyaId])

  const handleAddRow = (gorevAd = 'Üye', asil = 1) => {
    const matchedGorev = gorevler.find((g) => g.ad.toLowerCase() === gorevAd.toLowerCase())
    const { belgeSablonIds, belgedeGoster } = getDefaultScopeForRole(gorevAd)
    setRows((prev) => [
      ...prev,
      {
        id: `new_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        dbUyeId: null,
        gorevId: matchedGorev ? matchedGorev.id : null,
        gorevAd,
        personelId: null,
        asilMi: asil,
        imzaTuru: 'İmza',
        belgedeGoster,
        belgeSablonIds
      }
    ])
  }

  const handleRemoveRow = (id: string | number) => {
    setRows((prev) => prev.filter((r) => r.id !== id))
  }

  const handleSelectPersonel = (rowId: string | number, pId: number | null) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, personelId: pId } : r)))
    setActiveDropdownRowId(null)
    setSearchPersonelTerm('')
  }

  const handleSelectGorev = (rowId: string | number, gorevAd: string, gorevId: number | null) => {
    const { belgeSablonIds, belgedeGoster } = getDefaultScopeForRole(gorevAd)
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? {
              ...r,
              gorevAd,
              gorevId,
              belgeSablonIds,
              belgedeGoster
            }
          : r
      )
    )
  }

  const handleToggleAsil = (rowId: string | number) => {
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, asilMi: r.asilMi === 1 ? 0 : 1 } : r))
    )
  }

  const handleChangeImzaTuru = (
    rowId: string | number,
    imzaTuru: 'Paraf' | 'Koordinasyon' | 'İmza'
  ) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, imzaTuru } : r)))
  }

  const handleChangeBelgeSablonIds = (rowId: string | number, sablonIds: string[] | null) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? {
              ...r,
              belgeSablonIds: sablonIds,
              belgedeGoster: sablonIds === null || sablonIds.length > 0
            }
          : r
      )
    )
  }

  const handleToggleBelgedeGoster = (rowId: string | number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r
        const isCurrentlyHidden = Array.isArray(r.belgeSablonIds) && r.belgeSablonIds.length === 0
        return {
          ...r,
          belgedeGoster: isCurrentlyHidden,
          belgeSablonIds: isCurrentlyHidden ? null : []
        }
      })
    )
  }

  const handleLoadStandardTemplate = () => {
    const lower = komisyonAdi.toLowerCase()
    const isMaliyet = lower.includes('maliyet') || lower.includes('fiyat') || komisyonId === 1
    const defaultTemplate = isMaliyet ? DEFAULT_YAKLASIK_ROLES : DEFAULT_MUAYENE_ROLES
    const newRows: MemberRow[] = defaultTemplate.map((t, idx) => {
      const matchedG = gorevler.find((g) => g.ad.toLowerCase() === t.ad.toLowerCase())
      return {
        id: `tpl_${Date.now()}_${idx}`,
        dbUyeId: null,
        gorevId: matchedG ? matchedG.id : null,
        gorevAd: t.ad,
        personelId: rows[idx]?.personelId || null,
        asilMi: t.asil,
        belgedeGoster: t.belgedeGoster,
        belgeSablonIds: t.belgeSablonIds
      }
    })
    setRows(newRows)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!komisyonId) throw new Error('Komisyon kimliği bulunamadı.')

      const res = await getProcurementClient().saveCommissionHizliKadro({
        komisyonId,
        komisyonAdi,
        activeDosyaId: activeDosyaId ?? null,
        syncToActiveFile,
        rows: rows.map((r) => ({
          gorevId: r.gorevId ?? null,
          gorevAd: r.gorevAd,
          personelId: r.personelId ?? null,
          asilMi: r.asilMi,
          imzaTuru: r.imzaTuru || 'İmza',
          belgeSablonIds: r.belgeSablonIds
        }))
      })
      if (!res.success) {
        throw new Error(res.error?.message || 'Veritabanı transaction kaydedilemedi.')
      }

      return true
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['komisyonlar'] })
      queryClient.invalidateQueries({
        queryKey: ['komisyon_detay', komisyonId]
      })
      queryClient.invalidateQueries({ queryKey: ['dosya_komisyonlar'] })
      queryClient.invalidateQueries({ queryKey: ['document_preview'] })
      if (activeDosyaId) {
        await syncDossierCommissionSnapshots(activeDosyaId)
        emitAppEvent('commissions:changed', { dosyaId: activeDosyaId })
      } else {
        emitAppEvent('commissions:changed', {})
      }
      setStatusMessage({
        type: 'success',
        text: 'Komisyon kadrosu başarıyla güncellendi.'
      })
      setTimeout(() => onClose(), 700)
    },
    onError: (err: any) => {
      setStatusMessage({
        type: 'error',
        text: 'Kaydedilirken hata oluştu: ' + err.message
      })
    }
  })

  return {
    rows,
    personeller,
    gorevler,
    syncToActiveFile,
    setSyncToActiveFile,
    searchPersonelTerm,
    setSearchPersonelTerm,
    activeDropdownRowId,
    setActiveDropdownRowId,
    statusMessage,
    handleAddRow,
    handleRemoveRow,
    handleSelectPersonel,
    handleSelectGorev,
    handleToggleAsil,
    handleChangeImzaTuru,
    handleChangeBelgeSablonIds,
    handleToggleBelgedeGoster,
    handleLoadStandardTemplate,
    saveMutation
  }
}
