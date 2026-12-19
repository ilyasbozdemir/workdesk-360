import { TemplateResolver, resolveTemplateKey, InstitutionalHeaderProvider } from '@temin360/document-templates'
import { getDefaultMappingForProcess } from '../constants/mappings'
import { resolveTemplateConfig } from '../screens/dosya/components/DocumentPreviewModalV3/templateResolver'
import { TemplateRegistry } from '@worksuite-360/document-engine'
import { onAppEvent, type AppEventMessage } from '../utils/appEvents'

export interface PreloadedDocumentData {
  payloadData: any
  resolvedData: any
  timestamp: number
}

class DocumentPreloadService {
  private cache: Map<string, PreloadedDocumentData> = new Map()
  private inFlight: Map<string, Promise<PreloadedDocumentData | null>> = new Map()
  private stageWarmTimeout: any = null
  private hoverDebounce: Map<string, any> = new Map()
  private unsubscribeAppEvents: (() => void) | null = null
  private rotaUpdateHandler: (() => void) | null = null

  constructor() {
    this.init()
  }

  /**
   * Initialize event subscriptions idempotently (prevents duplicate listeners).
   */
  public init(): void {
    if (typeof window === 'undefined') return

    if (!this.unsubscribeAppEvents) {
      this.unsubscribeAppEvents = onAppEvent(
        [
          'dossier:updated',
          'items:changed',
          'bids:changed',
          'documents:changed',
          'commissions:changed',
          'settings:changed',
          'status:changed',
          'workspace:refreshed'
        ],
        (msg: AppEventMessage) => {
          const isGlobalInstitutionEvent =
            msg.type === 'settings:changed' || msg.type === 'workspace:refreshed'
          const rawDosyaId = msg.payload?.dosyaId
          const numericDosyaId =
            rawDosyaId !== undefined && rawDosyaId !== null ? Number(rawDosyaId) : 0

          if (isGlobalInstitutionEvent || !numericDosyaId || Number.isNaN(numericDosyaId)) {
            this.invalidateCache(undefined, true)
            return
          }

          this.invalidateCache(numericDosyaId, false)
        }
      )
    }

    if (!this.rotaUpdateHandler) {
      this.rotaUpdateHandler = () => {
        this.invalidateCache(undefined, false)
      }
      window.addEventListener('temin360:rota-defaults-updated', this.rotaUpdateHandler)
    }
  }

  /**
   * Clean up event subscriptions and pending timers.
   */
  public destroy(): void {
    if (this.unsubscribeAppEvents) {
      this.unsubscribeAppEvents()
      this.unsubscribeAppEvents = null
    }
    if (typeof window !== 'undefined' && this.rotaUpdateHandler) {
      window.removeEventListener('temin360:rota-defaults-updated', this.rotaUpdateHandler)
      this.rotaUpdateHandler = null
    }
    if (this.stageWarmTimeout) {
      clearTimeout(this.stageWarmTimeout)
      this.stageWarmTimeout = null
    }
    for (const timer of this.hoverDebounce.values()) {
      clearTimeout(timer)
    }
    this.hoverDebounce.clear()
  }

  private getKey(documentId: string, dosyaId: number = 0, scopeKey: string = 'default'): string {
    const canonical = resolveTemplateKey(documentId)
    const cleanDoc = (canonical || documentId)
      .replace(/\.html$/i, '')
      .trim()
      .toLowerCase()
    const cleanScope = String(scopeKey || 'default').trim() || 'default'
    return `${dosyaId}_${cleanDoc}_${cleanScope}`
  }

  public getCachedDocument(
    documentId: string,
    dosyaId: number = 0,
    scopeKey: string = 'default'
  ): PreloadedDocumentData | null {
    if (!documentId) return null
    const key = this.getKey(documentId, dosyaId, scopeKey)
    const cached = this.cache.get(key)
    if (!cached) return null

    // 5 minutes TTL
    if (Date.now() - cached.timestamp > 5 * 60 * 1000) {
      this.cache.delete(key)
      return null
    }

    return cached
  }

  public updateCachedResolvedData(
    documentId: string,
    dosyaId: number = 0,
    resolvedData: any,
    scopeKey: string = 'default'
  ): void {
    if (!documentId) return
    const key = this.getKey(documentId, dosyaId, scopeKey)
    const existing = this.cache.get(key)
    if (existing) {
      existing.resolvedData = { ...existing.resolvedData, ...resolvedData }
      if (!existing.payloadData) existing.payloadData = {}
      existing.payloadData.savedSnapshot = { ...resolvedData }
      existing.timestamp = Date.now()
    } else {
      this.cache.set(key, {
        payloadData: { savedSnapshot: { ...resolvedData } },
        resolvedData,
        timestamp: Date.now()
      })
    }
  }

