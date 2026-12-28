import { create } from "zustand";
import {
  DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
  MONTHLY_CLOSING_RULE_SETTINGS_KEY,
  normalizeMonthlyClosingRuleSettings,
  parseMonthlyClosingRuleSettings,
  type MonthlyClosingRuleSettings,
} from "../../../shared/monthlyClosingRule";

export interface ItemChangeAlertSettings {
  enabled: boolean;
  warnOnOnayBelgesi: boolean;
  warnOnPiyasaArastirmasi: boolean;
  warnOnIhtiyacBelgeleri: boolean;
  warnOnSozlesmeKabul: boolean;
  warnOnEdit: boolean;
  warnOnDelete: boolean;
  warnOnExcelAndSync: boolean;
}

export const DEFAULT_ITEM_CHANGE_ALERT_SETTINGS: ItemChangeAlertSettings = {
  enabled: true,
  warnOnOnayBelgesi: true,
  warnOnPiyasaArastirmasi: true,
  warnOnIhtiyacBelgeleri: true,
  warnOnSozlesmeKabul: true,
  warnOnEdit: true,
  warnOnDelete: true,
  warnOnExcelAndSync: true,
};

const ITEM_CHANGE_ALERT_STORAGE_KEY = "temin_item_change_alert_settings";

function parseItemChangeAlertSettings(
  raw: string | null | undefined,
): ItemChangeAlertSettings {
  if (!raw) return { ...DEFAULT_ITEM_CHANGE_ALERT_SETTINGS };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_ITEM_CHANGE_ALERT_SETTINGS };
    }
    return {
      enabled: parsed.enabled !== false,
      warnOnOnayBelgesi: parsed.warnOnOnayBelgesi !== false,
      warnOnPiyasaArastirmasi: parsed.warnOnPiyasaArastirmasi !== false,
      warnOnIhtiyacBelgeleri: parsed.warnOnIhtiyacBelgeleri !== false,
      warnOnSozlesmeKabul: parsed.warnOnSozlesmeKabul !== false,
      warnOnEdit: parsed.warnOnEdit !== false,
      warnOnDelete: parsed.warnOnDelete !== false,
      warnOnExcelAndSync: parsed.warnOnExcelAndSync !== false,
    };
  } catch {
    return { ...DEFAULT_ITEM_CHANGE_ALERT_SETTINGS };
  }
}

