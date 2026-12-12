const UNIT_ONLY_NAMES = new Set([
  'adet',
  'ad',
  'kg',
  'kilogram',
  'gr',
  'gram',
  'lt',
  'litre',
  'ml',
  'm',
  'mt',
  'metre',
  'm2',
  'm3',
  'cm',
  'mm',
  'km',
  'paket',
  'pkt',
  'kutu',
  'koli',
  'takım',
  'takim',
  'set',
  'çift',
  'cift',
  'ton',
  'saat',
  'gün',
  'gun',
  'ay',
  'yıl',
  'yil',
  'kişi',
  'kisi',
  'sayfa',
  'kalem',
  'top',
  'rulo',
  'bidon',
  'teneke',
  'çuval',
  'cuval',
  'torba',
  'şişe',
  'sise'
])

export function normalizeKalemNameForMatch(name: string | null | undefined): string {
  return String(name ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ')
}

export function isUnitOnlyKalemName(name: string | null | undefined): boolean {
  const norm = normalizeKalemNameForMatch(name)
  if (!norm) return false
  return UNIT_ONLY_NAMES.has(norm)
}

export async function validateLibraryKalemName(
  kalemAdi: string | null | undefined,
  excludeId = 0
): Promise<{ valid: boolean; error?: string }> {
  const trimmed = String(kalemAdi ?? '').trim()
  if (!trimmed) {
    return { valid: false, error: 'Malzeme / kalem adı boş olamaz.' }
  }
  if (isUnitOnlyKalemName(trimmed)) {
    return {
      valid: false,
      error: `"${trimmed}" bir ölçü birimidir; malzeme adı olarak eklenemez.`
    }
  }

  const targetNorm = normalizeKalemNameForMatch(trimmed)
  const res = (await window.electron.ipcRenderer.invoke(
    'db:query',
    'SELECT id, kalem_adi FROM TANIM_Kalem WHERE id != ?',
    [excludeId]
  )) as { success?: boolean; data?: Array<{ id: number; kalem_adi: string }> }

  if (res?.success && Array.isArray(res.data)) {
    const dup = res.data.find((r) => normalizeKalemNameForMatch(r.kalem_adi) === targetNorm)
    if (dup) {
      return {
        valid: false,
        error: `Aynı isimde malzeme kütüphanede zaten kayıtlı: "${dup.kalem_adi}".`
      }
    }
  }

  return { valid: true }
}
