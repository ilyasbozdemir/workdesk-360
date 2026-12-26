import React, { useEffect, useState } from 'react'
import { Building2, ExternalLink, Info, Truck, Receipt, Unlink } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { APP_ROUTES } from '@renderer/constants/routeConstants'
import { useWorkspaceContextStore } from '@renderer/store/workspaceContextStore'
import { useTabStore } from '@renderer/store/tabStore'
import { Modal } from '../../../../../../components/ui/Modal'
import { Button } from '../../../../../../components/ui/Button'
import { Input } from '../../../../../../components/ui/Input'
import { KabulTutanakItem, MalKalemiItem } from './types'
import { KabulTutanakKalemlerTable } from './tutanaklar/KabulTutanakKalemlerTable'
import { computeKabulTutanakOzet } from './tutanaklar/kabulTutanakHesaplama'
import { formatCurrency, formatDate } from '@renderer/utils/formatters'
import { FaturaNoBuilder, persistFirmaFaturaSerisi } from '@renderer/components/fatura/FaturaNoBuilder'
import { parseFaturaNoParts } from '../../../../../../../../shared/utils/faturaHesaplama'

interface KabulTutanakModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (tutanak: KabulTutanakItem) => void
  initialTutanak?: KabulTutanakItem | null
  existingTutanaklar?: KabulTutanakItem[]
  firmaId?: number | null
  existingFaturalar?: Array<{
    id?: string | number
    faturaNo?: string
    faturaTarihi?: string
    firmaTutar?: number
    durum?: string
  }>
  defaultFaturaNo?: string
  defaultFaturaTarihi?: string
  defaultTeslimYeri?: string
  defaultTeslimAlan?: string
  defaultTutar?: number | null
  alimTuru?: string
  dosyaKdvDahil?: boolean
  dosyaKalemler?: Array<{
    sira_no?: number
    malzeme_adi?: string
    ozelligi?: string
    birimi?: string
    miktar?: number
    birim_fiyat?: number
  }>
}

interface AmbarOption {
  id: number
  ambar_adi: string
  tasinir_kodu?: string | null
}

const DEFAULT_TESLİM_ALANLAR = [
  'Muayene ve Kabul Komisyonu Heyeti',
  'Ambar Memuru / Taşınır Kayıt Yetkilisi',
  'Taşınır Kontrol Yetkilisi',
  'Bölüm / Birim Sorumlusu'
]

