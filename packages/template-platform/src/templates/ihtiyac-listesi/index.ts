import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  TemplateMetadata,
  TemplatePackageDefinition,
} from "../../shared/types.js";
import {
  type RenderHandlebarsOptions,
  renderHandlebarsTemplate,
} from "../../handlebars-runtime/renderer.js";
import {
  type IhtiyacListesiInput,
  normalizeIhtiyacListesiData,
  validateIhtiyacListesiData,
} from "./schema.js";
import {
  render as renderSablon,
  renderDocument as renderSablonDocument,
  type SablonId,
  type SablonVeriGirdi,
  type SayfaKenarBoslugu,
} from "./sablon-motoru.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export * from "./schema.js";
export * from "./sablon-motoru.js";

export function loadIhtiyacListesiPackage(): TemplatePackageDefinition {
  const manifestPath = path.join(__dirname, "manifest.json");
  const templatePath = path.join(__dirname, "template.hbs");

  const manifest = JSON.parse(
    fs.readFileSync(manifestPath, "utf8"),
  ) as TemplateMetadata;
  const source = fs.readFileSync(templatePath, "utf8");

  return {
    manifest,
    source,
  };
}

export function renderIhtiyacListesiHbs(
  data: IhtiyacListesiInput,
  options?: RenderHandlebarsOptions,
): string {
  const pkg = loadIhtiyacListesiPackage();
  const normalized = normalizeIhtiyacListesiData(data);
  return renderHandlebarsTemplate(pkg.source, normalized, options);
}

/**
 * Zip ile entegre edilen parçalı Handlebars şablonlarını (mektup,
 * fiyat-mektup, cetvel, onay) kilitli veri alanlarıyla render eder.
 */
export function renderIhtiyacListesiSablon(
  id: SablonId,
  veri: SablonVeriGirdi,
  baslik = "İhtiyaç Listesi",
): string {
  return renderSablon(id, veri, baslik);
}

/**
 * Aynı parçalı şablonu A4 yazdırma/önizleme için tam HTML dokümanı olarak üretir.
 */
export function renderIhtiyacListesiSablonDocument(
  id: SablonId,
  veri: SablonVeriGirdi,
  baslik = "İhtiyaç Listesi",
  kenarBoslugu?: SayfaKenarBoslugu,
): string {
  return renderSablonDocument(id, veri, baslik, kenarBoslugu);
}

export { validateIhtiyacListesiData };
