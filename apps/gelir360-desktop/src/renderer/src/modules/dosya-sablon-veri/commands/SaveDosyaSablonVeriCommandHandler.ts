import { IRequestHandler } from '../../../core/mediator/types'
import { SaveDosyaSablonVeriCommand } from './SaveDosyaSablonVeriCommand'
import { SaveDosyaSablonVeriResultDto } from '../dtos/DosyaSablonVeriDto'
import { getProcurementClient } from '../../../services/procurement/procurementClient'

export class SaveDosyaSablonVeriCommandHandler implements IRequestHandler<
  SaveDosyaSablonVeriCommand,
  SaveDosyaSablonVeriResultDto
> {
  async handle(command: SaveDosyaSablonVeriCommand): Promise<SaveDosyaSablonVeriResultDto> {
    let parsedData: Record<string, unknown> = {}
    if (command.veriJson) {
      try {
        const parsed = JSON.parse(command.veriJson)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          parsedData = parsed as Record<string, unknown>
        }
      } catch {
        throw new Error('Geçersiz belge JSON verisi.')
      }
    }

    const res = await getProcurementClient().saveDocumentInstance({
      dosyaId: command.dosyaId,
      templateKey: command.sablonKodu,
      data: parsedData,
      revisionReason: 'MANUAL_SAVE'
    })

    if (!res.success) {
      const errMsg =
        typeof res.error === 'string' ? res.error : res.error?.message
      throw new Error(errMsg || 'Belge verisi kaydedilemedi.')
    }

    return {
      success: true,
      dosya_id: command.dosyaId,
      temin_dosya_id: command.dosyaId,
      sablon_kodu: command.sablonKodu
    }
  }
}
