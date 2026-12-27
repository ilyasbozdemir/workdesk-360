import { getProcurementClient } from './procurement/procurementClient'

export interface KurumInfo {
  kurum_adi?: string
  kurum_anteti?: string[]
  makam_adi?: string
  sunulacak_makam_secimi?: 'kurum' | 'makam'
  sunulacak_kurum_adi?: string
  makam_adi_custom?: string
  harcama_birim_adi?: string
  il?: string
  ilce?: string
}

export const kurumService = {
  /**
   * TANIM_Kurum tablosundan kurum bilgilerini ve ayrıştırılmış antet satırlarını çeker.
   */
  async getKurumInfo(): Promise<KurumInfo | null> {
    try {
      if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
        return null
      }
      const res = await getProcurementClient().getPreviewKurumInfo()
      const row = res && res.success ? res.data : null

      if (!row) return null

      let antetSatirlari: string[] | undefined
      if (row.kurum_anteti) {
        try {
          const raw = row.kurum_anteti.trim()
          if (raw.startsWith('[') && raw.endsWith(']')) {
            const parsed = JSON.parse(raw)
            if (Array.isArray(parsed)) {
              antetSatirlari = parsed.map((s) => String(s).trim()).filter(Boolean)
            }
          } else {
            antetSatirlari = raw
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
          }
        } catch {
          antetSatirlari = [row.kurum_anteti.trim()]
        }
      }

      return {
        kurum_adi: row.kurum_adi || undefined,
        kurum_anteti: antetSatirlari && antetSatirlari.length > 0 ? antetSatirlari : undefined,
        makam_adi: row.makam_adi || undefined,
        sunulacak_makam_secimi: row.sunulacak_makam_secimi || undefined,
        sunulacak_kurum_adi: row.sunulacak_kurum_adi || undefined,
        makam_adi_custom: row.makam_adi_custom || undefined,
        harcama_birim_adi: row.harcama_birim_adi || undefined,
        il: row.il || undefined,
        ilce: row.ilce || undefined
      }
    } catch (err) {
      console.error('[kurumService] getKurumInfo error:', err)
      return null
    }
  }
}
