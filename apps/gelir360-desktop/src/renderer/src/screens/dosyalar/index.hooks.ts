import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateProcurementFileDto,
  ProcurementFileDto,
  ProcurementFileExtraWriteFields,
  UpdateProcurementFileDto,
} from "@temin360/direct-procurement-core";
import { getProcurementClient } from "../../services/procurement/procurementClient";
import { emitAppEvent, useAppEventListener } from "../../utils/appEvents";
import { seedDossierCommission } from "../../services/commission/commissionSeedService";

export interface TeminDosyasi {
  id: number;
  temin_no: string;
  dosya_acilis_tarihi: string | null;
  butce_yili: number | null;
  butce_tipi: string | null;
  konu: string;
  isin_tanimi?: string | null;
  isin_aciklamasi: string | null;
  birim_id: number | null;

  antet_ek_satir: string | null;
  sunulacak_makam: string | null;
  ihtiyac_yeri: string | null;

  e_butce: string | null;
  fonksiyonel_kod: string | null;
  muhasebe_birimi: string | null;
  harcama_birimi: string | null;
  finansman_kodu: string | null;
  ekonomik_kod: string | null;

  ihale_tipi: string | null;
  tur: string;
  ihale_sekli: string | null;

  teklif_sozlesme_turu: string | null;
  alt_yuklenici_olacak_mi: number;
  kismi_teklif_verilecek_mi: number;
  fiyat_farki_dayanagi: string | null;
  yatirim_proje_no: string | null;
  project_id?: number | null;
  proje_kodu?: string | null;
  proje_adi?: string | null;
  proje_renk?: string | null;
  tags?: string | null;
  avans_verilecek_mi: number;
  yillara_yaygin: number;
  sozlesme_yapilacak_mi: number;
  komisyon_seed_edildi?: number | null;
  isin_aciklama_maddeleri: string | null;

  yaklasik_maliyet_hesaplamasi: string | null;
  yaklasik_maliyet_kdv_dahil_mi: number | null;
  kdv: string | null;
  hesaplama_esasi: string | null;
  komisyon_takdiri: string | null;
  tibbi_cihaz_alimi_mi: number;

  irtibat_yetkilisi_id: number | null;
  son_teklif_verme_tarihi: string | null;
  teslim_tarihi: string | null;
  teslim_gun?: number | null;

  yaklasik_maliyet: number;
  butce_kodu: string | null;
  temin_tarihi: string | null;
  firma_id: number | null;
  onay_personel_id: number | null;
  hazirlayan_personel_id: number | null;
  talep_eden_personel_id: number | null;
  sunan_personel_id: number | null;
  sablon_tercihleri?: string | null;
  durum_asama_id: number | null;
  mevzuat_id: number | null;
  notlar: string | null;
  tekrar_no: number | null;
  status: string;
  is_deleted: number;
  ekap_no: string | null;
  is_ekap_sent: number;
  surec_taslak_id?: number | null;
  ordered_docs?: string | null;
  starred_docs?: string | null;
  skipped_docs?: string | null;
  kayit_kaynagi?: string | null;
  aktarim_grubu_id?: string | null;
  kaynak_kayit_id?: string | null;
  is_locked?: number | null;
  lock_reason?: string | null;
  created_at: string;
  updated_at: string;
  birim_adi?: string | null;
  irtibat_ad?: string | null;
  onaylayan_ad?: string | null;
  sunan_ad?: string | null;
  hazirlayan_ad?: string | null;
  talep_eden_ad?: string | null;
}

const mapCoreStatusToUiStatus = (status: string | undefined): string => {
  if (!status) return "taslak";
  switch (status) {
    case "completed":
      return "tamamlandi";
    case "in_progress":
      return "devam_ediyor";
    case "cancelled":
      return "iptal";
    case "draft":
      return "taslak";
    default:
      return status;
  }
};

