import { getProcurementClient } from '../procurement/procurementClient'
import type { IhtiyacRaporu, IhtiyacRaporuKalem, IhtiyacRaporuFilters } from './types'

function hasIpc(): boolean {
  return typeof window !== 'undefined' && Boolean(window.electron?.ipcRenderer)
}

function unwrapOrThrow<T>(
  res: { success: boolean; data?: T; error?: { message?: string } },
  fallbackMessage: string
): T {
  if (!res.success) {
    throw new Error(res.error?.message || fallbackMessage)
  }
  return res.data as T
}

export const ihtiyacRaporuRepository = {
  /**
   * Tüm ihtiyaç raporlarını ilişkili alım dosyası bilgileri ve kalem sayılarıyla birlikte listeler
   */
  async getRaporlar(filters?: IhtiyacRaporuFilters): Promise<IhtiyacRaporu[]> {
    if (!hasIpc()) return []
    const res = await getProcurementClient().listIhtiyacRaporlari(
      filters as Record<string, unknown> | undefined
    )
    const data = unwrapOrThrow(res, 'İhtiyaç raporları alınamadı.')
    return Array.isArray(data) ? (data as unknown as IhtiyacRaporu[]) : []
  },

  /**
   * ID'ye göre tekil ihtiyaç raporunu getirir
   */
  async getRaporById(id: number): Promise<IhtiyacRaporu | null> {
    if (!hasIpc()) return null
    const res = await getProcurementClient().getIhtiyacRaporuById(id)
    const data = unwrapOrThrow(res, 'İhtiyaç raporu alınamadı.')
    return (data as unknown as IhtiyacRaporu | null) ?? null
  },

  /**
   * Rapora ait ihtiyaç kalemlerini sıralı olarak getirir
   */
  async getRaporKalemleri(raporId: number): Promise<IhtiyacRaporuKalem[]> {
    if (!hasIpc()) return []
    const res = await getProcurementClient().getIhtiyacRaporuKalemleri(raporId)
    const data = unwrapOrThrow(res, 'İhtiyaç raporu kalemleri alınamadı.')
    return Array.isArray(data) ? (data as unknown as IhtiyacRaporuKalem[]) : []
  },

  /**
   * Yıl bazlı sıradaki rapor numarasını üretir (Örn: IR-2026/001)
   */
  async getNextRaporNo(year?: number): Promise<string> {
    const targetYear = year || new Date().getFullYear()
    if (!hasIpc()) return `IR-${targetYear}/001`
    const res = await getProcurementClient().getNextIhtiyacRaporuNo(year)
    return unwrapOrThrow(res, 'Sıradaki ihtiyaç raporu numarası alınamadı.')
  },

  /**
   * Yeni bir İhtiyaç Raporu ve kalemlerini oluşturur
   */
  async createRapor(
    rapor: Omit<IhtiyacRaporu, 'id' | 'created_at' | 'updated_at' | 'kalem_sayisi'>,
    kalemler: IhtiyacRaporuKalem[] = []
  ): Promise<number> {
    const res = await getProcurementClient().createIhtiyacRaporu({
      rapor: rapor as Record<string, unknown>,
      kalemler: kalemler as unknown as Record<string, unknown>[]
    })
    return unwrapOrThrow(res, 'İhtiyaç raporu oluşturulamadı.')
  },

  /**
   * Mevcut İhtiyaç Raporunu ve kalemlerini günceller
   */
  async updateRapor(
    id: number,
    rapor: Partial<IhtiyacRaporu>,
    kalemler?: IhtiyacRaporuKalem[]
  ): Promise<void> {
    const res = await getProcurementClient().updateIhtiyacRaporu({
      id,
      rapor: rapor as Record<string, unknown>,
      kalemler: kalemler as unknown as Record<string, unknown>[] | undefined
    })
    unwrapOrThrow(res, 'İhtiyaç raporu güncellenemedi.')
  },

  /**
   * Rapor kalemlerini temizleyip topluca yeniden kaydeder
   */
  async saveKalemler(raporId: number, kalemler: IhtiyacRaporuKalem[]): Promise<void> {
    const res = await getProcurementClient().saveIhtiyacRaporuKalemler({
      raporId,
      kalemler: kalemler as unknown as Record<string, unknown>[]
    })
    unwrapOrThrow(res, 'İhtiyaç raporu kalemleri kaydedilemedi.')
  },

  /**
   * Raporu siler (Kalemler CASCADE ile SQLite tarafından otomatik silinir)
   */
  async deleteRapor(id: number): Promise<void> {
    const res = await getProcurementClient().deleteIhtiyacRaporu(id)
    unwrapOrThrow(res, 'İhtiyaç raporu silinemedi.')
  },

  /**
   * Mevcut bir raporu kopyalayarak yeni, bağımsız bir kayıt oluşturur
   */
  async duplicateRapor(id: number): Promise<number> {
    const res = await getProcurementClient().duplicateIhtiyacRaporu(id)
    return unwrapOrThrow(res, 'İhtiyaç raporu kopyalanamadı.')
  },

  /**
   * İhtiyaç Raporu önizleme ekranında yapılan belge düzenlemelerini kalıcı olarak yazar
   */
  async saveBelgeSnapshot(
    raporId: number,
    templateId: string,
    data: Record<string, any>
  ): Promise<{ rapor: IhtiyacRaporu; linkedDosyaId: number | null }> {
    const res = await getProcurementClient().saveIhtiyacRaporuSnapshot({
      raporId,
      templateId,
      data
    })
    const result = unwrapOrThrow(res, 'İhtiyaç raporu belge snapshotı kaydedilemedi.')
    return {
      rapor: result.rapor as unknown as IhtiyacRaporu,
      linkedDosyaId: result.linkedDosyaId
    }
  }
}
