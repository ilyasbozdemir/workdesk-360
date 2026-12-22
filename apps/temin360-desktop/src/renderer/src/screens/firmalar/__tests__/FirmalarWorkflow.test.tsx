import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AlertDialogProvider } from '../../../components/ui/AlertDialogProvider'
import FirmalarScreen from '../index.screen'

vi.mock('@tanstack/react-router', () => ({
  useSearch: () => ({})
}))

/**
 * Gerçek iş akışı testi:
 * FirmalarScreen + FirmaDetail + FirmaModal + useFirmaAksiyonlari + firmaService
 * tüm akışı state tutan bellek içi SQL adaptörü üzerinden çalıştırır.
 */

interface InMemoryDbState {
  nextFirmaId: number
  firmalar: Array<Record<string, any>>
  teminFirmalar: Array<{ id: number; firma_id: number }>
  teminDosyalari: Array<{ id: number; firma_id: number | null; is_deleted: number }>
  ihaleFirmalar: Array<{ id: number; firma_id: number }>
  faturalar: Array<{ id: number; firma_id: number }>
  kisiler: Array<{ id: number; firma_id: number; ad_soyad: string; aktif_mi: number; birincil_mi: number }>
  bankaHesaplari: Array<{ id: number; firma_id: number; aktif_mi: number }>
  notlar: Array<{ id: number; firma_id: number }>
}

