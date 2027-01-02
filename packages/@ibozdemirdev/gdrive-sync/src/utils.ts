import type { GDriveFile } from './types'

export const cleanSecret = (value?: string | null): string =>
  (value ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/[\r\n\s]+/g, '')

export const cleanAccessToken = (value?: string | null): string =>
  (value ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^Bearer\s+/i, '')
    .replace(/[\r\n\s]+/g, '')

export function isSupportedBackup(fileName: string, extensions: string[] = ['temin']): boolean {
  const lower = fileName.toLowerCase()
  return extensions.some((ext) => lower.endsWith('.' + ext.replace(/^\./, '').toLowerCase()))
}

export function formatFileSize(bytes?: string | number): string {
  if (!bytes) return '—'
  const num = Number(bytes)
  if (isNaN(num)) return '—'
  if (num < 1024) return `${num} B`
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
  return `${(num / (1024 * 1024)).toFixed(2)} MB`
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function extractProjectRootName(filename: string, extension = 'temin'): string {
  if (!filename) return ''
  const extRegex = new RegExp(`\\.${escapeRegExp(extension.replace(/^\./, ''))}$`, 'i')
  return filename
    .trim()
    .replace(extRegex, '')
    .replace(/_\d{4}[-_.]\d{2}[-_.]\d{2}(?:[-_.T]\d{2}[-_.]\d{2}(?:[-_.]\d{2})?)?$/i, '')
    .replace(/_surum\s*#?\d+$/i, '')
    .trim()
}

export function isBackupOfProject(
  cloudFileName: string,
  projectRoot: string,
  cloudProjectRootProp?: string,
  extension = 'temin'
): boolean {
  if (!cloudFileName || !projectRoot) return false
  const rootLower = projectRoot.trim().toLowerCase()
  if (!rootLower) return false

  if (cloudProjectRootProp && cloudProjectRootProp.trim().toLowerCase() === rootLower) {
    return true
  }

  const extRegex = new RegExp(`\\.${escapeRegExp(extension.replace(/^\./, ''))}$`, 'i')
  const cleanCloud = cloudFileName.trim().toLowerCase().replace(extRegex, '')
  if (cleanCloud === rootLower) return true
  if (!cleanCloud.startsWith(rootLower + '_')) return false

  const remainder = cleanCloud.slice(rootLower.length + 1)
  const isDatePattern =
    /^\d{4}[-_.]\d{2}[-_.]\d{2}(?:[-_.T]\d{2}[-_.]\d{2}(?:[-_.]\d{2})?)?$/i.test(remainder)
  const isSurumPattern = /^surum\s*#?\d+$/i.test(remainder)
  return isDatePattern || isSurumPattern
}

export function parseBackupFilenameTimestamp(filename: string, extension = 'temin'): number | null {
  if (!filename) return null
  const ext = escapeRegExp(extension.replace(/^\./, ''))
  const regex = new RegExp(
    `_(\\d{4})[-_.](\\d{2})[-_.](\\d{2})[-_.T](\\d{2})[-_.](\\d{2})(?:[-_.](\\d{2}))?(?:\\.${ext})?$`,
    'i'
  )
  const match = filename.match(regex)
  if (!match) return null
  const [, y, m, d, hh, mm, ss] = match
  const time = new Date(
    parseInt(y, 10),
    parseInt(m, 10) - 1,
    parseInt(d, 10),
    parseInt(hh, 10),
    parseInt(mm, 10),
    ss ? parseInt(ss, 10) : 0
  ).getTime()
  return isNaN(time) ? null : time
}

export function getCloudFileTimestamp(f: GDriveFile, extension = 'temin'): number {
  const modified = f.modifiedTime ? new Date(f.modifiedTime).getTime() : 0
  const created = f.createdTime ? new Date(f.createdTime).getTime() : 0
  const parsed = parseBackupFilenameTimestamp(f.name, extension) || 0
  return Math.max(modified, created, parsed)
}

export function sortCloudBackups(files: GDriveFile[], extension = 'temin'): GDriveFile[] {
  return [...files].sort((a, b) => getCloudFileTimestamp(b, extension) - getCloudFileTimestamp(a, extension))
}
