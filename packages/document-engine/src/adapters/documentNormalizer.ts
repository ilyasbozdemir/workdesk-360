import type {
  DogrudanTeminDocumentV2,
  MasterDataBundle,
  NormalizedAlimTuru,
  NormalizedCommissionMember,
} from "../types/normalizedDocument";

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
]);

/**
 * kurumUst alanını her zaman temiz string[] dizisine dönüştürür.
 */
export function normalizeKurumUst(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x ?? "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((x) => String(x ?? "").trim()).filter(Boolean);
        }
      } catch {
        // düz metin olarak devam et
      }
    }
    return trimmed
      .split(/\r?\n/)
      .map((s) => s.trim())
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
  return raw
    .map((m: any) => {
      if (!m || typeof m !== "object") return null;
      const pid = Number(m.personelId ?? m.personel_id ?? m.id ?? 0);
      const rawRol = String(m.rol ?? m.gorevi ?? m.gorev ?? m.role ?? "Üye").trim();
      const rol = rawRol.toLocaleLowerCase("tr-TR").includes("başkan") ||
          rawRol.toLocaleLowerCase("tr-TR").includes("baskan")
        ? "Başkan"
        : rawRol || "Üye";
      return {
        personelId: Number.isFinite(pid) && pid > 0 ? pid : 0,
        rol,
        asil: m.asil !== false,
        imzaTuru: String(m.imzaTuru ?? m.imza_turu ?? "İmza"),
        aktifKatilim: m.aktifKatilim !== false && m.aktif_katilim !== 0,
      };
    })
    .filter((x): x is NormalizedCommissionMember => x !== null);
}

/**
 * Belge verisini kaydedilmeden önce master veri listelerinden, UI/runtime nesnelerinden
 * ve bozuk "[undefined]" değerlerinden arındırır.
 */
export function normalizeDocumentForStorage<T extends Record<string, unknown>>(
  rawData: T,
): T & { schemaVersion: 2; kurumUst: string[] } {
  const cleaned: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(rawData || {})) {
    if (MASTER_AND_UI_KEYS.has(key)) continue;
    if (value === undefined || typeof value === "function") continue;
    if (key === "alimTurleri" && value === "[undefined]") continue;
    if (value === "[undefined]") continue;
    cleaned[key] = value;
  }

  cleaned.schemaVersion = 2;
  cleaned.kurumUst = normalizeKurumUst(cleaned.kurumUst);

  if (!Array.isArray(cleaned.fiyatKomisyonu)) {
    const fallbackFiyat =
      cleaned.piyasaKomisyonu ?? cleaned.komisyonUyeleri ?? cleaned.uyeler;
    if (Array.isArray(fallbackFiyat)) {
      cleaned.fiyatKomisyonu = normalizeCommissionArray(fallbackFiyat);
    }
  } else {
    cleaned.fiyatKomisyonu = normalizeCommissionArray(cleaned.fiyatKomisyonu);
  }

  if (Array.isArray(cleaned.muayeneKomisyonu)) {
    cleaned.muayeneKomisyonu = normalizeCommissionArray(cleaned.muayeneKomisyonu);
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

  return {
    ...(base as Record<string, unknown>),
    schemaVersion: 2,
    templateId: String(base.templateId ?? base.sablonKodu ?? ""),
    dosyaId: Number(base.dosyaId ?? base.temin_dosya_id ?? 0),
    birimId: base.birimId !== undefined && base.birimId !== null
      ? Number(base.birimId)
      : null,
    dosyaNo: String(base.dosyaNo ?? base.teminNo ?? ""),
    evrakSayisi: String(base.evrakSayisi ?? ""),
    butceYili: base.butceYili ? Number(base.butceYili) : null,
    dosyaTarihi: String(base.dosyaTarihi ?? base.tarih ?? ""),
    onayTarihi: String(base.onayTarihi ?? base.dosyaTarihi ?? ""),
    konu: String(base.konu ?? base.isAdi ?? ""),
    isAdi: String(base.isAdi ?? base.konu ?? ""),
    alimTuru: normalizeAlimTuruCode(base.alimTuru),
    teminSekli: String(base.teminSekli ?? ""),
    yaklasikMaliyet: Number(base.yaklasikMaliyet ?? 0),
    odenekTutari: Number(base.odenekTutari ?? 0),
    butceTertibi: String(base.butceTertibi ?? ""),
    fiyatFarki:
      base.fiyatFarki && typeof base.fiyatFarki === "object"
        ? (base.fiyatFarki as { sartlari: string; dayanagi: string })
        : {
            sartlari: String(base.fiyatFarkiSartlari ?? ""),
            dayanagi: String(base.fiyatFarkiDayanagi ?? ""),
          },
    kurumUst: normalizeKurumUst(base.kurumUst),
    onaylayanId: base.onaylayanId ? Number(base.onaylayanId) : null,
    hazirlayanId: base.hazirlayanId ? Number(base.hazirlayanId) : null,
    talepEdenId: base.talepEdenId ? Number(base.talepEdenId) : null,
    fiyatKomisyonu: normalizeCommissionArray(base.fiyatKomisyonu),
    muayeneKomisyonu: normalizeCommissionArray(base.muayeneKomisyonu),
    firmaIds: Array.isArray(base.firmaIds)
      ? base.firmaIds.map(Number).filter(Number.isFinite)
      : [],
    kalemler: Array.isArray(base.kalemler) ? base.kalemler : [],
    snapshot: existingSnapshot
      ? existingSnapshot
      : Object.keys(historicalData).length > 0
        ? { locked: false, schemaVersion: 2, historicalData }
        : null,
  };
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
      const p = personelMap.get(Number(m.personelId));
      const adSoyad = p?.ad_soyad || p?.adSoyad || "";
      const unvan = p?.unvan || p?.unvani || "";
      return {
        ...m,
        adSoyad,
        ad_soyad: adSoyad,
        unvan,
        gorevi: m.rol,
        role: m.rol,
      };
    });

  const resolvedFiyatKomisyonu = Array.isArray(doc.fiyatKomisyonu) && doc.fiyatKomisyonu.length > 0
    ? expandMembers(doc.fiyatKomisyonu)
    : doc.komisyonUyeleri;

  const resolvedMuayeneKomisyonu =
    Array.isArray(doc.muayeneKomisyonu) && doc.muayeneKomisyonu.length > 0
      ? expandMembers(doc.muayeneKomisyonu)
      : doc.muayeneKomisyonu;

  return {
    ...doc,
    kurumUst: normalizeKurumUst(doc.kurumUst),
    onaylayanPersonelAdi: resolvedOnaylayanAdi,
    onaylayanPersonelUnvan: resolvedOnaylayanUnvan,
    hazirlayanPersonelAdi: resolvedHazirlayanAdi,
    hazirlayanPersonelUnvan: resolvedHazirlayanUnvan,
    birimAdi: resolvedBirimAdi,
    makam: resolvedMakam,
    vmakamina: resolvedMakam,
    komisyonUyeleri: resolvedFiyatKomisyonu,
    muayeneKomisyonu: resolvedMuayeneKomisyonu,
  };
}
