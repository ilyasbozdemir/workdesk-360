import {
  isAdministrativeNonCommissionRole,
  isTaskEligibleForMuayene,
  resolveCommissionCategory,
  sanitizeCommissionMemberUnvan
} from '@temin360/document-templates'

export type DossierPersonnelFieldKey =
  | 'hazirlayan_personel_id'
  | 'talep_eden_personel_id'
  | 'sunan_personel_id'
  | 'onay_personel_id'
  | 'irtibat_yetkilisi_id'

export type PersonnelAssignmentSource =
  | 'komisyon_maliyet'
  | 'komisyon_muayene'
  | 'birim'
  | 'kurum'
  | 'manuel'
  | 'yok'

export interface PersonnelFieldMeta {
  source: PersonnelAssignmentSource
  sourceLabel: string
  lockedByManual: boolean
}

export type PersonnelSourceMetaMap = Partial<Record<DossierPersonnelFieldKey, PersonnelFieldMeta>>

export interface CommissionSummaryMember {
  personelId: number | null
  adSoyad: string
  unvan: string
  gorev: string
  rol: string
}

export interface CommissionSummaryInfo {
  category: 'maliyet' | 'muayene'
  count: number
  baskanName: string | null
  baskanUnvan: string | null
  members: CommissionSummaryMember[]
}

export interface AutoPersonnelCandidate {
  personelId: number
  source: PersonnelAssignmentSource
  sourceLabel: string
}

export type AutoPersonnelCandidates = Partial<
  Record<DossierPersonnelFieldKey, AutoPersonnelCandidate>
>

export interface DossierCommissionPersonnelContext {
  piyasaSummary: CommissionSummaryInfo
  muayeneSummary: CommissionSummaryInfo
  candidates: AutoPersonnelCandidates
  sourceMeta: PersonnelSourceMetaMap
  hasDossierCommissionRows: boolean
}

const PERSONNEL_SOURCE_META_KEY = 'personnel_source_meta'

function normalizeText(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
}

export function parsePersonnelSourceMeta(
  sablonTercihleriRaw?: string | Record<string, unknown> | null
): PersonnelSourceMetaMap {
  if (!sablonTercihleriRaw) return {}
  let obj: Record<string, unknown> | null = null
  if (typeof sablonTercihleriRaw === 'string') {
    try {
      const parsed = JSON.parse(sablonTercihleriRaw)
      if (parsed && typeof parsed === 'object') obj = parsed as Record<string, unknown>
    } catch {
      return {}
    }
  } else if (typeof sablonTercihleriRaw === 'object') {
    obj = sablonTercihleriRaw
  }

  const meta = obj?.[PERSONNEL_SOURCE_META_KEY]
  if (!meta || typeof meta !== 'object') return {}
  return meta as PersonnelSourceMetaMap
}

export function mergePersonnelSourceMeta(
  sablonTercihleriRaw: string | null | undefined,
  updates: PersonnelSourceMetaMap
): string {
  let base: Record<string, unknown> = {}
  if (sablonTercihleriRaw && typeof sablonTercihleriRaw === 'string') {
    try {
      const parsed = JSON.parse(sablonTercihleriRaw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = parsed as Record<string, unknown>
      }
    } catch {
      base = {}
    }
  }
  const prevMeta =
    base[PERSONNEL_SOURCE_META_KEY] && typeof base[PERSONNEL_SOURCE_META_KEY] === 'object'
      ? (base[PERSONNEL_SOURCE_META_KEY] as PersonnelSourceMetaMap)
      : {}

  return JSON.stringify({
    ...base,
    [PERSONNEL_SOURCE_META_KEY]: {
      ...prevMeta,
      ...updates
    }
  })
}

function resolveMemberPersonelId(
  row: Record<string, any>,
  personeller: Array<Record<string, any>>
): number | null {
  const directId = Number(row.personel_id || 0)
  if (directId > 0) return directId
  const rowName = normalizeText(row.ad_soyad)
  if (!rowName) return null
  const matched = personeller.find((p) => normalizeText(p.ad_soyad) === rowName)
  return matched?.id ? Number(matched.id) : null
}

