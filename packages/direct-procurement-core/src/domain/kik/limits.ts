import { Money } from '../money';

/**
 * 4734 sayılı Kamu İhale Kanunu uyarınca idare tipi.
 * 'buyuksehir': Büyükşehir belediye sınırları içindeki idareler.
 * 'diger': Büyükşehir belediye sınırları dışındaki idareler.
 */
export type AuthorityType = 'buyuksehir' | 'diger';

/**
 * 4734 sayılı Kamu İhale Kanunu Madde 22 doğrudan temin alt bentleri.
 * Parasal limit yalnızca '22/d' bendinde uygulanır.
 */
export type DirectProcurementSubClause = '22/a' | '22/b' | '22/c' | '22/d';

/**
 * Kamu İhale Kurumu (KİK) Tebliği ile belirlenen yıllık parasal limit dönemi.
 * Limitler takvim yılına değil, 1 Şubat – 31 Ocak dönemine göre geçerlidir (4734 Sayılı Kanun md. 67).
 */
export interface KikLimitPeriod {
  /** Tebliğin ait olduğu bütçe / tebliğ yılı (örn. 2026/1 Tebliği için 2026). */
  readonly butceYili: number;
  /** Dönem başlangıç tarihi (ISO biçimi YYYY-MM-DD, dahil). */
  readonly baslangic: string;
  /** Dönem bitiş tarihi (ISO biçimi YYYY-MM-DD, dahil). */
  readonly bitis: string;
  /** Limit rakamının yayımlandığı Resmî Gazete Tebliğ referansı (RG tarih/sayı). */
  readonly kaynak: string;
  /** 4734 Sayılı Kanun Md. 22/d doğrudan temin parasal limitleri. */
  readonly md22d: { readonly buyuksehir: Money; readonly diger: Money };
  /** 4734 Sayılı Kanun Md. 21/f pazarlık usulü parasal limiti. */
  readonly md21f: Money;
}

/**
 * KİK limit dönemi çözümleme girdisi.
 * Dosya tarihi verilmişse 1 Şubat – 31 Ocak kuralına göre tarih üzerinden eşleştirilir;
 * dosya tarihi verilmemişse bütçe yılı (`butceYili`) ile doğrudan eşleştirme yapılır.
 */
export interface KikLimitLookupInput {
  /** Dosya tarihi (ISO formatında YYYY-MM-DD, isteğe bağlı). */
  readonly dosyaTarihi?: string | null;
  /** Bütçe yılı (örn. 2026, isteğe bağlı). */
  readonly butceYili?: number | null;
}

/**
 * Doğrudan temin alt bendine göre parasal limit sorgu girdisi.
 */
export interface DirectProcurementLimitInput extends KikLimitLookupInput {
  /** Doğrudan temin alt bendi ('22/a', '22/b', '22/c' veya '22/d'). */
  readonly bent: DirectProcurementSubClause;
  /** 22/d bendinde zorunlu idare tipi ('buyuksehir' | 'diger'). */
  readonly idare?: AuthorityType;
}

/**
 * Resmî Gazete Tebliğleri ile doğrulanmış KİK parasal limit dönemleri listesi.
 */
export const KIK_LIMIT_PERIODS: readonly KikLimitPeriod[] = [
  {
    butceYili: 2025,
    baslangic: '2025-02-01',
    bitis: '2026-01-31',
    kaynak: '2025/1 sayılı Kamu İhale Tebliği, RG 24.01.2025 / 32792',
    md22d: { buyuksehir: Money.fromTL('800366'), diger: Money.fromTL('266618') },
    md21f: Money.fromTL('2668214'),
  },
  {
    butceYili: 2026,
    baslangic: '2026-02-01',
    bitis: '2027-01-31',
    kaynak: '2026/1 sayılı Kamu İhale Tebliği, RG 22.01.2026 / 33145',
    md22d: { buyuksehir: Money.fromTL('1021827'), diger: Money.fromTL('340391') },
    md21f: Money.fromTL('3406508'),
  },
];

