export type TifEligibilityIssueCode =
  | 'NON_GOODS_PROCUREMENT'
  | 'NON_GOODS_ITEM'
  | 'MISSING_AMBAR'
  | 'NO_ITEMS'
  | 'EMPTY_ITEM_NAME'
  | 'MISSING_TASINIR_KODU'
  | 'INVALID_QUANTITY'

export interface TifEligibilityIssue {
  readonly code: TifEligibilityIssueCode
  readonly message: string
  readonly itemIndex?: number
}

export interface TifEligibilityItemInput {
  readonly kalem_adi?: string | null
  readonly tipi?: string | null
  readonly tasinir_kodu?: string | null
  readonly miktar?: number | null
}

export interface TifEligibilityInput {
  /** Dosya alım türü (mal | hizmet | yapim_isi | danismanlik | lisans vb.). */
  readonly procurementType?: string | null
  /** Seçilen hedef ambar ID'si. */
  readonly ambarId?: number | string | null
  /** TİF'e aktarılacak kalemler. */
  readonly items: readonly TifEligibilityItemInput[]
}

export interface TifEligibilityResult {
  readonly eligible: boolean
  readonly issues: readonly TifEligibilityIssue[]
  readonly summary?: string
}

const NON_GOODS_KEYWORDS = ['hizmet', 'lisans', 'yapim', 'yapım', 'danisman', 'danışman', 'bakim', 'bakım']

function isNonGoodsType(value?: string | null): boolean {
  if (!value) return false
  const normalized = value.trim().toLocaleLowerCase('tr-TR')
  if (!normalized) return false
  return NON_GOODS_KEYWORDS.some((kw) => normalized.includes(kw))
}

/**
 * Taşınır İşlem Fişi (TİF) üretim uygunluğunu doğrular.
 *
 * Kurallar (Taşınır Mal Yönetmeliği & Tebliğ 40666):
 * - Hizmet, lisans, danışmanlık veya yapım işleri için TİF düzenlenemez.
 * - Hedef ambar seçilmemişse TİF üretilemez.
 * - Her kalem için ad, pozitif miktar ve boş olmayan taşınır kodu zorunludur.
 *   Eksik taşınır kodu asla sessizce varsayılan kodla doldurulmaz.
 */
export function validateTifEligibility(input: TifEligibilityInput): TifEligibilityResult {
  const issues: TifEligibilityIssue[] = []

  if (isNonGoodsType(input.procurementType)) {
    issues.push({
      code: 'NON_GOODS_PROCUREMENT',
      message: `Bu dosya "${input.procurementType}" türündedir. Hizmet, lisans, danışmanlık veya yapım işleri için Taşınır İşlem Fişi (TİF) düzenlenemez.`
    })
  }

  const parsedAmbarId = Number(input.ambarId)
  if (!Number.isInteger(parsedAmbarId) || parsedAmbarId <= 0) {
    issues.push({
      code: 'MISSING_AMBAR',
      message: 'TİF oluşturulabilmesi için hedef ambar/depo seçilmelidir.'
    })
  }

  if (!input.items || input.items.length === 0) {
    issues.push({
      code: 'NO_ITEMS',
      message: 'TİF için en az bir malzeme kalemi bulunmalıdır.'
    })
  } else {
    input.items.forEach((item, index) => {
      const rowNo = index + 1
      if (isNonGoodsType(item.tipi)) {
        issues.push({
          code: 'NON_GOODS_ITEM',
          itemIndex: index,
          message: `${rowNo}. satır "${item.tipi}" türündedir; hizmet, lisans veya yapım kalemi için TİF düzenlenemez.`
        })
      }
      if (!item.kalem_adi || !item.kalem_adi.trim()) {
        issues.push({
          code: 'EMPTY_ITEM_NAME',
          itemIndex: index,
          message: `${rowNo}. satırda malzeme adı boş bırakılamaz.`
        })
      }
      const qty = Number(item.miktar)
      if (!Number.isFinite(qty) || qty <= 0) {
        issues.push({
          code: 'INVALID_QUANTITY',
          itemIndex: index,
          message: `${rowNo}. satırda miktar 0'dan büyük olmalıdır.`
        })
      }
      if (!item.tasinir_kodu || !item.tasinir_kodu.trim()) {
        issues.push({
          code: 'MISSING_TASINIR_KODU',
          itemIndex: index,
          message: `${rowNo}. satırda taşınır kodu eksiktir. TİF üretmeden önce geçerli bir taşınır kodu giriniz.`
        })
      }
    })
  }

  return {
    eligible: issues.length === 0,
    issues,
    summary: issues.length > 0 ? issues[0].message : undefined
  }
}
