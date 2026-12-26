import type {
  DocumentDataLayers,
  DocumentLookupBundle,
  DocumentRuntimeState,
  DogrudanTeminDocumentV2,
  MasterDataBundle,
  NormalizedAlimTuru,
  NormalizedCommissionMember,
} from "../types/normalizedDocument";
import {
  buildFirmTargetFields,
  extractFirmId,
  findFirmRecord,
} from "./firmTargetResolver";

const MASTER_AND_UI_KEYS = new Set([
  "personelListesi",
  "firmaListesi",
  "birimListesi",
  "templateOptions",
  "previewContainerRef",
  "resolvedRoute",
  "setFormData",
  "onSelectTemplate",
  "ActiveComponent",
  // Ağır binary master görseller (master.kurum üzerinden çözülür, Record'a yazılmaz)
  "solLogo",
  "sagLogo",
]);

/**
 * Komisyon tekrarlarını tek fiyatKomisyonu / muayeneKomisyonu anahtarına indirmek için
 * depolama sırasında Record'dan temizlenecek eski / türetilmiş alias anahtarları.
 */
const DUPLICATE_COMMISSION_ALIAS_KEYS = new Set([
  "gorevlendirilenler",
  "dagitimListesi",
  "fiyatArastirmaGorevlileri",
  "komisyon",
  "komisyonUyeleri",
  "gorevliler",
  "piyasaKomisyonu",
  "uyeler",
  "_liveFiyatKomisyonu",
  "_liveMuayeneKomisyonu",
  "_liveCommissionOfficers",
]);

/**
 * Yalnızca çalışma zamanına (Runtime) ait iç bayraklar — Record katmanına yazılmaz.
 */
const RUNTIME_FLAG_KEYS = new Set([
  "_hasSavedSnapshot",
  "_isBaseDefaultAntet",
  "_hasLiveDossierCommission",
  "_kurumIciManualOverride",
]);

const FORM_LAYER_KEYS = new Set([
  "butceYili",
  "dosyaTarihi",
  "konu",
  "isAdi",
  "tarih",
  "onayTarihi",
  "gerekce",
  "ihtiyacYeri",
  "notlar",
  "aciklama",
  "teslimSuresi",
  "teslimYeri",
  "harcamaYetkilisiAdi",
  "harcamaYetkilisiUnvan",
  "hazirlayanPersonelAdi",
  "hazirlayanPersonelUnvan",
  "talepEdenPersonelAdi",
  "talepEdenPersonelUnvan",
  "onaylayanPersonelAdi",
  "onaylayanPersonelUnvan",
  "onaylayanId",
  "hazirlayanId",
  "talepEdenId",
  "gerceklestirmeGorevlisiId",
  "muhasebeYetkilisiId",
  "teklifEdenId",
  "firmaId",
  "firmaUnvani",
  "sayinIlgili",
  "firmaAdresi",
  "firmaSehir",
]);

/**
 * Kanonik anahtar zaten aynı değeri taşırken tekrar eden eşanlamlı (alias) anahtarlar.
 * Kayıt ve debug JSON'unda tekrar eden alanları tekilleştirmek için kullanılır.
 */
const REDUNDANT_ALIAS_PAIRS: ReadonlyArray<readonly [alias: string, canonical: string]> = [
  ["sunulacakMakam", "sunulacakMakamAdi"],
  ["evrakNo", "evrakSayisi"],
  ["sayisi", "dosyaNo"],
  ["baskanAdi", "onaylayanPersonelAdi"],
  ["onaylayan", "onaylayanPersonelAdi"],
  ["harcamaYetkilisiAdi", "onaylayanPersonelAdi"],
  ["harcamaYetkilisiUnvan", "onaylayanPersonelUnvan"],
  ["hazirlayan", "hazirlayanPersonelAdi"],
  ["hazirlayanPersonel", "hazirlayanPersonelAdi"],
  ["sunulacakKurumAdi", "kurumAdi"],
  ["onayaSunulanTarih", "tarih"],
  ["belgeTarihi", "tarih"],
  ["olurTarihi", "onayTarihi"],
  ["muhasebeYetkilisi", "muhasebeYetkilisiAdi"],
  ["harcamaBirimi", "kurumAdi"],
  ["birimAdi", "kurumAdi"],
];

/**
 * Çift/bozuk JSON serileştirmeden kaynaklanan `""`, `[]`, `["[]"]`, `"\"\""`, `"null"` gibi
 * çöp metinleri özyinelemeli olarak ayıklayıp gerçek düz metni döner.
 */
export function sanitizeCorruptSerializedString(raw: unknown, depth = 0): string {
  if (raw === null || raw === undefined || depth > 5) return "";
  if (Array.isArray(raw)) {
    const parts = raw
      .map((item) => sanitizeCorruptSerializedString(item, depth + 1))
      .filter(Boolean);
    return parts.join(" ").trim();
  }
  const trimmed = String(raw).trim();
  if (
    !trimmed ||
    trimmed === '""' ||
    trimmed === "''" ||
    trimmed === "[]" ||
    trimmed === "{}" ||
    trimmed === "null" ||
    trimmed === "undefined"
  ) {
    return "";
  }
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed === null || parsed === undefined) return "";
      if (typeof parsed === "string" || Array.isArray(parsed)) {
        return sanitizeCorruptSerializedString(parsed, depth + 1);
      }
    } catch {
      // geçerli düz metin olarak bırak
    }
  }
  return trimmed;
}

