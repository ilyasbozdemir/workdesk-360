import { useCallback, useEffect, useState } from 'react'
import type { DossierFirmRecord, PoolFirmRecord } from '@temin360/direct-procurement-core'
import { useWorkspaceStore } from '../../../../store/workspaceStore'
import { dialogs } from '../../../../components/ui/AlertDialogProvider'
import { getProcurementClient } from '../../../../services/procurement/procurementClient'
import { emitAppEvent, useAppEventListener } from '../../../../utils/appEvents'

export interface TeminFirmaItem {
  id: number
  temin_firma_id: number
  firma_id?: number
  unvan: string
  kara_liste?: number | null
  kara_liste_neden?: string | null
  vergi_no?: string | null
  vergi_dairesi?: string | null
  deneyim_skoru?: number | null
  teklif_durumu?: string | null
  yasaklilik_durumu?: string | null
  yasaklilik_belgesi?: string | null
  telefon?: string | null
  email?: string | null
  adres?: string | null
  [key: string]: any
}

function mapDossierFirmToItem(f: DossierFirmRecord): TeminFirmaItem {
  return {
    ...f,
    id: f.temin_firma_id,
    temin_firma_id: f.temin_firma_id,
    firma_id: f.firma_id
  }
}

function mapPoolFirmToItem(f: PoolFirmRecord): TeminFirmaItem {
  return {
    ...f,
    id: f.id,
    temin_firma_id: 0,
    firma_id: f.id
  }
}

