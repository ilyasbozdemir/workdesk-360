import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(CURRENT_DIR, '../..');
const SRC_ROOT = path.join(PKG_ROOT, 'src');
const REPO_ROOT = path.resolve(PKG_ROOT, '../..');

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx|mts|cts)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function extractModuleSpecifiers(sourceCode: string): string[] {
  const specs: string[] = [];
  const importExportRegex =
    /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicImportRegex = /(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)/g;

  let m: RegExpExecArray | null;
  while ((m = importExportRegex.exec(sourceCode)) !== null) {
    if (m[1]) specs.push(m[1]);
  }
  while ((m = dynamicImportRegex.exec(sourceCode)) !== null) {
    if (m[1]) specs.push(m[1]);
  }
  return specs;
}

describe('Architecture & Boundary Invariants (@temin360/change-impact-core)', () => {
  const allSrcFiles = collectTsFiles(SRC_ROOT);
  const domainFiles = collectTsFiles(path.join(SRC_ROOT, 'domain'));

  it('1. Paket sıfır runtime bağımlılığa sahiptir (Electron, React, SQLite veya uygulama paketi içermez)', () => {
    const pkgJson = JSON.parse(
      fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')
    );
    const deps = Object.keys(pkgJson.dependencies ?? {});
    const peerDeps = Object.keys(pkgJson.peerDependencies ?? {});

    expect(deps).toEqual([]);
    expect(peerDeps).toEqual([]);

    const devDeps = Object.keys(pkgJson.devDependencies ?? {});
    const forbiddenDev = ['electron', 'react', 'react-dom', 'better-sqlite3'];
    for (const f of forbiddenDev) {
      expect(devDeps).not.toContain(f);
    }
  });

  it('2. Paket kaynak dosyaları Electron, React, SQLite, Renderer veya diğer TEMİN paketlerini import etmez', () => {
    expect(allSrcFiles.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      /^electron(\/|$)/i,
      /^react(-dom)?(\/|$)/i,
      /^better-sqlite3(\/|$)/i,
      /^sqlite3?(\/|$)/i,
      /^node:sqlite$/i,
      /^@dt\/database(\/|$)/i,
      /^@temin360\/(?!change-impact-core)/i,
      /^@worksuite-360\//i,
      /^@workdesk-360\//i,
      /^@renderer(\/|$)/i,
      /apps[\\/]+temin360-desktop/i,
      /direct-procurement-core/i,
    ];

    for (const file of allSrcFiles) {
      const code = fs.readFileSync(file, 'utf8');
      const specifiers = extractModuleSpecifiers(code);
      for (const spec of specifiers) {
        for (const pattern of forbiddenPatterns) {
          expect(
            pattern.test(spec),
            `Forbidden import "${spec}" found in ${path.relative(PKG_ROOT, file)}`
          ).toBe(false);
        }
      }
    }
  });

  it('3. Domain katmanı Application veya Infrastructure katmanlarını import etmez (Clean Architecture)', () => {
    expect(domainFiles.length).toBeGreaterThan(0);

    for (const file of domainFiles) {
      const code = fs.readFileSync(file, 'utf8');
      const specifiers = extractModuleSpecifiers(code);
      for (const spec of specifiers) {
        if (!spec.startsWith('.')) continue;
        const resolved = path.resolve(path.dirname(file), spec);
        const relToSrc = path.relative(SRC_ROOT, resolved).replace(/\\/g, '/');
        expect(
          relToSrc.startsWith('application') || relToSrc.startsWith('infrastructure'),
          `Domain file ${path.relative(PKG_ROOT, file)} must not import "${spec}" (${relToSrc})`
        ).toBe(false);
      }
    }
  });

  it('4. Gateway / ApplyProposalUseCase dışındaki hiçbir domain servisi doğrudan repository yazma metodu çağırmaz', () => {
    for (const file of domainFiles) {
      const code = fs.readFileSync(file, 'utf8');
      expect(code).not.toMatch(/\.\s*applyChanges\s*\(/);
      expect(code).not.toMatch(/\.\s*markStale\s*\(/);
      expect(code).not.toMatch(/\.\s*runInTransaction\s*\(/);
    }

    // Application katmanında da yalnızca ApplyProposalUseCase (ve port tanımı) applyChanges / markStale içerir
    const appFiles = collectTsFiles(path.join(SRC_ROOT, 'application'));
    for (const file of appFiles) {
      const base = path.basename(file);
      if (base === 'ports.ts' || base === 'apply-proposal.use-case.ts') continue;
      const code = fs.readFileSync(file, 'utf8');
      expect(
        /\.\s*(applyChanges|markStale)\s*\(/.test(code),
        `Unexpected direct repository write in ${path.relative(PKG_ROOT, file)}`
      ).toBe(false);
    }
  });

  it('5. Aşama 2 izolasyon kuralı: mevcut masaüstü uygulaması ve direct-procurement-core henüz change-impact-core import etmez', () => {
    const directCorePkg = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, 'packages/direct-procurement-core/package.json'),
        'utf8'
      )
    );
    const desktopPkg = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, 'apps/temin360-desktop/package.json'),
        'utf8'
      )
    );

    expect(Object.keys(directCorePkg.dependencies ?? {})).not.toContain(
      '@temin360/change-impact-core'
    );
    expect(Object.keys(desktopPkg.dependencies ?? {})).not.toContain(
      '@temin360/change-impact-core'
    );
  });
});
