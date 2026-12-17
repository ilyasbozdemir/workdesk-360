/**
 * Şablon Paket Yönetimi, İndirme/Kurma ve Belge Açma Portları
 *
 * Bu arayüzler, React TSX şablonlarına dokunmadan harici/sürümlü şablonların
 * (ör. Handlebars .hbs paketleri) katalogdan indirilmesi, kurulması,
 * sürümlerinin yönetilmesi ve belge kimliğiyle açılmasını soyutlar.
 */

export type TemplatePackageStatus = "draft" | "published" | "archived";

export interface TemplateFieldDescriptor {
    key: string;
    label: string;
    type: string;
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

export interface TemplateVariantDescriptor {
    key: string;
    label: string;
    description: string;
    itemDescriptionText?: string;
    columns?: TemplateColumnDescriptor[];
}

export interface TemplatePackageManifest {
    id: string;
    moduleId: string;
    name: string;
    title?: string;
    description?: string;
    category?: string;
    version: number;
    semver?: string;
    status: TemplatePackageStatus;
    changeNote?: string;
    author?: string;
    orientation?: "portrait" | "landscape";
    layout?: string;
    fields?: TemplateFieldDescriptor[];
    variants?: Record<string, TemplateVariantDescriptor>;
    createdAt: string;
    updatedAt: string;
}

export interface TemplatePackagePayload {
    manifest: TemplatePackageManifest;
    source: string;
    stylesCss?: string;
    checksum?: string;
}

export interface InstalledTemplateVersion {
    manifest: TemplatePackageManifest;
    source: string;
    stylesCss?: string;
    installedAt: string;
    publishedAt?: string;
    isActive: boolean;
    changeNote?: string;
    sourceOrigin?: "local" | "catalog" | "custom";
}

export interface CatalogTemplateSummary {
    id: string;
    title: string;
    description?: string;
    category?: string;
    latestVersion: number;
    semver?: string;
    availableVersions: number[];
}

export interface OpenDocumentOptions {
    version?: number;
    data?: Record<string, unknown>;
    dossierId?: number;
    strict?: boolean;
    inlineStyles?: boolean;
}

export interface OpenedDocumentResult {
    belgeId: string;
    manifest: TemplatePackageManifest;
    activeVersion: number;
    isActiveVersion: boolean;
    availableVersions: number[];
    fieldDescriptions: TemplateFieldDescriptor[];
    variants: Record<string, TemplateVariantDescriptor>;
    html?: string;
    data?: Record<string, unknown>;
}

/**
 * Uzak veya yerel şablon kataloğundan paket listeleme ve indirme portu.
 */
export interface ITemplateCatalogPort {
    listAvailable(filter?: { query?: string; category?: string }): Promise<CatalogTemplateSummary[]>;
    download(templateId: string, version?: number): Promise<TemplatePackagePayload | null>;
}

/**
 * Kurulu şablon paketlerini ve sürüm geçmişini saklayan depo portu.
 */
export interface ITemplatePackageStorePort {
    save(pkg: InstalledTemplateVersion): Promise<void>;
    getVersion(templateId: string, version: number): Promise<InstalledTemplateVersion | null>;
    getActive(templateId: string): Promise<InstalledTemplateVersion | null>;
    listInstalled(): Promise<InstalledTemplateVersion[]>;
    listVersions(templateId: string): Promise<InstalledTemplateVersion[]>;
    setActiveVersion(templateId: string, version: number): Promise<void>;
    remove(templateId: string, version?: number): Promise<boolean>;
}

/**
 * Şablon kaynağını (ör. Handlebars) veri ile HTML çıktısına derleyen motor portu.
 */
export interface ITemplateRendererPort {
    render(
        source: string,
        data: Record<string, unknown>,
        options?: { templateId?: string; strict?: boolean; inlineStyles?: boolean },
    ): Promise<string> | string;
}
