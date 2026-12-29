import { NavigateFn } from '@tanstack/react-router'
import { HeaderMenu } from './header.types'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { getDogrudanTeminMenus, getFinanceMenus } from './headerNavDogrudanTemin'
import { getDevletIhale2886Menus } from './headerNavDevletIhale'
import { getIhaleMenus } from './headerNavIhale'
import { getSistemTanimlariMenu } from './headerNavSistemTanimlari'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { IS_DT_EDITION } from '../../../../../shared/edition'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

export interface HeaderNavigationOptions {
  navigate: NavigateFn
  procurementMode: 'dogrudan_temin' | 'ihale' | 'devlet_ihale_2886'
  activeDosyaId: number | null
  activeWorkspace?: 'procurement' | 'finance'
  handleSaveAndSync: () => Promise<void>
  handleCloseWorkspace: () => Promise<void>
  handleClose: () => void
  setShowAboutModal: (show: boolean) => void
}

export function getHeaderMenus(opts: HeaderNavigationOptions): HeaderMenu[] {
  const {
    navigate,
    procurementMode,
    activeDosyaId,
    handleSaveAndSync,
    handleCloseWorkspace,
    handleClose,
    setShowAboutModal
  } = opts

  return [
    {
      name: 'Dosya',
      items: [
        {
          label: 'Gösterge Paneli',
          onClick: (): Promise<void> => navigate({ to: APP_ROUTES.DASHBOARD })
        },
        {
          label: '📑 EBYS Resmî Yazı Şablonları',
          onClick: (): Promise<void> => navigate({ to: APP_ROUTES.EBYS })
        },
        {
          label: 'Yeni Doğrudan Temin Dosyası',
          onClick: (): Promise<void> => navigate({ to: APP_ROUTES.YENI_DOSYA })
        },
        {
          label: '📥 Harici Dosya Aktar & Eşle (JSON)',
          onClick: (): Promise<void> => navigate({ to: APP_ROUTES.HARICI_DOSYA_AKTAR })
        },
        {
          label: 'Çalışma Dosyası Detayları (.temin)',
          onClick: (): Promise<void> => navigate({ to: APP_ROUTES.DOSYA_DETAY })
        },
        { label: "💾 Değişiklikleri Kaydet & Drive'a Gönder (Ctrl+S)", onClick: handleSaveAndSync },
        {
          label: '💾 Farklı Kaydet (Yeni Format .temin)...',
          onClick: async (): Promise<void> => {
            try {
              const res = await window.electron?.ipcRenderer.invoke('workspace:save-as')
              if (res?.success && res.newFilePath) {
                await dialogs.alert({
                  message: `Çalışma dosyanız yeni konuma (.temin) başarıyla kaydedildi:\n\n${res.newFilePath}`,
                  variant: 'success'
                })
                window.location.reload()
              } else if (res?.error && res.error !== 'İşlem iptal edildi.') {
                await dialogs.alert({
                  message: `Farklı kaydetme başarısız!\nHata: ${res.error}`,
                  variant: 'danger'
                })
              }
            } catch (e) {
              console.error(e)
            }
          }
        },
        {
          label: 'Kullanıcı Profili',
          onClick: (): Promise<void> => navigate({ to: APP_ROUTES.PROFIL })
        },
        { divider: true },
        {
          label: 'Farklı Çalışma Dosyası Aç (*.temin)...',
          onClick: async (): Promise<void> => {
            try {
              const res = await window.electron?.ipcRenderer.invoke('dialog:showOpenDialog')
              if (!res?.canceled && res?.filePath) {
                const filePath = res.filePath as string
                const ext = (filePath.split('.').pop() || '').toLowerCase()
                if (ext !== 'temin') {
                  await dialogs.alert({
                    message:
                      'Yalnızca .temin uzantılı Temin 360 proje dosyaları desteklenmektedir.',
                    variant: 'warning'
                  })
                } else {
                  let result = await useWorkspaceStore.getState().openWorkspace(filePath, false)
                  if (result.requiresMigration) {
                    result = await useWorkspaceStore.getState().openWorkspace(filePath, true)
                  }
                  if (result.success) {
                    window.location.reload()
                  } else {
                    await dialogs.alert({
                      message: `Çalışma dosyası açılamadı!\nHata: ${result.error || 'Bilinmeyen hata'}`,
                      variant: 'danger'
                    })
                  }
                }
              }
            } catch (e) {
              console.error(e)
            }
          }
        },
        { label: 'Çalışma Dosyasını Kapat', onClick: handleCloseWorkspace },
        { divider: true },
        { label: 'Uygulamadan Çık (Alt+F4)', onClick: handleClose }
      ]
    },
    ...(opts.activeWorkspace === 'finance'
      ? getFinanceMenus(navigate)
      : procurementMode === 'dogrudan_temin' || IS_DT_EDITION
        ? getDogrudanTeminMenus(navigate, activeDosyaId)
        : procurementMode === 'devlet_ihale_2886'
          ? getDevletIhale2886Menus(navigate)
          : getIhaleMenus(navigate, activeDosyaId)),
    getSistemTanimlariMenu(navigate, procurementMode),
    getYonetimVeYardimMenu(navigate, setShowAboutModal)
  ]
}

