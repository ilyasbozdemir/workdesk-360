import { parseCombinedContact } from "../../firmalar/utils/parseCombinedContact";
import type { DosyaDetayV2Firma, DosyaDetayV2Kalem } from "./v2/index.types";
import {
  type Aksiyon,
  type Doc,
  type DocStatus,
  type DosyaViewModel,
  type Firm,
  INITIAL_DOCS,
  INITIAL_REQ,
  type Kalem,
  STAGES,
} from "./merkez/types";

export const UNIFIED_AKSIYONLAR: Aksiyon[] = [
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

export const DOC_NAME_TO_TEMPLATE: Record<string, string> = {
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
  "Piyasa Araştırma Görevlendirmesi": "piyasa-fiyat-arastirma-gorevlendirmesi",
  "Muayene Kabul Komisyonu Görevlendirmesi": "muayene-kabul-komisyonu",
  "Komisyon Görevlendirme Onayı": "komisyon-gorevlendirme-onayi",
  "Sonuç Onay Belgesi": "sonuc-onay-belgesi",
  "Kabul ve Sipariş Formu": "siparis-mektubu",
  "Muayene Kabul Tutanağı": "muayene-kabul-tutanagi",
  "TİF": "tasinir-islem-fisi",
  "Ödeme Emri": "odeme-emri-belgesi",
  "Klasör Kapağı": "arsiv-etiketi",
  "Dosya Kapağı": "dosya-kapagi",
};

export interface RawFirmaRecord {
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
  kazandi_mi?: number;
}

export interface RawKalemRecord {
  id?: number;
  kalem_adi?: string;
  miktar?: number;
  olcu_birimi?: string;
  birim?: string;
  birim_fiyat?: number;
  tahmini_birim_fiyat?: number;
  yaklasik_birim_fiyat?: number;
  toplam_tutar?: number;
  kdv_orani?: number;
}

export function normalizeTur(raw?: string | null): "Mal" | "Hizmet" | "Yapım" {
  const s = (raw || "").toLocaleLowerCase("tr-TR");
  if (
    s.includes("yapim") ||
    s.includes("yapım") ||
    s.includes("inşaat") ||
    s.includes("insaat")
  ) {
    return "Yapım";
  }
  if (
    s.includes("hizmet") ||
    s.includes("danisman") ||
    s.includes("danışman")
  ) {
    return "Hizmet";
  }
  return "Mal";
}

export function normalizeText(raw?: string | null): string {
  return (raw || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-zçğıöşü0-9]+/g, " ")
    .trim();
}

export function resolveDocTemplateCode(doc: Doc): string {
  return (
    DOC_NAME_TO_TEMPLATE[doc.n] || normalizeText(doc.n).replace(/\s+/g, "-")
  );
}

function getTeklifTutari(raw: RawFirmaRecord): number {
  return Number(
    raw.teklif_toplami ||
      raw.toplam_teklif_tutari ||
      raw.calculated_teklif ||
      raw.teklif_tutari ||
      0,
  );
}

export function buildDosyaViewModel(params: {
  activeDosya: Record<string, unknown> & {
    id: number;
    tur?: string;
    alim_turu?: string;
    temin_no?: string;
    butce_yili?: number;
    konu?: string;
    ad?: string;
    birim_adi?: string;
    harcama_birimi?: string;
    birim_id?: number | null;
    firma_id?: number | null;
    yaklasik_maliyet?: number;
    durum_asama_id?: number;
    onay_personel_id?: number | null;
    harcama_yetkilisi?: string | null;
    harcama_yetkilisi_ad?: string | null;
  };
  kalemler: unknown[];
  firmalar: unknown[];
  dbBelgeler: Array<{ belge_adi?: string; is_signed?: number | boolean }>;
  status: string;
  acilisTarihi: string;
  sonTeklifTarihi: string;
  teslimTarihi: string;
}): DosyaViewModel {
  const {
    activeDosya,
    kalemler,
    firmalar,
    dbBelgeler,
    status,
    acilisTarihi,
    sonTeklifTarihi,
    teslimTarihi,
  } = params;

  const tur = normalizeTur(activeDosya.tur || activeDosya.alim_turu);
  const dosyaNo =
    activeDosya.temin_no ||
    (activeDosya.butce_yili
      ? `${activeDosya.butce_yili}/${activeDosya.id}`
      : String(activeDosya.id));

  const mappedKalemler: Kalem[] = (kalemler || []).map((k) => {
    const raw = k as RawKalemRecord;
    return {
      ad: raw.kalem_adi || "Kalem",
      tur,
      miktar: `${Number(raw.miktar || 0)} ${raw.olcu_birimi || raw.birim || "Adet"}`,
      kdv: Number(raw.kdv_orani ?? 20),
    };
  });

  const mappedFirmalar: Firm[] = (firmalar || []).map((f) => {
    const raw = f as RawFirmaRecord;
    return {
      n: raw.unvan || "Firma",
      v: raw.vergi_no || "—",
      t: getTeklifTutari(raw),
    };
  });

  let kazananIndex = 0;
  if (mappedFirmalar.length > 0) {
    const winnerByFlag = (firmalar || []).findIndex(
      (f) => Number((f as RawFirmaRecord).kazandi_mi) === 1,
    );
    const winnerById = (firmalar || []).findIndex((f) => {
      const raw = f as RawFirmaRecord;
      return Boolean(
        activeDosya.firma_id &&
          (Number(raw.firma_id) === Number(activeDosya.firma_id) ||
            Number(raw.id) === Number(activeDosya.firma_id)),
      );
    });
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
      return (
        dbNorm === targetNorm ||
        dbNorm.includes(targetNorm) ||
        targetNorm.includes(dbNorm)
      );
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
    birim:
      activeDosya.birim_adi ||
      activeDosya.harcama_birimi ||
      (activeDosya.birim_id ? `Birim #${activeDosya.birim_id}` : "İlgili Birim"),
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
        done: mappedBelgeler.some((d) => d.n.includes("Muayene") && d.st === 3),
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
}

export function mapRawFirmaToV2(
  raw: RawFirmaRecord,
  fallback: Firm | undefined,
  options: { isWinner: boolean; fallbackFirmaId?: number | null },
): DosyaDetayV2Firma {
  const contact = parseCombinedContact(
    raw.resolved_telefon || raw.telefon,
    raw.faks || raw.fax,
    raw.resolved_email || raw.eposta || raw.email,
  );
  return {
    id:
      raw.master_firma_id ||
      raw.firma_id ||
      raw.id ||
      options.fallbackFirmaId ||
      null,
    unvan: raw.resolved_unvan || raw.unvan || fallback?.n || "Firma",
    vergiNo: raw.resolved_vergi_no || raw.vergi_no || fallback?.v || null,
    yetkiliKisi:
      raw.resolved_yetkili ||
      raw.yetkili_ad_soyad ||
      raw.yetkili_kisi ||
      null,
    eposta: contact?.eposta || null,
    telefon: contact?.telefon || null,
    faks: contact?.faks || null,
    adres: raw.adres || null,
    teklifToplami: getTeklifTutari(raw) || fallback?.t || 0,
    isWinner: options.isWinner,
  };
}

export function mapRawKalemlerToV2(kalemler: unknown[]): DosyaDetayV2Kalem[] {
  return (kalemler || []).map((k) => {
    const raw = k as RawKalemRecord;
    const miktar = Number(raw.miktar || 0);
    const birimFiyat = Number(
      raw.birim_fiyat ||
        raw.yaklasik_birim_fiyat ||
        raw.tahmini_birim_fiyat ||
        0,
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
}