export function useIstekliFirmalarLogic() {
  const { activeDosyaId } = useWorkspaceStore()
  const [associatedFirms, setAssociatedFirms] = useState<TeminFirmaItem[]>([])
  const [allFirms, setAllFirms] = useState<TeminFirmaItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFirmaForQuery, setActiveFirmaForQuery] = useState<TeminFirmaItem | null>(null)

  const loadFirms = useCallback(async (): Promise<void> => {
    if (!activeDosyaId) {
      setAssociatedFirms([])
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const client = getProcurementClient()
      const [resAssoc, resAll] = await Promise.all([
        client.listDossierFirms(activeDosyaId),
        client.listPoolFirms()
      ])
      if (resAssoc.success) {
        setAssociatedFirms(resAssoc.data.map(mapDossierFirmToItem))
      }
      if (resAll.success) {
        setAllFirms(resAll.data.map(mapPoolFirmToItem))
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [activeDosyaId])

  useEffect(() => {
    void loadFirms()
  }, [loadFirms])

  useAppEventListener(['bids:changed', 'dossier:updated', 'workspace:refreshed'], () => {
    void loadFirms()
  })

  const handleAddFirm = async (firma: TeminFirmaItem): Promise<void> => {
    if (!activeDosyaId) return
    const targetPoolId = firma.firma_id || firma.id
    if (associatedFirms.some((af) => af.firma_id === targetPoolId)) {
      await dialogs.alert({
        title: 'Firma Zaten Ekli',
        message: 'Bu firma zaten eklenmiş.',
        variant: 'warning'
      })
      return
    }
    if (firma.kara_liste === 1) {
      const confirmAdd = await dialogs.confirm({
        title: 'Kara Liste Uyarısı',
        message:
          `⚠️ DİKKAT: "${firma.unvan}" firması KARA LİSTEDEDİR!\n\n` +
          `Gerekçe: ${firma.kara_liste_neden || 'Belirtilmemiş.'}\n\n` +
          `Yine de bu doğrudan temin dosyasına eklemek istiyor musunuz?`,
        variant: 'danger',
        confirmText: 'Yine de Ekle'
      })
      if (!confirmAdd) return
    }
    try {
      const client = getProcurementClient()
      const res = await client.inviteFirms(activeDosyaId, [targetPoolId])
      if (res.success) {
        setAssociatedFirms(res.data.firms.map(mapDossierFirmToItem))
        emitAppEvent('bids:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      } else {
        await dialogs.alert({
          title: 'Hata',
          message: 'Firma eklenirken hata: ' + res.error.message,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        title: 'Hata',
        message: err.message,
        variant: 'danger'
      })
    }
  }

  const handleRemoveFirm = async (teminFirmaId: number): Promise<void> => {
    if (!activeDosyaId) return
    const ok = await dialogs.confirm({
      title: 'Tedarikçiyi Kaldır',
      message: 'Bu tedarikçiyi dosyadan çıkarmak istediğinize emin misiniz?',
      variant: 'warning',
      confirmText: 'Evet, Çıkar'
    })
    if (!ok) return
    try {
      const client = getProcurementClient()
      const res = await client.removeDossierFirm(activeDosyaId, teminFirmaId)
      if (res.success) {
        setAssociatedFirms(res.data.firms.map(mapDossierFirmToItem))
        emitAppEvent('bids:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      } else {
        await dialogs.alert({
          title: 'Hata',
          message: res.error.message,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        title: 'Hata',
        message: err.message,
        variant: 'danger'
      })
    }
  }

  const handleCloseQueryModal = (): void => {
    setActiveFirmaForQuery(null)
    void loadFirms()
  }

  const handleDeleteBelge = async (): Promise<void> => {
    if (!activeFirmaForQuery || !activeDosyaId) return
    const ok = await dialogs.confirm({
      title: 'Belgeyi Kaldır',
      message: 'Bu belgeyi dosyadan kaldırmak istediğinize emin misiniz?',
      variant: 'warning',
      confirmText: 'Evet, Kaldır'
    })
    if (!ok) return
    try {
      const client = getProcurementClient()
      const res = await client.updateDossierFirm(
        activeDosyaId,
        activeFirmaForQuery.temin_firma_id,
        { yasaklilik_belgesi: null }
      )
      if (res.success) {
        setActiveFirmaForQuery({
          ...activeFirmaForQuery,
          yasaklilik_belgesi: null
        })
        void loadFirms()
      } else {
        await dialogs.alert({
          title: 'Hata',
          message: 'Belge kaldırılırken hata: ' + res.error.message,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        title: 'Hata',
        message: 'Belge kaldırılırken hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  const handleUploadBelge = async (): Promise<void> => {
    if (!activeFirmaForQuery || !activeDosyaId) return
    try {
      const openRes = await window.electron.ipcRenderer.invoke('dialog:showOpenDialog')
      if (openRes.success && openRes.filePaths && openRes.filePaths.length > 0) {
        const uploadRes = await window.electron.ipcRenderer.invoke(
          'workspace:upload-file',
          openRes.filePaths[0]
        )
        if (uploadRes.success) {
          const client = getProcurementClient()
          const dbRes = await client.updateDossierFirm(
            activeDosyaId,
            activeFirmaForQuery.temin_firma_id,
            { yasaklilik_belgesi: uploadRes.relativePath }
          )
          if (dbRes.success) {
            setActiveFirmaForQuery({
              ...activeFirmaForQuery,
              yasaklilik_belgesi: uploadRes.relativePath
            })
            void loadFirms()
            await dialogs.alert({
              title: 'Başarılı',
              message: 'Sorgulama belgesi başarıyla dosyaya kaydedildi.',
              variant: 'success'
            })
          } else {
            await dialogs.alert({
              title: 'Hata',
              message: 'Veritabanına kaydedilirken hata: ' + dbRes.error.message,
              variant: 'danger'
            })
          }
        } else {
          await dialogs.alert({
            title: 'Hata',
            message: 'Dosya yüklenirken hata: ' + uploadRes.error,
            variant: 'danger'
          })
        }
      }
    } catch (err: any) {
      await dialogs.alert({
        title: 'Hata',
        message: 'Hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  const handleUpdateYasaklilikDurumu = async (status: string): Promise<void> => {
    if (!activeFirmaForQuery || !activeDosyaId) return
    try {
      const client = getProcurementClient()
      const res = await client.updateDossierFirm(
        activeDosyaId,
        activeFirmaForQuery.temin_firma_id,
        { yasaklilik_durumu: status }
      )
      if (res.success) {
        setActiveFirmaForQuery({
          ...activeFirmaForQuery,
          yasaklilik_durumu: status
        })
        void loadFirms()
      } else {
        await dialogs.alert({
          title: 'Hata',
          message: 'Durum güncellenirken hata: ' + res.error.message,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        title: 'Hata',
        message: 'Durum güncellenirken hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  const unassociatedFirms = allFirms.filter(
    (f) =>
      !associatedFirms.some((af) => af.firma_id === f.id) &&
      f.unvan.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return {
    associatedFirms,
    loading,
    searchQuery,
    setSearchQuery,
    activeFirmaForQuery,
    setActiveFirmaForQuery,
    unassociatedFirms,
    handleAddFirm,
    handleRemoveFirm,
    handleCloseQueryModal,
    handleDeleteBelge,
    handleUploadBelge,
    handleUpdateYasaklilikDurumu
  }
}
