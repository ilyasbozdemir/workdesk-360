import { getProcurementClient } from '../procurement/procurementClient'
import type {
  IhtiyacRaporu,
  DosyaOption,
  LinkToDosyaOptions,
  LinkToDosyaResult
} from './types'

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

export const ihtiyacRaporuLinkManager = {
  /**
   * Raporu mevcut bir alım dosyasına atomik transaction ile bağlar (Main IPC).
   */
  async linkToDosya(
    raporId: number,
    dosyaId: number,
    options?: LinkToDosyaOptions
  ): Promise<LinkToDosyaResult> {
    const res = await getProcurementClient().linkIhtiyacRaporuToDosya({
      raporId,
      dosyaId,
      options: options as Record<string, unknown> | undefined
    })
    return unwrapOrThrow(res, 'İhtiyaç raporu dosyaya bağlanamadı.')
  },

  /**
   * Raporun alım dosyası bağlantısını kaldırır
   */
  async unlinkFromDosya(raporId: number): Promise<void> {
    const res = await getProcurementClient().unlinkIhtiyacRaporuFromDosya(raporId)
    unwrapOrThrow(res, 'İhtiyaç raporu bağlantısı kaldırılamadı.')
  },

  /**
   * Dosyaya bağlama modalında listelenecek alım dosyalarını getirir
   */
  async getDosyalarForSelect(): Promise<DosyaOption[]> {
    if (!hasIpc()) return []
    const res = await getProcurementClient().getIhtiyacRaporuDosyaOptions()
    const data = unwrapOrThrow(res, 'Alım dosyaları listelenemedi.')
    return Array.isArray(data) ? (data as unknown as DosyaOption[]) : []
  },

  /**
   * Belirli bir alım dosyasına bağlı ihtiyaç raporunu getirir
   */
  async getLinkedRaporForDosya(dosyaId: number): Promise<IhtiyacRaporu | null> {
    if (!hasIpc()) return null
    const res = await getProcurementClient().getLinkedIhtiyacRaporuForDosya(dosyaId)
    const data = unwrapOrThrow(res, 'Bağlı ihtiyaç raporu alınamadı.')
    return (data as unknown as IhtiyacRaporu | null) ?? null
  }
}
