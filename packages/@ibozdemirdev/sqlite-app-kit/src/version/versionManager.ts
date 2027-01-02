import { execSync } from 'node:child_process'
import fs from 'node:fs'
import yaml from 'js-yaml'

export type Channel = 'alpha' | 'beta' | 'rc' | 'stable'

export interface ChannelMeta {
  name: string
  label: string
  header: string
  description: string
  isPrerelease: boolean
}

export interface VersionPolicy {
  versioning: {
    scheme: 'semver'
    channels: Channel[]
    channelOrder: Record<Channel, number>
    defaultChannel: Channel
    tagPrefix: string
    prerelease: {
      allowAutoUpdate: boolean
      allowChannelUpgrade: boolean
      allowChannelDowngrade: boolean
    }
    channelMeta: Record<Channel, ChannelMeta>
  }
}

export interface ParsedVersion {
  raw: string
  hasPrefix: boolean
  major: number
  minor: number
  patch: number
  channel: Channel
  iteration: number
  isPrerelease: boolean
  baseVersion: string
}

export interface ComputeVersionOptions {
  channel?: Channel | string
  rc?: boolean
  patch?: boolean
  policy?: VersionPolicy
}

export const DEFAULT_VERSION_POLICY: VersionPolicy = {
  versioning: {
    scheme: 'semver',
    channels: ['alpha', 'beta', 'rc', 'stable'],
    channelOrder: { alpha: 1, beta: 2, rc: 3, stable: 4 },
    defaultChannel: 'rc',
    tagPrefix: 'v',
    prerelease: {
      allowAutoUpdate: true,
      allowChannelUpgrade: true,
      allowChannelDowngrade: false
    },
    channelMeta: {
      alpha: {
        name: 'Alpha',
        label: 'Geliştirici / Alpha',
        header: '🚀 **{appName} {tag} (Alpha)**',
        description: 'Geliştirme aşamasındaki deneysel sürümdür.',
        isPrerelease: true
      },
      beta: {
        name: 'Beta',
        label: 'Erken Erişim (Beta)',
        header: '🚀 **{appName} {tag} (Beta)**',
        description: 'Erken erişim sürümüdür.',
        isPrerelease: true
      },
      rc: {
        name: 'Release Candidate',
        label: 'Sürüm Adayı (RC)',
        header: '🎯 **{appName} {tag} (Release Candidate)**',
        description: 'Kararlı sürüm öncesi doğrulama sürümüdür.',
        isPrerelease: true
      },
      stable: {
        name: 'Stable',
        label: 'Kararlı Sürüm',
        header: '✨ **{appName} {tag} (Kararlı Sürüm)**',
        description: 'Kararlı üretim sürümüdür.',
        isPrerelease: false
      }
    }
  }
}

export function validateVersionPolicy(policy: unknown): VersionPolicy {
  const obj = policy as VersionPolicy
  const v = obj?.versioning
  if (!v || v.scheme !== 'semver') {
    throw new Error('Geçersiz version-policy: scheme "semver" olmalıdır.')
  }
  if (!Array.isArray(v.channels) || v.channels.length === 0) {
    throw new Error('Geçersiz version-policy: channels boş olamaz.')
  }
  if (!v.defaultChannel || !v.channels.includes(v.defaultChannel)) {
    throw new Error(`Geçersiz defaultChannel: ${String(v.defaultChannel)}`)
  }
  return obj
}

export function loadVersionPolicy(policyPath: string): VersionPolicy {
  if (!fs.existsSync(policyPath)) {
    throw new Error(`Sürüm politikası dosyası bulunamadı: ${policyPath}`)
  }
  const raw = fs.readFileSync(policyPath, 'utf-8')
  const parsed = yaml.load(raw)
  return validateVersionPolicy(parsed)
}

export function parseVersion(rawVersion: string): ParsedVersion {
  const trimmed = rawVersion.trim()
  const hasPrefix = trimmed.startsWith('v')
  const clean = hasPrefix ? trimmed.slice(1) : trimmed
  const match = clean.match(/^(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)\.(\d+))?$/)
  if (!match) {
    throw new Error(`Geçersiz SemVer sürüm dizesi: "${rawVersion}"`)
  }

  const major = Number.parseInt(match[1], 10)
  const minor = Number.parseInt(match[2], 10)
  const patch = Number.parseInt(match[3], 10)
  const channel = (match[4] as Channel | undefined) ?? 'stable'
  const iteration = match[5] ? Number.parseInt(match[5], 10) : 0

  return {
    raw: trimmed,
    hasPrefix,
    major,
    minor,
    patch,
    channel,
    iteration,
    isPrerelease: channel !== 'stable',
    baseVersion: `${major}.${minor}.${patch}`
  }
}

export function compareVersions(a: string, b: string, policy = DEFAULT_VERSION_POLICY): number {
  const pa = parseVersion(a)
  const pb = parseVersion(b)

  if (pa.major !== pb.major) return pa.major - pb.major
  if (pa.minor !== pb.minor) return pa.minor - pb.minor
  if (pa.patch !== pb.patch) return pa.patch - pb.patch

  const order = policy.versioning.channelOrder
  if (order[pa.channel] !== order[pb.channel]) {
    return order[pa.channel] - order[pb.channel]
  }
  return pa.iteration - pb.iteration
}

export function computeNextVersion(currentVersion: string, options: ComputeVersionOptions = {}): string {
  const policy = options.policy ?? DEFAULT_VERSION_POLICY
  const parsed = parseVersion(currentVersion)
  const targetChannel = (options.rc ? 'rc' : options.channel || parsed.channel) as Channel
  const order = policy.versioning.channelOrder

  if (!(targetChannel in order)) {
    throw new Error(`Desteklenmeyen kanal: "${String(targetChannel)}"`)
  }

  if (order[targetChannel] < order[parsed.channel] && !policy.versioning.prerelease.allowChannelDowngrade) {
    throw new Error(`Kanal düşürmesi yasak: ${parsed.channel} → ${targetChannel}`)
  }

  if (targetChannel === 'stable') {
    if (parsed.isPrerelease) return parsed.baseVersion
    return `${parsed.major}.${parsed.minor}.${parsed.patch + (options.patch ? 1 : 0)}`
  }

  if (targetChannel !== parsed.channel) {
    return `${parsed.baseVersion}-${targetChannel}.1`
  }

  const nextIter = parsed.iteration + (options.patch ? 1 : 0)
  return `${parsed.baseVersion}-${targetChannel}.${Math.max(nextIter, 1)}`
}

export function getReleaseHeader(tag: string, appName = 'App', policy = DEFAULT_VERSION_POLICY): string {
  const parsed = parseVersion(tag)
  const meta = policy.versioning.channelMeta[parsed.channel]
  return meta.header.replaceAll('{tag}', tag).replaceAll('{appName}', appName)
}

export function checkTagExists(tag: string, cwd = process.cwd()): boolean {
  try {
    const out = execSync(`git tag -l "${tag}"`, { cwd, encoding: 'utf-8', stdio: 'pipe' }).trim()
    return out === tag
  } catch {
    return false
  }
}
