import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyRefreshPolicy,
  IhtiyacListesiType,
  isMuayeneOrKabulTemplate,
  resolveDossierCommissionForTemplate,
} from "@temin360/document-templates";
import {
  DocumentEngine,
  splitDocumentIntoLayers,
} from "@worksuite-360/document-engine";
import { useWorkspaceStore } from "../../../../../store/workspaceStore";
import { useSettingsStore } from "../../../../../store/settingsStore";
import {
  clearDraftBackupFromStorage,
  computeEditorDirtyDiff,
  type DocumentEditorConflictState,
  useGlobalDocumentPreviewStore,
} from "../../../../../store/globalDocumentPreviewStore";
import { getProcurementClient } from "../../../../../services/procurement/procurementClient";
import { useClickOutside } from "../../../../../hooks/useClickOutside";
import { DocumentSource, Personel } from "../types";
import {
  resolveTemplateConfig,
  TEMPLATE_OPTIONS,
  TemplateOptionItem,
} from "../utils";
import { documentPreloadService } from "../../../../../services/documentPreloadService";
import { ihtiyacRaporuService } from "../../../../../services/ihtiyacRaporuService";
import {
  getDirectRotaConfig,
  getRotaConfigForTemplate,
  resolveTemplateRouteForDocument,
} from "../../../../../services/rotaDefaultsService";
import {
  compileDocumentHtml,
  compileDocumentHtmlViaEngine,
  exportDocumentDocx,
  exportDocumentPdf,
  openPdfPreview,
  refreshDocumentFromDb,
  saveDocumentToDb,
  sourceResolvers as resolvers,
  UseDocumentPreviewDataParams,
  useDocumentPreviewScale,
} from "./helpers";
import { invalidateDosyaListsCache, loadDosyaLists } from "./helpers/sourceResolvers";
import { dialogs } from "@renderer/components/ui/alertDialogContext";

const LARGE_MEDIA_FINGERPRINT_KEYS = new Set(["solLogo", "sagLogo", "ortaLogo"]);
const MEDIA_FINGERPRINT_CACHE = new Map<string, string>();
const MAX_MEDIA_CACHE_ENTRIES = 24;

/**
 * Büyük base64 görsel dizgeleri için 64-bit çift şeritli deterministik parmak izi
 * (FNV-1a + bağımsız karıştırıcı şerit + tam uzunluk) üretir.
 * Aynı görsel referansı tekrar geldiğinde O(1) önbellekten döner; 1 baytlık
 * değişiklikte dahi parmak izi değişir. Gerçek formData / kayıt verisi asla değiştirilmez.
 */
function fingerprintLargeMediaValue(value: unknown): unknown {
  if (typeof value !== "string" || value.length <= 256) {
    return value;
  }
  const cached = MEDIA_FINGERPRINT_CACHE.get(value);
  if (cached !== undefined) {
    return cached;
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x050c5d1f;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + ((i & 0xff) << 8);
    h2 = Math.imul(h2, 0x85ebca6b);
    h2 = (h2 << 13) | (h2 >>> 19);
  }
  const hex64 =
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0");
  const fp = `__media:${value.length}:${hex64}`;
  if (MEDIA_FINGERPRINT_CACHE.size >= MAX_MEDIA_CACHE_ENTRIES) {
    const oldestKey = MEDIA_FINGERPRINT_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      MEDIA_FINGERPRINT_CACHE.delete(oldestKey);
    }
  }
  MEDIA_FINGERPRINT_CACHE.set(value, fp);
  return fp;
}

export function buildComparableSnapshot(
  data: Record<string, any> | null | undefined,
  showLeft: boolean,
  showRight: boolean,
  orient: "portrait" | "landscape",
): string {
  const {
    resolvedRoute: _ignoreResolvedRoute,
    _hasSavedSnapshot: _ignoreHasSavedSnapshot,
    _isBaseDefaultAntet: _ignoreIsBaseDefaultAntet,
    _kurumIciManualOverride: _ignoreKurumIciManualOverride,
    _hasLiveDossierCommission: _ignoreHasLiveDossierCommission,
    _liveFiyatKomisyonu: _ignoreLiveFiyatKomisyonu,
    _liveMuayeneKomisyonu: _ignoreLiveMuayeneKomisyonu,
    _liveCommissionOfficers: _ignoreLiveCommissionOfficers,
    ...rest
  } = data || {};
  const lightweightRest: Record<string, unknown> = { ...rest };
  for (const mediaKey of LARGE_MEDIA_FINGERPRINT_KEYS) {
    if (mediaKey in lightweightRest) {
      lightweightRest[mediaKey] = fingerprintLargeMediaValue(lightweightRest[mediaKey]);
    }
  }
  return JSON.stringify({
    ...lightweightRest,
    showLogoLeft: Boolean(showLeft),
    showLogoRight: Boolean(showRight),
    olurYazisi: rest.olurYazisi !== false,
    kurumIci: rest.kurumIci !== false,
    orientation: orient || "portrait",
  });
}

