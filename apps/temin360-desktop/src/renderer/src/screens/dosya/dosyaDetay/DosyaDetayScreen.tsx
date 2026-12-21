import React, { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { STAGE_ROUTES, useTakip } from "../../system/takip/components/useTakip";
import { useTabStore } from "../../../store/tabStore";
import { useWorkspaceStore } from "../../../store/workspaceStore";
import { useGlobalDocumentPreviewStore } from "../../../store/globalDocumentPreviewStore";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { DosyaMerkeziView } from "./DosyaMerkeziView";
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

const UNIFIED_AKSIYONLAR: Aksiyon[] = [
  { id: "surec-yonetimi", label: "Süreç Yönetimi", icon: "external", v: "primary" },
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

  return (
    <div className="w-full">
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