function getYonetimVeYardimMenu(
  navigate: NavigateFn,
  setShowAboutModal: (show: boolean) => void
): HeaderMenu {
  return {
    name: 'Yönetim & Yardım',
    items: [
      {
        label: 'Genel Ayarlar',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.AYARLAR })
      },
      {
        label: 'Mevzuat ve Parametreler',
        onClick: (): Promise<void> =>
          navigate({
            to: APP_ROUTES.MEVZUAT,
            search: { tab: 'kutuphane' } as Record<string, string>
          })
      },
      {
        label: '📈 TÜİK Yİ-ÜFE Endeksleri & Değerleme',
        onClick: (): Promise<void> =>
          navigate({ to: APP_ROUTES.MEVZUAT, search: { tab: 'yi-ufe' } as Record<string, string> })
      },
      {
        label: 'Şablon Yönetimi (BETA)',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.SABLONLAR })
      },
      {
        label: '🎨 Form Builder v2 (Sürükle & Bırak)',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.FORM_BUILDER })
      },
      {
        label: 'Şablon & Kategori Yönetimi',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.DEGISKENLER })
      },
      {
        label: 'Şablon Listesi ve Süreçler',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.TASLAK_YONETIM })
      },
      {
        label: '📑 EBYS Resmî Yazı Şablonları',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.EBYS })
      },
      {
        label: 'Toplu İçe Aktarma',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.IMPORT })
      },
      { label: 'Raporlar', onClick: (): Promise<void> => navigate({ to: APP_ROUTES.RAPORLAR }) },
      {
        label: '🧮 İhale & Maliye Hesaplama Araçları',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.HESAPLAMA_ARACLARI })
      },
      { divider: true },
      { label: 'Arayüzü Yenile (Ctrl+R)', onClick: (): void => window.location.reload() },
      {
        label: 'Geliştirici Araçları (DevTools)',
        onClick: (): void => window.electron?.ipcRenderer.send('window-toggle-devtools')
      },
      {
        label: 'Test Verisi Tohumla (Dev Seed)',
        onClick: (): Promise<void> =>
          navigate({
            to: APP_ROUTES.AYARLAR,
            search: { tab: 'developer' } as Record<string, string>
          })
      },
      { divider: true },
      {
        label: 'Kullanım Kılavuzu & Yardım',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.YARDIM })
      },
      {
        label: 'Sürüm Notları (Changelog)',
        onClick: (): Promise<void> => navigate({ to: APP_ROUTES.CHANGELOG })
      },
      { label: 'Hakkında...', onClick: (): void => setShowAboutModal(true) }
    ]
  }
}
