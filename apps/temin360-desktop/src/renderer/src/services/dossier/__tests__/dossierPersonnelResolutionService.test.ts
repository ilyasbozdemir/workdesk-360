import { describe, expect, it } from 'vitest'
import {
  applyAutoPersonnelAssignments,
  mergePersonnelSourceMeta,
  parsePersonnelSourceMeta,
  resolveCommissionRoleMappings
} from '../dossierPersonnelResolutionService'
import { resolveDefaultPersonnelWithSources } from '../../../screens/dosyalar/yeni.config'

const samplePersoneller = [
  { id: 10, ad_soyad: 'Ali Yılmaz', unvan: 'Müdür', harcama_yetkilisi_mi: 0 },
  { id: 11, ad_soyad: 'Ayşe Demir', unvan: 'Memur', harcama_yetkilisi_mi: 0 },
  { id: 12, ad_soyad: 'Mehmet Kaya', unvan: 'Mali Hizmetler Uzmanı', harcama_yetkilisi_mi: 0 },
  { id: 13, ad_soyad: 'Fatma Şahin', unvan: 'Mühendis', harcama_yetkilisi_mi: 0 }
]

describe('dossierPersonnelResolutionService', () => {
  it('Komisyon Başkanı veya Üye ya da unvandan Harcama Yetkilisi/Gerçekleştirme Görevlisi çıkarımı yapmaz', () => {
    const komisyonRows = [
      {
        komisyon_id: 1,
        komisyon_turu: 'Yaklaşık Maliyet Tespit Komisyonu',
        personel_id: 10,
        ad_soyad: 'Ali Yılmaz',
        unvan: 'Müdür',
        gorev: 'Komisyon Başkanı',
        belgede_goster: 1,
        belge_kapsami: 'piyasa_arastirma'
      },
      {
        komisyon_id: 2,
        komisyon_turu: 'Muayene Kabul ve Tespit Komisyonu',
        personel_id: 13,
        ad_soyad: 'Fatma Şahin',
        unvan: 'Mühendis',
        gorev: 'Komisyon Başkanı',
        belgede_goster: 1,
        belge_kapsami: 'muayene_kabul'
      }
    ]

    const result = resolveCommissionRoleMappings(komisyonRows, samplePersoneller)
    expect(result.candidates.onay_personel_id).toBeUndefined()
    expect(result.candidates.sunan_personel_id).toBeUndefined()
    expect(result.piyasaSummary.count).toBe(1)
    expect(result.piyasaSummary.baskanName).toBe('Ali Yılmaz')
    expect(result.muayeneSummary.count).toBe(1)
    expect(result.muayeneSummary.baskanName).toBe('Fatma Şahin')
  })

  it('Açık Harcama Yetkilisi ve Gerçekleştirme Görevlisi kayıtlarını doğru alanlara eşler ve hazırlayan ile karıştırmaz', () => {
    const komisyonRows = [
      {
        komisyon_id: 1,
        komisyon_turu: 'Yaklaşık Maliyet Tespit Komisyonu',
        personel_id: 10,
        ad_soyad: 'Ali Yılmaz',
        gorev: 'Harcama Yetkilisi',
        belge_kapsami: 'olur_onay'
      },
      {
        komisyon_id: 1,
        komisyon_turu: 'Yaklaşık Maliyet Tespit Komisyonu',
        personel_id: 12,
        ad_soyad: 'Mehmet Kaya',
        gorev: 'Gerçekleştirme Görevlisi',
        belge_kapsami: 'olur_onay'
      }
    ]

    const result = resolveCommissionRoleMappings(komisyonRows, samplePersoneller)
    expect(result.candidates.onay_personel_id?.personelId).toBe(10)
    expect(result.candidates.sunan_personel_id?.personelId).toBe(12)
    expect(result.candidates.hazirlayan_personel_id).toBeUndefined()
  })

  it('Manuel olarak seçilmiş (lockedByManual) alanları otomatik atamada asla ezmez', () => {
    const prefs = mergePersonnelSourceMeta(null, {
      onay_personel_id: {
        source: 'manuel',
        sourceLabel: 'Manuel olarak seçildi',
        lockedByManual: true
      }
    })
    const meta = parsePersonnelSourceMeta(prefs)

    const applied = applyAutoPersonnelAssignments({
      currentFormData: { onay_personel_id: 11, sunan_personel_id: null },
      existingMeta: meta,
      candidates: {
        onay_personel_id: {
          personelId: 10,
          source: 'komisyon_maliyet',
          sourceLabel: 'Piyasa Fiyat Araştırma Komisyonu kaydından getirildi'
        },
        sunan_personel_id: {
          personelId: 12,
          source: 'komisyon_maliyet',
          sourceLabel: 'Piyasa Fiyat Araştırma Komisyonu kaydından getirildi'
        }
      },
      overwriteUnlocked: true
    })

    expect(applied.skippedLockedFields).toEqual(['onay_personel_id'])
    expect(applied.nextIds.onay_personel_id).toBeUndefined()
    expect(applied.nextIds.sunan_personel_id).toBe(12)
    expect(applied.nextMeta.onay_personel_id?.lockedByManual).toBe(true)
    expect(applied.nextMeta.sunan_personel_id?.source).toBe('komisyon_maliyet')
  })

  it('Kurum/birim yetkili kaydı yoksa rastgele personeller[0]/personeller[1] ataması yapmaz', () => {
    const resolved = resolveDefaultPersonnelWithSources(samplePersoneller as any, null, [])
    expect(resolved.ids.onay_personel_id).toBeNull()
    expect(resolved.ids.sunan_personel_id).toBeNull()
    expect(resolved.ids.hazirlayan_personel_id).toBeNull()
    expect(resolved.ids.talep_eden_personel_id).toBeNull()
    expect(resolved.ids.irtibat_yetkilisi_id).toBeNull()
  })

  it('Dosyayı hazırlayan için öncelikle Muhasebe Yetkilisi rolünü, yoksa Hazırlayan rolünü eşler', () => {
    const withMuhasebe = resolveDefaultPersonnelWithSources(samplePersoneller as any, null, [
      { id: 1, rol_adi: 'Muhasebe Yetkilisi', rol_kodu: 'muhasebe', varsayilan_personel_id: 12 },
      { id: 2, rol_adi: 'Hazırlayan Personel', rol_kodu: 'hazirlayan', varsayilan_personel_id: 11 },
      { id: 3, rol_adi: 'Harcama Yetkilisi', rol_kodu: 'harcama_yetkilisi', varsayilan_personel_id: 10 },
      { id: 4, rol_adi: 'Gerçekleştirme Görevlisi', rol_kodu: 'gerceklestirme_gorevlisi', varsayilan_personel_id: 13 }
    ])
    expect(withMuhasebe.ids.hazirlayan_personel_id).toBe(12)
    expect(withMuhasebe.sources.hazirlayan_personel_id?.sourceLabel).toBe('Muhasebe Yetkilisi Rolü')
    expect(withMuhasebe.ids.onay_personel_id).toBe(10)
    expect(withMuhasebe.ids.sunan_personel_id).toBe(13)

    const withoutMuhasebe = resolveDefaultPersonnelWithSources(samplePersoneller as any, null, [
      { id: 2, rol_adi: 'Hazırlayan Personel', rol_kodu: 'hazirlayan', varsayilan_personel_id: 11 }
    ])
    expect(withoutMuhasebe.ids.hazirlayan_personel_id).toBe(11)
    expect(withoutMuhasebe.sources.hazirlayan_personel_id?.sourceLabel).toBe('Kurum Hazırlayan Rolü')
  })

  it('Komisyonda açık Muhasebe Yetkilisi rolü varsa hazırlayan alanına eşler ve onay/sunan rollerini bozmaz', () => {
    const komisyonRows = [
      {
        komisyon_id: 1,
        komisyon_turu: 'Yaklaşık Maliyet Tespit Komisyonu',
        personel_id: 10,
        ad_soyad: 'Ali Yılmaz',
        gorev: 'Harcama Yetkilisi',
        belge_kapsami: 'olur_onay'
      },
      {
        komisyon_id: 1,
        komisyon_turu: 'Yaklaşık Maliyet Tespit Komisyonu',
        personel_id: 12,
        ad_soyad: 'Mehmet Kaya',
        gorev: 'Muhasebe Yetkilisi',
        rol_kodu: 'muhasebe',
        belge_kapsami: 'olur_onay'
      },
      {
        komisyon_id: 1,
        komisyon_turu: 'Yaklaşık Maliyet Tespit Komisyonu',
        personel_id: 13,
        ad_soyad: 'Fatma Şahin',
        gorev: 'Gerçekleştirme Görevlisi',
        belge_kapsami: 'olur_onay'
      }
    ]

    const result = resolveCommissionRoleMappings(komisyonRows, samplePersoneller)
    expect(result.candidates.onay_personel_id?.personelId).toBe(10)
    expect(result.candidates.hazirlayan_personel_id?.personelId).toBe(12)
    expect(result.candidates.sunan_personel_id?.personelId).toBe(13)
  })
})
