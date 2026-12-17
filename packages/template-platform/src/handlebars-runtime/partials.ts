import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Handlebars from "handlebars";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, "..");

function collectHbsFiles(dir: string, baseDir: string = dir): Array<{ name: string; content: string }> {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: Array<{ name: string; content: string }> = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectHbsFiles(fullPath, baseDir));
    } else if (entry.isFile() && entry.name.endsWith(".hbs")) {
      const relative = path.relative(baseDir, fullPath).replace(/\\/g, "/");
      const name = relative.replace(/\.hbs$/i, "");
      results.push({
        name,
        content: fs.readFileSync(fullPath, "utf8"),
      });
    }
  }

  return results;
}

export function registerPartials(hbs: typeof Handlebars = Handlebars, srcRoot: string = SRC_ROOT) {
  hbs.registerPartial(
    "documentHeader",
    `
    <header class="document-header">
      <strong>{{institution}}</strong>
      <span>{{documentDate}}</span>
    </header>
  `,
  );

  const layouts = collectHbsFiles(path.join(srcRoot, "layouts"));
  for (const layout of layouts) {
    hbs.registerPartial(`layouts/${layout.name}`, layout.content);
  }

  const partials = collectHbsFiles(path.join(srcRoot, "partials"));
  for (const partial of partials) {
    hbs.registerPartial(partial.name, partial.content);
  }
}
