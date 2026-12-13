import { describe, expect, it, vi } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { success } from "@worksuite-360/core";
import {
  BrowserFileAdapter,
  CsvExporter,
  ExportRegistry,
  ExportService,
  ICalendarExporter,
  JsonExporter,
  NodeFileAdapter,
  OdsExporter,
  OdtExporter,
  PdfExporter,
  VCardExporter,
  generateExportFileName,
  sanitizeFileNameSegment,
  type IExportAuditPort,
  type IPdfRendererAdapter,
} from "../index";

describe("Export Platform Ortak Altyapı & Mimari Testleri", () => {
  it("ExportRegistry format kaydı, çakışma ve bulunamayan format hatalarını yönetir", () => {
    const registry = new ExportRegistry();
    registry.register(new VCardExporter()).register(new CsvExporter());

    expect(registry.has("vcard")).toBe(true);
    expect(registry.has("csv")).toBe(true);
    expect(registry.has("pdf")).toBe(false);

    expect(() => registry.register(new VCardExporter())).toThrowError(
      /zaten bir exporter kayıtlı/,
    );

    const missing = registry.get("unknown");
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.code).toBe("EXPORTER_NOT_FOUND");
    }
  });

  it("ExportService başarılı export, dosya teslimatı ve audit portunu çalıştırır", async () => {
    const auditEntries: unknown[] = [];
    const auditPort: IExportAuditPort = {
      recordExport: (entry) => {
        auditEntries.push(entry);
      },
    };
    const downloadFn = vi.fn();
    const browserAdapter = new BrowserFileAdapter(downloadFn);

    const registry = new ExportRegistry()
      .register(new VCardExporter())
      .register(new ICalendarExporter())
      .register(new CsvExporter())
      .register(new JsonExporter())
      .register(new OdtExporter())
      .register(new OdsExporter());

    const service = new ExportService(registry, browserAdapter, auditPort);

    const res = await service.exportAndDeliver({
      format: "vcard",
      data: {
        kind: "company",
        formattedName: "Anadolu Medikal Ltd. Şti.",
        phones: [{ number: "+90 312 444 0 111", types: ["WORK"] }],
      },
      options: {
        sourceModule: "temin360.firmalar",
      },
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.artifact.extension).toBe("vcf");
      expect(res.data.delivery.delivered).toBe(true);
      expect(downloadFn).toHaveBeenCalledTimes(1);
    }
    expect(auditEntries).toHaveLength(1);
  });

  it("ExportService iptal edilen AbortSignal ile EXPORT_ABORTED döner", async () => {
    const controller = new AbortController();
    controller.abort();

    const registry = new ExportRegistry().register(new JsonExporter());
    const service = new ExportService(registry);

    const res = await service.export({
      format: "json",
      data: { ok: true },
      options: { signal: controller.signal },
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.code).toBe("EXPORT_ABORTED");
    }
  });

  it("FileNameGenerator path traversal ve geçersiz karakterleri temizler", () => {
    expect(sanitizeFileNameSegment("../../etc/passwd")).toBe("etc-passwd");
    expect(
      generateExportFileName({
        baseName: "..\\..\\gizli:dosya*?",
        extension: ".csv",
      }),
    ).toBe("gizli-dosya.csv");
  });

  it("NodeFileAdapter enjekte edilen fs üzerinden güvenli dosya yazar", async () => {
    const writeFile = vi.fn().mockResolvedValue(undefined);
    const mkdir = vi.fn().mockResolvedValue(undefined);
    const adapter = new NodeFileAdapter({ mkdir, writeFile }, "D:\\exports");

    const csv = new CsvExporter();
    const artifactRes = await csv.export({
      columns: [{ key: "ad", header: "Ad" }],
      rows: [{ ad: "Kalem" }],
    });
    expect(artifactRes.success).toBe(true);
    if (!artifactRes.success) return;

    const delivery = await adapter.deliver(artifactRes.data, {
      suggestedFileName: "../evil/liste.csv",
    });
    expect(delivery.success).toBe(true);
    expect(mkdir).toHaveBeenCalledWith("D:\\exports", { recursive: true });
    expect(writeFile).toHaveBeenCalledWith(
      "D:\\exports\\evil-liste.csv",
      expect.any(String),
      "utf8",
    );
  });

  it("PdfExporter yalnızca IPdfRendererAdapter üzerinden çalışır", async () => {
    const mockAdapter: IPdfRendererAdapter = {
      renderPdf: async () => success(new Uint8Array([37, 80, 68, 70])),
    };
    const pdfExporter = new PdfExporter(mockAdapter);
    const res = await pdfExporter.export({
      title: "Örnek Rapor",
      html: "<h1>Merhaba</h1>",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.mimeType).toBe("application/pdf");
      expect(res.data.content).toBeInstanceOf(Uint8Array);
    }

    const unconfigured = new PdfExporter();
    const errRes = await unconfigured.export({ html: "<p>test</p>" });
    expect(errRes.success).toBe(false);
    if (!errRes.success) {
      expect(errRes.error.code).toBe("PDF_ADAPTER_NOT_CONFIGURED");
    }
  });

  it("Mimari sınır: core export'a, export ise uygulamalara/TEMİN360'a bağımlı değildir", () => {
    const pkgRoot = path.resolve(__dirname, "../..");
    const corePkg = JSON.parse(
      fs.readFileSync(path.resolve(pkgRoot, "../core/package.json"), "utf8"),
    );
    const exportPkg = JSON.parse(
      fs.readFileSync(path.resolve(pkgRoot, "package.json"), "utf8"),
    );

    expect(corePkg.dependencies ?? {}).not.toHaveProperty("@worksuite-360/export");
    expect(exportPkg.dependencies ?? {}).toHaveProperty("@worksuite-360/core");
    expect(exportPkg.dependencies ?? {}).not.toHaveProperty("@temin360/pdf-generator");
    expect(exportPkg.dependencies ?? {}).not.toHaveProperty(
      "@temin360/direct-procurement-core",
    );

    const srcDir = path.resolve(pkgRoot, "src");
    const walkTs = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory() && entry.name !== "__tests__") {
          files.push(...walkTs(full));
        } else if (entry.isFile() && entry.name.endsWith(".ts")) {
          files.push(full);
        }
      }
      return files;
    };

    for (const file of walkTs(srcDir)) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toContain("DATA_TeminDosyasi");
      expect(content).not.toContain("DATA_Personel");
      expect(content).not.toContain("from 'electron'");
      expect(content).not.toContain('from "electron"');
      expect(content).not.toContain("from 'node:fs'");
      expect(content).not.toContain('from "node:fs"');
    }
  });
});