function buildCommissionSummary(
  category: 'maliyet' | 'muayene',
  rows: Array<Record<string, any>>,
  personeller: Array<Record<string, any>>
): CommissionSummaryInfo {
  const filtered = rows.filter((r) => {
    if (r.belgede_goster === 0 || r.belge_kapsami === 'gizli') return false
    const cat = resolveCommissionCategory(r)
    if (cat !== category) return false
    if (category === 'muayene' && !isTaskEligibleForMuayene(r)) return false
    if (isAdministrativeNonCommissionRole(r)) return false
    return true
  })

  const members: CommissionSummaryMember[] = filtered.map((r) => {
    const personelId = resolveMemberPersonelId(r, personeller)
    const p = personelId ? personeller.find((item) => Number(item.id) === personelId) : null
    const rawUnvan = String(p?.unvan || r.unvan || '').trim()
    const cleanUnvan = sanitizeCommissionMemberUnvan(rawUnvan) || rawUnvan
    return {
      personelId,
      adSoyad: String(r.ad_soyad || p?.ad_soyad || '').trim(),
      unvan: cleanUnvan,
      gorev: String(r.gorev || r.gorev_adi || 'Üye').trim(),
      rol: String(r.rol || '').trim()
    }
  })

  const baskan =
    members.find(
      (m) =>
        normalizeText(m.gorev).includes('başkan') ||
        normalizeText(m.gorev).includes('baskan') ||
        normalizeText(m.rol).includes('başkan') ||
        normalizeText(m.rol).includes('baskan')
    ) || null

  return {
    category,
    count: members.length,
    baskanName: baskan?.adSoyad || null,
    baskanUnvan: baskan?.unvan || null,
    members
  }
}

/**
 * Komisyon kayıtlarındaki açık görev/rol kodlarına dayanarak dosyadaki uygun
 * görevli alanlarına eşleştirme yapar.
 *
 * Kural: Yalnızca "Başkan", "Üye" veya unvan bilgisinden Harcama Yetkilisi /
 * Gerçekleştirme Görevlisi çıkarımı YAPILMAZ. Piyasa ve Muayene komisyonları
 * birbirine karıştırılmaz.
 */
export function resolveCommissionRoleMappings(
  komisyonRows: Array<Record<string, any>>,
  personeller: Array<Record<string, any>> = []
): {
  candidates: AutoPersonnelCandidates
  piyasaSummary: CommissionSummaryInfo
  muayeneSummary: CommissionSummaryInfo
} {
  const candidates: AutoPersonnelCandidates = {}

  const piyasaSummary = buildCommissionSummary('maliyet', komisyonRows, personeller)
  const muayeneSummary = buildCommissionSummary('muayene', komisyonRows, personeller)

  for (const row of komisyonRows) {
    const cat = resolveCommissionCategory(row)
    if (cat !== 'maliyet') continue

    const personelId = resolveMemberPersonelId(row, personeller)
    if (!personelId) continue

    const gorevNorm = normalizeText(row.gorev || row.gorev_adi)
    const rolKoduNorm = normalizeText(row.rol_kodu)

    // Harcama Yetkilisi (yalnızca açık Harcama Yetkilisi görev/rol kodundan)
    if (
      !candidates.onay_personel_id &&
      (rolKoduNorm === 'harcama_yetkilisi' ||
        gorevNorm === 'harcama yetkilisi' ||
        gorevNorm === 'satın alma harcama yetkilisi')
    ) {
      candidates.onay_personel_id = {
        personelId,
        source: 'komisyon_maliyet',
        sourceLabel: 'Komisyon Harcama Yetkilisi'
      }
      continue
    }

    // Gerçekleştirme Görevlisi (yalnızca açık Gerçekleştirme Görevlisi görev/rol kodundan)
    if (
      !candidates.sunan_personel_id &&
      (rolKoduNorm === 'gerceklestirme_gorevlisi' ||
        gorevNorm === 'gerçekleştirme görevlisi' ||
        gorevNorm === 'gerceklestirme gorevlisi')
    ) {
      candidates.sunan_personel_id = {
        personelId,
        source: 'komisyon_maliyet',
        sourceLabel: 'Komisyon Gerçekleştirme Görevlisi'
      }
      continue
    }

    // Dosyayı Hazırlayan (yalnızca açık Muhasebe Yetkilisi veya Hazırlayan görev/rol kodundan)
    if (
      !candidates.hazirlayan_personel_id &&
      (rolKoduNorm === 'muhasebe' ||
        rolKoduNorm === 'hazirlayan' ||
        gorevNorm === 'muhasebe yetkilisi' ||
        gorevNorm === 'dosyayı hazırlayan' ||
        gorevNorm === 'hazırlayan')
    ) {
      candidates.hazirlayan_personel_id = {
        personelId,
        source: 'komisyon_maliyet',
        sourceLabel:
          rolKoduNorm === 'muhasebe' || gorevNorm === 'muhasebe yetkilisi'
            ? 'Komisyon Muhasebe Yetkilisi'
            : 'Komisyon Hazırlayan'
      }
      continue
    }
  }

  return { candidates, piyasaSummary, muayeneSummary }
}

/**
 * Otomatik görevli adaylarını mevcut form verilerine uygular.
 * Manuel olarak seçilmiş (`lockedByManual: true`) alanları ASLA ezmez.
 */
