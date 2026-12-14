import { describe, it, expect } from 'vitest'
import { projectTemplateData } from '@worksuite-360/document-engine'
import { templateRegistry, getTemplateMapping } from '../registry'

describe('P0 Template Mapping Kapsamı ve projectTemplateData Doğrulaması', () => {
  it('kayıtlı tüm şablonların (29/29) geçerli dataMapping sözleşmesi vardır', () => {
    const entries = Object.entries(templateRegistry)
    expect(entries.length).toBeGreaterThanOrEqual(29)
    for (const [key, def] of entries) {
      const mapping = getTemplateMapping(def.id || key)
      expect(mapping, `${key} için dataMapping bulunamadı`).toBeTruthy()
      expect(Object.keys(mapping || {}).length, `${key} mapping boş`).toBeGreaterThan(0)
    }
  })

  it('kritik şablon alanları projectTemplateData tarafından kırpılmaz, alakasız alanlar elenir', () => {
    const cases: Array<{ id: string; mustKeep: Record<string, unknown> }> = [
      {
        id: 'muayene-kabul-tutanagi',
        mustKeep: {
          muayeneKomisyonu: [{ adSoyad: 'Ali Veli', unvan: 'Mühendis' }],
          yukleniciFirma: 'Test A.Ş.',
          faturaNo: 'FAT-001',
          olurGoster: true,
          genelToplam: 15000
        }
      },
      {
        id: 'dogrudan-temin-onay-belgesi',
        mustKeep: {
          fiyatKomisyonu: [{ adSoyad: 'Ayşe Kaya' }],
          muayeneKomisyonu: [{ adSoyad: 'Veli Can' }],
          odenekTertibi: '03.2.1.01',
          harcamaYetkilisiAdi: 'Ahmet ARI',
          kalemler: [{ ad: 'Kalem 1', miktar: 2 }]
        }
      },
      {
        id: 'harcama-talimati',
        mustKeep: {
          olurTarihi: '14.12.2026',
          harcamaYetkilisiAdi: 'Ahmet ARI',
          gerceklestirmeGorevlileri: 'Durali DEMİRCAN',
          isTutari: 50000,
          maddeNo: '22/d'
        }
      },
      {
        id: 'fiyat-arastirma-mektubu',
        mustKeep: {
          sonTeklifTarihi: '20.12.2026',
          teslimGunu: 7,
          teklifSahibi: 'Firma Ltd.',
          kdvOrani: 20,
          tableFontSize: 10
        }
      },
      {
        id: 'ihtiyac-listesi',
        mustKeep: {
          alimTuru: 'mal',
          tur: 'mal',
          olurBaslik: 'OLUR',
          harcamaYetkilisiAdi: 'Ahmet ARI',
          ekstraBosluk: 12
        }
      }
    ]

    for (const c of cases) {
      const mapping = getTemplateMapping(c.id)
      const projected = projectTemplateData(
        {
          ...c.mustKeep,
          alakasizGereksizAlan: 'SILINMELI',
          _internalTemp: 123
        },
        mapping
      )
      for (const [k, v] of Object.entries(c.mustKeep)) {
        expect(projected[k], `${c.id} -> ${k} korunmalı`).toEqual(v)
      }
      expect(projected).not.toHaveProperty('alakasizGereksizAlan')
      expect(projected).not.toHaveProperty('_internalTemp')
    }
  })
})
