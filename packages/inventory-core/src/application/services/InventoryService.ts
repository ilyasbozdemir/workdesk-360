import {
  AMBAR_COLUMNS,
  assertPositiveInt,
  VALID_HAREKET_TURLERI,
  VALID_TIF_DURUMLARI,
  VALID_TIF_TURLERI,
  type Ambar,
  type AmbarHareket,
  type AmbarStok,
  type TifDurum,
  type TifKayit
} from '../../domain/ambar'
import type { AmbarInput, CreateHareketInput, CreateTifInput } from '../dto/ambar.dto'
import type { IInventoryRepository } from '../ports/IInventoryRepository'

export class InventoryService {
  constructor(private readonly repository: IInventoryRepository) {}

  listAmbarlar(): Promise<Ambar[]> {
    return this.repository.listAmbarlar()
  }

  createAmbar(rawInput: Partial<AmbarInput>): Promise<{ lastInsertRowid: number | null }> {
    return this.repository.createAmbar(rawInput ?? {})
  }

  updateAmbar(rawId: unknown, rawData: Partial<AmbarInput>): Promise<{ updated: true }> {
    const id = assertPositiveInt(rawId, 'ambar ID')
    const data = rawData ?? {}
    const hasUpdatableColumn = AMBAR_COLUMNS.some((col) => col in data)
    if (!hasUpdatableColumn) {
      throw new Error('Güncellenecek alan bulunamadı.')
    }
    return this.repository.updateAmbar(id, data)
  }

  deleteAmbar(rawId: unknown): Promise<{ deleted: true }> {
    const id = assertPositiveInt(rawId, 'ambar ID')
    return this.repository.deleteAmbar(id)
  }

  listStoklar(rawAmbarId?: unknown): Promise<AmbarStok[]> {
    const ambarId =
      rawAmbarId !== undefined && rawAmbarId !== null
        ? assertPositiveInt(rawAmbarId, 'ambar ID')
        : undefined
    return this.repository.listStoklar(ambarId)
  }

  listHareketler(rawAmbarId?: unknown): Promise<AmbarHareket[]> {
    const ambarId =
      rawAmbarId !== undefined && rawAmbarId !== null
        ? assertPositiveInt(rawAmbarId, 'ambar ID')
        : undefined
    return this.repository.listHareketler(ambarId)
  }

  createHareket(rawInput: CreateHareketInput): Promise<{ lastInsertRowid: number | null }> {
    const input = rawInput ?? ({} as CreateHareketInput)
    const ambarId = assertPositiveInt(input.ambar_id, 'ambar ID')
    if (!VALID_HAREKET_TURLERI.has(input.hareket_turu)) {
      throw new Error(`Geçersiz hareket türü: ${String(input.hareket_turu)}`)
    }
    if (!input.kalem_adi || !String(input.kalem_adi).trim()) {
      throw new Error('Kalem adı zorunludur.')
    }
    return this.repository.createHareket({
      ...input,
      ambar_id: ambarId
    })
  }

  listTifler(rawTeminDosyaId?: unknown): Promise<TifKayit[]> {
    const teminDosyaId =
      rawTeminDosyaId !== undefined && rawTeminDosyaId !== null
        ? assertPositiveInt(rawTeminDosyaId, 'temin dosya ID')
        : undefined
    return this.repository.listTifler(teminDosyaId)
  }

  createTif(rawInput: CreateTifInput): Promise<{ tifId: number | null }> {
    const input = rawInput ?? ({} as CreateTifInput)
    const teminDosyaId = assertPositiveInt(input.temin_dosya_id, 'temin dosya ID')
    const ambarId = assertPositiveInt(input.ambar_id, 'ambar ID')
    const fisTuru = input.fis_turu || 'giris'
    if (!VALID_TIF_TURLERI.has(fisTuru)) {
      throw new Error(`Geçersiz fiş türü: ${String(fisTuru)}`)
    }
    const durum = input.durum || 'onaylandi'
    if (!VALID_TIF_DURUMLARI.has(durum)) {
      throw new Error(`Geçersiz TİF durumu: ${String(durum)}`)
    }
    return this.repository.createTif({
      ...input,
      temin_dosya_id: teminDosyaId,
      ambar_id: ambarId,
      fis_turu: fisTuru,
      durum
    })
  }

  deleteTif(rawTifId: unknown): Promise<{ deleted: true }> {
    const tifId = assertPositiveInt(rawTifId, 'TİF ID')
    return this.repository.deleteTif(tifId)
  }

  updateTifDurum(rawId: unknown, rawDurum: unknown): Promise<{ updated: true }> {
    const id = assertPositiveInt(rawId, 'TİF ID')
    const durum = String(rawDurum ?? '')
    if (!VALID_TIF_DURUMLARI.has(durum)) {
      throw new Error(`Geçersiz TİF durumu: ${durum}`)
    }
    return this.repository.updateTifDurum(id, durum as TifDurum)
  }
}

