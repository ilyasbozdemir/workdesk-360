/**
 * Belge bağımlılık & ilerleme motoru — belgeSurec.json'dan beslenen saf fonksiyonlar, UI'dan bağımsız.
 * Kullanılan API: evaluateAll, applyPatch, DATA_META, DATA_CHECKS, totalXp, levelInfo,
 * unlockedAchievements, validateConfig, xpOf, titleOf, downstream, chronologyIssues, topoOrder.
 */

import rawConfig from './belgeSurec.json'

export type AlimTuru = 'Mal' | 'Hizmet' | 'Yapim' | 'Danismanlik'
export type Uygunluk = 'zorunlu' | 'opsiyonel' | 'yasakli' | 'yok'
export type Severity = 'hard' | 'soft'
export type DocStatus = 'locked' | 'warning' | 'available' | 'saved' | 'forbidden'

export type DataId =
  | 'items'
  | 'unit'
  | 'staff'
  | 'firm'
  | 'price'
  | 'winner'
  | 'receiver'
  | 'commission'
  | 'invoice'

export interface DosyaContextDTO {
  dosyaId?: number | null
  dosyaNo?: string | null
  konu: string
  alimTuru: AlimTuru
  harcamaBirimi: string | null
  kalemSayisi: number
  firmaSayisi: number
  gorevliAtandi: boolean
  fiyatlarGirildi: boolean
  kazananBelirli: boolean
  teslimAlanAtandi: boolean
  kabulKomisyonuVar: boolean
  faturaVar: boolean
}

export interface SnapshotDTO {
  belgeKey: string
  version: number
  savedAt: string // ISO yyyy-mm-dd
}

export type SnapshotMap = Record<string, SnapshotDTO | undefined>

export type Need =
  | { kind: 'data'; id: DataId; sev: Severity }
  | { kind: 'doc'; key: string; label: string; sev: Severity }

export interface DocNode {
  key: string
  templateId?: string
  routeKey?: string
  snapshotAliases?: string[]
  title: string
  hint: string
  stage: 1 | 2 | 3 | 4
  xp: number
  uygunluk: Partial<Record<AlimTuru, Uygunluk>>
  forbiddenReason?: string
  needs: Need[]
}

export interface DataMetaEntry {
  id: DataId
  label: string
  field: keyof DosyaContextDTO
  inputType: 'number' | 'text' | 'boolean'
  checkType: 'gt0' | 'nonEmpty' | 'truthy'
  defaultValue: number | string | boolean
  placeholder?: string
  hint?: string
}

export interface StageConfig {
  step: 1 | 2 | 3 | 4
  label: string
  fullLabel: string
  routeKey: string
}

export interface LevelDefinition {
  level: number
  minXp: number
  title: string
}

export interface LevelStatusInfo {
  level: number
  title: string
  xp: number
  currentLevelMinXp: number
  nextLevelMinXp: number | null
  nextLevelTitle: string | null
  progressPct: number
}

export type AchievementRule =
  | { type: 'minSaved'; count: number }
  | { type: 'stageComplete'; stage: 1 | 2 | 3 | 4 }
  | { type: 'allMandatoryComplete' }

export interface AchievementDefinition {
  id: string
  title: string
  description: string
  rule: AchievementRule
}

export interface BelgeSurecUiTexts {
  screenTitle: string
  backButtonLabel: string
  heroEyebrow: string
  parallelHeading: string
  upcomingPrefix: string
  upcomingEmpty: string
  upcomingBlockerPrefix: string
  doneHeading: string
  doneEmpty: string
  forbiddenHeading: string
  allMandatoryDoneTitle: string
  allMandatoryDoneSubtitle: string
  drawerTitle: string
  drawerSubtitle: string
  drawerSaveLabel: string
  drawerCancelLabel: string
  buttons: {
    fillMissing: string
    createWithoutSoft: string
    createReady: string
    openDoc: string
    refreshDoc: string
    forbidden: string
  }
  badges: {
    done: string
    hardMissing: string
    softMissing: string
  }
}

interface RawBelgeSurecConfig {
  ui: BelgeSurecUiTexts
  procurementTypes: Record<AlimTuru, string>
  stages: StageConfig[]
  data: Record<DataId, DataMetaEntry>
  chronology: string[]
  levels: LevelDefinition[]
  achievements: AchievementDefinition[]
  nodes: DocNode[]
}

