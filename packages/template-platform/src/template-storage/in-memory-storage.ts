import type { TemplateStorage, TemplateVersion } from "./contracts.js";
import type { TemplateMetadata } from "../shared/types.js";

export class InMemoryTemplateStorage<TDefinition> implements TemplateStorage<TDefinition> {
  private readonly versions = new Map<string, TemplateVersion<TDefinition>>();

  private makeKey(id: string, version: number): string {
    return `${id}:${version}`;
  }

  async saveDraft(metadata: TemplateMetadata, definition: TDefinition) {
    const key = this.makeKey(metadata.id, metadata.version);
    const existing = this.versions.get(key);
    if (existing?.metadata.status === "published") {
      throw new Error(
        `Yayınlanmış şablon sürümü (${key}) değiştirilemez; yeni bir taslak sürüm oluşturun.`,
      );
    }

    this.versions.set(key, {
      metadata: { ...metadata },
      definition,
      changeNote: metadata.changeNote,
      isActive: existing?.isActive ?? false,
    });
  }

  async createDraftFromVersion(
    id: string,
    fromVersion: number,
    newVersion: number,
    changeNote?: string,
  ): Promise<TemplateVersion<TDefinition>> {
    const source = await this.getVersion(id, fromVersion);
    if (!source) {
      throw new Error(`Kaynak şablon sürümü bulunamadı: ${id}:${fromVersion}`);
    }
    const now = new Date().toISOString();
    const clonedMeta: TemplateMetadata = {
      ...source.metadata,
      version: newVersion,
      status: "draft",
      changeNote: changeNote ?? source.metadata.changeNote,
      createdAt: now,
      updatedAt: now,
    };
    const clonedDef =
      typeof structuredClone === "function"
        ? structuredClone(source.definition)
        : (JSON.parse(JSON.stringify(source.definition)) as TDefinition);

    await this.saveDraft(clonedMeta, clonedDef);
    const created = await this.getVersion(id, newVersion);
    if (!created) {
      throw new Error(`Taslak oluşturulamadı: ${id}:${newVersion}`);
    }
    return created;
  }

  async getVersion(id: string, version: number) {
    return this.versions.get(this.makeKey(id, version)) ?? null;
  }

  async publish(id: string, version: number, changeNote?: string) {
    const key = this.makeKey(id, version);
    const current = this.versions.get(key);
    if (!current) throw new Error(`Template version not found: ${key}`);

    const now = new Date().toISOString();
    current.metadata.status = "published";
    current.metadata.updatedAt = now;
    if (changeNote) {
      current.metadata.changeNote = changeNote;
      current.changeNote = changeNote;
    }
    current.publishedAt = now;

    // İlk yayınlanan veya yeni yayınlanan sürümü aktif yap
    for (const item of this.versions.values()) {
      if (item.metadata.id === id) {
        item.isActive = item.metadata.version === version;
      }
    }
  }

  async activateVersion(id: string, version: number) {
    const key = this.makeKey(id, version);
    const target = this.versions.get(key);
    if (!target) throw new Error(`Template version not found: ${key}`);

    for (const item of this.versions.values()) {
      if (item.metadata.id === id) {
        item.isActive = item.metadata.version === version;
      }
    }
  }

  async getActiveVersion(id: string): Promise<TemplateVersion<TDefinition> | null> {
    const list = await this.listVersions(id);
    if (list.length === 0) return null;
    const active = list.find((item) => item.isActive);
    if (active) return active;
    const published = [...list].reverse().find((item) => item.metadata.status === "published");
    return published ?? list[list.length - 1] ?? null;
  }

  async removeVersion(id: string, version: number): Promise<boolean> {
    return this.versions.delete(this.makeKey(id, version));
  }

  async listVersions(id: string) {
    return [...this.versions.values()]
      .filter((item) => item.metadata.id === id)
      .sort((a, b) => a.metadata.version - b.metadata.version);
  }
}
