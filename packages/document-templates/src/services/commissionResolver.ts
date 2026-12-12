import type { CommissionSignatureType } from '@temin360/direct-procurement-core/contracts';
import { normalizeTemplateKey, toCanonicalDocId } from '../constants/template-constants';
import { cleanPersonelName } from '../utils/textHelpers';
import { defineNonEnumerableAliases } from './nonEnumerableAliases';

export type CommissionCategory = 'maliyet' | 'muayene' | 'ihale' | 'unmapped';

/**
 * Sistem genelindeki standart komisyon türleri (`DATA_TeminKomisyon.komisyon_turu`).
 */
export const KOMISYON_TURLERI = {
  PIYASA_FIYAT_ARASTIRMA: 'Piyasa Fiyat Araştırması',
  MUAYENE_VE_KABUL: 'Muayene ve Kabul Komisyonu',
} as const;

/**
 * Sistem genelindeki standart komisyon içi görev tanımları (`DATA_TeminKomisyon.gorev`).
 */
export const KOMISYON_GOREVLERI = {
  HARCAMA_YETKILISI: 'Harcama Yetkilisi',
  SATIN_ALMA_HARCAMA_YETKILISI: 'Satın Alma Harcama Yetkilisi',
  GERCEKLESTIRME_GOREVLISI: 'Gerçekleştirme Görevlisi',
  MUHASEBE_YETKILISI: 'Muhasebe Yetkilisi',
  FIYAT_ARASTIRMA_GOREVLISI: 'Fiyat Araştırma Görevlisi',
  KOMISYON_BASKANI: 'Komisyon Başkanı',
  UYE: 'Üye',
} as const;

export type KomisyonGorevi = (typeof KOMISYON_GOREVLERI)[keyof typeof KOMISYON_GOREVLERI];

/**
 * Komisyon satırları içinden belirtilen komisyon görevine (`KOMISYON_GOREVLERI`) ve
 * istenirse komisyon kategorisine (`'maliyet'` = Piyasa Fiyat Araştırması, `'muayene'` = Muayene & Kabul)
 * uyan üyeyi bulur.
 */
export function findMemberByCommissionRole<T extends Record<string, any>>(
  rows: T[] | null | undefined,
  targetGorev: string,
  targetCategory?: Exclude<CommissionCategory, 'unmapped'>,
): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  const normalizedTarget = targetGorev.trim().toLocaleLowerCase('tr-TR');
  const matchesCategory = (r: T) => {
    if (!targetCategory) return true;
    const kt = String(
      r.komisyon_turu ?? r.komisyon_tur_kodu ?? r.komisyon_turu_adi ?? ''
    ).toLocaleLowerCase('tr-TR');
    return targetCategory === 'maliyet' ? !kt.includes('muayene') : kt.includes('muayene');
  };
  const getDutyText = (r: T) =>
    [r.gorev, r.gorevi, r.gorev_adi, r.rol, r.rol_kodu]
      .filter(Boolean)
      .map((v) => String(v).trim().toLocaleLowerCase('tr-TR'))
      .join(' ');

  return (
    rows.find((r) => matchesCategory(r) && getDutyText(r) === normalizedTarget) ??
    rows.find((r) => matchesCategory(r) && getDutyText(r).includes(normalizedTarget))
  );
}

/**
 * Komisyon tablosundaki `unvan` sütununa yanlışlıkla yazılabilen komisyon içi rol adları.
 * Belgede parantez içinde personelin gerçek kadro unvanı (Tekniker, Memur, Mühendis vb.) gösterilmelidir.
 */
const COMMITTEE_ROLE_ONLY_TITLES = new Set([
  'komisyon başkanı',
  'komisyon baskani',
  'başkan',
  'baskan',
  'üye',
  'uye',
  'asil üye',
  'asil uye',
  'yedek üye',
  'yedek uye',
  'komisyon üyesi',
  'komisyon uyesi',
  'fiyat araştırma görevlisi',
  'fiyat arastirma gorevlisi',
  'piyasa fiyat araştırma görevlisi',
  'piyasa fiyat arastirma gorevlisi',
  'yaklaşık maliyet görevlisi',
  'yaklasik maliyet gorevlisi',
  'muayene kabul başkanı',
  'muayene kabul baskani',
  'muayene kabul görevlisi',
  'muayene kabul gorevlisi',
  'muayene ve kabul komisyon başkanı',
  'muayene ve kabul komisyon baskani',
  'muayene komisyon başkanı',
  'muayene komisyon baskani',
]);

/**
 * Türkçe karakter (İ/I/ı/i) ve çoklu boşluk duyarlı kanonik personel isim anahtarı üretir.
 */
