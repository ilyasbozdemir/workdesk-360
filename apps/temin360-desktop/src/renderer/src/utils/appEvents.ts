import { useEffect, useRef } from 'react'
import { QueryClient } from '@tanstack/react-query'

export type AppEventType =
  | 'items:changed'
  | 'bids:changed'
  | 'commissions:changed'
  | 'dossier:updated'
  | 'dossier:created'
  | 'dossier:deleted'
  | 'status:changed'
  | 'documents:changed'
  | 'settings:changed'
  | 'workspace:changed'
  | 'workspace:refreshed'
  | 'print_queue:updated'
  | 'theme:changed'
  | 'module:installed'
  | 'module:uninstalled'
  | 'module:trashed'
  | 'module:restored'

export type AppEventEntityType =
  | 'item'
  | 'bid'
  | 'firm'
  | 'commission'
  | 'dossier'
  | 'institution'
  | 'document'

export interface AppEventPayload {
  dosyaId?: number | null
  entityType?: AppEventEntityType
  entityId?: number | string
  changedFields?: string[]
  count?: number
  total?: number
  status?: string
  asamaId?: number
  documentId?: string
  [key: string]: any
}

export interface AppEventMessage {
  eventId: string
  type: AppEventType
  payload?: AppEventPayload
  timestamp: number
  senderId?: string
}

const SENDER_ID = `win_${Math.random().toString(36).substring(2, 9)}`
const BROADCAST_CHANNEL_NAME = 'temin360_realtime_events'
const CUSTOM_EVENT_NAME = 'temin360_app_event'
const MAX_SEEN_EVENTS = 1000

let globalQueryClient: QueryClient | null = null
let broadcastChannel: BroadcastChannel | null = null
let eventSequence = 0
const seenEventIds = new Set<string>()

function generateEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  eventSequence += 1
  return `${SENDER_ID}_${Date.now()}_${eventSequence}`
}

function isDuplicateAndMarkSeen(eventId?: string): boolean {
  if (!eventId || typeof eventId !== 'string') {
    // Legacy messages without eventId bypass deduplication for backward compatibility
    return false
  }
  if (seenEventIds.has(eventId)) {
    return true
  }
  seenEventIds.add(eventId)
  if (seenEventIds.size > MAX_SEEN_EVENTS) {
    const oldest = seenEventIds.values().next().value
    if (oldest !== undefined) {
      seenEventIds.delete(oldest)
    }
  }
  return false
}

function normalizeIncomingEventMessage(raw: unknown): AppEventMessage | null {
  if (!raw || typeof raw !== 'object') return null
  const msg = raw as Partial<AppEventMessage>
  if (!msg.type || typeof msg.type !== 'string') return null
  return {
    eventId: typeof msg.eventId === 'string' ? msg.eventId : '',
    type: msg.type as AppEventType,
    payload: msg.payload && typeof msg.payload === 'object' ? msg.payload : undefined,
    timestamp: typeof msg.timestamp === 'number' ? msg.timestamp : Date.now(),
    senderId: typeof msg.senderId === 'string' ? msg.senderId : undefined
  }
}

export function clearGlobalQueryCache(): void {
  try {
    globalQueryClient?.clear()
  } catch {
    // ignore
  }
}

export function setGlobalQueryClient(client: QueryClient): void {
  globalQueryClient = client
}

export function getGlobalQueryClient(): QueryClient | null {
  return globalQueryClient
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null
  }
  if (!broadcastChannel) {
    try {
      broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME)
      broadcastChannel.onmessage = (event) => {
        if (event.data && event.data.type && event.data.senderId !== SENDER_ID) {
          handleIncomingEvent(event.data, false)
        }
      }
    } catch (e) {
      console.warn('BroadcastChannel initialization error:', e)
    }
  }
  return broadcastChannel
}

// Subscribe to Electron IPC data-changed events across all windows
if (typeof window !== 'undefined' && window.electron?.ipcRenderer) {
  try {
    window.electron.ipcRenderer.on('app:data-changed', (_event: any, msg: AppEventMessage) => {
      if (msg && msg.type && msg.senderId !== SENDER_ID) {
        handleIncomingEvent(msg, false)
      }
    })
  } catch (e) {
    console.warn('IPC listener registration error:', e)
  }
}

