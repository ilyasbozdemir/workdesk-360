import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('appEvents (Stage 1: eventId, deduplication & backward compatibility)', () => {
  let ipcListeners: Record<string, Array<(event: any, msg: any) => void>>
  let ipcSendSpy: ReturnType<typeof vi.fn>
  let bcInstances: Array<{
    onmessage: ((event: { data: any }) => void) | null
    postMessage: ReturnType<typeof vi.fn>
  }>

  beforeEach(() => {
    vi.resetModules()
    ipcListeners = {}
    ipcSendSpy = vi.fn()
    bcInstances = []

    ;(globalThis as any).window.electron = {
      ...(globalThis as any).window.electron,
      ipcRenderer: {
        on: vi.fn((channel: string, cb: (event: any, msg: any) => void) => {
          if (!ipcListeners[channel]) ipcListeners[channel] = []
          ipcListeners[channel].push(cb)
        }),
        send: ipcSendSpy
      }
    }

    class MockBroadcastChannel {
      public onmessage: ((event: { data: any }) => void) | null = null
      public postMessage = vi.fn()
      constructor(_name: string) {
        bcInstances.push(this)
      }
    }
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('emitAppEvent zorunlu eventId üretir ve yeni payload alanlarını taşır', async () => {
    const { emitAppEvent, onAppEvent } = await import('../appEvents')
    const received: any[] = []
    const unsub = onAppEvent('items:changed', (msg) => received.push(msg))

    emitAppEvent('items:changed', {
      dosyaId: 42,
      entityType: 'item',
      entityId: 101,
      changedFields: ['kalem_adi', 'miktar']
    })

    expect(received).toHaveLength(1)
    expect(typeof received[0].eventId).toBe('string')
    expect(received[0].eventId.length).toBeGreaterThan(0)
    expect(received[0].payload).toMatchObject({
      dosyaId: 42,
      entityType: 'item',
      entityId: 101,
      changedFields: ['kalem_adi', 'miktar']
    })
    expect(ipcSendSpy).toHaveBeenCalledTimes(1)
    expect(bcInstances[0]?.postMessage).toHaveBeenCalledTimes(1)
    unsub()
  })

  it('aynı eventId hem BroadcastChannel hem Electron IPC üzerinden gelirse tek kez işlenir', async () => {
    const { onAppEvent } = await import('../appEvents')
    const received: any[] = []
    const unsub = onAppEvent('bids:changed', (msg) => received.push(msg))

    const remoteMsg = {
      eventId: 'evt-remote-dedup-1',
      type: 'bids:changed',
      payload: { dosyaId: 15 },
      timestamp: Date.now(),
      senderId: 'win_other'
    }

    // 1. BroadcastChannel teslimatı
    bcInstances[0]?.onmessage?.({ data: remoteMsg })
    // 2. Aynı olayın Electron IPC teslimatı
    for (const cb of ipcListeners['app:data-changed'] || []) {
      cb({}, remoteMsg)
    }

    expect(received).toHaveLength(1)
    expect(received[0].eventId).toBe('evt-remote-dedup-1')
    unsub()
  })

  it('eski event mesajları (eventId olmadan) normalize edilir ve deduplication atlanarak işlenir', async () => {
    const { emitAppEvent, onAppEvent } = await import('../appEvents')
    const received: any[] = []
    const unsub = onAppEvent('dossier:updated', (msg) => received.push(msg))

    // Eski tüketici çağrısı (yalnızca dosyaId ile)
    emitAppEvent('dossier:updated', { dosyaId: 7 })
    expect(received).toHaveLength(1)

    // eventId içermeyen eski uzak mesajlar (iki kez gelse bile geriye dönük uyumlulukla işlenir)
    const legacyRemoteMsg = {
      type: 'dossier:updated',
      payload: { dosyaId: 7 },
      timestamp: Date.now(),
      senderId: 'win_legacy'
    }
    bcInstances[0]?.onmessage?.({ data: legacyRemoteMsg })
    for (const cb of ipcListeners['app:data-changed'] || []) {
      cb({}, legacyRemoteMsg)
    }

    expect(received).toHaveLength(3)
    expect(received[1].eventId).toBe('')
    expect(received[2].eventId).toBe('')
    unsub()
  })
})