interface SettingsState {
  activeKurumId: number;
  setActiveKurumId: (id: number) => void;
  institutionName: string;
  institutionLogo: string | null;
  logoLeft: string | null;
  logoRight: string | null;
  showLogoLeft: boolean;
  showLogoRight: boolean;
  adminName: string;
  adminTitle: string;
  adminUsername: string;
  eButceKodu: string;
  say2000iKodu: string;
  detsisKodu: string;
  themeLightVars: string;
  themeDarkVars: string;
  limitType: string;
  finansmanKodu: string;
  institutionType: string;
  subInstitutionType: string;
  customSubInstitutionLabel: string;
  customSubInstitutionKurumumuz: string;
  customSubInstitutionKurumunuz: string;
  customSubInstitutionKurumu: string;
  customSubInstitutionKurumlari: string;
  kurumsalKod: string;
  fonksiyonelKod: string;
  muhasebeBirimKodu: string;
  muhasebeBirimAdi: string;
  harcamaBirimKodu: string;
  harcamaBirimAdi: string;
  setSubInstitutionType: (type: string) => void;
  ekapDonemKurali: string;
  isDisclaimerAccepted: boolean;
  disableDocumentGuidance: boolean;
  setDisableDocumentGuidance: (val: boolean) => void;
  unifiedStepperMode: boolean;
  setUnifiedStepperMode: (val: boolean) => void;
  setInstitutionName: (name: string) => void;
  setInstitutionLogo: (logo: string | null) => void;
  setAdminName: (name: string) => void;
  setAdminTitle: (title: string) => void;
  setAdminUsername: (username: string) => void;
  setEButceKodu: (code: string) => void;
  setSay2000iKodu: (code: string) => void;
  setDetsisKodu: (code: string) => void;
  setThemeLightVars: (vars: string) => void;
  setThemeDarkVars: (vars: string) => void;
  setLimitType: (limitType: string) => void;
  setFinansmanKodu: (finansmanKodu: string) => void;
  setInstitutionType: (type: string) => void;
  setKurumsalKod: (val: string) => void;
  setFonksiyonelKod: (val: string) => void;
  setMuhasebeBirimKodu: (val: string) => void;
  setMuhasebeBirimAdi: (val: string) => void;
  setHarcamaBirimKodu: (val: string) => void;
  setHarcamaBirimAdi: (val: string) => void;
  disclaimerHistory: string;
  setDisclaimerHistory: (history: string) => void;
  setDisclaimerAccepted: (val: boolean) => void;
  setShowLogoLeft: (val: boolean) => void;
  setShowLogoRight: (val: boolean) => void;
  trashRetentionDays: number;
  setTrashRetentionDays: (days: number) => void;
  isAiConfigured: boolean;
  aiProvider: string;
  defaultKurumIci: boolean;
  setDefaultKurumIci: (val: boolean) => Promise<void>;
  useDesktopUserAsDefault: boolean;
  setUseDesktopUserAsDefault: (val: boolean) => Promise<void>;
  alwaysShowQuickMenu: boolean;
  setAlwaysShowQuickMenu: (val: boolean) => Promise<void>;
  autoAddItemsToLibrary: boolean;
  setAutoAddItemsToLibrary: (val: boolean) => Promise<void>;
  layoutMode: "advanced" | "simple";
  setLayoutMode: (mode: "advanced" | "simple") => void;
  itemChangeAlertSettings: ItemChangeAlertSettings;
  updateItemChangeAlertSettings: (
    patch: Partial<ItemChangeAlertSettings>,
  ) => Promise<void>;
  monthlyClosingRuleSettings: MonthlyClosingRuleSettings;
  updateMonthlyClosingRuleSettings: (
    patch: Partial<MonthlyClosingRuleSettings>,
  ) => Promise<void>;
  resetMonthlyClosingRuleSettings: () => Promise<void>;
  loadSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  activeKurumId: 1,
  setActiveKurumId: (id) => set({ activeKurumId: id }),
  institutionName: "Kurum Bilgisi Bekleniyor...",
  institutionLogo: null,
  logoLeft: null,
  logoRight: null,
  showLogoLeft: true,
  showLogoRight: true,
  defaultKurumIci: true,
  setDefaultKurumIci: async (val: boolean) => {
    set({ defaultKurumIci: val });
    try {
      if (window.electron?.ipcRenderer) {
        await window.electron.ipcRenderer.invoke("db:save-settings", {
          defaultKurumIci: String(val),
        });
      }
    } catch (e) {
      console.error("Failed to save defaultKurumIci setting:", e);
    }
  },
  useDesktopUserAsDefault: false,
  setUseDesktopUserAsDefault: async (val: boolean) => {
    set({ useDesktopUserAsDefault: val });
    try {
      if (window.electron?.ipcRenderer) {
        await window.electron.ipcRenderer.invoke("db:save-settings", {
          useDesktopUserAsDefault: String(val),
        });
      }
    } catch (e) {
      console.error("Failed to save useDesktopUserAsDefault setting:", e);
    }
  },
  alwaysShowQuickMenu: true,
  setAlwaysShowQuickMenu: async (val: boolean) => {
    set({ alwaysShowQuickMenu: val });
    try {
      if (window.electron?.ipcRenderer) {
        await window.electron.ipcRenderer.invoke("db:save-settings", {
          alwaysShowQuickMenu: String(val),
        });
      }
    } catch (e) {
      console.error("Failed to save alwaysShowQuickMenu setting:", e);
    }
  },
  autoAddItemsToLibrary: typeof window !== "undefined"
    ? localStorage.getItem("temin_auto_add_items_to_library") !== "false"
    : true,
  setAutoAddItemsToLibrary: async (val: boolean) => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("temin_auto_add_items_to_library", String(val));
      } catch {
        // ignore storage quota errors
      }
    }
    set({ autoAddItemsToLibrary: val });
    try {
      if (window.electron?.ipcRenderer) {
        await window.electron.ipcRenderer.invoke("db:save-settings", {
          autoAddItemsToLibrary: String(val),
        });
      }
    } catch (e) {
      console.error("Failed to save autoAddItemsToLibrary setting:", e);
    }
  },
  layoutMode: "advanced",
  setLayoutMode: () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("temin_layout_mode", "advanced");
    }
    set({ layoutMode: "advanced" });
    if (typeof window !== "undefined" && window.electron?.ipcRenderer) {
      window.electron.ipcRenderer
        .invoke("db:save-settings", {
          layoutMode: "advanced",
        })
        .catch(() => {});
    }
  },
  itemChangeAlertSettings: parseItemChangeAlertSettings(
    typeof window !== "undefined"
      ? localStorage.getItem(ITEM_CHANGE_ALERT_STORAGE_KEY)
      : null,
  ),
  updateItemChangeAlertSettings: async (
    patch: Partial<ItemChangeAlertSettings>,
  ) => {
    const next: ItemChangeAlertSettings = {
      ...get().itemChangeAlertSettings,
      ...patch,
    };
    set({ itemChangeAlertSettings: next });
    const serialized = JSON.stringify(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(ITEM_CHANGE_ALERT_STORAGE_KEY, serialized);
      } catch {
        // ignore storage quota errors
      }
    }
    try {
      if (typeof window !== "undefined" && window.electron?.ipcRenderer) {
        await window.electron.ipcRenderer.invoke("db:save-settings", {
          itemChangeAlertSettings: serialized,
        });
      }
    } catch (e) {
      console.error("Failed to save itemChangeAlertSettings:", e);
    }
  },
  monthlyClosingRuleSettings: parseMonthlyClosingRuleSettings(
    typeof window !== "undefined"
      ? localStorage.getItem(MONTHLY_CLOSING_RULE_SETTINGS_KEY)
      : null,
  ),
  updateMonthlyClosingRuleSettings: async (
    patch: Partial<MonthlyClosingRuleSettings>,
  ) => {
    const next = normalizeMonthlyClosingRuleSettings({
      ...get().monthlyClosingRuleSettings,
      ...patch,
    });
    set({ monthlyClosingRuleSettings: next });
    const serialized = JSON.stringify(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(MONTHLY_CLOSING_RULE_SETTINGS_KEY, serialized);
      } catch {
        // ignore storage quota errors
      }
    }
    try {
      if (typeof window !== "undefined" && window.electron?.ipcRenderer) {
        await window.electron.ipcRenderer.invoke("db:save-settings", {
          [MONTHLY_CLOSING_RULE_SETTINGS_KEY]: serialized,
        });
      }
    } catch (e) {
      console.error("Failed to save monthlyClosingRuleSettings:", e);
    }
  },
  resetMonthlyClosingRuleSettings: async () => {
    await get().updateMonthlyClosingRuleSettings({
      ...DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
      extraHolidays: [],
    });
  },
  adminName: "Sistem Yöneticisi",
  adminTitle: "Destek Sorumlusu",
  adminUsername: "admin",
  eButceKodu: "",
  say2000iKodu: "",
  detsisKodu: "",
  themeLightVars: "",
  themeDarkVars: "",
  limitType: "diger",
  finansmanKodu: "5",
  institutionType: "",
  subInstitutionType: "belediye",
  customSubInstitutionLabel: "",
  customSubInstitutionKurumumuz: "",
  customSubInstitutionKurumunuz: "",
  customSubInstitutionKurumu: "",
  customSubInstitutionKurumlari: "",
  kurumsalKod: "",
  fonksiyonelKod: "",
  muhasebeBirimKodu: "",
  muhasebeBirimAdi: "",
  harcamaBirimKodu: "",
  harcamaBirimAdi: "",
  ekapDonemKurali: "",
  isDisclaimerAccepted: true,
  disableDocumentGuidance: true,
  unifiedStepperMode: true,
  disclaimerHistory: "[]",
  isAiConfigured: false,
  aiProvider: "gemini",
  trashRetentionDays: 30,
  setTrashRetentionDays: (val) => set({ trashRetentionDays: val }),
  setDisableDocumentGuidance: (val) => set({ disableDocumentGuidance: val }),
  setUnifiedStepperMode: (val) => set({ unifiedStepperMode: val }),
  setShowLogoLeft: (val) => set({ showLogoLeft: val }),
  setShowLogoRight: (val) => set({ showLogoRight: val }),
  setInstitutionName: (name) => set({ institutionName: name }),
  setInstitutionLogo: (logo) => set({ institutionLogo: logo }),
  setAdminName: (name) => set({ adminName: name }),
  setAdminTitle: (title) => set({ adminTitle: title }),
  setAdminUsername: (username) => set({ adminUsername: username }),
  setEButceKodu: (code) => set({ eButceKodu: code }),
  setSay2000iKodu: (code) => set({ say2000iKodu: code }),
  setDetsisKodu: (code) => set({ detsisKodu: code }),
  setThemeLightVars: (vars) => set({ themeLightVars: vars }),
  setThemeDarkVars: (vars) => set({ themeDarkVars: vars }),
  setLimitType: (limitType) => set({ limitType }),
  setFinansmanKodu: (finansmanKodu) => set({ finansmanKodu }),
  setInstitutionType: (type) => set({ institutionType: type }),
  setSubInstitutionType: (type) => set({ subInstitutionType: type }),
  setKurumsalKod: (val) => set({ kurumsalKod: val }),
  setFonksiyonelKod: (val) => set({ fonksiyonelKod: val }),
  setMuhasebeBirimKodu: (val) => set({ muhasebeBirimKodu: val }),
  setMuhasebeBirimAdi: (val) => set({ muhasebeBirimAdi: val }),
  setHarcamaBirimKodu: (val) => set({ harcamaBirimKodu: val }),
  setHarcamaBirimAdi: (val) => set({ harcamaBirimAdi: val }),
  setEkapDonemKurali: (val) => set({ ekapDonemKurali: val }),
  setDisclaimerHistory: (history) => set({ disclaimerHistory: history }),
  setDisclaimerAccepted: (val) => set({ isDisclaimerAccepted: val }),
  loadSettings: async () => {
    try {
      const settings = await window.electron.ipcRenderer.invoke(
        "db:get-settings",
      );
      const aiProvider = settings.ai_provider || "gemini";
      const activeAiKey = aiProvider === "gemini"
        ? settings.ai_gemini_api_key
        : aiProvider === "openai"
        ? settings.ai_openai_api_key
        : settings.ai_anthropic_api_key;
      const isAiConfigured = Boolean(
        activeAiKey?.trim() ||
          settings.ai_gemini_api_key?.trim() ||
          settings.ai_openai_api_key?.trim() ||
          settings.ai_anthropic_api_key?.trim(),
      );

      const cleanSettingText = (val: string | null | undefined, depth = 0): string => {
        if (!val || depth > 4) return "";
        const trimmed = String(val).trim();
        if (
          trimmed === "" ||
          trimmed === '""' ||
          trimmed === "''" ||
          trimmed === "[]" ||
          trimmed === '["[]"]' ||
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
            if (typeof parsed === "string") return cleanSettingText(parsed, depth + 1);
            if (Array.isArray(parsed)) {
              const cleaned = parsed
                .map((item) => cleanSettingText(String(item ?? ""), depth + 1))
                .filter(Boolean);
              return cleaned[cleaned.length - 1] || "";
            }
          } catch {
            // keep trimmed
          }
        }
        return trimmed;
      };

      const cleanLogoUrl = (val: string | null | undefined): string | null => {
        const cleaned = cleanSettingText(val);
        return cleaned || null;
      };

      set({
        activeKurumId: parseInt(settings.activeKurumId || "1", 10) || 1,
        institutionName:
          cleanSettingText(settings.institutionName) || "Kurum Adı Bulunamadı",
        institutionLogo: cleanLogoUrl(settings.institutionLogo),
        logoLeft: cleanLogoUrl(settings.logoLeft),
        logoRight: cleanLogoUrl(settings.logoRight),
        showLogoLeft: settings.showLogoLeft !== "false",
        showLogoRight: settings.showLogoRight !== "false",
        adminName: cleanSettingText(settings.adminName) || "Sistem Yöneticisi",
        adminTitle: cleanSettingText(settings.adminTitle) || "Destek Sorumlusu",
        adminUsername: cleanSettingText(settings.adminUsername) || "admin",
        eButceKodu: cleanSettingText(settings.eButceKodu),
        say2000iKodu: cleanSettingText(settings.say2000iKodu),
        detsisKodu: cleanSettingText(settings.detsisKodu),
        themeLightVars: settings.themeLightVars || "",
        themeDarkVars: settings.themeDarkVars || "",
        limitType: settings.limitType || "diger",
        finansmanKodu: settings.finansmanKodu || "5",
        institutionType: settings.institutionType || "",
        subInstitutionType: settings.subInstitutionType || "belediye",
        customSubInstitutionLabel: settings.customSubInstitutionLabel || "",
        customSubInstitutionKurumumuz: settings.customSubInstitutionKurumumuz ||
          "",
        customSubInstitutionKurumunuz: settings.customSubInstitutionKurumunuz ||
          "",
        customSubInstitutionKurumu: settings.customSubInstitutionKurumu || "",
        customSubInstitutionKurumlari: settings.customSubInstitutionKurumlari ||
          "",
        kurumsalKod: settings.kurumsalKod || "",
        fonksiyonelKod: settings.fonksiyonelKod || "",
        muhasebeBirimKodu: settings.muhasebeBirimKodu || "",
        muhasebeBirimAdi: settings.muhasebeBirimAdi || "",
        harcamaBirimKodu: settings.harcamaBirimKodu || "",
        harcamaBirimAdi: settings.harcamaBirimAdi || "",
        ekapDonemKurali: settings.ekapDonemKurali || "",
        disableDocumentGuidance: settings.disableDocumentGuidance !== "false",
        disclaimerHistory: settings.disclaimerHistory || "[]",
        trashRetentionDays: parseInt(settings.trashRetentionDays || "30", 10) ||
          30,
        isAiConfigured,
        aiProvider,
        defaultKurumIci: settings.defaultKurumIci !== undefined
          ? settings.defaultKurumIci !== "false"
          : true,
        useDesktopUserAsDefault: settings.useDesktopUserAsDefault === "true",
        alwaysShowQuickMenu: settings.alwaysShowQuickMenu !== undefined
          ? settings.alwaysShowQuickMenu !== "false"
          : true,
        autoAddItemsToLibrary: settings.autoAddItemsToLibrary !== undefined
          ? settings.autoAddItemsToLibrary !== "false"
          : typeof window !== "undefined"
          ? localStorage.getItem("temin_auto_add_items_to_library") !== "false"
          : true,
        layoutMode: "advanced",
        itemChangeAlertSettings: parseItemChangeAlertSettings(
          settings.itemChangeAlertSettings ||
            (typeof window !== "undefined"
              ? localStorage.getItem(ITEM_CHANGE_ALERT_STORAGE_KEY)
              : null),
        ),
        monthlyClosingRuleSettings: parseMonthlyClosingRuleSettings(
          settings[MONTHLY_CLOSING_RULE_SETTINGS_KEY] ||
            (typeof window !== "undefined"
              ? localStorage.getItem(MONTHLY_CLOSING_RULE_SETTINGS_KEY)
              : null),
        ),
        // Sorumluluk/kullanım koşulları NSIS kurulum aşamasında onaylanır
        isDisclaimerAccepted: true,
      });
    } catch (error) {
      console.error("Ayarlar yüklenemedi:", error);
      set({
        institutionName: "Kurum Adı Bulunamadı",
        institutionLogo: null,
        logoLeft: null,
        logoRight: null,
        showLogoLeft: true,
        showLogoRight: true,
        adminName: "Sistem Yöneticisi",
        adminTitle: "Destek Sorumlusu",
        adminUsername: "admin",
        eButceKodu: "",
        say2000iKodu: "",
        detsisKodu: "",
        themeLightVars: "",
        themeDarkVars: "",
        limitType: "diger",
        finansmanKodu: "5",
        institutionType: "",
        subInstitutionType: "belediye",
        customSubInstitutionLabel: "",
        customSubInstitutionKurumumuz: "",
        customSubInstitutionKurumunuz: "",
        customSubInstitutionKurumu: "",
        customSubInstitutionKurumlari: "",
        kurumsalKod: "",
        fonksiyonelKod: "",
        muhasebeBirimKodu: "",
        muhasebeBirimAdi: "",
        harcamaBirimKodu: "",
        harcamaBirimAdi: "",
        ekapDonemKurali: "",
        disableDocumentGuidance: true,
        disclaimerHistory: "[]",
        isDisclaimerAccepted: true,
        isAiConfigured: false,
        aiProvider: "gemini",
      });
    }
  },
}));
