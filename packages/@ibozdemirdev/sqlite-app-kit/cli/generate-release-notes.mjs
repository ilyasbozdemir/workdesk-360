#!/usr/bin/env node
/**
 * Generic Release Notes (Changelog) Üretici
 * Kullanım:
 *   node cli/generate-release-notes.mjs <tag> [outputFile] [--app-name "MyApp"]
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'

function execSilent(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf-8', stdio: 'pipe' }).trim()
  } catch {
    return ''
  }
}

export function generateReleaseNotes(tag, appName = 'App') {
  const prevTag = execSilent(`git describe --tags --abbrev=0 "${tag}^"`)
  const range = prevTag ? `"${prevTag}..HEAD"` : '-n 25'
  const logOutput = execSilent(`git log ${range} --pretty=format:"%h%x09%s"`)

  const categories = {
    feat: { title: '🚀 Yeni Özellikler', items: [] },
    fix: { title: '🐛 Hata Düzeltmeleri', items: [] },
    refactor: { title: '⚡ Refaktör & Performans', items: [] },
    test: { title: '🧪 Test & Kalite', items: [] },
    docs: { title: '📝 Dokümantasyon', items: [] },
    other: { title: '🔧 Diğer Değişiklikler', items: [] }
  }

  for (const line of logOutput.split('\n').filter(Boolean)) {
    const [hash, ...rest] = line.split('\t')
    const msg = rest.join('\t').trim()
    if (!msg || msg.startsWith('chore: release')) continue
    const lower = msg.toLowerCase()
    if (lower.startsWith('feat')) categories.feat.items.push(`- ${msg.replace(/^feat(\([^)]+\))?:\s*/i, '')} (\`${hash}\`)`)
    else if (lower.startsWith('fix')) categories.fix.items.push(`- ${msg.replace(/^fix(\([^)]+\))?:\s*/i, '')} (\`${hash}\`)`)
    else if (lower.startsWith('refactor') || lower.startsWith('perf')) categories.refactor.items.push(`- ${msg.replace(/^(refactor|perf)(\([^)]+\))?:\s*/i, '')} (\`${hash}\`)`)
    else if (lower.startsWith('test')) categories.test.items.push(`- ${msg.replace(/^test(\([^)]+\))?:\s*/i, '')} (\`${hash}\`)`)
    else if (lower.startsWith('docs')) categories.docs.items.push(`- ${msg.replace(/^docs(\([^)]+\))?:\s*/i, '')} (\`${hash}\`)`)
    else categories.other.items.push(`- ${msg} (\`${hash}\`)`)
  }

  const lines = [`**${appName} ${tag}**`, '', '### Bu Sürümdeki Değişiklikler', '']
  let any = false
  for (const cat of Object.values(categories)) {
    if (cat.items.length > 0) {
      any = true
      lines.push(`#### ${cat.title}`, ...cat.items, '')
    }
  }
  if (!any) lines.push('- Genel iyileştirmeler ve bakım çalışması yapıldı.')
  if (prevTag) lines.push('', '---', `*Önceki sürümden (${prevTag}) bu yana.*`)
  return lines.join('\n')
}

function main() {
  const args = process.argv.slice(2)
  const appIdx = args.indexOf('--app-name')
  const appName = appIdx !== -1 && args[appIdx + 1] ? args[appIdx + 1] : 'App'
  const positional = args.filter((a, i) => !a.startsWith('--') && i !== appIdx + 1)
  const tag = positional[0] || execSilent('git describe --tags --abbrev=0 HEAD') || 'v1.0.0'
  const notes = generateReleaseNotes(tag, appName)
  if (positional[1]) {
    fs.writeFileSync(positional[1], notes, 'utf-8')
    console.log(`✔ Release notes yazıldı: ${positional[1]}`)
  } else {
    console.log(notes)
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('generate-release-notes.mjs')) {
  main()
}
