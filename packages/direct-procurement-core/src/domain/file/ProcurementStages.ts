/**
 * Doğrudan Temin Aşama ve Belge Listesi — TEK DÜZENLEME DOSYASI
 *
 * Aşamalarda (1..5) ve Sidebar'da görünecek belgeleri değiştirmek, taşımak veya
 * sıralamak için aşağıdaki `STAGE_DOCUMENT_ITEMS` listesini düzenlemeniz yeterli.
 *
 * - `id`      : `templateRegistry` içindeki şablon kimliği (tire veya alt çizgi fark etmez)
 * - `label`   : Buton/kısa gösterim adı (opsiyonel; verilmezse registry title kullanılır)
 * - `toolbar` : İlgili aşama ekranının üst çubuğunda hızlı buton olarak gösterilsin mi?
 */

export interface StageDocumentItem {
  id: string;
  label?: string;
  toolbar?: boolean;
  /** Aynı şablona işaret eden alternatif/kısa Türkçe görünen adlar. */
  aliases?: string[];
}

export interface DocumentStageInfo {
  id: number;
  key: string;
  name: string;
  shortName: string;
  color: string;
  badgeBg: string;
  badgeText: string;
  categories: string[];
  items: StageDocumentItem[];
  /** `items` listesinden otomatik türetilir (geriye dönük uyumluluk için). */
  recommendedTemplates: string[];
}

export interface StageTemplateItem {
  id: string;
  category?: string;
  [key: string]: any;
}

function normalizeDocId(id: string): string {
  return id.trim().toLowerCase().replace(/_/g, "-");
}

/**
 * ⬇️ TÜM AŞAMA BELGELERİNİ BURADAN DÜZENLEYEBİLİRSİNİZ
 */
