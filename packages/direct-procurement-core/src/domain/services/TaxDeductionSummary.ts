import { Money } from "../money";
import { perMilleToFraction } from "../numeric";

/** 488 S.K. Ekli (1) Sayılı Tablo varsayılan damga vergisi binde oranı (‰ 9,48). */
export const DEFAULT_DAMGA_VERGISI_BINDE = 9.48;

/** 488 S.K. Ekli (1) Sayılı Tablo II/2 varsayılan ihale karar pulu binde oranı (‰ 5,69). */
export const DEFAULT_KARAR_PULU_BINDE = 5.69;

/**
 * Vergi, karar pulu ve KDV tevkifatı hesabı girdi parametreleri.
 * Tüm parasal hesaplamalar `Money` (bigint kuruş) ve `ROUND_HALF_UP` (yariYukari) ile yapılır.
 */
export interface TaxDeductionInput {
  /** KDV hariç matrah (Money, kuruş hassasiyetinde). */
  matrah: Money;
  /** KDV oranı yüzde cinsinden (örn: 0, 1, 10, 20). */
  kdvOrani: number;
  /** KDV tevkifat payı (/10 üzerinden: 0, 2, 5, 7, 9). */
  tevkifatPay: number;
  /** Ödeme emri / fatura damga vergisi uygulansın mı (488 S.K. IV/1-a). */
  odemeDamgaVergisiUygula: boolean;
  /** Sözleşme damga vergisi uygulansın mı (488 S.K. I/A-1). */
  sozlesmeDamgaVergisiUygula?: boolean;
  /** İhale komisyonu karar pulu uygulansın mı (488 S.K. II/2). */
  kararPuluUygula: boolean;
  /** Damga vergisi binde oranı (varsayılan: 9.48). */
  damgaVergisiBinde?: number;
  /** Karar pulu binde oranı (varsayılan: 5.69). */
  kararPuluBinde?: number;
}

/**
 * `Money` tabanlı kesin vergi, kesinti ve net ödenecek tutar özeti.
 */
export interface TaxDeductionSummary {
  matrah: Money;
  kdv: Money;
  brut: Money;
  tevkifEdilenKdv: Money;
  yukleniciyeOdenenKdv: Money;
  odemeDamgaVergisi: Money;
  sozlesmeDamgaVergisi: Money;
  toplamDamgaVergisi: Money;
  kararPulu: Money;
  toplamKesinti: Money;
  netOdenecek: Money;
  /** Muhasebe kontrolü: Brüt toplam (Borç). */
  toplamBorc: Money;
  /** Muhasebe kontrolü: Damga + Karar Pulu + Tevkifat + Net (Alacak). */
  toplamAlacak: Money;
  /** Borç === Alacak ise true. */
  dengeliMi: boolean;
}

/**
 * Türkçe biçimli TL metnini (örn. "150.798,33" veya "45000") kayıpsız `Money` nesnesine çevirir.
 * Geçersiz / boş girdilerde `Money.ZERO` döner.
 */
export function parseTurkishMoney(value: string | number): Money {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return Money.ZERO;
    return Money.fromDecimal(value, "yariYukari");
  }
  const raw = value.trim();
  if (!raw) return Money.ZERO;
  const normalized = raw.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Money.ZERO;
  return Money.fromDecimal(normalized, "yariYukari");
}

/**
 * KDV, tevkifat, ödeme/sözleşme damga vergisi ve karar pulunu
 * IEEE-754 float hatası olmadan `Money` (bigint kuruş, ROUND_HALF_UP) ile hesaplar.
 */
export function calculateTaxDeductionSummary(
  input: TaxDeductionInput,
): TaxDeductionSummary {
  const {
    matrah,
    kdvOrani,
    tevkifatPay,
    odemeDamgaVergisiUygula,
    sozlesmeDamgaVergisiUygula = false,
    kararPuluUygula,
    damgaVergisiBinde = DEFAULT_DAMGA_VERGISI_BINDE,
    kararPuluBinde = DEFAULT_KARAR_PULU_BINDE,
  } = input;

  const dvFrac = perMilleToFraction(damgaVergisiBinde);
  const kpFrac = perMilleToFraction(kararPuluBinde);

  const kdv = kdvOrani > 0 ? matrah.mulRate(kdvOrani, 100) : Money.ZERO;
  const brut = matrah.plus(kdv);

  const tevkifEdilenKdv =
    tevkifatPay > 0 ? kdv.mulRate(tevkifatPay, 10) : Money.ZERO;
  const yukleniciyeOdenenKdv = kdv.minus(tevkifEdilenKdv);

  const odemeDamgaVergisi = odemeDamgaVergisiUygula
    ? matrah.mulRate(dvFrac.pay, dvFrac.payda)
    : Money.ZERO;
  const sozlesmeDamgaVergisi = sozlesmeDamgaVergisiUygula
    ? matrah.mulRate(dvFrac.pay, dvFrac.payda)
    : Money.ZERO;
  const toplamDamgaVergisi = odemeDamgaVergisi.plus(sozlesmeDamgaVergisi);

  const kararPulu = kararPuluUygula
    ? matrah.mulRate(kpFrac.pay, kpFrac.payda)
    : Money.ZERO;

  const toplamKesinti = toplamDamgaVergisi
    .plus(kararPulu)
    .plus(tevkifEdilenKdv);
  const netOdenecek = brut.minus(toplamKesinti);

  const toplamBorc = brut;
  const toplamAlacak = toplamDamgaVergisi
    .plus(kararPulu)
    .plus(tevkifEdilenKdv)
    .plus(netOdenecek);

  return {
    matrah,
    kdv,
    brut,
    tevkifEdilenKdv,
    yukleniciyeOdenenKdv,
    odemeDamgaVergisi,
    sozlesmeDamgaVergisi,
    toplamDamgaVergisi,
    kararPulu,
    toplamKesinti,
    netOdenecek,
    toplamBorc,
    toplamAlacak,
    dengeliMi: toplamBorc.equals(toplamAlacak),
  };
}
