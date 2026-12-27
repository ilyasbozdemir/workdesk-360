import React from 'react'
import {
  Scale,
  Calendar,
  Percent,
  Clock,
  Coins,
  TrendingUp,
  FileSpreadsheet,
  Cpu,
  ArrowLeftRight,
  Ruler,
  Calculator,
  Wrench
} from 'lucide-react'

export type AraclarTabType =
  | 'hesap'
  | 'vergi'
  | 'ceza'
  | 'fiyatFarki'
  | 'butce'
  | 'formul'
  | 'usul'
  | 'sure'
  | 'belge'
  | 'pano'
  | 'yazi'
  | 'birim'

export type TabType = AraclarTabType

export interface ToolItem {
  id: AraclarTabType
  label: string
  shortLabel: string
  description: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  badge?: string
  category: 'finans' | 'mevzuat' | 'ofis'
}

export const CATEGORIES = [
  { id: 'finans', name: 'Finans & Muhasebe', icon: Calculator },
  { id: 'mevzuat', name: 'Mevzuat & İhale', icon: Scale },
  { id: 'ofis', name: 'Belge & Ofis Araçları', icon: Wrench }
] as const

export const TOOLS: ToolItem[] = [
  {
    id: 'hesap',
    label: 'Yüzde & Muhasebe Hesabı',
    shortLabel: 'Yüzde & Muhasebe',
    description: 'Hassas Decimal.js yüzde, indirim, KDV ve finansal hesaplar',
    icon: Calculator,
    badge: 'SÜİT',
    category: 'finans'
  },
  {
    id: 'vergi',
    label: 'Vergi & Tevkifat Hesabı',
    shortLabel: 'Vergi & Tevkifat',
    description: 'Brüt ↔ Net dönüşümü, KDV tevkifatı ve damga vergisi',
    icon: Coins,
    category: 'finans'
  },
  {
    id: 'ceza',
    label: 'Gecikme Cezası & Faiz',
    shortLabel: 'Gecikme Cezası & Faiz',
    description: 'Sözleşme gecikme cezası ve yasal temerrüt faizi',
    icon: Clock,
    category: 'finans'
  },
  {
    id: 'fiyatFarki',
    label: 'TÜİK Fiyat Farkı Hesabı',
    shortLabel: 'TÜİK Fiyat Farkı',
    description: 'Yİ-ÜFE ve TÜFE endeksleri üzerinden fiyat farkı formülü',
    icon: TrendingUp,
    category: 'finans'
  },
  {
    id: 'butce',
    label: '%10 Bütçe Tavanı Takibi',
    shortLabel: '%10 Bütçe Tavanı',
    description: '4734 Sayılı Kanun 21/f ve 22/d bütçe tavanı kontrolü',
    icon: Percent,
    category: 'finans'
  },
  {
    id: 'formul',
    label: 'Dinamik Formül Motoru',
    shortLabel: 'Formül Motoru',
    description: 'Özelleştirilebilir matematiksel ve mantıksal hesaplamalar',
    icon: Cpu,
    category: 'finans'
  },
  {
    id: 'usul',
    label: 'Alım Usulü Belirleyici',
    shortLabel: 'Alım Usulü (4734/2886)',
    description: 'Tutar ve alım türüne göre mevzuat usul önerisi',
    icon: Scale,
    category: 'mevzuat'
  },
  {
    id: 'sure',
    label: 'Resmi Tatil & Süreler',
    shortLabel: 'Tatil & Süre Hesabı',
    description: 'Tebligat, teklif verme ve itiraz sürelerinin iş günü hesabı',
    icon: Calendar,
    category: 'mevzuat'
  },
  {
    id: 'belge',
    label: 'Belge & Medya Dönüştürücü',
    shortLabel: 'Belge Dönüştürücü',
    description: 'Word, PDF ve görsel dosyaları arasında hızlı dönüşüm',
    icon: ArrowLeftRight,
    badge: 'YENİ',
    category: 'ofis'
  },
  {
    id: 'pano',
    label: "Excel'den Tablo Alıcı",
    shortLabel: 'Excel Tablo Alıcı',
    description: 'Excel panosundan doğrudan temiz HTML/şablon tablosu',
    icon: FileSpreadsheet,
    category: 'ofis'
  },
  {
    id: 'yazi',
    label: 'Çift Yönlü Sayı ↔ Yazı',
    shortLabel: 'Sayı ↔ Yazı Çevirici',
    description: 'Rakamla yazılan tutarları resmî yazı metnine çevirme',
    icon: ArrowLeftRight,
    category: 'ofis'
  },
  {
    id: 'birim',
    label: 'Ölçü Birimi Çevirici',
    shortLabel: 'Ölçü Birimi Çevirici',
    description: 'Alan, uzunluk, ağırlık ve hacim birimleri arası dönüşüm',
    icon: Ruler,
    category: 'ofis'
  }
]

export function getAraclarTabFromUrl(): AraclarTabType {
  if (typeof window === 'undefined') return 'hesap'
  const hash = window.location.hash || ''
  const hashIdx = hash.indexOf('?')
  const hashParams = hashIdx !== -1 ? new URLSearchParams(hash.substring(hashIdx)) : null
  const searchParams = new URLSearchParams(window.location.search)
  const rawTab = hashParams?.get('tab') || searchParams.get('tab')
  if (rawTab && TOOLS.some((t) => t.id === rawTab)) {
    return rawTab as AraclarTabType
  }
  return 'hesap'
}

export function filterAraclarTools(searchQuery: string): ToolItem[] {
  if (!searchQuery.trim()) return TOOLS
  const q = searchQuery.toLocaleLowerCase('tr-TR').trim()
  return TOOLS.filter(
    (t) =>
      t.label.toLocaleLowerCase('tr-TR').includes(q) ||
      t.shortLabel.toLocaleLowerCase('tr-TR').includes(q) ||
      t.description.toLocaleLowerCase('tr-TR').includes(q)
  )
}
