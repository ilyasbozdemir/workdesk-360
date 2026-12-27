import fs from 'fs'
import path, { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import JavaScriptObfuscator from 'javascript-obfuscator'
import type { ObfuscatorOptions } from 'javascript-obfuscator'

function collectRouteExports(source: string): { named: string[]; hasDefault: boolean } {
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  const named: string[] = []
  const namedRegex = /\bexport\s+const\s+(routes|[A-Za-z_$][\w$]*Routes)\s*=/g
  let match: RegExpExecArray | null
  while ((match = namedRegex.exec(stripped)) !== null) {
    named.push(match[1])
  }
  const hasDefault = /\bexport\s+default\b/.test(stripped)
  return { named, hasDefault }
}

function syncRendererRoutes(routesDir: string): boolean {
  if (!fs.existsSync(routesDir)) return false

  const files = fs
    .readdirSync(routesDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.routes\.tsx?$/.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'))

  const imports: string[] = []
  const spreads: string[] = []
  let groupIndex = 0

  for (const fileName of files) {
    const filePath = path.join(routesDir, fileName)
    const source = fs.readFileSync(filePath, 'utf8')
    const { named, hasDefault } = collectRouteExports(source)
    const importPath = `./${fileName.replace(/\.tsx?$/, '')}`

    if (named.length > 0) {
      const specifiers = named.map((name) => {
        const alias = `routeGroup${groupIndex++}`
        spreads.push(`  ...${alias}`)
        return `${name} as ${alias}`
      })
      imports.push(`import { ${specifiers.join(', ')} } from '${importPath}'`)
    }

    if (hasDefault) {
      const alias = `routeGroup${groupIndex++}`
      imports.push(`import ${alias} from '${importPath}'`)
      spreads.push(`  ...${alias}`)
    }
  }

  const formattedSpreads = spreads.map((item, idx) =>
    idx < spreads.length - 1 ? `${item},` : item
  )

  const nextContent = [
    '// Bu dosya electron-vite (dev/build) tarafından src/renderer/src/routes/*.routes.ts(x) dosyalarından otomatik üretilir.',
    '// Yeni bir *.routes.ts dosyası eklediğinizde elle düzenlemeniz gerekmez.',
    '',
    ...imports,
    '',
    'export const allTanstackRoutes = [',
    ...formattedSpreads,
    '] as const',
    ''
  ].join('\n')

  const outFile = path.join(routesDir, 'generatedRoutes.ts')
  const prevContent = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : null
  if (prevContent === nextContent) return false

  fs.writeFileSync(outFile, nextContent, 'utf8')
  return true
}

function autoRendererRoutesPlugin(routesDir: string): Plugin {
  const isRouteModule = (filePath: string): boolean => {
    const resolved = path.resolve(filePath)
    return path.dirname(resolved) === routesDir && /\.routes\.tsx?$/.test(resolved)
  }

  const runSync = (reason: string): void => {
    try {
      const changed = syncRendererRoutes(routesDir)
      if (changed) {
        console.info(`[auto-routes] ${reason}: generatedRoutes.ts güncellendi.`)
      }
    } catch (error) {
      console.error('[auto-routes] Rota senkronizasyonu başarısız oldu:', error)
    }
  }

  return {
    name: 'vite-plugin-auto-renderer-routes',
    buildStart() {
      runSync('buildStart')
    },
    configureServer(server) {
      runSync('devServer')
      server.watcher.add(routesDir)

      const onFsEvent = (filePath: string): void => {
        if (!isRouteModule(filePath)) return
        runSync(path.basename(filePath))
      }

      server.watcher.on('add', onFsEvent)
      server.watcher.on('change', onFsEvent)
      server.watcher.on('unlink', onFsEvent)
    }
  }
}

function copyTemplatePlatformTemplateAssetsPlugin(): Plugin {
  const sourceDir = resolve(
    '../../packages/template-platform/src/templates/ihtiyac-listesi/sablonlar'
  )

  const copy = (outDir: string): void => {
    if (!fs.existsSync(sourceDir)) return
    const targetDir = path.join(outDir, 'sablonlar')
    fs.mkdirSync(targetDir, { recursive: true })
    for (const entry of fs.readdirSync(sourceDir)) {
      if (!entry.endsWith('.hbs')) continue
      fs.copyFileSync(path.join(sourceDir, entry), path.join(targetDir, entry))
    }
  }

  return {
    name: 'vite-plugin-copy-template-platform-template-assets',
    writeBundle(options) {
      if (!options.dir) return
      copy(path.resolve(options.dir))
    }
  }
}

function controlledRendererObfuscator(shouldObfuscate: boolean): Plugin | null {
  if (!shouldObfuscate) return null

  const obfuscatorOptions: ObfuscatorOptions = {
    compact: true,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    debugProtection: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'hexadecimal',
    numbersToExpressions: false,
    renameGlobals: false,
    selfDefending: false,
    simplify: true,
    splitStrings: false,
    stringArray: true,
    stringArrayCallsTransform: true,
    stringArrayEncoding: ['base64'],
    stringArrayThreshold: 0.8,
    rotateStringArray: true,
    transformObjectKeys: false,
    unicodeEscapeSequence: false,
    sourceMap: false
  }

  return {
    name: 'vite-plugin-controlled-renderer-obfuscator',
    apply: 'build',
    enforce: 'post',
    async writeBundle(options, bundle) {
      // Rollup, generateBundle sonrasında dinamik import placeholder'larını (!~{...}~)
      // gerçek dosya adlarıyla değiştirir ve diske yazar.
      // Bu nedenle obfuscation işlemini writeBundle aşamasında diske yazılmış dosyalarda
      // çalıştırmak, dinamik chunk isimlerinin bozulmasını %100 engeller.
      const outDir = options.dir
      if (!outDir) return

      for (const fileName in bundle) {
        if (!fileName.endsWith('.js') && !fileName.endsWith('.mjs')) {
          continue
        }
        const targetPath = path.resolve(outDir, fileName)
        if (!fs.existsSync(targetPath)) continue

        try {
          const rawCode = fs.readFileSync(targetPath, 'utf8')
          const obfuscated = JavaScriptObfuscator.obfuscate(rawCode, obfuscatorOptions)
          fs.writeFileSync(targetPath, obfuscated.getObfuscatedCode(), 'utf8')
        } catch (error) {
          const msg = `[Obfuscator Kritik Hata] ${fileName} dosyasının karıştırılması başarısız oldu!`
          console.error(msg, error)
          throw new Error(
            `${msg} Üretim (production) güvenliği için karıştırılmamış JavaScript derlemesine izin verilmez. Hata detayı: ${
              error instanceof Error ? error.message : String(error)
            }`
          )
        }
      }
    }
  }
}

export default defineConfig(({ mode, command }) => {
  // Temin 360 masaüstü uygulaması varsayılan olarak 4734 m.22 Doğrudan Temin sürümüdür
  const edition = mode === 'full' ? 'full' : 'dogrudan-temin'
  const define = { 'import.meta.env.VITE_APP_EDITION': JSON.stringify(edition) }

  const isReleaseWorkflow =
    Boolean(process.env.BUILD_FOR_RELEASE) ||
    (Boolean(process.env.GITHUB_WORKFLOW) && /release/i.test(process.env.GITHUB_WORKFLOW || ''))

  const isTestOrCI =
    process.env.NODE_ENV === 'test' ||
    (Boolean(process.env.CI) && !isReleaseWorkflow) ||
    process.env.VITE_TEST === 'true' ||
    process.env.VITE_BYTECODE === 'false'

  const isBytecode =
    Boolean(process.env.BUILD_BYTECODE === 'true') ||
    (isReleaseWorkflow && process.env.VITE_BYTECODE !== 'false' && !isTestOrCI)

  const isProduction = (command === 'build' || process.env.NODE_ENV === 'production') && !isTestOrCI
  const obfuscator = controlledRendererObfuscator(isProduction)

  return {
    main: {
      define,
      plugins: [copyTemplatePlatformTemplateAssetsPlugin()],
      build: {
        bytecode: isBytecode,
        sourcemap: false,
        externalizeDeps: {
          exclude: [
            '@temin360/document-templates',
            '@worksuite-360/document-engine',
            '@workdesk-360/workflow-engine',
            '@worksuite-360/core',
            '@worksuite-360/export',
            '@temin360/direct-procurement-core',
            '@temin360/inventory-core',
            '@temin360/template-platform'
          ]
        }
      }
    },
    preload: {
      define,
      build: {
        bytecode: isBytecode,
        sourcemap: false,
        externalizeDeps: {
          exclude: [
            '@workdesk-360/workflow-engine',
            '@worksuite-360/core',
            '@worksuite-360/export',
            '@temin360/direct-procurement-core',
            '@temin360/inventory-core'
          ]
        }
      }
    },
    renderer: {
      define,
      resolve: {
        alias: {
          '@renderer': resolve('src/renderer/src'),
          '@workdesk-360/workflow-engine': resolve('../../packages/workflow-engine/src/index.ts'),
          '@worksuite-360/document-engine': resolve('../../packages/document-engine/src/index.ts'),
          '@temin360/document-templates': resolve('../../packages/document-templates/src/index.ts'),
          '@worksuite-360/core': resolve('../../packages/core/src/index.ts'),
          '@worksuite-360/export': resolve('../../packages/export/src/index.ts'),
          '@temin360/direct-procurement-core/contracts': resolve('../../packages/direct-procurement-core/src/contracts/index.ts'),
          '@temin360/direct-procurement-core/hooks': resolve('../../packages/direct-procurement-core/src/presentation/hooks/index.ts'),
          '@temin360/direct-procurement-core/text': resolve('../../packages/direct-procurement-core/src/shared/text/index.ts'),
          '@temin360/direct-procurement-core': resolve('../../packages/direct-procurement-core/src/index.ts'),
          '@temin360/inventory-core': resolve('../../packages/inventory-core/src/index.ts')
        }
      },
      optimizeDeps: {
        exclude: ['better-sqlite3', 'adm-zip']
      },
      build: {
        sourcemap: false
      },
      plugins: [
        autoRendererRoutesPlugin(resolve('src/renderer/src/routes')),
        react(),
        ...(obfuscator ? [obfuscator] : [])
      ]
    }
  }
})
