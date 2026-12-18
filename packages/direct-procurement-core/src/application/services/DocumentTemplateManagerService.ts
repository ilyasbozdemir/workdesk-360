import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    success,
} from "@worksuite-360/core";
import type {
    CatalogTemplateSummary,
    InstalledTemplateVersion,
    ITemplateCatalogPort,
    ITemplatePackageStorePort,
    ITemplateRendererPort,
    OpenDocumentOptions,
    OpenedDocumentResult,
    TemplateFieldDescriptor,
    TemplatePackageManifest,
    TemplatePackagePayload,
    TemplateVariantDescriptor,
} from "../ports/ITemplatePackagePort";
import type { DocumentContextService } from "./DocumentContextService";

export interface IDocumentTemplateManagerService {
    open(
        belgeId: string | number,
        options?: OpenDocumentOptions,
    ): Promise<Result<OpenedDocumentResult, AppError>>;

    describe(
        belgeId: string | number,
        version?: number,
    ): Promise<
        Result<
            {
                manifest: TemplatePackageManifest;
                fields: TemplateFieldDescriptor[];
                variants: Record<string, TemplateVariantDescriptor>;
                versions: InstalledTemplateVersion[];
            },
            AppError
        >
    >;

    listAvailable(filter?: {
        query?: string;
        category?: string;
    }): Promise<Result<CatalogTemplateSummary[], AppError>>;

    download(
        templateId: string,
        version?: number,
    ): Promise<Result<TemplatePackagePayload, AppError>>;

    install(
        pkg: TemplatePackagePayload,
        options?: { activate?: boolean; sourceOrigin?: "local" | "catalog" | "custom" },
    ): Promise<Result<InstalledTemplateVersion, AppError>>;

    downloadAndInstall(
        templateId: string,
        version?: number,
        options?: { activate?: boolean },
    ): Promise<Result<InstalledTemplateVersion, AppError>>;

    uninstall(
        templateId: string,
        version?: number,
    ): Promise<Result<{ removed: boolean; templateId: string; version?: number }, AppError>>;

    listInstalled(): Promise<Result<InstalledTemplateVersion[], AppError>>;

    listVersions(templateId: string): Promise<Result<InstalledTemplateVersion[], AppError>>;

    createDraftVersion(
        templateId: string,
        options: {
            fromVersion?: number;
            newVersion: number;
            changeNote: string;
            source?: string;
            description?: string;
        },
    ): Promise<Result<InstalledTemplateVersion, AppError>>;

    publishVersion(
        templateId: string,
        version: number,
        changeNote?: string,
    ): Promise<Result<InstalledTemplateVersion, AppError>>;

    activateVersion(
        templateId: string,
        version: number,
    ): Promise<Result<InstalledTemplateVersion, AppError>>;
}

/**
 * Varsayılan bellek içi şablon paket deposu.
 * Gerçek uygulamada SQLite veya dosya sistemi adaptörü ile değiştirilebilir.
 */
export class InMemoryTemplatePackageStore implements ITemplatePackageStorePort {
    private readonly versions = new Map<string, InstalledTemplateVersion>();

    private key(templateId: string, version: number): string {
        return `${templateId}:${version}`;
    }

    async save(pkg: InstalledTemplateVersion): Promise<void> {
        const id = pkg.manifest.id;
        const version = pkg.manifest.version;
        if (pkg.isActive) {
            for (const item of this.versions.values()) {
                if (item.manifest.id === id) {
                    item.isActive = false;
                }
            }
        }
        this.versions.set(this.key(id, version), {
            ...pkg,
            manifest: { ...pkg.manifest },
        });
    }

    async getVersion(templateId: string, version: number): Promise<InstalledTemplateVersion | null> {
        return this.versions.get(this.key(templateId, version)) ?? null;
    }

    async getActive(templateId: string): Promise<InstalledTemplateVersion | null> {
        const list = await this.listVersions(templateId);
        if (list.length === 0) return null;
        return (
            list.find((v) => v.isActive) ??
            [...list].reverse().find((v) => v.manifest.status === "published") ??
            list[list.length - 1] ??
            null
        );
    }

