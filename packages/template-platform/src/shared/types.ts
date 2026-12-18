export type TemplateStatus = "draft" | "published" | "archived";

export type TemplateFieldType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "array"
  | "object";

export interface TemplateFieldDescription {
  key: string;
  label: string;
  type: TemplateFieldType;
  required?: boolean;
  description: string;
  sourceHint?: string;
  defaultValue?: unknown;
  example?: unknown;
}

export interface TemplateColumnDescriptor {
  key: string;
  label: string;
  width?: string;
  align?: "left" | "center" | "right";
}

export interface TemplateVariantDescription {
  key: string;
  label: string;
  description: string;
  itemDescriptionText?: string;
  columns?: TemplateColumnDescriptor[];
}

export interface TemplateMetadata {
  id: string;
  moduleId: string;
  name: string;
  version: number;
  status: TemplateStatus;
  createdAt: string;
  updatedAt: string;
  title?: string;
  description?: string;
  category?: string;
  semver?: string;
  changeNote?: string;
  author?: string;
  orientation?: "portrait" | "landscape";
  layout?: string;
  fields?: TemplateFieldDescription[];
  variants?: Record<string, TemplateVariantDescription>;
}

export interface TemplatePackageDefinition {
  manifest: TemplateMetadata;
  source: string;
  stylesCss?: string;
}
