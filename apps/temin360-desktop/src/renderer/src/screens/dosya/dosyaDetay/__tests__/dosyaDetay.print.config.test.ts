import { describe, expect, it } from 'vitest'
import {
  getBelgeYazdirmaAyari,
  getYazdirmaProfilSecenekleri,
  YAZDIRMA_PROFILLERI
} from '../config/dosyaDetay.print.config'

describe('dosyaDetay.print.config (belge bazlı yazdırma)', () => {
  it('profil yoksa güvenli varsayılanı döner', () => {
    expect(getBelgeYazdirmaAyari('herhangi-belge')).toEqual({
      copies: 1,
      duplex: true,
      colorMode: 'mono',
      paperSize: 'A4',
      orientation: 'portrait'
    })
  })

  it('İller Bankası profilinde hakediş iki nüsha yazdırılır', () => {
    const varsayilan = getBelgeYazdirmaAyari('hakedis', 'varsayilan')
    const iller = getBelgeYazdirmaAyari('hakedis', 'iller_bankasi')
    expect(varsayilan.copies).toBe(1)
    expect(iller.copies).toBe(2)
    // Diğer alanlar temel ayardan korunur
    expect(iller.paperSize).toBe('A4')
    expect(iller.duplex).toBe(true)
  })

  it('İller Bankası profilinde onay belgesi yataydır', () => {
    expect(
      getBelgeYazdirmaAyari('dogrudan-temin-onay-belgesi', 'iller_bankasi').orientation
    ).toBe('landscape')
  })

  it('bilinmeyen profil varsayılana düşer', () => {
    expect(
      getBelgeYazdirmaAyari('hakedis', 'yok-boyle-profil' as any).copies
    ).toBe(1)
  })

  it('menü için her profil seçeneğini etiket ve ayarıyla döner', () => {
    const options = getYazdirmaProfilSecenekleri('hakedis')
    expect(options.map((o) => o.id)).toEqual(['varsayilan', 'iller_bankasi'])
    expect(options[1].label).toBe(YAZDIRMA_PROFILLERI.iller_bankasi.label)
    expect(options[1].ayar.copies).toBe(2)
  })
})
