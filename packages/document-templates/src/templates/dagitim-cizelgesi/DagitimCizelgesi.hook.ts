import { useMemo } from "react";
import { detectAlimTuru } from "../ihtiyac-listesi/IhtiyacListesi.template";
import type {
  DagitimCizelgesiSatirType,
  DagitimCizelgesiType,
} from "./DagitimCizelgesi.schema";

const DEFAULT_MIN_ROWS = 6;

const ALIM_TURU_LABELS: Record<string, string> = {
  mal: "Malzeme",
  hizmet: "Hizmet",
  yapim: "Yapım İşi",
  danismanlik: "Danışmanlık Hizmeti",
};

function resolveAlimTuruLabel(
  data: Partial<DagitimCizelgesiType> & Record<string, any>,
): string {
  const explicit = String(data.alimTuruEtiketi || "").trim();
  if (explicit) return explicit;

  const detected = detectAlimTuru(data);
  if (detected && ALIM_TURU_LABELS[detected]) {
    return ALIM_TURU_LABELS[detected];
  }

  return "Malzeme / Hizmet";
}

function getItemsArray(
  data: Partial<DagitimCizelgesiType> & Record<string, any>,
): any[] {
  if (Array.isArray(data.ihtiyacKalemleri)) return data.ihtiyacKalemleri;
  if (Array.isArray(data.kalemler)) return data.kalemler;
  if (Array.isArray(data.items)) return data.items;
  return [];
}

function getFirmalarArray(
  data: Partial<DagitimCizelgesiType> & Record<string, any>,
): any[] {
  if (Array.isArray(data.firmalar)) return data.firmalar;
  if (Array.isArray(data.teklifVerenler)) return data.teklifVerenler;
  if (Array.isArray(data.firmList)) return data.firmList;
  return [];
}

export function useDagitimCizelgesi(
  data: Partial<DagitimCizelgesiType> & Record<string, any>,
) {
  const resolvedIsinAdi = useMemo(() => {
    return String(
      data.isinAdi || data.isAdi || data.dosyaKonusu || data.konu || "",
    ).trim();
  }, [data.isinAdi, data.isAdi, data.dosyaKonusu, data.konu]);

  const items = useMemo(() => getItemsArray(data), [data]);

  const resolvedKalemSayisi = useMemo(() => {
    if (data.kalemSayisi !== undefined && data.kalemSayisi !== null && String(data.kalemSayisi).trim() !== "") {
      return String(data.kalemSayisi).trim();
    }
    return items.length > 0 ? String(items.length) : "....";
  }, [data.kalemSayisi, items]);

  const resolvedAlimTuruEtiketi = useMemo(
    () => resolveAlimTuruLabel(data),
    [data],
  );

  const defaultTeslimBeyanMetni = useMemo(() => {
    return `Kurumumuzun ihtiyacı olan ${resolvedKalemSayisi} kalem ${resolvedAlimTuruEtiketi} için piyasa araştırma ve/veya Teklif Mektubunu teslim aldım.`;
  }, [resolvedKalemSayisi, resolvedAlimTuruEtiketi]);

  const rows = useMemo<DagitimCizelgesiSatirType[]>(() => {
    const minRows =
      typeof data.satirSayisi === "number" && data.satirSayisi > 0
        ? data.satirSayisi
        : DEFAULT_MIN_ROWS;

    let baseRows: DagitimCizelgesiSatirType[] = [];

    if (Array.isArray(data.satirlar) && data.satirlar.length > 0) {
      baseRows = data.satirlar.map((row, idx) => ({
        siraNo: typeof row.siraNo === "number" ? row.siraNo : idx + 1,
        firmaAdi: row.firmaAdi || "",
        piyasaArastirmaImzaKase: row.piyasaArastirmaImzaKase || "",
        evrakVerilisTarihi: row.evrakVerilisTarihi || "",
        evrakAlinisTarihi: row.evrakAlinisTarihi || "",
        teklifMektubuImzaKase: row.teklifMektubuImzaKase || "",
      }));
    } else {
      const firmalar = getFirmalarArray(data);
      baseRows = firmalar.map((firma, idx) => ({
        siraNo: idx + 1,
        firmaAdi: String(firma?.unvan || firma?.firmaAdi || firma?.ad || "").trim(),
        piyasaArastirmaImzaKase: "",
        evrakVerilisTarihi: "",
        evrakAlinisTarihi: "",
        teklifMektubuImzaKase: "",
      }));
    }

    const totalRows = Math.max(minRows, baseRows.length);
    const paddedRows = [...baseRows];
    for (let i = paddedRows.length; i < totalRows; i++) {
      paddedRows.push({
        siraNo: i + 1,
        firmaAdi: "",
        piyasaArastirmaImzaKase: "",
        evrakVerilisTarihi: "",
        evrakAlinisTarihi: "",
        teklifMektubuImzaKase: "",
      });
    }

    return paddedRows;
  }, [data]);

  return {
    resolvedIsinAdi,
    resolvedKalemSayisi,
    resolvedAlimTuruEtiketi,
    defaultTeslimBeyanMetni,
    rows,
  };
}
