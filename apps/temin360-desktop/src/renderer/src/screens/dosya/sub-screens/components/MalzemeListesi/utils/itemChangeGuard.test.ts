import { describe, expect, it } from 'vitest'
import { DEFAULT_ITEM_CHANGE_ALERT_SETTINGS } from '@renderer/store/settingsStore'
import {
  buildDossierDocumentStatuses,
  describeEditedFields,
  evaluateItemChangeImpact,
  normalizeSnapshotTemplateKey
} from './itemChangeGuard'

describe('itemChangeGuard', () => {
  it('boş snapshot listesinde sahte snapshot üretmez, 4 temel kilometre taşını pasif döner', () => {
    const docs = buildDossierDocumentStatuses([])
    expect(docs).toHaveLength(4)
    expect(docs.map((d) => d.key)).toEqual([
      'ihtiyac-listesi',
      'dogrudan-temin-onay-belgesi',
      'yaklasik-maliyet-cetveli',
      'piyasa-fiyat-arastirma-tutanagi'
    ])
    expect(docs.every((d) => !d.hasSnapshot && d.snapshotCount === 0)).toBe(true)
  })

  it('snake_case ve kebab-case snapshot kodlarını tekilleştirir ve aşama sırasına dizer', () => {
    expect(normalizeSnapshotTemplateKey('dogrudan_temin_onay_belgesi')).toBe(
      'dogrudan-temin-onay-belgesi'
    )
    expect(normalizeSnapshotTemplateKey('piyasa_fiyat_arastirma_tutanagi.html')).toBe(
      'piyasa-fiyat-arastirma-tutanagi'
    )

    const docs = buildDossierDocumentStatuses([
      { sablon_kodu: 'muayene_kabul_tutanagi', updated_at: '2026-12-02 12:00:00' },
      { sablon_kodu: 'dogrudan_temin_onay_belgesi', updated_at: '2026-12-02 10:00:00' },
      { sablon_kodu: 'dogrudan-temin-onay-belgesi', updated_at: '2026-12-02 11:00:00' },
      { sablon_kodu: 'piyasa_fiyat_arastirma_tutanagi', updated_at: '2026-12-02 11:30:00' }
    ])

    const onay = docs.find((d) => d.key === 'dogrudan-temin-onay-belgesi')
    const piyasa = docs.find((d) => d.key === 'piyasa-fiyat-arastirma-tutanagi')
    const muayene = docs.find((d) => d.key === 'muayene-kabul-tutanagi')
    const ihtiyac = docs.find((d) => d.key === 'ihtiyac-listesi')

    expect(onay?.hasSnapshot).toBe(true)
    expect(onay?.snapshotCount).toBe(2)
    expect(piyasa?.hasSnapshot).toBe(true)
    expect(piyasa?.snapshotCount).toBe(1)
    expect(muayene?.hasSnapshot).toBe(true)
    expect(ihtiyac?.hasSnapshot).toBe(false)

    // İhtiyaç -> Onay -> Piyasa -> Muayene sırası korunmalı
    const keys = docs.map((d) => d.key)
    expect(keys.indexOf('ihtiyac-listesi')).toBeLessThan(keys.indexOf('dogrudan-temin-onay-belgesi'))
    expect(keys.indexOf('dogrudan-temin-onay-belgesi')).toBeLessThan(
      keys.indexOf('piyasa-fiyat-arastirma-tutanagi')
    )
    expect(keys.indexOf('piyasa-fiyat-arastirma-tutanagi')).toBeLessThan(
      keys.indexOf('muayene-kabul-tutanagi')
    )
  })

  it('onay belgesi ve piyasa teklifi varken ayarlar açıksa kritik uyarı üretir', () => {
    const docs = buildDossierDocumentStatuses([
      { sablon_kodu: 'dogrudan_temin_onay_belgesi' },
      { sablon_kodu: 'piyasa_fiyat_arastirma_tutanagi' }
    ])

    const res = evaluateItemChangeImpact({
      operation: 'edit',
      changeSummary: 'Miktar (5 → 10)',
      snapshotDocuments: docs,
      activeQuoteCount: 4,
      settings: DEFAULT_ITEM_CHANGE_ALERT_SETTINGS
    })

    expect(res.shouldWarn).toBe(true)
    expect(res.severity).toBe('critical')
    expect(res.affectedDocuments.map((d) => d.key)).toEqual([
      'dogrudan-temin-onay-belgesi',
      'piyasa-fiyat-arastirma-tutanagi'
    ])
    expect(res.affectsQuotes).toBe(true)
    expect(res.confirmMessage).toContain('Onay Belgesi')
    expect(res.confirmMessage).toContain('Piyasa Araştırması')
    expect(res.confirmMessage).toContain('4 adet kayıtlı firma birim fiyat teklifi')
  })

  it('kullanıcı ilgili aşama veya işlem ayarını kapatırsa uyarı üretmez', () => {
    const docs = buildDossierDocumentStatuses([{ sablon_kodu: 'dogrudan_temin_onay_belgesi' }])

    // Onay uyarısı kapatıldığında
    const noOnay = evaluateItemChangeImpact({
      operation: 'edit',
      changeSummary: 'Miktar (1 → 2)',
      snapshotDocuments: docs,
      activeQuoteCount: 0,
      settings: { ...DEFAULT_ITEM_CHANGE_ALERT_SETTINGS, warnOnOnayBelgesi: false }
    })
    expect(noOnay.shouldWarn).toBe(false)

    // Düzenleme uyarısı kapatıldığında ama silme açıkken
    const noEdit = evaluateItemChangeImpact({
      operation: 'edit',
      changeSummary: 'Miktar (1 → 2)',
      snapshotDocuments: docs,
      activeQuoteCount: 0,
      settings: { ...DEFAULT_ITEM_CHANGE_ALERT_SETTINGS, warnOnEdit: false }
    })
    expect(noEdit.shouldWarn).toBe(false)

    const yesDelete = evaluateItemChangeImpact({
      operation: 'delete',
      changeSummary: '"Kağıt" silinecek',
      snapshotDocuments: docs,
      activeQuoteCount: 0,
      settings: { ...DEFAULT_ITEM_CHANGE_ALERT_SETTINGS, warnOnEdit: false, warnOnDelete: true }
    })
    expect(yesDelete.shouldWarn).toBe(true)

    // Genel bildirim kapatıldığında
    const disabled = evaluateItemChangeImpact({
      operation: 'delete',
      changeSummary: '"Kağıt" silinecek',
      snapshotDocuments: docs,
      activeQuoteCount: 5,
      settings: { ...DEFAULT_ITEM_CHANGE_ALERT_SETTINGS, enabled: false }
    })
    expect(disabled.shouldWarn).toBe(false)
  })

  it('düzenlenen tüm kalem alanlarını tespit eder', () => {
    const diffs = describeEditedFields(
      { kalem_adi: 'A4 Kağıt', aciklama: '80 gr', miktar: 10, birim: 'Paket', kdv_orani: 20 },
      { kalem_adi: 'A4 Fotokopi Kağıdı', aciklama: '80 gr', miktar: 15, birim: 'Koli', kdv_orani: 10 }
    )
    expect(diffs).toHaveLength(4)
    expect(diffs.join(' | ')).toContain('Kalem Adı')
    expect(diffs.join(' | ')).toContain('Miktar (10 → 15)')
    expect(diffs.join(' | ')).toContain('Birim (Paket → Koli)')
    expect(diffs.join(' | ')).toContain('KDV (%20 → %10)')
  })
})
