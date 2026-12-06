import type {
  IExportMapper,
  OdsSheetInput,
  OdtDocumentInput,
  VCardContact,
} from '@worksuite-360/export'

export interface FirmaExportSource {
  id?: number
  unvan: string
  ilgili_adi?: string | null
  istigal_konusu?: string | null
  adres?: string | null
  ilce?: string | null
  il?: string | null
  posta_kodu?: string | null
  telefon?: string | null
  faks?: string | null
  email?: string | null
  web_adresi?: string | null
}

export interface PersonelExportSource {
  id?: number
  ad_soyad: string
  unvan?: string | null
  birim?: string | null
  telefon?: string | null
  eposta?: string | null
  gorev?: string | null
}

export interface KurumExportSource {
  kurum_adi?: string | null
  ust_birim?: string | null
  adres?: string | null
  telefon?: string | null
  eposta?: string | null
  web_adresi?: string | null
}

export class FirmVCardMapper implements IExportMapper<FirmaExportSource, VCardContact> {
  public map(firma: FirmaExportSource): VCardContact {
    const phones: NonNullable<VCardContact['phones']> = []
    if (firma.telefon?.trim()) {
      phones.push({ number: firma.telefon.trim(), types: ['WORK'], preferred: true })
    }
    if (firma.faks?.trim()) {
      phones.push({ number: firma.faks.trim(), types: ['FAX'] })
    }

    const emails: NonNullable<VCardContact['emails']> = []
    if (firma.email?.trim()) {
      emails.push({ address: firma.email.trim(), types: ['WORK'], preferred: true })
    }

    const addresses: NonNullable<VCardContact['addresses']> = []
    if (firma.adres?.trim() || firma.il?.trim() || firma.ilce?.trim()) {
      addresses.push({
        street: firma.adres?.trim() || '',
        city: [firma.ilce?.trim(), firma.il?.trim()].filter(Boolean).join(' / '),
        postalCode: firma.posta_kodu?.trim() || '',
        country: 'Türkiye',
        types: ['WORK'],
      })
    }

    return {
      uid: firma.id ? `temin360-firma-${firma.id}@temin360.local` : undefined,
      kind: 'company',
      formattedName: firma.unvan?.trim() || 'İsimsiz Firma',
      organization: firma.unvan?.trim() || undefined,
      role: firma.ilgili_adi?.trim()
        ? `Yetkili: ${firma.ilgili_adi.trim()}`
        : undefined,
      phones,
      emails,
      addresses,
      urls: firma.web_adresi?.trim() ? [firma.web_adresi.trim()] : [],
      note: firma.istigal_konusu?.trim() || undefined,
      categories: ['TEMİN 360', 'Tedarikçi Firma'],
    }
  }
}

export class PersonelVCardMapper
  implements IExportMapper<PersonelExportSource, VCardContact>
{
  public map(personel: PersonelExportSource): VCardContact {
    const phones: NonNullable<VCardContact['phones']> = []
    if (personel.telefon?.trim()) {
      phones.push({ number: personel.telefon.trim(), types: ['CELL'], preferred: true })
    }

    const emails: NonNullable<VCardContact['emails']> = []
    if (personel.eposta?.trim()) {
      emails.push({ address: personel.eposta.trim(), types: ['WORK'], preferred: true })
    }

    return {
      uid: personel.id ? `temin360-personel-${personel.id}@temin360.local` : undefined,
      kind: 'person',
      formattedName: personel.ad_soyad?.trim() || 'Personel',
      organization: personel.birim?.trim() || undefined,
      title: personel.unvan?.trim() || undefined,
      role: personel.gorev?.trim() || undefined,
      phones,
      emails,
      categories: ['TEMİN 360', 'Personel'],
    }
  }
}

export class KurumVCardMapper implements IExportMapper<KurumExportSource, VCardContact> {
  public map(kurum: KurumExportSource): VCardContact {
    const phones: NonNullable<VCardContact['phones']> = []
    if (kurum.telefon?.trim()) {
      phones.push({ number: kurum.telefon.trim(), types: ['WORK'], preferred: true })
    }
    const emails: NonNullable<VCardContact['emails']> = []
    if (kurum.eposta?.trim()) {
      emails.push({ address: kurum.eposta.trim(), types: ['WORK'], preferred: true })
    }

    return {
      kind: 'institution',
      formattedName: kurum.kurum_adi?.trim() || 'Kurum',
      organization: kurum.ust_birim?.trim() || kurum.kurum_adi?.trim() || undefined,
      phones,
      emails,
      addresses: kurum.adres?.trim()
        ? [{ street: kurum.adres.trim(), country: 'Türkiye', types: ['WORK'] }]
        : [],
      urls: kurum.web_adresi?.trim() ? [kurum.web_adresi.trim()] : [],
      categories: ['TEMİN 360', 'Kurum'],
    }
  }
}

