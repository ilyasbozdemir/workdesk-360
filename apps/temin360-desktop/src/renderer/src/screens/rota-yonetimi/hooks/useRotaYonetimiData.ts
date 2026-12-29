import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  buildMergedPersonelList,
  getTemplateRouteDefinition
} from '@temin360/document-templates'
import { DocumentEngine } from '@worksuite-360/document-engine'
import { getProcurementClient } from '../../../services/procurement/procurementClient'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { useSettingsStore } from '../../../store/settingsStore'
import { TEMPLATE_OPTIONS } from '../../dosya/components/DocumentPreviewModalV3/utils'
import {
  GLOBAL_ROTA_KEY,
  applyRotaConfigToAllTemplates,
  getAllSavedRotaConfigs,
  removeRotaConfigForTemplate,
  saveRotaConfigForTemplate
} from '../../../services/rotaDefaultsService'
import {
  DEFAULT_PREVIEW_TEMPLATE_KEY,
  type RotaScopeMode,
  buildRotaConfigToSave,
  buildRotaFormData,
  buildRotaSnapshotPatch,
  getDefaultSunumMakami,
  getTemplateTitleById,
  mergePreviewDocumentData
} from '../utils/rotaYonetimi.utils'

export function useRotaYonetimiData() {
  const { activeDosyaId } = useWorkspaceStore()
  const { institutionName, logoLeft, logoRight } = useSettingsStore()

  const [scopeMode, setScopeMode] = useState<RotaScopeMode>(() =>
    activeDosyaId ? 'dosya' : 'global'
  )
  const effectiveDosyaId = scopeMode === 'dosya' && activeDosyaId ? activeDosyaId : null

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(GLOBAL_ROTA_KEY)
  const [personelListesi, setPersonelListesi] = useState<any[]>([])
  const [birimListesi, setBirimListesi] = useState<any[]>([])
  const [kurumInfo, setKurumInfo] = useState<any>(null)
  const [dosyaInfo, setDosyaInfo] = useState<any>(null)
  const [dosyaKomisyonListesi, setDosyaKomisyonListesi] = useState<any[]>([])
  const [commissionReloadNonce, setCommissionReloadNonce] = useState<number>(0)
  const [savedConfigs, setSavedConfigs] = useState<Record<string, any>>(() =>
    getAllSavedRotaConfigs()
  )
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [samplePreviewTemplateKey, setSamplePreviewTemplateKey] = useState<string>(
    DEFAULT_PREVIEW_TEMPLATE_KEY
  )
  const [baseDocData, setBaseDocData] = useState<Record<string, any>>({})
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false)
  const [formData, setFormData] = useState<any>({})

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3000)
  }, [])

  // Veritabanından kurum, personel, birim ve aktif dosya bilgilerini yükle
  useEffect(() => {
    let mounted = true
    const loadDbData = async () => {
      try {
        const ipc = (window as any)?.electron?.ipcRenderer
        if (!ipc) return

        const bootRes = await getProcurementClient(ipc).getRotaBootstrapData({
          dosyaId: activeDosyaId ?? null
        })

        if (!mounted || !bootRes.success || !bootRes.data) return
        setPersonelListesi(bootRes.data.personel || [])
        const loadedBirimler = [...(bootRes.data.birimler || [])]
        setBirimListesi(loadedBirimler)
        if (bootRes.data.kurum) {
          setKurumInfo(bootRes.data.kurum)
        }

        if (activeDosyaId && bootRes.data.dosya) {
          const dRow = bootRes.data.dosya
          setDosyaInfo(dRow)
          setDosyaKomisyonListesi(bootRes.data.komisyonlar || [])

          // Dosyanın "İhalesi Yapılacak Birim / Müdürlük" alanı TANIM_Birim'de yoksa otomatik ekle ve bağla
          const rawDosyaBirim = String(
            dRow.birim || dRow.harcama_birimi || dRow.antet_ek_satir || ''
          ).trim()
          if (rawDosyaBirim) {
            const lowerTarget = rawDosyaBirim.toLocaleLowerCase('tr-TR')
            const existingBirim = loadedBirimler.find(
              (b) =>
                (dRow.birim_id && Number(b.id) === Number(dRow.birim_id)) ||
                String(b.birim_adi || b.ad || '')
                  .trim()
                  .toLocaleLowerCase('tr-TR') === lowerTarget
            )
            if (!existingBirim) {
              try {
                const defaultMakam = getDefaultSunumMakami(rawDosyaBirim, dRow.sunulacak_makam)
                const linkRes = await getProcurementClient(ipc).autoLinkRotaDosyaBirim({
                  dosyaId: activeDosyaId,
                  birimAdi: rawDosyaBirim,
                  antetEkSatir: dRow.antet_ek_satir || rawDosyaBirim,
                  sunumMakami: defaultMakam,
                  ihtiyacYeriEki: dRow.ihtiyac_yeri || `${rawDosyaBirim} Hizmet Binası`
                })
                if (mounted && linkRes.success && linkRes.data?.birim) {
                  const createdBirim = linkRes.data.birim
                  setBirimListesi((prev) => [...prev, createdBirim])
                  setDosyaInfo((prev: any) =>
                    prev ? { ...prev, birim_id: prev.birim_id || createdBirim.id } : prev
                  )
                }
              } catch {}
            }
          }
        }
      } catch (err) {
        console.error('Rota yönetimi verileri yüklenemedi:', err)
      }
    }
    loadDbData()
    return () => {
      mounted = false
    }
  }, [activeDosyaId, commissionReloadNonce])

  // Kayıtlı rota ve komisyon kadrosu değişikliklerini dinle
  useEffect(() => {
    const refresh = () => setSavedConfigs(getAllSavedRotaConfigs())
    const refreshCommissions = () => setCommissionReloadNonce((n) => n + 1)
    window.addEventListener('temin360:rota-defaults-updated', refresh)
    window.addEventListener('commissions:changed', refreshCommissions)
    return () => {
      window.removeEventListener('temin360:rota-defaults-updated', refresh)
      window.removeEventListener('commissions:changed', refreshCommissions)
    }
  }, [])

  const activeDefinition = useMemo(
    () => getTemplateRouteDefinition(selectedTemplateId),
    [selectedTemplateId]
  )

  useEffect(() => {
    setFormData(
      buildRotaFormData({
        selectedTemplateId,
        effectiveDosyaId,
        kurumInfo,
        institutionName,
        dosyaInfo,
        birimListesi,
        personelListesi,
        dosyaKomisyonListesi,
        activeDefinition,
        samplePreviewTemplateKey
      })
    )
  }, [
    selectedTemplateId,
    effectiveDosyaId,
    savedConfigs,
    dosyaInfo,
    kurumInfo,
    birimListesi,
    personelListesi,
    dosyaKomisyonListesi,
    institutionName,
    activeDefinition,
    samplePreviewTemplateKey
  ])

  const mergedPersonel = useMemo(
    () => buildMergedPersonelList(personelListesi, { ...dosyaInfo, ...formData }, null, null),
    [personelListesi, dosyaInfo, formData]
  )

  const activeTemplateTitle = useMemo(
    () => getTemplateTitleById(selectedTemplateId),
    [selectedTemplateId]
  )

  const effectivePreviewTemplateKey = useMemo(() => {
    if (selectedTemplateId === GLOBAL_ROTA_KEY) {
      return samplePreviewTemplateKey || DEFAULT_PREVIEW_TEMPLATE_KEY
    }
    return selectedTemplateId
  }, [selectedTemplateId, samplePreviewTemplateKey])

  // Önizlenecek şablonun temel veri modelini DocumentEngine üzerinden yükle
  useEffect(() => {
    let mounted = true
    const loadBase = async () => {
      setIsLoadingPreview(true)
      try {
        const targetKey = effectivePreviewTemplateKey
        if (!targetKey) return

        const docRecord = await DocumentEngine.loadOrCreateDocument({
          dosyaId: effectiveDosyaId || 0,
          templateKey: targetKey,
          forceDefault: !effectiveDosyaId
        })
        if (mounted && docRecord) {
          setBaseDocData({
            ...(docRecord.headerData || {}),
            ...(docRecord.data || {})
          })
        }
      } catch (err) {
        console.warn('Rota önizleme ana verisi yüklenemedi:', err)
      } finally {
        if (mounted) setIsLoadingPreview(false)
      }
    }
    loadBase()
    return () => {
      mounted = false
    }
  }, [effectivePreviewTemplateKey, effectiveDosyaId])

  const previewMergedData = useMemo(
    () =>
      mergePreviewDocumentData({
        baseDocData,
        formData,
        logoLeft,
        logoRight,
        effectivePreviewTemplateKey,
        effectiveDosyaId,
        dosyaKomisyonListesi,
        personelListesi
      }),
    [
      baseDocData,
      formData,
      logoLeft,
      logoRight,
      effectivePreviewTemplateKey,
      effectiveDosyaId,
      dosyaKomisyonListesi,
      personelListesi
    ]
  )

  const handleSaveCurrent = useCallback(async () => {
    const configToSave = buildRotaConfigToSave(
      formData,
      activeDefinition,
      selectedTemplateId,
      effectiveDosyaId
    )
    saveRotaConfigForTemplate(selectedTemplateId, configToSave, effectiveDosyaId)

    // Eğer aktif dosya seçiliyse, veritabanındaki kayıtlı snapshot'ı da hemen rota ile senkronize et
    if (effectiveDosyaId && selectedTemplateId !== GLOBAL_ROTA_KEY) {
      try {
        const ipc = (window as any)?.electron?.ipcRenderer
        if (ipc) {
          const snapshotPatch = buildRotaSnapshotPatch(configToSave, selectedTemplateId)
          const opened = await getProcurementClient(ipc).openDocumentInstance({
            dosyaId: effectiveDosyaId,
            templateKey: selectedTemplateId,
            initialData: snapshotPatch,
            createIfMissing: true
          })
          if (opened.success && opened.data?.documentId && !opened.data.isLocked) {
            await getProcurementClient(ipc).patchDocumentInstance({
              documentId: opened.data.documentId,
              patch: snapshotPatch,
              expectedVersion: opened.data.version,
              revisionReason: 'REFRESH_SOURCE'
            })
          }
          window.dispatchEvent(
            new CustomEvent('documents:changed', { detail: { dosyaId: effectiveDosyaId } })
          )
        }
      } catch (err) {
        console.warn('Snapshot senkronizasyon hatası:', err)
      }
    }

    showToast(
      selectedTemplateId === GLOBAL_ROTA_KEY
        ? 'Genel varsayılan rota kaydedildi'
        : `"${activeTemplateTitle}" için varsayılan rota kaydedildi`
    )
  }, [
    formData,
    activeDefinition,
    selectedTemplateId,
    effectiveDosyaId,
    activeTemplateTitle,
    showToast
  ])

  const handleApplyToAll = useCallback(() => {
    const configToSave = buildRotaConfigToSave(
      formData,
      activeDefinition,
      selectedTemplateId,
      effectiveDosyaId
    )
    applyRotaConfigToAllTemplates(
      TEMPLATE_OPTIONS.map((t) => t.id),
      configToSave,
      effectiveDosyaId,
      selectedTemplateId
    )
    showToast('Rota ve görevli ayarları tüm 30 belge şablonuna varsayılan olarak uygulandı!')
  }, [formData, activeDefinition, selectedTemplateId, effectiveDosyaId, showToast])

  const handleResetCurrent = useCallback(() => {
    removeRotaConfigForTemplate(selectedTemplateId, effectiveDosyaId)
    showToast('Seçili şablonun özel rota ayarı sıfırlandı')
  }, [selectedTemplateId, effectiveDosyaId, showToast])

  return {
    activeDosyaId,
    scopeMode,
    setScopeMode,
    effectiveDosyaId,
    selectedTemplateId,
    setSelectedTemplateId,
    activeDefinition,
    activeTemplateTitle,
    birimListesi,
    mergedPersonel,
    formData,
    setFormData,
    toastMsg,
    samplePreviewTemplateKey,
    setSamplePreviewTemplateKey,
    effectivePreviewTemplateKey,
    previewMergedData,
    isLoadingPreview,
    handleSaveCurrent,
    handleApplyToAll,
    handleResetCurrent
  }
}
