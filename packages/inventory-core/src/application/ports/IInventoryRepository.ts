import type { Ambar, AmbarHareket, AmbarStok, TifDurum, TifKayit } from '../../domain/ambar'
import type { AmbarInput, CreateHareketInput, CreateTifInput } from '../dto/ambar.dto'

export interface IInventoryRepository {
  listAmbarlar(): Promise<Ambar[]>
  createAmbar(input: Partial<AmbarInput>): Promise<{ lastInsertRowid: number | null }>
  updateAmbar(id: number, data: Partial<AmbarInput>): Promise<{ updated: true }>
  deleteAmbar(id: number): Promise<{ deleted: true }>

  listStoklar(ambarId?: number): Promise<AmbarStok[]>

  listHareketler(ambarId?: number): Promise<AmbarHareket[]>
  createHareket(input: CreateHareketInput): Promise<{ lastInsertRowid: number | null }>

  listTifler(teminDosyaId?: number): Promise<TifKayit[]>
  getDosyaProcurementType?(teminDosyaId: number): Promise<string | null>
  getKalemTipi?(teminKalemId: number): Promise<string | null>
  createTif(input: CreateTifInput): Promise<{ tifId: number | null }>
  deleteTif(tifId: number): Promise<{ deleted: true }>
  updateTifDurum(id: number, durum: TifDurum): Promise<{ updated: true }>
}
