import React, { useEffect, useState } from "react";
import { formatTRY } from "@renderer/utils/formatters";
import { dialogs } from "@renderer/components/ui/alertDialogContext";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Edit2,
  FileText,
  FolderOpen,
  Layers,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { YeniDosyaTabProps } from "../types";
import { useMalzemeListesi } from "../../dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi";
import { getProcurementClient } from "../../../services/procurement/procurementClient";
import { MalzemeEkleModal } from "../../dosya/sub-screens/components/MalzemeListesi/MalzemeEkleModal";
import { MalzemeDosyalariPopover } from "../../malzemeler/components/MalzemeDosyalariPopover";
import { cn } from "../../../utils/cn";
import { useSetSelection } from "../../../hooks/useSetSelection";
import {
  IhtiyacRaporu,
  IhtiyacRaporuKalem,
  ihtiyacRaporuService,
} from "../../../services/ihtiyacRaporuService";

interface RelatedReport {
  rapor: IhtiyacRaporu;
  matchedItems: IhtiyacRaporuKalem[];
  companionItems: IhtiyacRaporuKalem[];
}

/**
 * @deprecated Bu bileşen artık aktif olarak kullanılmamaktadır. İleride referans olması amacıyla tutulmaktadır.
 *
 * Yeni dosya oluşturma ekranındaki ihtiyaç listesi sekmesini render eder.
 * C# tarafındaki summary yapısına benzer şekilde bileşen hakkında bilgi verir.
 *
 * @param {YeniDosyaTabProps} props - Sekme bileşenine aktarılan özellikler
 * @returns {React.JSX.Element} İhtiyaç listesi sekmesinin arayüz çıktısı
 */
