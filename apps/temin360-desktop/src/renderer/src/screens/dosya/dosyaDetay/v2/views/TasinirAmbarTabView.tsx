import React, { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FileText,
  Info,
  PackageCheck,
  Warehouse,
} from "lucide-react";
import { Button } from "../../../../../components/ui/Button";
import { APP_ROUTES } from "../../../../../constants/routeConstants";
import { AmbarTiflerTab } from "../../../../ambar/components/AmbarTiflerTab";
import { useAmbarCrud } from "../../../../ambar/hooks/useAmbarCrud";
import { useAmbarTif } from "../../../../ambar/hooks/useAmbarTif";
import type { Doc } from "../../merkez/types";
import type { DosyaDetayV2Kalem } from "../index.types";

export interface TasinirAmbarTabViewProps {
  dosyaId?: number | null;
  dosyaNo: string;
  baslik: string;
  kalemler: DosyaDetayV2Kalem[];
  docs: Doc[];
  onOpenDoc: (doc: Doc) => void;
}

const getTodayIso = (): string => new Date().toISOString().slice(0, 10);

const formatCurrency = (val: number): string =>
  val.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function TasinirAmbarTabView({
  dosyaId,
  dosyaNo,
  baslik,
  kalemler,
  docs,
  onOpenDoc,
}: TasinirAmbarTabViewProps): React.JSX.Element {
  const navigate = useNavigate();
  const numericDosyaId = dosyaId ?? undefined;
  const { ambarlar, isLoadingAmbarlar } = useAmbarCrud();
  const { tifler, isLoadingTifler, createTifFromDosya, deleteTif } =
    useAmbarTif(numericDosyaId);

  const [selectedAmbarId, setSelectedAmbarId] = useState<string>("");
  const [fisNo, setFisNo] = useState<string>(() =>
    dosyaNo ? `TİF-${dosyaNo}` : "",
  );
  const [fisTarihi, setFisTarihi] = useState<string>(getTodayIso);
  const [aciklama, setAciklama] = useState<string>("");
  const [isCreating, setIsCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const activeAmbarId = useMemo(() => {
    if (selectedAmbarId) return Number(selectedAmbarId);
    return ambarlar[0]?.id ?? 0;
  }, [selectedAmbarId, ambarlar]);

  const totalTifTutar = useMemo(
    () => tifler.reduce((acc, t) => acc + (t.toplam_tutar || 0), 0),
    [tifler],
  );

  const totalTifKalem = useMemo(
    () => tifler.reduce((acc, t) => acc + (t.kalem_sayisi || 0), 0),
    [tifler],
  );

  const teslimDoc = useMemo(
    () =>
      docs.find((d) =>
        d.n.toLocaleLowerCase("tr-TR").includes("teslim"),
      ),
    [docs],
  );

  const handleOpenTeslimTutanagi = (): void => {
    onOpenDoc(
      teslimDoc ?? { id: 0, n: "Teslim Tesellüm Tutanağı", s: 4, st: 0 },
    );
  };

  const handleOpenAmbarScreen = (): void => {
    void navigate({ to: APP_ROUTES.AMBAR as never });
  };

  const handleCreateTif = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setFeedback(null);

    if (!numericDosyaId) {
      setFeedback({ type: "error", text: "Geçerli bir dosya seçili değil." });
      return;
    }
    if (!activeAmbarId) {
      setFeedback({
        type: "error",
        text: "Önce Ambar Yönetimi ekranından en az bir ambar tanımlayın.",
      });
      return;
    }
    if (!fisNo.trim()) {
      setFeedback({ type: "error", text: "Fiş numarası zorunludur." });
      return;
    }
    if (kalemler.length === 0) {
      setFeedback({
        type: "error",
        text: "TİF oluşturmak için dosyada en az bir malzeme kalemi olmalıdır.",
      });
      return;
    }

    setIsCreating(true);
    try {
      await createTifFromDosya({
        temin_dosya_id: numericDosyaId,
        ambar_id: activeAmbarId,
        fis_no: fisNo.trim(),
        fis_tarihi: fisTarihi || getTodayIso(),
        fis_turu: "giris",
        aciklama:
          aciklama.trim() ||
          `${dosyaNo ? `${dosyaNo} - ` : ""}${baslik || "Mal Alımı"} giriş fişi`,
        durum: "taslak",
        kalemler: kalemler.map((k) => ({
          temin_kalem_id: k.id,
          kalem_adi: k.ad,
          miktar: k.miktar || 1,
          olcu_birimi: k.birim || "Adet",
          birim_fiyat: k.birimFiyat || 0,
        })),
      });
      setShowForm(false);
      setAciklama("");
      setFeedback({
        type: "success",
        text: "Taşınır İşlem Fişi (TİF) taslak olarak oluşturuldu ve dosyaya bağlandı.",
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "TİF oluşturulurken hata oluştu.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteTif = async (id: number): Promise<void> => {
    setFeedback(null);
    try {
      await deleteTif(id);
      setFeedback({ type: "success", text: "TİF kaydı silindi." });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "TİF silinirken hata oluştu.";
      setFeedback({ type: "error", text: msg });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Mevzuat & Rol Notu */}
      <div className="flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/30 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400">
            <Info className="h-4.5 w-4.5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Taşınır İşlem Fişi (TİF) &amp; Ambar Girişi
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Bu sekme yalnızca <strong>Mal Alımı</strong> dosyalarında görünür.
              Teslim-tesellüm ve ambar girişi kural olarak{" "}
              <strong>Taşınır Kayıt ve Kontrol Yetkilisi (Ambar Memuru)</strong>{" "}
              tarafından yürütülür. Hizmet alımı ve yapım işlerinde bu sekme
              otomatik gizlenir.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleOpenTeslimTutanagi}
            className="gap-1.5 text-xs"
          >
            <FileText className="h-3.5 w-3.5" />
            Teslim-Tesellüm
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleOpenAmbarScreen}
            className="gap-1.5 text-xs"
          >
            <Warehouse className="h-3.5 w-3.5" />
            Ambar Modülü
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* KPI Özeti */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Bağlı TİF Sayısı
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {tifler.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            TİF Kalem Toplamı
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {totalTifKalem} Kalem
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Toplam TİF Tutarı
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {formatCurrency(totalTifTutar)} ₺
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tanımlı Ambar
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 tabular-nums dark:text-slate-100">
            {isLoadingAmbarlar ? "…" : ambarlar.length}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={
            feedback.type === "success"
              ? "flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          }
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TİF Listesi ve Hızlı Oluşturma */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Dosyaya Bağlı Taşınır İşlem Fişleri
            </h4>
          </div>
          <Button
            size="sm"
            onClick={() => setShowForm((prev) => !prev)}
            className="gap-1.5 text-xs"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            {showForm ? "Formu Kapat" : "Dosyadan TİF Oluştur"}
          </Button>
        </div>

        {showForm && (
          <form
            onSubmit={handleCreateTif}
            className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/40 md:grid-cols-4"
          >
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ambar
              <select
                value={activeAmbarId || ""}
                onChange={(e) => setSelectedAmbarId(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {ambarlar.length === 0 ? (
                  <option value="">Tanımlı ambar yok</option>
                ) : (
                  ambarlar.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.ambar_adi}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fiş No
              <input
                type="text"
                value={fisNo}
                onChange={(e) => setFisNo(e.target.value)}
                placeholder="Örn: TİF-2025-001"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fiş Tarihi
              <input
                type="date"
                value={fisTarihi}
                onChange={(e) => setFisTarihi(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Açıklama (Opsiyonel)
              <input
                type="text"
                value={aciklama}
                onChange={(e) => setAciklama(e.target.value)}
                placeholder="Örn: Depo girişi yapıldı"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-4">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Dosyadaki <strong>{kalemler.length} malzeme kalemi</strong>{" "}
                otomatik olarak taslak TİF girişine aktarılır. Gayrimaddi lisans
                gibi fiili stok girişi olmayan alımlarda TİF oluşturmak zorunlu
                değildir.
              </p>
              <Button
                type="submit"
                size="sm"
                disabled={isCreating || ambarlar.length === 0}
                className="text-xs"
              >
                {isCreating ? "Kaydediliyor..." : "Taslak TİF Oluştur"}
              </Button>
            </div>
          </form>
        )}

        <AmbarTiflerTab
          filteredTifler={tifler}
          isLoadingTifler={isLoadingTifler}
          onDeleteTif={(id) => {
            void handleDeleteTif(id);
          }}
        />
      </div>
    </div>
  );
}
