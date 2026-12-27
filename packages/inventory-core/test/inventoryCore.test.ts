import { describe, expect, it, vi } from 'vitest'
import {
  assertPositiveInt,
  calculateStockDelta,
  createInventoryIpcClient,
  InventoryService,
  IPC_INVENTORY_CHANNELS,
  isStockIncreasingMovement,
  registerInventoryIpcHandlers,
  type IInventoryRepository,
  type InventoryIpcMainLike
} from '../src/index'

function createMockRepository(): IInventoryRepository {
  return {
    listAmbarlar: vi.fn().mockResolvedValue([]),
    createAmbar: vi.fn().mockResolvedValue({ lastInsertRowid: 1 }),
    updateAmbar: vi.fn().mockResolvedValue({ updated: true }),
    deleteAmbar: vi.fn().mockResolvedValue({ deleted: true }),
    listStoklar: vi.fn().mockResolvedValue([]),
    listHareketler: vi.fn().mockResolvedValue([]),
    createHareket: vi.fn().mockResolvedValue({ lastInsertRowid: 10 }),
    listTifler: vi.fn().mockResolvedValue([]),
    createTif: vi.fn().mockResolvedValue({ tifId: 20 }),
    deleteTif: vi.fn().mockResolvedValue({ deleted: true }),
    updateTifDurum: vi.fn().mockResolvedValue({ updated: true })
  }
}

describe('@temin360/inventory-core', () => {
  it('stok yön ve delta hesaplamalarını doğru yapar', () => {
    expect(isStockIncreasingMovement('giris')).toBe(true)
    expect(isStockIncreasingMovement('iade')).toBe(true)
    expect(isStockIncreasingMovement('cikis')).toBe(false)
    expect(isStockIncreasingMovement('zimmet')).toBe(false)
    expect(isStockIncreasingMovement('hasar')).toBe(false)

    expect(calculateStockDelta('giris', 15)).toBe(15)
    expect(calculateStockDelta('iade', 5)).toBe(5)
    expect(calculateStockDelta('cikis', 7)).toBe(-7)
    expect(calculateStockDelta('zimmet', 3)).toBe(-3)
    expect(calculateStockDelta('hasar', 2)).toBe(-2)
  })

  it('assertPositiveInt geçersiz değerleri reddeder', () => {
    expect(assertPositiveInt(5, 'ID')).toBe(5)
    expect(() => assertPositiveInt(0, 'ID')).toThrow('Geçersiz ID.')
    expect(() => assertPositiveInt(-1, 'ID')).toThrow('Geçersiz ID.')
    expect(() => assertPositiveInt(1.5, 'ID')).toThrow('Geçersiz ID.')
    expect(() => assertPositiveInt('abc', 'ID')).toThrow('Geçersiz ID.')
  })

  it('InventoryService validasyon kurallarını repository öncesinde uygular', () => {
    const repo = createMockRepository()
    const service = new InventoryService(repo)

    expect(() => service.updateAmbar(1, {})).toThrow('Güncellenecek alan bulunamadı.')
    expect(() =>
      service.createHareket({
        ambar_id: 1,
        hareket_turu: 'giris',
        kalem_adi: '   ',
        miktar: 1
      })
    ).toThrow('Kalem adı zorunludur.')
    expect(() =>
      service.createHareket({
        ambar_id: 1,
        hareket_turu: 'hatali' as any,
        kalem_adi: 'Kalem',
        miktar: 1
      })
    ).toThrow('Geçersiz hareket türü')
    expect(() => service.updateTifDurum(1, 'bilinmeyen')).toThrow('Geçersiz TİF durumu')
    expect(repo.createHareket).not.toHaveBeenCalled()
    expect(repo.updateAmbar).not.toHaveBeenCalled()
    expect(repo.updateTifDurum).not.toHaveBeenCalled()
  })

  it('registerInventoryIpcHandlers + createInventoryIpcClient uçtan uca çalışır ve onBeforeHandle çağırır', async () => {
    const repo = createMockRepository()
    const service = new InventoryService(repo)
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    const onBeforeHandle = vi.fn()

    const ipcMain: InventoryIpcMainLike = {
      handle: (channel, handler) => {
        handlers.set(channel, handler)
      }
    }

    registerInventoryIpcHandlers(ipcMain, service, { onBeforeHandle })

    const client = createInventoryIpcClient({
      invoke: async (channel, ...args) => {
        const fn = handlers.get(channel)
        if (!fn) throw new Error(`Missing handler: ${channel}`)
        return await fn({ sender: {} }, ...args)
      }
    })

    const created = await client.createAmbar({
      ambar_adi: 'Test Ambar',
      aciklama: '',
      adres: '',
      semt: '',
      posta_kodu: '',
      sehir: '',
      telefon: '',
      faks: '',
      web_adresi: '',
      email: '',
      tasinir_kodu: '',
      tasinir_adi: ''
    })
    expect(created.lastInsertRowid).toBe(1)
    expect(onBeforeHandle).toHaveBeenCalledWith({ sender: {} }, IPC_INVENTORY_CHANNELS.CREATE)

    await expect(client.deleteTif(0)).rejects.toThrow('Geçersiz TİF ID.')
  })
})