/**
 * kurumUst ve antetSatirlari alanlarını her zaman temiz string[] dizisine dönüştürür;
 * `["[]"]`, `["\"\""]`, `""` gibi bozuk serileşmiş öğeleri ayıklar.
 */
export function normalizeKurumUst(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const out: string[] = [];
    for (const item of raw) {
      if (typeof item === "string" && item.trim().startsWith("[")) {
        out.push(...normalizeKurumUst(item));
      } else {
        const cleaned = sanitizeCorruptSerializedString(item);
        if (cleaned) out.push(cleaned);
      }
    }
    return out;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return normalizeKurumUst(parsed);
        }
      } catch {
        // düz metin olarak devam et
      }
    }
    return trimmed
      .split(/\r?\n/)
      .map((s) => sanitizeCorruptSerializedString(s))
      .filter(Boolean);
  }
  return [];
}

export function normalizeAlimTuruCode(raw: unknown): NormalizedAlimTuru {
  const s = String(raw ?? "").toLocaleLowerCase("tr-TR").trim();
  if (s.includes("danışman") || s.includes("danisman")) return "danismanlik";
  if (s.includes("yapım") || s.includes("yapim") || s.includes("inşaat")) {
    return "yapim";
  }
  if (s.includes("hizmet")) return "hizmet";
  return "mal";
}

function normalizeCommissionArray(raw: unknown): NormalizedCommissionMember[] {
  if (!Array.isArray(raw)) return [];
  const list: NormalizedCommissionMember[] = [];
  for (const m of raw as Array<Record<string, unknown> | null | undefined>) {
    if (!m || typeof m !== "object") continue;
    // Yalnızca gerçek personelId/personel_id kullan; komisyon satırının kendi id'si
    // (DATA_TeminKomisyon.id) TANIM_Personel.id sanılıp adSoyad/unvan silinmemelidir.
    const pid = Number(m.personelId ?? m.personel_id ?? 0);
    const safePid = Number.isFinite(pid) && pid > 0 ? pid : 0;
    const rawRol = String(m.rol ?? m.gorevi ?? m.gorev ?? m.role ?? "Üye").trim();
    const rol = rawRol.toLocaleLowerCase("tr-TR").includes("başkan") ||
        rawRol.toLocaleLowerCase("tr-TR").includes("baskan")
      ? "Başkan"
      : rawRol || "Üye";
    const baseMember: NormalizedCommissionMember = {
      personelId: safePid,
      rol,
      asil: m.asil !== false,
      imzaTuru: String(m.imzaTuru ?? m.imza_turu ?? "İmza"),
      aktifKatilim: m.aktifKatilim !== false && m.aktif_katilim !== 0,
    };
    // Master personelId yoksa (elle girilmiş/serbest görevli), ad/unvan bilgisini kaybetme
    if (safePid === 0) {
      const name = String(m.adSoyad ?? m.ad_soyad ?? m.name ?? "").trim();
      const title = String(m.unvan ?? m.unvani ?? "").trim();
      const extra = baseMember as NormalizedCommissionMember & Record<string, unknown>;
      if (name) {
        extra.adSoyad = name;
        extra.ad_soyad = name;
      }
      if (title) extra.unvan = title;
    }
    list.push(baseMember);
  }
  return list;
}

/**
 * Belge verisini kaydedilmeden önce master veri listelerinden, ağır binary logolardan,
 * tekrarlı komisyon alias'larından, UI/runtime nesnelerinden ve bozuk "[undefined]"
 * değerlerinden arındırır.
 */
