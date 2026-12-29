import React, { useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Scale,
  ShieldAlert,
  Info,
  FileWarning,
  Ban,
  CalendarClock,
  Receipt,
  ClipboardCheck,
  Send
} from 'lucide-react'
import { cn } from '../../utils/cn'

export interface MevzuatMaddesi {
  id: string
  baslik: string
  dayanak: string
  ozet: string
  detay: string
  onem: 'kritik' | 'uyari' | 'bilgi'
  icon: React.ElementType
}

export const DOGRUDAN_TEMIN_FIRMA_MEVZUAT_MADDELERI: readonly MevzuatMaddesi[] = [
  {
    id: 'is-artisi-yok',
    baslik: '%20 İş Artışı / İş Eksilişi Yoktur',
    dayanak: '4735 s. KİSK m. 24 · 4734 s. KİK m. 22',
    ozet: 'Doğrudan teminde limit altında kalsa bile iş artışı ve iş eksilişi yoktur.',
    detay:
      '4735 sayılı Kamu İhale Sözleşmeleri Kanununun 24 üncü maddesindeki %20 iş artışı (ve götürü bedel yapım işlerindeki %10 sınırı) yalnızca ihale usulleriyle yapılan sözleşmelere özgüdür. Doğrudan temin bir ihale usulü olmadığından, 22/d parasal limiti altında kalsa bile mevcut dosya üzerinden iş artışı veya eksilişi yapılamaz. Ek ihtiyaç doğarsa ayrı bir alım olarak değerlendirilmeli; bölme yasağına dikkat edilmeli ve toplam ihtiyaç limiti aşıyorsa ihale usulüne geçilmelidir.',
    onem: 'kritik',
    icon: AlertTriangle
  },
  {
    id: 'bolerek-alim-yasagi',
    baslik: 'Kısımlara Bölme Yasağı',
    dayanak: '4734 s. KİK m. 5 · m. 22/d',
    ozet: 'Aynı nitelikteki ihtiyaçlar limit altında kalmak amacıyla bölünerek aynı firmadan alınamaz.',
    detay:
      'Büyükşehir ve diğer idareler için KİK tarafından yıllık ilan edilen 22/d parasal limiti KDV hariç hesaplanır. İhtiyaçların kısımlara bölünerek limit altında tutulması Sayıştay denetiminde sorumluluk (zimmet) doğurur.',
    onem: 'kritik',
    icon: FileWarning
  },
  {
    id: 'yasaklilik-sorgusu',
    baslik: 'EKAP Yasaklılık ve Kara Liste Kontrolü',
    dayanak: '4734 s. KİK m. 11 · Tebliğ No: 40666',
    ozet: 'İstekli eklerken ve alım öncesinde EKAP yasaklılık sorgusu ile kurum kara liste kontrolü yapılmalıdır.',
    detay:
      'Doğrudan teminlerde sözleşme imzalanmayan 22/d alımlarında yasaklılık teyidi kanunen zorunlu tutulmasa da, kamu yararı ve denetim güvenliği açısından alım öncesi EKAP yasaklılık çıktısının dosyaya eklenmesi önerilir.',
    onem: 'uyari',
    icon: Ban
  },
  {
    id: 'vergi-sgk-borcu',
    baslik: 'Vergi ve SGK Borcu Teyidi',
    dayanak: '6183 s. Kanun m. 22/A',
    ozet: 'Ödeme aşamasında vadesi geçmiş vergi ve SGK borcu bulunmadığına dair belge alınmalıdır.',
    detay:
      'Hazine ve Maliye Bakanlığı genelgesi uyarınca belirlenen eşik tutarı aşan ödemelerde, hak ediş veya fatura ödemesinden önce yüklenici firmanın vadesi geçmiş borcu olmadığı tevsik edilmelidir.',
    onem: 'uyari',
    icon: Receipt
  },
  {
    id: 'imza-ve-sozlesme',
    baslik: 'İmza Sirküleri, Sözleşme ve Damga Vergisi',
    dayanak: 'Tebliğ No: 40666 · 488 s. DVK',
    ozet: '22/d alımlarda sözleşme ve teminat zorunlu değildir; teklif imzalayanın yetkisi doğrulanmalıdır.',
    detay:
      'Teklif mektubunu imzalayan kişinin güncel imza sirkülerinde veya vekâletnamesinde yetkili olduğu kontrol edilmelidir. İdarece sözleşme düzenlenmesi hâlinde damga vergisi (karar/sözleşme) tahakkuk ettirilir.',
    onem: 'bilgi',
    icon: CalendarClock
  },
  {
    id: 'ekap-bildirim-suresi',
    baslik: 'EKAP Bildirim Zorunluluğu',
    dayanak: 'Tebliğ No: 40666 · EKAP',
    ozet: 'Doğrudan temin alımları takip eden ayın 10. gününe kadar EKAP’a işlenmelidir.',
    detay:
      '4734 sayılı Kanunun 22 nci maddesi kapsamında gerçekleştirilen tüm doğrudan temin alımlarının sonuç bilgileri (DTN, firma/VKN, tutar) takip eden ayın 10 uncu gününe kadar EKAP Doğrudan Temin kayıt modülüne bildirilmelidir.',
    onem: 'uyari',
    icon: Send
  },
  {
    id: 'alim-turu-ayrimi',
    baslik: 'Alım Türüne Göre Teslim ve Kabul',
    dayanak: 'Tebliğ No: 40666 · KİK Standart Formları',
    ozet: 'Mal alımında Teslim Tesellüm; hizmette Puantaj & Kabul; yapımda KİK048-KİK051 düzenlenir.',
    detay:
      'Mal alımlarında malı tek ambar görevlisi (Taşınır Kayıt Yetkilisi) teslim alır ve Teslim Tesellüm + Muayene Kabul Tutanağı + TİF düzenlenir. Hizmet alımlarında teslim-tesellüm düzenlenmez; Puantaj Cetveli ve Hizmet İşleri Kabul Tutanağı esastır. Yapım işlerinde KİK048-KİK051 Geçici/Kesin Kabul, danışmanlıkta ise rapor inceleme/kabul tutanağı kullanılır.',
    onem: 'bilgi',
    icon: ClipboardCheck
  }
] as const