export const STAGE_DOCUMENT_ITEMS: Record<number, StageDocumentItem[]> = {
  // 0. İhtiyaç Raporu (bağımsız mod)
  0: [
    { id: "luzum-muzekkeresi", label: "Lüzum Müzekkeresi", toolbar: true },
    { id: "luzum-muzekkeresi-onay-eki", label: "Lüzum Onay Eki", toolbar: true },
  ],

  // 1. Aşama: İhtiyaç Listesi & Maliyet & Onay
  1: [
    { id: "ihtiyac-listesi", label: "İhtiyaç Listesi", toolbar: true },
    { id: "ihtiyac-talep-formu", label: "İhtiyaç Talep Formu", toolbar: true },
    { id: "luzum-muzekkeresi", label: "Lüzum Müzekkeresi", toolbar: true },
    { id: "luzum-muzekkeresi-onay-eki", label: "Lüzum Onay Eki", toolbar: true },
    {
      id: "dogrudan-temin-onay-belgesi",
      label: "Onay Belgesi",
      toolbar: true,
      aliases: ["Doğrudan Temin Onay Belgesi", "Sonuç Onay Belgesi"],
    },
    { id: "harcama-talimati", label: "Harcama Talimatı", toolbar: true },
    { id: "luzum-muzekkeresi-teslim-tesellum", label: "Lüzum Teslim Tesellüm" },
    { id: "komisyon-gorevlendirme-onayi", label: "Komisyon Görevlendirme Onayı" },
    { id: "komisyon-gorevlendirme-onayi-eki", label: "Komisyon Listesi Eki" },
    { id: "piyasa-fiyat-arastirma-gorevlendirmesi", label: "Piyasa Araştırma Görevlendirmesi" },
    { id: "son-alim-fiyat-cetveli", label: "Son Alım Fiyat Cetveli" },
  ],

  // 2. Aşama: Piyasa Fiyat Araştırması
  2: [
    {
      id: "yaklasik-maliyet-cetveli",
      label: "Yaklaşık Maliyet",
      toolbar: true,
      aliases: ["Yaklaşık Maliyet Cetveli"],
    },
    {
      id: "arastirma-mektubu",
      label: "Araştırma Mektubu",
      toolbar: true,
      aliases: ["Yaklaşık Maliyet Araştırma Mektubu"],
    },
    {
      id: "birim-fiyat-teklif-cetveli",
      label: "Birim Fiyat Cetveli",
      toolbar: true,
      aliases: ["Birim Fiyat Teklif Cetveli"],
    },
    {
      id: "piyasa-fiyat-arastirma-tutanagi",
      label: "Piyasa Araştırma Tutanağı",
      toolbar: true,
      aliases: ["Piyasa Fiyat Tutanağı"],
    },
    { id: "fiyat-arastirma-mektubu", label: "Fiyat Araştırma ve Teklif Mektubu" },
    { id: "birim-fiyat-teklif-mektubu", label: "Birim Fiyat Teklif Mektubu" },
    { id: "dagitim-cizelgesi", label: "Dağıtım Çizelgesi" },
    { id: "butce-sorgusu", label: "Bütçe Sorgusu" },
    { id: "odenek-ve-limit-durumu", label: "Ödenek ve Limit Durumu" },
  ],

  // 3. Aşama: Yüklenici & Sipariş İşlemleri
  3: [
    {
      id: "kabul-edilen-teklif",
      label: "Kabul Edilen Teklif",
      toolbar: true,
      aliases: ["Kabul ve Sipariş Formu"],
    },
    { id: "sozlesmeye-davet", label: "Sözleşmeye Davet", toolbar: true },
    { id: "dogrudan-temin-sozlesmesi", label: "Sözleşme", toolbar: true },
    { id: "siparis-mektubu", label: "Sipariş Mektubu" },
    { id: "siparis-formu", label: "Sipariş Formu" },
  ],

  // 4. Aşama: Muayene & Kabul & Ödeme
  4: [
    {
      id: "muayene-kabul-komisyonu",
      label: "Muayene Komisyonu",
      toolbar: true,
      aliases: ["Muayene Kabul Komisyonu Görevlendirmesi"],
    },
    {
      id: "muayene-kabul-tutanagi",
      label: "Muayene Tutanağı",
      toolbar: true,
      aliases: ["Muayene Kabul Tutanağı"],
    },
    { id: "hizmet-isleri-kabul-tutanagi", label: "Hizmet Kabul Tutanağı" },
    { id: "kik048-yapim-gecici-kabul-teklif", label: "KİK048 Geçici Kabul Teklif" },
    { id: "kik049-yapim-gecici-kabul-tutanagi", label: "KİK049 Geçici Kabul Tutanağı" },
    { id: "kik050-yapim-kesin-kabul-teklif", label: "KİK050 Kesin Kabul Teklif" },
    { id: "kik051-yapim-kesin-kabul-tutanagi", label: "KİK051 Kesin Kabul Tutanağı" },
    { id: "harcama-pusulasi", label: "Harcama Pusulası" },
    { id: "odeme-yazisi", label: "Ödeme Yazısı", toolbar: true },
    {
      id: "odeme-emri-belgesi",
      label: "Ödeme Emri Belgesi",
      aliases: ["Ödeme Emri"],
    },
    {
      id: "tasinir-islem-fisi",
      label: "Taşınır İşlem Fişi",
      aliases: ["TİF"],
    },
  ],

  // 5. Aşama: Klasör & Kapaklar
  5: [
    { id: "dogrudan-temin-dosyasi", label: "Dosya Kapağı", toolbar: true },
    { id: "dosya-kapagi", label: "Dosya Kapağı" },
    { id: "arsiv-etiketi", label: "Arşiv Etiketi", aliases: ["Klasör Kapağı"] },
  ],
};

function buildStage(
  stage: Omit<DocumentStageInfo, "items" | "recommendedTemplates">,
): DocumentStageInfo {
  const items = STAGE_DOCUMENT_ITEMS[stage.id] ?? [];
  return {
    ...stage,
    items,
    recommendedTemplates: items.map((item) => item.id),
  };
}

export const REQUIREMENTS_REPORT_STAGE: DocumentStageInfo = buildStage({
  id: 0,
  key: "ihtiyac-raporu",
  name: "İhtiyaç Raporu Belgeleri",
  shortName: "İhtiyaç Raporu",
  color: "emerald",
  badgeBg:
    "bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800",
  badgeText: "text-emerald-700 dark:text-emerald-300",
  categories: ["ihtiyac-raporu", "İhtiyaç & Talep"],
});

