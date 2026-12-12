// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { usePersonelHooks, usePersonelUnvanGecmisi } from '../personel.hooks'

interface TxQuery {
  sql: string
  params?: unknown[]
}

const OLD_PERSONEL = {
  id: 7,
  ad_soyad: 'Ayşe Yılmaz',
  unvan: 'Şube Müdürü',
  gorev: 'Harcama Yetkilisi',
  birim: 'Mali İşler',
  birim_id: 3,
  sicil_no: 'S-7',
  telefon: '5551112233',
  eposta: 'ayse@example.com',
  aktif_mi: 1,
  notlar: null,
  avatar: null
}

function renderWithClient<T>(hook: () => T) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  })
  return renderHook(hook, {
    wrapper: ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client }, children)
  })
}

describe('personel.hooks — unvan/görev/birim koruma ve atomik güncelleme', () => {
  let invoke: ReturnType<typeof vi.fn>
  let transactions: TxQuery[][]
  let runCalls: Array<{ sql: string; params: unknown[] }>

  beforeEach(() => {
    transactions = []
    runCalls = []
    invoke = vi.fn(async (channel: string, sqlOrQueries: any, params: any[] = []) => {
      if (channel === 'db:transaction') {
        transactions.push(sqlOrQueries as TxQuery[])
        return { success: true }
      }
      if (channel === 'db:run') {
        runCalls.push({ sql: String(sqlOrQueries), params })
        return { success: true }
      }
      const sql = String(sqlOrQueries || '')
      if (sql.includes('CREATE TABLE IF NOT EXISTS TANIM_PersonelUnvanGecmisi')) {
        return { success: true }
      }
      if (sql.includes('FROM TANIM_Personel WHERE id = ?')) {
        return { success: true, data: [OLD_PERSONEL] }
      }
      if (sql.includes('FROM TANIM_Personel ORDER BY')) {
        return { success: true, data: [OLD_PERSONEL] }
      }
      if (sql.includes('FROM TANIM_PersonelUnvanGecmisi')) {
        return { success: true, data: [] }
      }
      if (sql.includes('FROM TANIM_Roller')) {
        return { success: true, data: [] }
      }
      return { success: true, data: [] }
    })
    ;(globalThis as any).window = {
      electron: { ipcRenderer: { invoke } }
    }
  })

  it('gönderilmeyen unvan/görev/birim alanları mevcut değerlerini korur ve tek transaction kullanır', async () => {
    const { result } = renderWithClient(() => usePersonelHooks())

    await act(async () => {
      await result.current.updatePersonel({ id: 7, telefon: '5559998877' })
    })

    expect(transactions).toHaveLength(1)
    const stmts = transactions[0]
    expect(stmts).toHaveLength(1)
    expect(stmts[0].sql).toContain('UPDATE TANIM_Personel SET')
    // Gönderilmeyen alanlar eski değerleriyle yazılmalı, NULL'a düşmemeli.
    expect(stmts[0].params).toEqual([
      'Ayşe Yılmaz',
      'Şube Müdürü',
      'Harcama Yetkilisi',
      'Mali İşler',
      3,
      'S-7',
      '5559998877',
      'ayse@example.com',
      1,
      null,
      7
    ])
    // Unvan değişmediği için geçmişe yeni dönem eklenmemeli.
    expect(stmts.some((s) => s.sql.includes('INSERT INTO TANIM_PersonelUnvanGecmisi'))).toBe(false)
  })

  it('unvan değiştiğinde geçmiş dönemi kapatıp yeni dönemi aynı transaction içinde ekler', async () => {
    const { result } = renderWithClient(() => usePersonelHooks())

    await act(async () => {
      await result.current.updatePersonel({
        id: 7,
        ad_soyad: 'Ayşe Yılmaz',
        unvan: 'Daire Başkanı',
        gorev: 'Harcama Yetkilisi',
        birim: 'Mali İşler'
      })
    })

    expect(transactions).toHaveLength(1)
    const stmts = transactions[0]
    const update = stmts.find((s) => s.sql.includes('UPDATE TANIM_Personel SET'))
    const close = stmts.find(
      (s) => s.sql.includes('UPDATE TANIM_PersonelUnvanGecmisi') && s.sql.includes('bitis_tarihi')
    )
    const insert = stmts.find((s) => s.sql.includes('INSERT INTO TANIM_PersonelUnvanGecmisi'))
    expect(update).toBeTruthy()
    expect(close).toBeTruthy()
    expect(insert).toBeTruthy()
    expect(insert?.params).toContain('Daire Başkanı')
    expect(insert?.params).toContain('Harcama Yetkilisi')
  })

  it('assignedRoles gönderilmezse roller korunur; boş dizi bilinçli temizlik yapar', async () => {
    const { result } = renderWithClient(() => usePersonelHooks())

    await act(async () => {
      await result.current.updatePersonel({ id: 7, telefon: '5550000000' })
    })
    expect(transactions[0].some((s) => s.sql.includes('TANIM_Roller'))).toBe(false)

    transactions.length = 0
    await act(async () => {
      await result.current.updatePersonel({ id: 7, assignedRoles: [] })
    })
    expect(transactions[0].some((s) => s.sql.includes('TANIM_Roller'))).toBe(true)
  })

  it('updateUnvanGecmisi yalnızca gönderilen alanı günceller, diğer alanları NULL yapmaz', async () => {
    const { result } = renderWithClient(() => usePersonelUnvanGecmisi(7))

    await act(async () => {
      await result.current.updateUnvanGecmisi({ id: 5, gorev: 'Yeni Görev' })
    })

    const update = runCalls.find((c) => c.sql.includes('UPDATE TANIM_PersonelUnvanGecmisi'))
    expect(update).toBeTruthy()
    expect(update?.sql).toContain('gorev = ?')
    expect(update?.sql).not.toContain('birim = ?')
    expect(update?.sql).not.toContain('unvan = ?')
    expect(update?.params).toEqual(['Yeni Görev', 5])
  })
})
