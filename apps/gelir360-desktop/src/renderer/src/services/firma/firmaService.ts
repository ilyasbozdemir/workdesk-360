import {
  type Firma,
  type FirmaBankaHesabi,
  type FirmaIletisimNotu,
  type FirmaIletisimTuru,
  type FirmaKisi,
  type FirmaKisiRolu,
  type FirmaTipi,
  normalizeIban,
  type TeklifDurumu,
  type TeknikUygunluk,
  tlToKurus,
  validateEmail,
  validateSupplierInput,
  validateTurkishIban,
  type YasaklilikDurumu
} from '@temin360/direct-procurement-core'

export type {
  Firma,
  FirmaBankaHesabi,
  FirmaIletisimNotu,
  FirmaIletisimTuru,
  FirmaKisi,
  FirmaKisiRolu,
  FirmaTipi,
  TeklifDurumu,
  TeknikUygunluk,
  YasaklilikDurumu
}

const ipc = () => window.electron.ipcRenderer

function cleanNull(val?: string | null): string | null {
  if (val === null || val === undefined) return null
  const s = String(val).trim()
  return s.length > 0 ? s : null
}

async function runQuery<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  const res = await ipc().invoke('db:query', sql, params)
  if (!res?.success) throw new Error(res?.error || 'Veritabanı sorgu hatası')
  return (res.data ?? []) as T[]
}

async function runExec(sql: string, params: unknown[] = []): Promise<any> {
  const res = await ipc().invoke('db:run', sql, params)
  if (!res?.success) throw new Error(res?.error || 'Veritabanı yazma hatası')
  return res
}

async function runTx(queries: Array<{ sql: string; params?: unknown[] }>): Promise<void> {
  const res = await ipc().invoke('db:transaction', queries)
  if (!res?.success) {
    throw new Error(res?.error || 'Veritabanı transaction hatası')
  }
}

// ============================================================================
// 1. FİRMA HAVUZU (TANIM_Firma)
// ============================================================================

export async function listFirmalarWithSummary(includeInactive = true): Promise<Firma[]> {
  const whereClause = includeInactive ? '' : 'WHERE COALESCE(f.aktif_mi, 1) = 1'
  return runQuery<Firma>(
    `SELECT
       f.*,
       k.ad_soyad AS birincil_kisi_adi,
       COALESCE(NULLIF(k.cep_telefonu, ''), k.telefon) AS birincil_kisi_telefon,
       b.iban AS varsayilan_iban
     FROM TANIM_Firma f
     LEFT JOIN TANIM_FirmaKisi k
       ON k.firma_id = f.id AND k.birincil_mi = 1 AND k.aktif_mi = 1
     LEFT JOIN TANIM_FirmaBankaHesabi b
       ON b.firma_id = f.id AND b.varsayilan_mi = 1 AND b.aktif_mi = 1 AND b.para_birimi = 'TRY'
     ${whereClause}
     ORDER BY COALESCE(f.aktif_mi, 1) DESC, f.unvan ASC`
  )
}

export interface CreateOrUpdateFirmaPayload {
  firma_kodu?: string | null
  firma_tipi?: FirmaTipi
  unvan: string
  uyrugu?: string | null
  istigal_konusu?: string | null
  sirket_turu?: string | null
  mersis_no?: string | null
  ticaret_sicil_no?: string | null
  oda_sicil_no?: string | null
  kep_adresi?: string | null
  imza_yetkilisi?: string | null
  imza_sirkuleri_bitis_tarihi?: string | null
  adres?: string | null
  ilce?: string | null
  posta_kodu?: string | null
  il?: string | null
  telefon?: string | null
  faks?: string | null
  email?: string | null
  web_adresi?: string | null
  e_fatura_mukellefi_mi?: number
  tc_kimlik_no?: string | null
  dogum_tarihi?: string | null
  vergi_dairesi?: string | null
  vergi_no?: string | null
  deneyim_skoru?: number
  kalite_skoru?: number
  odeme_disiplini?: number
  kara_liste?: number
  kara_liste_neden?: string | null
  son_iletisim_tarihi?: string | null
  sorumlu_personel_id?: number | null
}