export function KabulTutanakModal({
  isOpen,
  onClose,
  onSave,
  initialTutanak,
  existingTutanaklar = [],
  firmaId = null,
  existingFaturalar = [],
  defaultFaturaNo = '',
  defaultFaturaTarihi = '',
  defaultTeslimYeri = '',
  defaultTeslimAlan = '',
  defaultTutar = null,
  dosyaKalemler = [],
  alimTuru = '',
  dosyaKdvDahil = false
}: KabulTutanakModalProps): React.JSX.Element {
  const [tutanakNo, setTutanakNo] = useState('')
  const [tutanakNoError, setTutanakNoError] = useState<string | null>(null)
  const [tutanakTarihi, setTutanakTarihi] = useState('')
  const [faturaNo, setFaturaNo] = useState('')
  const [faturaTarihi, setFaturaTarihi] = useState('')
  const [irsaliyeNo, setIrsaliyeNo] = useState('')
  const [irsaliyeTarihi, setIrsaliyeTarihi] = useState('')
  const [irsaliyeDuzenlendiMi, setIrsaliyeDuzenlendiMi] = useState(true)
  const [teslimYeri, setTeslimYeri] = useState('')
  const [ambarId, setAmbarId] = useState<number | undefined>(undefined)
  const [ambarList, setAmbarList] = useState<AmbarOption[]>([])
  const [isCustomTeslimYeri, setIsCustomTeslimYeri] = useState(false)
  const [teslimAlan, setTeslimAlan] = useState('')
  const [durum, setDurum] = useState<'kabul' | 'kismi' | 'sartli' | 'red'>('kabul')
  const [tutar, setTutar] = useState('')
  const [isTutarFocused, setIsTutarFocused] = useState(false)
  const [tutarInputText, setTutarInputText] = useState('')
  const [notlar, setNotlar] = useState('')
  const [kalemler, setKalemler] = useState<MalKalemiItem[]>([])
  const [fiyatlarKdvDahil, setFiyatlarKdvDahil] = useState(dosyaKdvDahil)
  const [yapimSablonKodu, setYapimSablonKodu] = useState<string>(
    'kik049-yapim-gecici-kabul-tutanagi'
  )
  const navigate = useNavigate()
  const { setActiveWorkspace } = useWorkspaceContextStore()
  const { addTab, setActiveTab } = useTabStore()

  const normalizedAlimTuru = (alimTuru || '').toLowerCase()
  const isYapim =
    normalizedAlimTuru.includes('yapim') ||
    normalizedAlimTuru.includes('inşaat') ||
    normalizedAlimTuru.includes('insaat')
  const isHizmet =
    !isYapim &&
    (normalizedAlimTuru.includes('hizmet') || normalizedAlimTuru.includes('danismanlik'))

  const turAdi = isYapim
    ? yapimSablonKodu === 'kik051-yapim-kesin-kabul-tutanagi'
      ? 'Standart Form-KİK051.0/Y: Yapım İşleri Kesin Kabul Tutanağı'
      : yapimSablonKodu === 'kik048-yapim-gecici-kabul-teklif'
        ? 'Standart Form-KİK048.0/Y: Yapım İşleri Geçici Kabul Teklif Belgesi'
        : yapimSablonKodu === 'kik050-yapim-kesin-kabul-teklif'
          ? 'Standart Form-KİK050.0/Y: Yapım İşleri Kesin Kabul Teklif Belgesi'
          : 'Standart Form-KİK049.0/Y: Yapım İşleri Geçici Kabul Tutanağı'
    : isHizmet
      ? 'Hizmet İşleri Muayene ve Kabul Tutanağı'
      : 'Muayene ve Kabul Tutanağı'

  useEffect(() => {
    if (!isOpen) return

    let cancelled = false
    window.electron?.ipcRenderer
      ?.invoke(
        'db:query',
        'SELECT id, ambar_adi, tasinir_kodu FROM TANIM_Ambar WHERE aktif_mi = 1 ORDER BY ambar_adi ASC'
      )
      .then((res: { success?: boolean; data?: AmbarOption[] }) => {
        if (cancelled) return
        if (res?.success && Array.isArray(res.data)) {
          setAmbarList(res.data)
        } else {
          setAmbarList([])
        }
      })
      .catch(() => {
        if (!cancelled) setAmbarList([])
      })

    if (initialTutanak?.sablonKodu) {
      setYapimSablonKodu(initialTutanak.sablonKodu)
    } else {
      setYapimSablonKodu('kik049-yapim-gecici-kabul-tutanagi')
    }

    const previousAcceptedMap: Record<number, number> = {}
    if (existingTutanaklar && existingTutanaklar.length > 0) {
      existingTutanaklar.forEach((prevTut) => {
        if (initialTutanak && prevTut.id === initialTutanak.id) return
        if (prevTut.kalemler) {
          prevTut.kalemler.forEach((k) => {
            const prevVal = previousAcceptedMap[k.siraNo] || 0
            previousAcceptedMap[k.siraNo] = prevVal + (Number(k.kabulMiktari) || 0)
          })
        }
      })
    }

    const todayStr = new Date().toISOString().split('T')[0]

    setTutanakNoError(null)
    if (initialTutanak) {
      setTutanakNo(initialTutanak.tutanakNo || '')
      setTutanakTarihi(initialTutanak.tutanakTarihi || todayStr)
      setFaturaNo(initialTutanak.faturaNo || defaultFaturaNo)
      setFaturaTarihi(initialTutanak.faturaTarihi || defaultFaturaTarihi || todayStr)
      setIrsaliyeNo(initialTutanak.irsaliyeNo || '')
      setIrsaliyeTarihi(initialTutanak.irsaliyeTarihi || '')
      setIrsaliyeDuzenlendiMi(Boolean(initialTutanak.irsaliyeNo || initialTutanak.irsaliyeTarihi))
      setTeslimYeri(initialTutanak.teslimYeri || defaultTeslimYeri || '')
      setAmbarId(initialTutanak.ambarId)
      setIsCustomTeslimYeri(false)
      setTeslimAlan(initialTutanak.teslimAlan || defaultTeslimAlan || DEFAULT_TESLİM_ALANLAR[0])
      setDurum(initialTutanak.durum || 'kabul')
      setFiyatlarKdvDahil(dosyaKdvDahil)
      setTutar(initialTutanak.tutar !== undefined && initialTutanak.tutar !== null ? String(initialTutanak.tutar) : '')
      setIsTutarFocused(false)
      setNotlar(initialTutanak.notlar || '')
    } else {
      setTutanakNo('')
      setTutanakTarihi(defaultFaturaTarihi || todayStr)
      const initialFat =
        existingFaturalar && existingFaturalar.length > 0 ? existingFaturalar[0] : null
      setFaturaNo(defaultFaturaNo || initialFat?.faturaNo || '')
      setFaturaTarihi(
        defaultFaturaTarihi ||
          (initialFat?.faturaTarihi ? initialFat.faturaTarihi.slice(0, 10) : todayStr)
      )
      setIrsaliyeNo('')
      setIrsaliyeTarihi(todayStr)
      setIrsaliyeDuzenlendiMi(true)
      setTeslimYeri(defaultTeslimYeri || '')
      setAmbarId(undefined)
      setIsCustomTeslimYeri(false)
      setTeslimAlan(defaultTeslimAlan || DEFAULT_TESLİM_ALANLAR[0])
      setDurum('kabul')
      setFiyatlarKdvDahil(dosyaKdvDahil)
      setIsTutarFocused(false)
      setNotlar('')
      setTutar('')
    }

    const initialKalemMap = new Map<number, MalKalemiItem>()
    if (initialTutanak?.kalemler) {
      initialTutanak.kalemler.forEach((ik) => {
        initialKalemMap.set(ik.siraNo, ik)
      })
    }

    if (dosyaKalemler && dosyaKalemler.length > 0) {
      const mappedKalemler: MalKalemiItem[] = dosyaKalemler.map((k, idx) => {
        const siraNo = k.sira_no || idx + 1
        const ihtiyacMiktari = Number(k.miktar || 0)
        const oncekiTeslim = previousAcceptedMap[siraNo] || 0
        const existingKalem = initialKalemMap.get(siraNo)
        const kalanBakiye = Math.max(0, ihtiyacMiktari - oncekiTeslim)
        const buKabul =
          existingKalem !== undefined ? Number(existingKalem.kabulMiktari ?? 0) : kalanBakiye
        const bFiyat =
          existingKalem?.birimFiyati !== undefined && Number(existingKalem.birimFiyati) > 0
            ? Number(existingKalem.birimFiyati)
            : Number(k.birim_fiyat || 0)
        const kdvOrani = Number(
          existingKalem?.kdvOrani ?? (k as any).kdv_orani ?? (k as any).kdvOrani ?? 20
        )

        const malzemeAdi =
          k.malzeme_adi ||
          (k as any).kalem_adi ||
          (k as any).malzemeAdi ||
          (k as any).ad ||
          existingKalem?.malzemeAdi ||
          `Kalem #${siraNo}`
        const ozelligi =
          k.ozelligi || (k as any).aciklama || (k as any).ozellik || existingKalem?.ozelligi || ''
        const birimi = k.birimi || (k as any).birim || existingKalem?.birimi || 'Adet'

        return {
          siraNo,
          malzemeAdi,
          ozelligi,
          birimi,
          miktari: ihtiyacMiktari,
          oncekiTeslimAlinan: oncekiTeslim,
          toplamTeslimAlinan: oncekiTeslim + buKabul,
          kabulMiktari: buKabul,
          birimFiyati: bFiyat,
          kdvOrani,
          toplamTutar: buKabul * bFiyat
        }
      })

      const { teslimatTutari: computedSum } = computeKabulTutanakOzet(
        mappedKalemler,
        dosyaKdvDahil
      )

      setKalemler(mappedKalemler)
      if (!initialTutanak) {
        setTutar(String(computedSum))
      } else if (initialTutanak.tutar !== undefined && initialTutanak.tutar !== null && Number(initialTutanak.tutar) > 0) {
        setTutar(String(initialTutanak.tutar))
      } else {
        setTutar(String(computedSum))
      }
    } else if (initialTutanak?.kalemler && initialTutanak.kalemler.length > 0) {
      setKalemler(initialTutanak.kalemler)
    } else {
      setKalemler([])
    }

    return () => {
      cancelled = true
    }
  }, [
    isOpen,
    initialTutanak,
    existingFaturalar,
    dosyaKalemler,
    defaultFaturaNo,
    defaultFaturaTarihi,
    defaultTeslimYeri,
    defaultTeslimAlan,
    defaultTutar,
    dosyaKdvDahil
  ])

  const parseTurkishDecimal = (raw: string): number | null => {
    const trimmed = raw.trim()
    if (!trimmed) return null
    const clean = trimmed.replace(/\./g, '').replace(',', '.')
    const parsed = parseFloat(clean)
    return !isNaN(parsed) && parsed >= 0 ? parsed : null
  }

  const handleUpdateKalem = (
    idx: number,
    field: keyof MalKalemiItem,
    val: string | number
  ): void => {
    setKalemler((prev) => {
      const updatedList = prev.map((item, i) => {
        if (i !== idx) return item
        const updated = { ...item, [field]: val }
        const onceki = updated.oncekiTeslimAlinan || 0
        const buKabul = Number(updated.kabulMiktari) || 0
        const bFiyat = Number(updated.birimFiyati) || 0
        updated.toplamTeslimAlinan = onceki + buKabul
        updated.toplamTutar = buKabul * bFiyat
        return updated
      })

      const { teslimatTutari } = computeKabulTutanakOzet(updatedList, dosyaKdvDahil)
      setTutar(String(teslimatTutari))

      return updatedList
    })
  }

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!tutanakTarihi) return

    const trimmedTutanakNo = tutanakNo.trim()
    const tutanakYili = tutanakTarihi.slice(0, 4)
    if (trimmedTutanakNo) {
      const duplicate = (existingTutanaklar || []).find(
        (t) =>
          t.id !== initialTutanak?.id &&
          (t.tutanakNo || '').trim().toLocaleLowerCase('tr-TR') ===
            trimmedTutanakNo.toLocaleLowerCase('tr-TR') &&
          (t.tutanakTarihi || '').slice(0, 4) === tutanakYili
      )
      if (duplicate) {
        setTutanakNoError(
          `${tutanakYili} yılı içinde "${trimmedTutanakNo}" numaralı tutanak zaten mevcut.`
        )
        return
      }
    }
    setTutanakNoError(null)

    const effectiveTutar = isTutarFocused
      ? parseTurkishDecimal(tutarInputText)
      : tutar
        ? Number(tutar)
        : null

    const trimmedFaturaNo = faturaNo.trim()
    const item: KabulTutanakItem = {
      id: initialTutanak?.id || `tut_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      tutanakNo: trimmedTutanakNo,
      tutanakTarihi,
      faturaId: trimmedFaturaNo ? initialTutanak?.faturaId : undefined,
      faturaNo: trimmedFaturaNo || undefined,
      faturaTarihi: trimmedFaturaNo ? faturaTarihi || undefined : undefined,
      irsaliyeNo: irsaliyeDuzenlendiMi ? irsaliyeNo.trim() || undefined : undefined,
      irsaliyeTarihi: irsaliyeDuzenlendiMi ? irsaliyeTarihi || undefined : undefined,
      ambarId,
      teslimYeri: teslimYeri.trim() || undefined,
      teslimAlan: teslimAlan.trim() || undefined,
      durum,
      tutar: effectiveTutar !== null ? effectiveTutar : undefined,
      fiyatlarKdvDahil,
      notlar: notlar.trim() || undefined,
      kalemler: kalemler,
      created_at: initialTutanak?.created_at || new Date().toISOString(),
      sablonKodu: isYapim ? yapimSablonKodu : undefined,
      tutanakTuru: isYapim
        ? yapimSablonKodu.includes('kesin-kabul-tutanagi')
          ? 'kesin_kabul'
          : yapimSablonKodu.includes('kesin-kabul-teklif')
            ? 'kesin_teklif'
            : yapimSablonKodu.includes('gecici-kabul-teklif')
              ? 'gecici_teklif'
              : 'gecici_kabul'
        : 'standart'
    }

    if (firmaId && faturaNo.trim()) {
      const parts = parseFaturaNoParts(faturaNo.trim())
      if (parts.seri) {
        void persistFirmaFaturaSerisi(firmaId, parts.seri)
      }
    }

    onSave(item)
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialTutanak ? `${turAdi} Düzenle` : `Yeni ${turAdi} Kaydet`}
      className="w-screen h-screen max-w-none rounded-none border-0"
      contentClassName="max-h-none flex-1 overflow-y-auto"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button type="button" variant="outline" onClick={onClose} className="text-xs">
            Vazgeç
          </Button>
          <Button
            type="submit"
            form="kabul-tutanak-form"
            className="text-xs bg-blue-600 text-white hover:bg-blue-700"
          >
            {initialTutanak ? 'Kaydı Güncelle' : 'Tutanağı Kaydet'}
          </Button>
        </div>
      }
    >
      <form id="kabul-tutanak-form" onSubmit={handleSubmit} className="space-y-4 p-1">
        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <strong>{turAdi} Kaydı:</strong>{' '}
            {isYapim
              ? 'Yapım işi hakediş, geçici kabul, kesin kabul, imalat tespit ve komisyon onay kararlarını kaydedebilirsiniz.'
              : isHizmet
                ? 'İfa edilen hizmet, danışmanlık veya bakım-onarım kabul tutanağı ve komisyon kararlarını kaydedebilirsiniz.'
                : 'Kısmi teslimatlar, irsaliye/fatura numaraları ve ambar teslim yeri bilgilerini girebilir, muayene komisyonu onay kararlarını kaydedebilirsiniz.'}
          </div>
        </div>

        {isYapim && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
              Yapım İşi Kabul Belgesi Türü
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                {
                  id: 'kik049-yapim-gecici-kabul-tutanagi',
                  kod: 'Standart Form-KİK049.0/Y',
                  baslik: 'Geçici Kabul Tutanağı (Ek-2)',
                  aciklama: 'İşin bitiminde komisyonca düzenlenen resmi kabul tutanağı'
                },
                {
                  id: 'kik048-yapim-gecici-kabul-teklif',
                  kod: 'Standart Form-KİK048.0/Y',
                  baslik: 'Geçici Kabul Teklif Belgesi (Ek-1)',
                  aciklama: 'Yüklenici dilekçesi sonrası ön inceleme ve teklif belgesi'
                },
                {
                  id: 'kik051-yapim-kesin-kabul-tutanagi',
                  kod: 'Standart Form-KİK051.0/Y',
                  baslik: 'Yapım İşleri Kesin Kabul Tutanağı (Ek-4)',
                  aciklama: 'Teminat süresi bitiminde kesin kabul komisyonu tutanağı'
                },
                {
                  id: 'kik050-yapim-kesin-kabul-teklif',
                  kod: 'Standart Form-KİK050.0/Y',
                  baslik: 'Kesin Kabul Teklif Belgesi (Ek-3)',
                  aciklama: 'Kesin kabul zamanı gelen işin inceleme ve teklif belgesi'
                }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setYapimSablonKodu(opt.id)}
                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                    yapimSablonKodu === opt.id
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 shadow-xs ring-1 ring-blue-500'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs">{opt.baslik}</span>
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {opt.kod}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {opt.aciklama}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ─── 5018 / BKMYBS Fatura Entegrasyonu (Kayıtlı Fatura Seçimi) ─── */}
        {existingFaturalar && existingFaturalar.length > 0 && (
          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Mali Hizmetlerde (5018 / BKMYBS) Kayıtlı Faturayı Bağla</span>
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-blue-700 dark:text-blue-300 font-semibold bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 rounded-md">
                  {existingFaturalar.length} Fatura Tanımlı
                </span>
                {existingFaturalar.some(
                  (f) =>
                    f.faturaNo &&
                    f.faturaNo.trim().toLowerCase() === (faturaNo || '').trim().toLowerCase()
                ) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFaturaNo('')
                      setFaturaTarihi('')
                    }}
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 cursor-pointer transition-colors"
                    title="Seçili fatura bağlantısını kaldır"
                  >
                    <Unlink className="w-3 h-3" />
                    Bağlantıyı Kaldır
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveWorkspace('finance')
                    addTab(APP_ROUTES.BKMYBS_MALI_YONETIM)
                    setActiveTab(APP_ROUTES.BKMYBS_MALI_YONETIM)
                    navigate({ to: APP_ROUTES.BKMYBS_MALI_YONETIM })
                    onClose()
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-blue-50 text-blue-700 dark:bg-slate-900 dark:text-blue-300 border border-blue-200 dark:border-blue-700 cursor-pointer transition-colors"
                  title="5018 Mali Hizmetler / Faturalar masasında düzenle veya sil"
                >
                  <ExternalLink className="w-3 h-3" />
                  5018 Masasında Yönet
                </button>
              </div>
            </div>
            <select
              value={
                existingFaturalar.some(
                  (f) =>
                    f.faturaNo &&
                    f.faturaNo.trim().toLowerCase() === (faturaNo || '').trim().toLowerCase()
                )
                  ? existingFaturalar.find(
                      (f) =>
                        f.faturaNo &&
                        f.faturaNo.trim().toLowerCase() === (faturaNo || '').trim().toLowerCase()
                    )?.faturaNo
                  : '__custom__'
              }
              onChange={(e) => {
                const val = e.target.value
                if (val === '__custom__') {
                  setFaturaNo('')
                  return
                }
                const found = existingFaturalar.find((f) => f.faturaNo === val)
                if (found) {
                  setFaturaNo(found.faturaNo || '')
                  if (found.faturaTarihi) setFaturaTarihi(found.faturaTarihi.slice(0, 10))
                }
              }}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-700 rounded-lg font-semibold text-slate-800 dark:text-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="__custom__">-- Farklı / Yeni Fatura Numarası Gir --</option>
              {existingFaturalar.map((f) => (
                <option key={f.id || f.faturaNo} value={f.faturaNo}>
                  {f.faturaNo} — {formatDate(f.faturaTarihi)} ({formatCurrency(f.firmaTutar || 0)}) [
                  {f.durum === 'odendi' ? 'Ödendi' : 'Ödeme Bekliyor'}]
                </option>
              ))}
            </select>
            <p className="text-[11px] text-blue-600/90 dark:text-blue-400">
              Mali masada kayıtlı faturayı seçtiğinizde veya yeni fatura girdiğinizde, tutanak ve fatura birbirine entegre olarak kaydedilir.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tutanak No
              </label>
              <Input
                value={tutanakNo}
                onChange={(e) => {
                  setTutanakNo(e.target.value)
                  if (tutanakNoError) setTutanakNoError(null)
                }}
                placeholder="Opsiyonel (elle girilir)"
                className="font-mono text-xs"
              />
              {tutanakNoError && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-1">
                  {tutanakNoError}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Muayene Kabul Tarihi *
              </label>
              <Input
                type="date"
                value={tutanakTarihi}
                onChange={(e) => setTutanakTarihi(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div className="sm:col-span-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-slate-400" />
                <span>İrsaliye Düzenlendi mi?</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !irsaliyeDuzenlendiMi
                  setIrsaliyeDuzenlendiMi(next)
                  if (!next) {
                    setIrsaliyeNo('')
                    setIrsaliyeTarihi('')
                  }
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                  irsaliyeDuzenlendiMi
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700'
                    : 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600'
                }`}
              >
                {irsaliyeDuzenlendiMi ? 'Evet, İrsaliye Var' : 'Hayır, Düzenlenmedi'}
              </button>
            </div>

            {irsaliyeDuzenlendiMi && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-slate-400" />
                    <span>İrsaliye No</span>
                  </label>
                  <Input
                    value={irsaliyeNo}
                    onChange={(e) => setIrsaliyeNo(e.target.value)}
                    placeholder="İRS-2026-001 (Opsiyonel)"
                    className="font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    İrsaliye Tarihi
                  </label>
                  <Input
                    type="date"
                    value={irsaliyeTarihi}
                    onChange={(e) => setIrsaliyeTarihi(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </>
            )}
          </div>

          <div className="md:col-span-2">
            <FaturaNoBuilder
              faturaNo={faturaNo}
              faturaTarihi={faturaTarihi}
              onChangeFaturaNo={setFaturaNo}
              onChangeFaturaTarihi={setFaturaTarihi}
              firmaId={firmaId}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Teslim Edilen Yer / Ambar</span>
            </label>
            {!isCustomTeslimYeri ? (
              <select
                value={teslimYeri}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === '__custom__') {
                    setIsCustomTeslimYeri(true)
                    setAmbarId(undefined)
                    return
                  }
                  const matched = ambarList.find((a) => a.ambar_adi === val)
                  setTeslimYeri(val)
                  setAmbarId(matched?.id)
                }}
                className="w-full h-9 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
              >
                <option value="">-- Ambar Seçiniz --</option>
                {ambarList.map((amb) => (
                  <option key={amb.id} value={amb.ambar_adi}>
                    {amb.ambar_adi}
                    {amb.tasinir_kodu ? ` (${amb.tasinir_kodu})` : ''}
                  </option>
                ))}
                {teslimYeri &&
                  !ambarList.some((a) => a.ambar_adi === teslimYeri) && (
                    <option value={teslimYeri}>
                      {teslimYeri} (Dosya / Özel Kayıt)
                    </option>
                  )}
                <option value="__custom__">+ Manuel / Özel Teslim Yeri Gir...</option>
              </select>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={teslimYeri}
                  onChange={(e) => {
                    setTeslimYeri(e.target.value)
                    setAmbarId(undefined)
                  }}
                  placeholder="Özel teslim yeri veya ambar adı..."
                  className="w-full h-9 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
                />
                {ambarList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsCustomTeslimYeri(false)}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    title="Ambar listesine dön"
                  >
                    Liste
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Teslim Alan (Heyet / Memur)
            </label>
            <input
              list="teslimalan-list"
              value={teslimAlan}
              onChange={(e) => setTeslimAlan(e.target.value)}
              placeholder="Teslim alan kişi veya heyet..."
              className="w-full h-9 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
            />
            <datalist id="teslimalan-list">
              {DEFAULT_TESLİM_ALANLAR.map((ta, i) => (
                <option key={i} value={ta} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Muayene & Kabul Kararı *
            </label>
            <select
              value={durum}
              onChange={(e) => setDurum(e.target.value as 'kabul' | 'kismi' | 'sartli' | 'red')}
              className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200 font-semibold"
            >
              <option value="kabul">✅ Kabul Edildi (Eksiksiz & Tam)</option>
              <option value="kismi">🔶 Kısmi Kabul Yapıldı (Parçalı Teslim)</option>
              <option value="sartli">⚠️ Şartlı / Kusurlu Kabul</option>
              <option value="red">❌ Reddedildi (İade Edildi)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Kabul Edilen Teslimat Tutarı (₺)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-xs font-semibold text-slate-400 select-none">
                ₺
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={
                  isTutarFocused
                    ? tutarInputText
                    : tutar && !isNaN(Number(tutar)) && Number(tutar) > 0
                      ? Number(tutar).toLocaleString('tr-TR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })
                      : ''
                }
                onFocus={(e) => {
                  setIsTutarFocused(true)
                  const num = Number(tutar)
                  if (!tutar || isNaN(num) || num === 0) {
                    setTutarInputText('')
                  } else {
                    const hasFractions = num % 1 !== 0
                    setTutarInputText(
                      hasFractions ? num.toFixed(2).replace('.', ',') : String(num)
                    )
                  }
                  const target = e.currentTarget
                  requestAnimationFrame(() => {
                    if (document.activeElement === target) {
                      target.select()
                    }
                  })
                }}
                onChange={(e) => {
                  const val = e.target.value
                  if (/^[0-9.,]*$/.test(val) || val === '') {
                    setTutarInputText(val)
                    const parsed = parseTurkishDecimal(val)
                    if (val.trim() === '') {
                      setTutar('')
                    } else if (parsed !== null) {
                      setTutar(String(parsed))
                    }
                  }
                }}
                onBlur={() => {
                  setIsTutarFocused(false)
                  const parsed = parseTurkishDecimal(tutarInputText)
                  if (tutarInputText.trim() === '') {
                    setTutar('')
                  } else if (parsed !== null) {
                    setTutar(String(parsed))
                  }
                }}
                placeholder="0,00"
                className="w-full h-9 pl-7 pr-3 text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
              />
            </div>
            <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
              {dosyaKdvDahil
                ? 'Dosya KDV ayarına göre KDV Dahil toplamdan hesaplanır; yuvarlama farkı için elle düzenlenebilir.'
                : 'Dosya KDV ayarına göre KDV Hariç (Matrah) toplamından hesaplanır; yuvarlama farkı için elle düzenlenebilir.'}
            </p>
          </div>
        </div>

        <KabulTutanakKalemlerTable
          kalemler={kalemler}
          fiyatlarKdvDahil={fiyatlarKdvDahil}
          onUpdateKalem={handleUpdateKalem}
        />

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Muayene İnceleme Notları / Açıklama
          </label>
          <textarea
            value={notlar}
            onChange={(e) => setNotlar(e.target.value)}
            placeholder="Mal veya hizmetin teknik şartnameye uygunluğu, teslimat durumu, eksiklikler..."
            rows={2.5}
            className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200 resize-none"
          />
        </div>

      </form>
    </Modal>
  )
}
