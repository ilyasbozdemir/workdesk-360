import {
    AppError,
    failure,
    type Result,
    success,
} from "@worksuite-360/core";
import type {
    CloneDossierCommand,
    DossierCounts,
    IDossierCloneRepository,
} from "../contracts/IDossierCloneRepository";

export interface DossierDbQueryResult<T = any> {
  success?: boolean
  data?: T[]
  error?: string
}

export interface DossierDbExecutor {
  query: <T = any>(sql: string, params?: any[]) => Promise<DossierDbQueryResult<T>>
  run: (sql: string, params?: any[]) => Promise<{ success?: boolean; error?: string }>
}

export interface CloneDossierSource {
  id?: number
  temin_no?: string | null
  butce_yili?: number | null
  konu?: string | null
  isin_aciklamasi?: string | null
  tur?: string | null
  ihale_tipi?: string | null
  ihale_sekli?: string | null
  teklif_sozlesme_turu?: string | null
  yaklasik_maliyet_hesaplamasi?: string | null
  kdv?: string | number | null
  hesaplama_esasi?: string | null
  komisyon_takdiri?: string | null
  tibbi_cihaz_alimi_mi?: number | null
  kismi_teklif_verilecek_mi?: number | null
  alt_yuklenici_olacak_mi?: number | null
  sozlesme_yapilacak_mi?: number | null
  avans_verilecek_mi?: number | null
  yillara_yaygin?: number | null
  fiyat_farki_dayanagi?: string | null
  birim_id?: number | null
  birim?: string | null
  antet_ek_satir?: string | null
  antet_birim_gosterilsin?: number | null
  sunulacak_makam?: string | null
  ihtiyac_yeri?: string | null
  butce_tipi?: string | null
  butce_kodu?: string | null
  e_butce?: string | null
  fonksiyonel_kod?: string | null
  muhasebe_birimi?: string | null
  harcama_birimi?: string | null
  finansman_kodu?: string | null
  ekonomik_kod?: string | null
  proje_id?: number | null
  yatirim_proje_no?: string | null
  onay_personel_id?: number | null
  hazirlayan_personel_id?: number | null
  talep_eden_personel_id?: number | null
  sunan_personel_id?: number | null
  irtibat_yetkilisi_id?: number | null
  [key: string]: any
}

export interface CloneDossierCustomOptions {
  temin_no?: string
  butce_yili?: number
  konu?: string
  dosya_acilis_tarihi?: string
  son_teklif_verme_tarihi?: string
  teslim_tarihi?: string
  cloneItems?: boolean
  cloneFirms?: boolean
  cloneCommissions?: boolean
}

export interface CloneDossierResult {
  success: boolean
  newId?: number
  nextTeminNo?: string
  error?: string
  clonedItemCount?: number
  clonedFirmCount?: number
  clonedCommissionCount?: number
}

export function extractMaxTeminSeq(
  rows: readonly { temin_no?: string | null }[],
  targetYear: number,
  initialMax = 0,
): number {
  let maxSeq = initialMax
  for (const r of rows) {
    const raw = (r.temin_no || '').trim()
    if (!raw) continue
    const parts = raw.split(/[/_ -]+/)
    for (let i = parts.length - 1; i >= 0; i--) {
      const num = parseInt(parts[i], 10)
      if (!isNaN(num) && num !== targetYear && num > 0) {
        if (num > maxSeq) maxSeq = num
        break
      }
    }
  }
  return maxSeq
}

export function resolveCloneTargetYear(options?: CloneDossierCustomOptions): number {
  const currentYear = new Date().getFullYear()
  return (
    options?.butce_yili ||
    (options?.dosya_acilis_tarihi ? new Date(options.dosya_acilis_tarihi).getFullYear() : currentYear)
  )
}

