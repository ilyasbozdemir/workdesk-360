import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  BkmybsTabKey,
  ButceTertip,
  EmanetTeminatKayit,
  KamuRole,
  KikKotaModel,
  MifKayit,
  SozlesmeTaahhutKayit,
  TkysZimmetKayit
} from './types'
import {
  INITIAL_BUTCE_TERTIPLERI,
  INITIAL_EMANET_LISTESI,
  INITIAL_KIK_KOTA,
  INITIAL_MIF_LISTESI,
  INITIAL_SOZLESME_LISTESI,
  INITIAL_TKYS_LISTESI
} from './maliYonetimMockData'
import {
  calculateKikKotaFromData,
  getCurrentKikMd22dLimit,
  loadRealBkmybsData
} from '@renderer/services/finance/maliYonetimDataService'
import { calculateKdvExclusiveInvoiceFinancials } from './utils/invoiceFinancials'
import { useTabStore } from '@renderer/store/tabStore'
import { useWorkspaceStore } from '@renderer/store/workspaceStore'

const VALID_TABS: BkmybsTabKey[] = [
  'butce',
  'limit',
  'mif',
  'tkys',
  'emanet',
  'sozlesme',
  'dosyalar',
  'mevzuat'
]

export interface UseBkmybsMaliYonetimResult {
  activeRole: KamuRole
  handleRoleChange: (role: KamuRole) => void
  activeTab: BkmybsTabKey
  handleTabChange: (tab: BkmybsTabKey) => void
  selectedYil: string
  handleYilChange: (yil: string) => void
  availableYears: string[]
  selectedDosyaId: number | null
  handleDosyaChange: (dosyaId: number | null) => void
  tertipler: ButceTertip[]
  kikKota: KikKotaModel
  mifListesi: MifKayit[]
  tkysListesi: TkysZimmetKayit[]
  emanetListesi: EmanetTeminatKayit[]
  sozlesmeListesi: SozlesmeTaahhutKayit[]
  dosyalar: any[]
  isAktarModalOpen: boolean
  setIsAktarModalOpen: (open: boolean) => void
  handleUpdateIdareTuru: (turu: 'buyuksehir' | 'diger') => void
  handleMifDurumGuncelle: (mifId: string, yeniDurum: MifKayit['durum']) => void
  handleYeniMifEklendi: (yeniMif: MifKayit) => void
  handleCreateMifFromDosya: (dosya: any) => void
  toplamKullanilabilirOdenek: number
  toplamBaslangicOdenegi: number
  bekleyenMifSayisi: number
  onayliMifSayisi: number
  bekleyenTifSayisi: number
  aktifTeminatToplami: number
  yururlukteSozlesmeBedeli: number
}

