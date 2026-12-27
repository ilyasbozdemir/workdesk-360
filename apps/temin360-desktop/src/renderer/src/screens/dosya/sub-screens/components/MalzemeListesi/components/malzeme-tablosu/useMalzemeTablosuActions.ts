import { getProcurementClient } from '@renderer/services/procurement/procurementClient'
import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { useSetSelection } from "../../../../../../../hooks/useSetSelection";
import { KalemDiffItem } from "../KatalogSenkronizasyonModal";
import { findSablonByAlias } from "../../../../DosyaAsamalari/constants/sablonAliases";
import { exportDogrudanTeminMasterExcel } from "../../../../../../../services/excelExportService";
import { useGlobalDocumentPreviewStore } from "../../../../../../../store/globalDocumentPreviewStore";
import { useSettingsStore } from "../../../../../../../store/settingsStore";
import { emitAppEvent } from "../../../../../../../utils/appEvents";
import { seedDossierCommission } from "../../../../../../../services/commission/commissionSeedService";
import { evaluateItemChangeImpact } from "../../utils/itemChangeGuard";
import { duplicateDossierItems } from "../../../../../../../services/dossier/malzemeListesiRepository";
import {
  useAlert,
  useConfirm,
} from "@renderer/components/ui/alertDialogContext";

interface UseMalzemeTablosuActionsProps {
  state: any;
  activeDosya?: any;
  activeDosyaId?: number | null;
  stageSablons?: any[];
  sablons?: any[];
  onSablonClick?: (sablon: any, title: string) => void;
}

export interface UseMalzemeTablosuActionsResult {
  selectedIds: ReturnType<typeof useSetSelection<number>>["selectedIds"];
  handleToggleSelectRow: ReturnType<
    typeof useSetSelection<number>
  >["handleToggleSelectRow"];
  handleToggleSelectAll: () => void;
  handleClearSelection: () => void;
  handleDuplicateSelected: () => Promise<void>;
  handleDeleteSelected: () => Promise<void>;
  handleExcelImport: () => Promise<void>;
  handleDownloadTemplate: () => Promise<void>;
  handleExportToLibrary: () => Promise<void>;
  handleTriggerKatalogSync: (targetItem?: unknown) => Promise<void>;
  katalogModalOpen: boolean;
  setKatalogModalOpen: Dispatch<SetStateAction<boolean>>;
  diffItems: KalemDiffItem[];
  isCheckingDiff: boolean;
  combinedSablons: NonNullable<UseMalzemeTablosuActionsProps["sablons"]>;
  handleOpenSablonByDosyaAdi: (targetKey: string) => void;
  isExportingMasterExcel: boolean;
  handleExportMasterExcel: () => Promise<void>;
}

