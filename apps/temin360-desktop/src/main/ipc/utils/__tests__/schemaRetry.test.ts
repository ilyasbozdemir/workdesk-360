// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import { withSchemaRetry } from '../schemaRetry'

describe('withSchemaRetry — Şema Otomatik Onarım Sınırları', () => {
  it("İhale 360'a özgü DATA_IhaleFirma tablosu eksik olduğunda auto-repair tetiklemez", async () => {
    const repairSchema = vi.fn().mockResolvedValue(undefined)
    const err = new Error('no such table: DATA_IhaleFirma')
    const fn = vi.fn().mockRejectedValue(err)

    await expect(
      withSchemaRetry(fn, repairSchema, 'SELECT COUNT(*) AS cnt FROM DATA_IhaleFirma WHERE firma_id = ?')
    ).rejects.toThrow('no such table: DATA_IhaleFirma')

    expect(fn).toHaveBeenCalledTimes(1)
    expect(repairSchema).not.toHaveBeenCalled()
  })

  it('Tanımlı TEMİN 360 tablosu (DATA_TeminDosyasi) eksik olduğunda repairSchema çalıştırıp bir kez daha dener', async () => {
    const repairSchema = vi.fn().mockResolvedValue(undefined)
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('no such table: DATA_TeminDosyasi'))
      .mockResolvedValueOnce([{ id: 1 }])

    const result = await withSchemaRetry(fn, repairSchema, 'SELECT id FROM DATA_TeminDosyasi')

    expect(result).toEqual([{ id: 1 }])
    expect(repairSchema).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