export const DOCUMENT_STAGES: DocumentStageInfo[] = [
  buildStage({
    id: 1,
    key: "1-ihtiyac-tespiti-ve-baslangic",
    name: "1. Aşama: İhtiyaç Listesi & Maliyet & Onay",
    shortName: "1. İhtiyaç Listesi & Maliyet & Onay",
    color: "blue",
    badgeBg:
      "bg-blue-100 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800",
    badgeText: "text-blue-700 dark:text-blue-300",
    categories: [
      "1-ihtiyac-tespiti-ve-baslangic",
      "Hazırlık & İhtiyaç",
      "1. İhtiyaç Tespiti & Başlangıç",
    ],
  }),
  buildStage({
    id: 2,
    key: "2-piyasa-fiyat-arastirmasi",
    name: "2. Aşama: Piyasa Fiyat Araştırması",
    shortName: "2. Piyasa Fiyat Araştırması",
    color: "indigo",
    badgeBg:
      "bg-indigo-100 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-800",
    badgeText: "text-indigo-700 dark:text-indigo-300",
    categories: [
      "2-piyasa-fiyat-arastirmasi",
      "Teklifler & Piyasa",
      "2. Piyasa Fiyat Araştırması",
    ],
  }),
  buildStage({
    id: 3,
    key: "3-siparis-ve-sozlesme",
    name: "3. Aşama: Yüklenici & Sipariş İşlemleri",
    shortName: "3. Yüklenici & Sipariş İşlemleri",
    color: "purple",
    badgeBg:
      "bg-purple-100 dark:bg-purple-950/60 border-purple-300 dark:border-purple-800",
    badgeText: "text-purple-700 dark:text-purple-300",
    categories: [
      "3-siparis-ve-sozlesme",
      "Sipariş & Sözleşme",
      "3. Sipariş & Sözleşme",
    ],
  }),
  buildStage({
    id: 4,
    key: "4-kabul-ve-odeme-islemleri",
    name: "4. Aşama: Muayene & Kabul & Ödeme",
    shortName: "4. Muayene & Kabul & Ödeme",
    color: "teal",
    badgeBg:
      "bg-teal-100 dark:bg-teal-950/60 border-teal-300 dark:border-teal-800",
    badgeText: "text-teal-700 dark:text-teal-300",
    categories: [
      "4-kabul-ve-odeme-islemleri",
      "Muayene & Kabul & Ödeme",
      "4. Kabul & Muayene",
    ],
  }),
  buildStage({
    id: 5,
    key: "5-klasor-ve-kapaklar",
    name: "5. Aşama: Klasör & Kapaklar",
    shortName: "5. Klasör & Kapaklar",
    color: "amber",
    badgeBg:
      "bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800",
    badgeText: "text-amber-700 dark:text-amber-300",
    categories: [
      "5-klasor-ve-kapaklar",
      "Klasör & Kapaklar",
      "Kapak & Arşiv",
      "5. Klasör & Kapak",
    ],
  }),
];

/**
 * Belirli bir aşamaya ait tüm belge tanımlarını sırasıyla döner.
 */
export function getStageDocumentItems(stageId: number): StageDocumentItem[] {
  return STAGE_DOCUMENT_ITEMS[stageId] ?? [];
}

/**
 * Belirli bir aşamanın ekran üst çubuğunda (`toolbar: true`) gösterilecek buton belgelerini döner.
 */
export function getStageToolbarItems(stageId: number): StageDocumentItem[] {
  return (STAGE_DOCUMENT_ITEMS[stageId] ?? []).filter((item) => item.toolbar);
}

/**
 * ID veya key'e göre aşama bilgisini döner.
 */
export function getStageById(
  stageIdOrKey?: number | string | null,
): DocumentStageInfo | undefined {
  if (stageIdOrKey === undefined || stageIdOrKey === null) return undefined;
  if (
    stageIdOrKey === 0 || stageIdOrKey === "ihtiyac-raporu" ||
    stageIdOrKey === "0"
  ) {
    return REQUIREMENTS_REPORT_STAGE;
  }

  const num = typeof stageIdOrKey === "number"
    ? stageIdOrKey
    : parseInt(String(stageIdOrKey), 10);
  if (!isNaN(num)) {
    return DOCUMENT_STAGES.find((s) => s.id === num);
  }

  const keyStr = String(stageIdOrKey).toLowerCase();
  return (
    DOCUMENT_STAGES.find(
      (s) =>
        s.key.toLowerCase().includes(keyStr) ||
        s.categories.some((c) => c.toLowerCase().includes(keyStr)),
    ) || DOCUMENT_STAGES[0]
  );
}

