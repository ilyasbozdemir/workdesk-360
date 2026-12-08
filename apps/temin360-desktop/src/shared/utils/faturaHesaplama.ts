import Decimal from 'decimal.js'

/**
 * GİB e-Fatura / Resmî Muhasebe Yuvarlama Standardı:
 * 40 hane iç hassasiyet, satır bazında ROUND_HALF_UP (yarım yukarı) 2 ondalık.
 */
export const FaturaDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP
})

export const SIRA_UZUNLUK = 9

export const r2 = (x: Decimal.Value): Decimal =>
  new FaturaDecimal(x).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)

export interface FaturaSatirInput {
  miktar: Decimal.Value
  birimFiyat: Decimal.Value
  iskonto?: Decimal.Value
  kdvOrani: Decimal.Value
}

export interface FaturaSatirSonuc {
  tutar: Decimal
  kdv: Decimal
  toplam: Decimal
}

export interface FaturaToplamSonuc {
  satirlar: FaturaSatirSonuc[]
  matrah: Decimal
  kdv: Decimal
  genelToplam: Decimal
}

export function hesaplaSatir({
  miktar,
  birimFiyat,
  iskonto = '0',
  kdvOrani
}: FaturaSatirInput): FaturaSatirSonuc {
  const brut = new FaturaDecimal(miktar).mul(birimFiyat)
  const tutar = r2(brut.minus(iskonto))
  const kdv = r2(tutar.mul(kdvOrani).div(100))
  return { tutar, kdv, toplam: tutar.plus(kdv) }
}

export function hesaplaFatura(satirlar: FaturaSatirInput[]): FaturaToplamSonuc {
  const hesaplar = satirlar.map(hesaplaSatir)
  const sum = (key: keyof FaturaSatirSonuc): Decimal =>
    hesaplar.reduce((a, s) => a.plus(s[key]), new FaturaDecimal(0))
  return {
    satirlar: hesaplar,
    matrah: sum('tutar'),
    kdv: sum('kdv'),
    genelToplam: sum('toplam')
  }
}

export function faturaNoOlustur(onek: string, yil: string | number, sira: string | number): string {
  const temizOnek = String(onek ?? '')
    .trim()
    .toUpperCase()
  const temizYil = String(yil ?? '').trim()
  const temizSira = String(sira ?? '').trim()

  if (!/^[A-Z0-9]{3}$/.test(temizOnek)) {
    throw new Error('Önek / Seri kodu 3 karakter olmalıdır (örn. ACA).')
  }
  if (!/^\d{4}$/.test(temizYil)) {
    throw new Error('Yıl 4 haneli olmalıdır.')
  }
  if (!/^\d+$/.test(temizSira)) {
    throw new Error('Sıra numarası sadece rakam olmalıdır.')
  }
  if (temizSira.length > SIRA_UZUNLUK) {
    throw new Error('Sıra numarası en fazla 9 hane olabilir.')
  }

  const siraStr = temizSira.padStart(SIRA_UZUNLUK, '0')
  return `${temizOnek}${temizYil}${siraStr}`
}

export function parseFaturaNoParts(faturaNo: string | null | undefined): {
  seri: string
  yil: string
  sira: string
} {
  const clean = String(faturaNo ?? '')
    .trim()
    .replace(/[\s\-/.\\_]+/g, '')
    .toUpperCase()
  const match = clean.match(/^([A-Z0-9]{3})(\d{4})(\d{1,9})$/)
  if (match) {
    return {
      seri: match[1],
      yil: match[2],
      sira: match[3].padStart(SIRA_UZUNLUK, '0')
    }
  }
  return { seri: '', yil: '', sira: '' }
}

export interface FirmaFaturaSeri {
  kod: string
  varsayilan: boolean
  aktif: boolean
}