const ISO_TARIH = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidIsoDate(s: string): boolean {
  const m = ISO_TARIH.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/**
 * Dosya tarihi ve/veya bütçe yılına göre geçerli KİK parasal limit dönemini çözümler.
 * - `dosyaTarihi` verilmişse 4734 md. 67 uyarınca 1 Şubat – 31 Ocak dönemine göre eşleştirir.
 * - `dosyaTarihi` verilmemişse `butceYili` alanı ile doğrudan eşleştirme yapar.
 */
export function getKikLimitPeriod(
  input: KikLimitLookupInput,
  donemler: readonly KikLimitPeriod[] = KIK_LIMIT_PERIODS,
): KikLimitPeriod {
  const rawDate = input.dosyaTarihi?.trim();
  if (rawDate) {
    if (!isValidIsoDate(rawDate)) {
      throw new RangeError(`Geçersiz ISO tarih (YYYY-MM-DD bekleniyor): "${rawDate}"`);
    }
    const bulunan = donemler.find((d) => rawDate >= d.baslangic && rawDate <= d.bitis);
    if (!bulunan) {
      throw new RangeError(
        `${rawDate} için tanımlı KİK limit dönemi yok. Yeni Tebliğ rakamlarını KIK_LIMIT_PERIODS listesine ekleyin.`,
      );
    }
    return bulunan;
  }

  if (input.butceYili !== undefined && input.butceYili !== null) {
    if (!Number.isInteger(input.butceYili)) {
      throw new RangeError(`Geçersiz bütçe yılı: "${String(input.butceYili)}"`);
    }
    const bulunan = donemler.find((d) => d.butceYili === input.butceYili);
    if (!bulunan) {
      throw new RangeError(
        `${input.butceYili} bütçe yılı için tanımlı KİK limit dönemi yok. Yeni Tebliğ rakamlarını KIK_LIMIT_PERIODS listesine ekleyin.`,
      );
    }
    return bulunan;
  }

  throw new RangeError('KİK limit dönemi eşleştirmesi için dosyaTarihi veya butceYili zorunludur.');
}

/**
 * Doğrudan temin alt bendine (22/a, 22/b, 22/c, 22/d), dosya tarihine ve/veya bütçe yılına göre
 * parasal limiti döndürür.
 * - 22/a, 22/b ve 22/c bentlerinde parasal limit uygulanmadığı için `null` döner.
 * - 22/d bendinde `idare` ('buyuksehir' | 'diger') tipine göre ilgili dönemin limiti döner.
 */
export function getDirectProcurementLimit(
  input: DirectProcurementLimitInput,
  donemler: readonly KikLimitPeriod[] = KIK_LIMIT_PERIODS,
): Money | null {
  const donem = getKikLimitPeriod(input, donemler);
  if (input.bent === '22/d') {
    if (!input.idare) {
      throw new RangeError(
        "22/d parasal limiti için idare tipi ('buyuksehir' | 'diger') zorunludur.",
      );
    }
    return donem.md22d[input.idare];
  }
  return null;
}

/**
 * Verilen işlem tarihine karşılık gelen geçerli KİK parasal limit dönemini döndürür.
 * @param isoTarih - İşlem tarihi (ISO formatında YYYY-MM-DD).
 * @param donemler - Limit dönemleri dizisi (varsayılan: KIK_LIMIT_DONEMLERI).
 * @returns Verilen tarihte geçerli KikLimitDonemi nesnesi.
 * @throws {RangeError} Tarih biçimi geçersizse veya tanımlı bir limit dönemine düşmüyorsa fırlatılır.
 */
export function getKikLimitForDate(
  isoTarih: string,
  donemler: readonly KikLimitPeriod[] = KIK_LIMIT_PERIODS,
): KikLimitPeriod {
  return getKikLimitPeriod({ dosyaTarihi: isoTarih }, donemler);
}

/**
 * Belirtilen tarih ve idare tipine ait 4734 Sayılı Kanun Md. 22/d doğrudan temin parasal limitini döndürür.
 * @param isoTarih - İşlem tarihi (ISO formatında YYYY-MM-DD).
 * @param idare - İdare tipi ('buyuksehir' veya 'diger').
 * @returns İlgili dönem ve idare tipine ait doğrudan temin limiti.
 */
export function getMd22dLimit(isoTarih: string, idare: AuthorityType): Money {
  return getKikLimitForDate(isoTarih).md22d[idare];
}

/**
 * Belirtilen tarihe ait 4734 Sayılı Kanun Md. 21/f pazarlık usulü alım parasal limitini döndürür.
 * @param isoTarih - İşlem tarihi (ISO formatında YYYY-MM-DD).
 * @returns İlgili döneme ait pazarlık usulü alım limiti.
 */
export function getMd21fLimit(isoTarih: string): Money {
  return getKikLimitForDate(isoTarih).md21f;
}

