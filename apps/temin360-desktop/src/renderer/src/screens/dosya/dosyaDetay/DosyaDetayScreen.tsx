import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LayoutGrid, Layers, ListChecks } from "lucide-react";
import { useTakip } from "../../system/takip/components/useTakip";
import { useTabStore } from "../../../store/tabStore";
import { useGlobalDocumentPreviewStore } from "../../../store/globalDocumentPreviewStore";
import { APP_ROUTES } from "../../../constants/routeConstants";
import {
  DEFAULT_AKSIYONLAR,
  type Doc,
  type DocStatus,
  DosyaMerkeziView,
  type DosyaViewModel,
  type Firm,
  INITIAL_DOCS,
  INITIAL_REQ,
  type Kalem,
  STAGES,
} from "./DosyaMerkeziView";
import { InlineBelgeOnizleme } from "./InlineBelgeOnizleme";

const DenetimOzetScreen = lazy(() => import("./KlasikDosyaDetay.screen"));
const KlasikTakipScreen = lazy(() =>
  import("../../system/TakipScreen").then((m) => ({ default: m.TakipScreen }))
);

type DetayViewMode = "merkez" | "denetim" | "takip";

const DOC_NAME_TO_TEMPLATE: Record<string, string> = {
  "İhtiyaç Listesi Cetveli": "ihtiyac-listesi",
  "İhtiyaç Talep Formu": "ihtiyac-talep-formu",
  "Lüzum Müzekkeresi": "luzum-muzekkeresi",
  "Lüzum Onay Eki": "luzum-onay-eki",
  "Harcama Talimatı": "harcama-talimati",
  "Doğrudan Temin Onay Belgesi": "dogrudan-temin-onay-belgesi",
  "Araştırma Mektubu": "fiyat-arastirma-mektubu",
  "Yaklaşık Maliyet Cetveli": "yaklasik-maliyet-cetveli",
  "Piyasa Fiyat Tutanağı": "piyasa-fiyat-arastirma-tutanagi",
  "Sonuç Onay Belgesi": "sonuc-onay-belgesi",
  "Kabul ve Sipariş Formu": "siparis-mektubu",
  "Muayene Kabul Tutanağı": "muayene-kabul-tutanagi",
  "TİF": "tasinir-islem-fisi",
  "Ödeme Emri": "odeme-emri-belgesi",
  "Klasör Kapağı": "arsiv-etiketi",
  "Dosya Kapağı": "dosya-kapagi",
};

function normalizeTur(raw?: string | null): "Mal" | "Hizmet" | "Yapım" {
  const s = (raw || "").toLocaleLowerCase("tr-TR");
  if (
    s.includes("yapim") || s.includes("yapım") || s.includes("inşaat") ||
    s.includes("insaat")
  ) {
    return "Yapım";
  }
  if (
    s.includes("hizmet") || s.includes("danisman") || s.includes("danışman")
  ) {
    return "Hizmet";
  }
  return "Mal";
}

function normalizeText(raw?: string | null): string {
  return (raw || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-zçğıöşü0-9]+/g, " ")
    .trim();
}

/**
 * DOSYA DETAYI & MERKEZİ — DosyaMerkeziView + canlı DocumentEngine önizleme ekranı.
 * Tüm dosya, kalem, firma, belge ve tarih verileri `useTakip()` hook'undan gelir.
 */
