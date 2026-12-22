import React, { useState } from 'react'
import {
  BadgeCheck,
  Building2,
  Check,
  Copy,
  Landmark,
  Mail,
  Phone,
  Star,
  UserPlus,
  Users
} from 'lucide-react'
import type { Firma, FirmaKisi } from '../firmalar.hooks'
import { formatDate } from '../../../utils/formatters'
import { cn } from '../../../utils/cn'
import {
  formatFirmaKonum,
  getFirmaKimlik,
  getImzaSirkuleriDurumu,
  normalizeSqliteTimestamp
} from '../firmalar.utils'
import { DogrudanTeminMevzuatUyarisi } from '../../../components/mevzuat/DogrudanTeminMevzuatUyarisi'

// ---------------------------------------------------------------------------
// Ortak sunum bileşenleri
// ---------------------------------------------------------------------------

export const CopyButton: React.FC<{ value: string; label?: string }> = ({ value, label }) => {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      title={`${label ?? 'Değeri'} kopyala`}
      onClick={async (e) => {
        e.stopPropagation()
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1200)
        } catch {
          /* pano erişimi yoksa sessizce yoksay */
        }
      }}
      className="opacity-0 group-hover/row:opacity-100 focus:opacity-100 transition-opacity p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer shrink-0"
    >
      {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
    </button>
  )
}

const InfoRow: React.FC<{
  label: string
  value?: React.ReactNode
  mono?: boolean
  copyValue?: string | null
  multiline?: boolean
}> = ({ label, value, mono, copyValue, multiline }) => {
  const isEmpty =
    value === null || value === undefined || (typeof value === 'string' && !value.trim())
  return (
    <div className="group/row grid grid-cols-[minmax(7rem,38%)_1fr] gap-3 py-2 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0">
      <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400 pt-px">{label}</dt>
      <dd className="flex items-start gap-1 min-w-0">
        {isEmpty ? (
          <span className="text-xs text-slate-300 dark:text-slate-600">Belirtilmemiş</span>
        ) : (
          <span
            className={cn(
              'text-xs font-semibold text-slate-800 dark:text-slate-200 min-w-0',
              mono && 'font-mono',
              multiline ? 'whitespace-pre-wrap break-words' : 'break-words'
            )}
          >
            {value}
          </span>
        )}
        {!isEmpty && copyValue && <CopyButton value={copyValue} label={label} />}
      </dd>
    </div>
  )
}

const SectionCard: React.FC<{
  title: string
  icon: React.ElementType
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}> = ({ title, icon: Icon, action, children, className }) => (
  <section
    className={cn(
      'rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex flex-col',
      className
    )}
  >
    <header className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
      <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" /> {title}
      </h4>
      {action}
    </header>
    <div className="px-4 py-1.5 flex-1">{children}</div>
  </section>
)

