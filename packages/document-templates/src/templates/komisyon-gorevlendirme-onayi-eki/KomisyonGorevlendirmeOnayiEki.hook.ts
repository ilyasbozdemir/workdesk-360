import { useMemo } from "react";
import { KomisyonGorevlendirmeOnayiEkiType } from "./KomisyonGorevlendirmeOnayiEki.schema";
import {
  isExcludedFromCommissionTable,
  KomisyonGorevlendirmeUye,
} from "../komisyon-gorevlendirme-onayi/KomisyonGorevlendirmeOnayi.hook";
import { normalizeCommissionMemberList } from "../../services/commissionResolver";

export function formatAlimTuru(alimTuru?: string, tur?: string): string {
  const raw = (alimTuru || tur || "").trim();
  const lower = raw.toLowerCase();

  if (!raw) return "mal alımı";
  if (lower === "mal" || lower === "malzeme") return "mal alımı";
  if (lower === "hizmet") return "hizmet alımı";
  if (lower === "yapim" || lower === "yapım" || lower === "yapim_isi") {
    return "yapım işi";
  }
  if (lower === "danismanlik" || lower === "danışmanlık") {
    return "danışmanlık hizmet alımı";
  }

  if (
    lower.includes("alım") ||
    lower.includes("alim") ||
    lower.includes("işi") ||
    lower.includes("isi")
  ) {
    return raw;
  }

  return `${raw} alımı`;
}

export interface UseKomisyonGorevlendirmeOnayiEkiParams {
  data?: Partial<KomisyonGorevlendirmeOnayiEkiType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

export interface UseKomisyonGorevlendirmeOnayiEkiResult {
  ekNo: string;
  kurumumuzMetni: string;
  alimTuruMetni: string;
  fiyatUyeleri: KomisyonGorevlendirmeUye[];
  muayeneUyeleri: KomisyonGorevlendirmeUye[];
}

export function useKomisyonGorevlendirmeOnayiEki(
  params: UseKomisyonGorevlendirmeOnayiEkiParams = {},
): UseKomisyonGorevlendirmeOnayiEkiResult {
  const { data = {} } = params;

  return useMemo(() => {
    const onaylayanAdi = String(
      (data as any)?.baskanAdi ||
        (data as any)?.onaylayanPersonelAdi ||
        (data as any)?.harcamaYetkilisiAdi ||
        "",
    ).trim();

    const rawFiyat = data.fiyatKomisyonu && data.fiyatKomisyonu.length > 0
      ? data.fiyatKomisyonu
      : (data as any)?.gorevliler || [];
    const rawMuayene = data.muayeneKomisyonu || [];

    const fiyatUyeleri: KomisyonGorevlendirmeUye[] = normalizeCommissionMemberList(
      rawFiyat,
      { isExcluded: (m) => isExcludedFromCommissionTable(m, onaylayanAdi) },
    );

    const muayeneUyeleri: KomisyonGorevlendirmeUye[] = normalizeCommissionMemberList(
      rawMuayene,
      { isExcluded: (m) => isExcludedFromCommissionTable(m, onaylayanAdi) },
    );

    const ekNo = data.ekNo || "2";
    const kurumumuzMetni = data.kurumumuz ?? (data.kurumAdi || "Kurumumuz");
    const alimTuruMetni = formatAlimTuru(data.alimTuru, (data as any)?.tur);

    return {
      ekNo,
      kurumumuzMetni,
      alimTuruMetni,
      fiyatUyeleri,
      muayeneUyeleri,
    };
  }, [data]);
}