export class FirmaOdsMapper implements IExportMapper<FirmaExportSource[], OdsSheetInput> {
  public map(firmalar: FirmaExportSource[]): OdsSheetInput {
    return {
      name: 'Firmalar',
      columns: [
        { key: 'unvan', header: 'Firma Unvanı' },
        { key: 'ilgili_adi', header: 'Yetkili Kişi' },
        { key: 'istigal_konusu', header: 'İştigal Konusu' },
        { key: 'telefon', header: 'Telefon' },
        { key: 'email', header: 'E-posta' },
        { key: 'il', header: 'İl' },
        { key: 'ilce', header: 'İlçe' },
      ],
      rows: firmalar.map((f) => ({
        unvan: f.unvan || '',
        ilgili_adi: f.ilgili_adi || '',
        istigal_konusu: f.istigal_konusu || '',
        telefon: f.telefon || '',
        email: f.email || '',
        il: f.il || '',
        ilce: f.ilce || '',
      })),
    }
  }
}

export class PersonelOdsMapper
  implements IExportMapper<PersonelExportSource[], OdsSheetInput>
{
  public map(personeller: PersonelExportSource[]): OdsSheetInput {
    return {
      name: 'Personel Listesi',
      columns: [
        { key: 'ad_soyad', header: 'Ad Soyad' },
        { key: 'unvan', header: 'Unvan' },
        { key: 'birim', header: 'Birim' },
        { key: 'telefon', header: 'Telefon' },
        { key: 'eposta', header: 'E-posta' },
      ],
      rows: personeller.map((p) => ({
        ad_soyad: p.ad_soyad || '',
        unvan: p.unvan || '',
        birim: p.birim || '',
        telefon: p.telefon || '',
        eposta: p.eposta || '',
      })),
    }
  }
}

export const firmVCardMapper = new FirmVCardMapper()
export const personelVCardMapper = new PersonelVCardMapper()
export const kurumVCardMapper = new KurumVCardMapper()
export const firmaOdsMapper = new FirmaOdsMapper()
export const personelOdsMapper = new PersonelOdsMapper()

export interface DosyaExportSource {
  id: number
  temin_no?: string | null
  konu: string
  tur?: string | null
  status?: string | null
  birim?: string | null
  birim_adi?: string | null
  butce_yili?: number | string | null
  dosya_acilis_tarihi?: string | null
  yaklasik_maliyet?: number | null
}

export class DosyalarOdsMapper implements IExportMapper<DosyaExportSource[], OdsSheetInput> {
  public map(dosyalar: DosyaExportSource[]): OdsSheetInput {
    return {
      name: 'Doğrudan Temin Dosyaları',
      columns: [
        { key: 'temin_no', header: 'Dosya No' },
        { key: 'konu', header: 'Konu / İşin Adı' },
        { key: 'tur', header: 'Alım Türü' },
        { key: 'birim', header: 'Birim' },
        { key: 'durum', header: 'Durum' },
        { key: 'tarih', header: 'Açılış Tarihi' },
        { key: 'maliyet', header: 'Yaklaşık Maliyet (TL)', type: 'number' },
      ],
      rows: dosyalar.map((d) => ({
        temin_no: d.temin_no || `#${d.id}`,
        konu: d.konu || '',
        tur: d.tur || 'Mal',
        birim: d.birim_adi || d.birim || '',
        durum: d.status || '',
        tarih: d.dosya_acilis_tarihi || '',
        maliyet: Number(d.yaklasik_maliyet ?? 0),
      })),
    }
  }
}

export class DosyalarOdtMapper implements IExportMapper<DosyaExportSource[], OdtDocumentInput> {
  public map(dosyalar: DosyaExportSource[]): OdtDocumentInput {
    return {
      title: 'Doğrudan Temin Dosyaları Özet Raporu',
      subtitle: `Toplam ${dosyalar.length} dosya — TEMİN 360 Açık Belge Çıktısı`,
      author: 'TEMİN 360',
      sections: [
        {
          heading: 'Dosya Listesi',
          paragraphs: [
            'Bu belge OASIS OpenDocument Text (.odt) açık standardında üretilmiştir.',
          ],
          table: {
            headers: ['Dosya No', 'Konu', 'Alım Türü', 'Durum', 'Açılış Tarihi'],
            rows: dosyalar.map((d) => [
              d.temin_no || `#${d.id}`,
              d.konu || '',
              d.tur || 'Mal',
              d.status || '',
              d.dosya_acilis_tarihi || '-',
            ]),
          },
        },
      ],
    }
  }
}

export const dosyalarOdsMapper = new DosyalarOdsMapper()
export const dosyalarOdtMapper = new DosyalarOdtMapper()
