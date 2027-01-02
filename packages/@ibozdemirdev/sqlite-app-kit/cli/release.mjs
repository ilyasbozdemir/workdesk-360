#!/usr/bin/env node
/**
 * Generic Release Orchestrator (SemVer bump + schema check + manifest freeze + git commit & tag)
 *
 * Kullanım:
 *   node cli/release.mjs --rc --patch --dry-run
 *   node cli/release.mjs --rc --patch --no-push
 *   node cli/release.mjs --channel stable
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { generateReleaseNotes } from './generate-release-notes.mjs'

const args = process.argv.slice(2)
const flags = {
  rc: args.includes('--rc'),
  patch: args.includes('--patch'),
  dryRun: args.includes('--dry-run'),
  noPush: args.includes('--no-push'),
  allowDirty: args.includes('--allow-dirty'),
  skipManifest: args.includes('--skip-manifest')
}

const chanIdx = args.indexOf('--channel')
const channel = chanIdx !== -1 && args[chanIdx + 1] ? args[chanIdx + 1] : flags.rc ? 'rc' : null
const manifestDir = path.resolve('src/schema-manifest')

function sh(cmd, silent = false) {
  return execSync(cmd, { encoding: 'utf-8', stdio: silent ? 'pipe' : 'inherit' })
}

function nextVersion(current, targetChannel, bumpPatch) {
  const m = current.trim().match(/^(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)\.(\d+))?$/)
  if (!m) throw new Error(`Geçersiz SemVer: ${current}`)
  const base = `${m[1]}.${m[2]}.${m[3]}`
  const curChan = m[4] || 'stable'
  const curIter = m[5] ? Number.parseInt(m[5], 10) : 0
  const nextChan = targetChannel || curChan

  if (nextChan === 'stable') {
    if (curChan !== 'stable') return base
    return `${m[1]}.${m[2]}.${Number.parseInt(m[3], 10) + (bumpPatch ? 1 : 0)}`
  }
  if (nextChan !== curChan) return `${base}-${nextChan}.1`
  return `${base}-${nextChan}.${Math.max(curIter + (bumpPatch ? 1 : 0), 1)}`
}

function freezeManifest(version) {
  const currentYaml = path.join(manifestDir, '1.0.0-current.yaml')
  if (!fs.existsSync(currentYaml)) return

  const isRc = version.includes('-rc.')
  const rcMatch = version.match(/-rc\.(\d+)$/)
  const subFolder = isRc ? 'rc' : version.includes('-beta.') ? 'beta' : version.includes('-alpha.') ? 'alpha' : 'stable'
  const targetDir = path.join(manifestDir, 'yaml', subFolder)
  const targetYaml = path.join(targetDir, `${version}.yaml`)

  console.log(`✔ Manifest donduruluyor: yaml/${subFolder}/${version}.yaml`)
  if (flags.dryRun) return

  fs.mkdirSync(targetDir, { recursive: true })
  const content = fs.readFileSync(currentYaml, 'utf-8').replace(/app:\s*[^\n]+/, `app: ${version}`)
  fs.writeFileSync(targetYaml, content, 'utf-8')

  if (!isRc) {
    const schemaMax = content.match(/schema_max:\s*(\d+)/)?.[1] || '1'
    const today = new Date().toISOString().split('T')[0]
    fs.writeFileSync(
      currentYaml,
      `app: 1.0.0-current\nschema_min: 1\nschema_max: ${schemaMax}\nrelease_date: "${today}"\nchanges: []\n`,
      'utf-8'
    )
  }

  if (isRc && rcMatch) {
    console.log(`  ℹ RC sürümü için aktif 1.0.0-current.yaml korunur (kopyalandı).`)
  }
}

function main() {
  const dirty = sh('git status --porcelain', true).trim()
  if (dirty && !flags.allowDirty && !flags.dryRun) {
    console.error('✖ Çalışma alanında commit edilmemiş değişiklikler var (--allow-dirty ile geçilebilir).')
    process.exit(1)
  }

  const pkgPath = path.resolve('package.json')
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
  const oldVersion = pkg.version
  const version = nextVersion(oldVersion, channel, flags.patch)
  const tag = `v${version}`

  console.log(`📌 Sürüm: ${oldVersion} → ${version} (${tag})`)
  if (!flags.dryRun && version !== oldVersion) {
    pkg.version = version
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8')
  }

  if (!flags.skipManifest) {
    freezeManifest(version)
  }

  const notes = generateReleaseNotes(tag, pkg.name)
  console.log('\n' + notes + '\n')

  if (flags.dryRun) {
    console.log('⚠️ DRY RUN — hiçbir git/dosya değişikliği yapılmadı.')
    return
  }

  sh('git add -A')
  sh(`git commit -m "chore: release ${tag}"`)
  sh(`git tag -a ${tag} -m "Release ${tag}"`)
  if (!flags.noPush) {
    sh('git push -u origin HEAD')
    sh(`git push origin ${tag}`)
  } else {
    console.log(`ℹ️ Push atlandı (--no-push). Manuel: git push -u origin HEAD && git push origin ${tag}`)
  }
}

main()