export function normalizeDocumentForStorage<T extends Record<string, unknown>>(
  rawData: T,
): T & { schemaVersion: 2; kurumUst: string[] } {
  const src = rawData || ({} as T);
  const cleaned: Record<string, unknown> = {};

  // Önce tüm olası kaynaklardan tekil fiyatKomisyonu ve muayeneKomisyonu listelerini çıkar
  const rawFiyat =
    (Array.isArray(src.fiyatKomisyonu) && src.fiyatKomisyonu.length > 0
      ? src.fiyatKomisyonu
      : null) ??
    (Array.isArray(src._liveFiyatKomisyonu) && src._liveFiyatKomisyonu.length > 0
      ? src._liveFiyatKomisyonu
      : null) ??
    (Array.isArray(src.fiyatArastirmaGorevlileri) &&
        src.fiyatArastirmaGorevlileri.length > 0
      ? src.fiyatArastirmaGorevlileri
      : null) ??
    (Array.isArray(src.gorevlendirilenler) && src.gorevlendirilenler.length > 0
      ? src.gorevlendirilenler
      : null) ??
    (Array.isArray(src.piyasaKomisyonu) && src.piyasaKomisyonu.length > 0
      ? src.piyasaKomisyonu
      : null) ??
    (Array.isArray(src.komisyonUyeleri) && src.komisyonUyeleri.length > 0
      ? src.komisyonUyeleri
      : null) ??
    (Array.isArray(src.komisyon) && src.komisyon.length > 0
      ? src.komisyon
      : null) ??
    (Array.isArray(src.uyeler) && src.uyeler.length > 0 ? src.uyeler : null) ??
    (Array.isArray(src.fiyatKomisyonu) ? src.fiyatKomisyonu : null);

  const rawMuayene =
    (Array.isArray(src.muayeneKomisyonu) && src.muayeneKomisyonu.length > 0
      ? src.muayeneKomisyonu
      : null) ??
    (Array.isArray(src._liveMuayeneKomisyonu) &&
        src._liveMuayeneKomisyonu.length > 0
      ? src._liveMuayeneKomisyonu
      : null) ??
    (Array.isArray(src.muayeneKomisyonu) ? src.muayeneKomisyonu : null);

  for (const [key, value] of Object.entries(src)) {
    if (MASTER_AND_UI_KEYS.has(key)) continue;
    if (DUPLICATE_COMMISSION_ALIAS_KEYS.has(key)) continue;
    if (RUNTIME_FLAG_KEYS.has(key)) continue;
    if (key.startsWith("_") && key !== "_clearedFields") continue;
    if (value === undefined || typeof value === "function") continue;
    if (key === "alimTurleri" && value === "[undefined]") continue;
    if (value === "[undefined]") continue;
    if (key === "antetSatirlari") {
      cleaned[key] = normalizeKurumUst(value);
      continue;
    }
    if (typeof value === "string") {
      cleaned[key] = sanitizeCorruptSerializedString(value);
      continue;
    }
    cleaned[key] = value;
  }

  cleaned.schemaVersion = 2;
  cleaned.kurumUst = normalizeKurumUst(src.kurumUst);

  if (rawFiyat !== null) {
    cleaned.fiyatKomisyonu = normalizeCommissionArray(rawFiyat);
  }

  if (rawMuayene !== null) {
    cleaned.muayeneKomisyonu = normalizeCommissionArray(rawMuayene);
  }

  // Kanonik anahtar aynı değere sahipse eşanlamlı (duplicate) alias anahtarlarını temizle
  for (const [alias, canonical] of REDUNDANT_ALIAS_PAIRS) {
    if (alias in cleaned) {
      if (!(canonical in cleaned) || cleaned[canonical] === "" || cleaned[canonical] === null) {
        cleaned[canonical] = cleaned[alias];
      }
      if (String(cleaned[alias] ?? "").trim() === String(cleaned[canonical] ?? "").trim()) {
        delete cleaned[alias];
      }
    }
  }

  return cleaned as T & { schemaVersion: 2; kurumUst: string[] };
}

/**
 * Eski v1 belge kayıtlarını tarihsel verileri koruyarak v2 şemasına uyarlar.
 */
