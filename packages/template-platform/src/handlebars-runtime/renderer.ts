import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Handlebars from "handlebars";
import { registerHelpers } from "./helpers.js";
import { registerPartials } from "./partials.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, "..");

let sharedRuntime: typeof Handlebars | null = null;

export function createHandlebarsRuntime(srcRoot: string = SRC_ROOT): typeof Handlebars {
  const instance = Handlebars.create();
  registerHelpers(instance);
  registerPartials(instance, srcRoot);
  return instance;
}

function getSharedRuntime(): typeof Handlebars {
  if (!sharedRuntime) {
    sharedRuntime = createHandlebarsRuntime();
  }
  return sharedRuntime;
}

export function loadBundledStyles(srcRoot: string = SRC_ROOT): string {
  const styleOrder = [
    "styles/base/reset.css",
    "styles/base/variables.css",
    "styles/base/typography.css",
    "styles/layouts/a4.css",
    "styles/layouts/print.css",
    "styles/components/headers.css",
    "styles/components/tables.css",
    "styles/components/signatures.css",
    "styles/components/metadata.css",
  ];

  const chunks: string[] = [];
  for (const rel of styleOrder) {
    const filePath = path.join(srcRoot, rel);
    if (fs.existsSync(filePath)) {
      chunks.push(fs.readFileSync(filePath, "utf8"));
    }
  }
  return chunks.join("\n");
}

export interface RenderHandlebarsOptions {
  strict?: boolean;
  inlineStyles?: boolean;
}

export function renderHandlebarsTemplate(
  source: string,
  data: Record<string, unknown>,
  options: RenderHandlebarsOptions = {},
): string {
  const runtime = getSharedRuntime();
  const compiled = runtime.compile(source, { strict: options.strict ?? false });
  let html = compiled(data);

  if (options.inlineStyles) {
    const css = loadBundledStyles();
    if (css.trim()) {
      const styleTag = `<style>\n${css}\n</style>`;
      html = html.includes("</head>")
        ? html.replace("</head>", `${styleTag}\n</head>`)
        : `${styleTag}\n${html}`;
    }
  }

  return html;
}

export function renderTextTemplate(source: string, data: Record<string, unknown>): string {
  return renderHandlebarsTemplate(source, data, { strict: true });
}
