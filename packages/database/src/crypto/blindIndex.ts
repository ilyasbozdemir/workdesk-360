import crypto from 'crypto'
import type { BlindIndexDomain, DerivedWorkspaceKeys } from './types'

/**
 * Kör indeks (HMAC-SHA256) hesaplamadan önce alanı kanonik biçime dönüştürür.
 * Boş veya geçersiz değerler için `null` döner (SQLite kısmi UNIQUE indeksleriyle tam uyumlu).
 */
export function normalizeForBlindIndex(
  rawValue: unknown,
  domain: BlindIndexDomain
): string | null {
  if (rawValue === null || rawValue === undefined) return null
  const str = String(rawValue).trim()
  if (str.length === 0) return null

  switch (domain) {
    case 'vkn':
    case 'tckn': {
      const digits = str.replace(/\D+/g, '')
      return digits.length > 0 ? digits : null
    }
    case 'iban': {
      const clean = str.replace(/\s+/g, '').toUpperCase()
      return clean.length > 0 ? clean : null
    }
    case 'sicil': {
      const clean = str.replace(/\s+/g, ' ').trim().toUpperCase()
      return clean.length > 0 ? clean : null
    }
    case 'email': {
      const clean = str.trim().toLowerCase()
      return clean.length > 0 ? clean : null
    }
  }
}

/**
 * Anahtarlı HMAC-SHA256 tabanlı 128-bit (32 hex karakter) deterministik kör indeks üretir.
 * Anahtar (`bikIndex`) SQLite veya kaynak kodda tutulmadığından çevrimdışı sözlük saldırılarına kapalıdır.
 */
export function computeBlindIndex(
  rawValue: unknown,
  keys: DerivedWorkspaceKeys,
  domain: BlindIndexDomain
): string | null {
  const normalized = normalizeForBlindIndex(rawValue, domain)
  if (!normalized) return null

  const payload = `temin360:bidx:v1:${domain}:${normalized}`
  return crypto
    .createHmac('sha256', keys.bikIndex)
    .update(payload, 'utf8')
    .digest('hex')
    .slice(0, 32)
}
