import React, { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { STAGE_ROUTES, useTakip } from "../../system/takip/components/useTakip";
import { useTabStore } from "../../../store/tabStore";
import { useWorkspaceStore } from "../../../store/workspaceStore";
import { useGlobalDocumentPreviewStore } from "../../../store/globalDocumentPreviewStore";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { DosyaMerkeziView } from "./DosyaMerkeziView";
import {
  DosyaDetayV2,
  type DosyaDetayV2Firma,
  type DosyaDetayV2Kalem,
} from "./DosyaDetayV2";
import { parseCombinedContact } from "../../firmalar/utils/parseCombinedContact";
import {
  type Aksiyon,
  type Doc,
  type DocStatus,
  type DosyaViewModel,
  type Firm,
  INITIAL_DOCS,
  INITIAL_REQ,
  type Kalem,
  type QuickTool,
  STAGES,
} from "./merkez/types";
import { InlineBelgeOnizleme } from "./InlineBelgeOnizleme";
import { BelgeYonetimPanel } from "./merkez/BelgeYonetimPanel";
import { DosyaNotlariWidget } from "../../notlar/components/DosyaNotlariWidget";
import { DosyaEvrakAkisiScreen } from "../sub-screens/DosyaEvrakAkisi";
import { openGlobalModal } from "../../../store/globalModalStore";

const UNIFIED_AKSIYONLAR: Aksiyon[] = [
  {
    id: "surec-yonetimi",
    label: "Süreç Yönetimi",
    icon: "external",
    v: "primary",
  },
  { id: "evrak-akisi", label: "Evrak Akışı", icon: "layers" },
  { id: "duzenle", label: "Dosya Bilgileri", icon: "file" },
  { id: "yazdir", label: "Çıktı Merkezi", icon: "printer" },
];

const QUICK_TOOLS: QuickTool[] = [
  {
    id: "surec-yonetimi",
    title: "Süreç Yönetimi (4 Aşama)",
    subtitle: "İhtiyaç, fiyat, sipariş ve kabul yönetimi",
    to: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
    tone: "blue",
  },
  {
    id: "evrak-akisi",
    title: "Evrak Akışı & İnceleme",
    subtitle: "Tüm belgeleri tek akışta incele",
    to: APP_ROUTES.DOSYA_EVRAK_AKISI,
    tone: "blue",
  },
  {
    id: "fatura-irsaliye",
    title: "Fatura & İrsaliye",
    subtitle: "Fatura ve irsaliye kayıtları",
    to: "/dosya/fatura-ve-irsaliye",
    tone: "emerald",
  },
  {
    id: "yaklasik-maliyet",
    title: "Yaklaşık Maliyet Cetveli",
    subtitle: "Hesaplama ve inceleme",
    to: "/dosya/firmalar-maliyet/yaklasik",
    tone: "indigo",
  },
  {
    id: "klasor-kapaklar",
    title: "Klasör & Kapaklar",
    subtitle: "Dosyalama ve kapak düzenleme",
    to: "/dosya/klasor-ve-kapaklar",
    tone: "amber",
  },
  {
    id: "imzali-belgeler",
    title: "İmzalı Belgeler",
    subtitle: "İmzalanmış evrak arşivi",
    to: "/dosya/imzali-belgeler",
    tone: "purple",
  },
  {
    id: "cikti-merkezi",
    title: "Dosya Çıktı Merkezi",
    subtitle: "Toplu çıktı ve yazdırma",
    to: "/dosya/cikti-merkezi",
    tone: "blue",
  },
  {
    id: "mali-islemler",
    title: "Mali İşlemler & Ödeme",
    subtitle: "Ödeme emri, MİF ve mali takip",
    to: APP_ROUTES.BKMYBS_MALI_YONETIM,
    tone: "emerald",
  },
  {
    id: "notlar",
    title: "Notlar & To-Do",
    subtitle: "Dosya notları ve görevler",
    to: "/notlar",
    tone: "blue",
  },
];

const DOC_NAME_TO_TEMPLATE: Record<string, string> = {
  "İhtiyaç Listesi": "ihtiyac-listesi",
  "İhtiyaç Talep Formu": "ihtiyac-talep-formu",
  "Lüzum Müzekkeresi": "luzum-muzekkeresi",
  "Lüzum Onay Eki": "luzum-onay-eki",
  "Harcama Talimatı": "harcama-talimati",
  "Doğrudan Temin Onay Belgesi": "dogrudan-temin-onay-belgesi",
  "Araştırma Mektubu": "fiyat-arastirma-mektubu",
  "Yaklaşık Maliyet Araştırma Mektubu": "arastirma-mektubu",
  "Birim Fiyat Teklif Cetveli": "birim-fiyat-teklif-mektubu",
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
export default function DosyaDetayScreen(
  _props: {
    onClose?: () => void;
    onOpenClassic?: () => void;
  },
): React.JSX.Element {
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
    handleUpsertBelge,
    handleUpdateBelge,
    handleDeleteBelge,
    handleEditDosya,
  } = takip;

  const [manageBelgelerOpen, setManageBelgelerOpen] = useState(false);
  const [viewVersion, setViewVersion] = useState<"v1" | "v2">(() => {
    try {
      const saved = localStorage.getItem("temin360_dosya_detay_view_version");
      return saved === "v2" ? "v2" : "v1";
    } catch {
      return "v1";
    }
  });

  const handleChangeViewVersion = (next: "v1" | "v2"): void => {
    setViewVersion(next);
    try {
      localStorage.setItem("temin360_dosya_detay_view_version", next);
    } catch {
      // ignore storage errors
    }
  };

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

    const mappedFirmalar: Firm[] = (firmalar || []).map((f) => {
      const raw = f as unknown as {
        vergi_no?: string;
        teklif_toplami?: number;
        toplam_teklif_tutari?: number;
        calculated_teklif?: number;
        teklif_tutari?: number;
      };
      const teklif = Number(
        raw.teklif_toplami ||
          raw.toplam_teklif_tutari ||
          raw.calculated_teklif ||
          raw.teklif_tutari ||
          0,
      );
      return {
        n: f.unvan || "Firma",
        v: raw.vergi_no || "—",
        t: teklif,
      };
    });

    // Kazanan firma indeksi: kazandi_mi=1, aktif dosya firma_id eşleşmesi veya en düşük pozitif teklif
    let kazananIndex = 0;
    if (mappedFirmalar.length > 0) {
      const winnerByFlag = (firmalar || []).findIndex(
        (f) =>
          Number((f as unknown as { kazandi_mi?: number }).kazandi_mi) === 1,
      );
      const winnerById = (firmalar || []).findIndex(
        (f) =>
          activeDosya.firma_id &&
          (Number(f.firma_id) === Number(activeDosya.firma_id) ||
            Number(f.id) === Number(activeDosya.firma_id)),
      );
      if (winnerByFlag >= 0) {
        kazananIndex = winnerByFlag;
      } else if (winnerById >= 0) {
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
      aksiyonlar:
        Number(activeDosya.durum_asama_id || 1) >= 4 || status === "tamamlandi"
          ? [
            {
              id: "mali",
              label: "Mali İşlemler & Ödeme",
              icon: "wallet",
              v: "success",
            },
            ...UNIFIED_AKSIYONLAR,
          ]
          : UNIFIED_AKSIYONLAR,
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

  // Optimistik yerel düzenlemeleri yalnızca aynı derivedVm referansı için tut;
  // aktif dosya veya DB verisi değiştiğinde effect'e gerek kalmadan anında derivedVm'e dön.
  const [vmOverride, setVmOverride] = useState<
    {
      base: DosyaViewModel | null;
      value: DosyaViewModel;
    } | null
  >(null);

  const vm = vmOverride && vmOverride.base === derivedVm
    ? vmOverride.value
    : derivedVm;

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
    setVmOverride({ base: derivedVm, value: next });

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

    // Belge durumu değişikliklerini DATA_TeminBelge tablosuna yansıt (ekle / güncelle / sil)
    next.belgeler.forEach((nextDoc, idx) => {
      const prevDoc = prev.belgeler[idx];
      if (!prevDoc || prevDoc.st === nextDoc.st) return;

      const targetNorm = normalizeText(nextDoc.n);
      const matched = (dbBelgeler || []).find((db) => {
        const dbNorm = normalizeText(db.belge_adi);
        return dbNorm === targetNorm || dbNorm.includes(targetNorm) ||
          targetNorm.includes(dbNorm);
      });

      if (nextDoc.st === 0) {
        if (matched) {
          void handleDeleteBelge(matched.id);
        }
        return;
      }

      const nextSigned = nextDoc.st === 3;
      if (matched) {
        const prevSigned = Boolean(matched.is_signed);
        if (prevSigned !== nextSigned) {
          void handleUpsertBelge(nextDoc.n, nextSigned, matched.id);
        }
      } else {
        void handleUpsertBelge(nextDoc.n, nextSigned);
      }
    });
  };

  const navigateToRoute = (route: string): void => {
    addTab(route);
    navigate({ to: route as never });
  };

  const handleOpenStage = (stageNo: number): void => {
    if (stageNo === 5) {
      navigateToRoute("/dosya/klasor-ve-kapaklar");
      return;
    }
    const route = STAGE_ROUTES[stageNo] || STAGE_ROUTES[1];
    navigateToRoute(route);
  };

  const handleAksiyon = (id: string): void => {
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
  };

  const handleKaydet = (): void => {
    void handleUpdateDosya({ preventDefault: () => {} } as React.FormEvent);
  };

  const viewSwitcher = (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => handleChangeViewVersion("v1")}
        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
          viewVersion === "v1"
            ? "border border-slate-200 bg-white text-slate-900 shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        }`}
      >
        V1 Klasik
      </button>
      <button
        type="button"
        onClick={() => handleChangeViewVersion("v2")}
        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
          viewVersion === "v2"
            ? "bg-blue-600 text-white shadow-xs"
            : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        }`}
      >
        V2 Yeni
      </button>
    </div>
  );

  if (viewVersion === "v2") {
    const rawWinner = firmalar?.[vm.kazananIndex] as
      | {
        id?: number;
        firma_id?: number;
        master_firma_id?: number;
        unvan?: string;
        resolved_unvan?: string;
        vergi_no?: string;
        resolved_vergi_no?: string;
        yetkili_ad_soyad?: string;
        yetkili_kisi?: string;
        resolved_yetkili?: string;
        eposta?: string;
        email?: string;
        resolved_email?: string;
        telefon?: string;
        resolved_telefon?: string;
        faks?: string;
        fax?: string;
        adres?: string;
        teklif_toplami?: number;
        toplam_teklif_tutari?: number;
        calculated_teklif?: number;
        teklif_tutari?: number;
      }
      | undefined;

    const parsedContact = rawWinner
      ? parseCombinedContact(
        rawWinner.resolved_telefon || rawWinner.telefon,
        rawWinner.faks || rawWinner.fax,
        rawWinner.resolved_email || rawWinner.eposta || rawWinner.email,
      )
      : null;

    const winnerFirma: DosyaDetayV2Firma | null = rawWinner
      ? {
        id: rawWinner.master_firma_id || rawWinner.firma_id || rawWinner.id ||
          activeDosya.firma_id || null,
        unvan: rawWinner.resolved_unvan || rawWinner.unvan ||
          vm.firmalar[vm.kazananIndex]?.n || "Firma",
        vergiNo: rawWinner.resolved_vergi_no || rawWinner.vergi_no ||
          vm.firmalar[vm.kazananIndex]?.v || null,
        yetkiliKisi: rawWinner.resolved_yetkili || rawWinner.yetkili_ad_soyad ||
          rawWinner.yetkili_kisi || null,
        eposta: parsedContact?.eposta || null,
        telefon: parsedContact?.telefon || null,
        faks: parsedContact?.faks || null,
        adres: rawWinner.adres || null,
        teklifToplami: Number(
          rawWinner.teklif_toplami ||
            rawWinner.toplam_teklif_tutari ||
            rawWinner.calculated_teklif ||
            rawWinner.teklif_tutari ||
            vm.firmalar[vm.kazananIndex]?.t ||
            0,
        ),
        isWinner: true,
      }
      : null;

    const mappedFirmalarV2: DosyaDetayV2Firma[] = (firmalar || []).map(
      (f, idx) => {
        const raw = f as unknown as {
          id?: number;
          firma_id?: number;
          master_firma_id?: number;
          unvan?: string;
          resolved_unvan?: string;
          vergi_no?: string;
          resolved_vergi_no?: string;
          yetkili_ad_soyad?: string;
          yetkili_kisi?: string;
          resolved_yetkili?: string;
          eposta?: string;
          email?: string;
          resolved_email?: string;
          telefon?: string;
          resolved_telefon?: string;
          faks?: string;
          fax?: string;
          adres?: string;
          teklif_toplami?: number;
          toplam_teklif_tutari?: number;
          calculated_teklif?: number;
          teklif_tutari?: number;
        };
        const contact = parseCombinedContact(
          raw.resolved_telefon || raw.telefon,
          raw.faks || raw.fax,
          raw.resolved_email || raw.eposta || raw.email,
        );
        return {
          id: raw.master_firma_id || raw.firma_id || raw.id || null,
          unvan: raw.resolved_unvan || raw.unvan || vm.firmalar[idx]?.n ||
            "Firma",
          vergiNo: raw.resolved_vergi_no || raw.vergi_no ||
            vm.firmalar[idx]?.v || null,
          yetkiliKisi: raw.resolved_yetkili || raw.yetkili_ad_soyad ||
            raw.yetkili_kisi || null,
          eposta: contact?.eposta || null,
          telefon: contact?.telefon || null,
          faks: contact?.faks || null,
          adres: raw.adres || null,
          teklifToplami: Number(
            raw.teklif_toplami ||
              raw.toplam_teklif_tutari ||
              raw.calculated_teklif ||
              raw.teklif_tutari ||
              vm.firmalar[idx]?.t ||
              0,
          ),
          isWinner: idx === vm.kazananIndex,
        };
      },
    );

    const mappedKalemlerV2: DosyaDetayV2Kalem[] = (kalemler || []).map((k) => {
      const raw = k as unknown as {
        id?: number;
        kalem_adi?: string;
        miktar?: number;
        olcu_birimi?: string;
        birim?: string;
        birim_fiyat?: number;
        tahmini_birim_fiyat?: number;
        yaklasik_birim_fiyat?: number;
        toplam_tutar?: number;
      };
      const miktar = Number(raw.miktar || 0);
      const birimFiyat = Number(
        raw.birim_fiyat || raw.yaklasik_birim_fiyat ||
          raw.tahmini_birim_fiyat || 0,
      );
      const toplamTutar = Number(raw.toplam_tutar || miktar * birimFiyat || 0);
      return {
        id: raw.id,
        ad: raw.kalem_adi || "Kalem",
        miktar,
        birim: raw.olcu_birimi || raw.birim || "Adet",
        birimFiyat,
        toplamTutar,
      };
    });

    return (
      <div className="w-full">
        <DosyaDetayV2
          dosyaId={activeDosya.id}
          baslik={vm.baslik}
          dosyaNo={vm.dosyaNo}
          ihaleUsulu={(activeDosya as {
            alim_usulu?: string;
            ihale_usulu?: string;
          }).alim_usulu ||
            (activeDosya as { alim_usulu?: string; ihale_usulu?: string })
              .ihale_usulu ||
            "Doğrudan Temin (4734 Md. 22)"}
          idareAdi={(activeDosya as { kurum_adi?: string; idare_adi?: string })
            .kurum_adi ||
            (activeDosya as { kurum_adi?: string; idare_adi?: string })
              .idare_adi ||
            ""}
          birimAdi={vm.birim}
          tur={vm.tur}
          durum={vm.durum}
          yaklasikMaliyet={vm.yaklasikMaliyet}
          kararTarihi={(activeDosya as {
            karar_tarihi?: string;
            onay_tarihi?: string;
          }).karar_tarihi ||
            (activeDosya as { karar_tarihi?: string; onay_tarihi?: string })
              .onay_tarihi ||
            vm.tarihler.sonTeklif}
          acilisTarihi={vm.tarihler.acilis}
          sonTeklifTarihi={vm.tarihler.sonTeklif}
          teslimTarihi={vm.tarihler.teslim}
          currentStageNo={Math.min(
            4,
            Math.max(1, Number(activeDosya.durum_asama_id || 1)),
          )}
          winnerFirma={winnerFirma}
          firmalar={mappedFirmalarV2}
          docs={vm.belgeler}
          kalemler={mappedKalemlerV2}
          onOpenDoc={openBelge}
          onOpenStage={handleOpenStage}
          onAddKalem={() =>
            openGlobalModal("malzeme-ekle", {
              dosyaId: activeDosyaId,
              activeDosya,
            })}
          onEditDosya={handleEditDosya}
          onOpenCiktiMerkezi={() => handleAksiyon("yazdir")}
          onOpenEvrakAkisi={() => handleAksiyon("evrak-akisi")}
          onOpenMaliIslemler={() => handleAksiyon("mali")}
          onOpenFatura={() => navigateToRoute("/dosya/fatura-ve-irsaliye")}
          onOpenDenetim={() => handleAksiyon("denetim")}
          belgelerSlot={
            <DosyaEvrakAkisiScreen
              embedded
              initialDosyaId={activeDosya.id}
            />
          }
          notlarSlot={activeDosyaId
            ? (
              <DosyaNotlariWidget
                dosyaId={activeDosyaId}
                dosyaNo={activeDosya?.temin_no}
              />
            )
            : null}
          viewSwitcher={viewSwitcher}
        />
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex justify-end px-3 pt-2 md:px-5">
        {viewSwitcher}
      </div>
      <DosyaMerkeziView
        vm={vm}
        onChange={handleVmChange}
        onBelgeAc={openBelge}
        onBelgeYazdir={openBelge}
        onAksiyon={handleAksiyon}
        onKaydet={handleKaydet}
        onOpenStage={handleOpenStage}
        onManageBelgeler={() => setManageBelgelerOpen((v) => !v)}
        belgeYonetimSlot={manageBelgelerOpen
          ? (
            <BelgeYonetimPanel
              onClose={() => setManageBelgelerOpen(false)}
              dbBelgeler={dbBelgeler || []}
              standardDocs={INITIAL_DOCS}
              onCreate={(name, signed) => handleUpsertBelge(name, signed)}
              onUpdate={handleUpdateBelge}
              onDelete={handleDeleteBelge}
            />
          )
          : null}
        quickTools={QUICK_TOOLS}
        onQuickTool={(tool) => {
          if (tool.id === "surec-yonetimi") {
            handleAksiyon("surec-yonetimi");
            return;
          }
          navigateToRoute(tool.to);
        }}
        notlarSlot={activeDosyaId
          ? (
            <DosyaNotlariWidget
              dosyaId={activeDosyaId}
              dosyaNo={activeDosya?.temin_no}
            />
          )
          : null}
        belgelerSlot={
          <DosyaEvrakAkisiScreen
            embedded
            initialDosyaId={activeDosya.id}
          />
        }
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
    </div>
  );
}
