import type { TemplateMetadata } from "../shared/types.js";

export interface TemplateVersion<TDefinition> {
  metadata: TemplateMetadata;
  definition: TDefinition;
  publishedAt?: string;
  archivedAt?: string;
  changeNote?: string;
  isActive?: boolean;
}

export interface TemplateStorage<TDefinition> {
  saveDraft(metadata: TemplateMetadata, definition: TDefinition): Promise<void>;
  getVersion(id: string, version: number): Promise<TemplateVersion<TDefinition> | null>;
  publish(id: string, version: number, changeNote?: string): Promise<void>;
  listVersions(id: string): Promise<TemplateVersion<TDefinition>[]>;
  getActiveVersion?(id: string): Promise<TemplateVersion<TDefinition> | null>;
  activateVersion?(id: string, version: number): Promise<void>;
  createDraftFromVersion?(
    id: string,
    fromVersion: number,
    newVersion: number,
    changeNote?: string,
  ): Promise<TemplateVersion<TDefinition>>;
  removeVersion?(id: string, version: number): Promise<boolean>;
}
