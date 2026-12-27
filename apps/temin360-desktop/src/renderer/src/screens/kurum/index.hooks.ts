import { useState, useCallback } from 'react'
import type { KurumDto } from '@temin360/direct-procurement-core'
import { useSettingsStore } from '../../store/settingsStore'
import { emitAppEvent } from '../../utils/appEvents'
import { InstitutionalHeaderProvider } from '@temin360/document-templates'
import { documentPreloadService } from '../../services/documentPreloadService'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export type KurumVerisi = KurumDto

function unwrapErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  if (typeof error === 'string' && error.trim()) return error
  return fallback
}

export function useKurumHooks() {
  const { activeKurumId, setActiveKurumId, loadSettings } = useSettingsStore()
  const [kurumData, setKurumData] = useState<KurumVerisi | null>(null)
  const [allKurumlar, setAllKurumlar] = useState<KurumVerisi[]>([])
  const [isLoadingKurum, setIsLoadingKurum] = useState(true)

  const fetchKurum = useCallback(
    async (targetId?: number): Promise<void> => {
      setIsLoadingKurum(true)
      try {
        const currentId = targetId || activeKurumId || 1
        const client = getProcurementClient()
        const res = await client.getKurum(currentId)

        let baseRow: KurumVerisi | null =
          res.success && res.data
            ? { ...res.data }
            : {
                id: 1,
                kurum_adi: '',
                kurum_anteti: '[""]',
                limit_tipi: 'diger',
                finansman_kodu: '5',
                alt_kurum_tipi: 'belediye'
              }

        // Cross-fallback: if any critical administrative fields are blank in TANIM_Kurum, pull from settings
        if (baseRow) {
          try {
            const settings = await window.electron.ipcRenderer.invoke('db:get-settings')
            if (settings) {
              if (!baseRow.kurum_baskani && settings.kurumBaskani)
                baseRow.kurum_baskani = settings.kurumBaskani
              if (!baseRow.baskan_unvani && settings.baskanUnvani)
                baseRow.baskan_unvani = settings.baskanUnvani
              if (!baseRow.harcama_yetkilisi && settings.harcamaYetkilisi)
                baseRow.harcama_yetkilisi = settings.harcamaYetkilisi
              if (!baseRow.sunulacak_makam_secimi && settings.sunulacakMakamSecimi)
                baseRow.sunulacak_makam_secimi = settings.sunulacakMakamSecimi
              if (!baseRow.sunulacak_kurum_adi && settings.sunulacakKurumAdi)
                baseRow.sunulacak_kurum_adi = settings.sunulacakKurumAdi
              if (!baseRow.makam_adi_custom && settings.makamAdiCustom)
                baseRow.makam_adi_custom = settings.makamAdiCustom
              if (!baseRow.makam_adi && settings.makamAdi) baseRow.makam_adi = settings.makamAdi
            }
          } catch {
            // Settings fallback optional
          }

          // Legacy data backward compatibility for muhatap fields
          if (baseRow.makam_adi) {
            if (baseRow.sunulacak_makam_secimi === 'kurum') {
              if (!baseRow.sunulacak_kurum_adi) baseRow.sunulacak_kurum_adi = baseRow.makam_adi
            } else {
              if (!baseRow.makam_adi_custom) baseRow.makam_adi_custom = baseRow.makam_adi
            }
          }
          if (!baseRow.sunulacak_makam_secimi) {
            baseRow.sunulacak_makam_secimi = 'makam'
          }

          setKurumData(baseRow)
        }

        const listRes = await client.listKurumlar()
        if (listRes.success && listRes.data) {
          setAllKurumlar(listRes.data)
        }
      } catch (err) {
        console.error('fetchKurum Error:', err)
        setKurumData(null)
      } finally {
        setIsLoadingKurum(false)
      }
    },
    [activeKurumId]
  )

  const saveKurum = useCallback(
    async (data: KurumVerisi, targetId?: number): Promise<boolean> => {
      try {
        const idToUpdate = targetId || data.id || activeKurumId || 1
        const res = await getProcurementClient().saveKurum(idToUpdate, data)
        if (!res.success) {
          throw new Error(unwrapErrorMessage(res.error, 'Güncelleme hatası'))
        }

        // Always sync active institution with settings table (vault-aware main handler)
        const activeNum = Number(activeKurumId || 1)
        const updatedNum = Number(idToUpdate || 1)
        if (activeNum === updatedNum || !activeKurumId) {
          await window.electron.ipcRenderer.invoke('db:save-settings', {
            activeKurumId: String(updatedNum),
            institutionName: data.kurum_adi || '',
            detsisKodu: data.detsis_kodu || '',
            eButceKodu: data.ebutce_kodu || '',
            say2000iKodu: data.say2000i_kodu || '',
            limitType: data.limit_tipi || 'diger',
            finansmanKodu: data.finansman_kodu || '5',
            institutionType: data.kurum_tipi || '',
            subInstitutionType: data.alt_kurum_tipi || 'belediye',
            fonksiyonelKod: data.fonksiyonel_kod || '',
            muhasebeBirimKodu: data.muhasebe_birim_kodu || '',
            muhasebeBirimAdi: data.muhasebe_birim_adi || '',
            harcamaBirimKodu: data.harcama_birim_kodu || '',
            harcamaBirimAdi: data.harcama_birim_adi || '',
            institutionLogo: data.logo_kurum || '',
            logoLeft: data.logo_sol || '',
            logoRight: data.logo_sag || '',
            kurumBaskani: data.kurum_baskani || '',
            baskanUnvani: data.baskan_unvani || '',
            harcamaYetkilisi: data.harcama_yetkilisi || '',
            sunulacakMakamSecimi: data.sunulacak_makam_secimi || 'makam',
            sunulacakKurumAdi: data.sunulacak_kurum_adi || '',
            makamAdiCustom: data.makam_adi_custom || '',
            makamAdi: data.makam_adi || ''
          })
          await loadSettings()
          InstitutionalHeaderProvider.clearCache()
          documentPreloadService.invalidateCache()
          emitAppEvent('settings:changed')
          emitAppEvent('workspace:refreshed')
        }

        await fetchKurum(idToUpdate)
        return true
      } catch (err) {
        console.error('saveKurum Error:', err)
        throw err
      }
    },
    [activeKurumId, fetchKurum, loadSettings]
  )

  const switchActiveKurum = useCallback(
    async (id: number): Promise<boolean> => {
      try {
        const res = await getProcurementClient().getKurum(id)
        if (!res.success || !res.data || (res.data.id !== undefined && res.data.id !== id)) {
          throw new Error('Seçilen kurum profili bulunamadı.')
        }

        const targetKurum: KurumVerisi = res.data

        await window.electron.ipcRenderer.invoke('db:save-settings', {
          activeKurumId: String(id),
          institutionName: targetKurum.kurum_adi || '',
          detsisKodu: targetKurum.detsis_kodu || '',
          eButceKodu: targetKurum.ebutce_kodu || '',
          say2000iKodu: targetKurum.say2000i_kodu || '',
          limitType: targetKurum.limit_tipi || 'diger',
          finansmanKodu: targetKurum.finansman_kodu || '5',
          institutionType: targetKurum.kurum_tipi || '',
          subInstitutionType: targetKurum.alt_kurum_tipi || 'belediye',
          fonksiyonelKod: targetKurum.fonksiyonel_kod || '',
          muhasebeBirimKodu: targetKurum.muhasebe_birim_kodu || '',
          muhasebeBirimAdi: targetKurum.muhasebe_birim_adi || '',
          harcamaBirimKodu: targetKurum.harcama_birim_kodu || '',
          harcamaBirimAdi: targetKurum.harcama_birim_adi || '',
          institutionLogo: targetKurum.logo_kurum || '',
          logoLeft: targetKurum.logo_sol || '',
          logoRight: targetKurum.logo_sag || ''
        })

        setActiveKurumId(id)
        await loadSettings()
        await fetchKurum(id)
        return true
      } catch (err) {
        console.error('switchActiveKurum Error:', err)
        throw err
      }
    },
    [fetchKurum, loadSettings, setActiveKurumId]
  )

  const createKurumProfile = useCallback(
    async (data: Partial<KurumVerisi>, switchImmediately: boolean = true): Promise<number> => {
      try {
        const res = await getProcurementClient().createKurum(data)
        if (!res.success) {
          throw new Error(unwrapErrorMessage(res.error, 'Yeni kurum profili eklenemedi'))
        }

        const newId = Number(res.data.id)
        if (switchImmediately && newId) {
          await switchActiveKurum(newId)
        } else {
          await fetchKurum()
        }

        return newId
      } catch (err) {
        console.error('createKurumProfile Error:', err)
        throw err
      }
    },
    [fetchKurum, switchActiveKurum]
  )

  const deleteKurumProfile = useCallback(
    async (id: number): Promise<boolean> => {
      try {
        const res = await getProcurementClient().deleteKurum(id, activeKurumId)
        if (!res.success) {
          throw new Error(unwrapErrorMessage(res.error, 'Profil silinemedi.'))
        }

        await fetchKurum()
        return true
      } catch (err) {
        console.error('deleteKurumProfile Error:', err)
        throw err
      }
    },
    [activeKurumId, fetchKurum]
  )

  return {
    kurumData,
    allKurumlar,
    isLoadingKurum,
    fetchKurum,
    saveKurum,
    createKurumProfile,
    switchActiveKurum,
    deleteKurumProfile
  }
}