export async function createFirma(payload: CreateOrUpdateFirmaPayload): Promise<{ id: number }> {
  const validation = validateSupplierInput(payload)
  if (!validation.valid) {
    throw new Error(validation.errors.join('\n'))
  }

  const cleanVergiNo = cleanNull(payload.vergi_no)
  const cleanTckn = cleanNull(payload.tc_kimlik_no)
  const cleanUnvan = payload.unvan.trim()

  const conditions: string[] = []
  const checkParams: unknown[] = []
  if (cleanVergiNo) {
    conditions.push('vergi_no = ?')
    checkParams.push(cleanVergiNo)
  }
  if (cleanTckn) {
    conditions.push('tc_kimlik_no = ?')
    checkParams.push(cleanTckn)
  }
  if (!cleanVergiNo && !cleanTckn) {
    conditions.push('LOWER(unvan) = LOWER(?)')
    checkParams.push(cleanUnvan)
  }

  if (conditions.length > 0) {
    const existing = await runQuery<{ unvan: string }>(
      `SELECT unvan FROM TANIM_Firma WHERE ${conditions.join(' OR ')} LIMIT 1`,
      checkParams
    )
    if (existing.length > 0) {
      throw new Error(
        `Bu vergi/TC kimlik numarasına sahip firma zaten kayıtlı: ${existing[0].unvan}`
      )
    }
  }

  let firmaKodu = cleanNull(payload.firma_kodu)
  if (!firmaKodu) {
    const [cnt] = await runQuery<{ max_id: number }>(
      'SELECT COALESCE(MAX(id), 0) AS max_id FROM TANIM_Firma'
    )
    firmaKodu = String((cnt?.max_id ?? 0) + 1).padStart(4, '0')
  }

  const res = await runExec(
    `INSERT INTO TANIM_Firma (
      firma_kodu, firma_tipi, unvan, uyrugu, istigal_konusu,
      sirket_turu, mersis_no, ticaret_sicil_no, oda_sicil_no, kep_adresi,
      imza_yetkilisi, imza_sirkuleri_bitis_tarihi,
      adres, ilce, posta_kodu, il, telefon, faks, email, web_adresi,
      e_fatura_mukellefi_mi, tc_kimlik_no, dogum_tarihi, vergi_dairesi, vergi_no,
      aktif_mi, deneyim_skoru, kalite_skoru, odeme_disiplini, kara_liste, kara_liste_neden,
      son_iletisim_tarihi, sorumlu_personel_id
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      1, ?, ?, ?, ?, ?,
      ?, ?
    )`,
    [
      firmaKodu,
      payload.firma_tipi === 'GERCEK' ? 'GERCEK' : 'TUZEL',
      cleanUnvan,
      cleanNull(payload.uyrugu),
      cleanNull(payload.istigal_konusu),
      cleanNull(payload.sirket_turu),
      cleanNull(payload.mersis_no),
      cleanNull(payload.ticaret_sicil_no),
      cleanNull(payload.oda_sicil_no),
      cleanNull(payload.kep_adresi),
      cleanNull(payload.imza_yetkilisi),
      cleanNull(payload.imza_sirkuleri_bitis_tarihi),
      cleanNull(payload.adres),
      cleanNull(payload.ilce),
      cleanNull(payload.posta_kodu),
      cleanNull(payload.il),
      cleanNull(payload.telefon),
      cleanNull(payload.faks),
      cleanNull(payload.email),
      cleanNull(payload.web_adresi),
      payload.e_fatura_mukellefi_mi ? 1 : 0,
      cleanTckn,
      cleanNull(payload.dogum_tarihi),
      cleanNull(payload.vergi_dairesi),
      cleanVergiNo,
      Math.max(0, Math.min(5, Number(payload.deneyim_skoru ?? 0))),
      Math.max(0, Math.min(5, Number(payload.kalite_skoru ?? 0))),
      payload.odeme_disiplini === 0 ? 0 : 1,
      payload.kara_liste ? 1 : 0,
      cleanNull(payload.kara_liste_neden),
      cleanNull(payload.son_iletisim_tarihi),
      payload.sorumlu_personel_id ?? null
    ]
  )

  return { id: Number(res.lastInsertRowid ?? res.data?.lastInsertRowid ?? 0) }
}