interface DogrudanTeminMevzuatUyarisiProps {
  variant?: 'detail' | 'compact'
  karaListe?: boolean
  imzaSirkuleriDurumu?: 'gecerli' | 'yaklasiyor' | 'suresi_doldu' | 'yok'
  className?: string
  defaultExpanded?: boolean
}

export const DogrudanTeminMevzuatUyarisi: React.FC<DogrudanTeminMevzuatUyarisiProps> = ({
  variant = 'detail',
  karaListe = false,
  imzaSirkuleriDurumu = 'yok',
  className,
  defaultExpanded = false
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded)

  if (variant === 'compact') {
    return (
      <div
        role="note"
        aria-label="Doğrudan temin mevzuat uyarısı"
        className={cn(
          'rounded-xl border border-amber-200/90 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/25 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200',
          className
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <Scale className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-snug">
              <strong className="font-bold">Mevzuat Hatırlatması (4734 m.22):</strong>{' '}
              Doğrudan teminde <strong>%20 iş artışı / eksilişi yoktur</strong> (4735 m.24). Eklerken{' '}
              <strong>EKAP yasaklılık</strong>, <strong>bölerek alım yasağı</strong> ve ödeme öncesi{' '}
              <strong>vergi/SGK borcu</strong> kontrolüne dikkat edin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:underline shrink-0 cursor-pointer bg-transparent border-0 p-0"
            aria-expanded={expanded}
          >
            {expanded ? 'Gizle' : 'Detay'}
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {expanded && (
          <ul className="mt-2 pt-2 border-t border-amber-200/70 dark:border-amber-900/50 space-y-1.5">
            {DOGRUDAN_TEMIN_FIRMA_MEVZUAT_MADDELERI.map((madde) => (
              <li key={madde.id} className="leading-snug text-[10.5px]">
                <strong className="font-bold">{madde.baslik}</strong>{' '}
                <span className="text-amber-700/80 dark:text-amber-300/80">({madde.dayanak}):</span>{' '}
                {madde.ozet}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  // detail variant (Firma Detayı — Genel Bakış)
  return (
    <section
      aria-label="Doğrudan temin mevzuat ve uyarılar"
      className={cn(
        'rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden',
        className
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
        <h4 className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <Scale className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          Doğrudan Temin Mevzuat &amp; Uyarılar (4734 m.22 / 4735 m.24)
        </h4>
        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          Tebliğ No: 40666 · Sayıştay Denetim Notları
        </span>
      </header>

      <div className="p-4 space-y-3">
        {(karaListe || imzaSirkuleriDurumu === 'suresi_doldu' || imzaSirkuleriDurumu === 'yaklasiyor') && (
          <div className="flex flex-wrap gap-2">
            {karaListe && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60">
                <ShieldAlert className="w-3.5 h-3.5" />
                Bu firma kara listededir — istekli eklemeden önce gerekçeyi inceleyin.
              </span>
            )}
            {imzaSirkuleriDurumu === 'suresi_doldu' && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60">
                <CalendarClock className="w-3.5 h-3.5" />
                İmza sirküleri süresi dolmuş — güncel yetki belgesi talep edin.
              </span>
            )}
            {imzaSirkuleriDurumu === 'yaklasiyor' && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60">
                <CalendarClock className="w-3.5 h-3.5" />
                İmza sirküleri bitiş tarihi yaklaşıyor.
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {DOGRUDAN_TEMIN_FIRMA_MEVZUAT_MADDELERI.map((madde) => {
            const Icon = madde.icon
            const toneClass =
              madde.onem === 'kritik'
                ? 'border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/15'
                : madde.onem === 'uyari'
                  ? 'border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15'
                  : 'border-sky-200/80 dark:border-sky-900/50 bg-sky-50/40 dark:bg-sky-950/15'
            const iconTone =
              madde.onem === 'kritik'
                ? 'text-rose-600 dark:text-rose-400'
                : madde.onem === 'uyari'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-sky-600 dark:text-sky-400'

            return (
              <div key={madde.id} className={cn('rounded-xl border p-3 flex flex-col gap-1', toneClass)}>
                <div className="flex items-start gap-2">
                  <Icon className={cn('w-4 h-4 shrink-0 mt-0.5', iconTone)} />
                  <div className="min-w-0">
                    <h5 className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug">
                      {madde.baslik}
                    </h5>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {madde.dayanak}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                  {madde.detay}
                </p>
              </div>
            )
          })}
        </div>

        <p className="flex items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-slate-400 pt-1">
          <Info className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          Not: Doğrudan temin mevzuatı bilgilendirme amaçlıdır; bağlayıcı uygulama için güncel KİK düzenlemeleri ve idare iç yönergeleri esas alınmalıdır.
        </p>
      </div>
    </section>
  )
}
