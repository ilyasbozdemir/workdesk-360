import type { HesapTuru, PlanTipi } from '../../shared/types'

export interface SeedHesap {
  kod: string
  ad: string
  ust_kod: string | null
  seviye: number
  tur: HesapTuru
  plan_tipi: PlanTipi
  alt_hesap_mi: number
  aciklama?: string
}

/**
 * Genel Yönetim / Mahalli İdareler Muhasebe Yönetmeliği temel hesap planı (5018).
 */
export const KAMU_HESAP_PLANI_SEED: SeedHesap[] = [
  { kod: '100', ad: 'Kasa Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '102', ad: 'Banka Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '103', ad: 'Verilen Çekler ve Gönderme Emirleri Hesabı (-)', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 0 },
  { kod: '103.02', ad: 'Verilen Gönderme Emirleri Hesabı (-)', ust_kod: '103', seviye: 2, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '150', ad: 'İlk Madde ve Malzeme Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 0 },
  { kod: '150.01', ad: 'Tüketime Yönelik Mal ve Malzeme Alımları', ust_kod: '150', seviye: 2, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '253', ad: 'Tesis, Makine ve Cihazlar Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '255', ad: 'Demirbaşlar Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 0 },
  { kod: '255.02', ad: 'Büro Makine ve Cihazları', ust_kod: '255', seviye: 2, tur: 'aktif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '320', ad: 'Bütçe Emanetleri Hesabı', ust_kod: null, seviye: 1, tur: 'pasif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '330', ad: 'Alınan Depozito ve Teminatlar Hesabı', ust_kod: null, seviye: 1, tur: 'pasif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '333', ad: 'Emanetler Hesabı', ust_kod: null, seviye: 1, tur: 'pasif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '360', ad: 'Ödenecek Vergi ve Fonlar Hesabı', ust_kod: null, seviye: 1, tur: 'pasif', plan_tipi: 'kamu', alt_hesap_mi: 0 },
  { kod: '360.01', ad: 'Ödenecek Damga Vergisi Kesintisi', ust_kod: '360', seviye: 2, tur: 'pasif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '360.02', ad: 'Tevkif Edilen KDV Hesabı', ust_kod: '360', seviye: 2, tur: 'pasif', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '600', ad: 'Gelirler Hesabı', ust_kod: null, seviye: 1, tur: 'gelir', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '630', ad: 'Giderler Hesabı', ust_kod: null, seviye: 1, tur: 'gider', plan_tipi: 'kamu', alt_hesap_mi: 0 },
  { kod: '630.03', ad: 'Mal ve Hizmet Alım Giderleri', ust_kod: '630', seviye: 2, tur: 'gider', plan_tipi: 'kamu', alt_hesap_mi: 0 },
  { kod: '630.03.02', ad: 'Tüketime Yönelik Mal ve Malzeme Alımları', ust_kod: '630.03', seviye: 3, tur: 'gider', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '630.03.05', ad: 'Hizmet Alımları', ust_kod: '630.03', seviye: 3, tur: 'gider', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '630.03.07', ad: 'Menkul Mal, Gayrimaddi Hak Alım, Bakım ve Onarım Giderleri', ust_kod: '630.03', seviye: 3, tur: 'gider', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '800', ad: 'Bütçe Gelirleri Hesabı', ust_kod: null, seviye: 1, tur: 'butce', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '805', ad: 'Gelir Yansıtma Hesabı', ust_kod: null, seviye: 1, tur: 'butce', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '830', ad: 'Bütçe Giderleri Hesabı', ust_kod: null, seviye: 1, tur: 'butce', plan_tipi: 'kamu', alt_hesap_mi: 0 },
  { kod: '830.03', ad: 'Mal ve Hizmet Alım Bütçe Giderleri', ust_kod: '830', seviye: 2, tur: 'butce', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '835', ad: 'Gider Yansıtma Hesabı', ust_kod: null, seviye: 1, tur: 'butce', plan_tipi: 'kamu', alt_hesap_mi: 1 },
  { kod: '900', ad: 'Gönderilecek Bütçe Ödenekleri Hesabı', ust_kod: null, seviye: 1, tur: 'nazim', plan_tipi: 'kamu', alt_hesap_mi: 1 }
]

/**
 * Özel Sektör Tekdüzen Hesap Planı (THP) temel hesapları.
 */
export const OZEL_HESAP_PLANI_SEED: SeedHesap[] = [
  { kod: '100', ad: 'Kasa Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '102', ad: 'Bankalar Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '120', ad: 'Alıcılar Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '153', ad: 'Ticari Mallar Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '191', ad: 'İndirilecek KDV Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '255', ad: 'Demirbaşlar Hesabı', ust_kod: null, seviye: 1, tur: 'aktif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '320', ad: 'Satıcılar Hesabı', ust_kod: null, seviye: 1, tur: 'pasif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '360', ad: 'Ödenecek Vergi ve Fonlar', ust_kod: null, seviye: 1, tur: 'pasif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '391', ad: 'Hesaplanan KDV Hesabı', ust_kod: null, seviye: 1, tur: 'pasif', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '500', ad: 'Sermaye Hesabı', ust_kod: null, seviye: 1, tur: 'ozkaynak', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '600', ad: 'Yurtiçi Satışlar Hesabı', ust_kod: null, seviye: 1, tur: 'gelir', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '770', ad: 'Genel Yönetim Giderleri Hesabı', ust_kod: null, seviye: 1, tur: 'gider', plan_tipi: 'ozel', alt_hesap_mi: 0 },
  { kod: '770.01', ad: 'Kırtasiye ve Büro Giderleri', ust_kod: '770', seviye: 2, tur: 'gider', plan_tipi: 'ozel', alt_hesap_mi: 1 },
  { kod: '770.02', ad: 'Dışarıdan Sağlanan Fayda ve Hizmetler', ust_kod: '770', seviye: 2, tur: 'gider', plan_tipi: 'ozel', alt_hesap_mi: 1 }
]

export const ALL_HESAP_PLANI_SEED: SeedHesap[] = [
  ...KAMU_HESAP_PLANI_SEED,
  ...OZEL_HESAP_PLANI_SEED
]