export async function updateFirma(
  id: number,
  data: Partial<CreateOrUpdateFirmaPayload> & { aktif_mi?: number }
): Promise<void> {
  // Tam kayıt doğrulaması için mevcut kayıtla birleştir
  const [current] = await runQuery<Firma>('SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1', [id])
  if (!current) throw new Error('Güncellenecek firma bulunamadı.')

  const merged = {
    firma_tipi: data.firma_tipi ?? current.firma_tipi ?? 'TUZEL',
    unvan: data.unvan ?? current.unvan,
    tc_kimlik_no: data.tc_kimlik_no !== undefined ? data.tc_kimlik_no : current.tc_kimlik_no,
    vergi_no: data.vergi_no !== undefined ? data.vergi_no : current.vergi_no,
    email: data.email !== undefined ? data.email : current.email,
    kep_adresi: data.kep_adresi !== undefined ? data.kep_adresi : current.kep_adresi
  }

  // Yalnızca aktif_mi/kara_liste gibi kısmi toggle değilse tam form doğrulaması yap
  const isIdentityEdit =
    data.unvan !== undefined ||
    data.firma_tipi !== undefined ||
    data.vergi_no !== undefined ||
    data.tc_kimlik_no !== undefined ||
    data.email !== undefined ||
    data.kep_adresi !== undefined

  if (isIdentityEdit) {
    const validation = validateSupplierInput(merged)
    if (!validation.valid) {
      throw new Error(validation.errors.join('\n'))
    }
  }

  const cleanVergiNo = data.vergi_no !== undefined ? cleanNull(data.vergi_no) : undefined
  const cleanTckn = data.tc_kimlik_no !== undefined ? cleanNull(data.tc_kimlik_no) : undefined

  const dupConditions: string[] = []
  const dupParams: unknown[] = [id]
  if (cleanVergiNo) {
    dupConditions.push('vergi_no = ?')
    dupParams.push(cleanVergiNo)
  }
  if (cleanTckn) {
    dupConditions.push('tc_kimlik_no = ?')
    dupParams.push(cleanTckn)
  }
  if (dupConditions.length > 0) {
    const existing = await runQuery<{ unvan: string }>(
      `SELECT unvan FROM TANIM_Firma WHERE id != ? AND (${dupConditions.join(' OR ')}) LIMIT 1`,
      dupParams
    )
    if (existing.length > 0) {
      throw new Error(
        `Bu kimlik/vergi numarasına sahip başka bir firma zaten kayıtlı: ${existing[0].unvan}`
      )
    }
  }

  const allowedCols = new Set([
    'firma_kodu',
    'firma_tipi',
    'unvan',
    'uyrugu',
    'istigal_konusu',
    'sirket_turu',
    'mersis_no',
    'ticaret_sicil_no',
    'oda_sicil_no',
    'kep_adresi',
    'imza_yetkilisi',
    'imza_sirkuleri_bitis_tarihi',
    'adres',
    'ilce',
    'posta_kodu',
    'il',
    'telefon',
    'faks',
    'email',
    'web_adresi',
    'e_fatura_mukellefi_mi',
    'tc_kimlik_no',
    'dogum_tarihi',
    'vergi_dairesi',
    'vergi_no',
    'aktif_mi',
    'deneyim_skoru',
    'kalite_skoru',
    'odeme_disiplini',
    'kara_liste',
    'kara_liste_neden',
    'son_iletisim_tarihi',
    'sorumlu_personel_id'
  ])

  const nullableStringCols = new Set([
    'firma_kodu',
    'uyrugu',
    'istigal_konusu',
    'sirket_turu',
    'mersis_no',
    'ticaret_sicil_no',
    'oda_sicil_no',
    'kep_adresi',
    'imza_yetkilisi',
    'imza_sirkuleri_bitis_tarihi',
    'adres',
    'ilce',
    'posta_kodu',
    'il',
    'telefon',
    'faks',
    'email',
    'web_adresi',
    'tc_kimlik_no',
    'dogum_tarihi',
    'vergi_dairesi',
    'vergi_no',
    'kara_liste_neden',
    'son_iletisim_tarihi'
  ])

  const setClauses: string[] = []
  const values: unknown[] = []
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || !allowedCols.has(k)) continue
    setClauses.push(`${k} = ?`)
    if (nullableStringCols.has(k)) {
      values.push(cleanNull(v as string | null))
    } else {
      values.push(v)
    }
  }
  if (setClauses.length === 0) return

  values.push(id)
  await runExec(`UPDATE TANIM_Firma SET ${setClauses.join(', ')} WHERE id = ?`, values)
}

/**
 * Firma silme yerine pasife alma (aktif_mi = 0).
 */
export async function deactivateFirma(id: number): Promise<void> {
  await runExec('UPDATE TANIM_Firma SET aktif_mi = 0 WHERE id = ?', [id])
}

export async function reactivateFirma(id: number): Promise<void> {
  await runExec('UPDATE TANIM_Firma SET aktif_mi = 1 WHERE id = ?', [id])
}

/**
 * Firmanın diğer tablolardaki ilişki sayıları.
 * - "Engelleyici" ilişkiler (temin/ihale/fatura/kazanan dosya) varken kalıcı silme yapılamaz.
 * - Firmaya ait alt kayıtlar (kişi, banka, not) FK CASCADE ile birlikte silinir.
 */
export interface FirmaIliskiOzeti {
  teminTeklifSayisi: number
  kazanilanDosyaSayisi: number
  ihaleKayitSayisi: number
  faturaSayisi: number
  kisiSayisi: number
  bankaHesabiSayisi: number
  iletisimNotuSayisi: number
}

export function getFirmaEngelleyiciIliskiSayisi(ozet: FirmaIliskiOzeti): number {
  return (
    ozet.teminTeklifSayisi + ozet.kazanilanDosyaSayisi + ozet.ihaleKayitSayisi + ozet.faturaSayisi
  )
}