export function useMalzemeTablosuActions({
  state,
  activeDosya,
  activeDosyaId,
  stageSablons = [],
  sablons = [],
  onSablonClick,
}: UseMalzemeTablosuActionsProps): UseMalzemeTablosuActionsResult {
  const { items, handleCheckKatalogDiffs, loadData } = state;
  const showConfirm = useConfirm();
  const showAlert = useAlert();

  // Çoklu komisyon seçimi — değerler DB'den gelen id (number)
  const [selectedKomisyonlar, setSelectedKomisyonlar] = useState<number[]>([]);

  // Katalog Senkronizasyon & Diff Modal State'leri
  const [katalogModalOpen, setKatalogModalOpen] = useState(false);
  const [diffItems, setDiffItems] = useState<KalemDiffItem[]>([]);
  const [isCheckingDiff, setIsCheckingDiff] = useState(false);

  // Checkbox ve toplu işlem state'leri
  const {
    selectedIds,
    setSelectedIds,
    handleToggleSelectRow,
    handleToggleSelectAll: handleToggleSelectAllBase,
  } = useSetSelection<number>();

  const handleToggleSelectAll = (): void => {
    handleToggleSelectAllBase(items.map((item: any) => item.id));
  };

  const handleClearSelection = (): void => {
    setSelectedIds(new Set());
  };

  // Tüm dosya veya tekil kalem için diff kontrolü tetikleme
  const handleTriggerKatalogSync = async (
    targetItem?: unknown,
  ): Promise<void> => {
    if (!handleCheckKatalogDiffs) return;
    setIsCheckingDiff(true);
    setKatalogModalOpen(true);
    try {
      const diffs = await handleCheckKatalogDiffs(targetItem);
      setDiffItems(diffs);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsCheckingDiff(false);
    }
  };

  const handleDuplicateSelected = async (): Promise<void> => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || !activeDosyaId) return;

    const selectedItems = items.filter((item: any) => selectedIds.has(item.id));
    if (selectedItems.length === 0) return;

    try {
      const ok = await duplicateDossierItems(activeDosyaId, selectedItems);
      if (ok) {
        setSelectedIds(new Set());
        if (loadData) await loadData();
        emitAppEvent("items:changed", { dosyaId: activeDosyaId });
        emitAppEvent("dossier:updated", { dosyaId: activeDosyaId });
      }
    } catch (err: any) {
      await showAlert({
        title: "Hata",
        message: "Kopyalama işleminde hata oluştu: " + err.message,
        variant: "danger",
      });
    }
  };

  const handleDeleteSelected = async (): Promise<void> => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      await showAlert({
        title: "Seçim Gerekli",
        message: "Lütfen silinecek ihtiyaç kalemlerini seçin.",
        variant: "warning",
      });
      return;
    }
    const impact = evaluateItemChangeImpact({
      operation: "bulk-delete",
      changeSummary:
        `Seçilen ${ids.length} ihtiyaç kalemi toplu olarak silinecek`,
      snapshotDocuments: state.snapshotDocuments || [],
      activeQuoteCount: state.activeQuoteCount || 0,
      settings: useSettingsStore.getState().itemChangeAlertSettings,
    });

    if (impact.shouldWarn) {
      const confirmed = await showConfirm({
        title: "Değişiklik Etkisi Uyarısı",
        message: impact.confirmMessage,
        confirmText: "Devam Et ve Sil",
        cancelText: "Vazgeç",
        variant: "danger",
      });
      if (!confirmed) return;
    } else {
      const confirmed = await showConfirm({
        title: "Kalemleri Sil",
        message: `Seçilen ${ids.length} kalemi silmek istediğinize emin misiniz?`,
        confirmText: "Sil",
        cancelText: "Vazgeç",
        variant: "danger",
      });
      if (!confirmed) return;
    }

    try {
      for (const id of ids) {
        await getProcurementClient().deleteKalemWithBids(id, activeDosyaId ?? null);
      }
      setSelectedIds(new Set());
      state.notifyAfterImpactedChange?.("Toplu Kalem Silme", impact);
      if (loadData) await loadData();
      if (activeDosyaId) {
        emitAppEvent("items:changed", { dosyaId: activeDosyaId });
        emitAppEvent("dossier:updated", { dosyaId: activeDosyaId });
      }
    } catch (err: any) {
      await showAlert({
        title: "Hata",
        message: "Silme işleminde hata oluştu: " + err.message,
        variant: "danger",
      });
    }
  };

  const handleExcelImport = async (): Promise<void> => {
    if (!activeDosyaId) return;
    try {
      const res = await (window as any).electron.ipcRenderer.invoke(
        "open-excel",
      );
      if (!res) return;

      const XLSX = await import("xlsx");
      const workbook = XLSX.read(res.buffer, { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json<any[]>(workbook.Sheets[sheetName], {
        header: 1,
      });

      if (rows.length <= 1) {
        await showAlert({
          title: "Boş Dosya",
          message: "Seçilen Excel dosyasında veri bulunamadı veya boş.",
          variant: "warning",
        });
        return;
      }

      let count = 0;
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const kalemAdi = row[2] ? String(row[2]).trim() : null;
        if (!kalemAdi) continue;

        const tasinirKodu = row[0] ? String(row[0]).trim() : null;
        const okasKodu = row[1] ? String(row[1]).trim() : null;
        const tipi = row[3] ? String(row[3]).trim() : "Mal";
        const birim = row[4] ? String(row[4]).trim() : "Adet";
        const miktar = row[5] !== undefined ? Number(row[5]) : 1;
        const kdvOrani = row[6] !== undefined ? Number(row[6]) : 20;
        const aciklama = row[7] ? String(row[7]).trim() : null;

        await getProcurementClient().insertTeminKalem({
          dosyaId: activeDosyaId,
          tasinirKodu,
          okasKodu,
          kalemAdi,
          tipi,
          birim,
          miktar,
          kdvOrani,
          aciklama,
        });
        count++;
      }

      if (count > 0) {
        await showAlert({
          title: "İçe Aktarım Tamamlandı",
          message: `${count} adet ihtiyaç kalemi başarıyla içe aktarıldı.`,
          variant: "success",
        });
        if (loadData) loadData();
      } else {
        await showAlert({
          title: "Kayıt Bulunamadı",
          message:
            "İçe aktarıldı: İçe aktarılacak geçerli satır bulunamadı. Lütfen Kalem Adı kolonunun (C sütunu) dolu olduğundan emin olun.",
          variant: "warning",
        });
      }
    } catch (err: any) {
      await showAlert({
        title: "Hata",
        message: "Excel aktarımında hata: " + err.message,
        variant: "danger",
      });
    }
  };

  const handleDownloadTemplate = async (): Promise<void> => {
    try {
      const res = await (window as any).electron.ipcRenderer.invoke(
        "db:export-temin-kalem-template",
      );
      if (res && res.success) {
        await showAlert({
          title: "Şablon İndirildi",
          message: `Excel şablonu başarıyla indirildi:\n${res.filePath}`,
          variant: "success",
        });
      } else if (res && res.error) {
        if (res.error !== "İptal edildi") {
          await showAlert({
            title: "Hata",
            message: "Şablon indirilemedi: " + res.error,
            variant: "danger",
          });
        }
      }
    } catch (err: any) {
      await showAlert({
        title: "Hata",
        message: "Hata oluştu: " + err.message,
        variant: "danger",
      });
    }
  };

  const handleExportToLibrary = async (): Promise<void> => {
    if (items.length === 0) {
      await showAlert({
        title: "Liste Boş",
        message: "Aktarılacak ihtiyaç kalemi bulunmuyor.",
        variant: "warning",
      });
      return;
    }
    const confirmed = await showConfirm({
      title: "Kütüphaneye Aktar",
      message: `Tablodaki ${items.length} ihtiyaç kalemini genel malzeme kütüphanesine aktarmak istediğinize emin misiniz?`,
      confirmText: "Aktar",
      cancelText: "Vazgeç",
      variant: "info",
    });
    if (!confirmed) {
      return;
    }

    try {
      let addedCount = 0;
      let skippedCount = 0;

      const libRes = await getProcurementClient().listLibraryKalemKeys();
      const libItems = libRes.success ? libRes.data : [];

      const cleanString = (str: string): string => {
        if (!str) return "";
        return str
          .toLowerCase()
          .replace(/[\s\-_.,\/\\()]/g, "")
          .replace(/ı/g, "i")
          .replace(/ğ/g, "g")
          .replace(/ü/g, "u")
          .replace(/ş/g, "s")
          .replace(/ö/g, "o")
          .replace(/ç/g, "c");
      };

      for (const item of items) {
        const cleanName = cleanString(item.kalem_adi);
        if (!cleanName) {
          skippedCount++;
          continue;
        }

        let isDup = false;
        for (const lib of libItems) {
          const cleanLibName = cleanString(lib.kalem_adi);

          if (cleanName === cleanLibName) {
            isDup = true;
            break;
          }

          const sameTasinir = item.tasinir_kodu &&
            lib.tasinir_kodu &&
            item.tasinir_kodu.trim() === lib.tasinir_kodu.trim();
          const sameOkas = item.okas_kodu && lib.okas_kodu &&
            item.okas_kodu.trim() === lib.okas_kodu.trim();

          if (sameTasinir || sameOkas) {
            if (
              cleanName.includes(cleanLibName) ||
              cleanLibName.includes(cleanName)
            ) {
              isDup = true;
              break;
            }
          }
        }

        if (isDup) {
          skippedCount++;
          continue;
        }

        const barkodId = `LIB-${Date.now()}-${
          Math.random().toString(36).substr(2, 5)
        }`;

        const insertRes = await getProcurementClient().insertLibraryKalem({
          barkodId,
          tasinirKodu: item.tasinir_kodu || null,
          okasKodu: item.okas_kodu || null,
          kalemAdi: item.kalem_adi,
          tipi: item.tipi || "Mal",
          birim: item.birim || "Adet",
          kdvOrani: item.kdv_orani ?? 20,
        });
        if (insertRes.success) {
          addedCount++;
          libItems.push({
            tasinir_kodu: item.tasinir_kodu || "",
            okas_kodu: item.okas_kodu || "",
            kalem_adi: item.kalem_adi,
          });
        }
      }

      await showAlert({
        title: "Aktarım Tamamlandı",
        message: `Aktarım tamamlandı.\nKütüphaneye eklenen yeni kalem: ${addedCount}\nMevcut/Benzer olduğu için atlanan kalem: ${skippedCount}`,
        variant: "success",
      });
    } catch (err: any) {
      await showAlert({
        title: "Hata",
        message: "Kütüphaneye aktarılırken hata oluştu: " + err.message,
        variant: "danger",
      });
    }
  };

  // DB'deki aktif komisyonları dinamik çek
  const { data: dbKomisyonlar = [] } = useQuery<
    { id: number; ad: string; sablonlar: any[] }[]
  >({
    queryKey: ["tanim_komisyonlar_with_sablons"],
    queryFn: async () => {
      const bundleRes = await getProcurementClient().listKomisyonWithSablons();
      if (!bundleRes?.success) throw new Error(bundleRes?.error?.message || 'Komisyonlar yüklenemedi.');
      const koms = bundleRes.data?.komisyonlar || [];
      const sablonlar = bundleRes.data?.sablonlar || [];

      return koms.map((k: any) => ({
        ...k,
        sablonlar: sablonlar.filter((s: any) => s.komisyon_id === k.id),
      }));
    },
    staleTime: 30_000,
  });

  useEffect(() => {
    if (activeDosyaId && dbKomisyonlar.length > 0) {
      const allKomisyonIds = dbKomisyonlar.map((k) => k.id);
      setSelectedKomisyonlar(allKomisyonIds);
      localStorage.setItem(
        `dta_selected_komisyonlar_${activeDosyaId}`,
        JSON.stringify(allKomisyonIds),
      );
      (async () => {
        try {
          await seedDossierCommission(activeDosyaId, { mode: "initial" });
        } catch (e) {
          console.error("Komisyon ilk tohumlama kontrolü hatası:", e);
        }
      })();
    }
  }, [activeDosyaId, dbKomisyonlar]);

  const validSelectedKomisyonlar = useMemo(() => {
    return selectedKomisyonlar.filter((id) =>
      dbKomisyonlar.some((k) => k.id === id)
    );
  }, [selectedKomisyonlar, dbKomisyonlar]);

  const komisyonSablons = useMemo(() => {
    const sablonsToAdd: any[] = [];
    const seenIds = new Set<any>();
    const seenFiles = new Set<string>();

    for (const komisyonId of validSelectedKomisyonlar) {
      const k = dbKomisyonlar.find((k) => k.id === komisyonId);
      if (k && k.sablonlar) {
        for (const s of k.sablonlar) {
          const fileKey = (s.dosya_adi || "").toLowerCase().trim();
          if (
            (s.id && seenIds.has(s.id)) || (fileKey && seenFiles.has(fileKey))
          ) {
            continue;
          }
          const fullSablon = sablons?.find(
            (fullS: any) =>
              (fileKey &&
                (fullS.dosya_adi || "").toLowerCase().trim() === fileKey) ||
              (s.id && fullS.id === s.id),
          ) || s;

          const finalId = fullSablon.id || s.id;
          const finalFile = (fullSablon.dosya_adi || s.dosya_adi || "")
            .toLowerCase().trim();

          if (
            (finalId && seenIds.has(finalId)) ||
            (finalFile && seenFiles.has(finalFile))
          ) {
            continue;
          }

          if (finalId) seenIds.add(finalId);
          if (finalFile) seenFiles.add(finalFile);
          sablonsToAdd.push(fullSablon);
        }
      }
    }
    return sablonsToAdd;
  }, [validSelectedKomisyonlar, dbKomisyonlar, sablons]);

  const combinedSablons = useMemo(() => {
    const result: any[] = [];
    const seenIds = new Set<any>();
    const seenFiles = new Set<string>();

    for (const s of [...stageSablons, ...komisyonSablons]) {
      const id = s.id;
      const fileKey = (s.dosya_adi || "").toLowerCase().trim();

      if (id && seenIds.has(id)) continue;
      if (fileKey && seenFiles.has(fileKey)) continue;

      if (id) seenIds.add(id);
      if (fileKey) seenFiles.add(fileKey);
      result.push(s);
    }
    return result;
  }, [stageSablons, komisyonSablons]);

  const handleOpenSablonByDosyaAdi = (targetKey: string): void => {
    const cleanTarget = targetKey
      .replace(/\.html$/, "")
      .toLowerCase()
      .trim();
    const foundSablon = findSablonByAlias(sablons, cleanTarget);

    if (foundSablon && onSablonClick) {
      onSablonClick(foundSablon, foundSablon.ad);
    } else {
      useGlobalDocumentPreviewStore.getState().openDocument({
        documentId: cleanTarget,
        dosyaId: activeDosyaId || undefined,
        documentTitle: targetKey
          .replace(/-/g, " ")
          .replace(/\.html$/, "")
          .toLocaleUpperCase("tr-TR"),
      });
    }
  };

  const [isExportingMasterExcel, setIsExportingMasterExcel] = useState(false);

  const handleExportMasterExcel = async (): Promise<void> => {
    if (!activeDosyaId) return;
    try {
      setIsExportingMasterExcel(true);
      const bundleRes = await getProcurementClient().getMalzemeExcelExportBundle(activeDosyaId);
      const bundle = bundleRes?.success ? bundleRes.data : null;

      await exportDogrudanTeminMasterExcel({
        dosya: activeDosya,
        kalemler: items,
        firmalar: bundle?.firmalar ?? [],
        teklifler: bundle?.teklifler ?? [],
        komisyon: bundle?.komisyon ?? [],
        kurum: bundle?.kurum ?? null,
        sablons: sablons,
      });
    } catch (err: any) {
      await showAlert({
        title: "Hata",
        message: "Dosya Excel raporu hazırlanırken hata oluştu: " + err.message,
        variant: "danger",
      });
    } finally {
      setIsExportingMasterExcel(false);
    }
  };

  return {
    selectedIds,
    handleToggleSelectRow,
    handleToggleSelectAll,
    handleClearSelection,
    handleDuplicateSelected,
    handleDeleteSelected,
    handleExcelImport,
    handleDownloadTemplate,
    handleExportToLibrary,
    handleTriggerKatalogSync,
    katalogModalOpen,
    setKatalogModalOpen,
    diffItems,
    isCheckingDiff,
    combinedSablons,
    handleOpenSablonByDosyaAdi,
    isExportingMasterExcel,
    handleExportMasterExcel,
  };
}