const mapProcurementDtoToTeminDosyasi = (
  dto: ProcurementFileDto,
): TeminDosyasi => ({
  id: dto.id,
  temin_no: dto.procurementNumber ?? "",
  dosya_acilis_tarihi: dto.openingDate ?? null,
  butce_yili: dto.budgetYear ?? null,
  butce_tipi: dto.budgetType ?? null,
  konu: dto.subject,
  isin_aciklamasi: dto.description ?? null,
  birim_id: dto.unitId ?? null,

  antet_ek_satir: null,
  sunulacak_makam: null,
  ihtiyac_yeri: null,

  e_butce: null,
  fonksiyonel_kod: null,
  muhasebe_birimi: null,
  harcama_birimi: null,
  finansman_kodu: null,
  ekonomik_kod: dto.economicCode ?? null,

  ihale_tipi: null,
  tur: dto.procurementType,
  ihale_sekli: dto.tenderMethod ?? null,

  teklif_sozlesme_turu: dto.contractType ?? null,
  alt_yuklenici_olacak_mi: 0,
  kismi_teklif_verilecek_mi: 0,
  fiyat_farki_dayanagi: null,
  yatirim_proje_no: null,
  project_id: dto.projectId ?? null,
  proje_kodu: dto.projectCode ?? null,
  proje_adi: dto.projectName ?? null,
  proje_renk: dto.projectColor ?? null,
  tags: dto.tags && dto.tags.length > 0 ? JSON.stringify(dto.tags) : null,
  avans_verilecek_mi: 0,
  yillara_yaygin: 0,
  sozlesme_yapilacak_mi: dto.requiresContract ? 1 : 0,
  isin_aciklama_maddeleri: null,

  yaklasik_maliyet_hesaplamasi: dto.estimatedCostCalculation ?? null,
  yaklasik_maliyet_kdv_dahil_mi: dto.estimatedCostIncludesVat ? 1 : 0,
  kdv: dto.vatRate ?? null,
  hesaplama_esasi: dto.calculationBasis ?? null,
  komisyon_takdiri: null,
  tibbi_cihaz_alimi_mi: 0,

  irtibat_yetkilisi_id: null,
  son_teklif_verme_tarihi: null,
  teslim_tarihi: dto.deliveryDate ?? null,
  teslim_gun: dto.deliveryDays ?? null,

  yaklasik_maliyet: dto.estimatedCost ?? 0,
  butce_kodu: null,
  temin_tarihi: dto.procurementDate ?? null,
  firma_id: null,
  onay_personel_id: null,
  hazirlayan_personel_id: null,
  talep_eden_personel_id: null,
  sunan_personel_id: null,
  sablon_tercihleri: dto.templatePreferences
    ? JSON.stringify(dto.templatePreferences)
    : undefined,
  durum_asama_id: dto.stageId ?? null,
  mevzuat_id: null,
  notlar: null,
  tekrar_no: dto.repetitionNumber ?? null,
  status: mapCoreStatusToUiStatus(dto.status),
  is_deleted: dto.isDeleted ? 1 : 0,
  ekap_no: dto.ekapNumber ?? null,
  is_ekap_sent: dto.isEkapSent ? 1 : 0,
  kayit_kaynagi: dto.source ?? null,
  kaynak_kayit_id: dto.sourceRecordId ?? null,
  is_locked: dto.isLocked ? 1 : 0,
  lock_reason: dto.lockReason ?? null,
  created_at: dto.createdAt instanceof Date
    ? dto.createdAt.toISOString()
    : (dto.createdAt ?? dto.openingDate ?? ""),
  updated_at: dto.updatedAt instanceof Date
    ? dto.updatedAt.toISOString()
    : (dto.updatedAt ?? dto.createdAt?.toString() ?? ""),
  birim_adi: dto.unitName ?? null,
  irtibat_ad: dto.contactPersonName ?? null,
  onaylayan_ad: dto.approvingPersonnelName ?? null,
  sunan_ad: dto.presentingPersonnelName ?? null,
  hazirlayan_ad: dto.preparingPersonnelName ?? null,
  talep_eden_ad: dto.requestingPersonnelName ?? null,
});

/**
 * Doğrudan temin dosyalarını `@temin360/direct-procurement-core` üzerinden listeler.
 * Önceki doğrudan SQL (`db:query`) implementasyonu `./index.hooks.old.ts` dosyasında korunmaktadır.
 */