export const SUREC_CONFIG = rawConfig as RawBelgeSurecConfig
export const UI_TEXTS: BelgeSurecUiTexts = SUREC_CONFIG.ui
export const PROCUREMENT_TYPES: Record<AlimTuru, string> = SUREC_CONFIG.procurementTypes
export const STAGES: StageConfig[] = SUREC_CONFIG.stages
export const DATA_META: Record<DataId, DataMetaEntry> = SUREC_CONFIG.data
export const NODES: DocNode[] = SUREC_CONFIG.nodes
export const CHRONOLOGY: string[] = SUREC_CONFIG.chronology
export const LEVELS: LevelDefinition[] = [...SUREC_CONFIG.levels].sort((a, b) => a.minXp - b.minXp)
export const ACHIEVEMENTS: AchievementDefinition[] = SUREC_CONFIG.achievements

function buildDataCheckTest(meta: DataMetaEntry): (c: DosyaContextDTO) => boolean {
  const field = meta.field
  if (meta.checkType === 'gt0') {
    return (c) => Number(c[field] ?? 0) > 0
  }
  if (meta.checkType === 'nonEmpty') {
    return (c) => Boolean(String(c[field] ?? '').trim())
  }
  return (c) => Boolean(c[field])
}

export const DATA_CHECKS: Record<DataId, { label: string; test: (c: DosyaContextDTO) => boolean }> =
  (Object.keys(DATA_META) as DataId[]).reduce(
    (acc, id) => {
      const meta = DATA_META[id]
      acc[id] = {
        label: meta.label,
        test: buildDataCheckTest(meta)
      }
      return acc
    },
    {} as Record<DataId, { label: string; test: (c: DosyaContextDTO) => boolean }>
  )

const NODE_MAP = new Map<string, DocNode>(NODES.map((n) => [n.key, n]))

export const uygunlukOf = (n: DocNode, t: AlimTuru): Uygunluk => n.uygunluk[t] ?? 'zorunlu'

const isActive = (key: string, t: AlimTuru): boolean => {
  const n = NODE_MAP.get(key)
  return Boolean(n && uygunlukOf(n, t) !== 'yok' && uygunlukOf(n, t) !== 'yasakli')
}

export function normalizeDocToken(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .replace(/\.html$/i, '')
    .replace(/[_\s]+/g, '-')
}

function findNodeSnapshot(node: DocNode, snaps: SnapshotMap): SnapshotDTO | undefined {
  const candidates = [node.key, ...(node.snapshotAliases || [])]
  for (const cand of candidates) {
    const direct = snaps[cand]
    if (direct) return direct
    const norm = normalizeDocToken(cand)
    if (norm && snaps[norm]) return snaps[norm]
  }
  return undefined
}

function hasAnySnapshotForKey(key: string, snaps: SnapshotMap): SnapshotDTO | undefined {
  const node = NODE_MAP.get(key)
  if (node) return findNodeSnapshot(node, snaps)
  return snaps[key] ?? snaps[normalizeDocToken(key)]
}

/** Bağlam üzerinde güvenli alan güncellemesi uygular. */
export function applyPatch(ctx: DosyaContextDTO, patch: Partial<DosyaContextDTO>): DosyaContextDTO {
  const next: DosyaContextDTO = { ...ctx, ...patch }

  if (patch.kalemSayisi !== undefined) {
    next.kalemSayisi = Math.max(0, Math.floor(Number(patch.kalemSayisi) || 0))
  }
  if (patch.firmaSayisi !== undefined) {
    next.firmaSayisi = Math.max(0, Math.floor(Number(patch.firmaSayisi) || 0))
  }
  if (patch.harcamaBirimi !== undefined) {
    const trimmed = String(patch.harcamaBirimi ?? '').trim()
    next.harcamaBirimi = trimmed ? trimmed : null
  }
  return next
}

