#!/usr/bin/env node
/**
 * packages/database/src/tables/*.ts ve schema-manifest/*.yaml kaynaklarından
 * Gateway Kysely şema tiplerinin tutarlılığını doğrular / özetler (`pnpm db:types`).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const tablesDir = path.join(rootDir, "packages/database/src/tables");
const schemaPath = path.join(rootDir, "packages/database/src/kysely/schema.ts");

const tableFiles = fs
  .readdirSync(tablesDir)
  .filter((f) => f.endsWith(".table.ts"))
  .map((f) => {
    const content = fs.readFileSync(path.join(tablesDir, f), "utf8");
    const match = content.match(/name:\s*['"]([a-zA-Z0-9_]+)['"]/);
    return match ? match[1] : f.replace(/\.table\.ts$/, "");
  });

const schemaContent = fs.readFileSync(schemaPath, "utf8");
const missingInKysely = tableFiles.filter(
  (t) => !new RegExp(`\\b${t}\\s*:`).test(schemaContent)
);

console.log(`[db:types] Toplam tablo tanımı: ${tableFiles.length}`);
console.log(
  `[db:types] KyselyDatabase içinde tiplenen: ${tableFiles.length - missingInKysely.length}/${tableFiles.length}`
);
if (missingInKysely.length > 0) {
  console.log(
    `[db:types] Henüz KyselyDatabase arayüzüne eklenmemiş tablolar (${missingInKysely.length}): ${missingInKysely.slice(0, 10).join(", ")}${missingInKysely.length > 10 ? " ..." : ""}`
  );
}