const fetchDosyalar = async (): Promise<TeminDosyasi[]> => {
  if (!window.electron) return [];
  const client = getProcurementClient();
  const res = await client.listFiles({ includeDeleted: true });
  if (!res.success) throw new Error(res.error.message);
  return res.data.map(mapProcurementDtoToTeminDosyasi);
};

const mapUiStatusToCoreStatus = (status: string): string => {
  switch (status) {
    case "tamamlandi":
      return "completed";
    case "devam_ediyor":
      return "in_progress";
    case "iptal":
      return "cancelled";
    case "taslak":
      return "draft";
    default:
      return status;
  }
};

const mapUiFieldsToCoreWriteFields = (
  dosya: Partial<TeminDosyasi>,
): ProcurementFileExtraWriteFields & {
  procurementNumber?: string;
  procurementType?: CreateProcurementFileDto["procurementType"];
  budgetYear?: number;
  budgetType?: CreateProcurementFileDto["budgetType"];
  contractType?: CreateProcurementFileDto["contractType"];
  unitId?: number;
  estimatedCost?: number;
} => {
  const out: Record<string, unknown> = {};
  const setIfDefined = (key: string, value: unknown): void => {
    if (value !== undefined) out[key] = value;
  };
  const setBoolIfDefined = (key: string, value: unknown): void => {
    if (value !== undefined && value !== null) out[key] = Number(value) === 1;
  };

  setIfDefined("procurementNumber", dosya.temin_no);
  setIfDefined("openingDate", dosya.dosya_acilis_tarihi);
  setIfDefined("budgetYear", dosya.butce_yili ?? undefined);
  setIfDefined("budgetType", dosya.butce_tipi ?? undefined);
  setIfDefined("workDefinition", dosya.isin_tanimi);
  setIfDefined("description", dosya.isin_aciklamasi);
  setIfDefined("unitId", dosya.birim_id ?? undefined);
  setIfDefined("additionalHeaderLine", dosya.antet_ek_satir);
  setIfDefined("presentedAuthority", dosya.sunulacak_makam ?? undefined);
  setIfDefined("placeOfNeed", dosya.ihtiyac_yeri);
  setIfDefined("eBudget", dosya.e_butce);
  setIfDefined("functionalCode", dosya.fonksiyonel_kod);
  setIfDefined("accountingUnit", dosya.muhasebe_birimi);
  setIfDefined("spendingUnit", dosya.harcama_birimi);
  setIfDefined("financingCode", dosya.finansman_kodu);
  setIfDefined("economicCode", dosya.ekonomik_kod);
  setIfDefined("tenderType", dosya.ihale_tipi);
  setIfDefined("procurementType", dosya.tur);
  setIfDefined("tenderMethod", dosya.ihale_sekli);
  setIfDefined("contractType", dosya.teklif_sozlesme_turu ?? undefined);
  setBoolIfDefined("hasSubcontractor", dosya.alt_yuklenici_olacak_mi);
  setBoolIfDefined("allowsPartialOffers", dosya.kismi_teklif_verilecek_mi);
  setIfDefined("investmentProjectNumber", dosya.yatirim_proje_no);
  setIfDefined("projectId", dosya.project_id);
  setIfDefined("projectName", dosya.proje_adi);
  setIfDefined("tags", dosya.tags);
  setBoolIfDefined("hasAdvancePayment", dosya.avans_verilecek_mi);
  setBoolIfDefined("isMultiYear", dosya.yillara_yaygin);
  setBoolIfDefined("requiresContract", dosya.sozlesme_yapilacak_mi);
  setIfDefined("commissionSeedStatus", dosya.komisyon_seed_edildi);
  setIfDefined("workDescriptionItems", dosya.isin_aciklama_maddeleri);
  setIfDefined("estimatedCostCalculation", dosya.yaklasik_maliyet_hesaplamasi);
  setBoolIfDefined(
    "estimatedCostIncludesVat",
    dosya.yaklasik_maliyet_kdv_dahil_mi,
  );
  setIfDefined("vatRate", dosya.kdv);
  setIfDefined("calculationBasis", dosya.hesaplama_esasi);
  setIfDefined("commissionOpinion", dosya.komisyon_takdiri);
  setBoolIfDefined("isMedicalDeviceProcurement", dosya.tibbi_cihaz_alimi_mi);
  setIfDefined("contactPersonId", dosya.irtibat_yetkilisi_id);
  setIfDefined("offerDeadline", dosya.son_teklif_verme_tarihi);
  setIfDefined("deliveryDate", dosya.teslim_tarihi);
  if (dosya.yaklasik_maliyet !== undefined) {
    out.estimatedCost = Number(dosya.yaklasik_maliyet) || 0;
  }
  setIfDefined("budgetCode", dosya.butce_kodu ?? undefined);
  setIfDefined("deliveryDays", dosya.teslim_gun ?? undefined);
  setIfDefined("procurementDate", dosya.temin_tarihi);
  setIfDefined("winningCompanyId", dosya.firma_id);
  setIfDefined("approvingPersonnelId", dosya.onay_personel_id);
  setIfDefined("preparingPersonnelId", dosya.hazirlayan_personel_id);
  setIfDefined("requestingPersonnelId", dosya.talep_eden_personel_id);
  setIfDefined("presentingPersonnelId", dosya.sunan_personel_id);
  if (dosya.sablon_tercihleri !== undefined) {
    if (dosya.sablon_tercihleri === null) {
      out.templatePreferences = null;
    } else if (typeof dosya.sablon_tercihleri === "string") {
      try {
        out.templatePreferences = JSON.parse(dosya.sablon_tercihleri);
      } catch {
        // geçersiz JSON şablon tercihi atlanır
      }
    } else {
      out.templatePreferences = dosya.sablon_tercihleri;
    }
  }
  setIfDefined("stageId", dosya.durum_asama_id);
  setIfDefined("legislationId", dosya.mevzuat_id);
  setIfDefined("notes", dosya.notlar);
  setIfDefined("repetitionNumber", dosya.tekrar_no);
  if (dosya.status !== undefined) {
    out.status = mapUiStatusToCoreStatus(dosya.status);
  }
  setIfDefined("ekapNumber", dosya.ekap_no);
  setBoolIfDefined("isEkapSent", dosya.is_ekap_sent);
  setIfDefined("processTemplateId", dosya.surec_taslak_id);
  setIfDefined("orderedDocuments", dosya.ordered_docs);
  setIfDefined("starredDocuments", dosya.starred_docs);
  setIfDefined("skippedDocuments", dosya.skipped_docs);
  setIfDefined("source", dosya.kayit_kaynagi);
  setIfDefined("transferGroupId", dosya.aktarim_grubu_id);
  setIfDefined("sourceRecordId", dosya.kaynak_kayit_id);
  setBoolIfDefined("isLocked", dosya.is_locked);
  setIfDefined("lockReason", dosya.lock_reason);

  return out;
};

