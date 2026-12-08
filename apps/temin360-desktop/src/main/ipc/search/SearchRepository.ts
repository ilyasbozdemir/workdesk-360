import type Database from 'better-sqlite3'
import type {
  SearchRequestDto,
  SearchResponseDto,
  SearchResultItemDto
} from '../../../shared/types/search'
import { matchesTurkishSearch } from './turkishSearchNormalizer'

export class SearchRepository {
  constructor(private readonly db: Database.Database) {}

  search(request: SearchRequestDto): SearchResponseDto {
    const query = String(request.query ?? '').trim()
    const limit = Math.min(Math.max(Number(request.limit ?? 50), 1), 200)
    const offset = Math.max(Number(request.offset ?? 0), 0)
    const activeOnly = request.activeOnly !== false

    let matched: SearchResultItemDto[] = []

    switch (request.entity) {
      case 'firma': {
        const where = activeOnly ? 'WHERE COALESCE(aktif_mi, 1) = 1' : ''
        const rows = this.db
          .prepare(
            `SELECT id, unvan, firma_kodu, vergi_no, ilgili_adi, telefon
             FROM TANIM_Firma ${where}`
          )
          .all() as Array<{
          id: number
          unvan: string
          firma_kodu: string | null
          vergi_no: string | null
          ilgili_adi: string | null
          telefon: string | null
        }>

        matched = rows
          .filter((r) =>
            matchesTurkishSearch([r.unvan, r.firma_kodu, r.vergi_no, r.ilgili_adi], query)
          )
          .sort((a, b) => a.unvan.localeCompare(b.unvan, 'tr-TR'))
          .map((r) => ({
            id: r.id,
            entity: 'firma',
            title: r.unvan,
            subtitle: r.ilgili_adi || r.telefon || null,
            code: r.vergi_no || r.firma_kodu || null
          }))
        break
      }

      case 'malzeme': {
        const where = activeOnly ? 'WHERE COALESCE(aktif_mi, 1) = 1' : ''
        const rows = this.db
          .prepare(
            `SELECT id, kalem_adi, aciklama, birim, tasinir_kodu, kategori
             FROM TANIM_Kalem ${where}`
          )
          .all() as Array<{
          id: number
          kalem_adi: string
          aciklama: string | null
          birim: string | null
          tasinir_kodu: string | null
          kategori: string | null
        }>

        matched = rows
          .filter((r) =>
            matchesTurkishSearch([r.kalem_adi, r.aciklama, r.tasinir_kodu, r.kategori], query)
          )
          .sort((a, b) => a.kalem_adi.localeCompare(b.kalem_adi, 'tr-TR'))
          .map((r) => ({
            id: r.id,
            entity: 'malzeme',
            title: r.kalem_adi,
            subtitle: r.aciklama || r.birim || null,
            code: r.tasinir_kodu || null
          }))
        break
      }

      case 'personel': {
        const where = activeOnly ? 'WHERE COALESCE(aktif_mi, 1) = 1' : ''
        const rows = this.db
          .prepare(
            `SELECT id, ad_soyad, unvan, gorev, birim, sicil_no
             FROM TANIM_Personel ${where}`
          )
          .all() as Array<{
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
        const where = activeOnly ? 'WHERE COALESCE(is_deleted, 0) = 0' : ''
        const rows = this.db
          .prepare(
            `SELECT id, temin_no, konu, birim_adi, tur
             FROM DATA_TeminDosyasi ${where}`
          )
          .all() as Array<{
          id: number
          temin_no: string | null
          konu: string
          birim_adi: string | null
          tur: string | null
        }>

        matched = rows
          .filter((r) => matchesTurkishSearch([r.temin_no, r.konu, r.birim_adi, r.tur], query))
          .sort((a, b) => a.konu.localeCompare(b.konu, 'tr-TR'))
          .map((r) => ({
            id: r.id,
            entity: 'dosya',
            title: r.konu,
            subtitle: r.birim_adi || r.tur || null,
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
