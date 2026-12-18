import { IRequestHandler } from '../../../core/mediator/types'
import { GetDosyaSablonVeriQuery } from './GetDosyaSablonVeriQuery'
import { DosyaSablonVeriDto } from '../dtos/DosyaSablonVeriDto'
import { getProcurementClient } from '../../../services/procurement/procurementClient'

export class GetDosyaSablonVeriQueryHandler implements IRequestHandler<
  GetDosyaSablonVeriQuery,
  DosyaSablonVeriDto | null
> {
  async handle(query: GetDosyaSablonVeriQuery): Promise<DosyaSablonVeriDto | null> {
    if (!query.dosyaId || !query.sablonKodu) {
      return null
    }
    const res = await getProcurementClient().getDocumentInstance({
      dosyaId: query.dosyaId,
      templateKey: query.sablonKodu
    })
    if (!res.success || !res.data) {
      return null
    }
    const doc = res.data
    return {
      id: doc.id,
      dosya_id: doc.dosyaId ?? query.dosyaId,
      temin_dosya_id: doc.dosyaId ?? query.dosyaId,
      sablon_kodu: doc.sablonKodu ?? query.sablonKodu,
      veri_json: JSON.stringify(doc.data ?? {}),
      updated_at: doc.updatedAt
    }
  }
}
