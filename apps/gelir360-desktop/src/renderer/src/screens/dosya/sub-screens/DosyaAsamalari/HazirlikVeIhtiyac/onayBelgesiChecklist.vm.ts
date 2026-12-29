import { hasAnyDocumentSnapshot, STAGE_DOCUMENT_CODES } from '@temin360/direct-procurement-core'

/**
 * Onay Belgesi hazırlık kontrolü — saf ViewModel katmanı.
 *
 * UI bu dosyayı bilmez; bileşen yalnızca üretilen VM'i prop olarak alır.
 * Veri toplama (hook) → VM üretimi (bu dosya) → sunum (OnayBelgesiChecklistCard).
 */

export type OnayChecklistStatus = 'ok' | 'missing' | 'warning'

export type OnayChecklistActionVM =
  | { kind: 'add-item'; label: string }
  | { kind: 'open-document'; label: string; documentCode: string }

export interface OnayChecklistItemVM {
  id: string
  title: string
  description: string
  status: OnayChecklistStatus
  isMandatory: boolean
  action?: OnayChecklistActionVM
}

export interface OnayBelgesiChecklistVM {
  items: OnayChecklistItemVM[]
  totalCount: number
  okCount: number
  missingCount: number
  warningCount: number
  mandatoryMissingCount: number
  readinessPercent: number
  isReady: boolean
}

export interface OnayBelgesiChecklistInput {
  kalemSayisi: number
  birimAtanmis: boolean
  /** DATA_TeminBelgeSnapshot'tan gelen, mevcut belge şablon kodları */
  snapshotCodes: string[]
  yaklasikMaliyet: number
  harcamaYetkilisiAdi?: string | null
  fiyatFarkiDayanagi?: string | null
}

const hasDoc = (codes: readonly string[], snapshotCodes: string[]): boolean =>
  hasAnyDocumentSnapshot(snapshotCodes, codes)

/**
 * Onay belgesinin düzenlenebilmesi için gereken ön koşulları ve her birinin
 * durumunu üretir. Zorunlu bir madde eksikse `isReady` false olur.
 */
