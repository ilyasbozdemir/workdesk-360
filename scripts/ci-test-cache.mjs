#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { join, relative, resolve } from 'node:path'

const REPO_ROOT = resolve(import.meta.dirname, '..')
const CACHE_DIR = join(REPO_ROOT, '.ci-test-cache')

const GLOBAL_FILES = [
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.github/workflows/ci.yml',
  'scripts/ci-test-cache.mjs'
]

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'out',
  'coverage',
  'test-results',
  'e2e-report',
  'e2e-screenshots',
  'e2e',
  '.ci-test-cache',
  '.turbo',
  '.next',
  'release',
  'build'
])

const IGNORED_FILES = new Set(['generated-loc.json', '.DS_Store', 'Thumbs.db'])

function parseArgs(argv) {
  const [command, ...rest] = argv
  const opts = {
    command,
    pkg: '',
    shard: '1/1',
    kind: 'unit',
    includeE2e: false,
    force: false,
    githubOutput: false
  }
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]
    if (arg === '--pkg' && rest[i + 1]) {
      opts.pkg = rest[++i]
    } else if (arg.startsWith('--pkg=')) {
      opts.pkg = arg.slice('--pkg='.length)
    } else if (arg === '--shard' && rest[i + 1]) {
      opts.shard = rest[++i]
    } else if (arg.startsWith('--shard=')) {
      opts.shard = arg.slice('--shard='.length)
    } else if (arg === '--kind' && rest[i + 1]) {
      opts.kind = rest[++i]
    } else if (arg.startsWith('--kind=')) {
      opts.kind = arg.slice('--kind='.length)
    } else if (arg === '--include-e2e') {
      opts.includeE2e = true
    } else if (arg === '--force') {
      opts.force = true
    } else if (arg === '--github-output') {
      opts.githubOutput = true
    }
  }
  return opts
}

function discoverWorkspaces() {
  const map = new Map()
  for (const group of ['packages', 'apps']) {
    const groupDir = join(REPO_ROOT, group)
    if (!existsSync(groupDir)) continue
    for (const entry of readdirSync(groupDir)) {
      const pkgDir = join(groupDir, entry)
      const pkgJsonPath = join(pkgDir, 'package.json')
      if (!existsSync(pkgJsonPath)) continue
      try {
        const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'))
        if (pkg?.name) {
          map.set(pkg.name, { name: pkg.name, dir: pkgDir, pkg })
        }
      } catch {
        // Ignore malformed package.json
      }
    }
  }
  return map
}

function collectTransitiveWorkspaceDeps(targetName, workspaces) {
  const visited = new Set()
  const stack = [targetName]

  while (stack.length > 0) {
    const current = stack.pop()
    if (visited.has(current)) continue
    const ws = workspaces.get(current)
    if (!ws) continue
    visited.add(current)

    const depGroups = [
      ws.pkg.dependencies,
      ws.pkg.devDependencies,
      ws.pkg.peerDependencies,
      ws.pkg.optionalDependencies
    ]
    for (const group of depGroups) {
      if (!group || typeof group !== 'object') continue
      for (const depName of Object.keys(group)) {
        if (workspaces.has(depName) && !visited.has(depName)) {
          stack.push(depName)
        }
      }
    }
  }

  return Array.from(visited).sort()
}

function collectFiles(dir, out = [], includeE2e = false) {
  if (!existsSync(dir)) return out
  const entries = readdirSync(dir).sort()
  for (const entry of entries) {
    if (IGNORED_FILES.has(entry)) continue
    if (IGNORED_DIRS.has(entry) && !(includeE2e && entry === 'e2e')) continue
    const fullPath = join(dir, entry)
    let st
    try {
      st = statSync(fullPath)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      collectFiles(fullPath, out, includeE2e)
    } else if (st.isFile()) {
      if (entry.endsWith('.log') || entry.endsWith('.tsbuildinfo')) continue
      out.push(fullPath)
    }
  }
  return out
}

function computePackageHash(targetName, shard, workspaces, options = {}) {
  const includeE2e = Boolean(options.includeE2e)
  const kind = options.kind || 'unit'
  const targets = targetName
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const depSet = new Set()
  for (const t of targets) {
    for (const d of collectTransitiveWorkspaceDeps(t, workspaces)) {
      depSet.add(d)
    }
  }
  const deps = Array.from(depSet).sort()
  if (deps.length === 0) {
    throw new Error(`Workspace package not found: ${targetName}`)
  }

  const hasher = createHash('sha256')
  hasher.update(`kind:${kind}\n`)
  hasher.update(`pkg:${targets.join(',')}\n`)
  hasher.update(`shard:${shard}\n`)
  hasher.update(`e2e:${includeE2e ? '1' : '0'}\n`)
  hasher.update(`node:${process.versions.node.split('.')[0]}\n`)
  hasher.update(`platform:${process.platform}\n`)
  hasher.update(`deps:${deps.join(',')}\n`)

  for (const relGlobal of GLOBAL_FILES) {
    const absGlobal = join(REPO_ROOT, relGlobal)
    if (existsSync(absGlobal)) {
      hasher.update(`GLOBAL:${relGlobal}\n`)
      hasher.update(readFileSync(absGlobal))
      hasher.update('\n')
    }
  }

  let fileCount = 0
  for (const depName of deps) {
    const ws = workspaces.get(depName)
    const files = collectFiles(ws.dir, [], includeE2e)
    for (const filePath of files) {
      const rel = relative(REPO_ROOT, filePath).replace(/\\/g, '/')
      hasher.update(`FILE:${rel}\n`)
      hasher.update(readFileSync(filePath))
      hasher.update('\n')
      fileCount++
    }
  }

  return { hash: hasher.digest('hex'), deps, fileCount }
}

