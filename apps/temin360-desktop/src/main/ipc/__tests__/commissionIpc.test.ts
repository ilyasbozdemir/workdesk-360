import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerCommissionIpc } from '../commission.ipc'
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

  registerCommissionIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('commission.ipc', () => {
  it('lists commission tasks with usage counts when requested', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([
      { id: 1, ad: 'Başkan', aciklama: 'Komisyon başkanı', kullanim_sayisi: 2, kullanilan_komisyonlar: 'PFA' }
    ])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TASKS, { withUsage: true })
    expect(res.success).toBe(true)
    expect(res.data).toHaveLength(1)
    expect(sqlExecutor.query.mock.calls[0][0]).toContain('kullanim_sayisi')
  })

  it('saves and validates commission task', async () => {
    const { invoke, sqlExecutor } = createHarness()

    const bad = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_TASK, { ad: '   ' })
    expect(bad.success).toBe(false)

    sqlExecutor.query.mockResolvedValueOnce([{ id: 12 }])
    const created = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_TASK, {
      ad: 'Raportör',
      aciklama: 'Kayıt tutar'
    })
    expect(created).toEqual({ success: true, data: { id: 12 } })
    expect(sqlExecutor.transaction).toHaveBeenCalledWith([
      {
        sql: 'INSERT INTO TANIM_KomisyonGorevi (ad, aciklama) VALUES (?, ?)',
        params: ['Raportör', 'Kayıt tutar']
      }
    ])

    const updated = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_TASK, {
      id: 12,
      ad: 'Baş Raportör',
      aciklama: 'Güncel'
    })
    expect(updated).toEqual({ success: true, data: { id: 12 } })
  })

  it('loads commission detail with members and rejects invalid id', async () => {
    const { invoke, sqlExecutor } = createHarness()

    const bad = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_DETAIL, { komisyonId: 0 })
    expect(bad.success).toBe(false)

    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, ad: 'Piyasa Fiyat Araştırma', aktif_mi: 1 }])
      .mockResolvedValueOnce([
        { role_id: 5, komisyon_id: 1, personel_id: 2, gorev_id: 1, asil_mi: 1, ad_soyad: 'Ali Veli' }
      ])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_DETAIL, { komisyonId: 1 })
    expect(res.success).toBe(true)
    expect(res.data.uyeler).toHaveLength(1)
  })

  it('manages member slots and personnel assignment', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ id: 33 }])

    const added = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_ADD_MEMBER_SLOT, {
      komisyonId: 1,
      gorevId: 2,
      asilMi: 0
    })
    expect(added).toEqual({ success: true, data: { id: 33 } })

    const cleared = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_ASSIGN_MEMBER_PERSONNEL, {
      roleId: 33,
      personelId: null
    })
    expect(cleared).toEqual({ success: true, data: { updated: true } })

    const assigned = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_ASSIGN_MEMBER_PERSONNEL, {
      roleId: 33,
      personelId: 7
    })
    expect(assigned).toEqual({ success: true, data: { updated: true } })

    const deleted = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_DELETE_MEMBER_SLOT, {
      roleId: 33
    })
    expect(deleted).toEqual({ success: true, data: { deleted: true } })
  })

  it('loads templates, dossier overview, and scoped/global history', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, ad: 'PFA' }])
      .mockResolvedValueOnce([{ role_id: 1, komisyon_id: 1 }])

    const tpl = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TEMPLATES)
    expect(tpl.success).toBe(true)
    expect(tpl.data.komisyonlar).toHaveLength(1)

    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 10, dosya_no: '2026/1' }])
      .mockResolvedValueOnce([{ id: 100, temin_dosya_id: 10 }])

    const ov = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_DOSSIER_OVERVIEW)
    expect(ov.success).toBe(true)
    expect(ov.data.dosyalar).toHaveLength(1)

    sqlExecutor.query.mockResolvedValueOnce([{ id: 9, temin_dosya_id: 10 }])
    const scoped = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_HISTORY, { dosyaId: 10 })
    expect(scoped.success).toBe(true)
    expect(sqlExecutor.query).toHaveBeenLastCalledWith(
      'SELECT * FROM DATA_TeminKomisyonHistory WHERE temin_dosya_id = ? ORDER BY id DESC',
      [10]
    )

    sqlExecutor.query.mockResolvedValueOnce([])
    const global = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_HISTORY, { limit: 999 })
    expect(global.success).toBe(true)
    expect(sqlExecutor.query.mock.calls.at(-1)?.[1]).toEqual([500])
  })

  it('saves hizli kadro atomically and auto-creates missing task roles', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 4, ad_soyad: 'Ayşe Demir', unvan: 'Uzman', birim: 'Satınalma', birim_id: 2 }])
      .mockResolvedValueOnce([{ id: 1, ad: 'Başkan' }])
      .mockResolvedValueOnce([{ id: 9 }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_HIZLI_KADRO, {
      komisyonId: 1,
      komisyonAdi: 'Piyasa Fiyat Araştırma',
      activeDosyaId: 15,
      syncToActiveFile: true,
      rows: [
        {
          gorevId: null,
          gorevAd: 'Yeni Görev',
          personelId: 4,
          asilMi: 1,
          imzaTuru: 'İmza',
          belgeSablonIds: null
        }
      ]
    })

    expect(res).toEqual({ success: true, data: { saved: true } })
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(2)
    const txStmts = sqlExecutor.transaction.mock.calls[1][0]
    expect(txStmts).toHaveLength(4) // delete master, insert master, delete dossier, insert dossier
  })
})
