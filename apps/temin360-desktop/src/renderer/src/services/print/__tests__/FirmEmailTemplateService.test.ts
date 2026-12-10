import { describe, expect, it } from 'vitest'
import { DEFAULT_FIRM_EMAIL_HBS, renderHbsEmailTemplate } from '../FirmEmailTemplateService'

describe('FirmEmailTemplateService (.hbs)', () => {
  it('varsayılan .hbs şablonundaki yer tutucuları ve koşullu blokları doğru derler', () => {
    const html = renderHbsEmailTemplate(DEFAULT_FIRM_EMAIL_HBS, {
      kurumAdi: 'Güneyyurt Belediyesi',
      dosyaNo: 'DT-2026/53',
      dosyaKonusu: 'Yedek Parça Alımı',
      belgeAdi: 'Piyasa Fiyat Araştırma Mektubu',
      firmaAdi: 'Örnek Otomotiv Ltd. Şti.',
      sonTeklifTarihi: '15.12.2026 14:00',
      ozelNot: 'Lütfen kaşeli teklif gönderiniz.',
      tarih: '09.12.2026'
    })

    expect(html).toContain('Güneyyurt Belediyesi')
    expect(html).toContain('DT-2026/53')
    expect(html).toContain('Yedek Parça Alımı')
    expect(html).toContain('Piyasa Fiyat Araştırma Mektubu')
    expect(html).toContain('Örnek Otomotiv Ltd. Şti.')
    expect(html).toContain('15.12.2026 14:00')
    expect(html).toContain('Lütfen kaşeli teklif gönderiniz.')
    expect(html).not.toContain('{{')
  })

  it('boş koşullu blokları kaldırır ve HTML özel karakterlerini güvenli kaçırır', () => {
    const html = renderHbsEmailTemplate(DEFAULT_FIRM_EMAIL_HBS, {
      kurumAdi: 'Kurum <Test>',
      dosyaNo: 'DT-1',
      dosyaKonusu: 'Konu',
      belgeAdi: 'Belge',
      firmaAdi: 'Firma & Ort.',
      tarih: '09.12.2026'
    })

    expect(html).toContain('Kurum &lt;Test&gt;')
    expect(html).toContain('Firma &amp; Ort.')
    expect(html).not.toContain('Son Teklif / Yanıt Tarihi')
    expect(html).not.toContain('Açıklama / Not:')
  })
})