export function migrateDocumentToV2(
  rawDoc: Record<string, unknown>,
): DogrudanTeminDocumentV2 {
  const base = normalizeDocumentForStorage(rawDoc);
  const existingSnapshot =
    base.snapshot && typeof base.snapshot === "object"
      ? (base.snapshot as DogrudanTeminDocumentV2["snapshot"])
      : null;

  const isLegacyVersion =
    rawDoc.schemaVersion === undefined || Number(rawDoc.schemaVersion) < 2;

  const historicalData: Record<string, unknown> = {};
  if (isLegacyVersion) {
    const legacyFields = [
      "onaylayanPersonelAdi",
      "onaylayanPersonelUnvan",
      "hazirlayanPersonelAdi",
      "hazirlayanPersonelUnvan",
      "birimAdi",
      "makam",
      "vmakamina",
    ];
    for (const f of legacyFields) {
      if (rawDoc[f] !== undefined && rawDoc[f] !== null && rawDoc[f] !== "") {
        historicalData[f] = rawDoc[f];
      }
    }
  }

  const pickDefinedString = (...vals: unknown[]): string | undefined => {
    for (const v of vals) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        return String(v);
      }
    }
    return undefined;
  };

  const migrated: Record<string, unknown> = {
    ...(base as Record<string, unknown>),
    schemaVersion: 2,
    birimId: base.birimId !== undefined && base.birimId !== null
      ? Number(base.birimId)
      : null,
    butceYili: base.butceYili ? Number(base.butceYili) : null,
    alimTuru: normalizeAlimTuruCode(base.alimTuru),
    kurumUst: normalizeKurumUst(base.kurumUst),
    onaylayanId: base.onaylayanId ? Number(base.onaylayanId) : null,
    hazirlayanId: base.hazirlayanId ? Number(base.hazirlayanId) : null,
    talepEdenId: base.talepEdenId ? Number(base.talepEdenId) : null,
    snapshot: existingSnapshot
      ? existingSnapshot
      : Object.keys(historicalData).length > 0
        ? { locked: false, schemaVersion: 2, historicalData }
        : null,
  };

  // V1 snapshot'ta bulunmayan alanlara boş string / 0 / [] damgalama:
  // Yalnızca v1'de tanımlı olan değerleri taşı; böylece smartMergeDocumentData
  // eksik alanları taze SQLite verisinden tamamlayabilir ve tekrarlanan migration idempotent olur.
  const templateId = pickDefinedString(base.templateId, base.sablonKodu);
  if (templateId !== undefined) migrated.templateId = templateId;
  else delete migrated.templateId;

  const dosyaIdNum = Number(base.dosyaId ?? base.temin_dosya_id);
  if (Number.isFinite(dosyaIdNum) && dosyaIdNum > 0) migrated.dosyaId = dosyaIdNum;

  const dosyaNo = pickDefinedString(base.dosyaNo, base.teminNo);
  if (dosyaNo !== undefined) migrated.dosyaNo = dosyaNo;
  else delete migrated.dosyaNo;

  const evrakSayisi = pickDefinedString(base.evrakSayisi);
  if (evrakSayisi !== undefined) migrated.evrakSayisi = evrakSayisi;
  else delete migrated.evrakSayisi;

  const dosyaTarihi = pickDefinedString(base.dosyaTarihi, base.tarih);
  if (dosyaTarihi !== undefined) migrated.dosyaTarihi = dosyaTarihi;
  else delete migrated.dosyaTarihi;

  const onayTarihi = pickDefinedString(base.onayTarihi, base.dosyaTarihi);
  if (onayTarihi !== undefined) migrated.onayTarihi = onayTarihi;
  else delete migrated.onayTarihi;

  const konu = pickDefinedString(base.konu, base.isAdi);
  if (konu !== undefined) migrated.konu = konu;
  else delete migrated.konu;

  const isAdi = pickDefinedString(base.isAdi, base.konu);
  if (isAdi !== undefined) migrated.isAdi = isAdi;
  else delete migrated.isAdi;

  const teminSekli = pickDefinedString(base.teminSekli);
  if (teminSekli !== undefined) migrated.teminSekli = teminSekli;
  else delete migrated.teminSekli;

  const butceTertibi = pickDefinedString(base.butceTertibi);
  if (butceTertibi !== undefined) migrated.butceTertibi = butceTertibi;
  else delete migrated.butceTertibi;

  if (base.yaklasikMaliyet !== undefined && base.yaklasikMaliyet !== null && Number(base.yaklasikMaliyet) > 0) {
    migrated.yaklasikMaliyet = Number(base.yaklasikMaliyet);
  } else {
    delete migrated.yaklasikMaliyet;
  }

  if (base.odenekTutari !== undefined && base.odenekTutari !== null && Number(base.odenekTutari) > 0) {
    migrated.odenekTutari = Number(base.odenekTutari);
  } else {
    delete migrated.odenekTutari;
  }

  if (base.fiyatFarki && typeof base.fiyatFarki === "object") {
    migrated.fiyatFarki = base.fiyatFarki as { sartlari: string; dayanagi: string };
  } else if (base.fiyatFarkiSartlari || base.fiyatFarkiDayanagi) {
    migrated.fiyatFarki = {
      sartlari: String(base.fiyatFarkiSartlari ?? ""),
      dayanagi: String(base.fiyatFarkiDayanagi ?? ""),
    };
  }

  const normFiyatKom = normalizeCommissionArray(base.fiyatKomisyonu);
  if (normFiyatKom.length > 0) migrated.fiyatKomisyonu = normFiyatKom;
  else delete migrated.fiyatKomisyonu;

  const normMuayeneKom = normalizeCommissionArray(base.muayeneKomisyonu);
  if (normMuayeneKom.length > 0) migrated.muayeneKomisyonu = normMuayeneKom;
  else delete migrated.muayeneKomisyonu;

  if (Array.isArray(base.firmaIds) && base.firmaIds.length > 0) {
    migrated.firmaIds = base.firmaIds.map(Number).filter(Number.isFinite);
  } else {
    delete migrated.firmaIds;
  }

  const normalizedFirmId = extractFirmId(base.firmaId ?? base.selectedFirma);
  if (normalizedFirmId !== null) {
    migrated.firmaId = normalizedFirmId;
  } else {
    delete migrated.firmaId;
  }

  if (Array.isArray(base.kalemler) && base.kalemler.length > 0) {
    migrated.kalemler = base.kalemler;
  } else {
    delete migrated.kalemler;
  }

  return migrated as DogrudanTeminDocumentV2 & Record<string, unknown>;
}

/**
 * Render zamanında ID'leri master veriden çözer ve şablonların beklediği
 * eski alan adlarını yalnızca bellekte üretir.
 * Onaylı/kilitli snapshot varsa tarihsel değerleri korur.
 */