export default function DosyaDetayScreen({
  onOpenClassic,
}: {
  onClose?: () => void;
  onOpenClassic?: () => void;
}): React.JSX.Element {
  const takip = useTakip();
  const { addTab } = useTabStore();
  const navigate = useNavigate();
  const openDocument = useGlobalDocumentPreviewStore((s) => s.openDocument);

  const {
    activeDosyaId,
    activeDosya,
    dbBelgeler,
    kalemler,
    firmalar,
    status,
    setStatus,
    acilisTarihi,
    setAcilisTarihi,
    sonTeklifTarihi,
    setSonTeklifTarihi,
    teslimTarihi,
    setTeslimTarihi,
    handleUpdateDosya,
    handleToggleSign,
  } = takip;

  // Gerçek veriden türetilen temel DosyaViewModel
  const derivedVm = useMemo<DosyaViewModel | null>(() => {
    if (!activeDosya) return null;

    const tur = normalizeTur(activeDosya.tur || activeDosya.alim_turu);
    const dosyaNo = activeDosya.temin_no ||
      (activeDosya.butce_yili
        ? `${activeDosya.butce_yili}/${activeDosya.id}`
        : String(activeDosya.id));

    const mappedKalemler: Kalem[] = (kalemler || []).map((k) => ({
      ad: k.kalem_adi || "Kalem",
      tur,
      miktar: `${Number(k.miktar || 0)} ${k.olcu_birimi || k.birim || "Adet"}`,
      kdv: Number((k as unknown as { kdv_orani?: number }).kdv_orani ?? 20),
    }));

    const mappedFirmalar: Firm[] = (firmalar || []).map((f) => ({
      n: f.unvan || "Firma",
      v: (f as unknown as { vergi_no?: string }).vergi_no || "—",
      t: Number(f.teklif_tutari || 0),
    }));

    // Kazanan firma indeksi: aktif dosya firma_id eşleşmesi veya en düşük pozitif teklif
    let kazananIndex = 0;
    if (mappedFirmalar.length > 0) {
      const winnerById = (firmalar || []).findIndex(
        (f) =>
          activeDosya.firma_id &&
          (Number(f.firma_id) === Number(activeDosya.firma_id) ||
            Number(f.id) === Number(activeDosya.firma_id)),
      );
      if (winnerById >= 0) {
        kazananIndex = winnerById;
      } else {
        let bestIdx = 0;
        let bestVal = Number.POSITIVE_INFINITY;
        mappedFirmalar.forEach((f, idx) => {
          if (f.t > 0 && f.t < bestVal) {
            bestVal = f.t;
            bestIdx = idx;
          }
        });
        kazananIndex = bestIdx;
      }
    }

    const mappedBelgeler: Doc[] = INITIAL_DOCS.map((baseDoc) => {
      const targetNorm = normalizeText(baseDoc.n);
      const matched = (dbBelgeler || []).find((db) => {
        const dbNorm = normalizeText(db.belge_adi);
        return dbNorm === targetNorm || dbNorm.includes(targetNorm) ||
          targetNorm.includes(dbNorm);
      });
      const st: DocStatus = matched ? (matched.is_signed ? 3 : 1) : 0;
      return { ...baseDoc, st };
    });

    const hasYetkili = Boolean(
      activeDosya.onay_personel_id ||
        activeDosya.harcama_yetkilisi ||
        activeDosya.harcama_yetkilisi_ad,
    );
    const hasFark = Boolean(activeDosya.fiyat_farki_dayanagi);

    return {
      baslik: activeDosya.konu || activeDosya.ad || "Doğrudan Temin Dosyası",
      dosyaNo,
      birim: activeDosya.birim_adi ||
        activeDosya.harcama_birimi ||
        (activeDosya.birim_id
          ? `Birim #${activeDosya.birim_id}`
          : "İlgili Birim"),
      tur,
      durum: status === "tamamlandi" ? "tamamlandi" : "devam",
      tarihler: {
        acilis: (acilisTarihi || "").slice(0, 10),
        sonTeklif: (sonTeklifTarihi || "").slice(0, 10),
        teslim: (teslimTarihi || "").slice(0, 10),
      },
      yaklasikMaliyet: Number(activeDosya.yaklasik_maliyet || 0),
      kalemler: mappedKalemler,
      asamalar: STAGES,
      firmalar: mappedFirmalar,
      kazananIndex,
      belgeler: mappedBelgeler,
      onKosullar: {
        yetkili: {
          ...INITIAL_REQ.yetkili,
          ok: hasYetkili,
        },
        fark: {
          ...INITIAL_REQ.fark,
          ok: hasFark,
        },
      },
      yapilacaklar: [
        {
          t: "Onay belgesi imzalatılacak",
          done: mappedBelgeler.some((d) => d.n.includes("Onay") && d.st === 3),
        },
        {
          t: "Muayene ve teslim tutanağı hazırlanacak",
          done: mappedBelgeler.some((d) =>
            d.n.includes("Muayene") && d.st === 3
          ),
        },
      ],
      aksiyonlar: DEFAULT_AKSIYONLAR,
    };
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

  const [localVm, setLocalVm] = useState<DosyaViewModel | null>(derivedVm);
  const [viewMode, setViewMode] = useState<DetayViewMode>("merkez");

  // Aktif dosya veya DB verisi güncellendiğinde yerel vm'i senkronize et
  useEffect(() => {
    setLocalVm(derivedVm);
  }, [activeDosyaId, derivedVm]);

  const vm = localVm ?? derivedVm;

  if (!activeDosya || !vm) {
    return (
      <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Klasik detay için aktif bir dosya seçili değil.
      </div>
    );
  }

  const resolveDocTemplateCode = (doc: Doc): string =>
    DOC_NAME_TO_TEMPLATE[doc.n] ||
    normalizeText(doc.n).replace(/\s+/g, "-");

  const openBelge = (doc: Doc): void => {
    const code = resolveDocTemplateCode(doc);
    openDocument({
      documentId: code,
      dosyaId: activeDosyaId ?? undefined,
      dosyaNo: vm.dosyaNo,
      documentTitle: doc.n,
    });
  };

  const handleVmChange = (next: DosyaViewModel): void => {
    const prev = vm;
    setLocalVm(next);

    // Durum ve tarih değişikliklerini useTakip state'ine aktar
    if (next.durum !== prev.durum) {
      setStatus(next.durum === "tamamlandi" ? "tamamlandi" : "devam_ediyor");
    }
    if (next.tarihler.acilis !== prev.tarihler.acilis) {
      setAcilisTarihi(next.tarihler.acilis);
    }
    if (next.tarihler.sonTeklif !== prev.tarihler.sonTeklif) {
      setSonTeklifTarihi(next.tarihler.sonTeklif);
    }
    if (next.tarihler.teslim !== prev.tarihler.teslim) {
      setTeslimTarihi(next.tarihler.teslim);
    }

    // DB'de kayıtlı bir belgenin imza durumu (3 <-> !3) değiştiyse DB'ye yansıt
    next.belgeler.forEach((nextDoc, idx) => {
      const prevDoc = prev.belgeler[idx];
      if (!prevDoc || prevDoc.st === nextDoc.st) return;
      const wasSigned = prevDoc.st === 3;
      const isSigned = nextDoc.st === 3;
      if (wasSigned !== isSigned) {
        const targetNorm = normalizeText(nextDoc.n);
        const matched = (dbBelgeler || []).find((db) => {
          const dbNorm = normalizeText(db.belge_adi);
          return dbNorm === targetNorm || dbNorm.includes(targetNorm) ||
            targetNorm.includes(dbNorm);
        });
        if (matched) {
          void handleToggleSign(matched.id, matched.is_signed);
        }
      }
    });
  };

  const handleAksiyon = (id: string): void => {
    if (id === "mali") {
      addTab(APP_ROUTES.BKMYBS_MALI_YONETIM);
      navigate({ to: APP_ROUTES.BKMYBS_MALI_YONETIM });
      return;
    }
    if (id === "yazdir" || id === "dagit") {
      addTab(APP_ROUTES.CIKTI_MERKEZI_DASHBOARD);
      navigate({ to: APP_ROUTES.CIKTI_MERKEZI_DASHBOARD });
    }
  };

  const handleKaydet = (): void => {
    void handleUpdateDosya({ preventDefault: () => {} } as React.FormEvent);
  };

  return (
    <div className="w-full space-y-2">
      {/* TEKİL ÜST GÖRÜNÜM SEÇİCİ — hiçbir görünüm silinmeden tek noktadan geçiş */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 pt-3 sm:px-5">
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Dosya Detayı · {vm.dosyaNo}
        </span>
        <div
          role="tablist"
          aria-label="Dosya detay görünümü"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-700 dark:bg-slate-800/90"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "merkez"}
            onClick={() => setViewMode("merkez")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
              viewMode === "merkez"
                ? "bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Dosya Merkezi</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "denetim"}
            onClick={() => setViewMode("denetim")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
              viewMode === "denetim"
                ? "bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Denetim Özeti</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "takip"}
            onClick={() => {
              if (onOpenClassic) {
                onOpenClassic();
              } else {
                setViewMode("takip");
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
              viewMode === "takip"
                ? "bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>Klasik Takip</span>
          </button>
        </div>
      </div>

      {/* SEÇİLİ GÖRÜNÜM */}
      {viewMode === "merkez" && (
        <DosyaMerkeziView
          vm={vm}
          onChange={handleVmChange}
          onBelgeAc={openBelge}
          onBelgeYazdir={openBelge}
          onAksiyon={handleAksiyon}
          onKaydet={handleKaydet}
          renderBelgeOnizleme={(doc) => {
            const templateId = resolveDocTemplateCode(doc);
            return (
              <InlineBelgeOnizleme
                key={`${activeDosyaId ?? "none"}-${templateId}`}
                templateId={templateId}
                dosyaId={activeDosyaId}
                docTitle={doc.n}
                onOpenFull={() => openBelge(doc)}
              />
            );
          }}
        />
      )}

      {viewMode === "denetim" && (
        <Suspense
          fallback={
            <div className="p-10 text-center text-xs text-slate-500">
              Denetim özeti yükleniyor...
            </div>
          }
        >
          <DenetimOzetScreen onBackToNew={() => setViewMode("merkez")} />
        </Suspense>
      )}

      {viewMode === "takip" && (
        <Suspense
          fallback={
            <div className="p-10 text-center text-xs text-slate-500">
              Klasik takip ekranı yükleniyor...
            </div>
          }
        >
          <KlasikTakipScreen />
        </Suspense>
      )}
    </div>
  );
}