  public async preloadDocument(
    documentId: string,
    dosyaId: number = 0,
    scopeKey: string = 'default'
  ): Promise<PreloadedDocumentData | null> {
    if (!documentId) return null
    const key = this.getKey(documentId, dosyaId, scopeKey)

    const existing = this.getCachedDocument(documentId, dosyaId, scopeKey)
    if (existing) {
      return existing
    }

    if (this.inFlight.has(key)) {
      return this.inFlight.get(key)!
    }

    const task = (async (): Promise<PreloadedDocumentData | null> => {
      try {
        const { resolvedId } = resolveTemplateConfig(documentId)

        const queryExecutor = async (sql: string, params: any[]): Promise<any[]> => {
          if (!window.electron?.ipcRenderer) return []
          try {
            const res = await window.electron.ipcRenderer.invoke('db:query', sql, params)
            return res && res.success ? res.data : []
          } catch {
            return []
          }
        }

        const payloadData: any = {}
        let resolvedData: any = {}
        let savedSnapshot: any = null
        if (window.electron?.ipcRenderer) {
          try {
            const getRes = await window.electron.ipcRenderer.invoke('belge:get-document', {
              dosyaId,
              templateKey: resolvedId,
              scopeKey
            })
            if (getRes?.success && getRes.exists && getRes.record?.data) {
              savedSnapshot = getRes.record.data
            }
          } catch (err) {
            console.warn('[DocumentPreloadService] belge:get-document error:', err)
          }
        }

        if (savedSnapshot && typeof savedSnapshot === 'object') {
          resolvedData = { ...savedSnapshot }
          try {
            const headerData = await InstitutionalHeaderProvider.resolve(dosyaId, queryExecutor)
            const hMakam = headerData?.sunulacakMakamAdi || headerData?.sunulacakMakam
            const curMakam = String(resolvedData.sunulacakMakamAdi || resolvedData.sunulacakMakam || '').trim()
            const kAdi = String(headerData?.kurumAdi || '').trim()
            const sKurum = String((headerData as any)?.sunulacakKurumAdi || '').trim()
            const isBare = !curMakam ||
              (kAdi && curMakam.toLowerCase() === kAdi.toLowerCase()) ||
              (sKurum && curMakam.toLowerCase() === sKurum.toLowerCase()) ||
              !curMakam.toUpperCase().includes('MAKAM')
            if (hMakam && isBare) {
              resolvedData.sunulacakMakamAdi = hMakam
              resolvedData.sunulacakMakam = hMakam
            }
          } catch {}
        } else {
          try {
            const definition = TemplateRegistry.get(resolvedId)
            const headerData = await InstitutionalHeaderProvider.resolve(dosyaId, queryExecutor)
            if (!definition?.resolver) { throw new Error('No resolver'); } resolvedData = await definition.resolver.resolve({
              dosyaId,
              templateKey: resolvedId,
              headerData,
              queryExecutor
            })
          } catch {
            const mapping = getDefaultMappingForProcess(resolvedId)
            const resolver = new TemplateResolver(queryExecutor)
            resolvedData = await resolver.resolve(mapping, dosyaId || 0)
          }
        }

        const entry: PreloadedDocumentData = {
          payloadData,
          resolvedData,
          timestamp: Date.now()
        }

        this.cache.set(key, entry)
        return entry
      } catch (err) {
        console.warn(`[DocumentPreloadService] Preload failed for ${documentId}:`, err)
        return null
      } finally {
        this.inFlight.delete(key)
      }
    })()

    this.inFlight.set(key, task)
    return task
  }

  /**
   * Hover Trigger: Instant warm-up when mouse enters button, card or menu item
   */
  public warmOnHover(documentId: string, dosyaId: number = 0): void {
    if (!documentId) return
    const key = this.getKey(documentId, dosyaId)

    // Clear debounce if already scheduled
    if (this.hoverDebounce.has(key)) {
      clearTimeout(this.hoverDebounce.get(key))
    }

    // Small 20ms debounce to prevent thrashing during fast cursor movements
    const timer = setTimeout(() => {
      this.preloadDocument(documentId, dosyaId)
      this.hoverDebounce.delete(key)
    }, 20)

    this.hoverDebounce.set(key, timer)
  }

  /**
   * Step Navigation Background Warm-up:
   * Incrementally warms up stage templates with idle scheduling so the UI never drops frames.
   */
  public warmStageDocuments(
    _kategori: string,
    dosyaId: number = 0,
    stageDocIds: string[] = []
  ): void {
    if (!dosyaId || stageDocIds.length === 0) return

    if (this.stageWarmTimeout) {
      clearTimeout(this.stageWarmTimeout)
    }

    this.stageWarmTimeout = setTimeout(() => {
      let idx = 0
      const processNext = () => {
        if (idx >= stageDocIds.length) return
        const docId = stageDocIds[idx++]
        this.preloadDocument(docId, dosyaId).finally(() => {
          if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(() => processNext(), { timeout: 200 })
          } else {
            setTimeout(processNext, 60)
          }
        })
      }
      processNext()
    }, 150)
  }

  /**
   * Clear all or dossier-specific cache.
   * Dossier-scoped invalidations do not clear InstitutionalHeaderProvider unless clearHeader=true.
   */
  public invalidateCache(dosyaId?: number, clearHeader: boolean = !dosyaId): void {
    if (clearHeader) {
      try {
        InstitutionalHeaderProvider.clearCache()
      } catch {}
    }
    if (dosyaId) {
      for (const key of Array.from(this.cache.keys())) {
        if (key.startsWith(`${dosyaId}_`)) {
          this.cache.delete(key)
        }
      }
    } else {
      this.cache.clear()
    }
  }
}

export const documentPreloadService = new DocumentPreloadService()
