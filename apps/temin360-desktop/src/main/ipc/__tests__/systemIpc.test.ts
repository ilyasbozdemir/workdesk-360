import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerSystemIpc } from '../system.ipc'
import type { MainSqlExecutor } from '../../infrastructure/MainSqlExecutor'

function createHarness() {
  const handlers = new Map<string, (event: unknown, params?: any) => Promise<any>>()
  const targetIpc: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener)
    }
  }

  const sqlExecutor = {
    query: vi.fn(),
    transaction: vi.fn().mockResolvedValue(undefined)
  } as unknown as MainSqlExecutor & {
    query: ReturnType<typeof vi.fn>
    transaction: ReturnType<typeof vi.fn>
  }

  const handleSafeMainQuery = async <T>(_event: unknown, _channel: string, fn: () => Promise<T>) => {
    try {
      const data = await fn()
      return { success: true, data }
    } catch (error) {
      return {
        success: false,
        error: { message: error instanceof Error ? error.message : String(error) }
      }
    }
  }

  registerSystemIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('system.ipc', () => {
  it('handles kik limits and asamalar', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, donem_kodu: '2026' }])
      .mockResolvedValueOnce([{ id: 1, asama_sira: 1 }])

    expect((await invoke(IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_LIST)).data).toHaveLength(1)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.SYSTEM_LIST_ASAMALAR)).data).toHaveLength(1)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_DELETE, { id: 1 })).success).toBe(true)
  })

  it('persists dossier progress checklist atomically', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ sablon_tercihleri: '{"other":true}' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_PERSIST_PROGRESS, {
      dosyaId: 10,
      nextChecklist: { kalem_eklendi: true },
      targetStageId: 2,
      targetStatus: 'devam_ediyor'
    })
    expect(res).toEqual({ success: true, data: { updated: true } })
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(1)
  })
})
