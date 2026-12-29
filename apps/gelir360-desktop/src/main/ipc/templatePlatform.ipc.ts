import { ipcMain } from 'electron'
import {
  renderIhtiyacListesiSablonDocument,
  type SablonId,
  type SayfaKenarBoslugu
} from '@temin360/template-platform'

interface RenderTemplateRequest {
  templateId?: unknown
  data?: unknown
  orientation?: unknown
  margins?: unknown
}

function toRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return { ...(value as Record<string, unknown>) }
}

function toMargins(value: unknown): SayfaKenarBoslugu | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const raw = value as Record<string, unknown>
  const margins: SayfaKenarBoslugu = {}
  if (typeof raw.top === 'number' && Number.isFinite(raw.top)) margins.top = raw.top
  if (typeof raw.right === 'number' && Number.isFinite(raw.right)) margins.right = raw.right
  if (typeof raw.bottom === 'number' && Number.isFinite(raw.bottom)) margins.bottom = raw.bottom
  if (typeof raw.left === 'number' && Number.isFinite(raw.left)) margins.left = raw.left
  return Object.keys(margins).length > 0 ? margins : undefined
}

const SABLON_CONFIG: Record<string, { sablonId: SablonId; defaultTitle: string }> = {
  'ihtiyac-listesi': { sablonId: 'mektup', defaultTitle: 'İhtiyaç Listesi' },
  ihtiyac_listesi: { sablonId: 'mektup', defaultTitle: 'İhtiyaç Listesi' },
  mektup: { sablonId: 'mektup', defaultTitle: 'İhtiyaç Listesi' },
  'fiyat-mektup': { sablonId: 'fiyat-mektup', defaultTitle: 'Fiyat Araştırma Mektubu' },
  fiyat_mektup: { sablonId: 'fiyat-mektup', defaultTitle: 'Fiyat Araştırma Mektubu' },
  'fiyat-arastirma-mektubu': { sablonId: 'fiyat-mektup', defaultTitle: 'Fiyat Araştırma Mektubu' },
  cetvel: { sablonId: 'cetvel', defaultTitle: 'Birim Fiyat Teklif Cetveli' },
  'birim-fiyat-teklif-cetveli': { sablonId: 'cetvel', defaultTitle: 'Birim Fiyat Teklif Cetveli' },
  'teklif-cetveli': { sablonId: 'cetvel', defaultTitle: 'Birim Fiyat Teklif Cetveli' },
  onay: { sablonId: 'onay', defaultTitle: 'Onay Belgesi' },
  'onay-belgesi': { sablonId: 'onay', defaultTitle: 'Onay Belgesi' }
}

function resolveSablonConfig(templateId: string): { sablonId: SablonId; defaultTitle: string } | null {
  const normalized = templateId.trim().toLowerCase()
  if (!normalized) return null
  return SABLON_CONFIG[normalized] ?? null
}

export function registerTemplatePlatformIpcHandlers(): void {
  ipcMain.handle('template-platform:render', async (_, request: RenderTemplateRequest) => {
    try {
      const templateId = typeof request?.templateId === 'string' ? request.templateId.trim() : ''

      if (!templateId) {
        return { success: false, error: 'Şablon kimliği (templateId) gereklidir.' }
      }

      const resolved = resolveSablonConfig(templateId)
      if (!resolved) {
        return {
          success: false,
          error: `Bilinmeyen HBS şablonu: "${templateId}". Desteklenen şablonlar: mektup, fiyat-mektup, cetvel, onay.`
        }
      }

      const rawData = toRecord(request?.data)
      const margins = toMargins(request?.margins)
      const rawBaslik = rawData.baslik
      const baslik =
        typeof rawBaslik === 'string' && rawBaslik.trim().length > 0
          ? rawBaslik.trim()
          : resolved.defaultTitle
      const html = renderIhtiyacListesiSablonDocument(resolved.sablonId, rawData, baslik, margins)

      return {
        success: true,
        html,
        templateId: resolved.sablonId,
        title: baslik,
        orientation: 'portrait'
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Şablon oluşturulamadı.'
      }
    }
  })
}