export function buildCleanClonePayload(
  eskiDosya: CloneDossierSource,
  finalTeminNo: string,
  options?: CloneDossierCustomOptions,
): Record<string, any> {
  const targetYear = resolveCloneTargetYear(options)
  const finalKonu = options?.konu?.trim() || `${eskiDosya.konu || 'Doğrudan Temin'} (Kopya)`
  const finalAcilisTarihi = options?.dosya_acilis_tarihi || new Date().toISOString().split('T')[0]
  const finalSonTeklifTarihi = options?.son_teklif_verme_tarihi || ''
  const finalTeslimTarihi = options?.teslim_tarihi || ''
  const shouldCloneCommissions = options?.cloneCommissions === true
  const nowIso = new Date().toISOString()

  return {
    temin_no: finalTeminNo,
    butce_yili: targetYear,
    konu: finalKonu,
    isin_aciklamasi: eskiDosya.isin_aciklamasi || '',
    dosya_acilis_tarihi: finalAcilisTarihi,
    son_teklif_verme_tarihi: finalSonTeklifTarihi,
    teslim_tarihi: finalTeslimTarihi,
    tur: eskiDosya.tur || 'mal',
    ihale_tipi: eskiDosya.ihale_tipi || 'Doğrudan Temin',
    ihale_sekli: eskiDosya.ihale_sekli || '22/d*',
    teklif_sozlesme_turu: eskiDosya.teklif_sozlesme_turu || 'Birim Fiyat',
    yaklasik_maliyet_hesaplamasi: eskiDosya.yaklasik_maliyet_hesaplamasi || 'Piyasa Fiyat Araştırması',
    kdv: eskiDosya.kdv || '20',
    hesaplama_esasi: eskiDosya.hesaplama_esasi || '',
    komisyon_takdiri: eskiDosya.komisyon_takdiri || '',
    tibbi_cihaz_alimi_mi: eskiDosya.tibbi_cihaz_alimi_mi ?? 0,
    kismi_teklif_verilecek_mi: eskiDosya.kismi_teklif_verilecek_mi ?? 0,
    alt_yuklenici_olacak_mi: eskiDosya.alt_yuklenici_olacak_mi ?? 0,
    sozlesme_yapilacak_mi: eskiDosya.sozlesme_yapilacak_mi ?? 0,
    avans_verilecek_mi: eskiDosya.avans_verilecek_mi ?? 0,
    yillara_yaygin: eskiDosya.yillara_yaygin ?? 0,
    fiyat_farki_dayanagi: eskiDosya.fiyat_farki_dayanagi || 'Fiyat Farkı Ödenmeyecek',
    birim_id: eskiDosya.birim_id ?? null,
    birim: eskiDosya.birim ?? null,
    antet_ek_satir: eskiDosya.antet_ek_satir ?? '',
    antet_birim_gosterilsin: eskiDosya.antet_birim_gosterilsin ?? 1,
    sunulacak_makam: eskiDosya.sunulacak_makam ?? '',
    ihtiyac_yeri: eskiDosya.ihtiyac_yeri ?? '',
    butce_tipi: eskiDosya.butce_tipi ?? 'Genel Bütçe',
    butce_kodu: eskiDosya.butce_kodu ?? '',
    e_butce: eskiDosya.e_butce ?? '',
    fonksiyonel_kod: eskiDosya.fonksiyonel_kod ?? '',
    muhasebe_birimi: eskiDosya.muhasebe_birimi ?? '',
    harcama_birimi: eskiDosya.harcama_birimi ?? '',
    finansman_kodu: eskiDosya.finansman_kodu ?? '',
    ekonomik_kod: eskiDosya.ekonomik_kod ?? '',
    proje_id: eskiDosya.proje_id ?? null,
    yatirim_proje_no: eskiDosya.yatirim_proje_no ?? '',
    onay_personel_id: eskiDosya.onay_personel_id ?? null,
    hazirlayan_personel_id: eskiDosya.hazirlayan_personel_id ?? null,
    talep_eden_personel_id: eskiDosya.talep_eden_personel_id ?? null,
    sunan_personel_id: eskiDosya.sunan_personel_id ?? null,
    irtibat_yetkilisi_id: eskiDosya.irtibat_yetkilisi_id ?? null,
    durum_asama_id: 1,
    status: 'devam_ediyor',
    is_locked: 0,
    lock_reason: null,
    komisyon_seed_edildi: shouldCloneCommissions ? 1 : 0,
    yaklasik_maliyet: 0,
    firma_id: null,
    sablon_tercihleri: null,
    starred_docs: null,
    created_at: nowIso,
    updated_at: nowIso,
  }
}

export class CloneDossierUseCase {
  constructor(private readonly repo: IDossierCloneRepository) {}

