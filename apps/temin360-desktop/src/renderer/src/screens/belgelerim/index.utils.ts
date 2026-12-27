import type { KutuphaneBelge } from './services/kutuphaneService'

export type BelgelerimFilterMode = 'all' | 'favori' | 'arsiv' | 'cop'
export type BelgelerimGrupSelection = number | null | 'all' | 'root'

export function parseBelgeTags(raw: string | string[] | undefined): string[] {
  if (!raw) return []
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch {
    return []
  }
}

export function extractUniqueBelgeTags(belgeler: KutuphaneBelge[]): string[] {
  return Array.from(new Set(belgeler.flatMap((b) => parseBelgeTags(b.etiketler))))
}

export function filterBelgelerByTag(
  belgeler: KutuphaneBelge[],
  selectedTag: string | null
): KutuphaneBelge[] {
  if (!selectedTag) return belgeler
  return belgeler.filter((b) => parseBelgeTags(b.etiketler).includes(selectedTag))
}

export const SAMPLE_BELGE_HTML = `
  <h1>Doğrudan Temin Hizmet Sözleşmesi</h1>
  <p>İşbu sözleşme bir tarafta <span data-ph="idareAdi" data-label="İdare Adı"></span> ile diğer tarafta yüklenici <span data-ph="firmaAdi" data-label="Firma Adı"></span> arasında akdedilmiştir.</p>
  <p>İşin Konusu: <span data-ph="isKonusu" data-label="İşin Konusu"></span></p>
  <p>Toplam Tutar: <span data-ph="toplamTutar" data-label="Toplam Tutar (TL)"></span> TL'dir.</p>
  <div data-cond="kdvDahilMi">
    <p><strong>Özel Not:</strong> Belirtilen fiyata Katma Değer Vergisi (KDV) dahildir.</p>
  </div>
  <p>Tarih: <span data-ph="tarih" data-label="Sözleşme Tarihi"></span></p>
`
