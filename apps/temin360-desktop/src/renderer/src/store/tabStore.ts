import { create } from 'zustand'
import { useSettingsStore } from './settingsStore'
import { APP_ROUTES } from '@renderer/constants/routeConstants'
import { STEP_LABELS } from '@renderer/constants/stepLabels'
import { overlayManager } from '../services/overlay/overlayManager'

export interface TabItem {
  path: string
  label: string
  history: string[]
  currentIndex: number
}

interface TabState {
  tabs: TabItem[]
  activeTabPath: string
  addTab: (path: string) => void
  closeTab: (path: string) => string | null // Returns the next path to navigate to, if any
  setActiveTab: (path: string) => void
  updateTabLabel: (path: string, label: string) => void
  clearTabs: () => void
  clearDosyaTabs: () => void
  reorderTabs: (fromPath: string, toPath: string, position?: 'before' | 'after') => void
  goBack: () => void
  goForward: () => void
}

export function normalizePath(rawPath: string): string {
  if (!rawPath) return '/'
  let p = rawPath
  if (p.includes('#')) {
    const parts = p.split('#')
    p = parts[1] || '/'
  }
  if (!p.startsWith('/')) p = '/' + p
  return p
}

export function getTabLabel(fullPath: string): string {
  const path = normalizePath(fullPath).split('?')[0]
  if (path === APP_ROUTES.YENI_DOSYA || path === APP_ROUTES.DOSYA_MANAGE) {
    const query = fullPath.split('?')[1] || ''
    const hasId = new URLSearchParams(query).has('id')
    return hasId ? 'DT Dosyasını Düzenle' : 'Yeni DT Dosyası Ekle'
  }
  if (path === APP_ROUTES.DOSYA_SIHIRBAZ) return 'Yeni Dosya Oluştur'
  if (path.startsWith(APP_ROUTES.DOSYALAR)) return 'Doğrudan Temin'
  if (path.startsWith(APP_ROUTES.BELGELERIM)) return 'Belgelerim & Şablonlar'
  if (path.startsWith(APP_ROUTES.PROJELER)) return 'Proje Yönetimi'
  if (path.startsWith(APP_ROUTES.FIRMALAR)) {
    const query = fullPath.split('?')[1] || ''
    const sp = new URLSearchParams(query)
    const firmaId = sp.get('firmaId')
    const firmaAdi = sp.get('firmaAdi')?.trim()
    if (firmaAdi) return firmaAdi
    if (firmaId) return `Firma #${firmaId}`
    return 'Kayıtlı Firmalar'
  }
  if (path.startsWith(APP_ROUTES.DENETIM_MASASI)) return 'Denetim Masası'
  if (path.startsWith(APP_ROUTES.DOSYA_KAPATMA_MERKEZI)) return 'Dosya Kapatma & EKAP'
  if (path.startsWith(APP_ROUTES.PERSONEL)) return 'Personel Yönetimi'
  if (path.startsWith(APP_ROUTES.MEVZUAT)) {
    const query = fullPath.split('?')[1] || ''
    const p = new URLSearchParams(query)
    const tab = p.get('tab')
    if (tab === 'limitler') return 'KİK 22/d Limitleri'
    if (tab === 'oranlar') return 'Vergi & Kesinti Oranları'
    if (tab === 'fiyatfarki') return 'Fiyat Farkı Katsayıları'
    if (tab === 'yi-ufe') return 'TÜİK Yİ-ÜFE Endeksleri'
    if (tab === 'mali') return 'Kurumsal Mali Kodlar'
    if (tab === 'butcekodlari') return 'ABS Bütçe Kodları'
    if (tab === 'bentler') return 'Madde 22 Bentleri'
    if (tab === 'asamalar') return 'İşlem Aşamaları'
    if (tab === 'kutuphane') return 'Mevzuat Kütüphanesi'
    return 'Mevzuat & Sistem Parametreleri'
  }
  if (path.startsWith(APP_ROUTES.AYARLAR)) return 'Ayarlar'
  if (path.startsWith(APP_ROUTES.BIRIMLER)) return 'Birim Yönetimi'
  if (path.startsWith(APP_ROUTES.AMBAR)) return 'Ambar Tanımları'
  if (path.startsWith(APP_ROUTES.YENI_MALZEME)) {
    const query = fullPath.split('?')[1] || ''
    const searchParams = new URLSearchParams(query)
    const hasId = searchParams.has('id')
    const typeParam = searchParams.get('tip') || searchParams.get('tur')
    if (hasId) {
      return typeParam ? `Kalem Düzenle (${typeParam})` : 'Kalem Düzenle (Mal/Hizmet/Yapım)'
    }
    return 'Yeni Kalem Tanımla (Mal/Hizmet/Yapım)'
  }
  if (path.startsWith(APP_ROUTES.MALZEMELER)) return 'Mal, Hizmet & Yapım Kataloğu'
  if (path.startsWith(APP_ROUTES.KURUM)) {
    const query = fullPath.split('?')[1] || ''
    const searchParams = new URLSearchParams(query)
    const tab = searchParams.get('tab')
    if (tab === 'mali') return 'Mali ve Bütçe Kodları'
    if (tab === 'iletisim') return 'İletişim & Konum'
    if (tab === 'logolar') return 'Kurum Logoları'
    return 'İdari Bilgiler'
  }
  if (path.startsWith(APP_ROUTES.OLCU_BIRIMLERI)) return 'Ölçü Birimleri'
  if (path.startsWith(APP_ROUTES.PROFIL)) return 'Kullanıcı Profili'
  if (path.startsWith(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)) return STEP_LABELS.STEP_1_NUMBERED
  if (path.startsWith(APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI)) return STEP_LABELS.STEP_2_NUMBERED
  if (path.startsWith(APP_ROUTES.SIPARIS_VE_SOZLESME)) return STEP_LABELS.STEP_3_NUMBERED
  if (path.startsWith(APP_ROUTES.KABUL_VE_ODEME)) return STEP_LABELS.STEP_4_NUMBERED
  if (path.startsWith(APP_ROUTES.KLASOR_VE_KAPAKLAR)) return '5. Klasör & Kapaklar'
  if (path.startsWith('/dosya/malzemeler/liste')) return STEP_LABELS.STEP_1
  if (path.startsWith('/dosya/malzemeler/son-alim')) return 'Son Alım Fiyat Cetveli'
  if (path.startsWith('/dosya/luzum/talep-formu')) return 'İhtiyaç Talep Formu'
  if (path.startsWith('/dosya/luzum/belge')) return 'Lüzum Müzekkeresi'
  if (path.startsWith('/dosya/luzum/onay-eki')) return 'Onay Eki'
  if (path.startsWith('/dosya/onay/butce-sorgu')) return 'Bütçe Sorgusu'
  if (path.startsWith('/dosya/komisyon/fiyat-arastirma')) return 'Fiyat Araştırma Komisyonu'
  if (path.startsWith('/dosya/komisyon/fiyat-muayene')) return 'Fiyat Araştırma & Muayene'
  if (path.startsWith('/dosya/firmalar-maliyet/tutanak')) return 'Piyasa Araştırma Tutanağı'
  if (path.startsWith('/dosya/komisyon/onay-eki')) return 'Komisyon Atama Onay Eki'
  if (path.startsWith('/dosya/onay/dt-onay')) return 'Doğrudan Temin Onay Belgesi'
  if (path.startsWith('/dosya/onay/ihale-onay')) return 'İhale Onay Belgesi'
  if (path.startsWith('/dosya/komisyon/muayene-kabul')) return 'Muayene Kabul ve Tespit'
  if (path.startsWith('/dosya/luzum/teslim-tesellum')) return 'Teslim Tesellüm'
  if (path.startsWith('/dosya/harcama/talimat')) return 'Harcama Talimatı'
  if (path.startsWith('/dosya/harcama/pusula')) return 'Harcama Pusulası'
  if (path.startsWith(APP_ROUTES.DOSYA_CIKTI_MERKEZI)) return 'Çıktı & Üretim Merkezi'
  if (path.startsWith(APP_ROUTES.DOSYA_VERITABANI)) return 'Dosya Veritabanı Gezgini'
  if (path.startsWith(APP_ROUTES.FATURA_VE_IRSALIYE)) return 'Fatura & İrsaliye'
  if (path.startsWith(APP_ROUTES.IMZALI_BELGELER)) return 'İmzalı Belgeler'
  if (path.startsWith(APP_ROUTES.HAKEDIS)) return 'Hakediş & Süreç Yönetimi'
  if (path.startsWith(APP_ROUTES.TAKVIM)) return 'Doğrudan Temin Takvimi'
  if (path.startsWith(APP_ROUTES.BILDIRIMLER)) {
    const query = fullPath.split('?')[1] || ''
    const tab = new URLSearchParams(query).get('tab')
    if (tab === 'closed') return 'Bildirimler — Kapattıklarım'
    if (tab === 'ekap') return 'Bildirimler — EKAP / DTN'
    if (tab === 'calendar') return 'Bildirimler — Takvim'
    return 'Bildirim Merkezi'
  }
  if (path.startsWith(APP_ROUTES.NOTLAR)) return 'Notlar & Yapılacaklar (To-Do)'
  if (path.startsWith(APP_ROUTES.HARCAMA_MERKEZI)) return 'Harcama Merkezi & İhale'
  if (path.startsWith(APP_ROUTES.DOSYA_KUNYE)) return 'Dosya Detayı'
  if (path.startsWith(APP_ROUTES.DOSYA_EVRAK_AKISI)) return '📂 Evrak Akışı & İnceleme'
  if (path.startsWith(APP_ROUTES.DOSYA_BELGE_YONETIMI)) return 'Dosya & Evrak Hazırlama'
  if (path.startsWith(APP_ROUTES.DOSYA_SUREC_HARITASI)) return 'Dosya & Evrak Hazırlama'
  if (path.startsWith(APP_ROUTES.BELGE_ONIZLEME)) {
    const query = fullPath.split('?')[1] || ''
    const sp = new URLSearchParams(query)
    const title = sp.get('title')
    const doc = sp.get('doc')
    if (title) return `📄 ${decodeURIComponent(title)}`
    if (doc) return `📄 ${decodeURIComponent(doc)}`
    return '📄 Belge Önizleme'
  }
  if (path.startsWith(APP_ROUTES.BKMYBS_MALI_YONETIM)) {
    const query = fullPath.split('?')[1] || ''
    const params = new URLSearchParams(query)
    const tab = params.get('tab')
    if (tab === 'butce') return 'BKMYBS — Analitik Bütçe & Ödenek'
    if (tab === 'limit') return 'BKMYBS — 22/d Limit & %10 Kota'
    if (tab === 'mif') return 'BKMYBS — MİF & Ödeme Emri (ÖEB)'
    if (tab === 'tkys') return 'BKMYBS — TKYS Taşınır & Zimmet'
    if (tab === 'emanet') return 'BKMYBS — Emanet & Teminatlar'
    if (tab === 'sozlesme') return 'BKMYBS — Harcama Sözleşmeleri'
    if (tab === 'dosyalar') return 'BKMYBS — Dosyalar & Faturaları'
    if (tab === 'mevzuat') return 'BKMYBS — Mevzuat & Parametreler'
    return 'BKMYBS & Mali Yönetim (Beta)'
  }
  if (path.startsWith('/dosya/detay-klasik') || path.startsWith(APP_ROUTES.TAKIP) || path.startsWith('/dosya/takip')) {
    return 'Dosya Takip'
  }
  if (
    path === '/dosya' ||
    path.startsWith(APP_ROUTES.DOSYA_DETAY) ||
    path.startsWith('/dosya/detay') ||
    /^\/dosya\/\d+(\/|$)/.test(path)
  ) {
    return 'Dosya Detayları'
  }
  if (path.startsWith(APP_ROUTES.RAPORLAR)) return 'Raporlar'
  if (path.startsWith(APP_ROUTES.TEMA)) return 'Tema Ayarları'
  if (path.startsWith(APP_ROUTES.TASINIR_KOD)) return 'Taşınır Kodları'
  if (path.startsWith(APP_ROUTES.OKAS_KOD)) return 'OKAS Kodları'
  if (path.startsWith(APP_ROUTES.YENI_POZ)) return 'Birim Fiyat Pozu Tanımla / Düzenle'
  if (path.startsWith(APP_ROUTES.TOPLU_POZ_EKLE)) return 'Toplu Poz Ekle & GitHub Eşitle'
  if (path.startsWith(APP_ROUTES.POZ_DETAY)) return 'Poz Detayı & Birim Fiyatları'
  if (path.startsWith(APP_ROUTES.POZLAR)) return 'Birim Fiyat Pozları'
  if (path.startsWith(APP_ROUTES.SABLONLAR)) return 'Şablon Yönetimi'
  if (path.startsWith(APP_ROUTES.DEGISKENLER)) return 'Şablon Değişkenleri'
  if (path.startsWith(APP_ROUTES.KOMISYON_DETAY)) return 'Komisyon Detayı'
  if (path.startsWith(APP_ROUTES.KOMISYONLAR)) return 'Komisyon Yönetimi'
  if (path.startsWith(APP_ROUTES.KOMISYON_GOREVLERI)) return 'Görev Tanımları'
  if (path.startsWith(APP_ROUTES.TASLAK_YONETIM)) return 'Süreç Taslakları'
  if (path.startsWith(APP_ROUTES.CHANGELOG)) return 'Sürüm Notları'
  if (path.startsWith(APP_ROUTES.YARDIM)) return 'Yardım & Kılavuzlar'
  if (path.startsWith(APP_ROUTES.IMPORT)) return 'Toplu Veri İçe Aktarma'
  if (path.startsWith(APP_ROUTES.HIZLI_DOSYA_EKLE)) return 'Hızlı Dosya Ekle'
  if (path.startsWith(APP_ROUTES.HARICI_DOSYA_AKTAR)) return 'Harici Dosya Entegrasyonu'
  if (path.startsWith(APP_ROUTES.CIKTI_MERKEZI_DASHBOARD)) return 'Çıktı & Üretim Merkezi'
  if (path.startsWith(APP_ROUTES.EBYS)) return 'EBYS & Resmî Yazışma'
  if (path.startsWith(APP_ROUTES.MODUL_MAGAZASI)) return 'Modül Mağazası'
  if (path.startsWith(APP_ROUTES.FORM_BUILDER)) return 'Dinamik Form Üretici'
  if (path.startsWith(APP_ROUTES.PIYASA_FIYAT_ARASTIRMALARI_MASASI)) return 'Piyasa Fiyat Masası'
  if (path.startsWith(APP_ROUTES.SUREC_STUDYOSU)) return 'Doğrudan Temin Süreç Stüdyosu'
  if (path.startsWith(APP_ROUTES.IHTIYAC_RAPORLARI)) {
    const query = fullPath.split('?')[1] || ''
    const sp = new URLSearchParams(query)
    const action = sp.get('action')
    const no = sp.get('no')
    const dosyaId = sp.get('dosyaId')
    if (action === 'yeni') return 'Yeni İhtiyaç Raporu'
    if (action === 'duzenle') return no ? `Düzenle: ${no}` : 'İhtiyaç Raporu Düzenle'
    if (action === 'detay') return no ? `Rapor: ${no}` : 'İhtiyaç Raporu Detayı'
    if (dosyaId) return `İhtiyaç Raporları (Dosya #${dosyaId})`
    return 'İhtiyaç Raporları'
  }
  if (path.startsWith(APP_ROUTES.ROTA_YONETIMI)) return 'Belge Rota & Onay Akışı'
  if (path.startsWith(APP_ROUTES.KURULUM_SIHIRBAZI)) return 'İlk Kurulum & Yapılandırma Sihirbazı'
  if (path.startsWith(APP_ROUTES.ISLAK_IMZA)) return 'Islak İmzalı Belge Yönetimi'
  if (path.startsWith(APP_ROUTES.DEVLET_IHALE_2886)) return '2886 Satış & Kiralama Masası'
  if (path.startsWith(APP_ROUTES.HESAPLAMA_ARACLARI)) return 'Hesaplama Araçları'
  if (path.startsWith(APP_ROUTES.BUTCE_KOD)) return 'Bütçe Kodları'
  if (path.startsWith(APP_ROUTES.TEST_EKRANLARI)) return 'Test Ekranları & Laboratuvar'
  if (path.startsWith(APP_ROUTES.PLAYGROUND)) return 'Şablon Deneme Alanı (Playground)'
  if (path.startsWith(APP_ROUTES.ASISTAN)) return 'TEMİN Asistan'
  return 'Yeni Sekme'
}