  async getNextTeminNo(
    targetYear: number = new Date().getFullYear(),
    existingFiles: readonly CloneDossierSource[] = [],
  ): Promise<Result<string, AppError>> {
    try {
      const nextNo = await this.repo.calculateNextTeminNo(targetYear, existingFiles)
      return success(nextNo)
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: 'NEXT_TEMIN_NO_ERROR',
              message: error instanceof Error ? error.message : String(error),
            }),
      )
    }
  }

  async getCounts(dosyaId: number): Promise<Result<DossierCounts, AppError>> {
    try {
      const counts = await this.repo.getDossierCounts(dosyaId)
      return success(counts)
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: 'DOSSIER_COUNTS_ERROR',
              message: error instanceof Error ? error.message : String(error),
            }),
      )
    }
  }

  async execute(command: CloneDossierCommand): Promise<Result<CloneDossierResult, AppError>> {
    if (!command.sourceDossierId || command.sourceDossierId <= 0) {
      return failure(
        new AppError({
          code: 'INVALID_SOURCE_DOSSIER_ID',
          message: 'Klonlanacak kaynak dosya ID geçersiz.',
        }),
      )
    }
    return this.repo.cloneDossier(command)
  }
}

/**
 * Belirtilen yıl için en son kullanılan DT sıra numarasını bulur ve bir sonraki numarayı döner (örn: 2026/5).
 */
export async function calculateNextTeminNoWithDb(
  targetYear: number = new Date().getFullYear(),
  dosyalarList: CloneDossierSource[] = [],
  db?: DossierDbExecutor | null
): Promise<string> {
  const yearStr = String(targetYear)
  let maxSeq = extractMaxTeminSeq(dosyalarList, targetYear, 0)

  if (db) {
    try {
      const dbRes = await db.query<{ temin_no?: string | null; butce_yili?: number | null }>(
        'SELECT temin_no, butce_yili FROM DATA_TeminDosyasi'
      )
      if (dbRes?.success && Array.isArray(dbRes.data)) {
        maxSeq = extractMaxTeminSeq(dbRes.data, targetYear, maxSeq)
      }
    } catch (err) {
      console.warn('DB temin_no listeleme uyarısı:', err)
    }
  }

  return `${yearStr}/${maxSeq + 1}`
}

/**
 * Bir dosyanın alt kalem, firma ve komisyon sayılarını sorgular.
 */
export async function getDossierCountsWithDb(
  dosyaId: number,
  db?: DossierDbExecutor | null
): Promise<{ itemCount: number; firmCount: number; commissionCount: number }> {
  let itemCount = 0
  let firmCount = 0
  let commissionCount = 0

  if (db && dosyaId) {
    try {
      const [itemsRes, firmsRes, commRes] = await Promise.all([
        db.query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM DATA_TeminKalem WHERE temin_dosya_id = ?', [dosyaId]),
        db.query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM DATA_TeminFirma WHERE temin_dosya_id = ?', [dosyaId]),
        db.query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?', [dosyaId])
      ])
      if (itemsRes?.success && itemsRes.data?.[0]?.cnt !== undefined) itemCount = itemsRes.data[0].cnt
      if (firmsRes?.success && firmsRes.data?.[0]?.cnt !== undefined) firmCount = firmsRes.data[0].cnt
      if (commRes?.success && commRes.data?.[0]?.cnt !== undefined) commissionCount = commRes.data[0].cnt
    } catch (err) {
      console.error('Dosya alt sayaçları sorgulama hatası:', err)
    }
  }

  return { itemCount, firmCount, commissionCount }
}

/**
 * Mevcut Doğrudan Temin Dosyasını yalnızca temiz yapısal alanları ve kullanıcının
 * seçtiği alt kayıtlarla (kalem/firma/komisyon) klonlar.
 */
