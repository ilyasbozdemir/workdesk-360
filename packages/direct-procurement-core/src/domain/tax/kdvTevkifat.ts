import { Money } from '../money'

/**
 * KDV tevkifatında alıcı statüsü (KDV Genel Uygulama Tebliği I/C-2.1.3.1).
 */
export type KdvTevkifatBuyerStatus =
  | 'belirlenmis_alici' // Kamu kurumları, belediyeler, bankalar vb. (I/C-2.1.3.1/b)
  | 'kdv_mukellefi' // Genel KDV mükellefleri (I/C-2.1.3.1/a)
  | 'diger' // Nihai tüketici / KDV mükellefi olmayan

/**
 * Kısmi/tam tevkifat kuralının geçerli olduğu alıcı grubu.
 */
export type KdvTevkifatBuyerScope =
  | 'yok'
  | 'belirlenmis_alici'
  | 'tum_kdv_mukellefleri'

/**
 * Vergi Usul Kanunu (VUK) md. 232 fatura düzenleme sınırına endeksli
 * KDV kısmi tevkifat alt sınır dönemi (KDV dahil tutar).
 */
export interface KdvTevkifatThresholdPeriod {
  readonly yil: number
  /** Dönem başlangıç tarihi (YYYY-MM-DD, dahil). */
  readonly baslangic: string
  /** Dönem bitiş tarihi (YYYY-MM-DD, dahil). */
  readonly bitis: string
  /** KDV dahil alt sınır tutarı (aşılması halinde tevkifat doğar). */
  readonly altSinirKdvDahil: Money
  /** Resmî Gazete / Tebliğ kaynağı. */
  readonly kaynak: string
}

/**
 * Resmî Gazete ile doğrulanmış KDV tevkifat alt sınır dönemleri.
 * Tanımlı olmayan tarihler için sessizce eski limit kullanılmaz.
 */
export const KDV_TEVKIFAT_THRESHOLD_PERIODS: readonly KdvTevkifatThresholdPeriod[] = [
  {
    yil: 2026,
    baslangic: '2026-01-01',
    bitis: '2026-12-31',
    altSinirKdvDahil: Money.fromTL('12000'),
    kaynak: '588 Sıra No.lu VUK Genel Tebliği (RG 31.12.2025 / 33124, 5. Mükerrer)'
  },
  {
    yil: 2027,
    baslangic: '2027-01-01',
    bitis: '2027-12-31',
    altSinirKdvDahil: Money.fromTL('15000'),
    kaynak: '602 Sıra No.lu VUK Genel Tebliği (RG 31.12.2026 / 33477, 5. Mükerrer)'
  }
]

const ISO_TARIH = /^(\d{4})-(\d{2})-(\d{2})$/