export function useDocumentPreviewData({
  isOpen,
  documentId,
  persistentDocumentId: propPersistentDocumentId,
  scopeType: propScopeType,
  scopeId: propScopeId,
  scopeKey: propScopeKey,
  allowDuplicateCopy,
  copyId,
  activeTabId,
  dosyaId: propDosyaId,
  source: propSource,
  initialTemplateId,
  invitedFirms: propInvitedFirms,
  selectedFirma,
  initialData,
}: UseDocumentPreviewDataParams) {
  const { activeDosyaId: storeDosyaId } = useWorkspaceStore();
  const [syncedStoreDosyaId, setSyncedStoreDosyaId] = useState<number | null>(
    null,
  );
  const prevStoreDosyaIdRef = useRef<number | null>(storeDosyaId);
  const [reloadNonce, setReloadNonce] = useState(0);
  const isSelfSavingRef = useRef<boolean>(false);
  const autoResolvedDocIdRef = useRef<string | null>(null);

  // propInvitedFirms her render'da yeni dizi referansı gelebilir (parent'ta [] literal).
  // useEffect bağımlılığından çıkarıp ref üzerinden okuyoruz — içerik değişince de güncellenir.
  const propInvitedFirmsRef = useRef(propInvitedFirms);
  propInvitedFirmsRef.current = propInvitedFirms;

  // Birden fazla live event aynı anda ateşlendiğinde reloadNonce tek seferlik artar.
  const reloadDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleReload = useCallback(() => {
    if (reloadDebounceRef.current) return; // zaten bekliyor
    reloadDebounceRef.current = setTimeout(() => {
      reloadDebounceRef.current = null;
      setReloadNonce((n) => n + 1);
    }, 50);
  }, []);

  useEffect(() => {
    return () => {
      if (reloadDebounceRef.current) {
        clearTimeout(reloadDebounceRef.current);
        reloadDebounceRef.current = null;
      }
    };
  }, []);

  const firmScopeCandidateId = useMemo(() => {
    if (!selectedFirma || typeof selectedFirma !== "object") return null;
    const raw =
      selectedFirma.firma_id ??
      selectedFirma.firmaId ??
      selectedFirma.id ??
      selectedFirma.temin_firma_id ??
      null;
    if (raw === null || raw === undefined || raw === "") return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : String(raw);
  }, [selectedFirma]);

  const effectiveScopeType: "general" | "firm" | "custom" =
    propScopeType ?? (firmScopeCandidateId !== null ? "firm" : "general");
  const effectiveScopeId: string | number | null =
    propScopeId !== undefined ? propScopeId : firmScopeCandidateId;
  const effectiveScopeKey =
    propScopeKey ??
    (effectiveScopeType === "firm" && effectiveScopeId !== null
      ? `firma:${String(effectiveScopeId)}`
      : "default");

  // Modal açıkken TeminSelector'dan aktif dosya değişirse, modalı yeni aktif dosyaya geçir
  useEffect(() => {
    if (!isOpen) {
      prevStoreDosyaIdRef.current = storeDosyaId;
      if (syncedStoreDosyaId !== null) setSyncedStoreDosyaId(null);
      if (storeDosyaId) invalidateDosyaListsCache(storeDosyaId);
      if (propDosyaId && propDosyaId !== storeDosyaId) {
        invalidateDosyaListsCache(propDosyaId);
      }
      return;
    }
    if (
      storeDosyaId &&
      prevStoreDosyaIdRef.current !== null &&
      storeDosyaId !== prevStoreDosyaIdRef.current &&
      propSource?.kind !== "ihtiyacRaporu"
    ) {
      setSyncedStoreDosyaId(storeDosyaId);
      scheduleReload();
    }
    prevStoreDosyaIdRef.current = storeDosyaId;
  }, [isOpen, storeDosyaId, propDosyaId, propSource?.kind, syncedStoreDosyaId]);

  useEffect(() => {
    const handleActiveDosyaChanged = (e: Event): void => {
      if (!isOpen || propSource?.kind === "ihtiyacRaporu") return;
      const nextId = (e as CustomEvent<{ dosyaId?: number | null }>).detail
        ?.dosyaId;
      if (nextId) {
        setSyncedStoreDosyaId(nextId);
        scheduleReload();
      }
    };
    window.addEventListener(
      "temin360:active-dosya-changed",
      handleActiveDosyaChanged,
    );
    return () => {
      window.removeEventListener(
        "temin360:active-dosya-changed",
        handleActiveDosyaChanged,
      );
    };
  }, [isOpen, propSource?.kind]);

  // Dosya kadrosu, kalemler, teklifler veya dosya/kurum ayarları değiştiğinde açık olan önizlemeyi anında tazele
  useEffect(() => {
    const handleLiveDataChanged = (e: Event): void => {
      if (!isOpen || propSource?.kind === "ihtiyacRaporu") return;
      if (e.type === "dossier:updated" && isSelfSavingRef.current) {
        return;
      }
      const changedDosyaId = (e as CustomEvent<{ dosyaId?: number | null }>)
        ?.detail?.dosyaId;
      if (
        !changedDosyaId ||
        Number(changedDosyaId) === Number(storeDosyaId) ||
        Number(changedDosyaId) === Number(propDosyaId) ||
        Number(changedDosyaId) === Number(syncedStoreDosyaId)
      ) {
        scheduleReload();
      }
    };
    const liveEvents = [
      "commissions:changed",
      "items:changed",
      "bids:changed",
      "dossier:updated",
      "settings:changed",
    ] as const;
    for (const evt of liveEvents) {
      window.addEventListener(evt, handleLiveDataChanged);
    }
    return () => {
      for (const evt of liveEvents) {
        window.removeEventListener(evt, handleLiveDataChanged);
      }
    };
  }, [isOpen, propSource?.kind, storeDosyaId, propDosyaId, syncedStoreDosyaId, scheduleReload]);

  const activeDosyaId = syncedStoreDosyaId ||
    (propSource?.kind === "dosya" ? propSource.dosyaId : null) ||
    propDosyaId ||
    storeDosyaId ||
    Number(sessionStorage.getItem("workspace_dosya_id") || 0) ||
    Number(localStorage.getItem("active_dosya_id") || 0);

  const resolvedSource: DocumentSource =
    syncedStoreDosyaId && propSource?.kind !== "ihtiyacRaporu"
      ? {
        kind: "dosya",
        dosyaId: syncedStoreDosyaId,
        documentId: documentId || undefined,
      }
      : propSource ||
        ({
          kind: "dosya",
          dosyaId: activeDosyaId,
          documentId: documentId || undefined,
        } as DocumentSource);

  const initialDocId = initialTemplateId ||
    documentId ||
    (resolvedSource.kind === "ihtiyacRaporu"
      ? "luzum_muzekkeresi"
      : "ihtiyac-listesi");

  const [selectedDocId, setSelectedDocId] = useState<string>(() =>
    initialDocId
  );
  const [prevPropDocId, setPrevPropDocId] = useState<string | null>(
    documentId || initialTemplateId || null,
  );

  const currentIncomingDocId = initialTemplateId || documentId;
  if (currentIncomingDocId && currentIncomingDocId !== prevPropDocId) {
    setPrevPropDocId(currentIncomingDocId);
    setSelectedDocId(currentIncomingDocId);
  }

  const [templateOptions, setTemplateOptions] = useState<TemplateOptionItem[]>(
    TEMPLATE_OPTIONS,
  );

  useEffect(() => {
    let isMounted = true;
    const resolver = resolvers[resolvedSource.kind];
    if (resolver) {
      resolver.templates(resolvedSource).then((opts) => {
        if (isMounted && opts && opts.length > 0) {
          setTemplateOptions(opts);
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [
    resolvedSource.kind,
    resolvedSource.kind === "dosya"
      ? resolvedSource.dosyaId
      : resolvedSource.raporId,
  ]);

  const {
    logoLeft,
    logoRight,
    institutionLogo,
    showLogoLeft,
    showLogoRight,
    defaultKurumIci,
  } = useSettingsStore();

  const {
    config: activeTemplateConf,
    component: ActiveComponent,
    resolvedId,
  } = resolveTemplateConfig(selectedDocId);

  const initialPreloaded = documentPreloadService.getCachedDocument(
    resolvedId,
    activeDosyaId,
    effectiveScopeKey,
  );
  const hasInitialPreloadData = Boolean(
    (initialPreloaded?.resolvedData &&
      Object.keys(initialPreloaded.resolvedData).length > 0) ||
      initialPreloaded?.payloadData?.savedSnapshot,
  );

  const existingTabEditor = useMemo(() => {
    if (!activeTabId) return null;
    return useGlobalDocumentPreviewStore.getState().getTabEditorState(activeTabId);
  }, [activeTabId]);

  const [persistentDocumentId, setPersistentDocumentId] = useState<string | null>(
    () => propPersistentDocumentId || existingTabEditor?.documentId || null,
  );
  const [baseVersion, setBaseVersion] = useState<number>(
    () => existingTabEditor?.baseVersion ?? 0,
  );
  const [isLocked, setIsLocked] = useState<boolean>(
    () => Boolean(existingTabEditor?.isLocked),
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    () => existingTabEditor?.lastSavedAt ?? null,
  );
  const [conflictState, setConflictState] =
    useState<DocumentEditorConflictState | null>(
      () => existingTabEditor?.conflictState ?? null,
    );
  const [baseDataSnapshot, setBaseDataSnapshot] = useState<
    Record<string, unknown>
  >(() => (existingTabEditor?.baseData as Record<string, unknown>) || {});

  const applyDefaultRotaToFormData = (
    baseData: Record<string, any>,
    tplId?: string,
    dId?: number | string | null,
  ): Partial<IhtiyacListesiType> => {
    if ((baseData?.snapshot as { locked?: boolean } | undefined)?.locked === true) {
      return baseData as Partial<IhtiyacListesiType>;
    }
    const targetTemplate = tplId || resolvedId || selectedDocId;
    const { enrichedData } = resolveTemplateRouteForDocument(
      targetTemplate,
      baseData,
      dId,
    );
    const defaultRotaConf = getRotaConfigForTemplate(targetTemplate, dId);
    if (defaultRotaConf && defaultRotaConf.olurYazisi !== undefined) {
      enrichedData.olurYazisi = defaultRotaConf.olurYazisi;
    }

    // Canlı Komisyon Senkronizasyonu:
    // Dosyanın DATA_TeminKomisyon tablosunda kendi kadrosu varsa ve kullanıcı bu belgede
    // manuel komisyon slot override'ı yapmamışsa, bayat localStorage / snapshot verisi yerine
    // daima canlı kadroyu (Piyasa vs Muayene ayrımı korunarak) uygula.
    const hasManualKomisyonOverride =
      Array.isArray(baseData?.routeOverrides) &&
      baseData.routeOverrides.some(
        (o: any) =>
          o &&
          (o.slotId === "komisyon" ||
            o.slotId === "fiyatArastirmaGorevlileri" ||
            o.slotId === "muayeneKomisyonu"),
      );

    if (
      !hasManualKomisyonOverride &&
      Array.isArray((baseData as any)?._liveCommissionOfficers) &&
      (baseData as any)._liveCommissionOfficers.length > 0
    ) {
      const isMuayene = isMuayeneOrKabulTemplate(targetTemplate);
      const liveList = (baseData as any)._liveCommissionOfficers;
      const liveFiyat = Array.isArray((baseData as any)._liveFiyatKomisyonu)
        ? (baseData as any)._liveFiyatKomisyonu
        : !isMuayene
          ? liveList
          : undefined;
      const liveMuayene = Array.isArray((baseData as any)._liveMuayeneKomisyonu)
        ? (baseData as any)._liveMuayeneKomisyonu
        : isMuayene
          ? liveList
          : undefined;

      (enrichedData as any).komisyon = liveList;
      (enrichedData as any).komisyonUyeleri = liveList;
      if (liveFiyat && liveFiyat.length > 0) {
        (enrichedData as any).fiyatKomisyonu = liveFiyat;
        (enrichedData as any).fiyatArastirmaGorevlileri = liveFiyat;
      }
      if (liveMuayene && liveMuayene.length > 0) {
        (enrichedData as any).muayeneKomisyonu = liveMuayene;
      }
      (enrichedData as any).gorevlendirilenler = liveList;
      (enrichedData as any).gorevliler = liveList;
      (enrichedData as any).dagitimListesi = liveList;
    }

    if (
      enrichedData.kurumIci === undefined ||
      (baseData?._isBaseDefaultAntet && !baseData?._kurumIciManualOverride)
    ) {
      enrichedData.kurumIci = defaultKurumIci;
    }

    return enrichedData;
  };

  const [formData, setFormDataState] = useState<Partial<IhtiyacListesiType>>(
    () => {
      if (
        existingTabEditor?.isDirty &&
        existingTabEditor.currentData &&
        Object.keys(existingTabEditor.currentData).length > 0
      ) {
        return existingTabEditor.currentData as Partial<IhtiyacListesiType>;
      }
      let base: Record<string, any> = {};
      if (
        initialPreloaded?.resolvedData &&
        Object.keys(initialPreloaded.resolvedData).length > 0
      ) {
        base = initialPreloaded.resolvedData;
      } else if (initialPreloaded?.payloadData?.savedSnapshot) {
        base = initialPreloaded.payloadData.savedSnapshot;
      } else if (propInvitedFirms && propInvitedFirms.length > 0) {
        base = {
          firmalar: propInvitedFirms.map((f: any) => ({
            unvan: f.unvan || f.firma_adi || "İstekli Firma",
            yetkili_ad_soyad: f.yetkili_ad_soyad || "",
          })),
        };
      }
      return applyDefaultRotaToFormData(
        base,
        resolvedId || selectedDocId,
        activeDosyaId,
      );
    },
  );

  const formDataRef = useRef<Partial<IhtiyacListesiType>>(formData);
  formDataRef.current = formData;

  const setFormData = useCallback(
    (
      updater: React.SetStateAction<Partial<IhtiyacListesiType>>,
    ) => {
      const prev = formDataRef.current;
      const next =
        typeof updater === "function"
          ? (updater as (p: Partial<IhtiyacListesiType>) => Partial<IhtiyacListesiType>)(prev)
          : updater;
      formDataRef.current = next;
      setFormDataState(next);
      if (activeTabId) {
        useGlobalDocumentPreviewStore
          .getState()
          .updateTabWorkingData(
            activeTabId,
            (next || {}) as Record<string, unknown>,
          );
      }
    },
    [activeTabId],
  );

  const [personelListesi, setPersonelListesi] = useState<Personel[]>(() => {
    return initialPreloaded?.payloadData?.personelListesi || [];
  });
  const [birimListesi, setBirimListesi] = useState<any[]>(() => {
    return initialPreloaded?.payloadData?.birimListesi || [];
  });
  const [firmaListesi, setFirmaListesi] = useState<any[]>(() => {
    if (initialPreloaded?.payloadData?.firmaListesi) {
      return initialPreloaded.payloadData.firmaListesi;
    }
    if (propInvitedFirms && propInvitedFirms.length > 0) {
      return propInvitedFirms.map((f: any) => ({
        temin_firma_id: f.temin_firma_id || f.id,
        id: f.id || f.firma_id || f.temin_firma_id,
        unvan: f.unvan || f.firma_adi || "İstekli Firma",
        yetkili_ad_soyad: f.yetkili_ad_soyad || "",
        telefon: f.telefon || "",
        eposta: f.eposta || f.email || "",
      }));
    }
    return [];
  });

  const [_localShowLogoLeft, _setLocalShowLogoLeft] = useState(
    () => existingTabEditor?.localShowLogoLeft ?? showLogoLeft,
  );
  const [_localShowLogoRight, _setLocalShowLogoRight] = useState(
    () => existingTabEditor?.localShowLogoRight ?? showLogoRight,
  );
  const [dosyaRecord, setDosyaRecord] = useState<any>(
    () => initialPreloaded?.payloadData?.dosya || null,
  );
  const [isLoading, setIsLoading] = useState(
    !hasInitialPreloadData && !existingTabEditor?.isDirty,
  );
  const [orientation, setOrientationState] = useState<"portrait" | "landscape">(
    () => existingTabEditor?.orientation || "portrait",
  );
  const orientationRef = useRef<"portrait" | "landscape">(orientation);
  orientationRef.current = orientation;
  const setOrientation = useCallback(
    (val: React.SetStateAction<"portrait" | "landscape">) => {
      const next = typeof val === "function" ? val(orientationRef.current) : val;
      orientationRef.current = next;
      setOrientationState(next);
      if (activeTabId) {
        useGlobalDocumentPreviewStore.getState().updateTabWorkingData(
          activeTabId,
          (curr) => curr,
          { orientation: next },
        );
      }
    },
    [activeTabId],
  );
  const [isEditingMode, setIsEditingMode] = useState(true);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [zoomMode, setZoomMode] = useState<"auto" | "manual">("auto");
  const [manualZoom, setManualZoom] = useState(1.0);
  const [isFullScreen, setIsFullScreen] = useState(false);

  const previewContainerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const initialDataForSnapshot =
    initialPreloaded?.resolvedData &&
      Object.keys(initialPreloaded.resolvedData).length > 0
      ? initialPreloaded.resolvedData
      : initialPreloaded?.payloadData?.savedSnapshot || null;

  const initialSnapshotRef = useRef<string>(
    existingTabEditor?.isDirty && Object.keys(existingTabEditor.baseData).length > 0
      ? buildComparableSnapshot(
        existingTabEditor.baseData,
        existingTabEditor.localShowLogoLeft,
        existingTabEditor.localShowLogoRight,
        existingTabEditor.orientation,
      )
      : initialDataForSnapshot
        ? buildComparableSnapshot(
          applyDefaultRotaToFormData(
            initialDataForSnapshot,
            resolvedId || selectedDocId,
            activeDosyaId,
          ),
          showLogoLeft,
          showLogoRight,
          "portrait",
        )
        : "",
  );

  const localShowLogoLeft = _localShowLogoLeft;
  const localShowLogoLeftRef = useRef(localShowLogoLeft);
  localShowLogoLeftRef.current = localShowLogoLeft;
  const setLocalShowLogoLeft = useCallback(
    (val: React.SetStateAction<boolean>) => {
      const next = typeof val === "function" ? val(localShowLogoLeftRef.current) : val;
      localShowLogoLeftRef.current = next;
      _setLocalShowLogoLeft(next);
      if (activeTabId) {
        useGlobalDocumentPreviewStore.getState().updateTabWorkingData(
          activeTabId,
          (curr) => curr,
          { localShowLogoLeft: next },
        );
      }
    },
    [activeTabId],
  );

  const localShowLogoRight = _localShowLogoRight;
  const localShowLogoRightRef = useRef(localShowLogoRight);
  localShowLogoRightRef.current = localShowLogoRight;
  const setLocalShowLogoRight = useCallback(
    (val: React.SetStateAction<boolean>) => {
      const next = typeof val === "function" ? val(localShowLogoRightRef.current) : val;
      localShowLogoRightRef.current = next;
      _setLocalShowLogoRight(next);
      if (activeTabId) {
        useGlobalDocumentPreviewStore.getState().updateTabWorkingData(
          activeTabId,
          (curr) => curr,
          { localShowLogoRight: next },
        );
      }
    },
    [activeTabId],
  );

  const currentSnapshot = useMemo(
    () =>
      buildComparableSnapshot(
        formData,
        localShowLogoLeft,
        localShowLogoRight,
        orientation,
      ),
    [formData, localShowLogoLeft, localShowLogoRight, orientation],
  );

  const editorDiff = useMemo(
    () =>
      computeEditorDirtyDiff(
        baseDataSnapshot,
        (formData || {}) as Record<string, unknown>,
      ),
    [baseDataSnapshot, formData],
  );

  const isDirty = Boolean(
    !isLoading &&
      (editorDiff.isDirty ||
        (initialSnapshotRef.current &&
          currentSnapshot !== initialSnapshotRef.current)),
  );

  const handleSelectDocId = useCallback(
    async (nextValue: React.SetStateAction<string>) => {
      const nextDocId = typeof nextValue === "function"
        ? nextValue(selectedDocId)
        : nextValue;
      if (nextDocId === selectedDocId) return;
      if (isDirty) {
        const confirmed = await dialogs.confirm({
          message:
            "Belgede kaydedilmemiş değişiklikler var. Kaydetmeden başka belgeye geçmek istediğinize emin misiniz?",
          variant: "warning",
        });
        if (!confirmed) return;
      }
      // Şablon değiştiğinde önceki şablonun belge kimliği (persistentDocumentId) ve sürümü yeni şablona sızmamalı
      setPersistentDocumentId(null);
      setBaseVersion(0);
      setIsLocked(false);
      setConflictState(null);
      setBaseDataSnapshot({});
      setSaveError(null);
      if (activeTabId) {
        useGlobalDocumentPreviewStore.getState().discardTabDraft(activeTabId);
        useGlobalDocumentPreviewStore.getState().updateTabDocumentIdentity(activeTabId, {
          persistentDocumentId: null,
        });
      }
      setSelectedDocId(nextDocId);
    },
    [activeTabId, isDirty, selectedDocId],
  );

  // Auto-scale calculation using custom hook
  const previewScale = useDocumentPreviewScale({
    isOpen,
    orientation,
    zoomMode,
    manualZoom,
    previewContainerRef,
  });

  // Load preview data via Resolver.
  // initTabEditorState() resolved persistentDocumentId değerini store'a geri yazdığında
  // parent aynı kimliği prop olarak geri geçirir; bu durumda sourceDependencyKey değişip
  // gereksiz ikinci/üçüncü yükleme tetiklememelidir.
  const effectivePropIdentityKey =
    propPersistentDocumentId &&
      propPersistentDocumentId === autoResolvedDocIdRef.current
      ? copyId || ""
      : propPersistentDocumentId || copyId || "";
  const sourceDependencyKey = resolvedSource.kind === "dosya"
    ? `dosya_${resolvedSource.dosyaId}::${resolvedId}::${effectiveScopeKey}::${effectivePropIdentityKey}`
    : `ihtiyac_${resolvedSource.raporId}::${resolvedId}`;

  const prevSourceDepRef = useRef<string>(sourceDependencyKey);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const isSourceChanged = prevSourceDepRef.current !== sourceDependencyKey;
    prevSourceDepRef.current = sourceDependencyKey;

    const currentStoreEditor = activeTabId
      ? useGlobalDocumentPreviewStore.getState().getTabEditorState(activeTabId)
      : null;

    if (isSourceChanged) {
      autoResolvedDocIdRef.current = null;
      // Dosya/kapsam/şablon gerçekten değiştiğinde, ilgili sekmenin bekleyen taslağı yoksa temiz başlangıç yap
      if (!currentStoreEditor?.isDirty) {
        setFormDataState({});
        setDosyaRecord(null);
        setFirmaListesi([]);
        initialSnapshotRef.current = "";
        setPersistentDocumentId(propPersistentDocumentId || null);
        setBaseVersion(0);
        setIsLocked(false);
        setConflictState(null);
        setBaseDataSnapshot({});
        setIsLoading(true);
      }
    } else if (reloadNonce === 0) {
      const preloaded = resolvedSource.kind === "dosya"
        ? documentPreloadService.getCachedDocument(
            resolvedId,
            activeDosyaId,
            effectiveScopeKey,
          )
        : null;
      const hasCachedData = Boolean(
        currentStoreEditor?.isDirty ||
          (preloaded?.resolvedData &&
            Object.keys(preloaded.resolvedData).length > 0) ||
          preloaded?.payloadData?.savedSnapshot,
      );
      if (!hasCachedData) {
        setIsLoading(true);
      }
    }

    const loadInitialData = async (): Promise<void> => {
      try {
        const resolver = resolvers[resolvedSource.kind];
        if (!resolver) {
          throw new Error(`Bilinmeyen belge kaynağı: ${resolvedSource.kind}`);
        }

        const result = await resolver.resolve(resolvedSource, resolvedId, {
          invitedFirms: syncedStoreDosyaId ? undefined : propInvitedFirmsRef.current,
          selectedFirma,
          persistentDocumentId:
            persistentDocumentId || propPersistentDocumentId || null,
          scopeType: effectiveScopeType,
          scopeId: effectiveScopeId,
          scopeKey: effectiveScopeKey,
          allowDuplicateCopy,
          initialData,
        });

        if (!isMounted) return;

        if (result.dosyaRecord !== undefined) {
          setDosyaRecord(result.dosyaRecord);
        }
        if (result.personelListesi) {
          setPersonelListesi(result.personelListesi as Personel[]);
        }
        if (result.firmaListesi) setFirmaListesi(result.firmaListesi);
        if (result.birimListesi) setBirimListesi(result.birimListesi);

        const resolvedLeftLogo = result.activeLogoLeft !== undefined
          ? result.activeLogoLeft
          : _localShowLogoLeft;
        const resolvedRightLogo = result.activeLogoRight !== undefined
          ? result.activeLogoRight
          : _localShowLogoRight;
        const resolvedOrientation = result.activeOrientation || orientation;

        const latestEditor = activeTabId
          ? useGlobalDocumentPreviewStore
              .getState()
              .getTabEditorState(activeTabId)
          : null;

        if (!latestEditor?.isDirty) {
          if (result.activeLogoLeft !== undefined) {
            _setLocalShowLogoLeft(result.activeLogoLeft);
          }
          if (result.activeLogoRight !== undefined) {
            _setLocalShowLogoRight(result.activeLogoRight);
          }
          if (result.activeOrientation) {
            setOrientationState(result.activeOrientation);
          }
        }

        const resolvedDocId =
          result.persistentDocumentId ??
          persistentDocumentId ??
          propPersistentDocumentId ??
          null;
        const resolvedVersion = Number(result.version ?? 0);
        const resolvedLocked = Boolean(
          result.isLocked ||
            ((result.formData || result.resolvedData)?.snapshot as
              | { locked?: boolean }
              | undefined)?.locked,
        );

        if (!propPersistentDocumentId && resolvedDocId) {
          autoResolvedDocIdRef.current = resolvedDocId;
        }
        setPersistentDocumentId(resolvedDocId);
        setBaseVersion(resolvedVersion);
        setIsLocked(resolvedLocked);

        const enrichedBase = applyDefaultRotaToFormData(
          result.formData || result.resolvedData || {},
          resolvedId || selectedDocId,
          activeDosyaId,
        );

        // Kullanıcı taslağı (dirtyFields) varsa arka plan/reloadNonce veya tab geçişinde asla ezilmez!
        if (activeTabId) {
          const store = useGlobalDocumentPreviewStore.getState();
          store.initTabEditorState(activeTabId, {
            persistentDocumentId: resolvedDocId,
            scopeType: result.scopeType ?? effectiveScopeType,
            scopeId: result.scopeId ?? effectiveScopeId,
            scopeKey: result.scopeKey ?? effectiveScopeKey,
            version: resolvedVersion,
            data: enrichedBase as Record<string, unknown>,
            isLocked: resolvedLocked,
            orientation: resolvedOrientation,
            localShowLogoLeft: resolvedLeftLogo,
            localShowLogoRight: resolvedRightLogo,
            preserveDirty: true,
          });
          const mergedEditor = store.getTabEditorState(activeTabId);
          setBaseDataSnapshot(
            (mergedEditor?.baseData as Record<string, unknown>) ||
              (enrichedBase as Record<string, unknown>),
          );
          setFormDataState(
            (mergedEditor?.currentData as Partial<IhtiyacListesiType>) ||
              enrichedBase,
          );
        } else {
          setBaseDataSnapshot(enrichedBase as Record<string, unknown>);
          setFormDataState((prev) => {
            if (reloadNonce > 0 && isDirty && prev && Object.keys(prev).length > 0) {
              const currentDiff = computeEditorDirtyDiff(
                baseDataSnapshot,
                prev as Record<string, unknown>,
              );
              const next = {
                ...(enrichedBase as Record<string, unknown>),
                ...currentDiff.dirtyPatch,
              };
              for (const k of currentDiff.removedKeys) delete next[k];
              return next as Partial<IhtiyacListesiType>;
            }
            return enrichedBase;
          });
        }

        initialSnapshotRef.current = buildComparableSnapshot(
          enrichedBase,
          resolvedLeftLogo,
          resolvedRightLogo,
          resolvedOrientation,
        );
      } catch (err) {
        console.error("Error loading template preview data via resolver:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, [
    isOpen,
    sourceDependencyKey,
    selectedDocId,
    resolvedId,
    // propInvitedFirms ref'e taşındı — parent'taki [] literal her render'da yeni referans
    // oluşturduğu için buradan çıkarıldı; resolver içinde propInvitedFirmsRef.current ile okunuyor
    reloadNonce,
    syncedStoreDosyaId,
  ]);

  // Kurum Ayarları'ndaki varsayılan Kurum İçi / Kurum Dışı tercihi yüklendiğinde veya değiştiğinde,
  // kayıtlı snapshot'ı ve manuel seçimi olmayan açık belgeyi anında senkronize et (sahte dirty üretmeden)
  useEffect(() => {
    if (!isOpen) return;
    const prev = formDataRef.current as Record<string, any>;
    if (!prev || Object.keys(prev).length === 0) return;
    if (prev._hasSavedSnapshot || prev._kurumIciManualOverride) return;
    if (prev.kurumIci === defaultKurumIci) return;
    const next = { ...prev, kurumIci: defaultKurumIci };
    if (!isDirty) {
      formDataRef.current = next;
      setFormDataState(next);
      setBaseDataSnapshot((prevBase) => ({ ...prevBase, kurumIci: defaultKurumIci }));
      initialSnapshotRef.current = buildComparableSnapshot(
        next,
        localShowLogoLeft,
        localShowLogoRight,
        orientation,
      );
      return;
    }
    setFormData(next);
  }, [defaultKurumIci, isOpen]);

  // Rota varsayılanları değiştiğinde açık olan belgenin rotasını ve antetini senkronize et
  useEffect(() => {
    const handleRotaDefaultsUpdated = () => {
      const targetTpl = resolvedId || selectedDocId;
      const conf = getRotaConfigForTemplate(targetTpl, activeDosyaId);
      if (!conf) return;
      setFormData((prev: any) => {
        if ((prev?.snapshot as { locked?: boolean } | undefined)?.locked === true) {
          return prev;
        }
        const nextBase: Record<string, any> = {
          ...prev,
          belgeModu: conf.belgeModu || prev.belgeModu,
          rota: conf.rota || prev.rota,
          koordinasyon: Array.isArray(conf.rota) && conf.rota.length > 0
            ? conf.rota.map((r) => ({
              adSoyad: r.a,
              unvan: r.u,
              tarih: r.tarih,
              rol: r.t,
            }))
            : prev.koordinasyon,
          ...(conf.birimId !== undefined && conf.birimId !== null
            ? { birimId: conf.birimId, birim_id: conf.birimId }
            : {}),
          ...(conf.birimAdi
            ? {
              birimAdi: conf.birimAdi,
              birim_adi: conf.birimAdi,
              birim: conf.birimAdi,
              mudurluk: conf.birimAdi,
              harcamaBirimi: conf.birimAdi,
              harcama_birimi: conf.birimAdi,
              ihalesiYapilacakBirim: conf.birimAdi,
            }
            : {}),
          ...(conf.antetEkSatir
            ? {
              antetEkSatir: conf.antetEkSatir,
              antet_ek_satir: conf.antetEkSatir,
            }
            : {}),
          ...(Array.isArray(conf.antetSatirlari) &&
              conf.antetSatirlari.length > 0
            ? { antetSatirlari: [...conf.antetSatirlari] }
            : {}),
          ...(conf.hazirlayanPersonelAdi
            ? {
              hazirlayanPersonelAdi: conf.hazirlayanPersonelAdi,
              hazirlayanPersonelUnvan: conf.hazirlayanPersonelUnvan ||
                prev.hazirlayanPersonelUnvan,
            }
            : {}),
          ...(conf.gerceklestirmeGorevlisiAdi
            ? {
              gerceklestirmeGorevlisiAdi: conf.gerceklestirmeGorevlisiAdi,
              gerceklestirmeGorevlisiUnvani:
                conf.gerceklestirmeGorevlisiUnvani ||
                prev.gerceklestirmeGorevlisiUnvani,
            }
            : {}),
          ...(conf.onaylayanPersonelAdi
            ? {
              onaylayanPersonelAdi: conf.onaylayanPersonelAdi,
              onaylayanPersonelUnvan: conf.onaylayanPersonelUnvan ||
                prev.onaylayanPersonelUnvan,
            }
            : {}),
          ...(conf.sunulacakMakamAdi
            ? {
              sunulacakMakamAdi: conf.sunulacakMakamAdi,
              sunulacakMakam: conf.sunulacakMakamAdi,
            }
            : {}),
          ...(conf.olurYazisi !== undefined
            ? { olurYazisi: conf.olurYazisi }
            : {}),
          ...(
            !prev?._hasLiveDossierCommission &&
            Array.isArray(conf.komisyonUyeleri) &&
            conf.komisyonUyeleri.length > 0
              ? {
                komisyonUyeleri: conf.komisyonUyeleri,
                ...(isMuayeneOrKabulTemplate(targetTpl)
                  ? { muayeneKomisyonu: conf.komisyonUyeleri }
                  : { fiyatKomisyonu: conf.komisyonUyeleri }),
                gorevlendirilenler: conf.komisyonUyeleri,
                gorevliler: conf.komisyonUyeleri,
                dagitimListesi: conf.komisyonUyeleri,
              }
              : {}
          ),
        };
        return applyDefaultRotaToFormData(nextBase, targetTpl, activeDosyaId);
      });
    };
    window.addEventListener(
      "temin360:rota-defaults-updated",
      handleRotaDefaultsUpdated,
    );
    return () => {
      window.removeEventListener(
        "temin360:rota-defaults-updated",
        handleRotaDefaultsUpdated,
      );
    };
  }, [resolvedId, selectedDocId, activeDosyaId]);

  // Dropdown outside click handler
  useClickOutside(dropdownRef, () => setDownloadOpen(false));

  // Save / Autosave & Optimistic Concurrency helper
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAutoSaveSignatureRef = useRef<string | null>(null);

  const performSave = useCallback(
    async (
      mode: "MANUAL_SAVE" | "AUTOSAVE",
      triggerSource = mode === "AUTOSAVE" ? "autosave:debounced" : "manual:save-button",
    ): Promise<boolean> => {
      if (isLocked) {
        if (mode === "MANUAL_SAVE") {
          setSaveError("Belge kilitli olduğu için değiştirilemez.");
        }
        return false;
      }
      if (conflictState) {
        if (mode === "MANUAL_SAVE") {
          setSaveError(conflictState.message);
        }
        return false;
      }

      setSaveError(null);
      if (resolvedSource.kind === "dosya") {
        if (!activeDosyaId || !resolvedId) return false;
        const currentForm = formDataRef.current;
        const currentDiff = computeEditorDirtyDiff(
          baseDataSnapshot,
          (currentForm || {}) as Record<string, unknown>,
        );
        const savedPatchKeys = Object.keys(currentDiff.dirtyPatch);

        // Gerçek dirty alan değişikliği yoksa AUTOSAVE tam kayıt / döngü başlatmamalı
        if (
          mode === "AUTOSAVE" &&
          savedPatchKeys.length === 0 &&
          currentDiff.removedKeys.length === 0
        ) {
          return false;
        }

        console.info("[DOC-SAVE-TRACE]", {
          mode,
          triggerSource,
          dosyaId: activeDosyaId,
          templateId: resolvedId,
          documentId: persistentDocumentId,
          baseVersion,
          dirtyFields: currentDiff.dirtyFields,
          removedKeys: currentDiff.removedKeys,
        });

        const usePatchApi =
          mode === "AUTOSAVE" &&
          Boolean(persistentDocumentId) &&
          baseVersion > 0 &&
          (savedPatchKeys.length > 0 || currentDiff.removedKeys.length > 0);

        setIsSaving(true);
        isSelfSavingRef.current = true;
        if (activeTabId) {
          useGlobalDocumentPreviewStore
            .getState()
            .markTabSaving(activeTabId, true, null);
        }

        try {
          let nextDocId = persistentDocumentId;
          let nextVersion = baseVersion;
          let nextLocked: boolean = Boolean(isLocked);
          let savedPayload: Record<string, unknown> =
            (currentForm as Record<string, unknown>) || {};

          // Mevcut kalıcı belge ID ve version varsa autosave sırasında yalnızca dirty patch gönderilir;
          // yoksa veya manuel tam kayıtsa saveDocumentToDb tam ilk kaydı oluşturur.
          if (usePatchApi && persistentDocumentId) {
            const patchRes = await getProcurementClient().patchDocumentInstance(
              {
                documentId: persistentDocumentId,
                patch: currentDiff.dirtyPatch,
                removedKeys: currentDiff.removedKeys,
                expectedVersion: baseVersion,
                revisionReason: "AUTOSAVE",
              },
            );
            if (!patchRes.success) {
              const rawErr = (patchRes as { error?: unknown }).error;
              const errObj =
                rawErr && typeof rawErr === "object"
                  ? (rawErr as { code?: string; message?: string; details?: Record<string, unknown> })
                  : null;
              const errCode =
                (patchRes as { code?: string }).code || errObj?.code;
              const errMsg =
                typeof rawErr === "string"
                  ? rawErr
                  : errObj?.message || "Otomatik kaydetme başarısız oldu.";
              const conflictDetails =
                (patchRes as { conflict?: { expectedVersion?: number; actualVersion?: number; serverData?: Record<string, unknown> } }).conflict ||
                (errObj?.details?.conflict as { expectedVersion?: number; actualVersion?: number; serverData?: Record<string, unknown> } | undefined);
              if (
                errCode === "DOCUMENT_VERSION_CONFLICT" ||
                errMsg.includes("CONFLICT") ||
                errMsg.includes("sürümü değişti")
              ) {
                const latestRes = await getProcurementClient().getDocumentInstance(
                  { documentId: persistentDocumentId },
                );
                const latestDoc = latestRes && latestRes.success ? latestRes.data : null;
                const conflictInfo: DocumentEditorConflictState = {
                  expectedVersion: baseVersion,
                  actualVersion:
                    conflictDetails?.actualVersion ?? latestDoc?.version,
                  serverData:
                    conflictDetails?.serverData ?? latestDoc?.data,
                  serverUpdatedAt: latestDoc?.updatedAt,
                  message:
                    errMsg ||
                    "Belge başka bir ekranda veya arka planda güncellendi (Sürüm Çakışması).",
                  detectedAt: Date.now(),
                };
                setConflictState(conflictInfo);
                if (activeTabId) {
                  useGlobalDocumentPreviewStore
                    .getState()
                    .setTabConflict(activeTabId, conflictInfo);
                }
                setSaveError(conflictInfo.message);
                return false;
              }
              throw new Error(errMsg);
            }
            if (patchRes.data) {
              nextDocId = patchRes.data.documentId ?? nextDocId;
              nextVersion = Number(patchRes.data.version ?? nextVersion + 1);
              nextLocked = Boolean(patchRes.data.isLocked);
              if (patchRes.data.data && typeof patchRes.data.data === "object") {
                savedPayload = patchRes.data.data as Record<string, unknown>;
              }
            }
          } else {
            await saveDocumentToDb({
              activeDosyaId,
              resolvedId,
              selectedDocId,
              activeTemplateConf,
              formData: (currentForm || {}) as Record<string, any>,
              localShowLogoLeft,
              localShowLogoRight,
              logoLeft,
              logoRight,
              institutionLogo,
              orientation,
              persistentDocumentId,
              scopeType: effectiveScopeType,
              scopeId: effectiveScopeId,
              scopeKey: effectiveScopeKey,
              currentDosyaRecord: dosyaRecord,
              expectedVersion: baseVersion > 0 ? baseVersion : undefined,
              revisionReason: mode,
              onSavedMetadata: (meta) => {
                if (meta.documentId) nextDocId = meta.documentId;
                if (meta.version !== undefined) nextVersion = meta.version;
                if (meta.isLocked !== undefined) nextLocked = meta.isLocked;
                if (meta.savedData) savedPayload = meta.savedData;
              },
            });
          }

          setPersistentDocumentId(nextDocId);
          setBaseVersion(nextVersion);
          setIsLocked(nextLocked);
          const nowIso = new Date().toISOString();
          setLastSavedAt(nowIso);
          const noInflightEdits = formDataRef.current === currentForm;
          const cleanCurrentBase: Record<string, unknown> = {
            ...((currentForm as Record<string, unknown>) || {}),
          };
          for (const rk of currentDiff.removedKeys) {
            delete cleanCurrentBase[rk];
          }
          // Kayıt sırasında yeni kullanıcı düzenlemesi olmadıysa baseline doğrudan mevcut formData ile
          // birebir hizalanır; böylece savedPayload içindeki ek/normalize alanlar sahte dirty döngüsü yaratmaz.
          const nextBaseForDiff = noInflightEdits ? cleanCurrentBase : savedPayload;
          setBaseDataSnapshot(nextBaseForDiff);
          clearDraftBackupFromStorage(nextDocId || activeTabId);

          if (activeTabId) {
            useGlobalDocumentPreviewStore.getState().markTabSaved(activeTabId, {
              persistentDocumentId: nextDocId,
              version: nextVersion,
              savedData: nextBaseForDiff,
              savedAt: nowIso,
              isLocked: nextLocked,
              clearAllDirty: mode === "MANUAL_SAVE" || noInflightEdits,
              savedPatchKeys,
            });
          }

          initialSnapshotRef.current = buildComparableSnapshot(
            noInflightEdits ? (currentForm || {}) : nextBaseForDiff,
            localShowLogoLeft,
            localShowLogoRight,
            orientation,
          );
          if (mode === "AUTOSAVE") {
            lastAutoSaveSignatureRef.current = `${nextDocId ?? resolvedId}::${nextVersion}::${buildComparableSnapshot(
              formDataRef.current,
              localShowLogoLeft,
              localShowLogoRight,
              orientation,
            )}`;
          } else {
            lastAutoSaveSignatureRef.current = null;
          }

          if (mode === "MANUAL_SAVE") {
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 2000);
          }
          setSaveError(null);
          return true;
        } catch (e: unknown) {
          const errObj = e as {
            code?: string;
            conflict?: {
              expectedVersion?: number;
              actualVersion?: number;
              serverData?: Record<string, unknown>;
            };
            message?: string;
          };
          const errorMsg =
            e instanceof Error
              ? e.message
              : errObj?.message || "Belge kaydedilirken bir hata oluştu.";

          if (
            errObj?.code === "DOCUMENT_VERSION_CONFLICT" ||
            errorMsg.includes("CONFLICT") ||
            errorMsg.includes("sürümü değişti")
          ) {
            let serverData = errObj?.conflict?.serverData;
            let actualVersion = errObj?.conflict?.actualVersion;
            if (!serverData && persistentDocumentId) {
              try {
                const latestRes =
                  await getProcurementClient().getDocumentInstance({
                    documentId: persistentDocumentId,
                  });
                const latestDoc = latestRes && latestRes.success ? latestRes.data : null;
                serverData = latestDoc?.data;
                actualVersion = latestDoc?.version;
              } catch {}
            }
            const conflictInfo: DocumentEditorConflictState = {
              expectedVersion: baseVersion,
              actualVersion,
              serverData,
              message: errorMsg,
              detectedAt: Date.now(),
            };
            setConflictState(conflictInfo);
            if (activeTabId) {
              useGlobalDocumentPreviewStore
                .getState()
                .setTabConflict(activeTabId, conflictInfo);
            }
          } else if (activeTabId) {
            useGlobalDocumentPreviewStore
              .getState()
              .markTabSaving(activeTabId, false, errorMsg);
          }

          setSaveError(errorMsg);
          return false;
        } finally {
          setIsSaving(false);
          setTimeout(() => {
            isSelfSavingRef.current = false;
          }, 300);
        }
      } else {
        setIsSaving(true);
        try {
          const raporId = resolvedSource.raporId;
          if (!raporId || Number(raporId) <= 0) {
            throw new Error("Geçerli bir İhtiyaç Raporu kimliği bulunamadı.");
          }

          const dataToSave: Record<string, any> = {
            ...formData,
            showLogoLeft: localShowLogoLeft,
            showLogoRight: localShowLogoRight,
            olurYazisi: formData.olurYazisi !== false,
            kurumIci: formData.kurumIci !== false,
            orientation,
          };

          const { linkedDosyaId } = await ihtiyacRaporuService.saveBelgeSnapshot(
            raporId,
            resolvedId || selectedDocId,
            dataToSave,
          );

          if (linkedDosyaId && linkedDosyaId > 0) {
            await DocumentEngine.saveDocument({
              dosyaId: linkedDosyaId,
              templateKey: resolvedId || selectedDocId,
              data: dataToSave,
              validateBeforeSave: false,
            });
            documentPreloadService.updateCachedResolvedData(
              resolvedId || selectedDocId,
              linkedDosyaId,
              dataToSave,
              effectiveScopeKey,
            );
          }

          initialSnapshotRef.current = buildComparableSnapshot(
            formData,
            localShowLogoLeft,
            localShowLogoRight,
            orientation,
          );
          setBaseDataSnapshot(dataToSave);
          const nowIso = new Date().toISOString();
          setLastSavedAt(nowIso);
          if (activeTabId) {
            useGlobalDocumentPreviewStore.getState().markTabSaved(activeTabId, {
              version: baseVersion + 1,
              savedData: dataToSave,
              savedAt: nowIso,
              clearAllDirty: true,
            });
          }
          if (mode === "MANUAL_SAVE") {
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 2000);
          }
          setSaveError(null);
          return true;
        } catch (e: unknown) {
          console.error("İhtiyaç raporu belge kaydetme hatası:", e);
          const errorMsg = e instanceof Error
            ? e.message
            : "İhtiyaç raporu kaydedilirken bir hata oluştu.";
          setSaveError(errorMsg);
          return false;
        } finally {
          setIsSaving(false);
          setTimeout(() => {
            isSelfSavingRef.current = false;
          }, 300);
        }
      }
    },
    [
      activeDosyaId,
      activeTabId,
      activeTemplateConf,
      baseDataSnapshot,
      baseVersion,
      conflictState,
      effectiveScopeId,
      effectiveScopeKey,
      effectiveScopeType,
      formData,
      institutionLogo,
      isLocked,
      localShowLogoLeft,
      localShowLogoRight,
      logoLeft,
      logoRight,
      orientation,
      persistentDocumentId,
      resolvedId,
      resolvedSource,
      selectedDocId,
    ],
  );

  const handleSaveToDb = async (triggerSource = "ui:save-button"): Promise<void> => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    await performSave("MANUAL_SAVE", triggerSource);
  };

  // Debounced Autosave (900ms): yalnızca gerçek dirty alan değişikliği varken çalışır, kilit/çakışma varsa durur.
  useEffect(() => {
    const hasEditorDirtyDiff =
      editorDiff.dirtyFields.length > 0 || editorDiff.removedKeys.length > 0;
    if (
      !isOpen ||
      !isDirty ||
      !hasEditorDirtyDiff ||
      isLoading ||
      isSaving ||
      isLocked ||
      conflictState ||
      resolvedSource.kind !== "dosya" ||
      !activeDosyaId ||
      !resolvedId
    ) {
      return;
    }
    if (
      typeof window === "undefined" ||
      !(window as any).electron?.ipcRenderer
    ) {
      return;
    }
    const autoSaveSig = `${persistentDocumentId ?? resolvedId}::${baseVersion}::${currentSnapshot}`;
    if (lastAutoSaveSignatureRef.current === autoSaveSig) {
      return;
    }
    autosaveTimerRef.current = setTimeout(() => {
      lastAutoSaveSignatureRef.current = autoSaveSig;
      void performSave("AUTOSAVE", "autosave:debounced-900ms");
    }, 900);
    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [
    isOpen,
    isDirty,
    editorDiff.dirtyFields.length,
    editorDiff.removedKeys.length,
    isLoading,
    isSaving,
    isLocked,
    conflictState,
    resolvedSource.kind,
    activeDosyaId,
    resolvedId,
    persistentDocumentId,
    baseVersion,
    currentSnapshot,
    performSave,
  ]);

  const handleResolveConflict = useCallback(
    (strategy: "keep_mine" | "use_server"): void => {
      if (!conflictState) return;
      if (activeTabId) {
        const store = useGlobalDocumentPreviewStore.getState();
        store.resolveTabConflict(activeTabId, strategy);
        const updated = store.getTabEditorState(activeTabId);
        if (updated) {
          setBaseVersion(updated.baseVersion);
          setBaseDataSnapshot(updated.baseData);
          setFormDataState(updated.currentData as Partial<IhtiyacListesiType>);
          setConflictState(null);
          setSaveError(null);
          return;
        }
      }
      if (strategy === "use_server" && conflictState.serverData) {
        setBaseDataSnapshot(conflictState.serverData);
        setFormDataState(
          conflictState.serverData as Partial<IhtiyacListesiType>,
        );
        if (conflictState.actualVersion !== undefined) {
          setBaseVersion(conflictState.actualVersion);
        }
      } else if (conflictState.actualVersion !== undefined) {
        setBaseVersion(conflictState.actualVersion);
      }
      setConflictState(null);
      setSaveError(null);
    },
    [activeTabId, conflictState],
  );

  const handleToggleLock = useCallback(async (): Promise<void> => {
    if (!persistentDocumentId || resolvedSource.kind !== "dosya") return;
    const client = getProcurementClient();
    const res = isLocked
      ? await client.unlockDocumentInstance({
          documentId: persistentDocumentId,
          expectedVersion: baseVersion > 0 ? baseVersion : undefined,
        })
      : await client.lockDocumentInstance({
          documentId: persistentDocumentId,
          expectedVersion: baseVersion > 0 ? baseVersion : undefined,
        });
    if (!res?.success || !res.data) {
      const rawErr = res && "error" in res ? (res as { error?: unknown }).error : null;
      const errMsg =
        typeof rawErr === "string"
          ? rawErr
          : rawErr && typeof rawErr === "object"
            ? String((rawErr as { message?: string }).message || "")
            : "";
      setSaveError(errMsg || "Belge kilit durumu değiştirilemedi.");
      return;
    }
    const nextLocked = Boolean(res.data.isLocked);
    const nextVersion = Number(res.data.version ?? baseVersion);
    setIsLocked(nextLocked);
    setBaseVersion(nextVersion);
    setSaveError(null);
    if (res.data.data && typeof res.data.data === "object") {
      setBaseDataSnapshot(res.data.data as Record<string, unknown>);
      setFormDataState(res.data.data as Partial<IhtiyacListesiType>);
    }
    if (activeTabId) {
      useGlobalDocumentPreviewStore
        .getState()
        .setTabLockState(activeTabId, nextLocked);
    }
  }, [activeTabId, baseVersion, isLocked, persistentDocumentId, resolvedSource.kind]);

  const handleCreateIndependentCopy = useCallback(async (): Promise<void> => {
    if (resolvedSource.kind !== "dosya" || !activeDosyaId) return;
    const store = useGlobalDocumentPreviewStore.getState();
    store.openDocument({
      documentId: resolvedId || selectedDocId,
      dosyaId: activeDosyaId,
      documentTitle: `${activeTemplateConf?.name || selectedDocId} (Kopya)`,
      selectedFirma: selectedFirma || null,
      scopeType: effectiveScopeType,
      scopeId: effectiveScopeId,
      scopeKey: effectiveScopeKey,
      allowDuplicateCopy: true,
      initialData: (formDataRef.current || {}) as Record<string, unknown>,
    });
  }, [
    activeDosyaId,
    activeTemplateConf?.name,
    effectiveScopeId,
    effectiveScopeKey,
    effectiveScopeType,
    resolvedId,
    resolvedSource.kind,
    selectedDocId,
    selectedFirma,
  ]);

  // Kanonik HTML compiler helper
  //
  // Öncelik: Main süreçte `DocumentEngine.compileHtml` (tek motor, tek HTML kabuğu).
  // Böylece ekrandaki React önizleme ile PDF/Yazdır çıktısı AYNI veri + AYNI motoru
  // kullanır. IPC erişilemezse (ör. test/offline) lokal derleyiciye düşülür.
  const buildCompileParams = () => ({
    ActiveComponent,
    activeTemplateConf,
    formData,
    documentLayers,
    personelListesi,
    firmaListesi,
    birimListesi,
    localShowLogoLeft,
    localShowLogoRight,
    logoLeft,
    logoRight,
    institutionLogo,
    orientation,
    dosyaId: activeDosyaId,
    persistentDocumentId,
  });

  const getCompiledHtml = async (): Promise<string> => {
    const params = buildCompileParams();
    try {
      const canonical = await compileDocumentHtmlViaEngine(params);
      if (canonical?.html) return canonical.html;
    } catch (e) {
      console.warn(
        "Kanonik belge derleme başarısız oldu, lokal derleyiciye düşülüyor:",
        e,
      );
    }
    return compileDocumentHtml(params);
  };

  // Print handler
  const handlePrint = async (options?: any): Promise<void> => {
    setIsPrinting(true);
    try {
      const htmlContent = await getCompiledHtml();
      const res = await window.electron.ipcRenderer.invoke("app:print-html", {
        html: htmlContent,
        orientation: options?.orientation || orientation,
        ...options,
      });
      if (res && res.success === false) {
        const msg = res.error || "Yazdırma işlemi başarısız oldu.";
        console.error("Yazdırma hatası:", msg, res);
        throw new Error(msg);
      }
    } catch (e) {
      console.error("Yazdırma hatası:", e);
      throw e;
    } finally {
      setIsPrinting(false);
    }
  };

  // PDF Export
  const handlePdf = async (): Promise<void> => {
    setIsPrinting(true);
    try {
      const htmlContent = await getCompiledHtml();
      await exportDocumentPdf({
        htmlContent,
        orientation,
        dosyaRecord,
        formData,
        activeTemplateConf,
      });
    } catch (e) {
      console.error("PDF kaydetme hatası:", e);
    } finally {
      setIsPrinting(false);
      setDownloadOpen(false);
    }
  };

  // Word (DOCX) Export
  const handleDocx = async (): Promise<void> => {
    setIsPrinting(true);
    try {
      const htmlContent = await getCompiledHtml();
      await exportDocumentDocx({
        htmlContent,
        dosyaRecord,
        formData,
        activeTemplateConf,
      });
    } catch (e) {
      console.error("Word (DOCX) kaydetme hatası:", e);
    } finally {
      setIsPrinting(false);
      setDownloadOpen(false);
    }
  };

  // Open PDF in New Tab / External Viewer
  const handleOpenPdfInNewTab = async (): Promise<void> => {
    setIsPrinting(true);
    try {
      const htmlContent = await getCompiledHtml();
      await openPdfPreview({
        htmlContent,
        orientation,
      });
    } catch (e) {
      console.error("PDF önizleme penceresi açılırken hata:", e);
    } finally {
      setIsPrinting(false);
      setDownloadOpen(false);
    }
  };

  // Reset and refresh data from database or resolver
  const handleRefreshFromDb = async (): Promise<void> => {
    if (isLocked || ((formData as any)?.snapshot as { locked?: boolean } | undefined)?.locked === true) {
      return;
    }
    if (resolvedSource.kind === "dosya") {
      if (!activeDosyaId || !resolvedId) return;

      try {
        setIsLoading(true);
        const [baseData, freshLists] = await Promise.all([
          refreshDocumentFromDb({
            activeDosyaId,
            resolvedId,
            persistentDocumentId,
            scopeType: effectiveScopeType,
            scopeId: effectiveScopeId,
            scopeKey: effectiveScopeKey,
            currentFormData: formData,
            overwritePersonnel: true,
          }),
          loadDosyaLists(activeDosyaId, { forceRefresh: true }),
        ]);

        if (freshLists) {
          if (freshLists.personel) setPersonelListesi(freshLists.personel as Personel[]);
          if (freshLists.birim) setBirimListesi(freshLists.birim);
          if (freshLists.firma) setFirmaListesi(freshLists.firma);
        }

        if (baseData) {
          if (freshLists && Array.isArray(freshLists.komisyon) && freshLists.komisyon.length > 0) {
            const isMuayene = isMuayeneOrKabulTemplate(resolvedId || selectedDocId);
            const onaylayanAdi = String(
              baseData.onaylayanPersonelAdi || baseData.harcamaYetkilisiAdi || baseData.baskanAdi || "",
            ).trim();
            const liveMaliyet = resolveDossierCommissionForTemplate(freshLists.komisyon, {
              templateId: resolvedId || selectedDocId,
              targetCategory: "maliyet",
              personelList: freshLists.personel,
              onaylayanAdi,
            });
            const liveMuayene = resolveDossierCommissionForTemplate(freshLists.komisyon, {
              templateId: resolvedId || selectedDocId,
              targetCategory: "muayene",
              personelList: freshLists.personel,
              onaylayanAdi,
            });
            const targetOfficers = isMuayene ? liveMuayene : liveMaliyet;
            baseData._hasLiveDossierCommission = true;
            baseData._liveFiyatKomisyonu = liveMaliyet;
            baseData._liveMuayeneKomisyonu = liveMuayene;
            baseData._liveCommissionOfficers = targetOfficers;
            if (targetOfficers.length > 0) {
              baseData.komisyon = targetOfficers;
              baseData.komisyonUyeleri = targetOfficers;
              baseData.gorevlendirilenler = targetOfficers;
              baseData.gorevliler = targetOfficers;
              baseData.dagitimListesi = targetOfficers;
            }
            if (liveMaliyet.length > 0) {
              baseData.fiyatKomisyonu = liveMaliyet;
              baseData.fiyatArastirmaGorevlileri = liveMaliyet;
            }
            if (liveMuayene.length > 0) {
              baseData.muayeneKomisyonu = liveMuayene;
            }
          }

          const enriched = applyDefaultRotaToFormData(
            baseData,
            resolvedId || selectedDocId,
            activeDosyaId,
          );
          setFormData(enriched);
          initialSnapshotRef.current = buildComparableSnapshot(
            enriched,
            localShowLogoLeft,
            localShowLogoRight,
            orientation,
          );
        }
      } catch (e) {
        console.error("Failed to refresh template resolution:", e);
      } finally {
        setIsLoading(false);
      }
    } else {
      try {
        setIsLoading(true);
        const resolver = resolvers[resolvedSource.kind];
        if (resolver) {
          const result = await resolver.resolve(resolvedSource, resolvedId, {
            forceDefault: true,
          });
          if (result) {
            const freshBase = result.formData || result.resolvedData || {};
            const merged = applyRefreshPolicy(freshBase, formData);
            const enriched = applyDefaultRotaToFormData(
              merged,
              resolvedId || selectedDocId,
              activeDosyaId,
            );
            setFormData(enriched);
            initialSnapshotRef.current = buildComparableSnapshot(
              enriched,
              localShowLogoLeft,
              localShowLogoRight,
              orientation,
            );
          }
        }
      } catch (e) {
        console.error("Failed to reload document data:", e);
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Issue #108: Tüm belge şablonları için tekil 6 katmanlı (Record/View/Form/Lookup/Master/Runtime) ayrım
  const documentLayers = useMemo(
    () =>
      splitDocumentIntoLayers(
        (formData || {}) as Record<string, unknown>,
        {
          personelListesi: personelListesi as any[],
          birimListesi: birimListesi as any[],
          firmaListesi: firmaListesi as any[],
        },
        {
          templateOptions: templateOptions.map((t) => ({
            id: t.id,
            label: t.name,
          })),
        },
        {
          selectedDocId,
          orientation,
          previewScale,
          isEditingMode,
          isLoading,
          isDirty,
          localShowLogoLeft,
          localShowLogoRight,
        },
      ),
    [
      formData,
      personelListesi,
      birimListesi,
      firmaListesi,
      templateOptions,
      selectedDocId,
      orientation,
      previewScale,
      isEditingMode,
      isLoading,
      isDirty,
      localShowLogoLeft,
      localShowLogoRight,
    ],
  );

  return {
    isLoading,
    activeDosyaId,
    persistentDocumentId,
    baseVersion,
    isLocked,
    lastSavedAt,
    conflictState,
    dirtyFields: editorDiff.dirtyFields,
    scopeType: effectiveScopeType,
    scopeId: effectiveScopeId,
    scopeKey: effectiveScopeKey,
    dosyaRecord,
    selectedDocId,
    setSelectedDocId: handleSelectDocId,
    resolvedId,
    templateOptions,
    activeTemplateConf,
    ActiveComponent,
    formData,
    setFormData,
    documentLayers,
    personelListesi,
    firmaListesi,
    birimListesi,
    setBirimListesi,
    localShowLogoLeft,
    setLocalShowLogoLeft,
    localShowLogoRight,
    setLocalShowLogoRight,
    orientation,
    setOrientation,
    isEditingMode,
    setIsEditingMode,
    previewScale,
    isPrinting,
    isSaving,
    saveSuccess,
    saveError,
    setSaveError,
    isDirty,
    downloadOpen,
    setDownloadOpen,
    sidebarOpen,
    setSidebarOpen,
    zoomMode,
    setZoomMode,
    manualZoom,
    setManualZoom,
    isFullScreen,
    setIsFullScreen,
    previewContainerRef,
    dropdownRef,
    handleSaveToDb,
    handleResolveConflict,
    handleToggleLock,
    handleCreateIndependentCopy,
    handlePrint,
    handlePdf,
    handleDocx,
    handleOpenPdfInNewTab,
    handleRefreshFromDb,
  };
}
