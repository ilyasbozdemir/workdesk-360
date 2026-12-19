import { describe, expect, it } from 'vitest'
import { formatCommissionMemberForDocument } from '../services/commissionResolver'

describe('Komisyon üyesi DTO tekilleştirme (alias -> non-enumerable)', () => {
  it('kanonik alanlar görünür, eski aliaslar erişilebilir ama JSON açıklamasına girmez', () => {
    const member = formatCommissionMemberForDocument({
      personel_id: 7,
      ad_soyad: 'Personel A',
      gorev: 'Üye',
      imza_turu: 'İmza'
    })

    // Eski şablonlar aliaslarla çalışmaya devam eder
    expect(member.adSoyad).toBe('Personel A')
    expect(member.ad_soyad).toBe('Personel A')
    expect(member.gorevi).toBe(member.gorev)
    expect(member.komisyonGorevi).toBe(member.gorev)
    expect(member.imza_turu).toBe(member.imzaTuru)

    // Debug JSON / DTO çıktısında tekrar eden alias bulunmaz
    const json = JSON.stringify(member)
    expect(json).not.toContain('ad_soyad')
    expect(json).not.toContain('komisyonGorevi')
    expect(json).not.toContain('imza_turu')
    expect(Object.keys(member)).toEqual(
      expect.arrayContaining(['adSoyad', 'gorev', 'imzaTuru', 'rol', 'asliYedek'])
    )
  })
})