const mapUiUpdateToCoreDto = (
  dosya: Partial<TeminDosyasi> & { id: number },
): UpdateProcurementFileDto => {
  const dto: UpdateProcurementFileDto = {
    ...mapUiFieldsToCoreWriteFields(dosya),
  };
  // DATA_TeminDosyasi.konu NOT NULL kısıtına sahiptir; null/boş konu güncellemesini engelle
  if (typeof dosya.konu === "string" && dosya.konu.trim() !== "") {
    dto.subject = dosya.konu.trim();
  }
  return dto;
};

export function useDosyalarHooks() {
  const queryClient = useQueryClient();

  useAppEventListener(
    [
      "dossier:created",
      "dossier:updated",
      "dossier:deleted",
      "status:changed",
      "workspace:refreshed",
    ],
    () => {
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
    },
  );

  const { data: dosyalar = [], isLoading: isLoadingDosyalar } = useQuery({
    queryKey: ["temin_dosyalari"],
    queryFn: fetchDosyalar,
  });

  const addDosyaMutation = useMutation({
    mutationFn: async (dosya: Partial<TeminDosyasi>) => {
      if (!window.electron) {
        throw new Error(
          "Bu özellik sadece masaüstü uygulamasında çalışır (Tarayıcı desteklenmiyor).",
        );
      }

      const rawKonu = dosya.konu ??
        (dosya as Record<string, unknown>).dosya_adi ??
        (dosya as Record<string, unknown>).is_adi ??
        (dosya as Record<string, unknown>).is_tanimi;
      const safeKonu = typeof rawKonu === "string" && rawKonu.trim()
        ? rawKonu.trim()
        : "Doğrudan Temin Alımı";

      const fields = mapUiFieldsToCoreWriteFields(dosya);
      const createDto: CreateProcurementFileDto = {
        ...fields,
        subject: safeKonu,
        procurementType: fields.procurementType ?? "mal",
        commissionSeedStatus: dosya.komisyon_seed_edildi !== undefined
          ? dosya.komisyon_seed_edildi
          : 0,
        resolveNumberCollision: true,
      };

      const res = await getProcurementClient().createFile(createDto);
      if (!res.success) throw new Error(res.error.message);
      return {
        success: true as const,
        data: res.data,
        lastInsertRowid: res.data.id,
      };
    },
    onSuccess: async (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
      const insertedId = (data as { lastInsertRowid?: number })
        ?.lastInsertRowid;
      if (
        insertedId &&
        (variables.komisyon_seed_edildi === undefined ||
          variables.komisyon_seed_edildi === 0)
      ) {
        try {
          await seedDossierCommission(insertedId, {
            mode: "initial",
            force: true,
          });
        } catch (seedErr) {
          console.error("Yeni dosya komisyon tohumlama hatası:", seedErr);
        }
      }
      emitAppEvent("dossier:created", { dosyaId: insertedId });
    },
  });

  const updateDosyaMutation = useMutation({
    mutationFn: async (dosya: Partial<TeminDosyasi> & { id: number }) => {
      if (!window.electron) {
        throw new Error("Bu özellik sadece masaüstü uygulamasında çalışır.");
      }

      const dto = mapUiUpdateToCoreDto(dosya);
      if (Object.keys(dto).length === 0) {
        return { success: true, changes: 0 };
      }

      const res = await getProcurementClient().updateFile(dosya.id, dto);
      if (!res.success) throw new Error(res.error.message);
      return res;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
      emitAppEvent("dossier:updated", {
        dosyaId: variables.id,
        payload: variables,
      });
    },
  });

  const deleteDosyaMutation = useMutation({
    mutationFn: async (id: number) => {
      if (!window.electron) {
        throw new Error("Bu özellik sadece masaüstü uygulamasında çalışır.");
      }
      const res = await getProcurementClient().deleteFile(id);
      if (!res.success) throw new Error(res.error.message);
      return res;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
      emitAppEvent("dossier:deleted", { dosyaId: id });
    },
  });

  const hardDeleteDosyaMutation = useMutation({
    mutationFn: async (id: number) => {
      if (!window.electron) {
        throw new Error("Bu özellik sadece masaüstü uygulamasında çalışır.");
      }
      const res = await getProcurementClient().hardDeleteFile(id);
      if (!res.success) throw new Error(res.error.message);
      return res;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
      emitAppEvent("dossier:deleted", { dosyaId: id });
    },
  });

  const bulkDeleteDosyalarMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      if (!window.electron) {
        throw new Error("Bu özellik sadece masaüstü uygulamasında çalışır.");
      }
      if (ids.length === 0) return { success: true };
      const res = await getProcurementClient().bulkDeleteFiles(ids);
      if (!res.success) throw new Error(res.error.message);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
      emitAppEvent("dossier:deleted", {});
    },
  });

  const bulkHardDeleteDosyalarMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      if (!window.electron) {
        throw new Error("Bu özellik sadece masaüstü uygulamasında çalışır.");
      }
      if (ids.length === 0) return { success: true };
      const res = await getProcurementClient().bulkHardDeleteFiles(ids);
      if (!res.success) throw new Error(res.error.message);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
      emitAppEvent("dossier:deleted", {});
    },
  });

  return {
    dosyalar,
    isLoadingDosyalar,
    addDosya: addDosyaMutation.mutateAsync,
    updateDosya: updateDosyaMutation.mutateAsync,
    deleteDosya: deleteDosyaMutation.mutateAsync,
    hardDeleteDosya: hardDeleteDosyaMutation.mutateAsync,
    bulkDeleteDosyalar: bulkDeleteDosyalarMutation.mutateAsync,
    bulkHardDeleteDosyalar: bulkHardDeleteDosyalarMutation.mutateAsync,
  };
}