export function applyAutoPersonnelAssignments(params: {
  currentFormData: Partial<Record<DossierPersonnelFieldKey, number | null | undefined>>
  existingMeta: PersonnelSourceMetaMap
  candidates: AutoPersonnelCandidates
  overwriteUnlocked?: boolean
}): {
  nextIds: Partial<Record<DossierPersonnelFieldKey, number | null>>
  nextMeta: PersonnelSourceMetaMap
  appliedFields: DossierPersonnelFieldKey[]
  skippedLockedFields: DossierPersonnelFieldKey[]
} {
  const { currentFormData, existingMeta, candidates, overwriteUnlocked = false } = params
  const nextIds: Partial<Record<DossierPersonnelFieldKey, number | null>> = {}
  const nextMeta: PersonnelSourceMetaMap = { ...existingMeta }
  const appliedFields: DossierPersonnelFieldKey[] = []
  const skippedLockedFields: DossierPersonnelFieldKey[] = []

  const keys = Object.keys(candidates) as DossierPersonnelFieldKey[]
  for (const key of keys) {
    const candidate = candidates[key]
    if (!candidate?.personelId) continue

    const meta = existingMeta[key]
    if (meta?.lockedByManual) {
      skippedLockedFields.push(key)
      continue
    }

    const currentVal = currentFormData[key]
    if (!overwriteUnlocked && currentVal && Number(currentVal) > 0) {
      continue
    }

    nextIds[key] = candidate.personelId
    nextMeta[key] = {
      source: candidate.source,
      sourceLabel: candidate.sourceLabel,
      lockedByManual: false
    }
    appliedFields.push(key)
  }

  return { nextIds, nextMeta, appliedFields, skippedLockedFields }
}

export async function loadDossierCommissionPersonnelContext(
  dosyaId: number | null | undefined,
  personeller: Array<Record<string, any>>
): Promise<DossierCommissionPersonnelContext> {
  const ipc = (window as any).electron?.ipcRenderer
  const emptySummary = (category: 'maliyet' | 'muayene'): CommissionSummaryInfo => ({
    category,
    count: 0,
    baskanName: null,
    baskanUnvan: null,
    members: []
  })

  if (!ipc) {
    return {
      piyasaSummary: emptySummary('maliyet'),
      muayeneSummary: emptySummary('muayene'),
      candidates: {},
      sourceMeta: {},
      hasDossierCommissionRows: false
    }
  }

  let komRows: Array<Record<string, any>> = []
  let hasDossierCommissionRows = false
  let sourceMeta: PersonnelSourceMetaMap = {}

  if (dosyaId) {
    const [komRes, dosyaRes] = await Promise.all([
      ipc.invoke(
        'db:query',
        `SELECT tk.*, p.unvan as personel_unvan
         FROM DATA_TeminKomisyon tk
         LEFT JOIN TANIM_Personel p ON tk.personel_id = p.id
         WHERE tk.temin_dosya_id = ?
         ORDER BY tk.id ASC`,
        [dosyaId]
      ),
      ipc.invoke('db:query', 'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?', [
        dosyaId
      ])
    ])

    if (komRes?.success && Array.isArray(komRes.data) && komRes.data.length > 0) {
      komRows = komRes.data
      hasDossierCommissionRows = true
    }
    if (dosyaRes?.success && Array.isArray(dosyaRes.data) && dosyaRes.data[0]) {
      sourceMeta = parsePersonnelSourceMeta(dosyaRes.data[0].sablon_tercihleri)
    }
  }

  if (komRows.length === 0) {
    const tplRes = await ipc.invoke(
      'db:query',
      `SELECT u.id, u.komisyon_id, u.personel_id, u.asil_mi, u.belgede_goster, u.belge_kapsami,
              p.ad_soyad, p.unvan, g.ad as gorev, g.rol_kodu, k.ad as komisyon_adi, k.tur as komisyon_tur_kodu
       FROM TANIM_KomisyonUye u
       LEFT JOIN TANIM_Personel p ON u.personel_id = p.id
       LEFT JOIN TANIM_KomisyonGorevi g ON u.gorev_id = g.id
       LEFT JOIN TANIM_Komisyon k ON u.komisyon_id = k.id
       WHERE u.personel_id IS NOT NULL
       ORDER BY u.komisyon_id ASC, u.sira ASC`
    )
    if (tplRes?.success && Array.isArray(tplRes.data)) {
      komRows = tplRes.data
    }
  }

  const { candidates, piyasaSummary, muayeneSummary } = resolveCommissionRoleMappings(
    komRows,
    personeller
  )

  return {
    piyasaSummary,
    muayeneSummary,
    candidates,
    sourceMeta,
    hasDossierCommissionRows
  }
}