    async listInstalled(): Promise<InstalledTemplateVersion[]> {
        const byId = new Map<string, InstalledTemplateVersion>();
        for (const item of this.versions.values()) {
            const existing = byId.get(item.manifest.id);
            if (!existing || item.isActive || item.manifest.version > existing.manifest.version) {
                byId.set(item.manifest.id, item);
            }
        }
        return [...byId.values()];
    }

    async listVersions(templateId: string): Promise<InstalledTemplateVersion[]> {
        return [...this.versions.values()]
            .filter((item) => item.manifest.id === templateId)
            .sort((a, b) => a.manifest.version - b.manifest.version);
    }

    async setActiveVersion(templateId: string, version: number): Promise<void> {
        const target = await this.getVersion(templateId, version);
        if (!target) {
            throw new Error(`Kurulu şablon sürümü bulunamadı: ${templateId}:${version}`);
        }
        for (const item of this.versions.values()) {
            if (item.manifest.id === templateId) {
                item.isActive = item.manifest.version === version;
            }
        }
    }

    async remove(templateId: string, version?: number): Promise<boolean> {
        if (version !== undefined) {
            return this.versions.delete(this.key(templateId, version));
        }
        let removedAny = false;
        for (const [k, item] of [...this.versions.entries()]) {
            if (item.manifest.id === templateId) {
                this.versions.delete(k);
                removedAny = true;
            }
        }
        return removedAny;
    }
}

export interface DocumentTemplateManagerDeps {
    store?: ITemplatePackageStorePort;
    catalog?: ITemplateCatalogPort;
    renderer?: ITemplateRendererPort;
    contextService?: DocumentContextService;
}

/**
 * Doğrudan Temin Belge Şablon Paket & Sürüm Yönetim Servisi.
 *
 * - `open(belgeId)` ile kurulu şablonu açar, açıklama verisini ve (veri/dosya verildiğinde) derlenmiş HTML'i döner.
 * - `download`, `install`, `downloadAndInstall`, `uninstall` ile şablon paketlerini yönetir.
 * - `createDraftVersion`, `publishVersion`, `activateVersion` ile güvenli sürüm geçişi ve geri alma sağlar.
 */
export class DocumentTemplateManagerService implements IDocumentTemplateManagerService {
    private readonly store: ITemplatePackageStorePort;
    private readonly catalog?: ITemplateCatalogPort;
    private readonly renderer?: ITemplateRendererPort;
    private readonly contextService?: DocumentContextService;

    constructor(deps: DocumentTemplateManagerDeps = {}) {
        this.store = deps.store ?? new InMemoryTemplatePackageStore();
        this.catalog = deps.catalog;
        this.renderer = deps.renderer;
        this.contextService = deps.contextService;
    }

    private normalizeTemplateId(belgeId: string | number): string {
        return String(belgeId).trim();
    }

    private toAppError(code: string, error: unknown): AppError {
        if (error instanceof AppError) return error;
        return new AppError({
            code,
            message: error instanceof Error ? error.message : String(error),
        });
    }

    async open(
        belgeId: string | number,
        options: OpenDocumentOptions = {},
    ): Promise<Result<OpenedDocumentResult, AppError>> {
        const templateId = this.normalizeTemplateId(belgeId);
        if (!templateId) {
            return failure(
                new AppError({
                    code: "TEMPLATE_INVALID_ID",
                    message: "Geçerli bir belgeId / şablon kimliği zorunludur.",
                }),
            );
        }

        try {
            const versions = await this.store.listVersions(templateId);
            const target =
                options.version !== undefined
                    ? await this.store.getVersion(templateId, options.version)
                    : await this.store.getActive(templateId);

            if (!target) {
                return failure(
                    new NotFoundError({
                        resource: "Belge şablonu",
                        resourceId: `${templateId}${options.version !== undefined ? `@v${options.version}` : ""}`,
                    }),
                );
            }

            let resolvedData = options.data ? { ...options.data } : undefined;
            if (!resolvedData && options.dossierId !== undefined && this.contextService) {
                const ctxRes = await this.contextService.getDocumentContext(options.dossierId);
                if (!ctxRes.success) return failure(ctxRes.error);
                resolvedData = ctxRes.data as unknown as Record<string, unknown>;
            }

            let html: string | undefined;
            if (resolvedData && this.renderer) {
                html = await this.renderer.render(target.source, resolvedData, {
                    templateId,
                    strict: options.strict,
                    inlineStyles: options.inlineStyles,
                });
            }

            return success({
                belgeId: templateId,
                manifest: target.manifest,
                activeVersion: target.manifest.version,
                isActiveVersion: target.isActive,
                availableVersions: versions.map((v) => v.manifest.version),
                fieldDescriptions: target.manifest.fields ?? [],
                variants: target.manifest.variants ?? {},
                html,
                data: resolvedData,
            });
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_OPEN_ERROR", error));
        }
    }