export function IhtiyacListesiTab(props: YeniDosyaTabProps): React.JSX.Element {
  const { formData, setFormData, isEdit, editId } = props;

  // Güvenlik & Veri Bütünlüğü: Yeni dosya oluşturma akışında ASLA workspaceDosyaId fallback yapılmaz!
  // Sadece düzenlenen dosyanın geçerli editId'si veya kaydedilmiş dosyanın gerçek formData.id'si kullanılır.
  const targetDosyaId = (isEdit && editId && Number(editId) > 0)
    ? Number(editId)
    : (formData?.id && Number(formData.id) > 0)
    ? Number(formData.id)
    : null;

  const state = useMalzemeListesi(targetDosyaId);

  const [relatedReports, setRelatedReports] = useState<RelatedReport[]>([]);
  const [expandedReportIds, setExpandedReportIds] = useState<Set<number>>(
    new Set(),
  );
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [linkedRapor, setLinkedRapor] = useState<IhtiyacRaporu | null>(null);
  const [isCreatingRapor, setIsCreatingRapor] = useState(false);

  const {
    selectedIds,
    setSelectedIds,
    handleToggleSelectRow,
    handleToggleSelectAll: handleToggleSelectAllBase,
  } = useSetSelection<number>();

  // Ensure dossier exists in DB so items can be safely attached
  // Kesin Kural: Arka planda kullanıcı onayı olmadan otomatik dosya oluşturulamaz!
  const ensureDosyaId = async (): Promise<number | null> => {
    if (targetDosyaId && targetDosyaId > 0) {
      return targetDosyaId;
    }

    await dialogs.alert({
      message: "Önce dosyanın genel bilgilerini kaydediniz. Ardından ihtiyaç kalemlerini ekleyebilirsiniz.",
      variant: "warning",
    });
    return null;
  };

  const handleCreateOrSyncIhtiyacRaporu = async (): Promise<void> => {
    const dId = await ensureDosyaId();
    if (!dId) return;

    setIsCreatingRapor(true);
    try {
      const existing = await ihtiyacRaporuService.getLinkedRaporForDosya(dId);
      const targetYear = formData.butce_yili || new Date().getFullYear();
      const itemsPayload = (state.items || []).map((it: any, idx: number) => ({
        rapor_id: existing ? existing.id : 0,
        sira_no: idx + 1,
        kalem_adi: it.kalem_adi || "",
        tipi: it.tipi || "Mal",
        birim: it.birim || "Adet",
        miktar: it.miktar || 1,
        kdv_orani: it.kdv_orani ?? 20,
        tasinir_kodu: it.tasinir_kodu || null,
        okas_kodu: it.okas_kodu || null,
        poz_no: it.poz_no || null,
        aciklama: it.aciklama || null,
        tahmini_birim_fiyat: it.tahmini_birim_fiyat || 0,
      }));

      if (existing) {
        await ihtiyacRaporuService.updateRapor(existing.id, {
          baslik: formData.konu || existing.baslik,
          birim_adi: (formData as any).harcama_birimi ||
            (formData as any).birim || existing.birim_adi,
          birim_id: formData.birim_id || existing.birim_id,
        }, itemsPayload);
        const updated = await ihtiyacRaporuService.getLinkedRaporForDosya(dId);
        setLinkedRapor(updated);
      } else {
        const nextNo = await ihtiyacRaporuService.getNextRaporNo(targetYear);
        const newId = await ihtiyacRaporuService.createRapor({
          rapor_no: nextNo,
          baslik: formData.konu?.trim() || "İhtiyaç Raporu",
          gerekce: (formData as any).isin_aciklamasi ||
            `${formData.konu || "Alım"} için ihtiyaç tespiti`,
          birim_id: formData.birim_id || null,
          birim_adi: (formData as any).harcama_birimi ||
            (formData as any).birim || null,
          talep_eden_personel_id: (formData as any).talep_eden_personel_id ||
            (formData as any).hazirlayan_personel_id || null,
          talep_eden_personel: (formData as any).talep_eden_personel ||
            (formData as any).hazirlayan_personel || null,
          talep_eden_unvan: null,
          durum: "dosyaya_aktarildi",
          temin_dosya_id: dId,
          tarih: (formData as any).dosya_acilis_tarihi ||
            new Date().toISOString().split("T")[0],
          onay_tarihi: null,
          tahmini_butce: 0,
          notlar: null,
          evrak_sayisi: null,
        }, itemsPayload);
        const created = await ihtiyacRaporuService.getRaporById(newId);
        setLinkedRapor(created);
      }
    } catch (err: any) {
      console.error("İhtiyaç Raporu oluşturma hatası:", err);
      await dialogs.alert({
        message: "İhtiyaç Raporu oluşturulurken hata oluştu: " + err.message,
        variant: "danger",
      });
    } finally {
      setIsCreatingRapor(false);
    }
  };
  const handleOpenManualAdd = async () => {
    const dId = await ensureDosyaId();
    if (dId || targetDosyaId) {
      state.setActiveTab("new");
      state.setIsAddModalOpen(true);
    }
  };

  const handleOpenLibraryAdd = async () => {
    const dId = await ensureDosyaId();
    if (dId || targetDosyaId) {
      state.setActiveTab("library");
      state.setIsAddModalOpen(true);
    }
  };

  const handleOpenAiAdd = async () => {
    const dId = await ensureDosyaId();
    if (dId || targetDosyaId) {
      state.setActiveTab("new");
      state.setIsAddModalOpen(true);
      if (formData.konu) {
        state.setKalemAdi(formData.konu);
        state.setSearchQuery(formData.konu);
      }
    }
  };

  // Selection handlers
  const handleToggleSelectAll = () => {
    handleToggleSelectAllBase(state.items.map((item: any) => item.id));
  };

  const handleDeleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      await dialogs.alert({
        message: "Lütfen silinecek ihtiyaç kalemlerini seçin.",
        variant: "warning",
      });
      return;
    }
    if (
      !(await dialogs.confirm({
        message: `Seçilen ${ids.length} kalemi silmek istediğinize emin misiniz?`,
        variant: "danger",
      }))
    ) return;

    try {
      const client = getProcurementClient();
      const dId = Number(targetDosyaId || 0);
      for (const id of ids) {
        const res = await client.deleteDossierItem(dId, Number(id));
        if (!res.success) {
          throw new Error(res.error.message);
        }
      }
      setSelectedIds(new Set());
      if (state.loadData) state.loadData();
    } catch (err: any) {
      await dialogs.alert({
        message: "Silme işleminde hata oluştu: " + err.message,
        variant: "danger",
      });
    }
  };

  // Geçmiş İhtiyaç Raporlarını Yükle
  useEffect(() => {
    let cancelled = false;

    async function loadRelatedReports(): Promise<void> {
      setLoadingHistory(true);

      try {
        if (targetDosyaId) {
          const linked = await ihtiyacRaporuService.getLinkedRaporForDosya(
            targetDosyaId,
          );
          if (!cancelled) {
            setLinkedRapor(linked);
          }
        }

        // Mevcut dosyada henüz kalem yoksa rapor arama yapma.
        if (!state.items || state.items.length === 0) {
          setRelatedReports([]);
          return;
        }

        // Türkçe karakter ve boşluk farklılıklarını normalize et.
        const normalize = (value?: string | null): string =>
          (value || "")
            .toLocaleLowerCase("tr-TR")
            .trim()
            .replace(/\s+/g, " ");

        // Mevcut ihtiyaç listesindeki kalem adları.
        const currentNames = new Set(
          state.items
            .map((item: any) => normalize(item.kalem_adi))
            .filter(Boolean),
        );

        // Mevcut ihtiyaç listesindeki taşınır ve OKAS kodları.
        const currentCodes = new Set(
          state.items
            .flatMap((item: any) => [item.tasinir_kodu, item.okas_kodu])
            .map((code: string | null | undefined) => normalize(code))
            .filter(Boolean),
        );

        // İhtiyaç raporlarının tamamını getir.
        const reports = await ihtiyacRaporuService.getRaporlar();

        // Her raporun kendi kalemlerini getir.
        const reportResults = await Promise.all(
          reports.map(async (rapor) => {
            const kalemler = await ihtiyacRaporuService.getRaporKalemleri(
              rapor.id,
            );

            // Yalnızca mevcut ihtiyaç listesiyle eşleşen kalemleri bul.
            const matchedItems = kalemler.filter((raporKalemi) => {
              const name = normalize(raporKalemi.kalem_adi);

              const tasinir = normalize(raporKalemi.tasinir_kodu);
              const okas = normalize(raporKalemi.okas_kodu);

              const nameMatched = name && currentNames.has(name);

              const codeMatched = (tasinir && currentCodes.has(tasinir)) ||
                (okas && currentCodes.has(okas));

              return Boolean(nameMatched || codeMatched);
            });

            const matchedIdSet = new Set(matchedItems.map((m) => m.id));
            const companionItems = kalemler.filter(
              (raporKalemi) => !matchedIdSet.has(raporKalemi.id),
            );

            return matchedItems.length > 0
              ? { rapor, matchedItems, companionItems }
              : null;
          }),
        );

        if (cancelled) return;

        const filteredReports = reportResults
          .filter((item): item is RelatedReport => item !== null)
          .sort(
            (a, b) =>
              new Date(b.rapor.tarih).getTime() -
              new Date(a.rapor.tarih).getTime(),
          );

        setRelatedReports(filteredReports);
      } catch (err) {
        console.error("İhtiyaç raporları yüklenirken hata:", err);

        if (!cancelled) {
          setRelatedReports([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      }
    }

    void loadRelatedReports();

    return () => {
      cancelled = true;
    };
  }, [state.items, targetDosyaId]);

  return (
    <>
      <MalzemeEkleModal state={state} />

      <div className="space-y-6 animate-in fade-in duration-300">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="text-blue-500 w-5 h-5" />
            <h2 className="text-base font-bold text-slate-800 dark:text-white">
              İhtiyaç Listesi & Alım Kalemleri
            </h2>
          </div>
          {state.items.length > 0 && (
            <span className="text-xs font-bold px-3 py-1 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-full">
              {state.items.length} Kalem Kayıtlı
            </span>
          )}
        </div>

        {/* ACTION BANNER */}
        <div className="bg-blue-50/80 dark:bg-blue-950/20 p-5 rounded-2xl border border-blue-100 dark:border-blue-900/40">
          <div className="flex flex-col lg:flex-row justify-between gap-4 items-start lg:items-center">
            <div>
              <h3 className="text-sm font-bold text-blue-900 dark:text-blue-300 flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-600" />
                EKAP & Taşınır Uyumlu Kalem Tanımlama
              </h3>
              <p className="text-xs text-blue-700/80 dark:text-blue-400 mt-1">
                İhale kalemlerinizi (OKAS / Taşınır kodlarıyla) ekleyerek Birim
                Fiyat Teklif Cetveli ve yaklaşık maliyet süreçlerini
                başlatabilirsiniz.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 w-full lg:w-auto">
              <button
                type="button"
                onClick={handleOpenManualAdd}
                className="px-4 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus size={14} className="text-blue-600" />
                Manuel Kalem Ekle
              </button>
              <button
                type="button"
                onClick={handleOpenLibraryAdd}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Package size={14} />+ OKAS & Kütüphaneden Aktar
              </button>
              <button
                type="button"
                onClick={handleOpenAiAdd}
                title="Yapay zeka ile malzeme önerisi ve teknik şartname açıklaması üretin."
                className="relative px-4 py-2 bg-linear-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-xl text-xs font-bold shadow-md shadow-violet-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles size={14} /> AI Kalem Bulucu
                <span className="absolute -top-2 -right-1 bg-amber-400 text-amber-950 text-[9px] font-black px-1.5 py-0.5 rounded-md border border-white/20 shadow-sm animate-pulse">
                  AI
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* İHTİYAÇ RAPORU ENTEGRASYONU & BAĞLANTI KARTI */}
        {linkedRapor
          ? (
            <div className="bg-emerald-50/80 dark:bg-emerald-950/20 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <FileText size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      Bağlı İhtiyaç Raporu: {linkedRapor.rapor_no}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300">
                      İhtiyaç Listesinde Aktif
                    </span>
                  </div>
                  <p className="text-xs text-emerald-700/80 dark:text-emerald-400 mt-0.5">
                    {linkedRapor.baslik} • Tarih: {linkedRapor.tarih || "-"} •
                    {" "}
                    {state.items.length} Kalem
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCreateOrSyncIhtiyacRaporu}
                disabled={isCreatingRapor}
                className="px-3.5 py-1.5 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-bold hover:bg-emerald-50 dark:hover:bg-slate-700 transition-all cursor-pointer whitespace-nowrap self-end sm:self-auto"
              >
                {isCreatingRapor
                  ? "Senkronize Ediliyor..."
                  : "Raporu Kalemlerle Güncelle"}
              </button>
            </div>
          )
          : state.items.length > 0
          ? (
            <div className="bg-amber-50/80 dark:bg-amber-950/20 p-4 rounded-2xl border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                  <FileText size={18} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300">
                    Bu Dosya İçin Henüz İhtiyaç Raporu Bağlanmadı
                  </h4>
                  <p className="text-xs text-amber-700/80 dark:text-amber-400 mt-0.5">
                    Dosya konusu ({formData.konu || "Mevcut Konu"}) ile tek
                    tıkla İhtiyaç Raporu oluşturup İhtiyaç Listesi resmî
                    çıktısına bağlayabilirsiniz.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCreateOrSyncIhtiyacRaporu}
                disabled={isCreatingRapor}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer whitespace-nowrap self-end sm:self-auto"
              >
                {isCreatingRapor
                  ? "Oluşturuluyor..."
                  : "+ Dosya Konusuyla İhtiyaç Raporu Oluştur"}
              </button>
            </div>
          )
          : null}

        {/* ITEMS LIST TABLE OR EMPTY STATE */}
        {state.items.length > 0
          ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              {/* Table Action Header */}
              <div className="px-5 py-3 bg-slate-50/80 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === state.items.length &&
                      state.items.length > 0}
                    onChange={handleToggleSelectAll}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    title="Tümünü Seç"
                  />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Kayıtlı Kalemler ({state.items.length} Kalem)
                  </span>
                </div>

                {selectedIds.size > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    className="flex items-center gap-1.5 px-3 py-1 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-xs font-bold transition-all cursor-pointer"
                  >
                    <Trash2 size={13} />
                    Seçilenleri Sil ({selectedIds.size})
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">Kalem / Malzeme Adı</th>
                      <th className="p-3">Taşınır / OKAS Kodu</th>
                      <th className="p-3 text-center w-28">Miktar</th>
                      <th className="p-3 text-center w-28">Birim</th>
                      <th className="p-3 text-center w-24">KDV (%)</th>
                      <th className="p-3 text-right w-24">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                    {state.items.map((item: any, idx: number) => {
                      const isEditing = state.editingId === item.id;

                      return (
                        <tr
                          key={item.id || idx}
                          className={cn(
                            "hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors",
                            selectedIds.has(item.id) &&
                              "bg-blue-50/40 dark:bg-blue-950/20",
                          )}
                        >
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="checkbox"
                                checked={selectedIds.has(item.id)}
                                onChange={() => handleToggleSelectRow(item.id)}
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                              />
                              <span className="font-mono text-[10px] text-slate-400 w-3">
                                {idx + 1}
                              </span>
                              {state.handleMoveItem && (
                                <div className="flex flex-col -space-y-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      state.handleMoveItem(idx, idx - 1)}
                                    disabled={idx === 0}
                                    title="Yukarı Taşı"
                                    className="text-slate-400 hover:text-blue-600 disabled:opacity-20 cursor-pointer text-[9px]"
                                  >
                                    ▲
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      state.handleMoveItem(idx, idx + 1)}
                                    disabled={idx === state.items.length - 1}
                                    title="Aşağı Taşı"
                                    className="text-slate-400 hover:text-blue-600 disabled:opacity-20 cursor-pointer text-[9px]"
                                  >
                                    ▼
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-3">
                            {isEditing
                              ? (
                                <div className="space-y-1.5 py-1">
                                  <div>
                                    <label className="text-[10px] font-bold text-blue-600 uppercase block mb-0.5">
                                      Malzeme Adı
                                    </label>
                                    <input
                                      type="text"
                                      value={state.editKalemAdi}
                                      onChange={(e) =>
                                        state.setEditKalemAdi(e.target.value)}
                                      placeholder="Malzeme Adı"
                                      className="w-full px-2 py-1 border border-blue-400 rounded-lg text-xs font-bold bg-white dark:bg-slate-900"
                                      autoFocus
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                                      Teknik Özellik / Açıklama
                                    </label>
                                    <input
                                      type="text"
                                      value={state.editAciklama}
                                      onChange={(e) =>
                                        state.setEditAciklama(e.target.value)}
                                      placeholder="Özellik / Açıklama"
                                      className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900"
                                    />
                                  </div>
                                </div>
                              )
                              : (
                                <>
                                  <MalzemeDosyalariPopover
                                    malzeme={item}
                                    currentDosyaId={targetDosyaId}
                                    align="start"
                                    trigger={
                                      <button
                                        type="button"
                                        className="font-bold text-slate-850 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 text-left cursor-pointer hover:underline decoration-blue-400/70 underline-offset-2 transition-colors"
                                        title="Bu kalemin hangi dosyalarda ve hangi kalemlerle birlikte geçtiğini gör"
                                      >
                                        {item.kalem_adi}
                                      </button>
                                    }
                                  />
                                  {item.aciklama
                                    ? (
                                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                        <span className="font-semibold text-slate-400">
                                          Özellik:
                                        </span>{" "}
                                        {item.aciklama}
                                      </div>
                                    )
                                    : (
                                      <div className="text-[10px] text-slate-400/60 italic mt-0.5">
                                        (Özellik girilmemiş)
                                      </div>
                                    )}
                                </>
                              )}
                          </td>
                          <td className="p-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {item.tasinir_kodu || item.okas_kodu || "-"}
                          </td>
                          <td className="p-3 text-center">
                            {isEditing
                              ? (
                                <input
                                  type="number"
                                  min="0.01"
                                  step="any"
                                  value={state.editMiktar}
                                  onChange={(e) =>
                                    state.setEditMiktar(
                                      parseFloat(e.target.value) || 0,
                                    )}
                                  className="w-20 px-2 py-1 border border-blue-400 rounded-lg text-center font-bold text-xs bg-white dark:bg-slate-900"
                                />
                              )
                              : (
                                <span className="font-mono font-extrabold text-slate-800 dark:text-slate-200">
                                  {item.miktar}
                                </span>
                              )}
                          </td>
                          <td className="p-3 text-center">
                            {isEditing
                              ? (
                                <select
                                  value={state.editBirim}
                                  onChange={(e) =>
                                    state.setEditBirim(e.target.value)}
                                  className="px-2 py-1 border border-blue-400 rounded-lg text-xs bg-white dark:bg-slate-900 font-medium"
                                >
                                  {(state.units || [{ ad: "Adet" }]).map((
                                    u: any,
                                    uIdx: number,
                                  ) => (
                                    <option key={u.ad || uIdx} value={u.ad}>
                                      {u.ad}
                                    </option>
                                  ))}
                                </select>
                              )
                              : (
                                <span className="text-slate-600 dark:text-slate-400">
                                  {item.birim || item.olcu_birimi || "Adet"}
                                </span>
                              )}
                          </td>
                          <td className="p-3 text-center font-mono">
                            {isEditing
                              ? (
                                <input
                                  type="number"
                                  value={state.editKdv}
                                  onChange={(e) =>
                                    state.setEditKdv(
                                      parseInt(e.target.value, 10) || 0,
                                    )}
                                  className="w-16 px-2 py-1 border border-blue-400 rounded-lg text-center text-xs bg-white dark:bg-slate-900 font-bold"
                                />
                              )
                              : (
                                <span className="text-slate-600 dark:text-slate-400">
                                  %{item.kdv_orani ?? 20}
                                </span>
                              )}
                          </td>
                          <td className="p-3 text-right">
                            {isEditing
                              ? (
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      state.handleSaveEdit(item.id)}
                                    className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                    title="Kaydet"
                                  >
                                    <Check size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => state.setEditingId(null)}
                                    className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                                    title="İptal"
                                  >
                                    <X size={15} />
                                  </button>
                                </div>
                              )
                              : (
                                <div className="flex items-center justify-end gap-1">
                                  <MalzemeDosyalariPopover
                                    malzeme={item}
                                    currentDosyaId={targetDosyaId}
                                    align="end"
                                    trigger={
                                      <button
                                        type="button"
                                        className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                                        title="Dosya Geçmişi & Birlikte Alınan Kalemler"
                                      >
                                        <FolderOpen size={13} className="shrink-0" />
                                        <span>Geçmiş</span>
                                      </button>
                                    }
                                  />
                                  <button
                                    type="button"
                                    onClick={() => state.handleStartEdit(item)}
                                    className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer"
                                    title="Düzenle"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (
                                        await dialogs.confirm({
                                          message: `"${item.kalem_adi}" kalemini silmek istiyor musunuz?`,
                                          variant: "danger",
                                        })
                                      ) {
                                        state.handleDeleteItem(item.id);
                                      }
                                    }}
                                    className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                                    title="Sil"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
          : (
            /* Empty State with Fast Action Buttons */
            <div className="py-12 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900/60 p-6 text-center space-y-3">
              <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/50 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-inner">
                <Search className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Bu Dosyaya Henüz Kalem Eklenmedi
                </h4>
                <p className="text-xs text-slate-500 max-w-sm">
                  Doğrudan temin kapsamında alınacak mal, hizmet veya yapım işi
                  kalemlerini kütüphaneden veya manuel olarak ekleyin.
                </p>
              </div>
              <div className="flex items-center gap-2 pt-2 flex-wrap justify-center">
                <button
                  type="button"
                  onClick={handleOpenLibraryAdd}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Package size={14} />
                  OKAS / Kütüphaneden Seç
                </button>
                <button
                  type="button"
                  onClick={handleOpenManualAdd}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={14} />
                  Manuel Kalem Gir
                </button>
              </div>
            </div>
          )}

        {/* İlişkili İhtiyaç Raporları */}
        <div className="mt-6 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
          <div className="bg-slate-50 dark:bg-slate-950 px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 uppercase tracking-wider">
                <FileText className="w-4 h-4 text-emerald-500" />
                İlişkili İhtiyaç Raporları
              </h3>

              <p className="text-[10.5px] text-slate-500 mt-0.5">
                Mevcut ihtiyaç listenizdeki kalemlerin daha önce geçtiği
                raporlar.
              </p>
            </div>

            {!loadingHistory && relatedReports.length > 0 && (
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {relatedReports.length} Rapor
              </span>
            )}
          </div>

          <div className="max-h-[350px] overflow-auto custom-scrollbar">
            {loadingHistory
              ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  İhtiyaç raporları taranıyor...
                </div>
              )
              : relatedReports.length > 0
              ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {relatedReports.map(
                    ({ rapor, matchedItems, companionItems }) => {
                      const isReportExpanded = expandedReportIds.has(rapor.id);
                      return (
                        <div
                          key={rapor.id}
                          className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400">
                                  {rapor.rapor_no}
                                </span>

                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                  {rapor.durum === "onaylandi"
                                    ? "Onaylandı"
                                    : rapor.durum === "dosyaya_aktarildi"
                                    ? "Dosyaya Aktarıldı"
                                    : rapor.durum === "inceleniyor"
                                    ? "İnceleniyor"
                                    : rapor.durum === "iptal"
                                    ? "İptal"
                                    : "Taslak"}
                                </span>
                              </div>

                              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1.5">
                                {rapor.baslik}
                              </h4>

                              <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-500 flex-wrap">
                                <span>
                                  Tarih: {rapor.tarih || "-"}
                                </span>

                                {rapor.birim_adi && (
                                  <span>
                                    Birim: {rapor.birim_adi}
                                  </span>
                                )}

                                <span>
                                  {matchedItems.length} eşleşen kalem
                                </span>

                                {companionItems.length > 0 && (
                                  <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                                    +{companionItems.length}{" "}
                                    birlikte istenen kalem
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 space-y-1.5">
                            {matchedItems.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/70"
                              >
                                <div className="min-w-0">
                                  <div className="text-[11px] font-semibold text-blue-800 dark:text-blue-200 truncate">
                                    {item.kalem_adi}
                                  </div>

                                  <div className="text-[10px] text-slate-500 mt-0.5">
                                    {[item.tasinir_kodu, item.okas_kodu]
                                      .filter(Boolean)
                                      .join(" • ") || item.tipi}
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className="text-[11px] font-bold font-mono text-slate-700 dark:text-slate-300">
                                    {item.miktar} {item.birim}
                                  </div>

                                  {Number(item.tahmini_birim_fiyat) > 0 && (
                                    <div className="text-[10px] text-slate-500">
                                      Tahmini: {formatTRY(
                                        Number(item.tahmini_birim_fiyat),
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}

                            {companionItems.length > 0 && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setExpandedReportIds((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(rapor.id)) {
                                        next.delete(rapor.id);
                                      } else next.add(rapor.id);
                                      return next;
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Layers size={12} />
                                  <span>
                                    Bu raporda birlikte geçen diğer kalemler
                                    ({companionItems.length})
                                  </span>
                                  {isReportExpanded
                                    ? <ChevronUp size={13} />
                                    : <ChevronDown size={13} />}
                                </button>

                                {isReportExpanded && (
                                  <div className="mt-1.5 space-y-1 pl-2 border-l-2 border-indigo-200 dark:border-indigo-800">
                                    {companionItems.map((cItem) => (
                                      <div
                                        key={cItem.id}
                                        className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800"
                                      >
                                        <div className="min-w-0">
                                          <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">
                                            {cItem.kalem_adi}
                                          </div>
                                          <div className="text-[10px] text-slate-400 mt-0.5">
                                            {[
                                              cItem.tasinir_kodu,
                                              cItem.okas_kodu,
                                            ]
                                              .filter(Boolean)
                                              .join(" • ") || cItem.tipi}
                                          </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                          <div className="text-[11px] font-bold font-mono text-slate-600 dark:text-slate-300">
                                            {cItem.miktar} {cItem.birim}
                                          </div>
                                          {Number(cItem.tahmini_birim_fiyat) >
                                              0 && (
                                            <div className="text-[10px] text-slate-500">
                                              Tahmini: {formatTRY(
                                                Number(
                                                  cItem.tahmini_birim_fiyat,
                                                ),
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              )
              : (
                <div className="p-8 text-center">
                  <FileText className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />

                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    İlişkili ihtiyaç raporu bulunamadı.
                  </p>

                  <p className="text-[10px] text-slate-400 mt-1">
                    Mevcut kalemlerinizle eşleşen geçmiş raporlar burada
                    listelenecek.
                  </p>
                </div>
              )}
          </div>
        </div>
      </div>
    </>
  );
}
