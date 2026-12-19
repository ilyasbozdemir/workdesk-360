import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mediator } from '../../../core/mediator'
import { GetDosyaSablonVeriQuery } from '../queries/GetDosyaSablonVeriQuery'
import { GetDosyaSablonVeriQueryHandler } from '../queries/GetDosyaSablonVeriQueryHandler'
import { SaveDosyaSablonVeriCommand } from '../commands/SaveDosyaSablonVeriCommand'
import { SaveDosyaSablonVeriCommandHandler } from '../commands/SaveDosyaSablonVeriCommandHandler'
import { dosyaSablonVeriService } from '../dosyaSablonVeriService'

describe('CQRS — DosyaSablonVeri Command / Query Handler ve Mediator Entegrasyonu', () => {
  const invokeMock = vi.fn()

  beforeEach(() => {
    invokeMock.mockReset()
    ;(window as any).electron = {
      ipcRenderer: {
        invoke: invokeMock
      }
    }
    // Mediator üzerinde handler'ların kayıtlı olduğundan emin ol
    mediator.register(GetDosyaSablonVeriQuery, new GetDosyaSablonVeriQueryHandler())
    mediator.register(SaveDosyaSablonVeriCommand, new SaveDosyaSablonVeriCommandHandler())
  })

  it('GetDosyaSablonVeriQueryHandler doğrudan SQL (db:query) yerine merkezi procurement:doc-instance:get kullanır', async () => {
    invokeMock.mockResolvedValueOnce({
      success: true,
      data: {
        id: 12,
        documentId: 'doc-uuid-12',
        dosyaId: 44,
        sablonKodu: 'piyasa-arastirma',
        data: { konu: 'Test Alımı', isLocked: false },
        updatedAt: '2026-12-17T10:00:00Z'
      }
    })

    const dto = await dosyaSablonVeriService.getVeri(44, 'piyasa-arastirma')
    expect(invokeMock).toHaveBeenCalledWith('procurement:doc-instance:get', {
      dosyaId: 44,
      templateKey: 'piyasa-arastirma'
    })
    expect(invokeMock).not.toHaveBeenCalledWith('db:query', expect.anything(), expect.anything())
    expect(dto).toEqual({
      id: 12,
      dosya_id: 44,
      temin_dosya_id: 44,
      sablon_kodu: 'piyasa-arastirma',
      veri_json: JSON.stringify({ konu: 'Test Alımı', isLocked: false }),
      updated_at: '2026-12-17T10:00:00Z'
    })
  })

  it('SaveDosyaSablonVeriCommandHandler geçersiz JSON verisini reddeder ve geçerli veriyi IPC Command ile kaydeder', async () => {
    await expect(
      dosyaSablonVeriService.saveVeri(44, 'onay-belgesi', '{bozuk json')
    ).rejects.toThrow('Geçersiz belge JSON verisi.')

    invokeMock.mockResolvedValueOnce({
      success: true,
      data: { documentId: 'doc-1' }
    })

    const ok = await dosyaSablonVeriService.saveVeri(
      44,
      'onay-belgesi',
      JSON.stringify({ sunulanMakam: 'Başkanlık' })
    )
    expect(ok).toBe(true)
    expect(invokeMock).toHaveBeenCalledWith('procurement:doc-instance:save', {
      dosyaId: 44,
      templateKey: 'onay-belgesi',
      data: { sunulanMakam: 'Başkanlık' },
      revisionReason: 'MANUAL_SAVE'
    })
  })

  it('SaveDosyaSablonVeriCommandHandler SerializedIpcError mesajını açıkça fırlatır', async () => {
    invokeMock.mockResolvedValueOnce({
      success: false,
      error: { code: 'DOCUMENT_LOCKED', message: 'Belge mühürlü olduğu için değiştirilemez.' }
    })

    await expect(
      dosyaSablonVeriService.saveVeri(44, 'onay-belgesi', '{}')
    ).rejects.toThrow('Belge mühürlü olduğu için değiştirilemez.')
  })
})