export async function cloneDossierWithDb(
  eskiDosya: CloneDossierSource,
  dosyalarList: CloneDossierSource[],
  addDosyaFn: (data: Record<string, any>) => Promise<any>,
  options?: CloneDossierCustomOptions,
  db?: DossierDbExecutor | null,
  onCloned?: (newId: number) => void
): Promise<CloneDossierResult> {
  try {
    const targetYear = resolveCloneTargetYear(options)
    const finalTeminNo =
      options?.temin_no?.trim() || (await calculateNextTeminNoWithDb(targetYear, dosyalarList, db))
    const shouldCloneItems = options?.cloneItems !== false
    const shouldCloneFirms = options?.cloneFirms !== false
    const shouldCloneCommissions = options?.cloneCommissions === true

    let oldItems: any[] = []
    let oldFirms: any[] = []
    let oldCommissions: any[] = []

    if (db && eskiDosya.id) {
      try {
        const [itemsRes, firmsRes, commRes] = await Promise.all([
          shouldCloneItems
            ? db.query('SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY id ASC', [eskiDosya.id])
            : Promise.resolve({ success: true, data: [] }),
          shouldCloneFirms
            ? db.query('SELECT * FROM DATA_TeminFirma WHERE temin_dosya_id = ?', [eskiDosya.id])
            : Promise.resolve({ success: true, data: [] }),
          shouldCloneCommissions
            ? db.query('SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?', [eskiDosya.id])
            : Promise.resolve({ success: true, data: [] })
        ])
        if (itemsRes?.success && Array.isArray(itemsRes.data)) oldItems = itemsRes.data
        if (firmsRes?.success && Array.isArray(firmsRes.data)) oldFirms = firmsRes.data
        if (commRes?.success && Array.isArray(commRes.data)) oldCommissions = commRes.data
      } catch (err) {
        console.error('Eski dosya verilerini okuma hatası:', err)
      }
    }

    const newDosyaPayload = buildCleanClonePayload(eskiDosya, finalTeminNo, options)

    const createRes = await addDosyaFn(newDosyaPayload)
    const newId =
      createRes?.lastInsertRowid ||
      createRes?.data?.lastInsertRowid ||
      createRes?.id

    if (newId && db) {
      if (shouldCloneItems && oldItems.length > 0) {
        for (const it of oldItems) {
          await db.run(
            `INSERT INTO DATA_TeminKalem 
             (temin_dosya_id, kalem_adi, aciklama, birim, miktar, tasinir_kodu, okas_kodu, kdv_orani, tipi)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              newId,
              it.kalem_adi || it.malzeme_adi || '',
              it.aciklama || '',
              it.birim || 'Adet',
              it.miktar || 1,
              it.tasinir_kodu || '',
              it.okas_kodu || '',
              it.kdv_orani ?? 20,
              it.tipi || 'Mal'
            ]
          )
        }
      }

      if (shouldCloneFirms && oldFirms.length > 0) {
        for (const f of oldFirms) {
          await db.run(
            `INSERT INTO DATA_TeminFirma 
             (temin_dosya_id, firma_id, ilgili_kisi_id, unvan, ilgili_kisi, telefon, email, teklif_toplami_kurus, teklif_durumu, aktif_mi)
             VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'Davet Edildi', 1)`,
            [
              newId,
              f.firma_id,
              f.ilgili_kisi_id || null,
              f.unvan,
              f.ilgili_kisi || f.yetkili_ad_soyad || null,
              f.telefon || null,
              f.email || null
            ]
          )
        }
      }

      if (shouldCloneCommissions && oldCommissions.length > 0) {
        for (const c of oldCommissions) {
          await db.run(
            `INSERT INTO DATA_TeminKomisyon 
             (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster, vekalet_unvani, baslangic_tarihi, bitis_tarihi, belge_kapsami, hedef_belgeler, asli_yedek, kaynak)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'klon')`,
            [
              newId,
              c.komisyon_id || null,
              c.personel_id || null,
              c.ad_soyad || '',
              c.unvan || '',
              c.gorev || c.gorevi || 'Üye',
              c.rol || 'Üye',
              c.komisyon_turu || '',
              c.belgede_goster ?? 1,
              c.vekalet_unvani || null,
              c.baslangic_tarihi || null,
              c.bitis_tarihi || null,
              c.belge_kapsami || 'tumu',
              c.hedef_belgeler || '["*"]',
              c.asli_yedek || (c.asil_mi === 0 ? 'Yedek' : 'Asil')
            ]
          )
        }
      }

      onCloned?.(newId)

      return {
        success: true,
        newId,
        nextTeminNo: finalTeminNo,
        clonedItemCount: shouldCloneItems ? oldItems.length : 0,
        clonedFirmCount: shouldCloneFirms ? oldFirms.length : 0,
        clonedCommissionCount: shouldCloneCommissions ? oldCommissions.length : 0
      }
    }

    return { success: false, error: 'Dosya kaydı veritabanına eklenemedi.' }
  } catch (err: any) {
    console.error('Klonlama motoru hatası:', err)
    return { success: false, error: err.message }
  }
}
