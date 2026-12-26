export const MEKTUP_MENU_ITEMS = {
  ARASTIRMA_MEKTUBU: {
    title: 'Yaklaşık Maliyet Araştırma Mektubu',
    description: 'Yaklaşık maliyet tespiti için piyasa araştırma mektubu',
    templateKey: 'arastirma-mektubu'
  },
  IDARE_FIYAT_ARASTIRMA: {
    title: 'Fiyat Araştırma ve Birim Fiyat Teklif Mektubu',
    description: 'İdare üst yazısı, teklif mektubu ve teklif cetveli bir arada',
    templateKey: 'fiyat-arastirma-mektubu'
  },
  BIRIM_FIYAT_ARASTIRMASI: {
    title: 'Birim Fiyat Teklif Mektubu',
    description: 'Firma unvanı, VKN ve taahhütname formatı',
    templateKey: 'birim-fiyat-teklif-mektubu'
  },
  BOS_TEKLIF_CETVELI: {
    title: 'Birim Fiyat Teklif Cetveli',
    description: 'Firmanın dolduracağı boş birim fiyat tablosu',
    templateKey: 'birim-fiyat-teklif-cetveli'
  }
} as const

export interface DagitimKartItem {
  id: string
  title: string
  description: string
  buttonText: string
  templateKey: string
  iconName: 'Send' | 'Layers' | 'Tag' | 'FileSpreadsheet'
  themeColor: 'indigo' | 'purple' | 'violet' | 'emerald'
  legalTooltip?: React.ReactNode | string
}

export const DAGITIM_BELGELERI_KARTLARI: DagitimKartItem[] = [
  {
    id: 'arastirma-mektubu',
    title: 'Yaklaşık Maliyet Araştırma Mektubu',
    description: 'Yaklaşık maliyet tespiti için piyasa araştırması talep ve üst yazısı.',
    buttonText: 'Araştırma Mektubunu Aç',
    templateKey: 'arastirma-mektubu',
    iconName: 'Send',
    themeColor: 'indigo',
    legalTooltip:
      'Hukuki Statü: Kapalı/Gizli İç Belge.\nYasal bağlılığı yoktur. Yalnızca pazar fiyatlarını belirlemek (ön değerlendirme) amacıyla kullanılır. Firmaları bağlamaz.'
  },
  {
    id: 'fiyat-arastirma-mektubu',
    title: 'Fiyat Araştırma ve Birim Fiyat Teklif Mektubu',
    description:
      'İdare üst yazısı, teklif mektubu ve teklif cetveli bir arada genel dağıtım formu.',
    buttonText: 'Bütünleşik Mektubu Aç',
    templateKey: 'fiyat-arastirma-mektubu',
    iconName: 'Layers',
    themeColor: 'purple',
    legalTooltip: 'Üst yazı ve cetvelin birleşik halidir. Hızlı alımlarda kullanılır.'
  },
  {
    id: 'birim-fiyat-teklif-mektubu',
    title: 'Birim Fiyat Teklif Mektubu (Kısa)',
    description: 'Konsorsiyum olmayan, basit ihale ve alımlar için taahhütname formatı.',
    buttonText: 'Teklif Mektubunu Aç',
    templateKey: 'birim-fiyat-teklif-mektubu',
    iconName: 'Tag',
    themeColor: 'violet',
    legalTooltip:
      'Hukuki Statü: Kısmi Resmi Belge.\nKDV hariç yazılıdır. İmza ve kaşe zorunludur. Yasal bağlılığı vardır. (Konsorsiyum öngörülmez)'
  },
  {
    id: 'teklif-cetveli',
    title: 'Birim Fiyat Teklif Cetveli',
    description: "İdare bilgileri, kalem listesi ve taahhüt imzası içeren standart teklif cetveli.",
    buttonText: 'Teklif Cetvelini Aç',
    templateKey: 'birim-fiyat-teklif-cetveli',
    iconName: 'FileSpreadsheet',
    themeColor: 'emerald',
    legalTooltip:
      'Hukuki Statü: Tam Resmi Belge.\nYasal bağlılığı çok güçlüdür. Konsorsiyum koşulu öngörülmüştür. İhale komisyonuna sunulur.'
  }
]
