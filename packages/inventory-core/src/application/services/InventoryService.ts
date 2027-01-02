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

export interface TifEligibilityGuardInput {
  procurementType?: string | null
  ambarId?: number | string | null
  items: ReadonlyArray<{
    kalem_adi?: string | null
    tipi?: string | null
    tasinir_kodu?: string | null
    miktar?: number | null
  }>
}

export interface TifEligibilityGuardResult {
  eligible: boolean
  summary?: string
}

export type TifEligibilityGuard = (input: TifEligibilityGuardInput) => TifEligibilityGuardResult

export interface InventoryServiceOptions {
  tifEligibilityGuard?: TifEligibilityGuard
}

export class InventoryService {
  private readonly tifEligibilityGuard?: TifEligibilityGuard

  constructor(
    private readonly repository: IInventoryRepository,
    options?: InventoryServiceOptions
  ) {
    this.tifEligibilityGuard = options?.tifEligibilityGuard
  }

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

  async createTif(rawInput: CreateTifInput): Promise<{ tifId: number | null }> {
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

    const kalemler = Array.isArray(input.kalemler) ? input.kalemler : []
    if (kalemler.length === 0) {
      throw new Error('TİF için en az bir malzeme kalemi bulunmalıdır.')
    }

    // İstemciden gelen dosya türü / kalem türü tek başına güvenilir kabul edilmez;
    // mümkünse veritabanındaki gerçek kayıtlar okunur.
    let procurementType: string | null = null
    if (this.repository.getDosyaProcurementType) {
      procurementType = await this.repository.getDosyaProcurementType(teminDosyaId)
      if (procurementType === null) {
        throw new Error(`TİF oluşturulacak temin dosyası bulunamadı (ID: ${teminDosyaId}).`)
      }
    }

    const validatedItems = await Promise.all(
      kalemler.map(async (item, index) => {
        const rowNo = index + 1
        if (!item?.kalem_adi || !String(item.kalem_adi).trim()) {
          throw new Error(`${rowNo}. satırda malzeme adı boş bırakılamaz.`)
        }
        const qty = Number(item.miktar)
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(`${rowNo}. satırda miktar 0'dan büyük olmalıdır.`)
        }
        if (!item.tasinir_kodu || !String(item.tasinir_kodu).trim()) {
          throw new Error(`${rowNo}. satırda taşınır kodu eksiktir. TİF üretmeden önce geçerli bir taşınır kodu giriniz.`)
        }
        let dbTipi: string | null = null
        if (item.temin_kalem_id && this.repository.getKalemTipi) {
          dbTipi = await this.repository.getKalemTipi(item.temin_kalem_id)
        }
        return {
          kalem_adi: item.kalem_adi,
          tipi: dbTipi,
          tasinir_kodu: item.tasinir_kodu,
          miktar: qty
        }
      })
    )

    if (this.tifEligibilityGuard) {
      const eligibility = this.tifEligibilityGuard({
        procurementType,
        ambarId,
        items: validatedItems
      })
      if (!eligibility.eligible) {
        throw new Error(eligibility.summary || 'TİF oluşturma kurallarına uygun olmayan kayıt tespit edildi.')
      }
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