export function resolveDocument(
  doc: Partial<DogrudanTeminDocumentV2> & Record<string, unknown>,
  masterData: MasterDataBundle = {},
): Record<string, unknown> {
  const isLocked = Boolean(doc.snapshot?.locked);
  const historical = doc.snapshot?.historicalData ?? {};
  const personelMap = new Map(
    (masterData.personelListesi ?? []).map((p) => [Number(p.id), p]),
  );
  const birimMap = new Map(
    (masterData.birimListesi ?? []).map((b) => [Number(b.id), b]),
  );

  const resolvePersonel = (id: unknown) => {
    const num = Number(id);
    if (!Number.isFinite(num) || num <= 0) return null;
    return personelMap.get(num) ?? null;
  };

  const onaylayan = resolvePersonel(doc.onaylayanId);
  const hazirlayan = resolvePersonel(doc.hazirlayanId);
  const birim =
    doc.birimId != null ? birimMap.get(Number(doc.birimId)) ?? null : null;

  const resolvedOnaylayanAdi = isLocked && historical.onaylayanPersonelAdi
    ? historical.onaylayanPersonelAdi
    : (onaylayan?.ad_soyad || onaylayan?.adSoyad || doc.onaylayanPersonelAdi || "");
  const resolvedOnaylayanUnvan = isLocked && historical.onaylayanPersonelUnvan
    ? historical.onaylayanPersonelUnvan
    : (onaylayan?.unvan || onaylayan?.unvani || doc.onaylayanPersonelUnvan || "");

  const resolvedHazirlayanAdi = isLocked && historical.hazirlayanPersonelAdi
    ? historical.hazirlayanPersonelAdi
    : (hazirlayan?.ad_soyad || hazirlayan?.adSoyad || doc.hazirlayanPersonelAdi || "");
  const resolvedHazirlayanUnvan = isLocked && historical.hazirlayanPersonelUnvan
    ? historical.hazirlayanPersonelUnvan
    : (hazirlayan?.unvan || hazirlayan?.unvani || doc.hazirlayanPersonelUnvan || "");

  const resolvedBirimAdi = isLocked && historical.birimAdi
    ? historical.birimAdi
    : (birim?.birim_adi || birim?.ad || doc.birimAdi || "");
  const resolvedMakam = isLocked && (historical.makam || historical.vmakamina)
    ? (historical.makam || historical.vmakamina)
    : (birim?.makam_adi || doc.makam || doc.vmakamina || "");

  const expandMembers = (members?: NormalizedCommissionMember[]) =>
    (members ?? []).map((m) => {
      const mAny = m as NormalizedCommissionMember & Record<string, unknown>;
      const p = personelMap.get(Number(m.personelId));
      const adSoyad =
        p?.ad_soyad ||
        p?.adSoyad ||
        String(mAny.adSoyad ?? mAny.ad_soyad ?? mAny.name ?? "");
      const unvan =
        p?.unvan ||
        p?.unvani ||
        String(mAny.unvan ?? mAny.unvani ?? mAny.title ?? "");
      const gorevi =
        String(mAny.komisyonGorevi ?? mAny.gorevi ?? mAny.gorev ?? m.rol ?? "Üye").trim() ||
        "Üye";
      return {
        ...m,
        adSoyad,
        ad_soyad: adSoyad,
        unvan,
        gorevi,
        komisyonGorevi: gorevi,
        role: gorevi,
      };
    });

  const sourceFiyatList =
    Array.isArray(doc.fiyatKomisyonu) && doc.fiyatKomisyonu.length > 0
      ? doc.fiyatKomisyonu
      : Array.isArray(doc.komisyonUyeleri) && doc.komisyonUyeleri.length > 0
      ? doc.komisyonUyeleri
      : Array.isArray(doc.komisyon) && doc.komisyon.length > 0
      ? doc.komisyon
      : Array.isArray(doc.gorevlendirilenler) && doc.gorevlendirilenler.length > 0
      ? doc.gorevlendirilenler
      : undefined;

  const resolvedFiyatKomisyonu = sourceFiyatList
    ? expandMembers(sourceFiyatList as NormalizedCommissionMember[])
    : doc.komisyonUyeleri;

  const resolvedMuayeneKomisyonu =
    Array.isArray(doc.muayeneKomisyonu) && doc.muayeneKomisyonu.length > 0
      ? expandMembers(doc.muayeneKomisyonu)
      : doc.muayeneKomisyonu;

  const resolvedSolLogo = doc.solLogo ?? masterData.kurum?.solLogo;
  const resolvedSagLogo = doc.sagLogo ?? masterData.kurum?.sagLogo;

  let resolvedFirmPatch: Record<string, unknown> = {};
  const fallbackFirmObj =
    doc.selectedFirma && typeof doc.selectedFirma === "object"
      ? (doc.selectedFirma as Record<string, unknown>)
      : null;
  const targetFirmId = extractFirmId(doc.firmaId ?? fallbackFirmObj);
  if (targetFirmId !== null || fallbackFirmObj) {
    const matchedFirm = findFirmRecord(
      (masterData.firmaListesi ?? []) as unknown as ReadonlyArray<Record<string, unknown>>,
      targetFirmId,
      fallbackFirmObj,
    );
    if (matchedFirm) {
      const built = buildFirmTargetFields(matchedFirm, {
        existingSayinIlgili: doc.sayinIlgili,
        preserveCustomSayin: true,
      });
      resolvedFirmPatch = {
        ...built,
        firmaUnvani: String(doc.firmaUnvani || "").trim() || built.firmaUnvani,
        firmaAdresi: String(doc.firmaAdresi || "").trim() || built.firmaAdresi,
        firmaSehir: String(doc.firmaSehir || "").trim() || built.firmaSehir,
        firmaVergiNo: String(doc.firmaVergiNo || "").trim() || built.firmaVergiNo,
        vergiNo: String(doc.vergiNo || "").trim() || built.vergiNo,
        teklifSahibi: String(doc.teklifSahibi || "").trim() || built.teklifSahibi,
        tebligatAdresi: String(doc.tebligatAdresi || "").trim() || built.tebligatAdresi,
        telefonFaks: String(doc.telefonFaks || "").trim() || built.telefonFaks,
        eposta: String(doc.eposta || "").trim() || built.eposta,
      };
    }
  }

  return {
    ...doc,
    ...resolvedFirmPatch,
    kurumUst: normalizeKurumUst(doc.kurumUst ?? masterData.kurum?.kurumUst),
    ...(resolvedSolLogo !== undefined ? { solLogo: resolvedSolLogo } : {}),
    ...(resolvedSagLogo !== undefined ? { sagLogo: resolvedSagLogo } : {}),
    onaylayanPersonelAdi: resolvedOnaylayanAdi,
    onaylayanPersonelUnvan: resolvedOnaylayanUnvan,
    hazirlayanPersonelAdi: resolvedHazirlayanAdi,
    hazirlayanPersonelUnvan: resolvedHazirlayanUnvan,
    birimAdi: resolvedBirimAdi,
    makam: resolvedMakam,
    vmakamina: resolvedMakam,
    fiyatKomisyonu: resolvedFiyatKomisyonu,
    komisyonUyeleri: resolvedFiyatKomisyonu,
    gorevlendirilenler: resolvedFiyatKomisyonu,
    fiyatArastirmaGorevlileri: resolvedFiyatKomisyonu,
    dagitimListesi: resolvedFiyatKomisyonu,
    komisyon: resolvedFiyatKomisyonu,
    gorevliler: resolvedFiyatKomisyonu,
    muayeneKomisyonu: resolvedMuayeneKomisyonu,
  };
}

