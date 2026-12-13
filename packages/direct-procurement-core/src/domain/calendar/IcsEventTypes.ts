export type CalendarEventKind = "realized" | "planned";
export type CalendarImportance = "milestone" | "document";
export type IcsEventStatus = "CONFIRMED" | "TENTATIVE" | "CANCELLED";

export interface DossierCalendarSnapshotInput {
  id?: number;
  sablonKodu: string;
  title?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DossierCalendarSource {
  id: number;
  teminNo?: string | null;
  konu: string;
  tur?: string | null;
  status?: string | null;
  durumAsamaId?: number | null;
  birimAdi?: string | null;
  dosyaAcilisTarihi?: string | null;
  sonTeklifVermeTarihi?: string | null;
  onayTarihi?: string | null;
  piyasaFiyatOnayTarihi?: string | null;
  teminTarihi?: string | null;
  teslimTarihi?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  isDeleted?: boolean | number | null;
  kalemCount?: number;
  firstKalemAt?: string | null;
  firmaCount?: number;
  bidCount?: number;
  lastBidAt?: string | null;
  kazananSelected?: boolean;
  snapshots?: DossierCalendarSnapshotInput[];
}

export interface DossierCalendarEvent {
  uid: string;
  dosyaId: number;
  dosyaNo: string;
  dosyaKonu: string;
  eventType: string;
  kind: CalendarEventKind;
  importance: CalendarImportance;
  summary: string;
  description: string;
  location: string;
  categories: string[];
  dtStart: string;
  dtEnd: string;
  allDay: boolean;
  status: IcsEventStatus;
  lastModified: string;
  url: string;
}

export interface CalendarFilterOptions {
  dateFrom?: string | null;
  dateTo?: string | null;
  importantOnly?: boolean;
  includeRealized?: boolean;
  includePlanned?: boolean;
}

export interface IcsGenerateOptions {
  prodId?: string;
  calName?: string;
  dtStamp?: Date;
}
