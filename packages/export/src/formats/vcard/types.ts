import type { ExportOptionsBase } from "../../contracts";

export type VCardVersion = "3.0" | "4.0";
export type VCardContactKind = "person" | "company" | "institution";
export type VCardFieldScope = "WORK" | "HOME" | "CELL" | "FAX" | "OTHER";

export interface VCardPhone {
  number: string;
  types?: VCardFieldScope[];
  preferred?: boolean;
}

export interface VCardEmail {
  address: string;
  types?: Array<"WORK" | "HOME" | "OTHER">;
  preferred?: boolean;
}

export interface VCardAddress {
  street?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  types?: Array<"WORK" | "HOME" | "OTHER">;
  preferred?: boolean;
}

export interface VCardNameParts {
  familyName?: string;
  givenName?: string;
  additionalNames?: string;
  honorificPrefixes?: string;
  honorificSuffixes?: string;
}

export interface VCardContact {
  uid?: string;
  kind?: VCardContactKind;
  formattedName: string;
  nameParts?: VCardNameParts;
  organization?: string;
  department?: string;
  title?: string;
  role?: string;
  phones?: VCardPhone[];
  emails?: VCardEmail[];
  addresses?: VCardAddress[];
  urls?: string[];
  note?: string;
  categories?: string[];
  rev?: Date | string;
}

export interface VCardExportOptions extends ExportOptionsBase {
  version?: VCardVersion;
  strictValidation?: boolean;
}