export const useTabStore = create<TabState>((set, get) => ({
  tabs: [
    {
      path: APP_ROUTES.DASHBOARD,
      label: 'Gösterge Paneli',
      history: [APP_ROUTES.DASHBOARD],
      currentIndex: 0
    }
  ],
  activeTabPath: APP_ROUTES.DASHBOARD,

  addTab: (rawPath) => {
    const path = normalizePath(rawPath)
    if (!path || path.startsWith('/launcher') || path.startsWith('/lockscreen')) return

    const { tabs } = get()

    // Check if the new path belongs to the Kurum family
    const cleanPath = path.split('?')[0]
    // Hesaplama Araçları / Araçlar rotaları üst sekme çubuğuna eklenmez
    if (
      cleanPath.startsWith(APP_ROUTES.HESAPLAMA_ARACLARI) ||
      cleanPath === '/araclar' ||
      cleanPath.startsWith('/araclar/')
    ) {
      return
    }
    const isKurumFamily = [
      APP_ROUTES.BIRIMLER,
      APP_ROUTES.PERSONEL,
      APP_ROUTES.KOMISYONLAR,
      APP_ROUTES.KOMISYON_GOREVLERI,
      APP_ROUTES.KURUM
    ].includes(cleanPath as any)

    if (isKurumFamily) {
      // Find if there is already a tab in the Kurum family
      const existingKurumIndex = tabs.findIndex((t) => {
        const tClean = t.path.split('?')[0]
        return [
          APP_ROUTES.BIRIMLER,
          APP_ROUTES.PERSONEL,
          APP_ROUTES.KOMISYONLAR,
          APP_ROUTES.KOMISYON_GOREVLERI,
          APP_ROUTES.KURUM
        ].includes(tClean as any)
      })

      if (existingKurumIndex > -1) {
        // Aynı path'e zaten aktifse sadece activeTabPath güncelle
        if (tabs[existingKurumIndex].path === path) {
          if (get().activeTabPath !== path) {
            set({ activeTabPath: path })
          }
          return
        }
        // If it exists, push to history
        const updatedTabs = [...tabs]
        const tab = updatedTabs[existingKurumIndex]
        const label = getTabLabel(path)

        const newHistory = tab.history.slice(0, tab.currentIndex + 1)
        newHistory.push(path)

        updatedTabs[existingKurumIndex] = {
          ...tab,
          path,
          label,
          history: newHistory,
          currentIndex: newHistory.length - 1
        }
        set({ tabs: updatedTabs, activeTabPath: path })
        return
      }
    }

    const { unifiedStepperMode } = useSettingsStore.getState()
    const isDosyaAsamasiPath = [
      APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
      APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
      APP_ROUTES.SIPARIS_VE_SOZLESME,
      APP_ROUTES.KABUL_VE_ODEME,
      APP_ROUTES.KLASOR_VE_KAPAKLAR
    ].some((p) => cleanPath.startsWith(p))

    if (unifiedStepperMode && isDosyaAsamasiPath) {
      const existingDosyaIndex = tabs.findIndex((t) => {
        const tClean = t.path.split('?')[0]
        return [
          APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
          APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
          APP_ROUTES.SIPARIS_VE_SOZLESME,
          APP_ROUTES.KABUL_VE_ODEME,
          APP_ROUTES.KLASOR_VE_KAPAKLAR
        ].some((p) => tClean.startsWith(p))
      })

      if (existingDosyaIndex > -1) {
        // Aynı path'e zaten aktifse sadece activeTabPath güncelle
        if (tabs[existingDosyaIndex].path === path) {
          if (get().activeTabPath !== path) {
            set({ activeTabPath: path })
          }
          return
        }
        const updatedTabs = [...tabs]
        const tab = updatedTabs[existingDosyaIndex]
        const label = getTabLabel(path)

        const newHistory = tab.history.slice(0, tab.currentIndex + 1)
        newHistory.push(path)

        updatedTabs[existingDosyaIndex] = {
          ...tab,
          path,
          label,
          history: newHistory,
          currentIndex: newHistory.length - 1
        }
        set({ tabs: updatedTabs, activeTabPath: path })
        return
      }
    }

    // Dosya Takip & Detay sekmeleri tekil sekmede birleştirilir (aynı ekran için "Yeni Sekme" / mükerrer sekme açılmaz)
    const isDosyaDetayFamily = (p: string): boolean => {
      const c = p.split('?')[0]
      return (
        c === '/dosya' ||
        c.startsWith(APP_ROUTES.TAKIP) ||
        c.startsWith(APP_ROUTES.DOSYA_DETAY) ||
        c.startsWith(APP_ROUTES.DOSYA_KUNYE) ||
        c.startsWith('/dosya/detay') ||
        c.startsWith('/dosya/takip') ||
        /^\/dosya\/\d+(\/|$)/.test(c)
      )
    }

    if (isDosyaDetayFamily(cleanPath)) {
      const existingDetayIndex = tabs.findIndex((t) => isDosyaDetayFamily(t.path))
      if (existingDetayIndex > -1) {
        const firstTab = tabs[existingDetayIndex]
        const updatedTabs = tabs.filter(
          (t, idx) => idx === existingDetayIndex || !isDosyaDetayFamily(t.path)
        )
        const newHistory = firstTab.history.slice(0, firstTab.currentIndex + 1)
        if (firstTab.path !== path) {
          newHistory.push(path)
        }
        const targetIdx = updatedTabs.findIndex((t) => isDosyaDetayFamily(t.path))
        if (targetIdx > -1) {
          updatedTabs[targetIdx] = {
            ...firstTab,
            path,
            label: getTabLabel(path),
            history: newHistory,
            currentIndex: newHistory.length - 1
          }
        }
        set({ tabs: updatedTabs, activeTabPath: path })
        return
      }
    }

    // Belge Önizleme sekmeleri tekil sekmede birleştirilir (iç sekme sistemi kullanıldığı için üst barda mükerrer sekme açılmaz)
    const isBelgeOnizleme = cleanPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)
    if (isBelgeOnizleme) {
      const existingDocIndex = tabs.findIndex((t) =>
        t.path.split('?')[0].startsWith(APP_ROUTES.BELGE_ONIZLEME)
      )
      if (existingDocIndex > -1) {
        // Varsa tüm mükerrer BELGE_ONIZLEME sekmelerini temizleyip tek sekmeyi koru
        const firstBelgeTab = tabs[existingDocIndex]
        const updatedTabs = tabs.filter(
          (t, idx) =>
            idx === existingDocIndex || !t.path.split('?')[0].startsWith(APP_ROUTES.BELGE_ONIZLEME)
        )
        const label = getTabLabel(path)
        const newHistory = firstBelgeTab.history.slice(0, firstBelgeTab.currentIndex + 1)
        if (firstBelgeTab.path !== path) {
          newHistory.push(path)
        }
        const updatedDocIndex = updatedTabs.findIndex((t) =>
          t.path.split('?')[0].startsWith(APP_ROUTES.BELGE_ONIZLEME)
        )
        if (updatedDocIndex > -1) {
          updatedTabs[updatedDocIndex] = {
            ...firstBelgeTab,
            path,
            label: label !== '📄 Belge Önizleme' ? label : firstBelgeTab.label || label,
            history: newHistory,
            currentIndex: newHistory.length - 1
          }
        }
        set({ tabs: updatedTabs, activeTabPath: path })
        return
      }
    }

    const exists = tabs.some((t) => t.path === path)

    if (!exists) {
      const label = getTabLabel(path)
      // Savunma: duplicate path olmamasını garantile (key çakışması engeli)
      const uniqueTabs = tabs.filter((t) => t.path !== path)
      const newTabs = [...uniqueTabs, { path, label, history: [path], currentIndex: 0 }]
      set({ tabs: newTabs, activeTabPath: path })
    } else {
      // It exists with the same path, just switch to it if not already active.
      if (get().activeTabPath !== path) {
        set({ activeTabPath: path })
      }
    }
  },

  closeTab: (path) => {
    if (path === APP_ROUTES.DASHBOARD) return null

    overlayManager.closeOverlaysForTab(path)

    const { tabs, activeTabPath } = get()
    const newTabs = tabs.filter((t) => t.path !== path)

    let nextPath: string | null = null

    if (activeTabPath === path) {
      if (newTabs.length > 0) {
        const index = tabs.findIndex((t) => t.path === path)
        const nextIndex = Math.max(0, index - 1)
        nextPath = newTabs[nextIndex].path
      } else {
        nextPath = APP_ROUTES.DASHBOARD
        newTabs.push({
          path: APP_ROUTES.DASHBOARD,
          label: 'Gösterge Paneli',
          history: [APP_ROUTES.DASHBOARD],
          currentIndex: 0
        })
      }
    }

    set({ tabs: newTabs, activeTabPath: nextPath || activeTabPath })
    return nextPath
  },

  setActiveTab: (path) => {
    const { tabs } = get()
    // Mükerrer BELGE_ONIZLEME sekmeleri varsa tek sekmeye indir
    const belgeTabs = tabs.filter((t) => t.path.split('?')[0].startsWith(APP_ROUTES.BELGE_ONIZLEME))
    if (belgeTabs.length > 1) {
      const activeOrFirst = belgeTabs.find((t) => t.path === path) || belgeTabs[0]
      const cleanedTabs = tabs.filter(
        (t) =>
          !t.path.split('?')[0].startsWith(APP_ROUTES.BELGE_ONIZLEME) ||
          t.path === activeOrFirst.path
      )
      set({ tabs: cleanedTabs, activeTabPath: path })
      return
    }
    set({ activeTabPath: path })
  },

  updateTabLabel: (path, label) => {
    set((state) => {
      const target = state.tabs.find((t) => t.path === path)
      if (!target || target.label === label) return state
      return {
        tabs: state.tabs.map((t) => (t.path === path ? { ...t, label } : t))
      }
    })
  },

  clearTabs: () => {
    overlayManager.cleanRogueLocks()
    set({
      tabs: [
        {
          path: APP_ROUTES.DASHBOARD,
          label: 'Gösterge Paneli',
          history: [APP_ROUTES.DASHBOARD],
          currentIndex: 0
        }
      ],
      activeTabPath: APP_ROUTES.DASHBOARD
    })
  },

  clearDosyaTabs: () => {
    const { tabs, activeTabPath } = get()
    const newTabs = tabs.filter(
      (t) => !t.path.startsWith(`${APP_ROUTES.DOSYA_DETAY}/`) && t.path !== APP_ROUTES.DOSYA_DETAY
    )
    if (newTabs.length === 0) {
      newTabs.push({
        path: APP_ROUTES.DASHBOARD,
        label: 'Gösterge Paneli',
        history: [APP_ROUTES.DASHBOARD],
        currentIndex: 0
      })
    }
    const isActiveTabCleared = !newTabs.some((t) => t.path === activeTabPath)
    set({
      tabs: newTabs,
      activeTabPath: isActiveTabCleared ? newTabs[0].path : activeTabPath
    })
  },

  reorderTabs: (fromPath, toPath, position = 'before') => {
    if (!fromPath || !toPath || fromPath === toPath) return
    if (fromPath === APP_ROUTES.DASHBOARD) return

    const { tabs } = get()
    const fromIndex = tabs.findIndex((t) => t.path === fromPath)
    const toIndex = tabs.findIndex((t) => t.path === toPath)
    if (fromIndex === -1 || toIndex === -1) return

    const nextTabs = [...tabs]
    const [moved] = nextTabs.splice(fromIndex, 1)

    const targetIndexAfterRemoval = nextTabs.findIndex((t) => t.path === toPath)
    if (targetIndexAfterRemoval === -1) return

    let insertIndex = position === 'after' ? targetIndexAfterRemoval + 1 : targetIndexAfterRemoval
    // Keep Dashboard pinned at index 0 if present
    const dashboardIndex = nextTabs.findIndex((t) => t.path === APP_ROUTES.DASHBOARD)
    if (dashboardIndex === 0 && insertIndex === 0) {
      insertIndex = 1
    }

    nextTabs.splice(insertIndex, 0, moved)
    set({ tabs: nextTabs })
  },

  goBack: () => {
    const state = get()
    const activeIndex = state.tabs.findIndex((t) => t.path === state.activeTabPath)
    if (activeIndex === -1) return

    const tab = state.tabs[activeIndex]
    if (tab.currentIndex > 0) {
      const prevIndex = tab.currentIndex - 1
      const prevPath = tab.history[prevIndex]

      const updatedTabs = [...state.tabs]
      updatedTabs[activeIndex] = {
        ...tab,
        path: prevPath,
        label: getTabLabel(prevPath),
        currentIndex: prevIndex
      }
      set({ tabs: updatedTabs, activeTabPath: prevPath })
    }
  },

  goForward: () => {
    const state = get()
    const activeIndex = state.tabs.findIndex((t) => t.path === state.activeTabPath)
    if (activeIndex === -1) return

    const tab = state.tabs[activeIndex]
    if (tab.currentIndex < tab.history.length - 1) {
      const nextIndex = tab.currentIndex + 1
      const nextPath = tab.history[nextIndex]

      const updatedTabs = [...state.tabs]
      updatedTabs[activeIndex] = {
        ...tab,
        path: nextPath,
        label: getTabLabel(nextPath),
        currentIndex: nextIndex
      }
      set({ tabs: updatedTabs, activeTabPath: nextPath })
    }
  }
}))