export function normalizePersonelLookupKey(name?: string | null): string {
  const cleaned = cleanPersonelName(name || '').normalize('NFC');
  if (!cleaned) return '';
  return cleaned
    .toLocaleLowerCase('tr-TR')
    .replace(/\u0307/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTurkishAsciiFoldKey(name?: string | null): string {
  const base = normalizePersonelLookupKey(name);
  if (!base) return '';
  return base
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');
}

/**
 * Komisyon satırındaki unvan bilgisini komisyon rol etiketlerinden ("Üye", "Komisyon Başkanı" vb.)
 * arındırır ve gerekiyorsa `TANIM_Personel`'deki gerçek kadro unvanına yedeklenir.
 */
export function sanitizeCommissionMemberUnvan(
  rawUnvan?: string | null,
  fallbackPersonelUnvan?: string | null
): string {
  const candidate = String(rawUnvan || '').trim();
  const fallback = String(fallbackPersonelUnvan || '').trim();

  if (candidate && !COMMITTEE_ROLE_ONLY_TITLES.has(candidate.toLocaleLowerCase('tr-TR'))) {
    return candidate;
  }
  if (fallback && !COMMITTEE_ROLE_ONLY_TITLES.has(fallback.toLocaleLowerCase('tr-TR'))) {
    return fallback;
  }
  return '';
}

/**
 * Verilen şablon anahtarının Muayene ve Kabul Komisyonu / Kabul Tutanağı belgesi olup olmadığını belirler.
 * ("kabul-edilen-teklif" sipariş mektubu olduğu için muayene kapsamına girmez.)
 */
export function isMuayeneOrKabulTemplate(templateId?: string | null): boolean {
  if (!templateId) return false;
  const clean = String(templateId)
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/_/g, '-');
  if (!clean || clean === '__global__' || clean.includes('kabul-edilen-teklif')) {
    return false;
  }
  return (
    clean.includes('muayene') ||
    clean.includes('kabul-komisyonu') ||
    clean.includes('kabul-tutanagi') ||
    clean.includes('gecici-kabul') ||
    clean.includes('kesin-kabul') ||
    clean.startsWith('kik048') ||
    clean.startsWith('kik049') ||
    clean.startsWith('kik050') ||
    clean.startsWith('kik051')
  );
}

/**
 * Harcama Yetkilisi, Gerçekleştirme Görevlisi, Muhasebe Yetkilisi gibi idari/onay makamlarının
 * komisyon görevlisi (Fiyat Araştırma Görevlisi / Muayene Üyesi) listesine sızmasını engeller.
 * Yalnızca üyenin komisyondaki görevini (`gorev` / `gorevi`) denetler; açıkça görevli atanmış
 * personelin kadro unvanı nedeniyle yanlışlıkla elenmesini önler.
 */
export function isAdministrativeNonCommissionRole(
  member: Record<string, any> | null | undefined
): boolean {
  if (!member || typeof member !== 'object') return false;

  const explicitDuty = String(
    member.gorev ?? member.gorevi ?? member.gorev_adi ?? member.komisyonGorevi ?? member.role ?? ''
  )
    .trim()
    .toLocaleLowerCase('tr-TR');

  const checkText = explicitDuty || String(member.unvan ?? '').trim().toLocaleLowerCase('tr-TR');
  if (!checkText) return false;

  return (
    checkText.includes('harcama yetkili') ||
    checkText.includes('satın alma harcama') ||
    checkText.includes('satin alma harcama') ||
    checkText.includes('gerçekleştirme') ||
    checkText.includes('gerceklestirme') ||
    checkText.includes('muhasebe') ||
    checkText.includes('mutemet') ||
    checkText.includes('onaylayan') ||
    checkText.includes('talep eden') ||
    checkText.includes('hazırlayan personel') ||
    checkText.includes('dosyayı hazırlayan')
  );
}

export interface CommissionResolutionInput {
  komisyon_id?: number | string | null;
  komisyon_turu?: string | null;
  komisyon_adi?: string | null;
  gorev?: string | null;
  belge_kapsami?: string | null;
  belgeKapsami?: string | null;
  [key: string]: any;
}

export interface FormattedCommissionMember {
  id?: number | string;
  personelId?: number | string | null;
  adSoyad: string;
  ad_soyad: string;
  unvan: string;
  /** Komisyondaki görevi (Örn: Komisyon Başkanı, Başkan, Üye, Yedek Üye, Fiyat Araştırma Görevlisi) */
  gorev: string;
  gorevi: string;
  komisyonGorevi: string;
  /** Asil / Yedek durumu */
  rol: string;
  asilMi: number;
  asliYedek: 'Asil' | 'Yedek';
  /** Belge rotasındaki imza türü (Paraf | Koordinasyon | İmza) - komisyon görevinden ayrıdır */
  imzaTuru: CommissionSignatureType;
  imza_turu: CommissionSignatureType;
  birimId?: number | string | null;
  birim?: string;
  aktifKatilim?: boolean;
}

export interface CommissionSignatureDistribution {
  /** Islak imza alanında (çoklu imza bloğu) gösterilecek 'İmza' türündeki uygun üyeler */
  wetSignatureMembers: FormattedCommissionMember[];
  /** Rotada 'Paraf' adımına aktarılacak üyeler */
  parafMembers: FormattedCommissionMember[];
  /** Rotada 'Koordinasyon' adımına aktarılacak üyeler */
  koordinasyonMembers: FormattedCommissionMember[];
  /** Yedek üye kuralı gereği bu belgede otomatik imza alanına eklenmeyen yedek üyeler */
  excludedReserveMembers: FormattedCommissionMember[];
  /** Tüm uygun üyeler (İmza + Paraf + Koordinasyon) */
  allEligibleMembers: FormattedCommissionMember[];
  /** Paraf ve Koordinasyon üyelerinin aktarıldığı güncel rota adımları */
  rotaSteps: Array<{
    t: CommissionSignatureType | string;
    a: string;
    u: string;
    gorevi?: string;
    tarih?: string;
    sira?: number;
  }>;
}

/**
 * İmza türünü ('Paraf' | 'Koordinasyon' | 'İmza') normalize eder.
 * Komisyon görevi (Başkan, Üye vb.) ile KARIŞTIRILMAZ; varsayılan değer 'İmza'dır.
 */
export function normalizeSignatureType(raw: unknown): CommissionSignatureType {
  if (typeof raw !== 'string') return 'İmza';
  const clean = raw.trim().toLocaleLowerCase('tr-TR');
  if (clean === 'paraf') return 'Paraf';
  if (clean === 'koordinasyon' || clean === 'koordine') return 'Koordinasyon';
  return 'İmza';
}

/**
 * Bir komisyon üyesinin Yedek Üye olup olmadığını tespit eder.
 */
export function isReserveCommissionMember(member: Record<string, any> | null | undefined): boolean {
  if (!member || typeof member !== 'object') return false;
  if (member.asil_mi === 0 || member.asil_mi === '0' || member.asil_mi === false) return true;
  if (member.asilMi === 0 || member.asilMi === '0' || member.asilMi === false) return true;

  const asliYedek = String(member.asli_yedek ?? member.asliYedek ?? '').trim().toLocaleLowerCase('tr-TR');
  if (asliYedek === 'yedek' || asliYedek === 'yedek üye' || asliYedek === 'yedek uye') return true;

  const rol = String(member.rol ?? '').trim().toLocaleLowerCase('tr-TR');
  if (rol === 'yedek' || rol.includes('yedek')) return true;

  const gorev = String(member.gorev ?? member.gorevi ?? member.gorev_adi ?? member.role ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR');
  if (gorev.includes('yedek')) return true;

  return false;
}

/**
 * Belgenin komisyon görevlendirme / kurulum oluru belgesi olup olmadığını döndürür.
 * Görevlendirme belgelerinde asil ve yedek üyeler kadro tablosunda birlikte yer alabilir;
 * ancak tutanak, karar ve yaklaşık maliyet gibi ıslak imzalı belgelerde yedek üyeler
 * otomatik olarak imza alanına eklenmez.
 */
export function isCommissionAppointmentDocument(
  docInput?: string | string[] | null
): boolean {
  if (!docInput) return false;
  const list = Array.isArray(docInput) ? docInput : [docInput];
  return list.some((raw) => {
    const clean = String(raw || '')
      .trim()
      .toLocaleLowerCase('tr-TR')
      .replace(/_/g, '-');
    return (
      clean.includes('komisyon-gorevlendirme') ||
      clean.includes('muayene-kabul-komisyonu') ||
      clean.includes('fiyat-arastirma-gorevlendirmesi')
    );
  });
}

/**
 * Yedek üyenin ilgili belgede imza/kadro alanına dahil edilip edilmeyeceğini komisyon
 * işleyiş kurallarına göre belirler:
 * - Asil üyeler her zaman dahildir.
 * - Yedek üyeler varsayılan olarak tutanak/karar belgelerinin ıslak imza alanına EKLENMEZ.
 * - Yedek üye yalnızca:
 *   1) Belge bir komisyon görevlendirme oluru ise (`isCommissionAppointmentDocument`), VEYA
 *   2) Üye asil üye yerine açıkça aktif katılımcı (`aktif_katilim` / `aktifKatilim` / `yedek_aktif`) işaretlenmişse, VEYA
 *   3) `options.includeReserves === true` açıkça belirtilmişse dahil edilir.
 */
export function isReserveMemberEligibleForDocument(
  member: Record<string, any> | null | undefined,
  docInput?: string | string[] | null,
  options?: { includeReserves?: boolean }
): boolean {
  if (!member) return false;
  if (!isReserveCommissionMember(member)) return true;
  if (options?.includeReserves === true) return true;
  if (
    member.aktif_katilim === true ||
    member.aktif_katilim === 1 ||
    member.aktifKatilim === true ||
    member.yedek_aktif === 1 ||
    member.yedekAktif === true
  ) {
    return true;
  }
  if (isCommissionAppointmentDocument(docInput)) {
    return true;
  }
  return false;
}

/**
 * Ham komisyon üyesi kaydını (DB veya UI) görev ve imza türünü birbirine karıştırmadan
 * belge şablonlarının ve rotanın kullanacağı standart yapıya dönüştürür.
 */
export function formatCommissionMemberForDocument(
  member: Record<string, any>,
  defaultRole = 'Üye'
): FormattedCommissionMember {
  const rawName = cleanPersonelName(
    String(
      member.resolved_ad_soyad ??
        member.adSoyad ??
        member.ad_soyad ??
        member.name ??
        member.a ??
        ''
    )
  );

  const rawUnvan = String(
    member.vekalet_unvani ||
      member.vekaletUnvani ||
      member.resolved_unvan ||
      member.unvan ||
      member.personel_unvan ||
      member.title ||
      member.u ||
      ''
  ).trim();

  const isReserve = isReserveCommissionMember(member);

  // Komisyon görevi (Başkan, Üye, Yedek Üye vb.) imza türünden (Paraf, Koordinasyon, İmza) tamamen ayrıdır
  const rawGorev = String(
    member.gorevi ||
      member.gorev ||
      member.gorev_adi ||
      member.komisyonGorevi ||
      member.role ||
      ''
  ).trim();

  const cleanGorev =
    rawGorev &&
    rawGorev !== 'Paraf' &&
    rawGorev !== 'Koordinasyon' &&
    rawGorev !== 'İmza'
      ? rawGorev
      : isReserve
        ? 'Yedek Üye'
        : defaultRole;

  const imzaTuru = normalizeSignatureType(
    member.imza_turu ?? member.imzaTuru ?? member.signatureType
  );

  const asilMi = isReserve ? 0 : 1;
  const asliYedek: 'Asil' | 'Yedek' = isReserve ? 'Yedek' : 'Asil';
  const rol = isReserve
    ? 'Yedek Üye'
    : cleanGorev.toLocaleLowerCase('tr-TR').includes('başkan') ||
        cleanGorev.toLocaleLowerCase('tr-TR').includes('baskan')
      ? 'Başkan'
      : 'Üye';

  const formatted = {
    id: member.id ?? member.role_id ?? member.personel_id ?? member.personelId,
    personelId: member.personel_id ?? member.personelId ?? member.id ?? null,
    adSoyad: rawName,
    unvan: rawUnvan,
    gorev: cleanGorev,
    rol,
    asilMi,
    asliYedek,
    imzaTuru,
    birimId: member.birim_id ?? member.birimId ?? member.unitId ?? null,
    birim: member.birim ?? member.birim_adi ?? member.birimAdi ?? member.unitName ?? undefined,
    aktifKatilim: Boolean(
      member.aktif_katilim || member.aktifKatilim || member.yedek_aktif || member.yedekAktif
    ),
  } as FormattedCommissionMember

  // Eski alias'lar JSON'da görünmez ama şablonlar erişebilir.
  return defineNonEnumerableAliases(formatted as unknown as Record<string, unknown>, {
    ad_soyad: 'adSoyad',
    gorevi: 'gorev',
    komisyonGorevi: 'gorev',
    imza_turu: 'imzaTuru'
  }) as unknown as FormattedCommissionMember;
}

/**
 * Komisyon üyelerini işleyiş kurallarına (Asil/Yedek) ve imza türlerine (İmza / Paraf / Koordinasyon)
 * göre ayrıştırır; çoklu ıslak imza listesini ve Paraf/Koordinasyon rota adımlarını üretir.
 *
 * Mimari Kural:
 * - Komisyon üyeliği koordinasyon ile eşitlenmez; varsayılan imza türü 'İmza'dır.
 * - Yalnızca imza türü açıkça 'Paraf' veya 'Koordinasyon' seçilen üyeler rota akışına aktarılır.
 * - Üyenin komisyon görevi (Başkan, Üye vb.) ile imza türü (Paraf, Koordinasyon, İmza) ayrı tutulur.
 */
export function distributeCommissionMembersBySignatureType(
  rawMembers: Record<string, any>[],
  options: {
    docId?: string | string[] | null;
    includeReserves?: boolean;
    defaultRole?: string;
    existingRota?: Array<{
      t?: string;
      a?: string;
      u?: string;
      gorevi?: string;
      tarih?: string;
      sira?: number;
    }>;
    defaultDate?: string;
  } = {}
): CommissionSignatureDistribution {
  const {
    docId,
    includeReserves = false,
    defaultRole = 'Üye',
    existingRota = [],
    defaultDate = '',
  } = options;

  const wetSignatureMembers: FormattedCommissionMember[] = [];
  const parafMembers: FormattedCommissionMember[] = [];
  const koordinasyonMembers: FormattedCommissionMember[] = [];
  const excludedReserveMembers: FormattedCommissionMember[] = [];
  const allEligibleMembers: FormattedCommissionMember[] = [];

  for (let i = 0; i < (rawMembers || []).length; i++) {
    const raw = rawMembers[i];
    if (!raw || typeof raw !== 'object') continue;

    const fallbackRole = i === 0 && rawMembers.length > 1 ? 'Başkan' : defaultRole;
    const formatted = formatCommissionMemberForDocument(raw, fallbackRole);
    if (!formatted.adSoyad) continue;

    const eligible = isReserveMemberEligibleForDocument(raw, docId, {
      includeReserves,
    });

    if (!eligible) {
      excludedReserveMembers.push(formatted);
      continue;
    }

    allEligibleMembers.push(formatted);

    if (formatted.imzaTuru === 'Paraf') {
      parafMembers.push(formatted);
    } else if (formatted.imzaTuru === 'Koordinasyon') {
      koordinasyonMembers.push(formatted);
    } else {
      wetSignatureMembers.push(formatted);
    }
  }

  // Mevcut rota adımlarını koru ve Paraf / Koordinasyon türündeki uygun komisyon üyelerini ekle
  const rotaSteps = Array.isArray(existingRota) ? [...existingRota.map((r) => ({ ...r, t: r.t || 'Paraf', a: r.a || '', u: r.u || '' }))] : [];

  for (const pm of [...parafMembers, ...koordinasyonMembers]) {
    const alreadyExists = rotaSteps.some(
      (r) =>
        String(r.a || '')
          .trim()
          .toLocaleLowerCase('tr-TR') === pm.adSoyad.toLocaleLowerCase('tr-TR') &&
        String(r.t || '')
          .trim()
          .toLocaleLowerCase('tr-TR') === pm.imzaTuru.toLocaleLowerCase('tr-TR')
    );
    if (!alreadyExists) {
      rotaSteps.push({
        t: pm.imzaTuru,
        a: pm.adSoyad,
        u: pm.unvan,
        gorevi: pm.gorevi,
        tarih: defaultDate,
        sira: rotaSteps.length + 1,
      });
    }
  }

  return {
    wetSignatureMembers,
    parafMembers,
    koordinasyonMembers,
    excludedReserveMembers,
    allEligibleMembers,
    rotaSteps,
  };
}

/**
 * Central, type-safe commission category resolver.
 * Replaces scattered includes() and magic numbers with layered precedence:
 * 1. Explicit scope (belge_kapsami / belgeKapsami)
 * 2. Database ID fallback (komisyon_id = 1 -> maliyet, 2 -> muayene)
 * 3. Text classification fallback (komisyon_turu / komisyon_adi / gorev)
 */
export function resolveCommissionCategory(
  input: CommissionResolutionInput | null | undefined
): CommissionCategory {
  if (!input) return 'unmapped';

  // 1. Explicit Scope Precedence
  const rawScope = input.belge_kapsami ?? input.belgeKapsami;
  if (rawScope !== undefined && rawScope !== null) {
    const scope = String(rawScope).trim().toLowerCase();
    if (scope === 'piyasa_arastirma' || scope === 'yaklasik_maliyet') {
      return 'maliyet';
    }
    if (scope === 'muayene_kabul') {
      return 'muayene';
    }
    if (scope === 'ihale_komisyonu' || scope === 'ihale') {
      return 'ihale';
    }
    if (scope === 'gizli' || scope === 'none') {
      return 'unmapped';
    }
  }

  // 2. Tur / Type code precedence (from TANIM_Komisyon.tur or komisyon_tur_kodu)
  const rawTur = input.tur ?? input.komisyon_tur_kodu ?? input.komisyonTuruKodu;
  if (rawTur !== undefined && rawTur !== null && rawTur !== '') {
    const turStr = String(rawTur).trim().toLowerCase();
    if (turStr.includes('yaklasik') || turStr.includes('maliyet') || turStr.includes('fiyat') || turStr.includes('piyasa')) {
      return 'maliyet';
    }
    if (turStr.includes('muayene') || turStr.includes('kabul')) {
      return 'muayene';
    }
    if (turStr.includes('ihale')) {
      return 'ihale';
    }
  }

  // 3. Database ID Precedence:
  // In initial default seeds, komisyon_id = 1 was Yaklasik Maliyet.
  // komisyon_id = 2 was Muayene ONLY if the commission/task text does not explicitly say Yaklasik Maliyet or Fiyat Arastirma.
  // (In many databases, Yaklasik Maliyet was created with id = 2 and Muayene with id = 3).
  const rawId = input.komisyon_id;
  if (rawId !== undefined && rawId !== null && rawId !== '') {
    const numId = Number(rawId);
    if (numId === 1) return 'maliyet';
    if (numId === 2) {
      const text = `${input.komisyon_turu || ''} ${input.komisyon_adi || ''} ${input.komisyon_turu_adi || ''} ${input.gorev || ''} ${input.gorevi || ''}`.toLowerCase();
      if (text.includes('fiyat') || text.includes('maliyet') || text.includes('araştırma') || text.includes('arastirma') || text.includes('piyasa')) {
        return 'maliyet';
      }
      return 'muayene';
    }
  }

  // 4. Normalized Text Classification Fallback
  const textSource = `${input.komisyon_turu || ''} ${input.komisyon_adi || ''} ${input.komisyon_turu_adi || ''} ${input.gorev || ''} ${input.gorevi || ''} ${input.komisyonGorevi || ''}`.trim().toLowerCase();
  if (!textSource) return 'unmapped';

  if (
    textSource.includes('fiyat') ||
    textSource.includes('maliyet') ||
    textSource.includes('araştırma') ||
    textSource.includes('arastirma') ||
    textSource.includes('piyasa')
  ) {
    return 'maliyet';
  }

  if (textSource.includes('muayene') || textSource.includes('kabul')) {
    return 'muayene';
  }

  if (textSource.includes('ihale')) {
    return 'ihale';
  }

  return 'unmapped';
}

/**
 * Incompatible duty / task keywords for Muayene ve Kabul Komisyonu.
 * In Turkish public procurement (4734 sayılı KİK ve ilgili mevzuat), officials with approval,
 * payment realization, accounting, or initial price research duties cannot serve as inspection/acceptance members.
 */
export const INCOMPATIBLE_MUAYENE_TASKS = [
  'fiyat araştırma',
  'fiyat arastirma',
  'harcama yetkili',
  'muhasebe yetkili',
  'gerçekleştirme',
  'gerceklestirme'
] as const;

/**
 * Checks whether a specific task/duty (or commission member record) is legally and operationally
 * eligible to serve on the Muayene ve Kabul Komisyonu.
 *
 * NOTE: This is an independent task suitability policy. It must NOT be merged into
 * commission category resolution (resolveCommissionCategory), which solely determines
 * the type of committee.
 */
export function isTaskEligibleForMuayene(
  taskOrMember: string | CommissionResolutionInput | null | undefined
): boolean {
  if (!taskOrMember) return true;

  const duty =
    typeof taskOrMember === 'string'
      ? taskOrMember
      : String(taskOrMember.gorev || taskOrMember.gorevi || taskOrMember.komisyonGorevi || '');

  if (!duty.trim()) return true;

  const normalized = duty.toLowerCase();
  for (const incompatible of INCOMPATIBLE_MUAYENE_TASKS) {
    if (normalized.includes(incompatible)) {
      return false;
    }
  }
  return true;
}

export interface ResolveDossierCommissionOptions {
  /** Hedef şablon anahtarı (örn. 'piyasa-fiyat-arastirma-gorevlendirmesi', 'muayene-kabul-komisyonu') */
  templateId?: string | null;
  /** Açık kategori zorlaması ('maliyet' -> Piyasa/Yaklaşık Maliyet, 'muayene' -> Muayene & Kabul) */
  targetCategory?: 'maliyet' | 'muayene';
  /** Gerçek kadro unvanı ve birim bilgisini zenginleştirmek için TANIM_Personel listesi */
  personelList?: Array<Record<string, any>>;
  /** Onaylayan / Harcama Yetkilisi adı (komisyon görevlileri listesinden çıkarılır) */
  onaylayanAdi?: string | null;
  /** Yedek üyeleri zorunlu dahil et / hariç tut (varsayılan: görevlendirme olurlarında dahil, tutanaklarda hariç) */
  includeReserves?: boolean;
}

/**
 * TEK MERKEZÎ KOMİSYON ÇÖZÜMLEYİCİSİ (Single Source of Truth)
 *
 * Dosya Kadrosu (`DATA_TeminKomisyon`), Rota Yönetimi Canlı Önizleme, `DocumentPreviewModalV3`
 * (`sourceResolvers`) ve `DefaultDocumentResolver` (`resolveTableArray`) aynı kurallarla
 * bu fonksiyonu çağırır:
 * 1. Piyasa Fiyat Araştırması (`maliyet`) ile Muayene & Kabul (`muayene`) üyelerini kesin olarak ayırır;
 *    Muayene üyeleri Piyasa belgelerine, Piyasa üyeleri Muayene belgelerine ASLA sızmaz.
 * 2. Harcama Yetkilisi, Gerçekleştirme Görevlisi ve Muhasebe Yetkilisi idari rollerini ayıklar.
 * 3. `TANIM_Personel` üzerinden gerçek kadro unvanını (`Tekniker`, `Memur` vb.) çözümler;
 *    `"Üye"`, `"Komisyon Başkanı"`, `"Fiyat Araştırma Görevlisi"` gibi görev adlarını unvan alanına taşımaz.
 * 4. Mükerrer kayıtları `personel_id` ve Türkçe normalize edilmiş `adSoyad` üzerinden tekilleştirir.
 */
export function resolveDossierCommissionForTemplate(
  rawMembers: ReadonlyArray<Record<string, any>> | null | undefined,
  options: ResolveDossierCommissionOptions = {}
): FormattedCommissionMember[] {
  if (!Array.isArray(rawMembers) || rawMembers.length === 0) {
    return [];
  }

  const {
    templateId = null,
    targetCategory,
    personelList = [],
    onaylayanAdi = null,
    includeReserves,
  } = options;

  const effectiveCategory: 'maliyet' | 'muayene' =
    targetCategory ?? (isMuayeneOrKabulTemplate(templateId) ? 'muayene' : 'maliyet');

  // Personel zenginleştirme indeksleri (hem ID hem Türkçe isim anahtarıyla)
  const personelById = new Map<number, Record<string, any>>();
  const personelByName = new Map<string, Record<string, any>>();
  if (Array.isArray(personelList)) {
    for (const p of personelList) {
      if (!p || typeof p !== 'object') continue;
      const pid = Number(p.id);
      if (Number.isFinite(pid) && pid > 0) {
        personelById.set(pid, p);
      }
      const pKey = normalizePersonelLookupKey(p.ad_soyad ?? p.adSoyad ?? p.name);
      if (pKey && !personelByName.has(pKey)) {
        personelByName.set(pKey, p);
      }
    }
  }

  // görünür aday satırlar
  const visibleRows = rawMembers.filter((row) => {
    if (!row || typeof row !== 'object') return false;
    if (
      row.belgede_goster === 0 ||
      row.belgede_goster === '0' ||
      row.belgede_goster === false ||
      row.belgedeGoster === false
    ) {
      return false;
    }
    const scope = String(row.belge_kapsami ?? row.belgeKapsami ?? '').trim().toLowerCase();
    if (scope === 'gizli' || scope === 'none') {
      return false;
    }
    if (templateId && templateId !== '__global__') {
      const cleanTpl = normalizeTemplateKey(templateId);
      const canonicalTpl = toCanonicalDocId(templateId);
      const rawTargets = row.belgeSablonIds ?? row.belge_sablon_ids ?? row.hedef_belgeler ?? row.hedefBelgeler;
      if (rawTargets !== undefined && rawTargets !== null) {
        let parsedTargets: string[] | null = null;
        if (Array.isArray(rawTargets)) {
          parsedTargets = rawTargets.map(String);
        } else if (typeof rawTargets === 'string' && rawTargets.trim() !== '') {
          try {
            const parsed = JSON.parse(rawTargets);
            parsedTargets = Array.isArray(parsed) ? parsed.map(String) : [rawTargets];
          } catch {
            parsedTargets = [rawTargets];
          }
        }
        if (Array.isArray(parsedTargets)) {
          if (parsedTargets.length === 0) return false;
          const isWildcard = parsedTargets.includes('*') || parsedTargets.includes('all');
          if (!isWildcard) {
            const matches = parsedTargets.some((t) => {
              const ct = normalizeTemplateKey(t);
              const can = toCanonicalDocId(t);
              return (
                t === templateId ||
                ct === cleanTpl ||
                can === canonicalTpl ||
                ct === canonicalTpl
              );
            });
            if (!matches) return false;
          }
        }
      }
    }
    return true;
  });

  const hasAnyCategorizedMaliyet = visibleRows.some(
    (r) => resolveCommissionCategory(r) === 'maliyet'
  );

  // Kategori izolasyonu: Muayene <-> Piyasa sızıntısını %100 engelle
  const categoryFiltered = visibleRows.filter((row) => {
    const cat = resolveCommissionCategory(row);
    if (effectiveCategory === 'muayene') {
      return cat === 'muayene';
    }
    if (cat === 'maliyet') {
      return true;
    }
    if (cat === 'muayene' || cat === 'ihale') {
      return false;
    }
    // Yalnızca eski/kategorisiz kayıtlarda hiç 'maliyet' satırı yoksa 'unmapped' kabul edilir
    return !hasAnyCategorizedMaliyet;
  });

  const normalizedOnaylayan = normalizePersonelLookupKey(onaylayanAdi);
  const defaultRole =
    effectiveCategory === 'muayene' ? 'Üye' : 'Fiyat Araştırma Görevlisi';

  const result: FormattedCommissionMember[] = [];
  const seenPersonelIds = new Set<number>();
  const seenNames = new Set<string>();

  for (const row of categoryFiltered) {
    if (isAdministrativeNonCommissionRole(row)) {
      continue;
    }

    const rawPid = Number(row.personel_id ?? row.personelId ?? 0);
    const matchedPersonel =
      (Number.isFinite(rawPid) && rawPid > 0 ? personelById.get(rawPid) : undefined) ||
      personelByName.get(
        normalizePersonelLookupKey(
          row.resolved_ad_soyad ?? row.adSoyad ?? row.ad_soyad ?? row.name ?? row.a
        )
      );

    const candidateName = cleanPersonelName(
      String(
        row.resolved_ad_soyad ??
          row.adSoyad ??
          row.ad_soyad ??
          matchedPersonel?.ad_soyad ??
          matchedPersonel?.adSoyad ??
          row.name ??
          row.a ??
          ''
      )
    );
    const nameKey = normalizePersonelLookupKey(candidateName);
    if (!nameKey) continue;

    // Onaylayan (Harcama Yetkilisi) komisyon üyesi olamaz
    if (normalizedOnaylayan && nameKey === normalizedOnaylayan) {
      continue;
    }

    if (
      !isReserveMemberEligibleForDocument(row, templateId, {
        includeReserves,
      })
    ) {
      continue;
    }

    const effectivePid =
      Number.isFinite(rawPid) && rawPid > 0
        ? rawPid
        : matchedPersonel?.id && Number(matchedPersonel.id) > 0
          ? Number(matchedPersonel.id)
          : null;

    if (effectivePid && seenPersonelIds.has(effectivePid)) {
      continue;
    }
    if (seenNames.has(nameKey)) {
      continue;
    }

    const cleanUnvan = sanitizeCommissionMemberUnvan(
      row.vekalet_unvani ?? row.vekaletUnvani ?? row.resolved_unvan ?? row.unvan,
      matchedPersonel?.unvan ?? row.personel_unvan
    );

    const enrichedRow: Record<string, any> = {
      ...row,
      personel_id: effectivePid ?? row.personel_id ?? null,
      personelId: effectivePid ?? row.personelId ?? null,
      resolved_ad_soyad: candidateName,
      adSoyad: candidateName,
      ad_soyad: candidateName,
      resolved_unvan: cleanUnvan,
      unvan: cleanUnvan,
      vekalet_unvani: row.vekalet_unvani || row.vekaletUnvani ? cleanUnvan : undefined,
      vekaletUnvani: undefined,
      birim_id: row.birim_id ?? row.birimId ?? matchedPersonel?.birim_id ?? null,
      birim: row.resolved_birim ?? row.birim ?? matchedPersonel?.birim ?? undefined,
    };

    const formatted = formatCommissionMemberForDocument(enrichedRow, defaultRole);
    formatted.unvan = cleanUnvan;

    if (effectivePid) {
      seenPersonelIds.add(effectivePid);
    }
    seenNames.add(nameKey);
    result.push(formatted);
  }

  return result;
}

/**
 * Şablon hook'larında (Yaklaşık Maliyet, Piyasa Araştırma Tutanağı vb.) komisyon dizisindeki
 * her üyenin unvanını canlı `TANIM_Personel` havuzuyla zenginleştirir ve rol etiketlerini ayıklar.
 */
export function enrichCommissionMembersFromPersonel<T extends Record<string, any>>(
  members: ReadonlyArray<T> | null | undefined,
  personelList: ReadonlyArray<Record<string, any>> | null | undefined
): T[] {
  if (!Array.isArray(members) || members.length === 0) return [];

  const personelById = new Map<number, Record<string, any>>();
  const personelByName = new Map<string, Record<string, any>>();
  const personelByAsciiName = new Map<string, Record<string, any>>();

  if (Array.isArray(personelList)) {
    for (const p of personelList) {
      if (!p || typeof p !== 'object') continue;
      const pid = Number(p.id ?? p.personelId ?? p.personel_id);
      if (Number.isFinite(pid) && pid > 0 && !personelById.has(pid)) {
        personelById.set(pid, p);
      }
      const rawName = p.ad_soyad ?? p.adSoyad ?? p.name ?? p.ad;
      const pKey = normalizePersonelLookupKey(rawName);
      if (pKey && !personelByName.has(pKey)) {
        personelByName.set(pKey, p);
      }
      const asciiKey = toTurkishAsciiFoldKey(rawName);
      if (asciiKey && !personelByAsciiName.has(asciiKey)) {
        personelByAsciiName.set(asciiKey, p);
      }
    }
  }

  return members.map((m) => {
    if (!m || typeof m !== 'object') return m;
    const adSoyad = cleanPersonelName(String(m.adSoyad ?? m.ad_soyad ?? m.resolved_ad_soyad ?? m.ad ?? ''));
    const pid = Number(m.personel_id ?? m.personelId ?? m.id ?? 0);
    const matched =
      (Number.isFinite(pid) && pid > 0 ? personelById.get(pid) : undefined) ||
      personelByName.get(normalizePersonelLookupKey(adSoyad)) ||
      personelByAsciiName.get(toTurkishAsciiFoldKey(adSoyad));

    const rawUnvan = m.vekalet_unvani ?? m.vekaletUnvani ?? m.resolved_unvan ?? m.unvan ?? m.personel_unvan;
    const fallbackUnvan = matched?.unvan ?? matched?.gorev;
    const cleanUnvan = sanitizeCommissionMemberUnvan(rawUnvan, fallbackUnvan);

    return {
      ...m,
      ...(matched?.id && !(m.personelId || m.personel_id) ? { personelId: matched.id, personel_id: matched.id } : {}),
      ...(adSoyad ? { adSoyad, ad_soyad: adSoyad } : {}),
      unvan: cleanUnvan,
    };
  });
}

/**
 * Farklı kaynaklardan (params, data, TemplateEditContext, window.__activePersonelListesi)
 * gelen personel havuzunu tek noktadan çözer.
 */
export function resolvePersonelPool(
  ...pools: Array<ReadonlyArray<Record<string, any>> | null | undefined>
): Record<string, any>[] {
  for (const pool of pools) {
    if (Array.isArray(pool) && pool.length > 0) {
      return [...pool];
    }
  }
  if (typeof window !== 'undefined' && Array.isArray((window as any).__activePersonelListesi)) {
    return (window as any).__activePersonelListesi;
  }
  return [];
}

export interface NormalizedCommissionItem {
  adSoyad: string;
  unvan: string;
  gorevi: string;
  pozisyonu?: string;
}

/**
 * Komisyon üye listesini tekilleştirir, opsiyonel dışlama filtresinden geçirir ve
 * `{ adSoyad, unvan, gorevi, pozisyonu }` standart yapısına normalize eder.
 */
export function normalizeCommissionMemberList(
  rawList: ReadonlyArray<any> | null | undefined,
  options?: {
    isExcluded?: (member: any) => boolean;
    defaultGorev?: string;
    personelPool?: ReadonlyArray<Record<string, any>> | null;
  }
): NormalizedCommissionItem[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  const defaultGorev = options?.defaultGorev ?? KOMISYON_GOREVLERI.UYE;
  const seen = new Set<string>();
  const normalized: NormalizedCommissionItem[] = [];

  for (const raw of rawList) {
    if (options?.isExcluded?.(raw)) continue;
    if (typeof raw === 'string') {
      const adSoyad = raw.trim();
      const key = normalizePersonelLookupKey(adSoyad);
      if (!adSoyad || !key || seen.has(key)) continue;
      seen.add(key);
      normalized.push({ adSoyad, unvan: '', gorevi: defaultGorev });
      continue;
    }
    if (!raw || typeof raw !== 'object') continue;
    const adSoyad = String(raw.adSoyad || raw.ad_soyad || raw.adi || raw.ad || '').trim();
    const key = normalizePersonelLookupKey(adSoyad);
    if (!adSoyad || !key || seen.has(key)) continue;
    seen.add(key);
    const unvan = String(raw.unvan || raw.unvani || '').trim();
    normalized.push({
      adSoyad,
      unvan,
      gorevi: String(raw.gorevi || raw.gorev || defaultGorev).trim(),
      pozisyonu: String(raw.pozisyonu || unvan).trim(),
    });
  }

  if (options?.personelPool && options.personelPool.length > 0) {
    return enrichCommissionMembersFromPersonel(normalized, options.personelPool);
  }
  return normalized;
}