/** Kahn topolojik sıralama — yalnızca aktif hard doc kenarları üzerinden. */
export function topoOrder(t: AlimTuru): { order: string[]; cycle: string[] } {
  const nodes = NODES.filter((n) => uygunlukOf(n, t) !== 'yok')
  const indeg = new Map<string, number>()
  const out = new Map<string, string[]>()

  nodes.forEach((n) => {
    indeg.set(n.key, 0)
    out.set(n.key, [])
  })

  nodes.forEach((n) =>
    n.needs.forEach((nd) => {
      if (nd.kind === 'doc' && nd.sev === 'hard' && indeg.has(nd.key)) {
        const depNode = NODE_MAP.get(nd.key)
        if (!depNode || uygunlukOf(depNode, t) === 'yok') return
        indeg.set(n.key, (indeg.get(n.key) ?? 0) + 1)
        out.get(nd.key)!.push(n.key)
      }
    })
  )

  const idx = (k: string): number => NODES.findIndex((n) => n.key === k)
  const ready = nodes.filter((n) => indeg.get(n.key) === 0).map((n) => n.key)
  const order: string[] = []

  while (ready.length) {
    ready.sort((a, b) => idx(a) - idx(b))
    const k = ready.shift()!
    order.push(k)
    out.get(k)!.forEach((nx) => {
      indeg.set(nx, (indeg.get(nx) ?? 0) - 1)
      if (indeg.get(nx) === 0) ready.push(nx)
    })
  }

  return {
    order,
    cycle: nodes.filter((n) => !order.includes(n.key)).map((n) => n.key)
  }
}

export interface MissingNeed {
  need: Need
  label: string
}

export interface DocEval {
  node: DocNode
  uyg: Uygunluk
  status: DocStatus
  order: number
  hardMissing: MissingNeed[]
  softMissing: MissingNeed[]
  rootBlockers: string[]
  stale: boolean
  snapshot?: SnapshotDTO
}

export function evaluateAll(ctx: DosyaContextDTO, snaps: SnapshotMap): DocEval[] {
  const t = ctx.alimTuru
  const { order } = topoOrder(t)
  const result: DocEval[] = []

  order.forEach((key, i) => {
    const node = NODE_MAP.get(key)!
    const uyg = uygunlukOf(node, t)
    const snapshot = findNodeSnapshot(node, snaps)

    if (uyg === 'yasakli') {
      result.push({
        node,
        uyg,
        status: 'forbidden',
        order: i,
        hardMissing: [],
        softMissing: [],
        rootBlockers: [],
        stale: false,
        snapshot
      })
      return
    }

    const hardMissing: MissingNeed[] = []
    const softMissing: MissingNeed[] = []
    const rootBlockers: string[] = []
    let stale = false

    node.needs.forEach((nd) => {
      let ok: boolean
      let label: string
      if (nd.kind === 'data') {
        const checker = DATA_CHECKS[nd.id]
        ok = checker ? checker.test(ctx) : true
        label = checker ? checker.label : nd.id
      } else {
        label = nd.label
        if (!isActive(nd.key, t)) return // Bu alım türünde yok → şart sayılmaz
        const dep = hasAnySnapshotForKey(nd.key, snaps)
        ok = Boolean(dep)
        if (ok && snapshot && dep && dep.savedAt > snapshot.savedAt) {
          stale = true
        }
        if (!ok && nd.sev === 'hard') rootBlockers.push(nd.key)
      }
      if (!ok) {
        ;(nd.sev === 'hard' ? hardMissing : softMissing).push({ need: nd, label })
      }
    })

    if (snapshot && hardMissing.length) stale = true

    const status: DocStatus = snapshot
      ? 'saved'
      : hardMissing.length
        ? 'locked'
        : softMissing.length
          ? 'warning'
          : 'available'

    result.push({
      node,
      uyg,
      status,
      order: i,
      hardMissing,
      softMissing,
      rootBlockers,
      stale,
      snapshot
    })
  })

  return result
}

/** Kaydedilmemiş, yasaklı olmayan ve engelleyen belgesi kalmamış sıradaki belgeler */
export function actionableDocs(evals: DocEval[]): DocEval[] {
  return evals
    .filter((e) => e.status !== 'saved' && e.status !== 'forbidden' && e.rootBlockers.length === 0)
    .sort((a, b) => Number(a.uyg !== 'zorunlu') - Number(b.uyg !== 'zorunlu') || a.order - b.order)
}

/** Bu belge değişirse yeniden gözden geçirilmesi gereken belgeler (ters kenarlarda BFS). */
export function downstream(key: string, t: AlimTuru): string[] {
  const seen = new Set<string>()
  const queue = [key]
  while (queue.length) {
    const cur = queue.shift()!
    NODES.forEach((n) => {
      if (
        !seen.has(n.key) &&
        isActive(n.key, t) &&
        n.needs.some((nd) => nd.kind === 'doc' && nd.key === cur)
      ) {
        seen.add(n.key)
        queue.push(n.key)
      }
    })
  }
  return [...seen]
}

export interface ChronologyIssue {
  earlier: string
  later: string
}