function isValidIsoDate(s: string): boolean {
  const m = ISO_TARIH.exec(s)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

/**
 * Belirtilen fatura/işlem tarihine göre geçerli KDV tevkifat alt sınır dönemini döndürür.
 * Geçersiz veya tanımsız tarihlerde `RangeError` fırlatır.
 */
export function getKdvTevkifatThresholdPeriod(
  isoDate: string,
  donemler: readonly KdvTevkifatThresholdPeriod[] = KDV_TEVKIFAT_THRESHOLD_PERIODS
): KdvTevkifatThresholdPeriod {
  const rawDate = isoDate.trim()
  if (!isValidIsoDate(rawDate)) {
    throw new RangeError(`Geçersiz ISO tarih (YYYY-MM-DD bekleniyor): "${rawDate}"`)
  }
  const period = donemler.find((p) => rawDate >= p.baslangic && rawDate <= p.bitis)
  if (!period) {
    throw new RangeError(
      `${rawDate} tarihi için tanımlı KDV tevkifat alt sınır dönemi bulunamadı.`
    )
  }
  return period
}

/**
 * KDV Genel Uygulama Tebliği kapsamında doğrulanmış tevkifat kuralı tanımı.
 */
export interface KdvTevkifatRule {
  readonly id: string
  readonly kod: string
  readonly ad: string
  readonly pay: number
  readonly payda: number
  readonly aciklama: string
  readonly tebligBolumu: string
  /** Kuralın / güncel oranın yürürlük başlangıç tarihi (YYYY-MM-DD). */
  readonly gecerlilikBaslangic: string
  readonly aliciKapsami: KdvTevkifatBuyerScope
  readonly altSinirUygulanir: boolean
  readonly istisnaNotu?: string
}

/**
 * KDV Genel Uygulama Tebliği (I/C-2.1.3.2 ve I/C-2.1.2) doğrultusunda
 * resmî kaynaklarla doğrulanmış tevkifat oran kataloğu.
 */
export const KDV_TEVKIFAT_CATALOG: readonly KdvTevkifatRule[] = [
  {
    id: 'yok',
    kod: '0/10',
    ad: 'Tevkifatsız (0/10)',
    pay: 0,
    payda: 10,
    aciklama: 'Normal alımlar ve tevkifata tabi olmayan işlemler',
    tebligBolumu: '-',
    gecerlilikBaslangic: '2014-05-01',
    aliciKapsami: 'yok',
    altSinirUygulanir: false
  },
  {
    id: 'yapim_isleri',
    kod: '4/10',
    ad: 'Yapım İşleri (4/10)',
    pay: 4,
    payda: 10,
    aciklama: 'Yapım işleri ile bu işlerle birlikte ifa edilen mühendislik-mimarlık ve etüt-proje hizmetleri',
    tebligBolumu: 'I/C-2.1.3.2.1',
    gecerlilikBaslangic: '2021-03-01',
    aliciKapsami: 'tum_kdv_mukellefleri',
    altSinirUygulanir: true,
    istisnaNotu:
      'Belirlenmiş alıcılara (kamu kurumları vb.) doğrudan uygulanır; diğer KDV mükelleflerinde büyük proje eşiği şartı aranır.'
  },
  {
    id: 'etut_danismanlik',
    kod: '9/10',
    ad: 'Etüt, Proje ve Danışmanlık (9/10)',
    pay: 9,
    payda: 10,
    aciklama: 'Etüt, plan-proje, danışmanlık, denetim ve benzeri hizmetler',
    tebligBolumu: 'I/C-2.1.3.2.2',
    gecerlilikBaslangic: '2014-05-01',
    aliciKapsami: 'belirlenmis_alici',
    altSinirUygulanir: true,
    istisnaNotu: 'Yalnızca belirlenmiş alıcılara (kamu kurumları vb.) ifa edildiğinde uygulanır.'
  },
  {
    id: 'makine_bakim_onarim',
    kod: '7/10',
    ad: 'Makine, Teçhizat ve Taşıt Bakım Onarım (7/10)',
    pay: 7,
    payda: 10,
    aciklama: 'Makine, teçhizat, demirbaş ve taşıtlara ait tadil, bakım ve onarım hizmetleri',
    tebligBolumu: 'I/C-2.1.3.2.3',
    gecerlilikBaslangic: '2021-03-01',
    aliciKapsami: 'belirlenmis_alici',
    altSinirUygulanir: true
  },
  {
    id: 'yemek_servis',
    kod: '5/10',
    ad: 'Yemek Servis ve Organizasyon (5/10)',
    pay: 5,
    payda: 10,
    aciklama: 'Yemek servis ve organizasyon hizmetleri',
    tebligBolumu: 'I/C-2.1.3.2.4',
    gecerlilikBaslangic: '2014-05-01',
    aliciKapsami: 'belirlenmis_alici',
    altSinirUygulanir: true
  },
  {
    id: 'isgucu_ozel_guvenlik',
    kod: '9/10',
    ad: 'İşgücü Temin ve Özel Güvenlik (9/10)',
    pay: 9,
    payda: 10,
    aciklama: 'İşgücü temin ve özel güvenlik hizmetleri',
    tebligBolumu: 'I/C-2.1.3.2.5',
    gecerlilikBaslangic: '2014-05-01',
    aliciKapsami: 'tum_kdv_mukellefleri',
    altSinirUygulanir: true
  },
  {
    id: 'temizlik_cevre',
    kod: '9/10',
    ad: 'Temizlik, Çevre ve Bahçe Bakım (9/10)',
    pay: 9,
    payda: 10,
    aciklama: 'Temizlik, çevre ve bahçe bakım hizmetleri',
    tebligBolumu: 'I/C-2.1.3.2.10',
    gecerlilikBaslangic: '2021-03-01',
    aliciKapsami: 'tum_kdv_mukellefleri',
    altSinirUygulanir: true
  },
  {
    id: 'servis_tasimaciligi',
    kod: '5/10',
    ad: 'Personel Servis Taşımacılığı (5/10)',
    pay: 5,
    payda: 10,
    aciklama: 'Servis taşımacılığı hizmetleri',
    tebligBolumu: 'I/C-2.1.3.2.11',
    gecerlilikBaslangic: '2014-05-01',
    aliciKapsami: 'tum_kdv_mukellefleri',
    altSinirUygulanir: true
  },
  {
    id: 'baski_basim',
    kod: '7/10',
    ad: 'Baskı ve Basım Hizmetleri (7/10)',
    pay: 7,
    payda: 10,
    aciklama: 'Her türlü baskı ve basım hizmetleri',
    tebligBolumu: 'I/C-2.1.3.2.12',
    gecerlilikBaslangic: '2021-03-01',
    aliciKapsami: 'belirlenmis_alici',
    altSinirUygulanir: true,
    istisnaNotu: 'Hazır halde satılan ürün ve standart kırtasiye alımları kapsam dışıdır.'
  },
  {
    id: 'tam_tevkifat',
    kod: '10/10',
    ad: 'Tam Tevkifat (10/10)',
    pay: 10,
    payda: 10,
    aciklama: 'KDV’nin tamamının alıcı tarafından kesilerek beyan edilmesi',
    tebligBolumu: 'I/C-2.1.2',
    gecerlilikBaslangic: '2014-05-01',
    aliciKapsami: 'tum_kdv_mukellefleri',
    altSinirUygulanir: false
  }
]

export interface EvaluateKdvTevkifatInput {
  /** Girilen tutar (KDV hariç veya dahil). */
  readonly amount: Money
  /** Girilen tutarın KDV durumu. */
  readonly basis: 'HARIC' | 'DAHIL'
  /** KDV oranı yüzde cinsinden (örn. 0, 1, 10, 20). */
  readonly kdvOrani: number
  /** Katalog kuralı ID'si (örn. 'yapim_isleri', 'temizlik_cevre'). */
  readonly ruleId: string
  /** Alıcı statüsü. Varsayılan: 'belirlenmis_alici' (kamu idaresi / belediye). */
  readonly buyerStatus?: KdvTevkifatBuyerStatus
  /** Fatura / işlem tarihi (YYYY-MM-DD). Verildiğinde 2026/2027 alt sınır kontrolü yapılır. */
  readonly invoiceDate?: string
}

export interface KdvTevkifatEvaluation {
  readonly rule: KdvTevkifatRule
  readonly matrah: Money
  readonly hesaplananKdv: Money
  readonly genelToplam: Money
  readonly thresholdPeriod?: KdvTevkifatThresholdPeriod
  readonly altSinirAsildiMi: boolean
  readonly aliciUygunMu: boolean
  readonly tevkifatUygulanabilirMi: boolean
  readonly tevkifEdilenKdv: Money
  readonly saticiyaOdenecekKdv: Money
  readonly saticiyaOdenecekToplam: Money
  readonly aciklama?: string
}

function isBuyerEligible(
  scope: KdvTevkifatBuyerScope,
  buyerStatus: KdvTevkifatBuyerStatus
): boolean {
  if (scope === 'yok') return false
  if (scope === 'belirlenmis_alici') return buyerStatus === 'belirlenmis_alici'
  return buyerStatus === 'belirlenmis_alici' || buyerStatus === 'kdv_mukellefi'
}

/**
 * KDV hariç/dahil tutarı `Money` hassasiyetinde ayrıştırır ve güncel
 * KDV GUT alıcı statüsü + tarih bazlı alt sınır kurallarına göre tevkifat hesaplar.
 */
export function evaluateKdvTevkifat(input: EvaluateKdvTevkifatInput): KdvTevkifatEvaluation {
  const rule = KDV_TEVKIFAT_CATALOG.find((r) => r.id === input.ruleId)
  if (!rule) {
    throw new RangeError(`Bilinmeyen KDV tevkifat kuralı: "${input.ruleId}"`)
  }

  const buyerStatus = input.buyerStatus ?? 'belirlenmis_alici'
  if (input.amount.isNegative() || input.amount.isZero()) {
    return {
      rule,
      matrah: Money.ZERO,
      hesaplananKdv: Money.ZERO,
      genelToplam: Money.ZERO,
      altSinirAsildiMi: false,
      aliciUygunMu: isBuyerEligible(rule.aliciKapsami, buyerStatus),
      tevkifatUygulanabilirMi: false,
      tevkifEdilenKdv: Money.ZERO,
      saticiyaOdenecekKdv: Money.ZERO,
      saticiyaOdenecekToplam: Money.ZERO
    }
  }

  let matrah: Money
  let hesaplananKdv: Money
  let genelToplam: Money

  if (input.basis === 'HARIC') {
    matrah = input.amount
    hesaplananKdv = input.kdvOrani > 0 ? matrah.mulRate(input.kdvOrani, 100) : Money.ZERO
    genelToplam = matrah.plus(hesaplananKdv)
  } else {
    genelToplam = input.amount
    matrah =
      input.kdvOrani > 0
        ? genelToplam.mulRate(100, 100 + input.kdvOrani)
        : genelToplam
    hesaplananKdv = genelToplam.minus(matrah)
  }

  const aliciUygunMu = isBuyerEligible(rule.aliciKapsami, buyerStatus)
  let thresholdPeriod: KdvTevkifatThresholdPeriod | undefined
  let altSinirAsildiMi = true
  let aciklama: string | undefined

  if (rule.altSinirUygulanir && input.invoiceDate) {
    thresholdPeriod = getKdvTevkifatThresholdPeriod(input.invoiceDate)
    altSinirAsildiMi = genelToplam.compareTo(thresholdPeriod.altSinirKdvDahil) > 0
  }

  let tevkifatUygulanabilirMi = rule.pay > 0 && aliciUygunMu && altSinirAsildiMi

  if (rule.pay === 0) {
    tevkifatUygulanabilirMi = false
    aciklama = 'Tevkifat uygulanmayan işlem.'
  } else if (!aliciUygunMu) {
    aciklama = `Alıcı statüsü (${buyerStatus}) bu kural (${rule.tebligBolumu}) kapsamında tevkifat yükümlüsü değildir.`
  } else if (!altSinirAsildiMi && thresholdPeriod) {
    aciklama = `KDV dahil tutar, ${thresholdPeriod.yil} yılı tevkifat alt sınırını (${thresholdPeriod.altSinirKdvDahil.toTLString()}) aşmadığı için tevkifat uygulanmaz.`
  }

  const tevkifEdilenKdv = tevkifatUygulanabilirMi
    ? hesaplananKdv.mulRate(rule.pay, rule.payda)
    : Money.ZERO
  const saticiyaOdenecekKdv = hesaplananKdv.minus(tevkifEdilenKdv)
  const saticiyaOdenecekToplam = matrah.plus(saticiyaOdenecekKdv)

  return {
    rule,
    matrah,
    hesaplananKdv,
    genelToplam,
    thresholdPeriod,
    altSinirAsildiMi,
    aliciUygunMu,
    tevkifatUygulanabilirMi,
    tevkifEdilenKdv,
    saticiyaOdenecekKdv,
    saticiyaOdenecekToplam,
    aciklama
  }
}