function createStatefulIpcMock(state: InMemoryDbState) {
  return vi.fn(async (channel: string, sql: string, params: any[] = []) => {
    const q = String(sql).trim()

    if (channel === 'db:query') {
      // listFirmalarWithSummary
      if (q.includes('FROM TANIM_Firma f') && q.includes('LEFT JOIN TANIM_FirmaKisi')) {
        const rows = [...state.firmalar].sort(
          (a, b) => (b.aktif_mi ?? 1) - (a.aktif_mi ?? 1) || String(a.unvan).localeCompare(String(b.unvan))
        )
        return { success: true, data: rows }
      }
      // SELECT * FROM TANIM_Firma WHERE id = ?
      if (q.startsWith('SELECT * FROM TANIM_Firma WHERE id = ?')) {
        const found = state.firmalar.filter((f) => f.id === params[0])
        return { success: true, data: found }
      }
      // Duplicate check on create/update
      if (q.startsWith('SELECT unvan FROM TANIM_Firma WHERE')) {
        if (q.includes('id != ?')) {
          const id = params[0]
          const rest = params.slice(1)
          const dup = state.firmalar.filter(
            (f) => f.id !== id && rest.some((val) => val && (f.vergi_no === val || f.tc_kimlik_no === val))
          )
          return { success: true, data: dup.map((d) => ({ unvan: d.unvan })) }
        }
        const dup = state.firmalar.filter((f) =>
          params.some(
            (val) =>
              val &&
              (f.vergi_no === val ||
                f.tc_kimlik_no === val ||
                String(f.unvan).toLowerCase() === String(val).toLowerCase())
          )
        )
        return { success: true, data: dup.map((d) => ({ unvan: d.unvan })) }
      }
      // MAX(id)
      if (q.includes('MAX(id)')) {
        const maxId = state.firmalar.reduce((m, f) => Math.max(m, f.id), 0)
        return { success: true, data: [{ max_id: maxId }] }
      }
      // İlişki sayıları (getFirmaIliskiOzeti)
      if (q.includes('FROM DATA_TeminFirma WHERE firma_id = ?')) {
        return { success: true, data: [{ cnt: state.teminFirmalar.filter((r) => r.firma_id === params[0]).length }] }
      }
      if (q.includes('FROM DATA_TeminDosyasi WHERE firma_id = ?')) {
        return {
          success: true,
          data: [{ cnt: state.teminDosyalari.filter((r) => r.firma_id === params[0]).length }]
        }
      }
      if (q.includes('FROM DATA_IhaleFirma WHERE firma_id = ?')) {
        return { success: true, data: [{ cnt: state.ihaleFirmalar.filter((r) => r.firma_id === params[0]).length }] }
      }
      if (q.includes('FROM faturalar WHERE firma_id = ?')) {
        return { success: true, data: [{ cnt: state.faturalar.filter((r) => r.firma_id === params[0]).length }] }
      }
      if (q.includes('COUNT(*)') && q.includes('FROM TANIM_FirmaKisi')) {
        return {
          success: true,
          data: [{ cnt: state.kisiler.filter((r) => r.firma_id === params[0] && r.aktif_mi === 1).length }]
        }
      }
      if (q.includes('COUNT(*)') && q.includes('FROM TANIM_FirmaBankaHesabi')) {
        return {
          success: true,
          data: [{ cnt: state.bankaHesaplari.filter((r) => r.firma_id === params[0] && r.aktif_mi === 1).length }]
        }
      }
      if (q.includes('COUNT(*)') && q.includes('FROM TANIM_FirmaIletisimNotu')) {
        return { success: true, data: [{ cnt: state.notlar.filter((r) => r.firma_id === params[0]).length }] }
      }
      if (q.includes('FROM TANIM_FirmaKisi')) {
        return { success: true, data: state.kisiler.filter((r) => r.firma_id === params[0] && r.aktif_mi === 1) }
      }
      if (q.includes('FROM TANIM_FirmaBankaHesabi')) {
        return { success: true, data: state.bankaHesaplari.filter((r) => r.firma_id === params[0] && r.aktif_mi === 1) }
      }
      if (q.includes('FROM TANIM_FirmaIletisimNotu')) {
        return { success: true, data: state.notlar.filter((r) => r.firma_id === params[0]) }
      }
      return { success: true, data: [] }
    }

    if (channel === 'db:hard-delete-firma') {
      const id = Number(sql)
      const hasBlocking =
        state.teminFirmalar.some((r) => r.firma_id === id) ||
        state.teminDosyalari.some((r) => r.firma_id === id) ||
        state.ihaleFirmalar.some((r) => r.firma_id === id) ||
        state.faturalar.some((r) => r.firma_id === id)
      if (hasBlocking) {
        return {
          success: false,
          code: 'LINKED_RECORDS',
          error: 'Bu firma ilişkili kayıtlara sahip olduğu için kalıcı olarak silinemez.'
        }
      }
      state.firmalar = state.firmalar.filter((x) => x.id !== id)
      state.kisiler = state.kisiler.filter((x) => x.firma_id !== id)
      state.bankaHesaplari = state.bankaHesaplari.filter((x) => x.firma_id !== id)
      state.notlar = state.notlar.filter((x) => x.firma_id !== id)
      return { success: true, changes: 1 }
    }

    if (channel === 'db:run') {
      // INSERT INTO TANIM_Firma
      if (q.startsWith('INSERT INTO TANIM_Firma')) {
        const id = state.nextFirmaId++
        state.firmalar.push({
          id,
          firma_kodu: params[0],
          firma_tipi: params[1],
          unvan: params[2],
          uyrugu: params[3],
          istigal_konusu: params[4],
          sirket_turu: params[5],
          mersis_no: params[6],
          ticaret_sicil_no: params[7],
          oda_sicil_no: params[8],
          kep_adresi: params[9],
          imza_yetkilisi: params[10],
          imza_sirkuleri_bitis_tarihi: params[11],
          adres: params[12],
          ilce: params[13],
          posta_kodu: params[14],
          il: params[15],
          telefon: params[16],
          faks: params[17],
          email: params[18],
          web_adresi: params[19],
          e_fatura_mukellefi_mi: params[20],
          tc_kimlik_no: params[21],
          dogum_tarihi: params[22],
          vergi_dairesi: params[23],
          vergi_no: params[24],
          aktif_mi: 1,
          deneyim_skoru: params[25],
          kalite_skoru: params[26],
          odeme_disiplini: params[27],
          kara_liste: params[28],
          kara_liste_neden: params[29],
          son_iletisim_tarihi: params[30],
          sorumlu_personel_id: params[31],
          created_at: '2026-03-01 10:00:00',
          updated_at: '2026-03-01 10:00:00'
        })
        return { success: true, lastInsertRowid: id }
      }
      // UPDATE TANIM_Firma SET aktif_mi = 0/1
      if (q === 'UPDATE TANIM_Firma SET aktif_mi = 0 WHERE id = ?') {
        const f = state.firmalar.find((x) => x.id === params[0])
        if (f) f.aktif_mi = 0
        return { success: true, changes: f ? 1 : 0 }
      }
      if (q === 'UPDATE TANIM_Firma SET aktif_mi = 1 WHERE id = ?') {
        const f = state.firmalar.find((x) => x.id === params[0])
        if (f) f.aktif_mi = 1
        return { success: true, changes: f ? 1 : 0 }
      }
      // UPDATE TANIM_Firma SET ... WHERE id = ?
      if (q.startsWith('UPDATE TANIM_Firma SET ')) {
        const setPart = q.slice('UPDATE TANIM_Firma SET '.length, q.indexOf(' WHERE id = ?'))
        const cols = setPart.split(',').map((s) => s.trim().split('=')[0].trim())
        const id = params[params.length - 1]
        const f = state.firmalar.find((x) => x.id === id)
        if (f) {
          cols.forEach((col, i) => {
            f[col] = params[i]
          })
          f.updated_at = '2026-03-02 12:00:00'
        }
        return { success: true, changes: f ? 1 : 0 }
      }
      // DELETE FROM TANIM_Firma WHERE id = ?
      if (q === 'DELETE FROM TANIM_Firma WHERE id = ?') {
        const id = params[0]
        // FK ON DELETE RESTRICT simülasyonu (DATA_TeminFirma)
        if (state.teminFirmalar.some((r) => r.firma_id === id)) {
          return { success: false, error: 'FOREIGN KEY constraint failed' }
        }
        state.firmalar = state.firmalar.filter((x) => x.id !== id)
        // FK ON DELETE CASCADE simülasyonu
        state.kisiler = state.kisiler.filter((x) => x.firma_id !== id)
        state.bankaHesaplari = state.bankaHesaplari.filter((x) => x.firma_id !== id)
        state.notlar = state.notlar.filter((x) => x.firma_id !== id)
        return { success: true, changes: 1 }
      }
      return { success: true }
    }

    return { success: true, data: [] }
  })
}

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  })
  return render(
    <QueryClientProvider client={qc}>
      <AlertDialogProvider>
        <FirmalarScreen />
      </AlertDialogProvider>
    </QueryClientProvider>
  )
}

