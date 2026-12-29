import { useCallback, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { STAGE_ROUTES, useTakip } from "../../system/takip/components/useTakip";
import { useTabStore } from "../../../store/tabStore";
import { useWorkspaceStore } from "../../../store/workspaceStore";
import { useGlobalDocumentPreviewStore } from "../../../store/globalDocumentPreviewStore";
import { openGlobalModal } from "../../../store/globalModalStore";
import { APP_ROUTES } from "../../../constants/routeConstants";
import type { Doc, DosyaViewModel } from "./merkez/types";
import type { DosyaDetayV2Firma, DosyaDetayV2Kalem } from "./v2/index.types";
import {
  buildDosyaViewModel,
  mapRawFirmaToV2,
  mapRawKalemlerToV2,
  type RawFirmaRecord,
  resolveDocTemplateCode,
} from "./index.utils";

export interface UseDosyaDetayScreenResult {
  activeDosyaId: number | null;
  activeDosya: ReturnType<typeof useTakip>["activeDosya"];
  vm: DosyaViewModel | null;
  ihaleUsulu: string;
  idareAdi: string;
  kararTarihi: string | undefined;
  currentStageNo: number;
  winnerFirma: DosyaDetayV2Firma | null;
  firmalarV2: DosyaDetayV2Firma[];
  kalemlerV2: DosyaDetayV2Kalem[];
  openBelge: (doc: Doc) => void;
  handleOpenStage: (stageNo: number) => void;
  handleAddKalem: () => void;
  handleEditDosya: () => void;
  handleAksiyon: (id: string) => void;
  handleOpenFatura: () => void;
}

export function useDosyaDetayScreen(): UseDosyaDetayScreenResult {
  const {
    activeDosyaId,
    activeDosya,
    dbBelgeler,
    kalemler,
    firmalar,
    status,
    acilisTarihi,
    sonTeklifTarihi,
    teslimTarihi,
    handleEditDosya,
  } = useTakip();

  const { addTab } = useTabStore();
  const navigate = useNavigate();
  const openDocument = useGlobalDocumentPreviewStore((s) => s.openDocument);

  const vm = useMemo<DosyaViewModel | null>(() => {
    if (!activeDosya) return null;
    return buildDosyaViewModel({
      activeDosya: activeDosya as unknown as Parameters<
        typeof buildDosyaViewModel
      >[0]["activeDosya"],
      kalemler: kalemler || [],
      firmalar: firmalar || [],
      dbBelgeler: dbBelgeler || [],
      status,
      acilisTarihi,
      sonTeklifTarihi,
      teslimTarihi,
    });
  }, [
    activeDosya,
    kalemler,
    firmalar,
    dbBelgeler,
    status,
    acilisTarihi,
    sonTeklifTarihi,
    teslimTarihi,
  ]);

  const navigateToRoute = useCallback(
    (route: string): void => {
      addTab(route);
      navigate({ to: route as never });
    },
    [addTab, navigate],
  );

  const openBelge = useCallback(
    (doc: Doc): void => {
      if (!vm) return;
      const code = resolveDocTemplateCode(doc);
      openDocument({
        documentId: code,
        dosyaId: activeDosyaId ?? undefined,
        dosyaNo: vm.dosyaNo,
        documentTitle: doc.n,
      });
    },
    [vm, activeDosyaId, openDocument],
  );

  const handleOpenStage = useCallback(
    (stageNo: number): void => {
      if (stageNo === 5) {
        navigateToRoute("/dosya/klasor-ve-kapaklar");
        return;
      }
      const route = STAGE_ROUTES[stageNo] || STAGE_ROUTES[1];
      navigateToRoute(route);
    },
    [navigateToRoute],
  );

  const handleAksiyon = useCallback(
    (id: string): void => {
      if (!activeDosya) return;
      if (id === "surec-yonetimi") {
        const currentStage = Math.min(
          4,
          Math.max(1, Number(activeDosya.durum_asama_id || 1)),
        );
        handleOpenStage(currentStage);
        return;
      }
      if (id === "mali") {
        navigateToRoute(
          `${APP_ROUTES.BKMYBS_MALI_YONETIM}?tab=mif&dosyaId=${activeDosya.id}`,
        );
        return;
      }
      if (id === "duzenle") {
        handleEditDosya();
        return;
      }
      if (id === "evrak-akisi") {
        useWorkspaceStore.getState().setActiveDosyaId(activeDosya.id);
        navigateToRoute(APP_ROUTES.DOSYA_EVRAK_AKISI);
        return;
      }
      if (id === "evrak") {
        navigateToRoute(
          `${APP_ROUTES.DOSYA_BELGE_YONETIMI}?dosyaId=${activeDosya.id}`,
        );
        return;
      }
      if (id === "denetim") {
        useWorkspaceStore.getState().setActiveDosyaId(activeDosya.id);
        navigateToRoute(APP_ROUTES.DENETIM_MASASI);
        return;
      }
      if (id === "imzali-yukle") {
        navigateToRoute(APP_ROUTES.IMZALI_BELGELER);
        return;
      }
      if (id === "yazdir" || id === "dagit") {
        navigateToRoute(APP_ROUTES.CIKTI_MERKEZI_DASHBOARD);
      }
    },
    [activeDosya, handleOpenStage, handleEditDosya, navigateToRoute],
  );

  const handleAddKalem = useCallback((): void => {
    openGlobalModal("malzeme-ekle", {
      dosyaId: activeDosyaId,
      activeDosya,
    });
  }, [activeDosyaId, activeDosya]);

  const handleOpenFatura = useCallback((): void => {
    navigateToRoute("/dosya/fatura-ve-irsaliye");
  }, [navigateToRoute]);

  const winnerFirma = useMemo<DosyaDetayV2Firma | null>(() => {
    if (!vm || !activeDosya) return null;
    const rawWinner = firmalar?.[vm.kazananIndex] as RawFirmaRecord | undefined;
    if (!rawWinner) return null;
    return mapRawFirmaToV2(rawWinner, vm.firmalar[vm.kazananIndex], {
      isWinner: true,
      fallbackFirmaId: activeDosya.firma_id,
    });
  }, [vm, activeDosya, firmalar]);

  const firmalarV2 = useMemo<DosyaDetayV2Firma[]>(() => {
    if (!vm) return [];
    return (firmalar || []).map((f, idx) =>
      mapRawFirmaToV2(f as unknown as RawFirmaRecord, vm.firmalar[idx], {
        isWinner: idx === vm.kazananIndex,
      }),
    );
  }, [vm, firmalar]);

  const kalemlerV2 = useMemo<DosyaDetayV2Kalem[]>(
    () => mapRawKalemlerToV2(kalemler || []),
    [kalemler],
  );

  const meta = activeDosya as
    | {
        alim_usulu?: string;
        ihale_usulu?: string;
        kurum_adi?: string;
        idare_adi?: string;
        karar_tarihi?: string;
        onay_tarihi?: string;
        durum_asama_id?: number;
      }
    | null
    | undefined;

  return {
    activeDosyaId,
    activeDosya,
    vm,
    ihaleUsulu:
      meta?.alim_usulu ||
      meta?.ihale_usulu ||
      "Doğrudan Temin (4734 Md. 22)",
    idareAdi: meta?.kurum_adi || meta?.idare_adi || "",
    kararTarihi:
      meta?.karar_tarihi || meta?.onay_tarihi || vm?.tarihler.sonTeklif,
    currentStageNo: Math.min(
      4,
      Math.max(1, Number(meta?.durum_asama_id || 1)),
    ),
    winnerFirma,
    firmalarV2,
    kalemlerV2,
    openBelge,
    handleOpenStage,
    handleAddKalem,
    handleEditDosya,
    handleAksiyon,
    handleOpenFatura,
  };
}