/**
 * Verilen şablon kimliği ve kategorisine göre ait olduğu aşamayı belirler.
 * Önce `STAGE_DOCUMENT_ITEMS` içindeki açık ID eşleşmesine bakar; bulunamazsa kategoriye düşer.
 */
export function getStageForTemplate(
  templateId?: string | null,
  category?: string | null,
  sourceKind?: string | null,
): DocumentStageInfo {
  if (sourceKind === "ihtiyacRaporu") {
    return REQUIREMENTS_REPORT_STAGE;
  }

  if (templateId) {
    const cleanId = normalizeDocId(templateId);
    const matched = DOCUMENT_STAGES.find((s) =>
      s.items.some((item) => normalizeDocId(item.id) === cleanId)
    );
    if (matched) return matched;
  }

  if (category) {
    const cleanCat = category.toLowerCase();
    if (cleanCat.includes("ihtiyac-raporu")) return REQUIREMENTS_REPORT_STAGE;
    const matched = DOCUMENT_STAGES.find((s) =>
      s.categories.some(
        (c) =>
          cleanCat.includes(c.toLowerCase()) ||
          c.toLowerCase().includes(cleanCat),
      )
    );
    if (matched) return matched;
  }

  return DOCUMENT_STAGES[0];
}

/**
 * Belirli bir aşamadaki şablon seçeneklerini filtreler ve `STAGE_DOCUMENT_ITEMS` sırasına göre dizer.
 */
export function filterTemplatesByStage<
  T extends { id: string; category?: string },
>(
  stageId: number,
  templates: T[],
): T[] {
  const stageItems = STAGE_DOCUMENT_ITEMS[stageId];
  if (stageId === 0) {
    const allowedIds = new Set((stageItems ?? []).map((item) => normalizeDocId(item.id)));
    return templates.filter(
      (t) =>
        allowedIds.has(normalizeDocId(t.id)) ||
        t.category?.includes("ihtiyac-raporu"),
    );
  }

  const stage = DOCUMENT_STAGES.find((s) => s.id === stageId);
  if (!stage) return templates;

  const orderMap = new Map<string, number>();
  stage.items.forEach((item, idx) => {
    orderMap.set(normalizeDocId(item.id), idx);
  });

  const matched = templates.filter((t) => {
    const nid = normalizeDocId(t.id);
    if (orderMap.has(nid)) return true;
    if (
      t.category &&
      stage.categories.some((c) =>
        t.category!.toLowerCase().includes(c.toLowerCase())
      )
    ) {
      return true;
    }
    return false;
  });

  return matched.sort((a, b) => {
    const idxA = orderMap.get(normalizeDocId(a.id)) ?? Number.MAX_SAFE_INTEGER;
    const idxB = orderMap.get(normalizeDocId(b.id)) ?? Number.MAX_SAFE_INTEGER;
    return idxA - idxB;
  });
}

/**
 * Kılavuzlu modda bir sonraki veya bir önceki şablonu bulur.
 */
export function getAdjacentStageTemplate<
  T extends { id: string; category?: string },
>(
  currentDocId: string,
  stageId: number,
  templates: T[],
  direction: "next" | "prev",
): T | undefined {
  const stageTemplates = filterTemplatesByStage(stageId, templates);
  if (stageTemplates.length <= 1) return undefined;

  const targetId = normalizeDocId(currentDocId);
  const currentIndex = stageTemplates.findIndex(
    (t) => normalizeDocId(t.id) === targetId,
  );

  if (currentIndex === -1) {
    return direction === "next" ? stageTemplates[0] : undefined;
  }

  if (direction === "next") {
    return currentIndex < stageTemplates.length - 1
      ? stageTemplates[currentIndex + 1]
      : undefined;
  } else {
    return currentIndex > 0 ? stageTemplates[currentIndex - 1] : undefined;
  }
}

/**
 * Türkçe karakterleri koruyarak belge adı/etiketi eşleştirmesi için metni normalize eder.
 */
export function normalizeDocumentLabel(raw?: string | null): string {
  return (raw || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-zçğıöşü0-9]+/g, " ")
    .trim();
}

