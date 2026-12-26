import { computeBlindIndex } from './blindIndex'
import {
  buildFieldScope,
  decryptFieldValue,
  encryptFieldValue,
  isEncryptedEnvelope
} from './fieldCryptoCodec'
import type { BlindIndexDomain, DerivedWorkspaceKeys } from './types'

export interface BlindIndexColumnSpec {
  sourceColumn: string
  indexColumn: string
  domain: BlindIndexDomain
}

export interface SensitiveTablePolicy {
  tableName: string
  encryptedColumns: readonly string[]
  blindIndexes?: readonly BlindIndexColumnSpec[]
}

/**
 * TEMİN 360 Alan Bazlı Veri Sınıflandırma Politikası (L4 + L3).
 * Mimari karar gereği:
 * - Bütün tablolar otomatik şifrelenmez; yalnızca hassas kişisel, kimlik, vergi, banka,
 *   iletişim, komisyon üye bilgileri ve belge snapshot/JSON alanları şifrelenir.
 * - `TANIM_Firma.unvan` ve `TANIM_Personel.ad_soyad` L2 (kurumsal süreç/sıralama verisi)
 *   olarak açık bırakılır.
 */
export const SENSITIVE_TABLE_POLICIES: readonly SensitiveTablePolicy[] = [
  {
    tableName: 'TANIM_Firma',
    encryptedColumns: [
      'tc_kimlik_no',
      'dogum_tarihi',
      'vergi_no',
      'iban',
      'hesap_no',
      'sube_kodu_adi',
      'adres',
      'telefon',
      'faks',
      'email',
      'kep_adresi',
      'mersis_no',
      'ticaret_sicil_no',
      'oda_sicil_no',
      'ilgili_adi',
      'imza_yetkilisi',
      'kara_liste_neden'
    ],
    blindIndexes: [
      { sourceColumn: 'vergi_no', indexColumn: 'vergi_no_bidx', domain: 'vkn' },
      { sourceColumn: 'tc_kimlik_no', indexColumn: 'tc_kimlik_no_bidx', domain: 'tckn' },
      { sourceColumn: 'iban', indexColumn: 'iban_bidx', domain: 'iban' }
    ]
  },
  {
    tableName: 'TANIM_FirmaBankaHesabi',
    encryptedColumns: ['iban', 'hesap_no', 'hesap_sahibi', 'sube_kodu_adi', 'notlar'],
    blindIndexes: [{ sourceColumn: 'iban', indexColumn: 'iban_bidx', domain: 'iban' }]
  },
  {
    tableName: 'TANIM_FirmaKisi',
    encryptedColumns: ['ad_soyad', 'telefon', 'dahili', 'cep_telefonu', 'email', 'notlar'],
    blindIndexes: [{ sourceColumn: 'email', indexColumn: 'email_bidx', domain: 'email' }]
  },
  {
    tableName: 'TANIM_FirmaIletisimNotu',
    encryptedColumns: ['gorusulen_kisi', 'gorusen_kisi', 'not_metni', 'sonraki_adim']
  },
  {
    tableName: 'TANIM_Personel',
    encryptedColumns: ['sicil_no', 'telefon', 'eposta', 'notlar', 'avatar'],
    blindIndexes: [
      { sourceColumn: 'sicil_no', indexColumn: 'sicil_no_bidx', domain: 'sicil' },
      { sourceColumn: 'eposta', indexColumn: 'eposta_bidx', domain: 'email' }
    ]
  },
  {
    tableName: 'TANIM_PersonelUnvanGecmisi',
    encryptedColumns: ['aciklama', 'dayanak_belge']
  },
  {
    tableName: 'DATA_TeminFirma',
    encryptedColumns: [
      'ilgili_kisi',
      'telefon',
      'email',
      'notlar',
      'teknik_uygunluk_notu',
      'kazanma_nedeni',
      'red_nedeni'
    ]
  },
  {
    tableName: 'faturalar',
    encryptedColumns: ['tedarikci_vkn', 'aciklama', 'iptal_nedeni'],
    blindIndexes: [
      { sourceColumn: 'tedarikci_vkn', indexColumn: 'tedarikci_vkn_bidx', domain: 'vkn' }
    ]
  },
  {
    tableName: 'DATA_TeminBelgeSnapshot',
    encryptedColumns: ['veri_json']
  },
  {
    tableName: 'DATA_TeminBelgeRevizyon',
    encryptedColumns: ['veri_json']
  },
  {
    tableName: 'DATA_TeminBelge',
    encryptedColumns: ['veri_json']
  },
  {
    tableName: 'DATA_DosyaSablonVeri',
    encryptedColumns: ['veri_json']
  },
  {
    tableName: 'DATA_DosyaRevizyon',
    encryptedColumns: ['veri_json', 'icerik_html']
  },
  {
    tableName: 'DATA_IhtiyacRaporu',
    encryptedColumns: ['belge_snapshot_json', 'notlar']
  },
  {
    tableName: 'DATA_TeminKomisyon',
    encryptedColumns: ['ad_soyad', 'unvan', 'gorev', 'rol', 'vekalet_unvani', 'birim']
  },
  {
    tableName: 'DATA_TeminKomisyonHistory',
    encryptedColumns: ['snapshot_data']
  },
  {
    tableName: 'DATA_NotVeGorev',
    encryptedColumns: ['icerik']
  },
  {
    tableName: 'WORKFLOW_NotificationOutbox',
    encryptedColumns: ['recipient', 'payload_json']
  }
]

