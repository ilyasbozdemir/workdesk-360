import type Database from 'better-sqlite3'
import { decryptQueryResultRows } from '@dt/database'
import { workspaceKeyring } from '../../security/workspaceKeyring'
import type {
  SearchRequestDto,
  SearchResponseDto,
  SearchResultItemDto
} from '../../../shared/types/search'
import { matchesTurkishSearch, normalizeTurkishSearchText } from './turkishSearchNormalizer'

export class SearchRepository {
  constructor(private readonly db: Database.Database) {}

  /** fts_dosya tablosunun (schema v51 migration) varlığını kontrol eder. */
  private hasDosyaFts(): boolean {
    try {
      const row = this.db
        .prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='table' AND name='fts_dosya'")
        .get() as { ok: number } | undefined
      return !!row?.ok
    } catch {
      return false
    }
  }

  search(request: SearchRequestDto): SearchResponseDto {
    const query = String(request.query ?? '').trim()
    const limit = Math.min(Math.max(Number(request.limit ?? 50), 1), 200)
    const offset = Math.max(Number(request.offset ?? 0), 0)
    const activeOnly = request.activeOnly !== false

    let matched: SearchResultItemDto[] = []

    switch (request.entity) {
      case 'firma': {
        const where = activeOnly ? 'WHERE COALESCE(f.aktif_mi, 1) = 1' : ''
        const hasKisiTable = !!this.db
          .prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='table' AND name='TANIM_FirmaKisi'")
          .get()
        const rawRows = this.db
          .prepare(
            hasKisiTable
              ? `SELECT f.id, f.unvan, f.firma_kodu, f.vergi_no,
                        COALESCE(NULLIF(k.ad_soyad, ''), f.ilgili_adi) AS ilgili_kisi,
                        COALESCE(NULLIF(k.cep_telefonu, ''), NULLIF(k.telefon, ''), f.telefon) AS telefon
                 FROM TANIM_Firma f
                 LEFT JOIN TANIM_FirmaKisi k ON k.firma_id = f.id AND k.birincil_mi = 1 AND k.aktif_mi = 1
                 ${where}`
              : `SELECT f.id, f.unvan, f.firma_kodu, f.vergi_no, f.ilgili_adi AS ilgili_kisi, f.telefon
                 FROM TANIM_Firma f ${where}`
          )
          .all() as Record<string, unknown>[]
        const rows = decryptQueryResultRows(rawRows, workspaceKeyring.getActiveKeys()) as Array<{
          id: number
          unvan: string
          firma_kodu: string | null
          vergi_no: string | null
          ilgili_kisi: string | null
          telefon: string | null
        }>

        matched = rows
          .filter((r) =>
            matchesTurkishSearch([r.unvan, r.firma_kodu, r.vergi_no, r.ilgili_kisi], query)
          )
          .sort((a, b) => a.unvan.localeCompare(b.unvan, 'tr-TR'))
          .map((r) => ({
            id: r.id,
            entity: 'firma',
            title: r.unvan,
            subtitle: r.ilgili_kisi || r.telefon || null,
            code: r.vergi_no || r.firma_kodu || null
          }))
        break
      }

      case 'malzeme': {
        const where = activeOnly ? 'WHERE COALESCE(aktif_mi, 1) = 1' : ''
        const rows = this.db
          .prepare(
            `SELECT id, kalem_adi, ozelligi, birim, tasinir_kodu, kategori, poz_no, hizmet_kodu
             FROM TANIM_Kalem ${where}`
          )
          .all() as Array<{
          id: number
          kalem_adi: string
          ozelligi: string | null
          birim: string | null
          tasinir_kodu: string | null
          kategori: string | null
          poz_no: string | null
          hizmet_kodu: string | null
        }>

        matched = rows
          .filter((r) =>
            matchesTurkishSearch(
              [r.kalem_adi, r.ozelligi, r.tasinir_kodu, r.kategori, r.poz_no, r.hizmet_kodu],
              query
            )
          )
          .sort((a, b) => a.kalem_adi.localeCompare(b.kalem_adi, 'tr-TR'))
          .map((r) => ({
            id: r.id,
            entity: 'malzeme',
            title: r.kalem_adi,
            subtitle: r.ozelligi || r.birim || null,
            code: r.tasinir_kodu || r.poz_no || r.hizmet_kodu || null
          }))
        break
      }

      case 'personel': {
        const where = activeOnly ? 'WHERE COALESCE(aktif_mi, 1) = 1' : ''
        const rawRows = this.db
          .prepare(
            `SELECT id, ad_soyad, unvan, gorev, birim, sicil_no
             FROM TANIM_Personel ${where}`
          )
          .all() as Record<string, unknown>[]
        const rows = decryptQueryResultRows(rawRows, workspaceKeyring.getActiveKeys()) as Array<{
          id: number
          ad_soyad: string
          unvan: string | null
          gorev: string | null
          birim: string | null
          sicil_no: string | null
        }>

        matched = rows
          .filter((r) =>
            matchesTurkishSearch([r.ad_soyad, r.unvan, r.gorev, r.birim, r.sicil_no], query)
          )
          .sort((a, b) => a.ad_soyad.localeCompare(b.ad_soyad, 'tr-TR'))
          .map((r) => ({
            id: r.id,
            entity: 'personel',
            title: r.ad_soyad,
            subtitle: r.unvan || r.gorev || r.birim || null,
            code: r.sicil_no || null
          }))
        break
      }

      case 'dosya': {
        // FTS5 external-content indeksi (schema v51) kullanılır.
        // arama_norm kolonu trigger'larda Türkçe normalizasyonla üretilir;
        // FTS5 bu kolon üzerinde MATCH yapar. is_deleted filtresi FTS5 tarafından
        // kendiliğinden uygulanmaz; ana tabloyla JOIN yapılarak uygulanır.
        // FTS5 yoksa (eski DB / migration çalışmamışsa) mevcut JS yöntemine düşülür.
        const ftsAvailable = this.hasDosyaFts()
        const normalized = normalizeTurkishSearchText(query)
        // FTS5 sorgu sözdiziminden özel karakterleri arındır, her token'a prefix (*) ekle.
        const ftsQuery = normalized
          .split(' ')
          .filter(Boolean)
          .map((t) => `${t.replace(/["()*:^\-]/g, '')}*`)
          .join(' ')

        if (ftsAvailable && ftsQuery) {
          const whereActive = activeOnly
            ? 'AND d.id IN (SELECT id FROM DATA_TeminDosyasi WHERE COALESCE(is_deleted, 0) = 0)'
            : ''
          const rows = this.db
            .prepare(
              `SELECT d.id, d.temin_no, d.konu, d.birim, d.tur,
                      bm25(fts_dosya) AS score
               FROM fts_dosya
               JOIN DATA_TeminDosyasi d ON d.id = fts_dosya.rowid
               WHERE fts_dosya.arama_norm MATCH ?
               ${whereActive}
               ORDER BY score ASC
               LIMIT ? OFFSET ?`
            )
            .all(ftsQuery, limit, offset) as Array<{
            id: number
            temin_no: string | null
            konu: string
            birim: string | null
            tur: string | null
            score: number
          }>

          // FTS5 matched kayıt sayısı (toplam) için ayrı sorgu
          const totalRow = this.db
            .prepare(
              `SELECT COUNT(*) AS c
               FROM fts_dosya
               JOIN DATA_TeminDosyasi d ON d.id = fts_dosya.rowid
               WHERE fts_dosya.arama_norm MATCH ?
               ${whereActive}`
            )
            .get(ftsQuery) as { c: number }

          matched = rows.map((r) => ({
            id: r.id,
            entity: 'dosya' as const,
            title: r.konu,
            subtitle: r.birim || r.tur || null,
            code: r.temin_no || null
          }))

          return {
            success: true,
            entity: request.entity,
            query,
            total: totalRow.c,
            items: matched
          }
        }

        // Fallback: FTS5 yoksa veya boş normalize sorguysa mevcut yöntem
        const where = activeOnly ? 'WHERE COALESCE(is_deleted, 0) = 0' : ''
        const rows = this.db
          .prepare(
            `SELECT id, temin_no, konu, birim, tur
             FROM DATA_TeminDosyasi ${where}`
          )
          .all() as Array<{
          id: number
          temin_no: string | null
          konu: string
          birim: string | null
          tur: string | null
        }>

        matched = rows
          .filter((r) => matchesTurkishSearch([r.temin_no, r.konu, r.birim, r.tur], query))
          .sort((a, b) => a.konu.localeCompare(b.konu, 'tr-TR'))
          .map((r) => ({
            id: r.id,
            entity: 'dosya',
            title: r.konu,
            subtitle: r.birim || r.tur || null,
            code: r.temin_no || null
          }))
        break
      }
    }

    return {
      success: true,
      entity: request.entity,
      query,
      total: matched.length,
      items: matched.slice(offset, offset + limit)
    }
  }
}
