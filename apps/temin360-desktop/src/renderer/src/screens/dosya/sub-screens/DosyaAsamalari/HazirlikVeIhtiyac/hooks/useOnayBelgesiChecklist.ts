import { useMemo } from 'react'
import type { DossierDocumentSnapshotStatus } from '../../../components/MalzemeListesi/utils/itemChangeGuard'
import {
  buildOnayBelgesiChecklistVM,
  type OnayBelgesiChecklistVM
} from '../onayBelgesiChecklist.vm'

export interface UseOnayBelgesiChecklistParams {
  activeDosya?: Record<string, any> | null
  items?: unknown[]
  snapshotDocuments?: DossierDocumentSnapshotStatus[]
}

/**
 * Onay belgesi ön koşulları için veri toplayıcı.
 * Karar mantığı içermez; topladığı veriyi saf VM üreticisine devreder.
 */
export function useOnayBelgesiChecklist({
  activeDosya,
  items = [],
  snapshotDocuments = []
}: UseOnayBelgesiChecklistParams): OnayBelgesiChecklistVM {
  return useMemo(() => {
    const snapshotCodes = snapshotDocuments.flatMap((doc) =>
      doc.hasSnapshot ? doc.rawCodes : []
    )

    return buildOnayBelgesiChecklistVM({
      kalemSayisi: items.length,
      birimAtanmis: Boolean(activeDosya?.birim_id),
      snapshotCodes,
      yaklasikMaliyet: Number(activeDosya?.yaklasik_maliyet || 0),
      harcamaYetkilisiAdi:
        activeDosya?.harcama_yetkilisi ||
        activeDosya?.harcama_yetkilisi_adi ||
        activeDosya?.harcamaYetkilisiAdi ||
        activeDosya?.harcamaYetkilisi ||
        activeDosya?.onaylayan ||
        activeDosya?.baskan_adi ||
        null,
      fiyatFarkiDayanagi: activeDosya?.fiyat_farki_dayanagi || null
    })
  }, [activeDosya, items, snapshotDocuments])
}
