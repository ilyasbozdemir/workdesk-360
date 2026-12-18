import type { ExportOptionsBase } from "../../contracts";

export type ICalendarEventStatus = "CONFIRMED" | "TENTATIVE" | "CANCELLED";

export interface ICalendarEventInput {
  uid: string;
  summary: string;
  dtStart: string | Date;
  dtEnd?: string | Date;
  allDay?: boolean;
  description?: string;
  location?: string;
  status?: ICalendarEventStatus;
  lastModified?: string | Date;
  categories?: string[];
  url?: string;
  sequence?: number;
  rrule?: string;
  exdates?: Array<string | Date>;
  recurrenceId?: string | Date;
}

export interface ICalendarExportOptions extends ExportOptionsBase {
  prodId?: string;
  calName?: string;
  timezone?: string;
  method?: "PUBLISH" | "CANCEL";
  dtStamp?: Date;
}
