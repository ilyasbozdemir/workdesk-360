import { net } from 'electron'

export const OFFLINE_ERROR_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'ECONNREFUSED',
  'ERR_NETWORK_IO_SUSPENDED'
])

export function isNetworkOnline(): boolean {
  return net.isOnline()
}

export function isOfflineError(err: unknown): boolean {
  if (!isNetworkOnline()) return true
  if (!err || typeof err !== 'object') return false
  const record = err as { code?: string; cause?: { code?: string } }
  const code = record.code ?? record.cause?.code
  return Boolean(code && OFFLINE_ERROR_CODES.has(code))
}

export function createOfflineError(
  message = 'İnternet bağlantısı yok (çevrimdışı mod).'
): Error & { code: string } {
  return Object.assign(new Error(message), { code: 'ENETUNREACH' })
}

export async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  maxRetries = 3,
  logPrefix = '[Network]'
): Promise<Response> {
  if (!isNetworkOnline()) {
    throw createOfflineError()
  }

  let attempt = 0
  let delay = 500
  while (attempt < maxRetries) {
    try {
      const res = await fetch(url, options)
      if ((res.status >= 500 && res.status < 600) || res.status === 429) {
        attempt++
        if (attempt >= maxRetries) return res
        console.warn(
          `${logPrefix} Geçici sunucu hatası (${res.status}), ${delay}ms sonra tekrar deneniyor... (Deneme ${attempt}/${maxRetries})`
        )
        await new Promise((r) => setTimeout(r, delay))
        delay *= 2
        continue
      }
      return res
    } catch (err) {
      if (isOfflineError(err)) {
        throw err
      }
      attempt++
      if (attempt >= maxRetries) throw err
      console.warn(
        `${logPrefix} Ağ hatası, ${delay}ms sonra tekrar deneniyor... (Deneme ${attempt}/${maxRetries})`,
        err
      )
      await new Promise((r) => setTimeout(r, delay))
      delay *= 2
    }
  }

  return fetch(url, options)
}