/**
 * Issue #108: Belge verisini 6 katmanlı mimariye (Record / View / Form / Lookup / Master / Runtime)
 * fiziksel olarak ayırır. Tüm şablonlar için tek genel adaptördür.
 */
export function splitDocumentIntoLayers(
  rawData: Record<string, unknown>,
  masterInput: MasterDataBundle = {},
  lookupInput: DocumentLookupBundle = {},
  runtimeInput: DocumentRuntimeState = {},
): DocumentDataLayers {
  const src = rawData || {};
  const record = normalizeDocumentForStorage(src);

  const master: MasterDataBundle = {
    kurum: {
      kurumAdi: String(src.kurumAdi ?? masterInput.kurum?.kurumAdi ?? ""),
      mudurluk: String(src.mudurluk ?? masterInput.kurum?.mudurluk ?? ""),
      detsisNo: String(src.detsisNo ?? masterInput.kurum?.detsisNo ?? ""),
      kurumUst: normalizeKurumUst(src.kurumUst ?? masterInput.kurum?.kurumUst),
      solLogo:
        typeof src.solLogo === "string"
          ? src.solLogo
          : masterInput.kurum?.solLogo,
      sagLogo:
        typeof src.sagLogo === "string"
          ? src.sagLogo
          : masterInput.kurum?.sagLogo,
    },
    personelListesi: masterInput.personelListesi ?? [],
    birimListesi: masterInput.birimListesi ?? [],
    firmaListesi: masterInput.firmaListesi ?? [],
    kalemler:
      masterInput.kalemler ??
      (Array.isArray(src.ihtiyacKalemleri)
        ? src.ihtiyacKalemleri
        : Array.isArray(src.kalemler)
          ? src.kalemler
          : []),
  };

  const lookup: DocumentLookupBundle = {
    ...lookupInput,
    ...(src.sunulacakMakam !== undefined
      ? { sunulacakMakam: String(src.sunulacakMakam) }
      : {}),
  };

  const runtime: DocumentRuntimeState = {
    ...runtimeInput,
    ...(src._hasSavedSnapshot !== undefined
      ? { hasSavedSnapshot: Boolean(src._hasSavedSnapshot) }
      : {}),
    ...(src._isBaseDefaultAntet !== undefined
      ? { isBaseDefaultAntet: Boolean(src._isBaseDefaultAntet) }
      : {}),
    ...(src._hasLiveDossierCommission !== undefined
      ? { hasLiveDossierCommission: Boolean(src._hasLiveDossierCommission) }
      : {}),
    ...(src._kurumIciManualOverride !== undefined
      ? { kurumIciManualOverride: Boolean(src._kurumIciManualOverride) }
      : {}),
  };

  const form: Record<string, unknown> = {};
  for (const key of FORM_LAYER_KEYS) {
    if (src[key] !== undefined && typeof src[key] !== "function") {
      form[key] = src[key];
    }
  }

  const resolved = resolveDocument(record, master);
  const view: Record<string, unknown> = {};
  const viewOnlyKeys = [
    "antetSatirlari",
    "kurumUst",
    "sunulacakMakamAdi",
    "dosyaKonusu",
    "isinAciklamasi",
    "solLogo",
    "sagLogo",
    "firmaId",
    "selectedFirma",
    "firmaUnvani",
    "sayinIlgili",
    "firmaAdresi",
    "firmaSehir",
    "firmaVergiNo",
    "vergiNo",
    "teklifSahibi",
    "tebligatAdresi",
    "telefonFaks",
    "eposta",
  ];
  for (const key of viewOnlyKeys) {
    if (resolved[key] !== undefined) {
      view[key] = resolved[key];
    } else if (src[key] !== undefined) {
      view[key] = src[key];
    }
  }
  if (resolved.antetSatirlari !== undefined) {
    view.antetSatirlari = resolved.antetSatirlari;
  }

  // Eğer resolveDocument personelListesi'nde bulamadığı için komisyon üyesinin adını/unvanını
  // boş döndürdüyse, kaynak nesnede (src) mevcut olan gerçek adSoyad/unvan bilgisini view katmanında koru.
  const srcFiyatList =
    (Array.isArray(src.fiyatKomisyonu) && src.fiyatKomisyonu.length > 0 ? src.fiyatKomisyonu : null) ??
    (Array.isArray(src.fiyatArastirmaGorevlileri) && src.fiyatArastirmaGorevlileri.length > 0
      ? src.fiyatArastirmaGorevlileri
      : null) ??
    (Array.isArray(src.komisyonUyeleri) && src.komisyonUyeleri.length > 0 ? src.komisyonUyeleri : null) ??
    (Array.isArray(src.komisyon) && src.komisyon.length > 0 ? src.komisyon : null) ??
    (Array.isArray(src.gorevlendirilenler) && src.gorevlendirilenler.length > 0 ? src.gorevlendirilenler : null);
  const resolvedFiyatList = Array.isArray(resolved.fiyatArastirmaGorevlileri)
    ? (resolved.fiyatArastirmaGorevlileri as Array<Record<string, unknown>>)
    : null;
  if (
    srcFiyatList &&
    resolvedFiyatList &&
    resolvedFiyatList.some((rm) => !String(rm?.adSoyad ?? rm?.ad_soyad ?? "").trim())
  ) {
    const mergedFiyatList = resolvedFiyatList.map((rm, idx) => {
      const existingName = String(rm?.adSoyad ?? rm?.ad_soyad ?? "").trim();
      if (existingName) return rm;
      const sm = (srcFiyatList[idx] ?? {}) as Record<string, unknown>;
      const fallbackName = String(sm.adSoyad ?? sm.ad_soyad ?? sm.name ?? "").trim();
      const fallbackTitle = String(sm.unvan ?? sm.unvani ?? sm.title ?? "").trim();
      const fallbackRole = String(
        sm.komisyonGorevi ?? sm.gorevi ?? sm.gorev ?? rm.gorevi ?? rm.rol ?? "Üye",
      ).trim() || "Üye";
      if (!fallbackName && !fallbackTitle) return rm;
      return {
        ...rm,
        adSoyad: fallbackName,
        ad_soyad: fallbackName,
        unvan: String(rm.unvan ?? "").trim() || fallbackTitle,
        gorevi: fallbackRole,
        komisyonGorevi: fallbackRole,
      };
    });
    for (const k of [
      "fiyatKomisyonu",
      "fiyatArastirmaGorevlileri",
      "komisyonUyeleri",
      "komisyon",
      "gorevlendirilenler",
      "gorevliler",
      "dagitimListesi",
    ]) {
      view[k] = mergedFiyatList;
    }
  }

  return {
    record,
    view,
    form,
    lookup,
    master,
    runtime,
  };
}