export function describeFirmaEngelleyiciIliskiler(ozet: FirmaIliskiOzeti): string[] {
  const parts: string[] = []
  if (ozet.teminTeklifSayisi > 0) {
    parts.push(`${ozet.teminTeklifSayisi} temin dosyası teklif/davet kaydı`)
  }
  if (ozet.kazanilanDosyaSayisi > 0) {
    parts.push(`${ozet.kazanilanDosyaSayisi} dosyada kazanan firma kaydı`)
  }
  if (ozet.ihaleKayitSayisi > 0) {
    parts.push(`${ozet.ihaleKayitSayisi} ihale kaydı`)
  }
  if (ozet.faturaSayisi > 0) parts.push(`${ozet.faturaSayisi} fatura kaydı`)
  return parts
}

/** Eski çalışma alanlarında tablo henüz yoksa 0 döner; diğer hatalar yukarı fırlatılır. */
async function safeCount(sql: string, params: unknown[]): Promise<number> {
  try {
    const [row] = await runQuery<{ cnt: number }>(sql, params)
    return Number(row?.cnt ?? 0)
  } catch (err: any) {
    if (/no such (table|column)/i.test(String(err?.message ?? err))) return 0
    throw err
  }
}

async function hasPhysicalTable(tableName: string): Promise<boolean> {
  try {
    const [row] = await runQuery<{ name?: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1",
      [tableName]
    )
    return Boolean(row?.name)
  } catch {
    return false
  }
}

async function safeCountOptionalTable(
  tableName: string,
  sql: string,
  params: unknown[]
): Promise<number> {
  if (!(await hasPhysicalTable(tableName))) return 0
  return safeCount(sql, params)
}

export async function getFirmaIliskiOzeti(id: number): Promise<FirmaIliskiOzeti> {
  const [
    teminTeklifSayisi,
    kazanilanDosyaSayisi,
    ihaleKayitSayisi,
    faturaSayisi,
    kisiSayisi,
    bankaHesabiSayisi,
    iletisimNotuSayisi
  ] = await Promise.all([
    safeCount('SELECT COUNT(*) AS cnt FROM DATA_TeminFirma WHERE firma_id = ?', [id]),
    // is_deleted = 1 olan dosyalar da dahildir; geri yükleme halinde yetim firma_id oluşmasını önler.
    safeCount('SELECT COUNT(*) AS cnt FROM DATA_TeminDosyasi WHERE firma_id = ?', [id]),
    safeCountOptionalTable(
      'DATA_IhaleFirma',
      'SELECT COUNT(*) AS cnt FROM DATA_IhaleFirma WHERE firma_id = ?',
      [id]
    ),
    safeCount('SELECT COUNT(*) AS cnt FROM faturalar WHERE firma_id = ?', [id]),
    safeCount('SELECT COUNT(*) AS cnt FROM TANIM_FirmaKisi WHERE firma_id = ? AND aktif_mi = 1', [
      id
    ]),
    safeCount(
      'SELECT COUNT(*) AS cnt FROM TANIM_FirmaBankaHesabi WHERE firma_id = ? AND aktif_mi = 1',
      [id]
    ),
    safeCount('SELECT COUNT(*) AS cnt FROM TANIM_FirmaIletisimNotu WHERE firma_id = ?', [id])
  ])
  return {
    teminTeklifSayisi,
    kazanilanDosyaSayisi,
    ihaleKayitSayisi,
    faturaSayisi,
    kisiSayisi,
    bankaHesabiSayisi,
    iletisimNotuSayisi
  }
}

/**
 * hardDelete=false → pasife alır (soft delete — mevcut davranış korunur).
 * hardDelete=true  → tek IPC çağrısıyla (`db:hard-delete-firma`) main süreçte tek bir
 *                    SQLite transaction'ı içinde tüm ilişkileri kontrol edip siler (TOCTOU yok).
 */
export async function deleteOrDeactivateFirma(id: number, hardDelete = false): Promise<void> {
  if (!hardDelete) {
    await deactivateFirma(id)
    return
  }
  const res = await ipc().invoke('db:hard-delete-firma', id)
  if (!res?.success) {
    throw new Error(res?.error || 'Firma silinemedi.')
  }
}

// ============================================================================
// 2. FİRMA KİŞİLERİ (TANIM_FirmaKisi)
// ============================================================================

export async function listFirmaKisileri(
  firmaId: number,
  includeInactive = false
): Promise<FirmaKisi[]> {
  const activeFilter = includeInactive ? '' : 'AND aktif_mi = 1'
  return runQuery<FirmaKisi>(
    `SELECT * FROM TANIM_FirmaKisi
     WHERE firma_id = ? ${activeFilter}
     ORDER BY aktif_mi DESC, birincil_mi DESC, imza_yetkilisi_mi DESC, ad_soyad ASC`,
    [firmaId]
  )
}

