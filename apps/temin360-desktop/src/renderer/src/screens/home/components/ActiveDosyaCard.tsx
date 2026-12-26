import React, { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Building2, Calendar, FolderOpen, Landmark, Sparkles, X } from "lucide-react";
import { formatDosyaNo } from "../../../utils/formatDosyaNo";
import { cn } from "../../../utils/cn";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { useBirimlerHooks } from "../../birimler/birimler.hooks";
import { DossierHeroCard } from "../../../components/dossier/DossierHeroCard";

function formatTurkishDisplayDate(raw?: string | null): string {
  if (!raw) return "Bugün";
  const str = String(raw).trim();
  if (!str) return "Bugün";

  let parsed: Date | null = null;
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const trMatch = str.match(/^(\d{2})\.(\d{2})\.(\d{4})/);

  if (isoMatch) {
    parsed = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  } else if (trMatch) {
    parsed = new Date(Number(trMatch[3]), Number(trMatch[2]) - 1, Number(trMatch[1]));
  } else {
    const fallback = new Date(str);
    if (!Number.isNaN(fallback.getTime())) parsed = fallback;
  }

  if (!parsed || Number.isNaN(parsed.getTime())) return str.substring(0, 10);
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(parsed);
}

interface ActiveDosyaCardProps {
  activeDosya: any;
  harcamaBirimAdi?: string;
  getAsamaDetails: (asamaSira: number) => { name: string; color: string };
  getDtFileColor: (type?: string | null) => string;
  getDtFileText: (type?: string | null) => string;
  formatCurrency: (value: number) => string;
  onOpenAi: (dosya: any) => void;
  onClose: () => void;
  hideQuickLinks?: boolean;
}

