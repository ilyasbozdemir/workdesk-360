import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearDraftBackupFromStorage,
  loadDraftBackupFromStorage,
  useGlobalDocumentPreviewStore
} from '../../../../../store/globalDocumentPreviewStore'
import {
  buildProjectedDocumentData,
  compileDocumentHtml,
  saveDocumentToDb
} from '../hooks/helpers/previewExportUtils'
import { DocumentEngine, splitDocumentIntoLayers } from '@worksuite-360/document-engine'
import { registerTeminTemplates } from '@temin360/document-templates'
import { resolveTemplateConfig } from '../utils/templateResolver'
import fs from 'node:fs'
import path from 'node:path'

registerTeminTemplates()
const { config: arastirmaMektubuConfig, component: ArastirmaMektubuTemplate } =
  resolveTemplateConfig('arastirma-mektubu')

describe('Stage 4-6 — DocumentEditorState, Tab/Reload Koruması, JSON Persistence ve Çıktı Paritesi', () => {
  beforeEach(() => {
    useGlobalDocumentPreviewStore.setState({
      isOpen: false,
      isBalloon: false,
      activeTabId: null,
      tabs: [],
      documentId: null,
      dosyaId: null,
      source: undefined,
      raporId: null,
      invitedFirms: [],
      selectedFirma: null,
      initialData: null,
      onCloseCallback: null
    })
    clearDraftBackupFromStorage('doc-uuid-1')
    clearDraftBackupFromStorage('dosya::50::arastirma-mektubu::11')
    DocumentEngine.setStorageAdapter(null as any)
  })

  it('Kriter 4 & 5: Düzenlemeler çalışma stateine anında yansır ve sekme değişiminde dirtyPatch kaybolmaz', () => {
    const store = useGlobalDocumentPreviewStore.getState()
    store.openDocument({
      documentId: 'arastirma-mektubu',
      dosyaId: 50,
      selectedFirma: { id: 11, unvan: 'Firma A' },
      documentTitle: 'Firma A Araştırma'
    })
    store.openDocument({
      documentId: 'arastirma-mektubu',
      dosyaId: 50,
      selectedFirma: { id: 22, unvan: 'Firma B' },
      documentTitle: 'Firma B Araştırma'
    })

    const stateAfterOpen = useGlobalDocumentPreviewStore.getState()
    expect(stateAfterOpen.tabs).toHaveLength(2)
    const tabA = stateAfterOpen.tabs[0]
    const tabB = stateAfterOpen.tabs[1]
    expect(tabA.scopeKey).toBe('firma:11')
    expect(tabB.scopeKey).toBe('firma:22')

    store.initTabEditorState(tabA.tabId, {
      persistentDocumentId: 'doc-uuid-1',
      version: 2,
      data: { firmaUnvani: 'Firma A', ilgi: 'İlk İlgi', konu: 'Yazılım' }
    })
    store.initTabEditorState(tabB.tabId, {
      persistentDocumentId: 'doc-uuid-2',
      version: 1,
      data: { firmaUnvani: 'Firma B', ilgi: 'B İlk İlgi', konu: 'Yazılım' }
    })

    // Tab A üzerinde değişiklik yap
    store.switchTab(tabA.tabId)
    store.updateTabWorkingData(tabA.tabId, (prev) => ({
      ...prev,
      ilgi: 'Kullanıcı Özel İlgi'
    }))

    // Tab B'ye geç ve geri dön -> Tab A dirty taslağı korunmalı
    store.switchTab(tabB.tabId)
    store.switchTab(tabA.tabId)

    const reloadedTabA = useGlobalDocumentPreviewStore.getState().getTabEditorState(tabA.tabId)
    const reloadedTabB = useGlobalDocumentPreviewStore.getState().getTabEditorState(tabB.tabId)
    expect(reloadedTabA?.isDirty).toBe(true)
    expect(reloadedTabA?.dirtyFields).toContain('ilgi')
    expect(reloadedTabA?.currentData.ilgi).toBe('Kullanıcı Özel İlgi')
    expect(reloadedTabB?.isDirty).toBe(false)
    expect(reloadedTabB?.currentData.ilgi).toBe('B İlk İlgi')

    // LocalStorage yedek kurtarma verisi aynı anahtar için oluşmuş olmalı
    const recovered = loadDraftBackupFromStorage('doc-uuid-1')
    expect(recovered?.dirtyPatch.ilgi).toBe('Kullanıcı Özel İlgi')
  })

  it('Kriter 6: reloadNonce veya arka plan yenilemesi (initTabEditorState preserveDirty) kullanıcının dirty alanlarını ezmez', () => {
    const store = useGlobalDocumentPreviewStore.getState()
    store.openDocument({
      documentId: 'arastirma-mektubu',
      dosyaId: 50,
      documentTitle: 'Araştırma Mektubu'
    })
    const tab = useGlobalDocumentPreviewStore.getState().tabs[0]
    store.initTabEditorState(tab.tabId, {
      persistentDocumentId: 'doc-uuid-1',
      version: 3,
      data: {
        konu: 'Eski Konu',
        ilgi: 'Varsayılan İlgi',
        komisyon: [{ adSoyad: 'Eski Üye' }]
      }
    })

    // Kullanıcı "ilgi" alanını değiştirir
    store.updateTabWorkingData(tab.tabId, (prev) => ({
      ...prev,
      ilgi: 'Benim Değiştirilmiş İlgim'
    }))

    // Arka plandan komisyon ve konu değişip reloadNonce ile initTabEditorState çağrılır
    store.initTabEditorState(tab.tabId, {
      persistentDocumentId: 'doc-uuid-1',
      version: 3,
      data: {
        konu: 'Güncel Dosya Konusu',
        ilgi: 'Varsayılan İlgi',
        komisyon: [{ adSoyad: 'Yeni Komisyon Üyesi' }]
      },
      preserveDirty: true
    })

    const editor = useGlobalDocumentPreviewStore.getState().getTabEditorState(tab.tabId)
    expect(editor?.currentData.ilgi).toBe('Benim Değiştirilmiş İlgim')
    expect(editor?.currentData.konu).toBe('Güncel Dosya Konusu')
    expect(editor?.currentData.komisyon).toEqual([{ adSoyad: 'Yeni Komisyon Üyesi' }])
    expect(editor?.isDirty).toBe(true)
    expect(editor?.dirtyFields).toEqual(['ilgi'])
  })

  it('Kriter 7 & 8: Kayıt başarısızlığında ve CONFLICT çözünürlüğünde kullanıcı taslağı korunur; kaydetme sırasındaki yeni tuş vuruşları silinmez', () => {
    const store = useGlobalDocumentPreviewStore.getState()
    store.openDocument({
      documentId: 'arastirma-mektubu',
      dosyaId: 50
    })
    const tab = useGlobalDocumentPreviewStore.getState().tabs[0]
    store.initTabEditorState(tab.tabId, {
      persistentDocumentId: 'doc-uuid-1',
      version: 4,
      data: { ilgi: 'v4 İlgi', ekNot: 'v4 Not' }
    })

    store.updateTabWorkingData(tab.tabId, (prev) => ({
      ...prev,
      ilgi: 'Benim İlgim'
    }))

    // Hata durumu: taslak silinmez
    store.markTabSaving(tab.tabId, false, 'Bağlantı zaman aşımı')
    let editor = useGlobalDocumentPreviewStore.getState().getTabEditorState(tab.tabId)
    expect(editor?.saveError).toBe('Bağlantı zaman aşımı')
    expect(editor?.isDirty).toBe(true)
    expect(editor?.currentData.ilgi).toBe('Benim İlgim')

    // Çakışma (CONFLICT) durumu -> kullanıcı kendi verisini koruyarak sunucu tabanına rebase edebilir
    store.setTabConflict(tab.tabId, {
      expectedVersion: 4,
      actualVersion: 5,
      serverData: { ilgi: 'Başka Ekranın İlgisi', ekNot: 'v5 Güncel Not' },
      message: 'Sürüm çakışması tespit edildi',
      detectedAt: Date.now()
    })
    store.resolveTabConflict(tab.tabId, 'keep_mine')
    editor = useGlobalDocumentPreviewStore.getState().getTabEditorState(tab.tabId)
    expect(editor?.conflictState).toBeNull()
    expect(editor?.baseVersion).toBe(5)
    expect(editor?.currentData.ilgi).toBe('Benim İlgim')
    expect(editor?.currentData.ekNot).toBe('v5 Güncel Not')
    expect(editor?.isDirty).toBe(true)

    // Kaydetme sırasında (inflight) eklenen yeni "ekNot" değişikliği, yalnızca 'ilgi' kaydedildiğinde korunmalıdır
    store.updateTabWorkingData(tab.tabId, (prev) => ({
      ...prev,
      ekNot: 'Inflight sırasında yazılan not'
    }))
    store.markTabSaved(tab.tabId, {
      persistentDocumentId: 'doc-uuid-1',
      version: 6,
      savedData: { ilgi: 'Benim İlgim', ekNot: 'v5 Güncel Not' },
      savedPatchKeys: ['ilgi'],
      clearAllDirty: false
    })
    editor = useGlobalDocumentPreviewStore.getState().getTabEditorState(tab.tabId)
    expect(editor?.baseVersion).toBe(6)
    expect(editor?.currentData.ekNot).toBe('Inflight sırasında yazılan not')
    expect(editor?.dirtyFields).toEqual(['ekNot'])
    expect(editor?.isDirty).toBe(true)
  })

  it('Kriter 10: Preview (buildProjectedDocumentData) ile Export/Print/PDF HTML derlemesi kaydedilmemiş currentData için birebir pariteye sahiptir', () => {
    const workingFormData: Record<string, any> = {
      dosyaNo: '2026/105',
      tarih: '17.12.2026',
      dosyaKonusu: 'Canlı Düzenlenen Sunucu Alımı',
      kurumAdi: 'Test Belediyesi',
      mudurluk: 'Destek Hizmetleri Müdürlüğü',
      firmaUnvani: 'Örnek Bilişim Ltd.',
      sayinIlgili: 'Sayın Örnek Bilişim Ltd. Yetkilisi,',
      tableFontSize: 10,
      firstPageLimit: 16,
      olurYazisi: true,
      antetBirimGosterilsin: true,
      ihtiyacKalemleri: [
        { siraNo: 1, malzemeAdi: 'Sunucu Lisansı', ad: 'Sunucu Lisansı', miktar: 2, birim: 'Adet' }
      ]
    }

    const layers = splitDocumentIntoLayers(
      workingFormData,
      { personelListesi: [], birimListesi: [], firmaListesi: [] },
      { templateOptions: [] },
      { selectedDocId: 'arastirma-mektubu', orientation: 'portrait', isDirty: true }
    )

    const previewProjected = buildProjectedDocumentData({
      templateKey: 'arastirma-mektubu',
      formData: workingFormData,
      documentLayers: layers,
      localShowLogoLeft: false,
      localShowLogoRight: false,
      orientation: 'portrait'
    })

    const html = compileDocumentHtml({
      ActiveComponent: ArastirmaMektubuTemplate,
      activeTemplateConf: arastirmaMektubuConfig,
      formData: workingFormData,
      documentLayers: layers,
      personelListesi: [],
      firmaListesi: [],
      birimListesi: [],
      localShowLogoLeft: false,
      localShowLogoRight: false,
      logoLeft: null,
      logoRight: null,
      institutionLogo: null,
      orientation: 'portrait'
    })

    expect(previewProjected.dosyaKonusu).toBe('Canlı Düzenlenen Sunucu Alımı')
    expect(previewProjected.sayinIlgili).toBe('Sayın Örnek Bilişim Ltd. Yetkilisi,')
    expect(previewProjected.tableFontSize).toBe(10)
    expect(previewProjected.firstPageLimit).toBe(16)
    expect(html).toContain('Sayın Örnek Bilişim Ltd. Yetkilisi,')
    expect(html).toContain('Sunucu Lisansı')
    expect(html).toContain('Örnek Bilişim Ltd.')
  })

  it('Kriter 11: JSON save/load kalıcı panel/rota/firma alanlarını (routeOverrides, tableFontSize, firstPageLimit, olurYazisi, antetBirimGosterilsin, firmaId) kaybetmez', async () => {
    const savedCalls: any[] = []
    DocumentEngine.setStorageAdapter({
      async getDocument() {
        return { success: true, exists: false }
      },
      async saveDocument(payload) {
        savedCalls.push(payload)
        return {
          success: true,
          documentId: 'doc-uuid-persist-1',
          version: 1,
          isLocked: false,
          record: { data: payload.data }
        }
      },
      async resetDocument() {
        return { success: true }
      },
      async deleteDocument() {
        return { success: true }
      }
    })

    await saveDocumentToDb({
      activeDosyaId: 50,
      resolvedId: 'arastirma-mektubu',
      selectedDocId: 'arastirma-mektubu',
      activeTemplateConf: arastirmaMektubuConfig,
      persistentDocumentId: 'doc-uuid-persist-1',
      scopeType: 'firm',
      scopeId: 11,
      scopeKey: 'firma:11',
      formData: {
        kurumAdi: 'Test Belediyesi',
        routeOverrides: [{ slotId: 'komisyon', members: [{ adSoyad: 'Zeynep Hanım' }] }],
        tableFontSize: 12,
        firstPageLimit: 22,
        olurYazisi: false,
        antetBirimGosterilsin: false,
        firmaId: 11,
        selectedFirma: { id: 11, unvan: 'Alfa Ltd.' },
        firmaUnvani: 'Alfa Ltd.',
        sayinIlgili: 'Sayın Alfa Ltd.,',
        ilgi: 'Özel İlgi',
        ekler: ['Ek-1'],
        previewScale: 0.85,
        isEditingMode: true,
        _hasSavedSnapshot: false
      },
      localShowLogoLeft: false,
      localShowLogoRight: false,
      logoLeft: null,
      logoRight: null,
      institutionLogo: null,
      orientation: 'landscape'
    })

    expect(savedCalls).toHaveLength(1)
    const persistedData = savedCalls[0].data
    expect(persistedData.routeOverrides).toEqual([
      { slotId: 'komisyon', members: [{ adSoyad: 'Zeynep Hanım' }] }
    ])
    expect(persistedData.tableFontSize).toBe(12)
    expect(persistedData.firstPageLimit).toBe(22)
    expect(persistedData.olurYazisi).toBe(false)
    expect(persistedData.antetBirimGosterilsin).toBe(false)
    expect(persistedData.firmaId).toBe(11)
    expect(persistedData.ilgi).toBe('Özel İlgi')
    expect(persistedData.ekler).toEqual(['Ek-1'])
    expect(persistedData.orientation).toBe('landscape')
    // Runtime UI state / geçici iç bayraklar DB JSON'una sızmaz
    expect(persistedData.previewScale).toBeUndefined()
    expect(persistedData.isEditingMode).toBeUndefined()
    expect(persistedData._hasSavedSnapshot).toBeUndefined()
  })

  it('Kriter 13: Renderer çalışma zamanında doğrudan SQLite DATA_TeminBelgeSnapshot yazımı yapılmaz (salt okunur istisnalar ve testler hariç)', () => {
    const rendererRoot = path.resolve(
      __dirname,
      '../../../../../..'
    )
    const violations: string[] = []
    const writeRegex = /\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+DATA_TeminBelgeSnapshot\b/i

    function scan(dir: string): void {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          if (entry.name === '__tests__' || entry.name === 'node_modules') continue
          scan(full)
        } else if (/\.(ts|tsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, 'utf8')
          if (writeRegex.test(content)) {
            violations.push(path.relative(rendererRoot, full))
          }
        }
      }
    }

    scan(rendererRoot)
    expect(violations).toEqual([])
  })

  it('Kullanıcı akışı (Store): Belge 1 çoklu alan düzenle -> Kapat -> Belge 2ye geç -> Belge 1e dön -> Kaynak firma/malzeme güncellemesi manuel alanları ezmez', () => {
    const store = useGlobalDocumentPreviewStore.getState()

    // Belge 1 aç
    store.openDocument({
      documentId: 'piyasa-fiyat-arastirma-tutanagi',
      persistentDocumentId: 'doc-uuid-panel-1',
      dosyaId: 88,
      documentTitle: 'Piyasa Tutanağı'
    })
    const doc1TabId = useGlobalDocumentPreviewStore.getState().activeTabId!
    store.initTabEditorState(doc1TabId, {
      persistentDocumentId: 'doc-uuid-panel-1',
      version: 1,
      data: {
        gerekce: 'Varsayılan Gerekçe',
        notlar: 'Varsayılan Not',
        aciklama: 'Varsayılan Açıklama',
        ihtiyacKalemleri: [{ id: 1, malzemeAdi: 'Eski Kalem', miktar: 1 }],
        firmalar: [{ id: 10, unvan: 'Eski Firma A.Ş.' }]
      }
    })

    // Panelden birden fazla alanı değiştir
    store.updateTabWorkingData(doc1TabId, (prev) => ({
      ...prev,
      gerekce: 'Panel Gerekçe Güncel',
      notlar: 'Panel Not Güncel',
      aciklama: 'Panel Açıklama Güncel'
    }))

    // Kaydet ve kapat simülasyonu
    const edited = useGlobalDocumentPreviewStore.getState().getTabEditorState(doc1TabId)!
    store.markTabSaved(doc1TabId, {
      persistentDocumentId: 'doc-uuid-panel-1',
      version: 2,
      savedData: edited.currentData,
      clearAllDirty: true
    })
    store.closeTab(doc1TabId)
    expect(useGlobalDocumentPreviewStore.getState().tabs).toHaveLength(0)

    // Başka belgeye (Belge 2) geç
    store.openDocument({
      documentId: 'dogrudan-temin-onay-belgesi',
      persistentDocumentId: 'doc-uuid-panel-2',
      dosyaId: 88,
      documentTitle: 'Onay Belgesi'
    })
    const doc2TabId = useGlobalDocumentPreviewStore.getState().activeTabId!
    store.initTabEditorState(doc2TabId, {
      persistentDocumentId: 'doc-uuid-panel-2',
      version: 1,
      data: { gerekce: 'Onay Gerekçesi' }
    })

    // Belge 1'e geri dön (kapatılmadan önce kaydedilmiş veri + yeni kaynak kalem/firma güncellemesiyle yeniden açılır)
    store.openDocument({
      documentId: 'piyasa-fiyat-arastirma-tutanagi',
      persistentDocumentId: 'doc-uuid-panel-1',
      dosyaId: 88,
      documentTitle: 'Piyasa Tutanağı'
    })
    const reopenedDoc1TabId = useGlobalDocumentPreviewStore.getState().activeTabId!
    store.initTabEditorState(reopenedDoc1TabId, {
      persistentDocumentId: 'doc-uuid-panel-1',
      version: 2,
      data: {
        gerekce: 'Panel Gerekçe Güncel',
        notlar: 'Panel Not Güncel',
        aciklama: 'Panel Açıklama Güncel',
        ihtiyacKalemleri: [{ id: 1, malzemeAdi: 'Güncel Kalem', miktar: 4 }],
        firmalar: [{ id: 10, unvan: 'Güncel Firma A.Ş.' }]
      }
    })

    const reopenedEditor = useGlobalDocumentPreviewStore.getState().getTabEditorState(reopenedDoc1TabId)
    expect(reopenedEditor?.documentId).toBe('doc-uuid-panel-1')
    expect(reopenedEditor?.currentData.gerekce).toBe('Panel Gerekçe Güncel')
    expect(reopenedEditor?.currentData.notlar).toBe('Panel Not Güncel')
    expect(reopenedEditor?.currentData.aciklama).toBe('Panel Açıklama Güncel')

    // Belge açıkken yeni bir alan değiştirilip kaynak firma/malzeme arka plandan tazelendiğinde manuel değişiklik ezilmez
    store.updateTabWorkingData(reopenedDoc1TabId, (prev) => ({
      ...prev,
      notlar: 'Canlı Kaydedilmemiş Not'
    }))
    store.initTabEditorState(reopenedDoc1TabId, {
      persistentDocumentId: 'doc-uuid-panel-1',
      version: 2,
      data: {
        gerekce: 'Panel Gerekçe Güncel',
        notlar: 'Panel Not Güncel',
        aciklama: 'Panel Açıklama Güncel',
        ihtiyacKalemleri: [{ id: 1, malzemeAdi: 'Yeniden Güncellenen Kalem', miktar: 8 }],
        firmalar: [{ id: 10, unvan: 'Yeniden Güncellenen Firma A.Ş.' }]
      },
      preserveDirty: true
    })

    const afterLiveRefresh = useGlobalDocumentPreviewStore.getState().getTabEditorState(reopenedDoc1TabId)
    expect(afterLiveRefresh?.currentData.notlar).toBe('Canlı Kaydedilmemiş Not')
    expect(afterLiveRefresh?.currentData.gerekce).toBe('Panel Gerekçe Güncel')
    expect((afterLiveRefresh?.currentData.firmalar as any[])[0].unvan).toBe('Yeniden Güncellenen Firma A.Ş.')
    expect((afterLiveRefresh?.currentData.ihtiyacKalemleri as any[])[0].malzemeAdi).toBe('Yeniden Güncellenen Kalem')
  })
})