function safeId(value) {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

function writeGithubOutput(outputs) {
  const outputPath = process.env.GITHUB_OUTPUT
  if (!outputPath) return
  const lines = Object.entries(outputs).map(([k, v]) => `${k}=${v}`)
  appendFileSync(outputPath, `${lines.join('\n')}\n`, 'utf8')
}

function getMarkerInfo(pkg, shard, workspaces, options = {}) {
  const kind = options.kind || 'unit'
  const { hash, deps, fileCount } = computePackageHash(pkg, shard, workspaces, options)
  const shortHash = hash.slice(0, 16)
  const prefix = kind === 'unit' ? safeId(pkg) : `${safeId(kind)}__${safeId(pkg).slice(0, 48)}`
  const markerName = `${prefix}__shard-${safeId(shard)}__${shortHash}.passed`
  const markerPath = join(CACHE_DIR, markerName)
  return { hash, shortHash, deps, fileCount, markerName, markerPath }
}

function writeMarker(markerPath, info, pkg, shard) {
  mkdirSync(CACHE_DIR, { recursive: true })
  const payload = {
    pkg,
    shard,
    hash: info.hash,
    commit: process.env.GITHUB_SHA || 'local',
    passedAt: new Date().toISOString(),
    deps: info.deps,
    fileCount: info.fileCount
  }
  writeFileSync(markerPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (!opts.command || !opts.pkg || !['check', 'run', 'record', 'hash'].includes(opts.command)) {
    console.error(
      'Usage: node scripts/ci-test-cache.mjs <check|run|record|hash> --pkg <name> [--shard <x/y>] [--kind <unit|build|e2e>] [--include-e2e] [--force] [--github-output]'
    )
    process.exit(1)
  }

  const workspaces = discoverWorkspaces()
  const info = getMarkerInfo(opts.pkg, opts.shard, workspaces, {
    kind: opts.kind,
    includeE2e: opts.includeE2e
  })
  const hit = !opts.force && existsSync(info.markerPath)

  if (opts.command === 'hash') {
    console.log(info.hash)
    return
  }

  if (opts.command === 'check') {
    console.log(
      `[ci-test-cache] ${hit ? 'HIT' : 'MISS'} ${opts.pkg} (shard ${opts.shard}) | hash=${info.shortHash} | deps=${info.deps.length} | files=${info.fileCount}`
    )
    if (opts.githubOutput || process.env.GITHUB_OUTPUT) {
      writeGithubOutput({
        hit: hit ? 'true' : 'false',
        hash: info.shortHash,
        marker: info.markerName
      })
    }
    return
  }

  if (opts.command === 'record') {
    writeMarker(info.markerPath, info, opts.pkg, opts.shard)
    console.log(`[ci-test-cache] RECORDED ${info.markerName}`)
    return
  }

  // run
  if (hit) {
    console.log(
      `[ci-test-cache] SKIP (cache HIT) ${opts.pkg} (shard ${opts.shard}) | hash=${info.shortHash} — unchanged since last passing run.`
    )
    return
  }

  const targetWs = workspaces.get(opts.pkg)
  const testScript = String(targetWs?.pkg?.scripts?.test || '')
  const useShard = Boolean(opts.shard && opts.shard !== '1/1')
  const isElectronRunner = testScript.includes('test-electron.js')

  let cmd = 'pnpm'
  let args = ['--filter', opts.pkg, 'test']
  let cwd = REPO_ROOT

  if (useShard && isElectronRunner && targetWs) {
    cmd = process.execPath
    args = ['scripts/test-electron.js', 'run', `--shard=${opts.shard}`]
    cwd = targetWs.dir
  } else if (useShard) {
    args = ['--filter', opts.pkg, 'exec', 'vitest', 'run', `--shard=${opts.shard}`]
  }

  console.log(
    `[ci-test-cache] RUN (cache MISS) ${opts.pkg} (shard ${opts.shard}) | hash=${info.shortHash} | deps=${info.deps.length} | files=${info.fileCount}`
  )
  console.log(`[ci-test-cache] > ${cmd} ${args.join(' ')}`)

  const result = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32' && cmd === 'pnpm'
  })

  if (result.status === 0) {
    writeMarker(info.markerPath, info, opts.pkg, opts.shard)
    console.log(`[ci-test-cache] PASSED & CACHED ${info.markerName}`)
  } else {
    console.error(`[ci-test-cache] FAILED (exit ${result.status ?? 1}) — marker not saved.`)
  }
  process.exit(result.status ?? 1)
}

main()
