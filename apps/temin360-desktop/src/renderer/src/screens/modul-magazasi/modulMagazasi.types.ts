/**
 * Modül & Belge Mağazası Tipleri ve Sabit Tanımları
 */

/** Paket türleri (İngilizce sabit dizi) */
export const MODULE_PACKAGE_TYPES = ['modul', 'extension', 'utils'] as const
export type ModulPaketTipi = (typeof MODULE_PACKAGE_TYPES)[number]

/** Modül erişim / lisans katmanı */
export const MODULE_TIERS = ['cekirdek', 'free_eklenti', 'plus'] as const
export type ModulTier = (typeof MODULE_TIERS)[number]

/** Katman etiket ve kısa açıklama yapılandırması */
export const MODULE_TIER_META: Record<
  ModulTier,
  { label: string; shortLabel: string; description: string }
> = {
  cekirdek: {
    label: 'Çekirdek (Dahil)',
    shortLabel: 'DAHİL',
    description: 'Ücretsiz sürümde her zaman aktiftir; ayrıca kurulum gerektirmez.'
  },
  free_eklenti: {
    label: 'Ücretsiz Eklentiler',
    shortLabel: 'ÜCRETSİZ EKLENTİ',
    description: 'İhtiyaç duyduğunuzda tek tıkla kurup menüyü ve araçları açabilirsiniz.'
  },
  plus: {
    label: 'Plus Vitrini',
    shortLabel: 'PLUS',
    description: 'Temin 360 Plus ile açılan gelişmiş modül ve otomasyon paketleri.'
  }
}

/** Modül kategorileri (İngilizce/sabit dizi) */
export const MODULE_CATEGORIES = [
  'alim_ihale',
  'form_belge',
  'satis_kiralama',
  'ozel_istisna',
  'yapim_hakedis',
  'finans_hesap',
  'entegrasyon'
] as const
export type ModulKategori = (typeof MODULE_CATEGORIES)[number]

/** Modül sürüm olgunluk aşamaları */
export const MODULE_RELEASE_STAGES = ['Alfa', 'Beta', 'Kararlı'] as const
export type SurumAsamasi = (typeof MODULE_RELEASE_STAGES)[number]

/** Kategori görsel ve etiket yapılandırması */
export const MODULE_CATEGORY_LABELS: Record<ModulKategori, { label: string; icon: string }> = {
  alim_ihale: { label: 'Doğrudan Temin Süreçleri', icon: 'FileCheck' },
  form_belge: { label: 'Dinamik Formlar & Belge Üretimi', icon: 'FileSpreadsheet' },
  satis_kiralama: { label: 'Satış & Kiralama', icon: 'Landmark' },
  ozel_istisna: { label: 'Özel İstisna & 22/a-b-c', icon: 'ShieldCheck' },
  yapim_hakedis: { label: 'Yapım & Hakediş', icon: 'FileSpreadsheet' },
  finans_hesap: { label: 'Mali Analiz & KİK Limitleri', icon: 'Coins' },
  entegrasyon: { label: 'EBYS & Resmî Yazışma', icon: 'Puzzle' }
}

/** Çöp kutusuna taşınan modül kayıt öğesi */
export interface ModuleTrashItem {
  id: string
  trashedAt: string
  expiresAt: string
  retentionDays: number
}

export interface ModulBelge {
  ad: string
  kod: string
  aciklama: string
  zorunluMu: boolean
}

export interface ModulAsama {
  sira: number
  baslik: string
  aciklama: string
}

export interface HazirMetinKalibi {
  id: string
  kategori: string
  baslik: string
  kisaAciklama: string
  varsayilanHitap: string
  varsayilanKonu: string
  tamMetin: string
  rehberNotu: string
  etiket: string
  formTipi: 'dilekce' | 'tutanak' | 'ust_yazi' | 'onay_belgesi'
  onayMakamSeviyesi?: string
}

export interface RehberMaddesi {
  baslik: string
  icerik: string
  tip: 'onemli' | 'ipucu' | 'mevzuat'
}

export interface ModulPaketi {
  id: string
  kod: string
  baslik: string
  kisaAciklama: string
  detayliAciklama: string
  mevzuat: string
  kategori: ModulKategori
  paketTipi?: ModulPaketTipi
  /** Erişim katmanı: cekirdek (free dahil) | free_eklenti (opsiyonel kur/kaldır) | plus (vitrin/kilitli) */
  tier?: ModulTier
  /** Plus vitrin kartları için öne çıkan maddeler */
  plusOzellikler?: string[]
  /** Plus sürüm bilgilendirme notu (örn. "Plus & Kurumsal") */
  plusNotu?: string
  ikon: string
  renk: string
  versiyon: string
  surumAsamasi?: SurumAsamasi
  etiketler: string[]
  belgeler: ModulBelge[]
  asamalar: ModulAsama[]
  araclar: string[]
  hazirMetinler?: HazirMetinKalibi[]
  rehberMaddeleri?: RehberMaddesi[]
  routePath?: string
  /** Modül kartı görsel şablonu (Screenshot 1 stili kartlar için) */
  kartStili?: 'default' | 'navy_gradient' | 'solid_red' | 'burgundy' | 'warm_orange'
  /** Videolu Anlatım butonu var mı? */
  videoAnlatim?: boolean
  /** Yeni rozeti gösterilsin mi? */
  yeniMi?: boolean
  /** Özel rozet (örn: 'STRATEJİK PLAN' veya '4734 / 22-d') */
  ozelRozet?: string
  /** Alt özet (örn: 'Lüzum kağıdı · onay belgesi · teklif mektupları...') */
  altMetinOzeti?: string
  /** Modül kaldırılabilir / çöp kutusuna taşınabilir mi? (Çekirdek sistem modülleri silinemez, false olur) */
  removable?: boolean
  silinebilir?: boolean
}

/** Modülün erişim katmanını döner (varsayılan: free_eklenti) */
export const getModulTier = (modul?: ModulPaketi | null): ModulTier => {
  if (!modul) return 'free_eklenti'
  if (modul.tier) return modul.tier
  if (modul.id === 'kik-dogrudan-temin-22d' || modul.removable === false || modul.silinebilir === false) {
    return 'cekirdek'
  }
  return 'free_eklenti'
}

export const isModulCekirdek = (modul?: ModulPaketi | null): boolean => getModulTier(modul) === 'cekirdek'

export const isModulPlus = (modul?: ModulPaketi | null): boolean => getModulTier(modul) === 'plus'

/** Modülün kaldırılabilir olup olmadığını belirleyen kontrol - Yalnızca free_eklenti paketleri kaldırılabilir */
export const isModulRemovable = (modul?: ModulPaketi | null): boolean => {
  if (!modul) return false
  const tier = getModulTier(modul)
  if (tier === 'cekirdek' || tier === 'plus') return false
  if (modul.removable === false || modul.silinebilir === false) return false
  return true
}

export type ModulKategoriFiltresi =
  | 'tum'
  | 'tier_free_eklenti'
  | 'tier_plus'
  | 'tier_cekirdek'
  | 'kurulu'
  | 'cop_kutusu'
  | 'tip_modul'
  | 'tip_extension'
  | 'tip_utils'
  | ModulKategori