// Internal dispatcher when an event is received (locally or remotely)
function handleIncomingEvent(rawMsg: AppEventMessage | Record<string, any>, isLocalOrigin: boolean): void {
  const msg = normalizeIncomingEventMessage(rawMsg)
  if (!msg) return
  if (isDuplicateAndMarkSeen(msg.eventId)) return

  // 1. Dispatch custom DOM event in current window for reactive hooks
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      const event =
        typeof CustomEvent === 'function'
          ? new CustomEvent(CUSTOM_EVENT_NAME, { detail: msg })
          : ({ type: CUSTOM_EVENT_NAME, detail: msg } as any)
      window.dispatchEvent(event)
    } catch {
      // ignore in test or non-dom environments
    }
  }

  // 2. Automatically invalidate TanStack Query caches
  if (globalQueryClient) {
    const dosyaId = msg.payload?.dosyaId

    if (msg.type === 'items:changed') {
      globalQueryClient.invalidateQueries({ queryKey: ['takip_kalemler'] })
      if (dosyaId) {
        globalQueryClient.invalidateQueries({ queryKey: ['takip_kalemler', dosyaId] })
      }
      globalQueryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
      globalQueryClient.invalidateQueries({ queryKey: ['dosyalar'] })
      globalQueryClient.invalidateQueries({ queryKey: ['cikti_merkezi_data'] })
    } else if (msg.type === 'bids:changed') {
      globalQueryClient.invalidateQueries({ queryKey: ['takip_firmalar'] })
      if (dosyaId) {
        globalQueryClient.invalidateQueries({ queryKey: ['takip_firmalar', dosyaId] })
      }
      globalQueryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
      globalQueryClient.invalidateQueries({ queryKey: ['dosyalar'] })
      globalQueryClient.invalidateQueries({ queryKey: ['cikti_merkezi_data'] })
    } else if (msg.type === 'commissions:changed') {
      globalQueryClient.invalidateQueries({ queryKey: ['takip_komisyonlar'] })
      globalQueryClient.invalidateQueries({ queryKey: ['komisyonlar'] })
      globalQueryClient.invalidateQueries({ queryKey: ['tanim_komisyonlar'] })
      globalQueryClient.invalidateQueries({ queryKey: ['dossier_inspector'] })
      if (dosyaId) {
        globalQueryClient.invalidateQueries({ queryKey: ['takip_komisyonlar', dosyaId] })
        globalQueryClient.invalidateQueries({ queryKey: ['dossier_inspector', dosyaId] })
      }
      globalQueryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
      globalQueryClient.invalidateQueries({ queryKey: ['dosyalar'] })
    } else if (msg.type === 'documents:changed') {
      globalQueryClient.invalidateQueries({ queryKey: ['takip_belgeler'] })
      if (dosyaId) {
        globalQueryClient.invalidateQueries({ queryKey: ['takip_belgeler', dosyaId] })
      }
      globalQueryClient.invalidateQueries({ queryKey: ['cikti_merkezi_data'] })
    } else if (
      msg.type === 'dossier:updated' ||
      msg.type === 'dossier:created' ||
      msg.type === 'dossier:deleted' ||
      msg.type === 'status:changed'
    ) {
      globalQueryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
      globalQueryClient.invalidateQueries({ queryKey: ['dosyalar'] })
      globalQueryClient.invalidateQueries({ queryKey: ['takip_asamalar'] })
      if (dosyaId) {
        globalQueryClient.invalidateQueries({ queryKey: ['takip_kalemler', dosyaId] })
        globalQueryClient.invalidateQueries({ queryKey: ['takip_firmalar', dosyaId] })
        globalQueryClient.invalidateQueries({ queryKey: ['takip_belgeler', dosyaId] })
      }
      globalQueryClient.invalidateQueries({ queryKey: ['cikti_merkezi_data'] })
    } else if (msg.type === 'settings:changed') {
      globalQueryClient.invalidateQueries({ queryKey: ['settings'] })
      globalQueryClient.invalidateQueries({ queryKey: ['kurum'] })
      globalQueryClient.invalidateQueries({ queryKey: ['birimler'] })
      globalQueryClient.invalidateQueries({ queryKey: ['personeller'] })
    } else {
      globalQueryClient.invalidateQueries()
    }
  }

  // 3. Forward to Electron IPC if present and local origin
  if (isLocalOrigin && typeof window !== 'undefined' && (window as any).electron?.ipcRenderer) {
    try {
      ;(window as any).electron.ipcRenderer.send('app:data-changed', msg)
    } catch {
      // noop
    }
  }
}

/**
 * Emit an application event to notify all components, stores, hooks, and external windows in real time.
 */
export function emitAppEvent(type: AppEventType, payload?: AppEventPayload): void {
  const msg: AppEventMessage = {
    eventId: generateEventId(),
    type,
    payload,
    timestamp: Date.now(),
    senderId: SENDER_ID
  }

  // 1. Send through BroadcastChannel
  const channel = getBroadcastChannel()
  if (channel) {
    try {
      channel.postMessage(msg)
    } catch (e) {
      console.warn('BroadcastChannel postMessage error:', e)
    }
  }

  // 2. Dispatch locally
  handleIncomingEvent(msg, true)
}

/**
 * Direct subscription function for real-time app events (imperative or outside React components).
 * Returns an unsubscribe function.
 */
export function onAppEvent(
  eventTypes: AppEventType | AppEventType[] | '*',
  callback: (event: AppEventMessage) => void
): () => void {
  getBroadcastChannel()

  const handler = (e: Event): void => {
    const customEvent = e as CustomEvent<AppEventMessage>
    const msg = customEvent.detail
    if (!msg) return

    if (eventTypes === '*') {
      callback(msg)
    } else if (Array.isArray(eventTypes)) {
      if (eventTypes.includes(msg.type)) {
        callback(msg)
      }
    } else if (msg.type === eventTypes) {
      callback(msg)
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener(CUSTOM_EVENT_NAME, handler)
    return () => {
      window.removeEventListener(CUSTOM_EVENT_NAME, handler)
    }
  }
  return () => {}
}

/**
 * React hook to listen for real-time app events.
 */
export function useAppEventListener(
  eventTypes: AppEventType | AppEventType[] | '*',
  callback: (event: AppEventMessage) => void
): void {
  const callbackRef = useRef(callback)

  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  useEffect(() => {
    // Ensure channel is initialized
    getBroadcastChannel()

    const handler = (e: Event): void => {
      const customEvent = e as CustomEvent<AppEventMessage>
      const msg = customEvent.detail
      if (!msg) return

      if (eventTypes === '*') {
        callbackRef.current(msg)
      } else if (Array.isArray(eventTypes)) {
        if (eventTypes.includes(msg.type)) {
          callbackRef.current(msg)
        }
      } else if (msg.type === eventTypes) {
        callbackRef.current(msg)
      }
    }

    window.addEventListener(CUSTOM_EVENT_NAME, handler)
    return () => {
      window.removeEventListener(CUSTOM_EVENT_NAME, handler)
    }
  }, [eventTypes])
}