export const ActiveDosyaCard: React.FC<ActiveDosyaCardProps> = ({
  activeDosya,
  harcamaBirimAdi,
  getAsamaDetails,
  getDtFileColor,
  getDtFileText,
  formatCurrency,
  onOpenAi,
  onClose,
  hideQuickLinks = false,
}) => {
  const navigate = useNavigate();
  const { birimler } = useBirimlerHooks();
  const is2886 = Boolean(
    activeDosya?.ihaleKayitNo || activeDosya?.islemTuru ||
      activeDosya?.tasinmaz,
  );
  const asama = getAsamaDetails((activeDosya as any)?.durum_asama_id || 1);

  const resolvedBirimAdi = useMemo(() => {
    const isNumericOnly = (val: unknown): boolean =>
      typeof val === "number" ||
      (typeof val === "string" && /^\d+$/.test(val.trim()));

    // 1. Önce birim_id üzerinden TANIM_Birim eşleştirmesi
    const explicitId = Number(activeDosya?.birim_id);
    if (Number.isInteger(explicitId) && explicitId > 0) {
      const matched = birimler.find((b) => b.id === explicitId);
      if (matched?.birim_adi) return matched.birim_adi;
    }

    // 2. birim veya harcama_birimi alanına sayısal ID yazılmışsa TANIM_Birim'den adını bul
    const candidates = [activeDosya?.birim, activeDosya?.harcama_birimi];
    for (const raw of candidates) {
      if (raw === null || raw === undefined) continue;
      const str = String(raw).trim();
      if (!str) continue;
      if (isNumericOnly(str)) {
        const numericId = Number(str);
        const matched = birimler.find(
          (b) =>
            b.id === numericId ||
            (b.harcama_kodu && b.harcama_kodu.trim() === str) ||
            (b.detsis_kodu && b.detsis_kodu.trim() === str),
        );
        if (matched?.birim_adi) return matched.birim_adi;
        continue;
      }
      return str;
    }

    // 3. Kurum varsayılan harcama birimi (sayısal değilse)
    if (harcamaBirimAdi && !isNumericOnly(harcamaBirimAdi)) {
      return harcamaBirimAdi;
    }
    return "Birim Belirtilmedi";
  }, [activeDosya?.birim_id, activeDosya?.birim, activeDosya?.harcama_birimi, birimler, harcamaBirimAdi]);

  // 2886 İşlem Türü Başlığı
  const get2886TurText = (tur?: string): string => {
    switch (tur) {
      case "satis":
        return "Taşınmaz Satışı";
      case "kiralama":
        return "Taşınmaz / Tesis Kiralama";
      case "irtifak":
      case "irtifak_intifa":
      case "irtifak_hakki":
        return "İrtifak Hakkı Tesisi";
      case "trampa":
        return "Trampa (Takas)";
      default:
        return "2886 İhale";
    }
  };

  // 2886 Usul Başlığı
  const get2886UsulText = (usul?: string): string => {
    switch (usul) {
      case "acik_teklif_45":
        return "Md. 45 Açık Teklif (Açık Artırma)";
      case "kapali_teklif_36":
        return "Md. 36 Kapalı Teklif";
      case "pazarlik_51":
        return "Md. 51 Pazarlık Usulü";
      default:
        return "2886 Usulü";
    }
  };

  if (is2886) {
    const muhammenBedelTutar = activeDosya.muhammenBedel?.hesaplananBedel ||
      activeDosya.muhammenBedel?.takdirEdilenMuhammenBedel ||
      (typeof activeDosya.muhammenBedel === "number"
        ? activeDosya.muhammenBedel
        : 0);

    return (
      <div className="rounded-3xl p-6 bg-linear-to-r from-slate-900 via-indigo-950 to-blue-950 text-white shadow-xl border border-indigo-500/30 relative overflow-hidden animate-in fade-in slide-in-from-top-3 duration-300">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 -ml-16 -mb-16 w-60 h-60 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 shadow-xs">
                <Landmark className="w-3.5 h-3.5 text-indigo-300" />
                2886 AKTİF İHALE DOSYASI
              </span>
              <span className="text-xs font-mono font-black px-2.5 py-1 rounded-lg bg-white/10 text-white border border-white/15">
                {activeDosya.ihaleKayitNo || "2026/2886-01"}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-indigo-500/20 text-indigo-200 border-indigo-400/40">
                {get2886TurText(activeDosya.islemTuru)}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-blue-500/20 text-blue-200 border-blue-400/40">
                {get2886UsulText(activeDosya.usul)}
              </span>
            </div>

            <div>
              <h3 className="text-xl md:text-2xl font-black tracking-tight text-white line-clamp-1">
                {activeDosya.ihaleAdi || activeDosya.konu ||
                  "2886 Devlet İhale Dosyası"}
              </h3>
              <p className="text-xs text-indigo-200/80 mt-1 flex flex-wrap items-center gap-3 font-medium">
                {activeDosya.tasinmaz && (
                  <span>
                    📍 Ada / Parsel:{" "}
                    <strong>
                      {activeDosya.tasinmaz.ada || "-"} /{" "}
                      {activeDosya.tasinmaz.parsel || "-"} (
                      {activeDosya.tasinmaz.mahalleKoy ||
                        activeDosya.tasinmaz.ilce || "Taşınmaz"})
                    </strong>
                  </span>
                )}
                <span>•</span>
                <span>
                  📅 İhale Tarihi:{" "}
                  <strong>
                    {activeDosya.ihaleTarihi || "Belirlenmedi"}{" "}
                    {activeDosya.ihaleSaati || ""}
                  </strong>
                </span>
                <span>•</span>
                <span className="text-emerald-300 font-bold font-mono">
                  💰 Muhammen Bedel: {formatCurrency(muhammenBedelTutar)}
                </span>
              </p>
            </div>

            {/* Hızlı 2886 Süreç Butonları */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  navigate({
                    to: APP_ROUTES.DEVLET_IHALE_2886,
                    search: { tab: "studyo" } as any,
                  })}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-100 hover:text-white text-[11px] font-semibold border border-white/10 transition-colors cursor-pointer"
              >
                1. Belge & Şablon Stüdyosu
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    to: APP_ROUTES.DEVLET_IHALE_2886,
                    search: { tab: "takdir" } as any,
                  })}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-100 hover:text-white text-[11px] font-semibold border border-white/10 transition-colors cursor-pointer"
              >
                2. Kıymet Takdiri
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    to: APP_ROUTES.DEVLET_IHALE_2886,
                    search: { tab: "usul" } as any,
                  })}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-100 hover:text-white text-[11px] font-semibold border border-white/10 transition-colors cursor-pointer"
              >
                3. Encümen Usulü
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    to: APP_ROUTES.DEVLET_IHALE_2886,
                    search: { tab: "evraklar" } as any,
                  })}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-100 hover:text-white text-[11px] font-semibold border border-white/10 transition-colors cursor-pointer"
              >
                4. Süreç Evrakları
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    to: APP_ROUTES.DEVLET_IHALE_2886,
                    search: { tab: "ihale_gunu" } as any,
                  })}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-100 hover:text-white text-[11px] font-semibold border border-white/10 transition-colors cursor-pointer"
              >
                5. Açık Artırma & Teklifler
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    to: APP_ROUTES.DEVLET_IHALE_2886,
                    search: { tab: "tahsilat" } as any,
                  })}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-100 hover:text-white text-[11px] font-semibold border border-white/10 transition-colors cursor-pointer"
              >
                6. Kira & Tahsilat
              </button>
            </div>
          </div>

          {/* Sağ Aksiyon Butonları */}
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => navigate({ to: APP_ROUTES.DEVLET_IHALE_2886 })}
              className="flex-1 lg:flex-none bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs py-3 px-5 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>2886 Çalışma Masasını Aç</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenAi(activeDosya)}
              className="p-3 rounded-2xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 hover:text-white transition-all cursor-pointer"
              title="Bu 2886 İhale Dosyası İçin AI Karar Desteği Al"
            >
              <Sparkles className="w-4 h-4 text-purple-300" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-3 rounded-2xl bg-white/10 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/30 text-slate-300 hover:text-rose-200 transition-all cursor-pointer"
              title="Dosya Seçimini Kapat (Konsolide Genel Bakışa Dön)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4734 Doğrudan Temin & İhale Dosyası
  return (
    <DossierHeroCard
      accentTone="blue"
      className="animate-in fade-in slide-in-from-top-3 duration-300"
      badges={
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
            AKTİF ÇALIŞILAN SÜREÇ DOSYASI
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {formatDosyaNo(activeDosya)}
          </span>
          <span
            className={cn(
              "rounded-md border px-2 py-0.5 text-[11px] font-semibold",
              asama.color,
            )}
          >
            {asama.name}
          </span>
          <span
            className={cn(
              "rounded-md border px-2 py-0.5 text-[11px] font-semibold",
              getDtFileColor(activeDosya.tur),
            )}
          >
            {getDtFileText(activeDosya.tur)}
          </span>
        </>
      }
      title={activeDosya.konu || "Konu Belirtilmemiş Dosya"}
      meta={
        <>
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            <span>
              Birim:{" "}
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                {resolvedBirimAdi}
              </strong>
            </span>
          </span>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            <span>
              Kayıt:{" "}
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                {formatTurkishDisplayDate(activeDosya.dosya_acilis_tarihi)}
              </strong>
            </span>
          </span>
        </>
      }
      quickLinks={
        hideQuickLinks ? undefined : (
        <>
          <button
            type="button"
            onClick={() => navigate({ to: APP_ROUTES.HAZIRLIK_VE_IHTIYAC })}
            className="cursor-pointer rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
          >
            1. İhtiyaç & Onay
          </button>
          <button
            type="button"
            onClick={() => navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })}
            className="cursor-pointer rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
          >
            2. Piyasa Araştırması
          </button>
          <button
            type="button"
            onClick={() => navigate({ to: APP_ROUTES.SIPARIS_VE_SOZLESME })}
            className="cursor-pointer rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
          >
            3. Karar & Sözleşme
          </button>
          <button
            type="button"
            onClick={() => navigate({ to: APP_ROUTES.KABUL_VE_ODEME })}
            className="cursor-pointer rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
          >
            4. Muayene & Ödeme
          </button>
        </>
        )
      }
      costLabel="Yaklaşık Maliyet"
      costFormatted={
        Number(activeDosya.yaklasik_maliyet || 0) > 0
          ? formatCurrency(activeDosya.yaklasik_maliyet)
          : "Belirlenmedi"
      }
      costAction={
        Number(activeDosya.yaklasik_maliyet || 0) > 0
          ? undefined
          : (
            <button
              type="button"
              onClick={() => navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/90 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
            >
              <span>Piyasa Araştırmasına Git</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )
      }
      actions={
        <>
          <button
            type="button"
            onClick={() => navigate({ to: APP_ROUTES.DOSYA_DETAY })}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition-all hover:bg-blue-700 active:scale-[0.98]"
          >
            <FolderOpen className="h-4 w-4" />
            <span>Dosya Detayına Gir</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenAi(activeDosya)}
            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-purple-200 bg-purple-50 p-2.5 text-purple-600 transition-colors hover:bg-purple-100 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300 dark:hover:bg-purple-500/25"
            title="Bu Dosya İçin AI Karar Desteği Al"
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            title="Dosya Seçimini Kapat (Konsolide Genel Bakışa Dön)"
          >
            <X className="h-4 w-4" />
          </button>
        </>
      }
    />
  );
};
