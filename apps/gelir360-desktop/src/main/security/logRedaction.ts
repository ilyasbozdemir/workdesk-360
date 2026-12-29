import fs from 'fs'
import path from 'path'

/**
 * Loglar, hata bildirimleri ve mutasyon izleyici için merkezi hassas veri redaksiyonu.
 * IBAN, 11 haneli kimlik no, e-posta, telefon, Bearer jeton ve parola/API anahtarı kalıplarını maskeler.
 */
export function redactSensitiveText(input: string): string {
  if (!input) return input
  return input
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [TOKEN_MASKELENDI]')
    .replace(
      /((?:smtp_?pass|password|adminPassword|api_?key|client_?secret|refresh_?token|access_?token|ekapPassword|sync_server_token)\s*[:=]\s*["']?)([^"'\s,;}\]]+)/gi,
      '$1[SIR_MASKELENDI]'
    )
    .replace(/\bTR\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, '[IBAN_MASKELENDI]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EPOSTA_MASKELENDI]')
    .replace(
      /(?<!\d)(?:\+90|0)?\s?\(?5\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g,
      '[TELEFON_MASKELENDI]'
    )
    .replace(/(?<!\d)\d{11}(?!\d)/g, '[KIMLIK_MASKELENDI]')
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (err: any) {
    // EPERM: süreç başka kullanıcıda ama canlı; ESRCH: süreç artık yok
    return err?.code === 'EPERM'
  }
}

/**
 * Uygulama açılışında önceki ani çökmelerden kalmış sahipsiz `userData/dtm_temp/<pid>_*`
 * dizinlerini temizler. Canlı bir PID'e ait aktif çalışma dizinlerine kesinlikle dokunmaz.
 */
export function cleanupOrphanedTempDirs(
  dtmTempRoot: string,
  currentPid: number = process.pid
): number {
  if (!dtmTempRoot || !fs.existsSync(dtmTempRoot)) return 0
  let removed = 0
  try {
    const entries = fs.readdirSync(dtmTempRoot, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const match = /^(\d+)_/.exec(entry.name)
      if (!match) continue
      const dirPid = Number(match[1])
      if (dirPid === currentPid || isPidAlive(dirPid)) continue
      try {
        fs.rmSync(path.join(dtmTempRoot, entry.name), { recursive: true, force: true })
        removed++
      } catch {
        // Kilitli veya erişilemeyen dizin atlanır
      }
    }
  } catch {
    // Dizin okunamadıysa sessiz geç
  }
  return removed
}
