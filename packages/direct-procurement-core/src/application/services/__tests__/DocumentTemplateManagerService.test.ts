import { describe, expect, it } from "vitest";
import {
    DocumentTemplateManagerService,
    InMemoryTemplatePackageStore,
} from "../DocumentTemplateManagerService";
import type {
    CatalogTemplateSummary,
    ITemplateCatalogPort,
    ITemplateRendererPort,
    TemplatePackagePayload,
} from "../../ports/ITemplatePackagePort";

function makeSamplePackage(overrides?: Partial<TemplatePackagePayload["manifest"]>): TemplatePackagePayload {
    const now = "2026-12-17T00:00:00.000Z";
    return {
        manifest: {
            id: "ihtiyac-listesi",
            moduleId: "direct-procurement",
            name: "ihtiyac-listesi",
            title: "İhtiyaç Listesi",
            description: "4734 md. 22 İhtiyaç Listesi şablonu",
            category: "hazirlik",
            version: 1,
            semver: "1.0.0",
            status: "published",
            changeNote: "İlk sürüm",
            orientation: "portrait",
            layout: "official-document",
            fields: [
                {
                    key: "sunulacakMakamAdi",
                    label: "Sunulacak Makam",
                    type: "string",
                    required: true,
                    description: "Onay makamı",
                },
            ],
            createdAt: now,
            updatedAt: now,
            ...overrides,
        },
        source: "<h1>{{sunulacakMakamAdi}}</h1><p>{{ihtiyacYeri}}</p>",
    };
}

function createFakeCatalog(packages: TemplatePackagePayload[]): ITemplateCatalogPort {
    return {
        async listAvailable(filter): Promise<CatalogTemplateSummary[]> {
            const q = filter?.query?.toLowerCase();
            return packages
                .filter((p) => !q || p.manifest.id.includes(q) || (p.manifest.title ?? "").toLowerCase().includes(q))
                .map((p) => ({
                    id: p.manifest.id,
                    title: p.manifest.title ?? p.manifest.name,
                    description: p.manifest.description,
                    category: p.manifest.category,
                    latestVersion: p.manifest.version,
                    semver: p.manifest.semver,
                    availableVersions: [p.manifest.version],
                }));
        },
        async download(templateId, version) {
            return (
                packages.find(
                    (p) => p.manifest.id === templateId && (version === undefined || p.manifest.version === version),
                ) ?? null
            );
        },
    };
}

const fakeRenderer: ITemplateRendererPort = {
    render(source, data) {
        return source
            .replace("{{sunulacakMakamAdi}}", String(data.sunulacakMakamAdi ?? ""))
            .replace("{{ihtiyacYeri}}", String(data.ihtiyacYeri ?? ""));
    },
};

describe("DocumentTemplateManagerService", () => {
    it("katalogdan indirir, kurar ve belgeId ile açıp render eder", async () => {
        const pkg = makeSamplePackage();
        const manager = new DocumentTemplateManagerService({
            store: new InMemoryTemplatePackageStore(),
            catalog: createFakeCatalog([pkg]),
            renderer: fakeRenderer,
        });

        const available = await manager.listAvailable({ query: "ihtiyac" });
        expect(available.success).toBe(true);
        if (available.success) {
            expect(available.data).toHaveLength(1);
            expect(available.data[0].id).toBe("ihtiyac-listesi");
        }

        const installed = await manager.downloadAndInstall("ihtiyac-listesi");
        expect(installed.success).toBe(true);
        if (installed.success) {
            expect(installed.data.isActive).toBe(true);
            expect(installed.data.sourceOrigin).toBe("catalog");
        }

        const opened = await manager.open("ihtiyac-listesi", {
            data: {
                sunulacakMakamAdi: "HARCAMA YETKİLİLİĞİNE",
                ihtiyacYeri: "Bilgi İşlem Birimi",
            },
        });
        expect(opened.success).toBe(true);
        if (opened.success) {
            expect(opened.data.belgeId).toBe("ihtiyac-listesi");
            expect(opened.data.activeVersion).toBe(1);
            expect(opened.data.fieldDescriptions).toHaveLength(1);
            expect(opened.data.html).toContain("HARCAMA YETKİLİLİĞİNE");
            expect(opened.data.html).toContain("Bilgi İşlem Birimi");
        }
    });

    it("yayınlanmış sürümü korur, v2 taslak açar, yayınlar ve v1'e geri alabilir", async () => {
        const manager = new DocumentTemplateManagerService({
            renderer: fakeRenderer,
        });

        await manager.install(makeSamplePackage());

        // Yayınlanmış v1 üzerine doğrudan kurulmaya çalışılırsa engellenmeli
        const overwriteAttempt = await manager.install(makeSamplePackage());
        expect(overwriteAttempt.success).toBe(false);

        const draft = await manager.createDraftVersion("ihtiyac-listesi", {
            fromVersion: 1,
            newVersion: 2,
            changeNote: "v2 başlık güncellemesi",
            source: "<h2>{{sunulacakMakamAdi}}</h2>",
        });
        expect(draft.success).toBe(true);

        const publishedV2 = await manager.publishVersion("ihtiyac-listesi", 2);
        expect(publishedV2.success).toBe(true);
        if (publishedV2.success) {
            expect(publishedV2.data.isActive).toBe(true);
            expect(publishedV2.data.manifest.status).toBe("published");
        }

        const openedV2 = await manager.open("ihtiyac-listesi", {
            data: { sunulacakMakamAdi: "MAKAMA" },
        });
        expect(openedV2.success && openedV2.data.html).toBe("<h2>MAKAMA</h2>");

        // v1'e geri alma (rollback)
        const rolledBack = await manager.activateVersion("ihtiyac-listesi", 1);
        expect(rolledBack.success).toBe(true);

        const openedV1 = await manager.open("ihtiyac-listesi", {
            data: { sunulacakMakamAdi: "MAKAMA", ihtiyacYeri: "Destek" },
        });
        expect(openedV1.success && openedV1.data.activeVersion).toBe(1);
        expect(openedV1.success && openedV1.data.html).toContain("<h1>MAKAMA</h1>");
    });

    it("kurulu şablonu kaldırır (uninstall) ve sonrasında open NotFound döner", async () => {
        const manager = new DocumentTemplateManagerService();
        await manager.install(makeSamplePackage());

        const removed = await manager.uninstall("ihtiyac-listesi");
        expect(removed.success).toBe(true);

        const opened = await manager.open("ihtiyac-listesi");
        expect(opened.success).toBe(false);
    });
});