const Stars: React.FC<{ score: number }> = ({ score }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${score} / 5`}>
    {[1, 2, 3, 4, 5].map((s) => (
      <Star
        key={s}
        className={cn(
          'w-3.5 h-3.5',
          s <= score ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-700'
        )}
      />
    ))}
    <span className="ml-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">{score}/5</span>
  </span>
)

export const ImzaSirkuleriBadge: React.FC<{ tarih?: string | null }> = ({ tarih }) => {
  const { durum, kalanGun } = getImzaSirkuleriDurumu(tarih)
  if (durum === 'yok') return null
  const map = {
    gecerli: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    yaklasiyor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    suresi_doldu: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
  } as const
  const text =
    durum === 'suresi_doldu'
      ? `${Math.abs(kalanGun ?? 0)} gün önce doldu`
      : durum === 'yaklasiyor'
        ? `${kalanGun} gün kaldı`
        : 'Geçerli'
  return (
    <span className={cn('ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md', map[durum])}>
      {text}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Genel Bakış
// ---------------------------------------------------------------------------

interface FirmaDetailOverviewProps {
  firma: Firma & Record<string, any>
  kisiler: FirmaKisi[]
  isLoadingKisiler: boolean
  onGoToKisiler: () => void
}

export const FirmaDetailOverview: React.FC<FirmaDetailOverviewProps> = ({
  firma,
  kisiler,
  isLoadingKisiler,
  onGoToKisiler
}) => {
  const isGercek = firma.firma_tipi === 'GERCEK'
  const kimlik = getFirmaKimlik(firma)
  const konum = formatFirmaKonum(firma)
  const imzaDurumu = getImzaSirkuleriDurumu(firma.imza_sirkuleri_bitis_tarihi)
  const yetkililer = [...kisiler]
    .sort(
      (a, b) =>
        (b.imza_yetkilisi_mi ?? 0) - (a.imza_yetkilisi_mi ?? 0) ||
        (b.birincil_mi ?? 0) - (a.birincil_mi ?? 0)
    )
    .slice(0, 4)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4 animate-in fade-in duration-200">
      {/* GENEL BİLGİLER */}
      <SectionCard title="Genel Bilgiler" icon={Building2}>
        <dl>
          <InfoRow label={isGercek ? 'Ad Soyad / Unvan' : 'Ticari Unvan'} value={firma.unvan} copyValue={firma.unvan} />
          <InfoRow label="Firma Kodu" value={firma.firma_kodu} mono copyValue={firma.firma_kodu} />
          <InfoRow label="Firma Tipi" value={isGercek ? 'Gerçek Kişi' : 'Tüzel Kişi'} />
          {!isGercek && <InfoRow label="Şirket Türü" value={firma.sirket_turu} />}
          <InfoRow label="Uyruğu" value={firma.uyrugu} />
          <InfoRow label="İştigal Konusu" value={firma.istigal_konusu} multiline />
          <InfoRow label="E-Fatura Mükellefi" value={firma.e_fatura_mukellefi_mi === 1 ? 'Evet' : 'Hayır'} />
          <InfoRow label="Kayıt Tarihi" value={firma.created_at ? formatDate(normalizeSqliteTimestamp(firma.created_at), { includeTime: true }) : null} />
          <InfoRow label="Son Güncelleme" value={firma.updated_at ? formatDate(normalizeSqliteTimestamp(firma.updated_at), { includeTime: true }) : null} />
        </dl>
      </SectionCard>

      {/* İLETİŞİM BİLGİLERİ */}
      <SectionCard title="İletişim Bilgileri" icon={Phone}>
        <dl>
          <InfoRow label="Telefon" value={firma.telefon} mono copyValue={firma.telefon} />
          <InfoRow label="Faks" value={firma.faks} mono copyValue={firma.faks} />
          <InfoRow label="E-posta" value={firma.email} copyValue={firma.email} />
          <InfoRow label="KEP Adresi" value={firma.kep_adresi} copyValue={firma.kep_adresi} />
          <InfoRow label="Web Adresi" value={firma.web_adresi} copyValue={firma.web_adresi} />
          <InfoRow
            label="Birincil İrtibat"
            value={
              firma.birincil_kisi_adi
                ? `${firma.birincil_kisi_adi}${firma.birincil_kisi_telefon ? ` · ${firma.birincil_kisi_telefon}` : ''}`
                : null
            }
          />
        </dl>
      </SectionCard>

      {/* ADRES VE VERGİ BİLGİLERİ */}
      <SectionCard title="Adres ve Vergi Bilgileri" icon={Landmark}>
        <dl>
          <InfoRow label="Açık Adres" value={firma.adres} multiline copyValue={firma.adres} />
          <InfoRow label="İlçe / İl" value={konum || null} />
          <InfoRow label="Vergi Dairesi" value={firma.vergi_dairesi} />
          <InfoRow label={kimlik.etiket === 'VKN' ? 'Vergi Kimlik No' : 'T.C. Kimlik No'} value={kimlik.deger} mono copyValue={kimlik.deger} />
          {isGercek ? (
            <InfoRow label="Doğum Tarihi" value={firma.dogum_tarihi ? formatDate(firma.dogum_tarihi) : null} />
          ) : (
            <>
              <InfoRow label="MERSİS No" value={firma.mersis_no} mono copyValue={firma.mersis_no} />
              <InfoRow label="Ticaret Sicil No" value={firma.ticaret_sicil_no} mono />
              <InfoRow label="Oda Sicil No" value={firma.oda_sicil_no} mono />
            </>
          )}
        </dl>
      </SectionCard>

      {/* FİRMA YETKİLİLERİ */}
      <SectionCard
        title="Firma Yetkilileri"
        icon={Users}
        action={
          <button
            type="button"
            onClick={onGoToKisiler}
            className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Tümünü yönet →
          </button>
        }
      >
        <dl>
          <InfoRow label="İmza Yetkilisi" value={firma.imza_yetkilisi} />
          <InfoRow
            label="İmza Sirküleri Bitişi"
            value={
              firma.imza_sirkuleri_bitis_tarihi ? (
                <>
                  {formatDate(firma.imza_sirkuleri_bitis_tarihi)}
                  <ImzaSirkuleriBadge tarih={firma.imza_sirkuleri_bitis_tarihi} />
                </>
              ) : null
            }
          />
        </dl>
        <div className="py-2.5">
          {isLoadingKisiler ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : yetkililer.length === 0 ? (
            <div className="flex flex-col items-center text-center gap-1.5 py-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500">Kayıtlı yetkili / irtibat kişisi yok.</span>
              <button
                type="button"
                onClick={onGoToKisiler}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" /> Yetkili ekle
              </button>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {yetkililer.map((k) => (
                <li
                  key={k.id}
                  className="flex items-start justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {k.ad_soyad}
                      </span>
                      {k.imza_yetkilisi_mi === 1 && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          <BadgeCheck className="w-2.5 h-2.5" /> İmza Yetkilisi
                        </span>
                      )}
                      {k.birincil_mi === 1 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                          Birincil
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {[k.gorev, k.kisi_rolu].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-500 shrink-0 space-y-0.5">
                    {(k.cep_telefonu || k.telefon) && (
                      <div className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3" /> {k.cep_telefonu || k.telefon}
                      </div>
                    )}
                    {k.email && (
                      <div className="flex items-center gap-1 justify-end max-w-[160px] truncate">
                        <Mail className="w-3 h-3 shrink-0" /> <span className="truncate">{k.email}</span>
                      </div>
                    )}
                  </div>
                </li>
              ))}
              {kisiler.length > yetkililer.length && (
                <li className="text-[11px] text-slate-500 text-center pt-0.5">
                  +{kisiler.length - yetkililer.length} kişi daha
                </li>
              )}
            </ul>
          )}
        </div>
      </SectionCard>

      {/* CRM & PERFORMANS */}
      <SectionCard title="Değerlendirme & Performans" icon={Star}>
        <dl>
          <InfoRow label="Deneyim Skoru" value={<Stars score={Number(firma.deneyim_skoru || 0)} />} />
          <InfoRow label="Kalite Skoru" value={<Stars score={Number(firma.kalite_skoru || 0)} />} />
          <InfoRow
            label="Ödeme Disiplini"
            value={firma.odeme_disiplini === 0 ? 'Aksatıyor / Sorunlu' : 'Zamanında / Düzenli'}
          />
          <InfoRow
            label="Son İletişim"
            value={firma.son_iletisim_tarihi ? formatDate(firma.son_iletisim_tarihi) : null}
          />
          <InfoRow label="Kara Liste" value={firma.kara_liste === 1 ? 'Evet' : 'Hayır'} />
          {firma.kara_liste === 1 && (
            <InfoRow label="Kara Liste Gerekçesi" value={firma.kara_liste_neden} multiline />
          )}
        </dl>
      </SectionCard>

      {/* DOĞRUDAN TEMİN MEVZUAT & UYARILAR */}
      <DogrudanTeminMevzuatUyarisi
        variant="detail"
        karaListe={firma.kara_liste === 1}
        imzaSirkuleriDurumu={imzaDurumu.durum}
        className="col-span-full"
      />
    </div>
  )
}
