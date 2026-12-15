import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { buildComparableSnapshot } from '../hooks/useDocumentPreviewData'
import { invalidateDosyaListsCache, loadDosyaLists } from '../hooks/helpers/sourceResolvers'
import { emitAppEvent } from '../../../../../utils/appEvents'

describe('P1 Performans: Base64 Logo Dirty Check ve Dosya İçi Liste Önbelleği', () => {
  describe('buildComparableSnapshot — Büyük Base64 Logo Performansı', () => {
    it('400KB+ base64 logoları dirty check payloadına gömmez, ancak 1 baytlık logo değişimini dahi algılar ve kaynak veriyi korur', () => {
      const largeBase64Left = 'data:image/png;base64,' + 'A'.repeat(400_000)
      const largeBase64Right = 'data:image/png;base64,' + 'B'.repeat(400_000)
      const modifiedBase64Left = 'data:image/png;base64,' + 'A'.repeat(200_000) + 'X' + 'A'.repeat(199_999)

      const formData = {
        dosyaKonusu: 'Büyük Logo Test Belgesi',
        evrakSayisi: 'E-96904102-934.01-2026/1',
        solLogo: largeBase64Left,
        sagLogo: largeBase64Right,
        ihtiyacKalemleri: [{ id: 1, malzemeAdi: 'Laptop', miktar: 5 }]
      }

      const t0 = performance.now()
      const snap1 = buildComparableSnapshot(formData, true, true, 'portrait')
      const snap2 = buildComparableSnapshot(formData, true, true, 'portrait')
      const fastMs = performance.now() - t0

      // 1. Dirty check çıktısı 800KB yerine < 2KB olmalı (base64 gövdesi serialize edilmemiş)
      expect(snap1.length).toBeLessThan(2048)
      expect(snap1).toBe(snap2)
      expect(fastMs).toBeLessThan(50)

      // 2. 400KB base64 ortasındaki 1 baytlık değişiklik, silme, null ve yeniden yükleme algılanmalı
      const snapLogoChanged = buildComparableSnapshot(
        { ...formData, solLogo: modifiedBase64Left },
        true,
        true,
        'portrait'
      )
      expect(snapLogoChanged).not.toBe(snap1)
      // 64-bit parmak izi (16 hex karakter) formatı kullanılmalı
      expect(snap1).toMatch(/__media:\d+:[0-9a-f]{16}/)

      const snapLogoDeletedNull = buildComparableSnapshot(
        { ...formData, solLogo: null },
        true,
        true,
        'portrait'
      )
      const snapLogoDeletedEmpty = buildComparableSnapshot(
        { ...formData, solLogo: '' },
        true,
        true,
        'portrait'
      )
      expect(snapLogoDeletedNull).not.toBe(snap1)
      expect(snapLogoDeletedEmpty).not.toBe(snap1)
      expect(snapLogoDeletedNull).not.toBe(snapLogoDeletedEmpty)

      // Aynı logo yeniden yüklendiğinde başlangıç snapshot'ı ile tekrar eşitlenmeli
      const snapLogoRestored = buildComparableSnapshot(
        { ...formData, solLogo: 'data:image/png;base64,' + 'A'.repeat(400_000) },
        true,
        true,
        'portrait'
      )
      expect(snapLogoRestored).toBe(snap1)

      // 3. Kaynak formData içindeki gerçek base64 logolar asla bozulmamalı
      expect(formData.solLogo).toBe(largeBase64Left)
      expect(formData.sagLogo).toBe(largeBase64Right)
      expect(formData.solLogo.length).toBeGreaterThan(400_000)
    })
  })

  describe('loadDosyaLists — Dosya Bazlı Önbellek ve Deterministik Invalidation', () => {
    const prevElectron = (globalThis as any).window?.electron

    beforeEach(() => {
      invalidateDosyaListsCache()
      ;(globalThis as any).window = (globalThis as any).window || {}
    })

    afterEach(() => {
      invalidateDosyaListsCache()
      if ((globalThis as any).window) {
        ;(globalThis as any).window.electron = prevElectron
      }
    })

    it('aynı dosyada eşzamanlı ve tekrarlanan çağrılar tek IPC turunda çözülür; farklı dosyalar izole kalır; event sonrası temizlenir', async () => {
      let queryCount = 0
      let commissionVersion = 1
      const invoke = vi.fn(async (_channel: string, sql: string, params: any[]) => {
        queryCount += 1
        if (sql.includes('FROM TANIM_Personel')) {
          return { success: true, data: [{ id: 1, ad_soyad: 'Ali Veli', unvan: 'Mühendis' }] }
        }
        if (sql.includes('FROM TANIM_Birim')) {
          return { success: true, data: [{ id: 1, birim_adi: 'Fen İşleri' }] }
        }
        if (sql.includes('FROM DATA_TeminFirma')) {
          return { success: true, data: [{ id: params[0] * 10, unvan: `Firma-${params[0]}` }] }
        }
        if (sql.includes('FROM DATA_TeminKomisyon')) {
          return {
            success: true,
            data: [{ id: 1, ad_soyad: `Üye-D${params[0]}-V${commissionVersion}` }]
          }
        }
        return { success: true, data: [] }
      })

      ;(globalThis as any).window.electron = { ipcRenderer: { invoke } }

      // 1. Aynı dosya (101) için 3 eşzamanlı + 1 ardışık çağrı -> yalnızca 1 kez DB'ye (4 sorgu) gitmeli
      const [a, b, c] = await Promise.all([
        loadDosyaLists(101),
        loadDosyaLists(101),
        loadDosyaLists(101)
      ])
      const d = await loadDosyaLists(101)
      expect(queryCount).toBe(4)
      expect(a.firma[0].unvan).toBe('Firma-101')
      expect(b).toBe(a)
      expect(c).toBe(a)
      expect(d).toBe(a)

      // 2. Farklı dosya (202) kendi verisini çeker, 101 ile karışmaz
      const d202 = await loadDosyaLists(202)
      expect(queryCount).toBe(8)
      expect(d202.firma[0].unvan).toBe('Firma-202')
      expect(d202.komisyon[0].ad_soyad).toBe('Üye-D202-V1')

      // 3. Dosya 101 için commissions:changed olayı -> yalnızca 101 temizlenir, 202 önbellekte kalır
      commissionVersion = 2
      emitAppEvent('commissions:changed', { dosyaId: 101 })

      const d202Again = await loadDosyaLists(202)
      expect(queryCount).toBe(8) // 202 hâlâ cache'ten döndü!
      expect(d202Again.komisyon[0].ad_soyad).toBe('Üye-D202-V1')

      const d101Fresh = await loadDosyaLists(101)
      expect(queryCount).toBe(12) // 101 taze çekildi!
      expect(d101Fresh.komisyon[0].ad_soyad).toBe('Üye-D101-V2')

      // 4. Master data (settings:changed) olayı -> tüm dosyaların önbelleği temizlenir
      commissionVersion = 3
      emitAppEvent('settings:changed', {})
      const d202AfterMaster = await loadDosyaLists(202)
      expect(queryCount).toBe(16)
      expect(d202AfterMaster.komisyon[0].ad_soyad).toBe('Üye-D202-V3')

      // 5. Dosya kapat/aç (invalidateDosyaListsCache) ve forceRefresh her zaman güncel veriyi çeker
      invalidateDosyaListsCache(101)
      const d101Reopened = await loadDosyaLists(101)
      expect(queryCount).toBe(20)
      expect(d101Reopened.komisyon[0].ad_soyad).toBe('Üye-D101-V3')

      const d101Forced = await loadDosyaLists(101, { forceRefresh: true })
      expect(queryCount).toBe(24)
      expect(d101Forced.komisyon[0].ad_soyad).toBe('Üye-D101-V3')

      // 6. payload.dosyaId eksik veya farklı tipte (string) gelen dosya-kapsamlı event -> fail-safe tüm cache temizlenir
      commissionVersion = 4
      emitAppEvent('commissions:changed', {})
      const d101AfterMissingId = await loadDosyaLists(101)
      const d202AfterMissingId = await loadDosyaLists(202)
      expect(queryCount).toBe(32)
      expect(d101AfterMissingId.komisyon[0].ad_soyad).toBe('Üye-D101-V4')
      expect(d202AfterMissingId.komisyon[0].ad_soyad).toBe('Üye-D202-V4')

      commissionVersion = 5
      emitAppEvent('bids:changed', { dosyaId: '101' as any })
      const d101AfterStringId = await loadDosyaLists(101)
      expect(queryCount).toBe(36)
      expect(d101AfterStringId.komisyon[0].ad_soyad).toBe('Üye-D101-V5')
    })
  })
})
