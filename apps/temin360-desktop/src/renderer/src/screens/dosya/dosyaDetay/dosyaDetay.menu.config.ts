import { teminMeta } from '../../../constants/teminTurleri'

/**
 * Dosya Detayı & Denetim Merkezi birleşik ekranının menü/aşama konfigürasyonu.
 *
 * Amaç: menüler ve aşamalar alım türüne göre (Mal / Hizmet / Yapım / Danışmanlık)
 * koddan değil buradaki veriden sürülsün. Yeni tür veya belge eklemek için
 * yalnızca bu dosyayı güncellemek yeterli olsun.
 */

export type AlimTuruKey = 'mal' | 'hizmet' | 'yapim_isi' | 'danismanlik'

export type DosyaDetayTabId = 'ozet' | 'belgeler' | 'malzeme' | 'yazdirma' | 'gecmis' | 'klasik'

export interface DosyaDetayTabDef {
  id: DosyaDetayTabId
  label: string
  /** Sekmenin içeriği hangi eski ekrandan geliyor */
  source: 'takip' | 'denetim' | 'ortak'
  /** Yalnızca bu alım türlerinde görünür; boşsa hepsinde */
  visibleFor?: readonly AlimTuruKey[]
}

export interface AkisAsamaDef {
  id: number
  label: string
  /** Bu aşamaya geçiş için üretilmesi beklenen belge kodları */
  requiredDocuments: readonly string[]
}

export interface AlimTuruAkisDef {
  label: string
  stages: readonly AkisAsamaDef[]
  hiddenTabs?: readonly DosyaDetayTabId[]
}

export const DOSYA_DETAY_TABS: readonly DosyaDetayTabDef[] = [
  { id: 'ozet', label: 'Özet & Künye', source: 'takip' },
  { id: 'belgeler', label: 'Belgeler & Evrak Akışı', source: 'ortak' },
  { id: 'malzeme', label: 'Malzeme & Firmalar', source: 'takip' },
  { id: 'yazdirma', label: 'Yazdırma & Dağıtım', source: 'denetim' },
  { id: 'gecmis', label: 'Geçmiş', source: 'denetim' },
  { id: 'klasik', label: 'Klasik Detay', source: 'takip' }
]

const ORTAK_ILK_IKI: readonly AkisAsamaDef[] = [
  {
    id: 1,
    label: 'İhtiyaç Listesi & Maliyet & Onay',
    requiredDocuments: [
      'ihtiyac-listesi',
      'ihtiyac-talep-formu',
      'luzum-muzekkeresi',
      'dogrudan-temin-onay-belgesi'
    ]
  },
  {
    id: 2,
    label: 'Piyasa Fiyat Araştırması',
    requiredDocuments: [
      'piyasa-fiyat-arastirma-tutanagi',
      'yaklasik-maliyet-cetveli',
      'fiyat-arastirma-mektubu',
      'dogrudan-temin-onay-belgesi'
    ]
  }
]

export const ALIM_TURU_AKIS: Record<AlimTuruKey, AlimTuruAkisDef> = {
  mal: {
    label: 'Mal Alımı',
    stages: [
      ...ORTAK_ILK_IKI,
      {
        id: 3,
        label: 'Yüklenici & Sipariş İşlemleri',
        requiredDocuments: ['sozlesme', 'siparis-mektubu', 'kabul-edilen-teklif']
      },
      {
        id: 4,
        label: 'Muayene & Kabul & Ödeme',
        // Mal alımında fiziki teslim vardır: teslim-tesellüm belgesi zorunlu.
        requiredDocuments: ['muayene-kabul-tutanagi', 'teslim-tesellum', 'harcama-pusulasi']
      },
      {
        id: 5,
        label: 'Klasör & Kapaklar',
        requiredDocuments: ['dosya-kapagi', 'arsiv-etiketi']
      }
    ]
  },
  hizmet: {
    label: 'Hizmet Alımı',
    stages: [
      ...ORTAK_ILK_IKI,
      {
        id: 3,
        label: 'Yüklenici & Sipariş İşlemleri',
        requiredDocuments: ['sozlesme', 'siparis-mektubu', 'kabul-edilen-teklif']
      },
      {
        id: 4,
        label: 'Muayene & Kabul & Ödeme',
        // Hizmet alımında teslim-tesellüm yok; kabul tutanağı ve puantaj vardır.
        requiredDocuments: ['hizmet-isleri-kabul-tutanagi', 'puantaj', 'harcama-pusulasi']
      },
      {
        id: 5,
        label: 'Klasör & Kapaklar',
        requiredDocuments: ['dosya-kapagi', 'arsiv-etiketi']
      }
    ]
  },
  yapim_isi: {
    label: 'Yapım İşi / Onarım',
    stages: [
      ...ORTAK_ILK_IKI,
      {
        id: 3,
        label: 'Yüklenici & Sipariş İşlemleri',
        requiredDocuments: ['sozlesme', 'siparis-mektubu', 'kabul-edilen-teklif']
      },
      {
        id: 4,
        label: 'Muayene & Kabul & Ödeme',
        // Yapım işinde KİK048/KİK051 geçici/kesin kabul tutanakları esastır.
        requiredDocuments: ['kik048-yapim-gecici-kabul-teklif', 'kik051-yapim-kesin-kabul-tutanagi', 'harcama-pusulasi']
      },
      {
        id: 5,
        label: 'Klasör & Kapaklar',
        requiredDocuments: ['dosya-kapagi', 'arsiv-etiketi']
      }
    ]
  },
  danismanlik: {
    label: 'Danışmanlık Hizmeti',
    stages: [
      ...ORTAK_ILK_IKI,
      {
        id: 3,
        label: 'Yüklenici & Sipariş İşlemleri',
        requiredDocuments: ['sozlesme', 'siparis-mektubu', 'kabul-edilen-teklif']
      },
      {
        id: 4,
        label: 'Muayene & Kabul & Ödeme',
        // Danışmanlık çıktısı (rapor/proje) kabul tutanağıyla teslim alınır.
        requiredDocuments: ['danismanlik-kabul-tutanagi', 'rapor-cikti-teslim-formu', 'harcama-pusulasi']
      },
      {
        id: 5,
        label: 'Klasör & Kapaklar',
        requiredDocuments: ['dosya-kapagi', 'arsiv-etiketi']
      }
    ]
  }
}

const ALIM_TURU_KEYS = Object.keys(ALIM_TURU_AKIS) as AlimTuruKey[]

/** Serbest metin / DB değerini kanonik alım türü anahtarına çevirir. */
export function normalizeAlimTuru(value?: string | null): AlimTuruKey {
  const meta = teminMeta(value)
  const id = meta?.id as AlimTuruKey | undefined
  if (id && ALIM_TURU_KEYS.includes(id)) return id
  return 'mal'
}

export interface DosyaDetayMenuVM {
  alimTuru: AlimTuruKey
  alimTuruLabel: string
  tabs: DosyaDetayTabDef[]
  stages: AkisAsamaDef[]
}

/** Alım türüne göre görünür sekmeleri ve aşama akışını üretir. */
export function getDosyaDetayMenu(alimTuru?: string | null): DosyaDetayMenuVM {
  const key = normalizeAlimTuru(alimTuru)
  const akis = ALIM_TURU_AKIS[key]
  return {
    alimTuru: key,
    alimTuruLabel: akis.label,
    tabs: DOSYA_DETAY_TABS.filter(
      (tab) =>
        !akis.hiddenTabs?.includes(tab.id) &&
        (!tab.visibleFor || tab.visibleFor.includes(key))
    ),
    stages: [...akis.stages]
  }
}