    async describe(
        belgeId: string | number,
        version?: number,
    ): Promise<
        Result<
            {
                manifest: TemplatePackageManifest;
                fields: TemplateFieldDescriptor[];
                variants: Record<string, TemplateVariantDescriptor>;
                versions: InstalledTemplateVersion[];
            },
            AppError
        >
    > {
        const templateId = this.normalizeTemplateId(belgeId);
        try {
            const versions = await this.store.listVersions(templateId);
            const target =
                version !== undefined
                    ? await this.store.getVersion(templateId, version)
                    : await this.store.getActive(templateId);

            if (!target) {
                return failure(new NotFoundError({ resource: "Belge şablonu", resourceId: templateId }));
            }

            return success({
                manifest: target.manifest,
                fields: target.manifest.fields ?? [],
                variants: target.manifest.variants ?? {},
                versions,
            });
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_DESCRIBE_ERROR", error));
        }
    }

    async listAvailable(filter?: {
        query?: string;
        category?: string;
    }): Promise<Result<CatalogTemplateSummary[], AppError>> {
        if (!this.catalog) {
            return failure(
                new AppError({
                    code: "TEMPLATE_CATALOG_NOT_CONFIGURED",
                    message: "Şablon kataloğu (ITemplateCatalogPort) yapılandırılmamış.",
                }),
            );
        }

        try {
            const list = await this.catalog.listAvailable(filter);
            return success(list);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_CATALOG_LIST_ERROR", error));
        }
    }

    async download(
        templateId: string,
        version?: number,
    ): Promise<Result<TemplatePackagePayload, AppError>> {
        if (!this.catalog) {
            return failure(
                new AppError({
                    code: "TEMPLATE_CATALOG_NOT_CONFIGURED",
                    message: "Şablon indirmek için katalog portu (ITemplateCatalogPort) gereklidir.",
                }),
            );
        }

        try {
            const pkg = await this.catalog.download(templateId, version);
            if (!pkg) {
                return failure(new NotFoundError({ resource: "Katalog şablonu", resourceId: templateId }));
            }
            return success(pkg);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_DOWNLOAD_ERROR", error));
        }
    }

    async install(
        pkg: TemplatePackagePayload,
        options: { activate?: boolean; sourceOrigin?: "local" | "catalog" | "custom" } = {},
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        if (!pkg?.manifest?.id || !pkg.source?.trim()) {
            return failure(
                new AppError({
                    code: "TEMPLATE_INVALID_PACKAGE",
                    message: "Şablon paketi geçersiz: manifest.id ve source zorunludur.",
                }),
            );
        }

        try {
            const existing = await this.store.getVersion(pkg.manifest.id, pkg.manifest.version);
            if (existing && existing.manifest.status === "published") {
                return failure(
                    new AppError({
                        code: "TEMPLATE_VERSION_IMMUTABLE",
                        message: `Yayınlanmış sürüm (${pkg.manifest.id}@v${pkg.manifest.version}) üzerine kurulamaz; yeni sürüm numarası kullanın.`,
                    }),
                );
            }

            const existingVersions = await this.store.listVersions(pkg.manifest.id);
            const shouldActivate = options.activate ?? existingVersions.length === 0;
            const now = new Date().toISOString();

            const installed: InstalledTemplateVersion = {
                manifest: { ...pkg.manifest },
                source: pkg.source,
                stylesCss: pkg.stylesCss,
                installedAt: now,
                publishedAt: pkg.manifest.status === "published" ? now : undefined,
                isActive: shouldActivate,
                changeNote: pkg.manifest.changeNote,
                sourceOrigin: options.sourceOrigin ?? "local",
            };

            await this.store.save(installed);
            return success(installed);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_INSTALL_ERROR", error));
        }
    }

