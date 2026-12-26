// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWorkspaceStore } from '../workspaceStore'

describe('D — workspaceStore.setActiveDosyaId evrak_sayisi yazma sınırı', () => {
  let invoke: ReturnType<typeof vi.fn>

  const makeRow = (evrakSayisi: string) => ({
    starred_docs: null,
    evrak_sayisi: evrakSayisi,
    temin_no: '2026/42',
    butce_yili: 2026,
    yaklasik_maliyet: 1000
  })

  beforeEach(() => {
    useWorkspaceStore.setState({ activeDosyaId: null, activeStarredDocs: [] })
    invoke = vi.fn(async (channel: string, sql: string, _params?: any[]) => {
      if (channel === 'db:query') {
        if (sql.includes('FROM DATA_TeminDosyasi WHERE id = ?')) {
          return { success: true, data: [makeRow('Z-96904102-934.01-2026/42')] }
        }
        if (sql.includes('SELECT id, temin_no, evrak_sayisi')) {
          return { success: true, data: [makeRow('2026/42')] }
        }
        if (sql.includes('FROM TANIM_Kurum')) {
          return { success: true, data: [{ id: 1, detsis_kodu: '96904102' }] }
        }
        return { success: true, data: [] }
      }
      return { success: true, data: [] }
    })
    ;(window as any).electron = { ipcRenderer: { invoke } }
  })

  afterEach(() => {
    delete (window as any).electron
    vi.restoreAllMocks()
  })

  const waitForInitialQuery = async () => {
    await vi.waitFor(() => {
      expect(invoke.mock.calls.some(([ch]) => ch === 'db:query')).toBe(true)
    })
    await new Promise((r) => setTimeout(r, 20))
  }

  it('B formatı evrak sayısı (eğik çizgili) korunur; UPDATE/db:run çağrısı yapılmaz', async () => {
    useWorkspaceStore.getState().setActiveDosyaId(42)
    await waitForInitialQuery()

    const writeCalls = invoke.mock.calls.filter(
      ([ch, sql]) =>
        ch === 'db:run' ||
        (typeof sql === 'string' && /^\s*(UPDATE|INSERT|DELETE)\b/i.test(sql))
    )
    expect(writeCalls).toEqual([])
    const firstQuery = invoke.mock.calls.find(([ch]) => ch === 'db:query')
    expect(firstQuery?.[1]).toContain('FROM DATA_TeminDosyasi WHERE id = ?')
  })

  it('serbest metin kullanıcı evrak sayısı korunur; evrak_sayisi UPDATE çağrısı yapılmaz', async () => {
    invoke.mockImplementation(async (channel: string, sql: string) => {
      if (channel === 'db:query' && sql.includes('FROM DATA_TeminDosyasi WHERE id = ?')) {
        return {
          success: true,
          data: [{ ...makeRow('Özel No 77') }]
        }
      }
      return { success: true, data: [] }
    })

    useWorkspaceStore.getState().setActiveDosyaId(42)
    await waitForInitialQuery()

    const writeCalls = invoke.mock.calls.filter(
      ([ch, sql]) =>
        ch === 'db:run' ||
        (typeof sql === 'string' && /^\s*(UPDATE|INSERT|DELETE)\b/i.test(sql))
    )
    expect(writeCalls).toEqual([])
  })

  it('eski otomatik yyyy/n kopyası write-path üzerinden (db:run UPDATE) resmi sayıyla güncellenir', async () => {
    invoke.mockImplementation(async (channel: string, sql: string) => {
      if (channel === 'db:query') {
        if (sql.includes('FROM DATA_TeminDosyasi WHERE id = ?')) {
          return { success: true, data: [makeRow('2026/42')] }
        }
        if (sql.includes('SELECT id, temin_no, evrak_sayisi')) {
          return { success: true, data: [makeRow('2026/42')] }
        }
        if (sql.includes('FROM TANIM_Kurum')) {
          return { success: true, data: [{ id: 1, detsis_kodu: '96904102' }] }
        }
        return { success: true, data: [] }
      }
      return { success: true, data: [] }
    })

    useWorkspaceStore.getState().setActiveDosyaId(42)
    await vi.waitFor(() => {
      expect(invoke.mock.calls.some(([ch, sql]) => ch === 'db:run' && /UPDATE DATA_TeminDosyasi SET evrak_sayisi/i.test(String(sql)))).toBe(true)
    })

    const updateCall = invoke.mock.calls.find(
      ([ch, sql]) => ch === 'db:run' && /UPDATE DATA_TeminDosyasi SET evrak_sayisi/i.test(String(sql))
    )
    expect(updateCall?.[2]).toEqual(['96904102-934.01-2026/42', 42])
  })
})
