import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { TemplateMetadata, TemplatePackageDefinition } from "../../shared/types.js";
import {
  renderHandlebarsTemplate,
  type RenderHandlebarsOptions,
} from "../../handlebars-runtime/renderer.js";
import {
  type BirimFiyatTeklifCetveliInput,
  normalizeBirimFiyatTeklifCetveliData,
} from "./schema.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export * from "./schema.js";

export function loadBirimFiyatTeklifCetveliPackage(): TemplatePackageDefinition {
  const manifestPath = path.join(__dirname, "manifest.json");
  const templatePath = path.join(__dirname, "template.hbs");

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as TemplateMetadata;
  const source = fs.readFileSync(templatePath, "utf8");

  return { manifest, source };
}

export function renderBirimFiyatTeklifCetveliHbs(
  data: BirimFiyatTeklifCetveliInput,
  options?: RenderHandlebarsOptions,
): string {
  const pkg = loadBirimFiyatTeklifCetveliPackage();
  const normalized = normalizeBirimFiyatTeklifCetveliData(data);
  return renderHandlebarsTemplate(pkg.source, normalized, options);
}
