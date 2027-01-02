#!/usr/bin/env node
/**
 * Generic Schema Manifest Compiler (YAML -> TypeScript)
 *
 * Kullanım:
 *   node cli/sync-manifests.mjs [--manifest-dir <dir>] [--check]
 */
import fs from 'node:fs'
import path from 'node:path'
import yaml from 'js-yaml'

function getArg(name, fallback) {
  const idx = process.argv.indexOf(name)
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback
}

function toTsLiteral(obj, indentLevel = 0) {
  const indent = '  '.repeat(indentLevel)
  const nextIndent = '  '.repeat(indentLevel + 1)

  if (obj === null) return 'null'
  if (obj === undefined) return 'undefined'
  if (typeof obj === 'number' || typeof obj === 'boolean') return String(obj)
  if (typeof obj === 'string') return JSON.stringify(obj)

  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]'
    if (obj.every((i) => typeof i === 'string' || typeof i === 'number') && obj.length <= 4) {
      return `[${obj.map((i) => JSON.stringify(i)).join(', ')}]`
    }
    return `[\n${obj.map((i) => `${nextIndent}${toTsLiteral(i, indentLevel + 1)}`).join(',\n')}\n${indent}]`
  }

  const keys = Object.keys(obj)
  if (keys.length === 0) return '{}'
  const entries = keys.map((key) => {
    const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key)
    return `${nextIndent}${safeKey}: ${toTsLiteral(obj[key], indentLevel + 1)}`
  })
  return `{\n${entries.join(',\n')}\n${indent}}`
}

export function compileYamlToTs(yamlPath) {
  const data = yaml.load(fs.readFileSync(yamlPath, 'utf-8'))
  if (!data || typeof data !== 'object') {
    throw new Error(`Geçersiz YAML verisi: ${yamlPath}`)
  }
  const banner = `/* eslint-disable */\n/**\n * Otomatik derlenmiş şema manifesti\n * Kaynak: ${path.basename(yamlPath)}\n */\n`
  return `${banner}export default ${toTsLiteral(data)};\n`
}

function main() {
  const manifestDir = path.resolve(getArg('--manifest-dir', 'src/schema-manifest'))
  const isCheck = process.argv.includes('--check')

  const mappings = []
  const currentYaml = path.join(manifestDir, '1.0.0-current.yaml')
  if (fs.existsSync(currentYaml)) {
    mappings.push({
      yamlPath: currentYaml,
      tsPath: path.join(manifestDir, 'versions', 'current.version.ts')
    })
  }

  const yamlRcDir = path.join(manifestDir, 'yaml', 'rc')
  if (fs.existsSync(yamlRcDir)) {
    for (const file of fs.readdirSync(yamlRcDir).filter((f) => f.endsWith('.yaml'))) {
      const m = file.match(/^.+?-rc\.(\d+)\.yaml$/)
      if (m) {
        mappings.push({
          yamlPath: path.join(yamlRcDir, file),
          tsPath: path.join(manifestDir, 'versions', 'rc', `rc.${m[1]}.ts`)
        })
      }
    }
  }

  let diffs = 0
  let updated = 0
  for (const { yamlPath, tsPath } of mappings) {
    const nextTs = compileYamlToTs(yamlPath)
    const prevTs = fs.existsSync(tsPath) ? fs.readFileSync(tsPath, 'utf-8') : ''
    if (nextTs.replace(/\r\n/g, '\n').trim() !== prevTs.replace(/\r\n/g, '\n').trim()) {
      if (isCheck) {
        console.error(`✖ [sync-manifests] Senkron değil: ${tsPath}`)
        diffs++
      } else {
        fs.mkdirSync(path.dirname(tsPath), { recursive: true })
        fs.writeFileSync(tsPath, nextTs, 'utf-8')
        console.log(`✔ [sync-manifests] Derlendi: ${path.basename(yamlPath)} -> ${path.basename(tsPath)}`)
        updated++
      }
    }
  }

  if (isCheck && diffs > 0) process.exit(1)
  if (isCheck) console.log('✔ [sync-manifests] Tüm manifestler senkron.')
  else if (updated === 0) console.log('✔ [sync-manifests] Değişiklik yok, manifestler güncel.')
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('sync-manifests.mjs')) {
  main()
}