describe('Firmalar Yönetimi — Gerçek İş Akışı Entegrasyon Testleri', () => {
  const originalElectron = (window as any).electron
  let dbState: InMemoryDbState

  beforeEach(() => {
    cleanup()
    localStorage.setItem('temin_procurement_mode', 'all')
    dbState = {
      nextFirmaId: 3,
      firmalar: [
        {
          id: 1,
          firma_kodu: '0001',
          firma_tipi: 'TUZEL',
          unvan: 'İlişkili Tedarik Ltd. Şti.',
          vergi_dairesi: 'Çankaya',
          vergi_no: '1111111111',
          telefon: '0312 100 00 00',
          email: 'iliskili@ornek.com',
          adres: 'Ankara Merkez',
          il: 'Ankara',
          aktif_mi: 1,
          kara_liste: 0,
          e_fatura_mukellefi_mi: 1,
          created_at: '2026-01-01 09:00:00',
          updated_at: '2026-01-01 09:00:00'
        },
        {
          id: 2,
          firma_kodu: '0002',
          firma_tipi: 'TUZEL',
          unvan: 'İlişkisiz Kırtasiye A.Ş.',
          vergi_dairesi: 'Ulus',
          vergi_no: '2222222222',
          telefon: '0312 200 00 00',
          email: 'kirtasiye@ornek.com',
          adres: 'Ulus',
          il: 'Ankara',
          aktif_mi: 1,
          kara_liste: 0,
          e_fatura_mukellefi_mi: 0,
          created_at: '2026-01-02 09:00:00',
          updated_at: '2026-01-02 09:00:00'
        }
      ],
      teminFirmalar: [{ id: 10, firma_id: 1 }],
      teminDosyalari: [{ id: 100, firma_id: 1, is_deleted: 0 }],
      ihaleFirmalar: [],
      faturalar: [{ id: 200, firma_id: 1 }],
      kisiler: [],
      bankaHesaplari: [],
      notlar: []
    }
    ;(window as any).electron = {
      ipcRenderer: { invoke: createStatefulIpcMock(dbState) }
    }
  })

  afterEach(() => {
    ;(window as any).electron = originalElectron
    localStorage.removeItem('temin_procurement_mode')
  })

  it('1-4 & 9: Firma oluşturma, detaya girme, detaydan düzenleme, anlık güncelleme ve listeye dönüş tutarlılığı', async () => {
    renderScreen()

    // Mevcut firmaların yüklendiğini doğrula
    expect(await screen.findByText('İlişkili Tedarik Ltd. Şti.')).toBeTruthy()

    // 1) Yeni firma oluşturma
    fireEvent.click(screen.getByText('Yeni Firma Ekle'))
    const unvanInput = screen.getByPlaceholderText('Örn: Örnek Tedarik Ltd. Şti.')
    const vknInput = screen.getByPlaceholderText('10 haneli VKN')
    fireEvent.change(unvanInput, { target: { value: 'Yeni Medikal Ltd. Şti.' } })
    fireEvent.change(vknInput, { target: { value: '3333333333' } })
    fireEvent.click(screen.getByText('Firmayı Kaydet'))

    // Listede görünmeli
    expect(await screen.findByText('Yeni Medikal Ltd. Şti.')).toBeTruthy()

    // 2) Detay ekranına girme
    fireEvent.click(screen.getByText('Yeni Medikal Ltd. Şti.'))
    expect(await screen.findByText('Genel Bilgiler')).toBeTruthy()
    expect(screen.getByText('İletişim Bilgileri')).toBeTruthy()

    // 3) Detaydan düzenleme
    fireEvent.click(screen.getByText('Düzenle'))
    const editUnvanInput = await screen.findByPlaceholderText('Örn: Örnek Tedarik Ltd. Şti.')
    fireEvent.change(editUnvanInput, { target: { value: 'Yeni Medikal Güncel A.Ş.' } })
    fireEvent.click(screen.getByText('Güncelle'))

    // 4) Düzenleme sonrası detayda güncel veri anında görünmeli
    await waitFor(() => {
      expect(screen.getAllByText('Yeni Medikal Güncel A.Ş.').length).toBeGreaterThan(0)
    })

    // 9) Listeye dönüş ve güncel verinin listede görünmesi
    fireEvent.click(screen.getByText('Firmalar'))
    expect(await screen.findByText('Yeni Medikal Güncel A.Ş.')).toBeTruthy()
  })

  it('5: İlişkisiz firmanın detay ekranından kalıcı silinmesi ve listeye dönüş', async () => {
    renderScreen()
    fireEvent.click(await screen.findByText('İlişkisiz Kırtasiye A.Ş.'))
    expect(await screen.findByText('Genel Bilgiler')).toBeTruthy()

    fireEvent.click(screen.getByText('Sil'))
    expect(await screen.findByText('Firmayı Kalıcı Olarak Sil')).toBeTruthy()
    fireEvent.click(screen.getByText('Evet, Kalıcı Sil'))

    // Başarı bildirimi ve listeye dönüş
    expect(await screen.findByText('Firma Silindi')).toBeTruthy()
    fireEvent.click(screen.getByText('Tamam'))

    await waitFor(() => {
      expect(screen.queryByText('İlişkisiz Kırtasiye A.Ş.')).toBeNull()
    })
    expect(dbState.firmalar.some((f) => f.id === 2)).toBe(false)
  })

  it('6-8: İlişkili firmanın silinmesinin engellenmesi, pasife alınması ve tekrar aktifleştirilmesi', async () => {
    renderScreen()
    fireEvent.click(await screen.findByText('İlişkili Tedarik Ltd. Şti.'))
    expect(await screen.findByText('Genel Bilgiler')).toBeTruthy()

    // 6) İlişkili firmanın kalıcı silinmesi engellenir, pasife alma önerilir
    fireEvent.click(screen.getByText('Sil'))
    expect(await screen.findByText('Firma Kalıcı Olarak Silinemez')).toBeTruthy()
    expect(screen.getByText(/1 temin dosyası teklif\/davet kaydı/i)).toBeTruthy()
    expect(screen.getByText(/1 fatura kaydı/i)).toBeTruthy()

    // 7) Pasife Al seçilir -> fiziksel silinmez, pasife alınır, ilişkili kayıtlar korunur
    const pasifeAlButtons = screen.getAllByText('Pasife Al')
    fireEvent.click(pasifeAlButtons[pasifeAlButtons.length - 1])

    expect(await screen.findByText('Firma Pasife Alındı')).toBeTruthy()
    fireEvent.click(screen.getByText('Tamam'))

    await waitFor(() => {
      expect(screen.getByText(/Bu firma pasif durumda/i)).toBeTruthy()
    })
    // DB doğrulaması: firma ve tüm ilişkili kayıtlar korunmuş olmalı
    expect(dbState.firmalar.find((f) => f.id === 1)?.aktif_mi).toBe(0)
    expect(dbState.teminFirmalar).toHaveLength(1)
    expect(dbState.faturalar).toHaveLength(1)

    // 8) Pasif firmanın tekrar aktifleştirilmesi
    const aktifButtons = screen.getAllByText('Aktifleştir')
    fireEvent.click(aktifButtons[0])

    await waitFor(() => {
      expect(screen.queryByText(/Bu firma pasif durumda/i)).toBeNull()
    })
    expect(dbState.firmalar.find((f) => f.id === 1)?.aktif_mi).toBe(1)
  })
})
