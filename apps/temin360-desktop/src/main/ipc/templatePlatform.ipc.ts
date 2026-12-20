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

const IHTIYAC_LISTESI_TEMPLATE_IDS = new Set(['ihtiyac-listesi', 'ihtiyac_listesi'])

function resolveSablonId(templateId: string): SablonId | null {
  const normalized = templateId.trim().toLowerCase()
  if (!normalized) return null

  if (IHTIYAC_LISTESI_TEMPLATE_IDS.has(normalized)) {
    return 'mektup'
  }

  return null
}

export function registerTemplatePlatformIpcHandlers(): void {
  ipcMain.handle('template-platform:render', async (_, request: RenderTemplateRequest) => {
    try {
      const templateId = typeof request?.templateId === 'string' ? request.templateId.trim() : ''

      if (!templateId) {
        return { success: false, error: 'Şablon kimliği (templateId) gereklidir.' }
      }

      const sablonId = resolveSablonId(templateId)
      if (!sablonId) {
        return {
          success: false,
          error: `Henüz hazır değil: "${templateId}" şablonu için HBS dosyası henüz hazır değil. Şu an yalnızca İhtiyaç Listesi (.hbs) desteklenmektedir.`
        }
      }

      const rawData = toRecord(request?.data)
      const margins = toMargins(request?.margins)
      const rawBaslik = rawData.baslik
      const baslik =
        typeof rawBaslik === 'string' && rawBaslik.trim().length > 0
          ? rawBaslik.trim()
          : 'İhtiyaç Listesi'
      const html = renderIhtiyacListesiSablonDocument('mektup', rawData, baslik, margins)

      return {
        success: true,
        html,
        templateId,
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