    async downloadAndInstall(
        templateId: string,
        version?: number,
        options: { activate?: boolean } = {},
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        const downloaded = await this.download(templateId, version);
        if (!downloaded.success) return failure(downloaded.error);

        return this.install(downloaded.data, {
            activate: options.activate ?? true,
            sourceOrigin: "catalog",
        });
    }

    async uninstall(
        templateId: string,
        version?: number,
    ): Promise<Result<{ removed: boolean; templateId: string; version?: number }, AppError>> {
        try {
            const removed = await this.store.remove(templateId, version);
            if (!removed) {
                return failure(new NotFoundError({ resource: "Kurulu şablon", resourceId: templateId }));
            }
            return success({ removed, templateId, version });
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_UNINSTALL_ERROR", error));
        }
    }

    async listInstalled(): Promise<Result<InstalledTemplateVersion[], AppError>> {
        try {
            const items = await this.store.listInstalled();
            return success(items);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_LIST_ERROR", error));
        }
    }

    async listVersions(templateId: string): Promise<Result<InstalledTemplateVersion[], AppError>> {
        try {
            const versions = await this.store.listVersions(templateId);
            return success(versions);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_VERSIONS_ERROR", error));
        }
    }

    async createDraftVersion(
        templateId: string,
        options: {
            fromVersion?: number;
            newVersion: number;
            changeNote: string;
            source?: string;
            description?: string;
        },
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        try {
            const base =
                options.fromVersion !== undefined
                    ? await this.store.getVersion(templateId, options.fromVersion)
                    : await this.store.getActive(templateId);

            if (!base) {
                return failure(new NotFoundError({ resource: "Kaynak şablon sürümü", resourceId: templateId }));
            }

            const existingTarget = await this.store.getVersion(templateId, options.newVersion);
            if (existingTarget) {
                return failure(
                    new AppError({
                        code: "TEMPLATE_VERSION_EXISTS",
                        message: `${templateId}@v${options.newVersion} sürümü zaten mevcut.`,
                    }),
                );
            }

            const now = new Date().toISOString();
            const draft: InstalledTemplateVersion = {
                manifest: {
                    ...base.manifest,
                    version: options.newVersion,
                    status: "draft",
                    changeNote: options.changeNote,
                    description: options.description ?? base.manifest.description,
                    createdAt: now,
                    updatedAt: now,
                },
                source: options.source ?? base.source,
                stylesCss: base.stylesCss,
                installedAt: now,
                isActive: false,
                changeNote: options.changeNote,
                sourceOrigin: base.sourceOrigin,
            };

            await this.store.save(draft);
            return success(draft);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_CREATE_DRAFT_ERROR", error));
        }
    }

    async publishVersion(
        templateId: string,
        version: number,
        changeNote?: string,
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        try {
            const target = await this.store.getVersion(templateId, version);
            if (!target) {
                return failure(
                    new NotFoundError({
                        resource: "Şablon sürümü",
                        resourceId: `${templateId}@v${version}`,
                    }),
                );
            }

            const now = new Date().toISOString();
            const updated: InstalledTemplateVersion = {
                ...target,
                manifest: {
                    ...target.manifest,
                    status: "published",
                    changeNote: changeNote ?? target.manifest.changeNote,
                    updatedAt: now,
                },
                publishedAt: now,
                changeNote: changeNote ?? target.changeNote,
                isActive: true,
            };

            await this.store.save(updated);
            return success(updated);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_PUBLISH_ERROR", error));
        }
    }

    async activateVersion(
        templateId: string,
        version: number,
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        try {
            await this.store.setActiveVersion(templateId, version);
            const active = await this.store.getVersion(templateId, version);
            if (!active) {
                return failure(
                    new NotFoundError({
                        resource: "Şablon sürümü",
                        resourceId: `${templateId}@v${version}`,
                    }),
                );
            }
            return success(active);
        } catch (error) {
            return failure(this.toAppError("TEMPLATE_ACTIVATE_ERROR", error));
        }
    }
}
