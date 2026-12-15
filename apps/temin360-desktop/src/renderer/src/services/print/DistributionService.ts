export type DistributionChannel = 'elektronik' | 'yazdirma' | 'her_ikisi'
export type DistributionStatus = 'hazirlandi' | 'gonderildi' | 'yanit_alindi'
export type RecipientType = 'firma' | 'birim' | 'komisyon' | 'personel'

export interface DistributionRecord {
  id: string
  dosyaId: number
  templateCode: string
  belgeAdi: string
  aliciTipi: RecipientType
  aliciAdi: string
  belgeAdedi: number
  kanal: DistributionChannel
  durum: DistributionStatus
  gonderimTarihi: string
  yanitNotu?: string
}

const DISTRIBUTION_KEY = 'temin_document_distributions_v1'

/**
 * Belge Dağıtım Merkezi kayıtlarını fiziksel yazdırma kuyruğundan bağımsız yönetir.
 */
export class DistributionService {
  list(dosyaId?: number | null): DistributionRecord[] {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DISTRIBUTION_KEY) : null
      const all: DistributionRecord[] = raw ? JSON.parse(raw) : []
      if (!Array.isArray(all)) return []
      return dosyaId ? all.filter((r) => r.dosyaId === dosyaId) : all
    } catch {
      return []
    }
  }

  private saveAll(records: DistributionRecord[]): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DISTRIBUTION_KEY, JSON.stringify(records))
      }
    } catch {
      // ignore
    }
  }

  createBatch(
    entries: Array<Omit<DistributionRecord, 'id' | 'gonderimTarihi'>>
  ): DistributionRecord[] {
    const existing = this.list()
    const now = new Date().toISOString()
    const created: DistributionRecord[] = entries.map((e) => ({
      ...e,
      id: `dist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      gonderimTarihi: now
    }))
    const next = [...created, ...existing].slice(0, 500)
    this.saveAll(next)
    return next
  }

  updateStatus(id: string, durum: DistributionStatus, yanitNotu?: string): DistributionRecord[] {
    const existing = this.list()
    const next = existing.map((r) =>
      r.id === id ? { ...r, durum, yanitNotu: yanitNotu ?? r.yanitNotu } : r
    )
    this.saveAll(next)
    return next
  }
}

export const distributionService = new DistributionService()