const POLICY_BY_TABLE_UPPER = new Map<
  string,
  {
    policy: SensitiveTablePolicy
    encryptedColSetLower: Map<string, string>
    blindBySourceLower: Map<string, BlindIndexColumnSpec>
  }
>()

const GLOBAL_BLIND_INDEX_BY_SOURCE_LOWER = new Map<string, BlindIndexColumnSpec[]>()

for (const policy of SENSITIVE_TABLE_POLICIES) {
  const encryptedColSetLower = new Map<string, string>()
  for (const col of policy.encryptedColumns) {
    encryptedColSetLower.set(col.toLowerCase(), col)
  }
  const blindBySourceLower = new Map<string, BlindIndexColumnSpec>()
  for (const b of policy.blindIndexes || []) {
    blindBySourceLower.set(b.sourceColumn.toLowerCase(), b)
    const list = GLOBAL_BLIND_INDEX_BY_SOURCE_LOWER.get(b.sourceColumn.toLowerCase()) || []
    list.push(b)
    GLOBAL_BLIND_INDEX_BY_SOURCE_LOWER.set(b.sourceColumn.toLowerCase(), list)
  }
  POLICY_BY_TABLE_UPPER.set(policy.tableName.toUpperCase(), {
    policy,
    encryptedColSetLower,
    blindBySourceLower
  })
}

export function getSensitiveTablePolicy(tableName: string): SensitiveTablePolicy | undefined {
  return POLICY_BY_TABLE_UPPER.get(String(tableName || '').toUpperCase())?.policy
}

export function isSensitiveEncryptedColumn(tableName: string, columnName: string): boolean {
  const entry = POLICY_BY_TABLE_UPPER.get(String(tableName || '').toUpperCase())
  if (!entry) return false
  return entry.encryptedColSetLower.has(String(columnName || '').toLowerCase())
}

export function getCanonicalColumnName(tableName: string, columnName: string): string | undefined {
  const entry = POLICY_BY_TABLE_UPPER.get(String(tableName || '').toUpperCase())
  return entry?.encryptedColSetLower.get(String(columnName || '').toLowerCase())
}

export function getBlindIndexSpec(
  tableName: string,
  sourceColumn: string
): BlindIndexColumnSpec | undefined {
  const entry = POLICY_BY_TABLE_UPPER.get(String(tableName || '').toUpperCase())
  return entry?.blindBySourceLower.get(String(sourceColumn || '').toLowerCase())
}

/**
 * Bir satır nesnesini hedef tablo politikasına göre şifreler ve `*_bidx` kör indekslerini hesaplar.
 */
export function encryptRecordForTable<T extends Record<string, unknown>>(
  tableName: string,
  record: T,
  keys: DerivedWorkspaceKeys
): T {
  const entry = POLICY_BY_TABLE_UPPER.get(String(tableName || '').toUpperCase())
  if (!entry || !record || typeof record !== 'object') return record

  const out: Record<string, unknown> = { ...record }
  const canonicalTable = entry.policy.tableName

  for (const [k, v] of Object.entries(record)) {
    const canonicalCol = entry.encryptedColSetLower.get(k.toLowerCase())
    if (!canonicalCol) continue

    const blindSpec = entry.blindBySourceLower.get(k.toLowerCase())
    if (blindSpec) {
      const plainForIndex =
        typeof v === 'string' && isEncryptedEnvelope(v)
          ? decryptFieldValue(v, keys, { strict: false })
          : v
      out[blindSpec.indexColumn] = computeBlindIndex(plainForIndex, keys, blindSpec.domain)
    }

    if (typeof v === 'string') {
      out[k] = encryptFieldValue(v, keys, buildFieldScope(canonicalTable, canonicalCol))
    }
  }

  return out as T
}

/**
 * SQL `SELECT` sorgusundan dönen tek bir satırdaki tüm `enc:v1:...` hücrelerini çözer.
 * `VIEW`, `JOIN`, `COALESCE` ve kolon takma adlarıyla (`AS ...`) tam uyumludur.
 */
export function decryptQueryResultRow<T>(
  row: T,
  keys: DerivedWorkspaceKeys | null | undefined,
  options?: { strictTableName?: string; strict?: boolean }
): T {
  if (!keys || !row || typeof row !== 'object') return row
  if (Buffer.isBuffer(row)) return row

  if (Array.isArray(row)) {
    return row.map((item) => decryptQueryResultRow(item, keys, options)) as unknown as T
  }

  const record = row as Record<string, unknown>
  let mutated = false
  const copy: Record<string, unknown> = {}

  const strictEntry = options?.strictTableName
    ? POLICY_BY_TABLE_UPPER.get(options.strictTableName.toUpperCase())
    : undefined

  for (const [colKey, val] of Object.entries(record)) {
    if (typeof val === 'string' && isEncryptedEnvelope(val)) {
      const canonicalCol = strictEntry?.encryptedColSetLower.get(colKey.toLowerCase())
      const expectedScope =
        strictEntry && canonicalCol
          ? buildFieldScope(strictEntry.policy.tableName, canonicalCol)
          : undefined

      copy[colKey] = decryptFieldValue(val, keys, {
        expectedScope,
        strict: options?.strict ?? Boolean(expectedScope)
      })
      mutated = true
    } else {
      copy[colKey] = val
    }
  }

  return (mutated ? copy : row) as T
}

export function decryptQueryResultRows<T>(
  rows: T[],
  keys: DerivedWorkspaceKeys | null | undefined,
  options?: { strictTableName?: string; strict?: boolean }
): T[] {
  if (!keys || !Array.isArray(rows) || rows.length === 0) return rows
  return rows.map((r) => decryptQueryResultRow(r, keys, options))
}