export interface FirmaKisiInput {
  firma_id: number
  ad_soyad: string
  gorev?: string | null
  departman?: string | null
  kisi_rolu?: FirmaKisiRolu
  imza_yetkilisi_mi?: number
  imza_sirkuleri_bitis_tarihi?: string | null
  birincil_mi?: number
  telefon?: string | null
  dahili?: string | null
  cep_telefonu?: string | null
  email?: string | null
  notlar?: string | null
}

export async function addFirmaKisi(input: FirmaKisiInput): Promise<void> {
  const adSoyad = (input.ad_soyad || '').trim()
  if (!adSoyad) throw new Error('Kişi adı soyadı zorunludur.')
  if (input.email?.trim() && !validateEmail(input.email)) {
    throw new Error('Geçersiz e-posta adresi formatı.')
  }

  const queries: Array<{ sql: string; params?: unknown[] }> = []
  const isPrimary = input.birincil_mi ? 1 : 0
  if (isPrimary === 1) {
    queries.push({
      sql: 'UPDATE TANIM_FirmaKisi SET birincil_mi = 0 WHERE firma_id = ? AND birincil_mi = 1 AND aktif_mi = 1',
      params: [input.firma_id]
    })
  }
  queries.push({
    sql: `INSERT INTO TANIM_FirmaKisi (
      firma_id, ad_soyad, gorev, departman, kisi_rolu,
      imza_yetkilisi_mi, imza_sirkuleri_bitis_tarihi, birincil_mi,
      telefon, dahili, cep_telefonu, email, notlar, aktif_mi
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    params: [
      input.firma_id,
      adSoyad,
      cleanNull(input.gorev),
      cleanNull(input.departman),
      input.kisi_rolu || 'Yetkili',
      input.imza_yetkilisi_mi ? 1 : 0,
      cleanNull(input.imza_sirkuleri_bitis_tarihi),
      isPrimary,
      cleanNull(input.telefon),
      cleanNull(input.dahili),
      cleanNull(input.cep_telefonu),
      cleanNull(input.email),
      cleanNull(input.notlar)
    ]
  })
  await runTx(queries)
}

export async function updateFirmaKisi(
  id: number,
  firmaId: number,
  patch: Partial<FirmaKisiInput> & { aktif_mi?: number }
): Promise<void> {
  if (patch.ad_soyad !== undefined && !patch.ad_soyad.trim()) {
    throw new Error('Kişi adı soyadı boş bırakılamaz.')
  }
  if (patch.email?.trim() && !validateEmail(patch.email)) {
    throw new Error('Geçersiz e-posta adresi formatı.')
  }

  const queries: Array<{ sql: string; params?: unknown[] }> = []
  if (patch.birincil_mi === 1) {
    queries.push({
      sql: 'UPDATE TANIM_FirmaKisi SET birincil_mi = 0 WHERE firma_id = ? AND id != ? AND birincil_mi = 1 AND aktif_mi = 1',
      params: [firmaId, id]
    })
  }

  const fields: Array<[string, unknown]> = []
  if (patch.ad_soyad !== undefined) {
    fields.push(['ad_soyad', patch.ad_soyad.trim()])
  }
  if (patch.gorev !== undefined) fields.push(['gorev', cleanNull(patch.gorev)])
  if (patch.departman !== undefined) {
    fields.push(['departman', cleanNull(patch.departman)])
  }
  if (patch.kisi_rolu !== undefined) {
    fields.push(['kisi_rolu', patch.kisi_rolu])
  }
  if (patch.imza_yetkilisi_mi !== undefined) {
    fields.push(['imza_yetkilisi_mi', patch.imza_yetkilisi_mi ? 1 : 0])
  }
  if (patch.imza_sirkuleri_bitis_tarihi !== undefined) {
    fields.push(['imza_sirkuleri_bitis_tarihi', cleanNull(patch.imza_sirkuleri_bitis_tarihi)])
  }
  if (patch.birincil_mi !== undefined) {
    fields.push(['birincil_mi', patch.birincil_mi ? 1 : 0])
  }
  if (patch.telefon !== undefined) {
    fields.push(['telefon', cleanNull(patch.telefon)])
  }
  if (patch.dahili !== undefined) {
    fields.push(['dahili', cleanNull(patch.dahili)])
  }
  if (patch.cep_telefonu !== undefined) {
    fields.push(['cep_telefonu', cleanNull(patch.cep_telefonu)])
  }
  if (patch.email !== undefined) fields.push(['email', cleanNull(patch.email)])
  if (patch.notlar !== undefined) {
    fields.push(['notlar', cleanNull(patch.notlar)])
  }
  if (patch.aktif_mi !== undefined) {
    fields.push(['aktif_mi', patch.aktif_mi ? 1 : 0])
  }

  if (fields.length === 0) return
  queries.push({
    sql: `UPDATE TANIM_FirmaKisi SET ${fields
      .map(([k]) => `${k} = ?`)
      .join(', ')} WHERE id = ? AND firma_id = ?`,
    params: [...fields.map(([, v]) => v), id, firmaId]
  })
  await runTx(queries)
}

export async function deactivateFirmaKisi(id: number, firmaId: number): Promise<void> {
  await runExec(
    'UPDATE TANIM_FirmaKisi SET aktif_mi = 0, birincil_mi = 0 WHERE id = ? AND firma_id = ?',
    [id, firmaId]
  )
}

export async function setPrimaryFirmaKisi(firmaId: number, kisiId: number): Promise<void> {
  await runTx([
    {
      sql: 'UPDATE TANIM_FirmaKisi SET birincil_mi = 0 WHERE firma_id = ? AND birincil_mi = 1 AND aktif_mi = 1',
      params: [firmaId]
    },
    {
      sql: 'UPDATE TANIM_FirmaKisi SET birincil_mi = 1, aktif_mi = 1 WHERE id = ? AND firma_id = ?',
      params: [kisiId, firmaId]
    }
  ])
}

// ============================================================================
// 3. FİRMA BANKA HESAPLARI (TANIM_FirmaBankaHesabi)
// ============================================================================

export async function listFirmaBankaHesaplari(
  firmaId: number,
  includeInactive = false
): Promise<FirmaBankaHesabi[]> {
  const activeFilter = includeInactive ? '' : 'AND aktif_mi = 1'
  return runQuery<FirmaBankaHesabi>(
    `SELECT * FROM TANIM_FirmaBankaHesabi
     WHERE firma_id = ? ${activeFilter}
     ORDER BY aktif_mi DESC, varsayilan_mi DESC, para_birimi ASC, banka_adi ASC`,
    [firmaId]
  )
}

export interface FirmaBankaHesabiInput {
  firma_id: number
  banka_adi: string
  sube_kodu_adi?: string | null
  hesap_no?: string | null
  iban: string
  para_birimi?: string
  hesap_sahibi?: string | null
  varsayilan_mi?: number
  notlar?: string | null
}

export async function addFirmaBankaHesabi(input: FirmaBankaHesabiInput): Promise<void> {
  const bankaAdi = (input.banka_adi || '').trim()
  if (!bankaAdi) throw new Error('Banka adı zorunludur.')

  const cleanIban = normalizeIban(input.iban)
  if (!validateTurkishIban(cleanIban)) {
    throw new Error(
      'Geçersiz IBAN. TR ile başlayan 26 karakterlik geçerli bir Türkiye IBAN giriniz.'
    )
  }

  const paraBirimi = (input.para_birimi || 'TRY').trim().toUpperCase()
  const isDefault = input.varsayilan_mi ? 1 : 0
  const queries: Array<{ sql: string; params?: unknown[] }> = []
  if (isDefault === 1) {
    queries.push({
      sql: 'UPDATE TANIM_FirmaBankaHesabi SET varsayilan_mi = 0 WHERE firma_id = ? AND para_birimi = ? AND varsayilan_mi = 1 AND aktif_mi = 1',
      params: [input.firma_id, paraBirimi]
    })
  }
  queries.push({
    sql: `INSERT INTO TANIM_FirmaBankaHesabi (
      firma_id, banka_adi, sube_kodu_adi, hesap_no, iban,
      para_birimi, hesap_sahibi, varsayilan_mi, notlar, aktif_mi
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    params: [
      input.firma_id,
      bankaAdi,
      cleanNull(input.sube_kodu_adi),
      cleanNull(input.hesap_no),
      cleanIban,
      paraBirimi,
      cleanNull(input.hesap_sahibi),
      isDefault,
      cleanNull(input.notlar)
    ]
  })
  await runTx(queries)
}

export async function updateFirmaBankaHesabi(
  id: number,
  firmaId: number,
  patch: Partial<FirmaBankaHesabiInput> & { aktif_mi?: number }
): Promise<void> {
  const [current] = await runQuery<FirmaBankaHesabi>(
    'SELECT * FROM TANIM_FirmaBankaHesabi WHERE id = ? AND firma_id = ? LIMIT 1',
    [id, firmaId]
  )
  if (!current) throw new Error('Banka hesabı bulunamadı.')

  const targetCurrency = (patch.para_birimi ?? current.para_birimi ?? 'TRY').trim().toUpperCase()
  let cleanIban: string | undefined
  if (patch.iban !== undefined) {
    cleanIban = normalizeIban(patch.iban)
    if (!validateTurkishIban(cleanIban)) {
      throw new Error(
        'Geçersiz IBAN. TR ile başlayan 26 karakterlik geçerli bir Türkiye IBAN giriniz.'
      )
    }
  }

  const queries: Array<{ sql: string; params?: unknown[] }> = []
  if (patch.varsayilan_mi === 1) {
    queries.push({
      sql: 'UPDATE TANIM_FirmaBankaHesabi SET varsayilan_mi = 0 WHERE firma_id = ? AND para_birimi = ? AND id != ? AND varsayilan_mi = 1 AND aktif_mi = 1',
      params: [firmaId, targetCurrency, id]
    })
  }

  const fields: Array<[string, unknown]> = []
  if (patch.banka_adi !== undefined) {
    fields.push(['banka_adi', patch.banka_adi.trim()])
  }
  if (patch.sube_kodu_adi !== undefined) {
    fields.push(['sube_kodu_adi', cleanNull(patch.sube_kodu_adi)])
  }
  if (patch.hesap_no !== undefined) {
    fields.push(['hesap_no', cleanNull(patch.hesap_no)])
  }
  if (cleanIban !== undefined) fields.push(['iban', cleanIban])
  if (patch.para_birimi !== undefined) {
    fields.push(['para_birimi', targetCurrency])
  }
  if (patch.hesap_sahibi !== undefined) {
    fields.push(['hesap_sahibi', cleanNull(patch.hesap_sahibi)])
  }
  if (patch.varsayilan_mi !== undefined) {
    fields.push(['varsayilan_mi', patch.varsayilan_mi ? 1 : 0])
  }
  if (patch.notlar !== undefined) {
    fields.push(['notlar', cleanNull(patch.notlar)])
  }
  if (patch.aktif_mi !== undefined) {
    fields.push(['aktif_mi', patch.aktif_mi ? 1 : 0])
  }

  if (fields.length === 0) return
  queries.push({
    sql: `UPDATE TANIM_FirmaBankaHesabi SET ${fields
      .map(([k]) => `${k} = ?`)
      .join(', ')} WHERE id = ? AND firma_id = ?`,
    params: [...fields.map(([, v]) => v), id, firmaId]
  })
  await runTx(queries)
}

export async function deactivateFirmaBankaHesabi(id: number, firmaId: number): Promise<void> {
  await runExec(
    'UPDATE TANIM_FirmaBankaHesabi SET aktif_mi = 0, varsayilan_mi = 0 WHERE id = ? AND firma_id = ?',
    [id, firmaId]
  )
}

export async function setDefaultFirmaBankaHesabi(
  firmaId: number,
  hesapId: number,
  paraBirimi: string
): Promise<void> {
  const currency = (paraBirimi || 'TRY').trim().toUpperCase()
  await runTx([
    {
      sql: 'UPDATE TANIM_FirmaBankaHesabi SET varsayilan_mi = 0 WHERE firma_id = ? AND para_birimi = ? AND varsayilan_mi = 1 AND aktif_mi = 1',
      params: [firmaId, currency]
    },
    {
      sql: 'UPDATE TANIM_FirmaBankaHesabi SET varsayilan_mi = 1, aktif_mi = 1 WHERE id = ? AND firma_id = ?',
      params: [hesapId, firmaId]
    }
  ])
}

// ============================================================================
// 4. FİRMA İLETİŞİM NOTLARI (TANIM_FirmaIletisimNotu)
// ============================================================================

export async function listFirmaIletisimNotlari(firmaId: number): Promise<FirmaIletisimNotu[]> {
  return runQuery<FirmaIletisimNotu>(
    `SELECT * FROM TANIM_FirmaIletisimNotu
     WHERE firma_id = ?
     ORDER BY iletisim_tarihi DESC, id DESC`,
    [firmaId]
  )
}

export interface FirmaIletisimNotuInput {
  firma_id: number
  temin_dosya_id?: number | null
  iletisim_turu?: FirmaIletisimTuru
  not_metni: string
  gorusen_kisi?: string | null
  gorusulen_kisi?: string | null
  gorusen_personel_id?: number | null
  iletisim_tarihi?: string | null
  sonraki_adim?: string | null
  sonraki_adim_tarihi?: string | null
}

export async function addFirmaIletisimNotu(input: FirmaIletisimNotuInput): Promise<void> {
  const metin = (input.not_metni || '').trim()
  if (!metin) throw new Error('Not içeriği zorunludur.')

  await runExec(
    `INSERT INTO TANIM_FirmaIletisimNotu (
      firma_id, temin_dosya_id, iletisim_turu, not_metni,
      gorusen_kisi, gorusulen_kisi, gorusen_personel_id,
      iletisim_tarihi, sonraki_adim, sonraki_adim_tarihi
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.firma_id,
      input.temin_dosya_id ?? null,
      input.iletisim_turu || 'Telefon',
      metin,
      cleanNull(input.gorusen_kisi),
      cleanNull(input.gorusulen_kisi),
      input.gorusen_personel_id ?? null,
      cleanNull(input.iletisim_tarihi) || new Date().toISOString().slice(0, 10),
      cleanNull(input.sonraki_adim),
      cleanNull(input.sonraki_adim_tarihi)
    ]
  )
}

export async function deleteFirmaIletisimNotu(id: number): Promise<void> {
  await runExec('DELETE FROM TANIM_FirmaIletisimNotu WHERE id = ?', [id])
}

// ============================================================================
// 5. TEMİN FİRMA TEKLİF DURUMU VE SIRALAMA (DATA_TeminFirma)
// ============================================================================

/**
 * Teklif durumu değişikliği tek otoritesi.
 * "Kazandı" yapılırken aynı dosyadaki önceki kazananı tek transaction içinde 'Elendi' yapar
 * ve DATA_TeminDosyasi.firma_id alanını günceller.
 */
export async function changeTeminFirmaDurum(
  dosyaId: number,
  teminFirmaId: number,
  yeniDurum: TeklifDurumu,
  options?: {
    kazanmaNedeni?: string | null
    redNedeni?: string | null
    previousWinnerStatus?: 'Elendi' | 'Teklif Verdi'
  }
): Promise<void> {
  const queries: Array<{ sql: string; params?: unknown[] }> = []
  const prevStatus = options?.previousWinnerStatus ?? 'Elendi'

  if (yeniDurum === 'Kazandı') {
    queries.push({
      sql: `UPDATE DATA_TeminFirma
            SET teklif_durumu = ?
            WHERE temin_dosya_id = ? AND id != ? AND teklif_durumu = 'Kazandı' AND aktif_mi = 1`,
      params: [prevStatus, dosyaId, teminFirmaId]
    })
    queries.push({
      sql: `UPDATE DATA_TeminFirma
            SET teklif_durumu = 'Kazandı',
                kazanma_nedeni = COALESCE(?, kazanma_nedeni)
            WHERE id = ? AND temin_dosya_id = ?`,
      params: [cleanNull(options?.kazanmaNedeni), teminFirmaId, dosyaId]
    })
    queries.push({
      sql: `UPDATE DATA_TeminDosyasi
            SET firma_id = (SELECT firma_id FROM DATA_TeminFirma WHERE id = ? AND temin_dosya_id = ?)
            WHERE id = ?`,
      params: [teminFirmaId, dosyaId, dosyaId]
    })
  } else {
    queries.push({
      sql: `UPDATE DATA_TeminFirma
            SET teklif_durumu = ?,
                red_nedeni = CASE WHEN ? IN ('Elendi', 'Davet Reddedildi') THEN COALESCE(?, red_nedeni) ELSE red_nedeni END
            WHERE id = ? AND temin_dosya_id = ?`,
      params: [yeniDurum, yeniDurum, cleanNull(options?.redNedeni), teminFirmaId, dosyaId]
    })
  }

  await runTx(queries)
}

/**
 * Bir dosyadaki teklifleri TRY karşılığına göre sıralar ve `siralama` kolonunu günceller.
 */
export async function recalculateDossierOfferRankings(dosyaId: number): Promise<void> {
  const rows = await runQuery<{
    id: number
    teklif_toplami_kurus: number | null
    teklif_toplami_try_kurus: number | null
    para_birimi: string | null
    kur: number | null
  }>(
    `SELECT id, teklif_toplami_kurus, teklif_toplami_try_kurus, para_birimi, kur
     FROM DATA_TeminFirma
     WHERE temin_dosya_id = ? AND COALESCE(aktif_mi, 1) = 1`,
    [dosyaId]
  )

  const priced = rows
    .map((r) => {
      const tryKurus =
        r.teklif_toplami_try_kurus != null
          ? Number(r.teklif_toplami_try_kurus)
          : r.teklif_toplami_kurus != null
            ? Math.round(Number(r.teklif_toplami_kurus) * (Number(r.kur) > 0 ? Number(r.kur) : 1))
            : null
      return { id: r.id, tryKurus }
    })
    .filter((r) => r.tryKurus !== null && r.tryKurus > 0)
    .sort((a, b) => a.tryKurus! - b.tryKurus! || a.id - b.id)

  const rankById = new Map<number, number>()
  priced.forEach((item, idx) => rankById.set(item.id, idx + 1))

  const queries = rows.map((r) => ({
    sql: 'UPDATE DATA_TeminFirma SET siralama = ? WHERE id = ? AND temin_dosya_id = ?',
    params: [rankById.get(r.id) ?? null, r.id, dosyaId]
  }))
  if (queries.length > 0) {
    await runTx(queries)
  }
}

export function computeTryKurus(
  tlAmount: number | null | undefined,
  paraBirimi: string | null | undefined,
  kur: number | null | undefined
): { kurus: number | null; tryKurus: number | null } {
  const kurus = tlToKurus(tlAmount)
  if (kurus === null) return { kurus: null, tryKurus: null }
  const currency = (paraBirimi || 'TRY').trim().toUpperCase()
  const rate = currency === 'TRY' ? 1 : Number(kur) > 0 ? Number(kur) : 1
  return {
    kurus,
    tryKurus: Math.round(kurus * rate)
  }
}
