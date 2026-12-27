#!/usr/bin/env node
/**
 * Çok satırlı / satır sonu duyarsız proje içi metin arama aracı.
 *
 * Kullanım:
 *   node scripts/ara.mjs "yaklaşık maliyetlerinizi takip edin."
 *   node scripts/ara.mjs          (interaktif mod — çıkmak için 'q' veya boş Enter)
 *
 * Çıktıdaki "dosya:satir:sutun" linklerine VS Code terminalinde Ctrl+Click ile gidebilirsiniz.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const ROOT = process.cwd();
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_RESULTS = 200;

const SKIP_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".bmp",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
  ".7z",
  ".exe",
  ".dll",
  ".node",
  ".sqlite",
  ".sqlite-wal",
  ".sqlite-shm",
  ".db",
  ".db-wal",
  ".db-shm",
  ".temin",
  ".arsiv",
  ".arsiv360",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".mp3",
  ".mp4",
  ".wav",
  ".webm",
  ".ods",
  ".xlsx",
  ".docx",
  ".map",
  ".tsbuildinfo",
]);

const SKIP_BASENAMES = new Set(["pnpm-lock.yaml", "package-lock.json"]);

// ANSI renkler
const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  magenta: "\x1b[35m",
  red: "\x1b[31m",
};

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Türkçe İ/i ve I/ı dahil case-insensitive regex parçası üretir.
 * Ardışık boşlukları \s+ yaparak satıra bölünmüş metinleri yakalar.
 */
function buildMultilineRegex(query) {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const tokens = trimmed.split(/\s+/).map((token) => {
    let out = "";
    for (const ch of token) {
      if (ch === "i" || ch === "İ") {
        out += "[iİ]";
      } else if (ch === "ı" || ch === "I") {
        out += "[ıI]";
      } else {
        out += escapeRegExp(ch);
      }
    }
    return out;
  });

  return new RegExp(tokens.join("\\s+"), "giu");
}

function getSearchableFiles() {
  const output = execFileSync("git", ["ls-files", "-z"], {
    cwd: ROOT,
    maxBuffer: 32 * 1024 * 1024,
  });

  const files = output
    .toString("utf8")
    .split("\0")
    .filter(Boolean);

  return files.filter((relPath) => {
    const base = path.basename(relPath);
    if (SKIP_BASENAMES.has(base)) return false;
    const ext = path.extname(relPath).toLowerCase();
    if (SKIP_EXTENSIONS.has(ext)) return false;
    return true;
  });
}

function indexToLineCol(text, index) {
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  const col = index - lastNewline;
  return { line, col };
}

function formatSnippet(text, start, length) {
  const contextChars = 35;
  const from = Math.max(0, start - contextChars);
  const to = Math.min(text.length, start + length + contextChars);

  const normalize = (s) => s.replace(/\s+/g, " ");
  const before = normalize(text.slice(from, start));
  const match = normalize(text.slice(start, start + length));
  const after = normalize(text.slice(start + length, to));

  const prefix = from > 0 ? "…" : "";
  const suffix = to < text.length ? "…" : "";

  return `${C.dim}${prefix}${before}${C.reset}${C.yellow}${C.bold}${match}${C.reset}${C.dim}${after}${suffix}${C.reset}`;
}

function runSearch(query, files) {
  const regex = buildMultilineRegex(query);
  if (!regex) return;

  const startedAt = Date.now();
  let matchCount = 0;
  let fileMatchCount = 0;
  let truncated = false;

  for (const relPath of files) {
    const absPath = path.join(ROOT, relPath);
    let stat;
    try {
      stat = fs.statSync(absPath);
    } catch {
      continue;
    }
    if (!stat.isFile() || stat.size > MAX_FILE_SIZE_BYTES) continue;

    let buf;
    try {
      buf = fs.readFileSync(absPath);
    } catch {
      continue;
    }

    // Binary dosya kontrolü
    if (buf.includes(0)) continue;

    const text = buf.toString("utf8");
    regex.lastIndex = 0;

    let fileHasMatch = false;
    let m;
    while ((m = regex.exec(text)) !== null) {
      if (!fileHasMatch) {
        fileHasMatch = true;
        fileMatchCount++;
      }
      matchCount++;

      const { line, col } = indexToLineCol(text, m.index);
      const isMultiline = m[0].includes("\n") || m[0].includes("\r");
      const displayPath = relPath.replaceAll("\\", "/");
      const badge = isMultiline ? ` ${C.magenta}[çok satırlı]${C.reset}` : "";

      console.log(
        `${C.cyan}${displayPath}:${line}:${col}${C.reset}${badge}`
      );
      console.log(`  ${formatSnippet(text, m.index, m[0].length)}`);

      if (matchCount >= MAX_RESULTS) {
        truncated = true;
        break;
      }
      if (m[0].length === 0) regex.lastIndex++;
    }

    if (truncated) break;
  }

  const elapsedMs = Date.now() - startedAt;
  console.log("");
  if (matchCount === 0) {
    console.log(`${C.red}Sonuç bulunamadı.${C.reset} (${elapsedMs} ms)`);
  } else {
    const more = truncated ? ` (ilk ${MAX_RESULTS} sonuç gösterildi)` : "";
    console.log(
      `${C.green}${fileMatchCount} dosyada ${matchCount} eşleşme${C.reset}${more} · ${elapsedMs} ms`
    );
    console.log(
      `${C.dim}İpucu: VS Code terminalinde Ctrl+Click ile doğrudan satıra gidebilirsiniz.${C.reset}`
    );
  }
  console.log("");
}

async function main() {
  const files = getSearchableFiles();
  const argQuery = process.argv.slice(2).join(" ").trim();

  if (argQuery) {
    runSearch(argQuery, files);
    return;
  }

  console.log(`${C.bold}Proje İçi Çok Satırlı Arama${C.reset} (${files.length} dosya)`);
  console.log(`${C.dim}Satıra bölünmüş metinleri otomatik bulur. Çıkmak için 'q' veya boş Enter.${C.reset}\n`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = () =>
    new Promise((resolve) => rl.question(`${C.bold}Ara > ${C.reset}`, resolve));

  while (true) {
    const input = (await ask()).trim();
    if (!input || input.toLowerCase() === "q" || input.toLowerCase() === "exit") {
      break;
    }
    console.log("");
    runSearch(input, files);
  }

  rl.close();
}

main().catch((err) => {
  console.error("Hata:", err?.message || err);
  process.exit(1);
});