/**
 * Yalnızca tüm A4 belge şablonlarının ortak antet ve sayfa düzeni çekirdek alanları.
 * Bunun dışındaki tüm alanlar yalnızca ilgili şablonun kendi data.mapping.ts kontratında
 * tanımlıysa tutulur; şablonun istemediği hiçbir ek/yorum verisi taşınmaz.
 */
const BASE_TEMPLATE_KEYS = new Set([
  "antetSatirlari",
  "kurumUst",
  "kurumAdi",
  "mudurluk",
  "detsisNo",
  "solLogo",
  "sagLogo",
  "showLogoLeft",
  "showLogoRight",
  "kurumIci",
  "olurYazisi",
  "olurBaslik",
  "olurGoster",
  "orientation",
  "firstPageLimit",
  "middlePageLimit",
  "lastPageLimit",
  "tableFontSize",
  "ekstraBosluk",
  "alimTuru",
  "tur",
  "dosyaNo",
  "evrakSayisi",
  "tarih",
  "dosyaTarihi",
  "onayTarihi",
  "sunulacakMakamAdi",
  "onaylayanPersonelAdi",
  "onaylayanPersonelUnvan",
  "hazirlayanPersonelAdi",
  "hazirlayanPersonelUnvan",
  "headerDefinition",
  "antetBirimGosterilsin",
  "birimAntetteGosterilsin",
  "antetteBirimGoster",
  "antetEkSatir",
  "ortaLogo",
  "rota",
  "routeOverrides",
  "allowCrossUnitPersonnel",
  "gerekce",
  "notlar",
  "aciklama",
  "ihtiyacYeri",
  "teslimSuresi",
  "teslimYeri",
  "hideHeader",
  "hideFooter",
  "antetGoster",
]);

/**
 * Yalnızca `kurumIci === false` (Kurum Dışı yazışma) durumunda DocumentFooter'da
 * kullanılan alt bilgi / iletişim alanları. `kurumIci !== false` olduğunda
 * şablon verisinden ve JSON Debug çıktısından otomatik olarak gizlenir.
 */
const KURUM_DISI_FOOTER_KEYS = new Set([
  "kurumAdres",
  "kurumTelefon",
  "kurumFaks",
  "kurumWeb",
  "kurumEposta",
  "kurumKep",
  "hazirlayanTelefon",
  "hazirlayanEposta",
]);

const VARIANT_ITEM_PRESERVE_KEYS = [
  "id",
  "siraNo",
  "pozNo",
  "hizmetKodu",
  "tasinirKodu",
  "pursantaj",
  "imalatAdi",
  "hizmetAdi",
  "danismanlikKonusu",
  "teknikTarifi",
  "kapsam",
  "birimFiyat",
  "toplamTutar",
  "toplamBedel",
  "enDusukFiyat",
  "ortalamaFiyat",
  "kdvOrani",
  "kdvTutari",
  "kdvDahilToplam",
  "firmaFiyatlari",
  "firmaTeklifleri",
  "firmaTeklifleriDetay",
  "bids",
  "enUygunFirmaAdi",
  "enUygunBirimFiyat",
  "enDusukBirimFiyat",
  "ortalamaBirimFiyat",
  "secilenBirimFiyat",
  "kodu",
  "teklifler",
  "fiyat1",
  "fiyat2",
  "fiyat3",
  "fiyat4",
  "fiyat5",
  "temin_firma_id",
  "firma_id",
  "unvan",
  "firmaAdi",
  "firma_adi",
  "vergiNo",
  "vergi_no",
  "vergiDairesi",
  "adres",
  "telefon",
  "eposta",
  "yetkili",
  "teklifToplami",
  "teklif_toplami_kurus",
  "teklif_durumu",
  "kazandi_mi",
  "alimTarihi",
  "kazananFirma",
  "adSoyad",
  "ad_soyad",
  "unvan",
  "gorev",
  "gorevi",
  "rol",
  "asli_yedek",
  "imzaTuru",
  "komisyonTuru",
  "komisyon_turu",
  "belgeKapsami",
  "belge_kapsami",
  "komisyon_tur_kodu",
  "tur",
];

