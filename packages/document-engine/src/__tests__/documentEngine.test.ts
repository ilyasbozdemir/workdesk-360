import { describe, it, expect, beforeEach, vi } from 'vitest'
import React from 'react'
import {
  TemplateRegistry,
  InvalidTemplateKeyError,
  DocumentEngine,
  DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
  migrateSnapshotDataIfNeeded,
  smartMergeDocumentData,
  DocumentStorageAdapter
} from '../index'

describe('@worksuite-360/document-engine', () => {
  beforeEach(() => {
    TemplateRegistry.clear()
    DocumentEngine.setStorageAdapter(null)
    DocumentEngine.setHeaderResolver(async () => ({
      antetSatirlari: ['T.C.', 'TEST KURUMU'],
      kurumUst: 'TEST BAKANLIĞI',
      kurumAdi: 'TEST KURUMU',
      mudurluk: 'Satın Alma',
      solLogo: null,
      sagLogo: null
    }))
  })

  describe('1. TemplateRegistry', () => {
    it('şablon kaydeder, getirir ve kanonik eşleştirme yapar', () => {
      const mockResolver = { resolve: vi.fn(async () => ({ foo: 'bar' })) }
      const mockRenderer = () => React.createElement('div', null, 'Mock')

      TemplateRegistry.register({
        templateKey: 'ornek_belge',
        name: 'OrnekBelge',
        title: 'Örnek Belge Başlığı',
        category: 'test',
        categoryLabel: 'Test',
        orientation: 'portrait',
        resolver: mockResolver,
        renderer: mockRenderer
      })

      expect(TemplateRegistry.has('ornek_belge')).toBe(true)
      expect(TemplateRegistry.has('ornek-belge')).toBe(true)
      expect(TemplateRegistry.has('ornek_belge.html')).toBe(true)

      const def = TemplateRegistry.get('ornek-belge')
      expect(def.name).toBe('OrnekBelge')
      expect(def.resolver).toBe(mockResolver)
    })

    it('kayıtlı olmayan şablonda InvalidTemplateKeyError fırlatır', () => {
      expect(() => TemplateRegistry.get('tanimsiz_sablon')).toThrow(InvalidTemplateKeyError)
    })
  })

  describe('2. smartMergeDocumentData (Smart Rebase / Merge)', () => {
    it('yeni eklenen kalemleri listeye dahil eder ve kullanıcının özel açıklamalarını korur', () => {
      const existingSnapshot: Record<string, any> = {
        antetSatirlari: ['Eski Antet'],
        ihtiyacKalemleri: [
          {
            id: 1,
            siraNo: 1,
            malzemeAdi: 'A4 Kağıt',
            miktar: 10,
            ozelligi: 'Kullanıcının elle yazdığı özel şart'
          }
        ],
        kullaniciNotu: 'Önemli dosya notu'
      }

      const freshSource: Record<string, any> = {
        antetSatirlari: ['T.C.', 'YENİ ANTEТ'],
        ihtiyacKalemleri: [
          {
            id: 1,
            siraNo: 1,
            malzemeAdi: 'A4 Kağıt',
            miktar: 25, // Kaynakta miktar güncellenmiş!
            ozelligi: 'Varsayılan şart'
          },
          {
            id: 2,
            siraNo: 2,
            malzemeAdi: 'Tükenmez Kalem', // Yeni kalem eklenmiş!
            miktar: 50,
            ozelligi: 'Mavi renk'
          }
        ]
      }

      const merged = smartMergeDocumentData(existingSnapshot, freshSource)

      // Antet güncellenmeli
      expect(merged.antetSatirlari).toEqual(['T.C.', 'YENİ ANTEТ'])
      // Kullanıcının elle girdiği özel alan ezilmemeli
      expect(merged.kullaniciNotu).toBe('Önemli dosya notu')

      // Kalemler: 2 kalem olmalı
      const items = merged.ihtiyacKalemleri as any[]
      expect(items).toHaveLength(2)

      // 1. kalem: Miktarı kaynaktan 25'e güncellenmeli ama kullanıcının girdiği 'ozelligi' korunmalı!
      expect(items[0].id).toBe(1)
      expect(items[0].miktar).toBe(25)
      expect(items[0].ozelligi).toBe('Kullanıcının elle yazdığı özel şart')

      // 2. kalem: Yeni kalem doğrudan listeye eklenmeli!
      expect(items[1].id).toBe(2)
      expect(items[1].malzemeAdi).toBe('Tükenmez Kalem')
      expect(items[1].miktar).toBe(50)
    })

    it('overwritePersonnel: true ile komisyon, görev ve unvan değişiklikleri mevcut snapshot üzerine otomatik uygulanır', () => {
      const existingSnapshot: Record<string, any> = {
        hitapMetni: 'Özel Hitap',
        fiyatKomisyonu: [
          { adSoyad: 'Eski Personel', unvan: 'Memur', gorevi: 'Üye' }
        ],
        onaylayanPersonelAdi: 'Eski Yetkili',
        onaylayanPersonelUnvan: 'Müdür V.'
      }

      const freshSource: Record<string, any> = {
        fiyatKomisyonu: [
          { adSoyad: 'Yeni Personel', unvan: 'Mühendis', gorevi: 'Başkan' }
        ],
        onaylayanPersonelAdi: 'Yeni Yetkili',
        onaylayanPersonelUnvan: 'Harcama Yetkilisi'
      }

      const merged = smartMergeDocumentData(existingSnapshot, freshSource, {
        overwritePersonnel: true
      })

      expect(merged.hitapMetni).toBe('Özel Hitap')
      expect(merged.fiyatKomisyonu).toEqual([
        { adSoyad: 'Yeni Personel', unvan: 'Mühendis', gorevi: 'Başkan' }
      ])
      expect(merged.onaylayanPersonelAdi).toBe('Yeni Yetkili')
      expect(merged.onaylayanPersonelUnvan).toBe('Harcama Yetkilisi')
    })

    it('eski snapshot icinde tarih formatinda kalmis saat alanini taze saat degeriyle onarir', () => {
      const existingSnapshot: Record<string, any> = {
        sonTeklifVermeTarihi: '22.10.2025',
        sonTeklifVermeSaati: '22.10.2025'
      }
      const freshSource: Record<string, any> = {
        sonTeklifVermeTarihi: '22.10.2025',
        sonTeklifVermeSaati: '10:00'
      }

      const merged = smartMergeDocumentData(existingSnapshot, freshSource)
      expect(merged.sonTeklifVermeSaati).toBe('10:00')

      // Kullanicinin elle girdigi saat korunur
      const manualMerged = smartMergeDocumentData(
        { sonTeklifVermeSaati: '14:30' },
        freshSource
      )
      expect(manualMerged.sonTeklifVermeSaati).toBe('14:30')
    })
  })

  describe('3. DocumentEngine Yaşam Döngüsü (Aç, Kaydet, Sıfırla, Güncel Verileri Al)', () => {
    it('mock storage adaptörüyle tam uçtan uca akış çalışır', async () => {
      const storedDocs = new Map<string, any>()

      const mockStorage: DocumentStorageAdapter = {
        getDocument: vi.fn(async ({ dosyaId, templateKey }) => {
          const key = `${dosyaId}_${templateKey}`
          if (storedDocs.has(key)) {
            return { success: true, exists: true, record: storedDocs.get(key) }
          }
          return { success: true, exists: false }
        }),
        saveDocument: vi.fn(async ({ dosyaId, templateKey, data }) => {
          const key = `${dosyaId}_${templateKey}`
          const rec = { id: 101, data, sablonVersiyon: 1, updatedAt: '2026-10-31T12:00:00Z' }
          storedDocs.set(key, rec)
          return { success: true, id: 101, updatedAt: rec.updatedAt }
        }),
        resetDocument: vi.fn(async ({ dosyaId, templateKey }) => {
          const key = `${dosyaId}_${templateKey}`
          storedDocs.delete(key)
          return { success: true }
        }),
        deleteDocument: vi.fn(async ({ dosyaId, templateKey }) => {
          const key = `${dosyaId}_${templateKey}`
          storedDocs.delete(key)
          return { success: true }
        })
      }

      DocumentEngine.setStorageAdapter(mockStorage)

      // Şablonu kaydet
      let currentDbItems = [{ id: 1, siraNo: 1, malzemeAdi: 'Laptop', miktar: 2 }]
      TemplateRegistry.register({
        templateKey: 'test_doc',
        name: 'TestDoc',
        title: 'Test Belgesi',
        category: 'test',
        categoryLabel: 'Test',
        orientation: 'portrait',
        resolver: {
          resolve: async () => ({
            baslik: 'Orijinal Başlık',
            ihtiyacKalemleri: [...currentDbItems]
          })
        },
        renderer: (props: any) =>
          React.createElement('div', { className: 'test-doc' }, props.data.baslik)
      })

      // 1. İLK AÇILIŞ (Load): Snapshot yok, resolver çalışır; yalnızca önizleme açılışında (persistIfMissing=false) otomatik kayıt yapmaz
      const doc1 = await DocumentEngine.loadOrCreateDocument({ dosyaId: 1, templateKey: 'test_doc' })
      expect(doc1.isExisting).toBe(false)
      expect(doc1.data.baslik).toBe('Orijinal Başlık')
      expect(mockStorage.saveDocument).toHaveBeenCalledTimes(0)

      // 2. KULLANICI DÜZENLEMESİ VE KAYDET (Save)
      const editedData = {
        ...doc1.data,
        baslik: 'Kullanıcının Değiştirdiği Başlık',
        ozelNot: 'Gizli dosya notu'
      }
      await DocumentEngine.saveDocument({
        dosyaId: 1,
        templateKey: 'test_doc',
        data: editedData
      })

      // 3. TEKRAR AÇILIŞ (Open): Kayıtlı snapshot yüklenmeli, kullanıcının düzenlemesi korunmalı
      const doc2 = await DocumentEngine.loadOrCreateDocument({ dosyaId: 1, templateKey: 'test_doc' })
      expect(doc2.isExisting).toBe(true)
      expect(doc2.data.baslik).toBe('Kullanıcının Değiştirdiği Başlık')
      expect(doc2.data.ozelNot).toBe('Gizli dosya notu')

      // 4. VERİTABANINA YENİ KALEM EKLENDİ!
      currentDbItems.push({ id: 2, siraNo: 2, malzemeAdi: 'Mouse', miktar: 5 })

      // 5. GÜNCEL VERİLERİ AL (SyncWithSource): Snapshot korunur, yeni kalem eklenir
      const synced = await DocumentEngine.syncWithSource({
        dosyaId: 1,
        templateKey: 'test_doc',
        existingData: doc2.data
      })
      expect(synced.data.baslik).toBe('Kullanıcının Değiştirdiği Başlık') // Kullanıcı başlığı korunur
      expect(synced.data.ozelNot).toBe('Gizli dosya notu') // Kullanıcı notu korunur
      expect((synced.data.ihtiyacKalemleri as any[])).toHaveLength(2) // Yeni kalem dahil edilmiş!
      expect((synced.data.ihtiyacKalemleri as any[])[1].malzemeAdi).toBe('Mouse')

      // 6. SIFIRLA (Reset): Kullanıcı düzenlemeleri silinir, sıfır kaynağa döner
      const resetDoc = await DocumentEngine.resetToDefault({ dosyaId: 1, templateKey: 'test_doc' })
      expect(resetDoc.data.baslik).toBe('Orijinal Başlık')
      expect((resetDoc.data as any).ozelNot).toBeUndefined()

      // 7. HTML DERLEME (compileHtml)
      const html = DocumentEngine.compileHtml({
        templateKey: 'test_doc',
        data: resetDoc.data
      })
      expect(html).toContain('<!DOCTYPE html>')
      expect(html).toContain('Test Belgesi')
      expect(html).toContain('Orijinal Başlık')
    })
  })

  describe('4. DocumentEngine.prepare (Tek Veri Çözümleme Akışı)', () => {
    it('belge tanımını bulur, resolver verisini yükler ve standart DocumentRecord döndürür', async () => {
      const mockResolver = {
        resolve: vi.fn(async ({ dosyaId, headerData }: any) => ({
          dosyaId,
          dosyaKonusu: 'Yazıcı Toner Alımı',
          dosyaTarihi: '2026-11-06',
          evrakSayisi: 'E-10234521-934.01-0042',
          kurumAdi: headerData.kurumAdi,
          sunulacakMakamAdi: 'BİLGİ İŞLEM DAİRE BAŞKANLIĞINA',
          ihtiyacYeri: 'Yazılım Şube Müdürlüğü',
          hazirlayanPersonelAdi: 'Ahmet Yılmaz',
          hazirlayanPersonelUnvan: 'Mühendis',
          onaylayanPersonelAdi: 'Mehmet Demir',
          onaylayanPersonelUnvan: 'Daire Başkanı',
          onayTarihi: '2026-11-06'
        }))
      }

      TemplateRegistry.register({
        templateKey: 'ihtiyac_listesi',
        name: 'IhtiyacListesi',
        title: 'İhtiyaç Listesi',
        category: 'test',
        categoryLabel: 'Test',
        orientation: 'portrait',
        resolver: mockResolver,
        renderer: () => React.createElement('div', null, 'Test')
      })

      const document = await DocumentEngine.prepare({
        templateId: 'ihtiyac-listesi',
        documentId: 125
      })

      expect(document.dosyaId).toBe(125)
      expect(document.templateKey).toBe('ihtiyac_listesi')
      expect(document.data.dosyaKonusu).toBe('Yazıcı Toner Alımı')
      expect(document.data.evrakSayisi).toBe('E-10234521-934.01-0042')
      expect(document.data.sunulacakMakamAdi).toBe('BİLGİ İŞLEM DAİRE BAŞKANLIĞINA')
      expect(document.data.hazirlayanPersonelAdi).toBe('Ahmet Yılmaz')
      expect(document.data.onaylayanPersonelAdi).toBe('Mehmet Demir')
      expect(document.headerData?.kurumAdi).toBe('TEST KURUMU')
    })
  })

  describe('4. Snapshot Sürümleme ve Pass-Through Güvenliği', () => {
    it('migrateSnapshotDataIfNeeded mevcut veriyi korur, null/0/gelecek sürüm numaralarını bozmaz', async () => {
      const original = { dosyaKonusu: 'Özel Not', kalemSayisi: 3 }
      expect(migrateSnapshotDataIfNeeded(original, 1, 1)).toEqual(original)
      expect(migrateSnapshotDataIfNeeded(original, 99, DEFAULT_TEMPLATE_SNAPSHOT_VERSION)).toEqual(original)

      const mockStorage: DocumentStorageAdapter = {
        getDocument: vi.fn().mockResolvedValue({
          success: true,
          exists: true,
          record: {
            id: 77,
            dosyaId: 1,
            templateKey: 'test_doc',
            data: { ...original },
            sablonVersiyon: 99
          }
        }),
        saveDocument: vi.fn(),
        deleteDocument: vi.fn(),
        resetDocument: vi.fn()
      }
      DocumentEngine.setStorageAdapter(mockStorage)
      TemplateRegistry.register({
        templateKey: 'test_doc',
        name: 'TestDoc',
        title: 'Test Belgesi',
        category: 'test',
        categoryLabel: 'Test',
        orientation: 'portrait',
        resolver: { resolve: vi.fn(async () => ({})) },
        renderer: () => React.createElement('div', null, 'Test')
      })

      const loadedFuture = await DocumentEngine.loadOrCreateDocument({
        dosyaId: 1,
        templateKey: 'test_doc'
      })
      expect(loadedFuture.sablonVersiyon).toBe(99)
      expect(loadedFuture.data.dosyaKonusu).toBe('Özel Not')

      // sablonVersiyon = 0 / null durumunda DEFAULT_TEMPLATE_SNAPSHOT_VERSION kullanılır
      ;(mockStorage.getDocument as any).mockResolvedValueOnce({
        success: true,
        exists: true,
        record: {
          id: 78,
          dosyaId: 1,
          templateKey: 'test_doc',
          data: { ...original },
          sablonVersiyon: 0
        }
      })
      const loadedZero = await DocumentEngine.loadOrCreateDocument({
        dosyaId: 1,
        templateKey: 'test_doc'
      })
      expect(loadedZero.sablonVersiyon).toBe(DEFAULT_TEMPLATE_SNAPSHOT_VERSION)
      expect(loadedZero.data.dosyaKonusu).toBe('Özel Not')
    })
  })

})
