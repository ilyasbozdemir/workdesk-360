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
import { useClickOutside } from "../../../../../hooks/useClickOutside";
import { DocumentSource, Personel } from "../types";
import {
  resolveTemplateConfig,
  TEMPLATE_OPTIONS,
  TemplateOptionItem,
} from "../templateResolver";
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
  dosyaId: propDosyaId,
  source: propSource,
  initialTemplateId,
  invitedFirms: propInvitedFirms,
}: UseDocumentPreviewDataParams) {
  const { activeDosyaId: storeDosyaId } = useWorkspaceStore();
  const [syncedStoreDosyaId, setSyncedStoreDosyaId] = useState<number | null>(
    null,
  );
  const prevStoreDosyaIdRef = useRef<number | null>(storeDosyaId);
  const [reloadNonce, setReloadNonce] = useState(0);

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
      setReloadNonce((n) => n + 1);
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
        setReloadNonce((n) => n + 1);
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
      const changedDosyaId = (e as CustomEvent<{ dosyaId?: number | null }>)
        ?.detail?.dosyaId;
      if (
        !changedDosyaId ||
        Number(changedDosyaId) === Number(storeDosyaId) ||
        Number(changedDosyaId) === Number(propDosyaId) ||
        Number(changedDosyaId) === Number(syncedStoreDosyaId)
      ) {
        setReloadNonce((n) => n + 1);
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
  }, [isOpen, propSource?.kind, storeDosyaId, propDosyaId, syncedStoreDosyaId]);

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
  );
  const hasInitialPreloadData = Boolean(
    (initialPreloaded?.resolvedData &&
      Object.keys(initialPreloaded.resolvedData).length > 0) ||
      initialPreloaded?.payloadData?.savedSnapshot,
  );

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

  const [formData, setFormData] = useState<Partial<IhtiyacListesiType>>(() => {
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
  });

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

  const [localShowLogoLeft, setLocalShowLogoLeft] = useState(showLogoLeft);
  const [localShowLogoRight, setLocalShowLogoRight] = useState(showLogoRight);
  const [dosyaRecord, setDosyaRecord] = useState<any>(
    () => initialPreloaded?.payloadData?.dosya || null,
  );
  const [isLoading, setIsLoading] = useState(!hasInitialPreloadData);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(
    "portrait",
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
    initialDataForSnapshot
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

  const isDirty = Boolean(
    initialSnapshotRef.current &&
      currentSnapshot !== initialSnapshotRef.current && !isLoading,
  );

  const handleSelectDocId = useCallback(
    (nextValue: React.SetStateAction<string>) => {
      const nextDocId = typeof nextValue === "function"
        ? nextValue(selectedDocId)
        : nextValue;
      if (nextDocId === selectedDocId) return;
      if (isDirty) {
        const confirmed = window.confirm(
          "Belgede kaydedilmemiş değişiklikler var. Kaydetmeden başka belgeye geçmek istediğinize emin misiniz?",
        );
        if (!confirmed) return;
      }
      setSelectedDocId(nextDocId);
    },
    [isDirty, selectedDocId],
  );

  // Auto-scale calculation using custom hook
  const previewScale = useDocumentPreviewScale({
    isOpen,
    orientation,
    zoomMode,
    manualZoom,
    previewContainerRef,
  });

  // Load preview data via Resolver
  const sourceDependencyKey = resolvedSource.kind === "dosya"
    ? `dosya_${resolvedSource.dosyaId}`
    : `ihtiyac_${resolvedSource.raporId}`;

  const prevSourceDepRef = useRef<string>(sourceDependencyKey);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const isSourceChanged = prevSourceDepRef.current !== sourceDependencyKey;
    prevSourceDepRef.current = sourceDependencyKey;

    if (isSourceChanged || reloadNonce > 0) {
      // Dosya değiştiğinde önceki dosyanın form/firma/snapshot durumunu sıfırla
      setFormData({});
      setDosyaRecord(null);
      setFirmaListesi([]);
      initialSnapshotRef.current = "";
      setIsLoading(true);
    } else {
      const preloaded = resolvedSource.kind === "dosya"
        ? documentPreloadService.getCachedDocument(resolvedId, activeDosyaId)
        : null;
      const hasCachedData = Boolean(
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
          invitedFirms: syncedStoreDosyaId ? undefined : propInvitedFirms,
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
          : localShowLogoLeft;
        const resolvedRightLogo = result.activeLogoRight !== undefined
          ? result.activeLogoRight
          : localShowLogoRight;
        const resolvedOrientation = result.activeOrientation || orientation;
        if (result.activeLogoLeft !== undefined) {
          setLocalShowLogoLeft(result.activeLogoLeft);
        }
        if (result.activeLogoRight !== undefined) {
          setLocalShowLogoRight(result.activeLogoRight);
        }
        if (result.activeOrientation) setOrientation(result.activeOrientation);
        const enrichedFormData = applyDefaultRotaToFormData(
          result.formData || result.resolvedData || {},
          resolvedId || selectedDocId,
          activeDosyaId,
        );
        setFormData(enrichedFormData);
        initialSnapshotRef.current = buildComparableSnapshot(
          enrichedFormData,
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
    propInvitedFirms,
    reloadNonce,
    syncedStoreDosyaId,
  ]);

  // Kurum Ayarları'ndaki varsayılan Kurum İçi / Kurum Dışı tercihi yüklendiğinde veya değiştiğinde,
  // kayıtlı snapshot'ı ve manuel seçimi olmayan açık belgeyi anında senkronize et
  useEffect(() => {
    if (!isOpen) return;
    setFormData((prev: any) => {
      if (!prev || Object.keys(prev).length === 0) return prev;
      if (prev._hasSavedSnapshot || prev._kurumIciManualOverride) return prev;
      if (prev.kurumIci === defaultKurumIci) return prev;
      const next = { ...prev, kurumIci: defaultKurumIci };
      if (!isDirty) {
        initialSnapshotRef.current = buildComparableSnapshot(
          next,
          localShowLogoLeft,
          localShowLogoRight,
          orientation,
        );
      }
      return next;
    });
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

  // Save handler
  const handleSaveToDb = async (): Promise<void> => {
    setSaveError(null);
    if (resolvedSource.kind === "dosya") {
      if (!activeDosyaId || !resolvedId) return;
      setIsSaving(true);
      try {
        const jsonStr = await saveDocumentToDb({
          activeDosyaId,
          resolvedId,
          selectedDocId,
          activeTemplateConf,
          formData,
          localShowLogoLeft,
          localShowLogoRight,
          logoLeft,
          logoRight,
          institutionLogo,
          orientation,
        });

        if (jsonStr) {
          initialSnapshotRef.current = buildComparableSnapshot(
            formData,
            localShowLogoLeft,
            localShowLogoRight,
            orientation,
          );
        }

        setSaveSuccess(true);
        setSaveError(null);
        setTimeout(() => setSaveSuccess(false), 2000);
      } catch (e: unknown) {
        console.error("Belge kaydetme hatası:", e);
        const errorMsg = e instanceof Error
          ? e.message
          : "Belge kaydedilirken bir hata oluştu.";
        setSaveError(errorMsg);
      } finally {
        setIsSaving(false);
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
          );
        }

        initialSnapshotRef.current = buildComparableSnapshot(
          formData,
          localShowLogoLeft,
          localShowLogoRight,
          orientation,
        );
        setSaveSuccess(true);
        setSaveError(null);
        setTimeout(() => setSaveSuccess(false), 2000);
      } catch (e: unknown) {
        console.error("İhtiyaç raporu belge kaydetme hatası:", e);
        const errorMsg = e instanceof Error
          ? e.message
          : "İhtiyaç raporu kaydedilirken bir hata oluştu.";
        setSaveError(errorMsg);
      } finally {
        setIsSaving(false);
      }
    }
  };

  // Kanonik HTML compiler helper
  //
  // Öncelik: Main süreçte `DocumentEngine.compileHtml` (tek motor, tek HTML kabuğu).
  // Böylece ekrandaki React önizleme ile PDF/Yazdır çıktısı AYNI veri + AYNI motoru
  // kullanır. IPC erişilemezse (ör. test/offline) lokal derleyiciye düşülür.
  const buildCompileParams = () => ({
    ActiveComponent,
    activeTemplateConf,
    formData,
    personelListesi,
    firmaListesi,
    localShowLogoLeft,
    localShowLogoRight,
    logoLeft,
    logoRight,
    institutionLogo,
    orientation,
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
      await window.electron.ipcRenderer.invoke("app:print-html", {
        html: htmlContent,
        orientation: options?.orientation || orientation,
        ...options,
      });
    } catch (e) {
      console.error("Yazdırma hatası:", e);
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
    if (((formData as any)?.snapshot as { locked?: boolean } | undefined)?.locked === true) {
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
    handlePrint,
    handlePdf,
    handleDocx,
    handleOpenPdfInNewTab,
    handleRefreshFromDb,
  };
}