type MappingLike = Record<string, { altEslestirme?: Record<string, string> } | unknown>;

/**
 * Mustache / schema.json yaklaşımı:
 * Şablona yalnızca kendi mapping/schema'sında tanımlı alanları + ortak antet/düzen
 * alanlarını verir; başka şablonlara ait gereksiz alanları, alt dizilerdeki ham DB
 * sütunlarını (temin_dosya_id, created_at vb.) ve _* iç bayraklarını dışlar.
 */
export function projectTemplateData<T extends Record<string, unknown>>(
  data: T,
  templateMapping?: Iterable<string> | MappingLike | null,
): Record<string, unknown> {
  if (!data || typeof data !== "object") return {};
  const isKurumDisi = data.kurumIci === false;
  const allowed = new Set<string>(BASE_TEMPLATE_KEYS);
  if (isKurumDisi) {
    for (const fk of KURUM_DISI_FOOTER_KEYS) {
      allowed.add(fk);
    }
  }
  const subKeyMaps = new Map<string, Set<string>>();
  let hasTemplateKeys = false;

  if (templateMapping) {
    if (Symbol.iterator in Object(templateMapping)) {
      for (const k of templateMapping as Iterable<string>) {
        if (k) {
          allowed.add(k);
          hasTemplateKeys = true;
        }
      }
    } else {
      for (const [k, def] of Object.entries(templateMapping as MappingLike)) {
        if (!k) continue;
        allowed.add(k);
        hasTemplateKeys = true;
        const alt = (def as { altEslestirme?: Record<string, string> } | null)?.altEslestirme;
        if (alt && typeof alt === "object") {
          const itemAllowed = new Set<string>([
            ...Object.keys(alt),
            ...VARIANT_ITEM_PRESERVE_KEYS,
          ]);
          subKeyMaps.set(k, itemAllowed);
        }
      }
    }
  }

  const allowDynamicCommissionKeys =
    allowed.has("komisyon") ||
    allowed.has("fiyatKomisyonu") ||
    allowed.has("muayeneKomisyonu") ||
    allowed.has("gorevliler") ||
    allowed.has("gorevlendirilenler");
  const allowDynamicTeslimKeys =
    allowed.has("teslimEdenler") || allowed.has("teslimAlanlar");
  const allowDynamicButceKeys =
    allowed.has("butceTertibi") || allowed.has("butceKodu") || allowed.has("odenekTertibi");

  const projected: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key.startsWith("_") && key !== "_clearedFields") continue;
    if (MASTER_AND_UI_KEYS.has(key) && key !== "solLogo" && key !== "sagLogo") continue;
    if (!isKurumDisi && KURUM_DISI_FOOTER_KEYS.has(key)) continue;
    if (value === undefined || typeof value === "function" || value === "[undefined]") continue;
    const isAllowedDynamicKey =
      (allowDynamicCommissionKeys && /^komisyon\.\d+\.(adSoyad|unvan|gorevi|gorev)$/.test(key)) ||
      (allowDynamicTeslimKeys && /^teslim(Eden|Alan)_\d+_(adSoyad|unvan)$/.test(key)) ||
      (allowDynamicButceKeys && /^butceTertibi_\d+$/.test(key));
    if (key === "_clearedFields") {
      // Kullanıcının bilinçli temizlediği alanların işareti şablon içeriği değil
      // depolama metasıdır; mapping projeksiyonunda kaybolmamalıdır.
      if (Array.isArray(value)) projected[key] = [...value];
      continue;
    }
    if (hasTemplateKeys && !allowed.has(key) && !isAllowedDynamicKey) continue;

    // Alt eşleştirmesi olan dizi alanlarında (örn. ihtiyacKalemleri) ham DB sütunlarını temizle
    const itemAllowed = subKeyMaps.get(key);
    if (itemAllowed && Array.isArray(value)) {
      projected[key] = value.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return item;
        const cleanItem: Record<string, unknown> = {};
        for (const [ik, iv] of Object.entries(item as Record<string, unknown>)) {
          if (iv === undefined || typeof iv === "function") continue;
          if (itemAllowed.has(ik)) {
            cleanItem[ik] = iv;
          }
        }
        return cleanItem;
      });
      continue;
    }

    if (key === "antetSatirlari" || key === "kurumUst") {
      projected[key] = normalizeKurumUst(value);
      continue;
    }
    if (typeof value === "string" && key !== "solLogo" && key !== "sagLogo") {
      projected[key] = sanitizeCorruptSerializedString(value);
      continue;
    }

    projected[key] = value;
  }
  return projected;
}