export function buildOnayBelgesiChecklistVM(
  input: OnayBelgesiChecklistInput
): OnayBelgesiChecklistVM {
  const snapshots = Array.isArray(input.snapshotCodes) ? input.snapshotCodes : []
  const documentItem = (
    id: string,
    title: string,
    description: string,
    codes: readonly string[],
    isMandatory: boolean,
    documentCode: string
  ): OnayChecklistItemVM => {
    const exists = hasDoc(codes, snapshots)
    return {
      id,
      title,
      description: exists ? `${description} (hazır)` : description,
      status: exists ? 'ok' : isMandatory ? 'missing' : 'warning',
      isMandatory,
      action: exists
        ? undefined
        : { kind: 'open-document', label: 'Belgeyi Aç', documentCode }
    }
  }

  const items: OnayChecklistItemVM[] = [
    {
      id: 'kalem',
      title: 'En az bir ihtiyaç listesi kalemi',
      description:
        input.kalemSayisi > 0
          ? `${input.kalemSayisi} kalem eklenmiş.`
          : 'Onay belgesi için en az bir malzeme/ihtiyaç kalemi eklenmelidir.',
      status: input.kalemSayisi > 0 ? 'ok' : 'missing',
      isMandatory: true,
      action:
        input.kalemSayisi > 0 ? undefined : { kind: 'add-item', label: 'Kalem Ekle' }
    },
    documentItem(
      'ihtiyac-listesi',
      'İhtiyaç Listesi belgesi',
      'İhtiyaç listesi resmî belgesi oluşturulmalı.',
      [STAGE_DOCUMENT_CODES.IHTIYAC_LISTESI],
      true,
      STAGE_DOCUMENT_CODES.IHTIYAC_LISTESI
    ),
    documentItem(
      'ihtiyac-talep-formu',
      'İhtiyaç Talep Formu',
      'Talep formu doldurulmalı.',
      [STAGE_DOCUMENT_CODES.IHTIYAC_TALEP_FORMU],
      true,
      STAGE_DOCUMENT_CODES.IHTIYAC_TALEP_FORMU
    ),
    documentItem(
      'luzum-muzekkeresi',
      'Lüzum Müzekkeresi',
      'Lüzum müzekkeresi hazırlanmalı.',
      [STAGE_DOCUMENT_CODES.LUZUM_MUZEKKERESI],
      true,
      STAGE_DOCUMENT_CODES.LUZUM_MUZEKKERESI
    ),
    {
      id: 'birim',
      title: 'Birim atanmış',
      description: input.birimAtanmis
        ? 'Dosya bir birime bağlı.'
        : 'Dosya için sorumlu birim seçilmelidir.',
      status: input.birimAtanmis ? 'ok' : 'missing',
      isMandatory: true
    },
    {
      id: 'harcama-yetkilisi',
      title: 'Harcama yetkilisi tanımlı',
      description: input.harcamaYetkilisiAdi?.trim()
        ? `Yetkili: ${input.harcamaYetkilisiAdi.trim()}`
        : 'Onay belgesinde imza sahibi harcama yetkilisi tanımlanmalıdır.',
      status: input.harcamaYetkilisiAdi?.trim() ? 'ok' : 'missing',
      isMandatory: true
    },
    {
      id: 'yaklasik-maliyet',
      title: 'Yaklaşık maliyet hesaplanmış',
      description:
        input.yaklasikMaliyet > 0
          ? `Yaklaşık maliyet: ${input.yaklasikMaliyet.toLocaleString('tr-TR')} ₺`
          : 'Onay belgesi için yaklaşık maliyet sıfırdan büyük olmalıdır.',
      status: input.yaklasikMaliyet > 0 ? 'ok' : 'missing',
      isMandatory: true
    },
    {
      id: 'fiyat-farki-dayanagi',
      title: 'Fiyat farkı dayanağı belirlenmiş',
      description:
        input.fiyatFarkiDayanagi?.trim()
          ? input.fiyatFarkiDayanagi.trim()
          : 'Fiyat farkı ödenmeyecekse bile dayanak açıkça seçilmelidir.',
      status: input.fiyatFarkiDayanagi?.trim() ? 'ok' : 'warning',
      isMandatory: false
    }
  ]

  const hasOnayBelgesi = hasDoc([STAGE_DOCUMENT_CODES.DOGRUDA_TEMIN_ONAY_BELGESI], snapshots)
  const mandatoryMissingBefore = items.filter((i) => i.isMandatory && i.status === 'missing').length

  // Nihai amaç: onay belgesi. Zorunlu ön koşullar tamamsa belgeyi açmaya yönlendir.
  items.push({
    id: 'onay-belgesi',
    title: 'Onay Belgesi',
    description: hasOnayBelgesi
      ? 'Onay belgesi oluşturulmuş.'
      : mandatoryMissingBefore === 0
        ? 'Zorunlu koşullar tamam. Onay belgesini oluşturabilirsiniz.'
        : 'Önce yukarıdaki zorunlu eksikleri tamamlayın, sonra onay belgesini oluşturun.',
    status: hasOnayBelgesi ? 'ok' : mandatoryMissingBefore === 0 ? 'warning' : 'missing',
    isMandatory: false,
    action: hasOnayBelgesi
      ? undefined
      : {
          kind: 'open-document',
          label: 'Onay Belgesini Aç',
          documentCode: STAGE_DOCUMENT_CODES.DOGRUDA_TEMIN_ONAY_BELGESI
        }
  })

  const okCount = items.filter((i) => i.status === 'ok').length
  const missingCount = items.filter((i) => i.status === 'missing').length
  const warningCount = items.filter((i) => i.status === 'warning').length
  const mandatoryItems = items.filter((i) => i.isMandatory)
  const mandatoryMissingCount = mandatoryItems.filter((i) => i.status === 'missing').length
  const mandatoryOkCount = mandatoryItems.filter((i) => i.status === 'ok').length

  return {
    items,
    totalCount: items.length,
    okCount,
    missingCount,
    warningCount,
    mandatoryMissingCount,
    readinessPercent:
      mandatoryItems.length > 0
        ? Math.round((mandatoryOkCount / mandatoryItems.length) * 100)
        : 100,
    isReady: mandatoryMissingCount === 0
  }
}