const DOCUMENT_LABEL_TO_CODE_CACHE: Map<string, string> = (() => {
  const map = new Map<string, string>();
  const register = (key: string | undefined, id: string) => {
    if (!key) return;
    const norm = normalizeDocumentLabel(key);
    if (norm && !map.has(norm)) {
      map.set(norm, id);
    }
  };

  for (const stageId of Object.keys(STAGE_DOCUMENT_ITEMS).map(Number)) {
    for (const item of STAGE_DOCUMENT_ITEMS[stageId] ?? []) {
      register(item.id, item.id);
      register(item.label, item.id);
      if (item.aliases) {
        for (const alias of item.aliases) {
          register(alias, item.id);
        }
      }
    }
  }
  return map;
})();

/**
 * Belge adı, kısa etiketi veya şablon kodunu `STAGE_DOCUMENT_ITEMS` üzerinden
 * tek doğruluk kaynağından şablon koduna çözümler.
 */
export function resolveDocumentTemplateCode(
  labelOrCode?: string | null,
): string {
  const norm = normalizeDocumentLabel(labelOrCode);
  if (!norm) return "";
  return DOCUMENT_LABEL_TO_CODE_CACHE.get(norm) || norm.replace(/\s+/g, "-");
}

/**
 * Yüklenen veya arşivlenen bir belge dosya/başlık adından en uygun şablon kodunu tahmin eder.
 * İmzalı belge yükleme ve evrak akışı ekranlarında tek ortak heuristik olarak kullanılır.
 */
export function guessDocumentTemplateCodeFromFileName(
  fileName?: string | null,
): string {
  const lower = (fileName || "").toLocaleLowerCase("tr-TR");
  if (!lower) return "";

  if (
    (lower.includes("ihtiyaç") || lower.includes("ihtiyac")) &&
    (lower.includes("liste") || lower.includes("icmal"))
  ) {
    return "ihtiyac-listesi";
  }
  if (
    lower.includes("talep") ||
    lower.includes("lüzum") ||
    lower.includes("luzum") ||
    lower.includes("müzekkere") ||
    lower.includes("muzekkere")
  ) {
    return "ihtiyac-talep-formu";
  }
  if (lower.includes("ihtiyaç") || lower.includes("ihtiyac")) {
    return "ihtiyac-listesi";
  }
  if (lower.includes("harcama") && lower.includes("talimat")) {
    return "harcama-talimati";
  }
  if (lower.includes("onay")) {
    return "dogrudan-temin-onay-belgesi";
  }
  if (
    lower.includes("görev") ||
    lower.includes("gorev") ||
    lower.includes("atama")
  ) {
    return "piyasa-fiyat-arastirma-gorevlendirmesi";
  }
  if (
    (lower.includes("teklif") && lower.includes("isteme")) ||
    (lower.includes("fiyat") && lower.includes("mektup"))
  ) {
    return "fiyat-arastirma-mektubu";
  }
  if (lower.includes("birim") && lower.includes("fiyat")) {
    return "birim-fiyat-teklif-mektubu";
  }
  if (
    lower.includes("piyasa") ||
    lower.includes("tutanak") ||
    lower.includes("arastirma") ||
    lower.includes("araştırma")
  ) {
    return "piyasa-fiyat-arastirma-tutanagi";
  }
  if (lower.includes("maliyet")) {
    return "yaklasik-maliyet-cetveli";
  }
  if (lower.includes("kabul") && lower.includes("teklif")) {
    return "kabul-edilen-teklif";
  }
  if (
    lower.includes("karar") ||
    lower.includes("sonuç") ||
    lower.includes("sonuc")
  ) {
    return "dogrudan-temin-onay-belgesi";
  }
  if (lower.includes("sözleşme") || lower.includes("sozlesme")) {
    return "dogrudan-temin-sozlesmesi";
  }
  if (lower.includes("sipariş") || lower.includes("siparis")) {
    return "fiyat-arastirma-mektubu";
  }
  if (lower.includes("muayene") || lower.includes("kabul")) {
    return "muayene-kabul-tutanagi";
  }
  if (
    lower.includes("teslim") ||
    lower.includes("tesellüm") ||
    lower.includes("tesellum")
  ) {
    return "luzum-muzekkeresi-teslim-tesellum";
  }
  if (
    lower.includes("ödeme") ||
    lower.includes("odeme") ||
    lower.includes("mif") ||
    lower.includes("tahakkuk")
  ) {
    return "odeme-yazisi";
  }
  if (lower.includes("pusula") || lower.includes("makbuz")) {
    return "harcama-pusulasi";
  }
  return "";
}
