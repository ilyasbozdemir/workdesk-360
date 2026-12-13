import type { ExportOptionsBase } from "../../contracts";

export interface OdtTableBlock {
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
}

export interface OdtSection {
  heading?: string;
  paragraphs?: string[];
  table?: OdtTableBlock;
}

export interface OdtDocumentInput {
  title: string;
  subtitle?: string;
  author?: string;
  sections: OdtSection[];
}

export interface OdtExportOptions extends ExportOptionsBase {
  creator?: string;
}
