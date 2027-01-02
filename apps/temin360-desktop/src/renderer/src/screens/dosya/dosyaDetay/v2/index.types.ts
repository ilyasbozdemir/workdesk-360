import type React from "react";
import type { Doc } from "../merkez/types";

export interface DosyaDetayV2Firma {
  id?: number | null;
  unvan: string;
  vergiNo?: string | null;
  yetkiliKisi?: string | null;
  eposta?: string | null;
  telefon?: string | null;
  faks?: string | null;
  adres?: string | null;
  teklifToplami: number;
  isWinner: boolean;
}

export interface DosyaDetayV2Kalem {
  id?: number;
  ad: string;
  miktar: number;
  birim: string;
  birimFiyat: number;
  toplamTutar: number;
}

export interface DosyaDetayV2Props {
  dosyaId?: number | null;
  activeDosya?: any;
  baslik: string;
  dosyaNo: string;
  ihaleUsulu: string;
  idareAdi: string;
  birimAdi: string;
  tur: "Mal" | "Hizmet" | "Yapım";
  durum: "devam" | "tamamlandi";
  yaklasikMaliyet: number;
  kararTarihi?: string | null;
  acilisTarihi?: string | null;
  sonTeklifTarihi?: string | null;
  teslimTarihi?: string | null;
  currentStageNo: number;
  winnerFirma: DosyaDetayV2Firma | null;
  firmalar?: DosyaDetayV2Firma[];
  docs: Doc[];
  kalemler: DosyaDetayV2Kalem[];
  onOpenDoc: (doc: Doc) => void;
  onOpenStage: (stageNo: number) => void;
  onAddKalem?: () => void;
  onEditDosya: () => void;
  onOpenCiktiMerkezi: () => void;
  onOpenEvrakAkisi: () => void;
  onOpenMaliIslemler: () => void;
  onOpenFatura: () => void;
  onOpenDenetim: () => void;
  belgelerSlot?: React.ReactNode;
  notlarSlot?: React.ReactNode;
  viewSwitcher?: React.ReactNode;
}

export type V2Tab =
  | "ozet"
  | "malzeme"
  | "piyasa"
  | "komisyon"
  | "tasinir"
  | "notlar"
  | "belgeler"
  | "eksikler"
  | "detay";

export type PiyasaSubTab =
  | "firms"
  | "matrix"
  | "sozlesme"
  | "kabul"
  | "odeme";

export interface DocPieDatum {
  name: string;
  value: number;
  color: string;
}

export interface DocStageBarDatum {
  s: number;
  name: string;
  fullLabel: string;
  imzali: number;
  taslak: number;
  eksik: number;
  total: number;
  pct: number;
}

export interface DocStats {
  totalCount: number;
  signed: number;
  inProgress: number;
  missing: number;
  signedPct: number;
  pieData: DocPieDatum[];
  barData: DocStageBarDatum[];
}

export interface TimelineItem {
  id: string;
  title: string;
  desc: string;
  date: string;
  status: "done" | "active" | "pending" | "idle";
  badge: string;
  stage: number;
}

export interface HistoryItem {
  id: string;
  date: string;
  text: string;
  tone: "blue" | "emerald" | "slate";
}
