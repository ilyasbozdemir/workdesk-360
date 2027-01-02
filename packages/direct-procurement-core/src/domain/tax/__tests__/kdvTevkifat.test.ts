import { describe, expect, it } from 'vitest'
import { Money } from '../../money'
import {
  evaluateKdvTevkifat,
  getKdvTevkifatThresholdPeriod,
  KDV_TEVKIFAT_CATALOG
} from '../kdvTevkifat'

describe('kdvTevkifat', () => {
  describe('getKdvTevkifatThresholdPeriod', () => {
    it('2026 yılı için 12.000 TL alt sınırını döndürür', () => {
      const p = getKdvTevkifatThresholdPeriod('2026-12-31')
      expect(p.yil).toBe(2026)
      expect(p.altSinirKdvDahil.equals(Money.fromTL('12000'))).toBe(true)
    })

    it('2027 yılı için 15.000 TL alt sınırını döndürür', () => {
      const p = getKdvTevkifatThresholdPeriod('2027-01-01')
      expect(p.yil).toBe(2027)
      expect(p.altSinirKdvDahil.equals(Money.fromTL('15000'))).toBe(true)
    })

    it('tanımsız tarih veya geçersiz formatta RangeError fırlatır', () => {
      expect(() => getKdvTevkifatThresholdPeriod('2025-12-31')).toThrow(RangeError)
      expect(() => getKdvTevkifatThresholdPeriod('2028-01-01')).toThrow(RangeError)
      expect(() => getKdvTevkifatThresholdPeriod('2026-13-01')).toThrow(RangeError)
    })
  })

  describe('evaluateKdvTevkifat - alt sınır testleri (altı, tam sınırı, üstü)', () => {
    it('2026: KDV dahil 11.999,99 TL ve 12.000,00 TL için tevkifat uygulanmaz; 12.000,01 TL için uygulanır', () => {
      const below = evaluateKdvTevkifat({
        amount: Money.fromTL('11999.99'),
        basis: 'DAHIL',
        kdvOrani: 20,
        ruleId: 'temizlik_cevre',
        invoiceDate: '2026-06-15'
      })
      expect(below.altSinirAsildiMi).toBe(false)
      expect(below.tevkifatUygulanabilirMi).toBe(false)
      expect(below.tevkifEdilenKdv.isZero()).toBe(true)

      const exact = evaluateKdvTevkifat({
        amount: Money.fromTL('12000.00'),
        basis: 'DAHIL',
        kdvOrani: 20,
        ruleId: 'temizlik_cevre',
        invoiceDate: '2026-06-15'
      })
      expect(exact.altSinirAsildiMi).toBe(false)
      expect(exact.tevkifatUygulanabilirMi).toBe(false)
      expect(exact.tevkifEdilenKdv.isZero()).toBe(true)

      const above = evaluateKdvTevkifat({
        amount: Money.fromTL('12000.01'),
        basis: 'DAHIL',
        kdvOrani: 20,
        ruleId: 'temizlik_cevre',
        invoiceDate: '2026-06-15'
      })
      expect(above.altSinirAsildiMi).toBe(true)
      expect(above.tevkifatUygulanabilirMi).toBe(true)
      expect(above.tevkifEdilenKdv.compareTo(Money.ZERO) > 0).toBe(true)
    })

    it('2027: KDV dahil 15.000,00 TL için tevkifat uygulanmaz; 15.000,01 TL için uygulanır', () => {
      const exact2027 = evaluateKdvTevkifat({
        amount: Money.fromTL('15000.00'),
        basis: 'DAHIL',
        kdvOrani: 20,
        ruleId: 'yapim_isleri',
        invoiceDate: '2027-01-01'
      })
      expect(exact2027.altSinirAsildiMi).toBe(false)
      expect(exact2027.tevkifatUygulanabilirMi).toBe(false)

      const above2027 = evaluateKdvTevkifat({
        amount: Money.fromTL('15000.01'),
        basis: 'DAHIL',
        kdvOrani: 20,
        ruleId: 'yapim_isleri',
        invoiceDate: '2027-01-01'
      })
      expect(above2027.altSinirAsildiMi).toBe(true)
      expect(above2027.tevkifatUygulanabilirMi).toBe(true)
    })
  })

  describe('evaluateKdvTevkifat - KDV hariç / dahil ve alıcı statüsü', () => {
    it('KDV hariç 100.000 TL %20 KDV yapım işinde 4/10 tevkifat = 8.000 TL', () => {
      const res = evaluateKdvTevkifat({
        amount: Money.fromTL('100000'),
        basis: 'HARIC',
        kdvOrani: 20,
        ruleId: 'yapim_isleri',
        invoiceDate: '2026-05-01'
      })
      expect(res.matrah.equals(Money.fromTL('100000'))).toBe(true)
      expect(res.hesaplananKdv.equals(Money.fromTL('20000'))).toBe(true)
      expect(res.genelToplam.equals(Money.fromTL('120000'))).toBe(true)
      expect(res.tevkifEdilenKdv.equals(Money.fromTL('8000'))).toBe(true)
      expect(res.saticiyaOdenecekToplam.equals(Money.fromTL('112000'))).toBe(true)
    })

    it('KDV dahil 120.000 TL %20 KDV temizlikte 9/10 tevkifat = 18.000 TL', () => {
      const res = evaluateKdvTevkifat({
        amount: Money.fromTL('120000'),
        basis: 'DAHIL',
        kdvOrani: 20,
        ruleId: 'temizlik_cevre',
        invoiceDate: '2027-02-01'
      })
      expect(res.matrah.equals(Money.fromTL('100000'))).toBe(true)
      expect(res.hesaplananKdv.equals(Money.fromTL('20000'))).toBe(true)
      expect(res.tevkifEdilenKdv.equals(Money.fromTL('18000'))).toBe(true)
      expect(res.saticiyaOdenecekToplam.equals(Money.fromTL('102000'))).toBe(true)
    })

    it('yalnız belirlenmiş alıcıya tabi kuralda diger/kdv_mukellefi için tevkifat uygulanmaz', () => {
      const res = evaluateKdvTevkifat({
        amount: Money.fromTL('50000'),
        basis: 'HARIC',
        kdvOrani: 20,
        ruleId: 'etut_danismanlik',
        buyerStatus: 'kdv_mukellefi',
        invoiceDate: '2026-05-01'
      })
      expect(res.aliciUygunMu).toBe(false)
      expect(res.tevkifatUygulanabilirMi).toBe(false)
      expect(res.tevkifEdilenKdv.isZero()).toBe(true)
    })
  })

  describe('KDV_TEVKIFAT_CATALOG güncel oran doğrulaması', () => {
    it('tüm katalog kuralları doğru oran ve tebliğ yürürlük tarihine sahiptir', () => {
      const expected: Record<string, string> = {
        yok: '0/10',
        yapim_isleri: '4/10',
        etut_danismanlik: '9/10',
        makine_bakim_onarim: '7/10',
        yemek_servis: '5/10',
        isgucu_ozel_guvenlik: '9/10',
        temizlik_cevre: '9/10',
        servis_tasimaciligi: '5/10',
        baski_basim: '7/10',
        tam_tevkifat: '10/10'
      }
      for (const rule of KDV_TEVKIFAT_CATALOG) {
        expect(rule.kod).toBe(expected[rule.id])
        expect(rule.gecerlilikBaslangic).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      }
    })
  })
})
