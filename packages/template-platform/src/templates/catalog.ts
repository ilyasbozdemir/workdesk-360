import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { TemplateMetadata, TemplatePackageDefinition, TemplateStatus } from "../shared/types.js";
import { renderHandlebarsTemplate } from "../handlebars-runtime/renderer.js";
import { normalizeIhtiyacListesiData } from "./ihtiyac-listesi/schema.js";
import { normalizeArastirmaMektubuData } from "./arastirma-mektubu/schema.js";
import { normalizeBirimFiyatTeklifCetveliData } from "./birim-fiyat-teklif-cetveli/schema.js";
import { normalizeFiyatArastirmaMektubuData } from "./fiyat-arastirma-mektubu/schema.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface CatalogTemplateEntrySummary {
  id: string;
  title: string;
  description?: string;
  category?: string;
  latestVersion: number;
  semver?: string;
  availableVersions: number[];
}

type NormalizerFn = (data: Record<string, unknown>) => Record<string, unknown>;

const BUILTIN_NORMALIZERS: Record<string, NormalizerFn> = {
  "ihtiyac-listesi": (data) => normalizeIhtiyacListesiData(data),
  "arastirma-mektubu": (data) => normalizeArastirmaMektubuData(data),
  "birim-fiyat-teklif-cetveli": (data) => normalizeBirimFiyatTeklifCetveliData(data),
  "birim-fiyat-teklif-mektubu": (data) => normalizeBirimFiyatTeklifCetveliData(data),
  "fiyat-arastirma-mektubu": (data) => normalizeFiyatArastirmaMektubuData(data),
};

const TEMPLATE_ID_ALIASES: Record<string, string> = {
  "birim-fiyat-teklif-mektubu": "birim-fiyat-teklif-cetveli",
};

function parseVersionNumber(rawVersion: unknown): { version: number; semver?: string } {
  if (typeof rawVersion === "number" && Number.isFinite(rawVersion)) {
    return { version: rawVersion };
  }
  if (typeof rawVersion === "string") {
    const major = Number.parseInt(rawVersion.split(".")[0] ?? "1", 10);
    return {
      version: Number.isNaN(major) ? 1 : major,
      semver: rawVersion,
    };
  }
  return { version: 1 };
}

function normalizeManifest(raw: Record<string, unknown>, fallbackId: string): TemplateMetadata {
  const { version, semver } = parseVersionNumber(raw.version);
  const now = new Date().toISOString();
  const id = String(raw.id || fallbackId);

  return {
    id,
    moduleId: String(raw.moduleId || "direct-procurement"),
    name: String(raw.name || id),
    title: raw.title ? String(raw.title) : id,
    description: raw.description ? String(raw.description) : undefined,
    category: raw.category ? String(raw.category) : undefined,
    version,
    semver: raw.semver ? String(raw.semver) : semver,
    status: (raw.status as TemplateStatus) || "published",
    changeNote: raw.changeNote ? String(raw.changeNote) : undefined,
    author: raw.author ? String(raw.author) : undefined,
    orientation: (raw.orientation as "portrait" | "landscape") || "portrait",
    layout: raw.layout ? String(raw.layout) : "official-document",
    fields: Array.isArray(raw.fields) ? (raw.fields as TemplateMetadata["fields"]) : undefined,
    variants:
      raw.variants && typeof raw.variants === "object"
        ? (raw.variants as TemplateMetadata["variants"])
        : undefined,
    createdAt: raw.createdAt ? String(raw.createdAt) : now,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : now,
  };
}

/**
 * `src/templates/*` altındaki yerleşik Handlebars şablonlarını keşfeden ve
 * katalog / indirme / derleme sözleşmelerine uygun sunan adaptör.
 */
export class BuiltInTemplateCatalog {
  constructor(private readonly templatesDir: string = __dirname) {}

  private loadAllEntries(): TemplatePackageDefinition[] {
    if (!fs.existsSync(this.templatesDir)) return [];
    const dirs = fs.readdirSync(this.templatesDir, { withFileTypes: true });
    const packages: TemplatePackageDefinition[] = [];

    for (const entry of dirs) {
      if (!entry.isDirectory()) continue;
      const dirPath = path.join(this.templatesDir, entry.name);
      const manifestPath = path.join(dirPath, "manifest.json");
      const hbsPath = path.join(dirPath, "template.hbs");

      if (!fs.existsSync(manifestPath) || !fs.existsSync(hbsPath)) continue;

      const rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
      const manifest = normalizeManifest(rawManifest, entry.name);
      const source = fs.readFileSync(hbsPath, "utf8");

      packages.push({ manifest, source });
    }

    return packages;
  }

  async listAvailable(filter?: {
    query?: string;
    category?: string;
  }): Promise<CatalogTemplateEntrySummary[]> {
    const query = filter?.query?.trim().toLocaleLowerCase("tr-TR");
    const category = filter?.category?.trim().toLocaleLowerCase("tr-TR");

    return this.loadAllEntries()
      .filter((pkg) => {
        if (category && (pkg.manifest.category || "").toLocaleLowerCase("tr-TR") !== category) {
          return false;
        }
        if (query) {
          const hay = [pkg.manifest.id, pkg.manifest.title, pkg.manifest.description]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase("tr-TR");
          return hay.includes(query);
        }
        return true;
      })
      .map((pkg) => ({
        id: pkg.manifest.id,
        title: pkg.manifest.title || pkg.manifest.name,
        description: pkg.manifest.description,
        category: pkg.manifest.category,
        latestVersion: pkg.manifest.version,
        semver: pkg.manifest.semver,
        availableVersions: [pkg.manifest.version],
      }));
  }

  async download(templateId: string, version?: number): Promise<TemplatePackageDefinition | null> {
    const resolvedId = TEMPLATE_ID_ALIASES[templateId] ?? templateId;
    const found = this.loadAllEntries().find((pkg) => {
      if (pkg.manifest.id !== resolvedId) return false;
      if (version !== undefined && pkg.manifest.version !== version) return false;
      return true;
    });
    return found ?? null;
  }
}

export class TemplatePlatformRenderer {
  render(
    source: string,
    data: Record<string, unknown>,
    options?: { templateId?: string; strict?: boolean; inlineStyles?: boolean },
  ): string {
    const normalizer = options?.templateId ? BUILTIN_NORMALIZERS[options.templateId] : undefined;
    const normalizedData = normalizer ? normalizer(data) : data;
    return renderHandlebarsTemplate(source, normalizedData, {
      strict: options?.strict,
      inlineStyles: options?.inlineStyles,
    });
  }
}