export function chronologyIssues(snaps: SnapshotMap): ChronologyIssue[] {
  const saved = CHRONOLOGY.filter((k) => Boolean(hasAnySnapshotForKey(k, snaps)))
  const issues: ChronologyIssue[] = []
  for (let i = 0; i < saved.length - 1; i++) {
    const left = hasAnySnapshotForKey(saved[i], snaps)
    const right = hasAnySnapshotForKey(saved[i + 1], snaps)
    if (left && right && left.savedAt > right.savedAt) {
      issues.push({ earlier: saved[i], later: saved[i + 1] })
    }
  }
  return issues
}

export const xpOf = (key: string): number => NODE_MAP.get(key)?.xp ?? 0

export const titleOf = (key: string): string => NODE_MAP.get(key)?.title ?? key

export function totalXp(evals: DocEval[]): number {
  return evals.reduce((sum, e) => (e.status === 'saved' ? sum + (e.node.xp || 0) : sum), 0)
}

export function levelInfo(xp: number): LevelStatusInfo {
  const safeLevels = LEVELS.length > 0 ? LEVELS : [{ level: 1, minXp: 0, title: 'Başlangıç' }]
  let currentIdx = 0
  for (let i = 0; i < safeLevels.length; i++) {
    if (xp >= safeLevels[i].minXp) currentIdx = i
  }
  const current = safeLevels[currentIdx]
  const next = safeLevels[currentIdx + 1] ?? null
  const progressPct = next
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((xp - current.minXp) / Math.max(1, next.minXp - current.minXp)) * 100)
        )
      )
    : 100

  return {
    level: current.level,
    title: current.title,
    xp,
    currentLevelMinXp: current.minXp,
    nextLevelMinXp: next ? next.minXp : null,
    nextLevelTitle: next ? next.title : null,
    progressPct
  }
}

export function unlockedAchievements(evals: DocEval[]): AchievementDefinition[] {
  const savedCount = evals.filter((e) => e.status === 'saved').length
  const mandatory = evals.filter((e) => e.uyg === 'zorunlu' && e.status !== 'forbidden')

  return ACHIEVEMENTS.filter((ach) => {
    switch (ach.rule.type) {
      case 'minSaved':
        return savedCount >= ach.rule.count
      case 'stageComplete': {
        const targetStage = ach.rule.stage
        const stageMandatory = mandatory.filter((e) => e.node.stage === targetStage)
        return stageMandatory.length > 0 && stageMandatory.every((e) => e.status === 'saved')
      }
      case 'allMandatoryComplete':
        return mandatory.length > 0 && mandatory.every((e) => e.status === 'saved')
      default:
        return false
    }
  })
}

export interface ConfigValidationIssue {
  code: string
  message: string
}

export function validateConfig(): ConfigValidationIssue[] {
  const issues: ConfigValidationIssue[] = []
  const seenKeys = new Set<string>()
  const dataIds = new Set(Object.keys(DATA_META))

  NODES.forEach((node) => {
    if (!node.key) {
      issues.push({ code: 'EMPTY_KEY', message: 'Boş belge anahtarı tanımlı.' })
      return
    }
    if (seenKeys.has(node.key)) {
      issues.push({ code: 'DUP_KEY', message: `Mükerrer belge anahtarı: ${node.key}` })
    }
    seenKeys.add(node.key)
  })

  NODES.forEach((node) => {
    node.needs.forEach((nd) => {
      if (nd.kind === 'data' && !dataIds.has(nd.id)) {
        issues.push({
          code: 'UNKNOWN_DATA',
          message: `"${node.key}" bilinmeyen veri alanı referansı içeriyor: ${nd.id}`
        })
      }
      if (nd.kind === 'doc' && !NODE_MAP.has(nd.key)) {
        issues.push({
          code: 'UNKNOWN_DOC',
          message: `"${node.key}" bilinmeyen belge bağımlılığı içeriyor: ${nd.key}`
        })
      }
    })
  })

  CHRONOLOGY.forEach((key) => {
    if (!NODE_MAP.has(key)) {
      issues.push({
        code: 'UNKNOWN_CHRONOLOGY',
        message: `Kronoloji zincirinde bilinmeyen belge: ${key}`
      })
    }
  })
  ;(Object.keys(PROCUREMENT_TYPES) as AlimTuru[]).forEach((tur) => {
    const { cycle } = topoOrder(tur)
    if (cycle.length > 0) {
      issues.push({
        code: 'CYCLE',
        message: `${PROCUREMENT_TYPES[tur]} akışında döngü tespit edildi: ${cycle.join(', ')}`
      })
    }
  })

  return issues
}