export function useBkmybsMaliYonetim(): UseBkmybsMaliYonetimResult {
  const router = useRouterState()
  const navigate = useNavigate()
  const { addTab } = useTabStore()

  // 1. ROL MODELİ (RBAC) STATE
  const [activeRole, setActiveRole] = useState<KamuRole>(() => {
    const saved = localStorage.getItem('bkmybs_active_role')
    return (saved as KamuRole) || 'mali_hizmetler'
  })

  const handleRoleChange = (role: KamuRole) => {
    setActiveRole(role)
    localStorage.setItem('bkmybs_active_role', role)
  }

  // 2. SEKMELER VE URL (?tab=...) SENKRONİZASYONU
  const searchStr =
    typeof router.location.search === 'string'
      ? router.location.search
      : typeof window !== 'undefined'
        ? window.location.search
        : ''
  const searchParams = new URLSearchParams(searchStr || '')
  const queryTab = searchParams.get('tab') as BkmybsTabKey | null
  const [activeTab, setActiveTab] = useState<BkmybsTabKey>(queryTab || 'butce')

  useEffect(() => {
    if (queryTab && VALID_TABS.includes(queryTab)) {
      setActiveTab(queryTab)
    }
  }, [queryTab])

  const handleTabChange = (tab: BkmybsTabKey) => {
    setActiveTab(tab)
    const newPath = `/bkmybs-mali-yonetim?tab=${tab}`
    addTab(newPath)
    navigate({ to: newPath })
  }

  // 2.1 BÜTÇE YILI & TEMİN DOSYASI SEÇİCİ STATE
  const queryYil = searchParams.get('yil')
  const [selectedYil, setSelectedYil] = useState<string>(queryYil || '2026')

  const queryDosyaId = searchParams.get('dosyaId')
  const workspaceDosyaId = useWorkspaceStore((state) => state.activeDosyaId)
  const [selectedDosyaId, setSelectedDosyaId] = useState<number | null>(() => {
    if (queryDosyaId) return Number(queryDosyaId)
    return workspaceDosyaId || null
  })

  useEffect(() => {
    if (workspaceDosyaId !== undefined) {
      setSelectedDosyaId(workspaceDosyaId)
    }
  }, [workspaceDosyaId])

  const handleDosyaChange = (dosyaId: number | null) => {
    setSelectedDosyaId(dosyaId)
    useWorkspaceStore.getState().setActiveDosyaId(dosyaId)
  }

  const handleYilChange = (yil: string) => {
    setSelectedYil(yil)
  }

  // 3. RAW MALİ VERİ MODELLERİ (Main IPC üzerinden yüklenir)
  const [rawTertipler, setRawTertipler] = useState<ButceTertip[]>(INITIAL_BUTCE_TERTIPLERI)
  const [rawKikKota, setRawKikKota] = useState<KikKotaModel>(INITIAL_KIK_KOTA)
  const [rawMifListesi, setRawMifListesi] = useState<MifKayit[]>(INITIAL_MIF_LISTESI)
  const [rawTkysListesi, setRawTkysListesi] = useState<TkysZimmetKayit[]>(INITIAL_TKYS_LISTESI)
  const [rawEmanetListesi, setRawEmanetListesi] = useState<EmanetTeminatKayit[]>(INITIAL_EMANET_LISTESI)
  const [rawSozlesmeListesi, setRawSozlesmeListesi] = useState<SozlesmeTaahhutKayit[]>(INITIAL_SOZLESME_LISTESI)
  const [dosyalar, setDosyalar] = useState<any[]>([])

  useEffect(() => {
    let isMounted = true
    const fetchData = async () => {
      try {
        const realData = await loadRealBkmybsData()
        if (isMounted) {
          if (realData) {
            setRawTertipler(realData.tertipler || [])
            setRawKikKota(realData.kikKota || INITIAL_KIK_KOTA)
            setRawMifListesi(realData.mifListesi || [])
            setRawTkysListesi(realData.tkysListesi || [])
            setRawEmanetListesi(realData.emanetListesi || [])
            setRawSozlesmeListesi(realData.sozlesmeListesi || [])
            setDosyalar(realData.dosyalar || [])
          } else {
            setRawTertipler([])
            setRawKikKota(INITIAL_KIK_KOTA)
            setRawMifListesi([])
            setRawTkysListesi([])
            setRawEmanetListesi([])
            setRawSozlesmeListesi([])
            setDosyalar([])
          }
        }
      } catch (err) {
        console.error('Mali veriler yüklenirken hata oluştu:', err)
      }
    }
    void fetchData()

    const handleRefresh = () => {
      void fetchData()
    }
    window.addEventListener('app:db-changed', handleRefresh)
    window.addEventListener('focus', handleRefresh)

    return () => {
      isMounted = false
      window.removeEventListener('app:db-changed', handleRefresh)
      window.removeEventListener('focus', handleRefresh)
    }
  }, [])

  // 3.1 DİNAMİK YIL LİSTESİ
  const availableYears = useMemo(() => {
    const yearsSet = new Set<string>(['2026', '2025', '2024'])
    dosyalar.forEach((d) => {
      const y = d.butce_yili || (d.tarih ? new Date(d.tarih).getFullYear() : null)
      if (y) yearsSet.add(String(y))
    })
    rawTertipler.forEach((t) => {
      if (t.yil) yearsSet.add(String(t.yil))
    })
    const sorted = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a))
    return [...sorted, 'ALL']
  }, [dosyalar, rawTertipler])

  // 3.2 FİLTRELENMİŞ TERTİPLER & DOSYALAR
  const tertipler = useMemo(() => {
    if (selectedYil === 'ALL') return rawTertipler
    const yNum = Number(selectedYil)
    const matched = rawTertipler.filter((t) => t.yil === yNum)
    return matched.length > 0 ? matched : rawTertipler
  }, [rawTertipler, selectedYil])

  const filteredDosyalar = useMemo(() => {
    if (selectedYil === 'ALL') return dosyalar
    const yNum = Number(selectedYil)
    return dosyalar.filter((d) => {
      const dYil = Number(d.butce_yili) || (d.tarih ? new Date(d.tarih).getFullYear() : 2026)
      return dYil === yNum
    })
  }, [dosyalar, selectedYil])

  // 3.3 RE'SEN YENİDEN HESAPLANAN 22/D KİK KOTASI
  const kikKota = useMemo(() => {
    return calculateKikKotaFromData(tertipler, filteredDosyalar, rawKikKota.idareTuru)
  }, [tertipler, filteredDosyalar, rawKikKota.idareTuru])

  // 3.4 FİLTRELENMİŞ MİF, TKYS, SÖZLEŞME VE EMANET LİSTELERİ
  const mifListesi = useMemo(() => {
    return rawMifListesi.filter((m) => {
      if (selectedDosyaId && m.dosyaId !== selectedDosyaId) return false
      if (selectedYil !== 'ALL') {
        const mYil = m.tarih
          ? new Date(m.tarih).getFullYear()
          : m.faturaTarihi
            ? new Date(m.faturaTarihi).getFullYear()
            : 2026
        if (mYil !== Number(selectedYil) && !m.mifNo.includes(selectedYil)) {
          return false
        }
      }
      return true
    })
  }, [rawMifListesi, selectedYil, selectedDosyaId])

  const tkysListesi = useMemo(() => {
    return rawTkysListesi.filter((t) => {
      if (selectedDosyaId) {
        if (t.dosyaId) {
          if (t.dosyaId !== selectedDosyaId) return false
        } else {
          const matchDosya = dosyalar.find((d) => d.id === selectedDosyaId)
          if (matchDosya && t.dosyaNo !== matchDosya.temin_no) return false
        }
      }
      if (selectedYil !== 'ALL') {
        const tYil = t.muayeneKabulTarihi ? new Date(t.muayeneKabulTarihi).getFullYear() : 2026
        if (tYil !== Number(selectedYil) && !t.tifNo.includes(selectedYil)) {
          return false
        }
      }
      return true
    })
  }, [rawTkysListesi, selectedYil, selectedDosyaId, dosyalar])

  const sozlesmeListesi = useMemo(() => {
    return rawSozlesmeListesi.filter((s) => {
      if (selectedDosyaId) {
        if (s.dosyaId) {
          if (s.dosyaId !== selectedDosyaId) return false
        } else {
          const matchDosya = dosyalar.find((d) => d.id === selectedDosyaId)
          if (matchDosya && s.dosyaNo !== matchDosya.temin_no) return false
        }
      }
      if (selectedYil !== 'ALL') {
        const sYil = s.sozlesmeTarihi ? new Date(s.sozlesmeTarihi).getFullYear() : 2026
        if (sYil !== Number(selectedYil) && !s.sozlesmeNo.includes(selectedYil)) return false
      }
      return true
    })
  }, [rawSozlesmeListesi, selectedYil, selectedDosyaId, dosyalar])

  const emanetListesi = useMemo(() => {
    return rawEmanetListesi.filter((e) => {
      if (selectedDosyaId) {
        if (e.dosyaId) {
          if (e.dosyaId !== selectedDosyaId) return false
        } else {
          const matchDosya = dosyalar.find((d) => d.id === selectedDosyaId)
          if (matchDosya && e.dosyaNo !== matchDosya.temin_no) return false
        }
      }
      if (selectedYil !== 'ALL') {
        const eYil = e.alinisTarihi ? new Date(e.alinisTarihi).getFullYear() : 2026
        if (eYil !== Number(selectedYil)) return false
      }
      return true
    })
  }, [rawEmanetListesi, selectedYil, selectedDosyaId, dosyalar])

  // 4. MODALLAR STATE
  const [isAktarModalOpen, setIsAktarModalOpen] = useState(false)

  const handleUpdateIdareTuru = (turu: 'buyuksehir' | 'diger') => {
    const newEsik = getCurrentKikMd22dLimit(turu)
    setRawKikKota((prev) => ({
      ...prev,
      idareTuru: turu,
      esikDeger: newEsik
    }))
  }

  const handleMifDurumGuncelle = (mifId: string, yeniDurum: MifKayit['durum']) => {
    setRawMifListesi((prev) =>
      prev.map((m) =>
        m.id === mifId
          ? {
              ...m,
              durum: yeniDurum,
              onaylayan:
                yeniDurum === 'onaylandi'
                  ? 'Sistem Yöneticisi (Harcama Yetkilisi)'
                  : m.onaylayan
            }
          : m
      )
    )
  }

  const handleYeniMifEklendi = (yeniMif: MifKayit) => {
    setRawMifListesi((prev) => [yeniMif, ...prev])
    handleTabChange('mif')
  }

  const handleCreateMifFromDosya = (dosya: any) => {
    const brut =
      Number(dosya.net_odenen) ||
      Number(dosya.yaklasik_maliyet) ||
      Number(dosya.snapshot_ym) ||
      0
    const kdvOrani = 20
    const fin = calculateKdvExclusiveInvoiceFinancials(brut, kdvOrani, 'Yok', false, true)
    const yeniMif: MifKayit = {
      id: `mif-dosya-${dosya.id}`,
      mifNo: `2026/MİF-${String(dosya.id).padStart(4, '0')}`,
      dosyaId: dosya.id,
      dosyaNo: dosya.temin_no || `DT-${dosya.id}`,
      alacakliUnvan: dosya.kazanan_firma || 'Yüklenici Firma',
      alacakliVkn: dosya.kazanan_vkn || '-',
      alacakliIban: 'TR00 0000 0000 0000 0000 0000 00',
      faturaNo: '',
      faturaTarihi: dosya.tarih || new Date().toISOString().split('T')[0],
      butceTertibi: `${dosya.kurumsal_kod || '46.06.01.05'} - ${dosya.fonksiyonel_kod || '01.3.1.00'} - ${dosya.ekonomik_kod || '03.2.1.01'}`,
      brutTutar: brut,
      kdvOrani,
      kdvTutari: fin.kdvTutari,
      kdvTevkifatOrani: 'Yok',
      kdvTevkifatTutari: 0,
      damgaVergisiOrani: 0.00948,
      damgaVergisiTutari: fin.damgaVergisi,
      kararPuluTutari: 0,
      digerKesintiler: 0,
      netOdenecekTutar: fin.netOdenecek,
      durum: 'taslak',
      hazirlayan: 'Sistem (Dosyadan Otomatik)',
      tarih: new Date().toISOString().split('T')[0],
      aciklama: `${dosya.konu || 'Doğrudan Temin'} dosyası üzerinden oluşturulan MİF / ÖEB kaydı.`
    }
    setRawMifListesi((prev) => [yeniMif, ...prev])
  }

  // Özet İstatistik Hesaplamaları
  const toplamKullanilabilirOdenek = tertipler.reduce((acc, t) => acc + t.kullanilabilirOdenek, 0)
  const toplamBaslangicOdenegi = tertipler.reduce((acc, t) => acc + t.baslangicOdenegi, 0)
  const bekleyenMifSayisi = mifListesi.filter((m) => m.durum !== 'onaylandi').length
  const onayliMifSayisi = mifListesi.filter((m) => m.durum === 'onaylandi').length
  const bekleyenTifSayisi = tkysListesi.filter((t) => t.durum === 'ambarda').length
  const aktifTeminatToplami = emanetListesi
    .filter((e) => e.iadeDurumu === 'emanette')
    .reduce((acc, e) => acc + e.tutar, 0)
  const yururlukteSozlesmeBedeli = sozlesmeListesi
    .filter((s) => s.durum === 'yururlukte')
    .reduce((acc, s) => acc + s.sozlesmeBedeli, 0)

  return {
    activeRole,
    handleRoleChange,
    activeTab,
    handleTabChange,
    selectedYil,
    handleYilChange,
    availableYears,
    selectedDosyaId,
    handleDosyaChange,
    tertipler,
    kikKota,
    mifListesi,
    tkysListesi,
    emanetListesi,
    sozlesmeListesi,
    dosyalar,
    isAktarModalOpen,
    setIsAktarModalOpen,
    handleUpdateIdareTuru,
    handleMifDurumGuncelle,
    handleYeniMifEklendi,
    handleCreateMifFromDosya,
    toplamKullanilabilirOdenek,
    toplamBaslangicOdenegi,
    bekleyenMifSayisi,
    onayliMifSayisi,
    bekleyenTifSayisi,
    aktifTeminatToplami,
    yururlukteSozlesmeBedeli
  }
}
