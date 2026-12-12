#!/usr/bin/env node
/**
 * TEMİN 360 — Aşama 1: Salt Okunur Etki & Bağımlılık Envanter Scripti
 *
 * Kullanım:
 *   node --experimental-strip-types scripts/inventory-impact.ts
 *
 * Çıktılar:
 *   - docs/impact-inventory.json
 *   - docs/impact-inventory.md
 *
 * Bu script yalnızca okuma ve analiz yapar; üretim kodunu değiştirmez.
 */

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type * as TsNamespace from 'typescript'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')

const loadTypescript = (): typeof TsNamespace => {
  const candidates = [
    path.join(REPO_ROOT, 'package.json'),
    path.join(REPO_ROOT, 'apps/temin360-desktop/package.json'),
    path.join(REPO_ROOT, 'packages/document-templates/package.json')
  ]
  for (const pkgPath of candidates) {
    try {
      return createRequire(pkgPath)('typescript') as typeof TsNamespace
    } catch {
      // try next workspace root
    }
  }
  throw new Error('typescript paketi workspace içinde bulunamadı.')
}

const ts = loadTypescript()

type ItemField =
  | 'kalem_adi'
  | 'aciklama'
  | 'miktar'
  | 'birim'
  | 'kdv'
  | 'tasinir_kodu'
  | 'okas'
  | 'poz_kodu'
  | 'sira'

const ALL_ITEM_FIELDS: ItemField[] = [
  'kalem_adi',
  'aciklama',
  'miktar',
  'birim',
  'kdv',
  'tasinir_kodu',
  'okas',
  'poz_kodu',
  'sira'
]

/** Gerçek SQLite DATA_TeminKalem sütunu -> canonical ItemField eşlemesi */
const DB_COLUMN_TO_ITEM_FIELD: Record<string, ItemField> = {
  kalem_adi: 'kalem_adi',
  malzeme_adi: 'kalem_adi',
  aciklama: 'aciklama',
  poz_tanimi: 'aciklama',
  ozelligi: 'aciklama',
  miktar: 'miktar',
  birim: 'birim',
  olcu_birimi: 'birim',
  kdv_orani: 'kdv',
  kdv: 'kdv',
  tasinir_kodu: 'tasinir_kodu',
  okas_kodu: 'okas',
  okas: 'okas',
  poz_no: 'poz_kodu',
  poz_kodu: 'poz_kodu',
  sira_no: 'sira',
  sira: 'sira'
}

/** Şablon altEslestirme anahtarı -> canonical ItemField eşlemesi */
const TEMPLATE_KEY_TO_ITEM_FIELD: Record<string, ItemField> = {
  malzemeAdi: 'kalem_adi',
  kalemAdi: 'kalem_adi',
  imalatAdi: 'kalem_adi',
  hizmetAdi: 'kalem_adi',
  danismanlikKonusu: 'kalem_adi',
  ozelligi: 'aciklama',
  aciklama: 'aciklama',
  teknikTarifi: 'aciklama',
  miktar: 'miktar',
  birimi: 'birim',
  birim: 'birim',
  olcuBirimi: 'birim',
  kdvOrani: 'kdv',
  kodu: 'tasinir_kodu',
  tasinirKodu: 'tasinir_kodu',
  okasKodu: 'okas',
  pozNo: 'poz_kodu',
  siraNo: 'sira'
}

interface ParsedMappingRule {
  fieldKey: string
  tablo?: string
  sutun?: string
  iliskiliTablo?: string
  iliskiliSutun?: string
  iliskiliId?: string
  altEslestirme?: Record<string, string>
  deger?: string
  rawHasDynamicExpr?: boolean
}

interface RegistryTemplateMeta {
  registryKey: string
  id: string
  title: string
  category: string
  categoryLabel: string
  dataMappingVar?: string
  supportsKalemListesi?: boolean
  supportsFirmaListesi?: boolean
}

interface TemplateInventoryItem {
  templateKey: string
  registryKey: string | null
  ad: string
  category: string | null
  mappingFile: string
  mappingExportName: string
  inTemplateRegistry: boolean
  isAncillary: boolean
  tables: string[]
  usesDataTeminKalemInMapping: boolean
  usesDataTeminKalemWildcard: boolean
  usesDataTeminKalemTeklif: boolean
  usesDataTeminFirma: boolean
  usesCostDerivedFieldsFromDosya: string[]
  kalemScope: 'dossier-items' | 'single-item' | 'none' | 'uncertain'
  explicitKalemColumns: string[]
  mappedItemFields: ItemField[]
  implicitWildcardItemFields: ItemField[]
  templateTsxReferencesKalem: boolean
  templateTsxKalemEvidence: string[]
  supportsKalemListesiFlag: boolean | null
  uncertainties: string[]
}

interface KalemWritePath {
  id: string
  category:
    | 'single-edit'
    | 'delete'
    | 'bulk-delete'
    | 'excel-inline-edit'
    | 'excel-import'
    | 'catalog-sync'
    | 'reorder'
    | 'create-single'
    | 'create-library-bulk'
    | 'create-batch'
    | 'ihtiyac-raporu-link'
    | 'external-import'
    | 'clone-dossier'
    | 'seed-demo'
    | 'archive-copy'
    | 'other'
  file: string
  line: number
  functionName: string
  sqlOperation: 'INSERT' | 'UPDATE' | 'DELETE'
  ipcChannel: string
  touchesTeklifTable: boolean
  checksSnapshot: boolean
  writtenDbColumns: string[]
  mappedItemFields: ItemField[]
  extraDbColumns: string[]
  sqlSnippet: string
  notes?: string
}

interface FieldMappingRow {
  itemField: ItemField
  dbColumns: string[]
  templateAliases: string[]
  dependentTemplatesExplicit: string[]
  dependentTemplatesWildcard: string[]
  writePaths: string[]
  notes: string
}

interface UncertaintyItem {
  category: 'template' | 'mapping' | 'write-path' | 'schema' | 'resolver'
  subject: string
  detail: string
  source?: string
}

function toPosixRelative(absPath: string): string {
  return path.relative(REPO_ROOT, absPath).split(path.sep).join('/')
}

function walkFiles(dir: string, exts: string[]): string[] {
  const results: string[] = []
  if (!fs.existsSync(dir)) return results
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === 'out' ||
        entry.name === '__tests__' ||
        entry.name === '.git'
      ) {
        continue
      }
      results.push(...walkFiles(full, exts))
    } else if (
      exts.some((ext) => entry.name.endsWith(ext)) &&
      !entry.name.includes('.test.') &&
      !entry.name.includes('.spec.')
    ) {
      results.push(full)
    }
  }
  return results
}

function unwrapExpression(node: TsNamespace.Expression): TsNamespace.Expression {
  let curr: TsNamespace.Expression = node
  while (
    ts.isAsExpression(curr) ||
    ts.isSatisfiesExpression(curr) ||
    ts.isParenthesizedExpression(curr) ||
    ts.isTypeAssertionExpression(curr)
  ) {
    curr = curr.expression
  }
  return curr
}

function getPropertyNameText(name: TsNamespace.PropertyName): string {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text
  }
  return name.getText()
}

function getStringLiteralValue(rawNode: TsNamespace.Expression): string | undefined {
  const node = unwrapExpression(rawNode)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return 'true'
  if (node.kind === ts.SyntaxKind.FalseKeyword) return 'false'
  if (ts.isNumericLiteral(node)) return node.text
  return undefined
}

function parseMappingObjectLiteral(obj: TsNamespace.ObjectLiteralExpression): ParsedMappingRule[] {
  const rules: ParsedMappingRule[] = []
  for (const prop of obj.properties) {
    if (!ts.isPropertyAssignment(prop)) continue
    const fieldKey = getPropertyNameText(prop.name)
    const init = unwrapExpression(prop.initializer)
    if (!ts.isObjectLiteralExpression(init)) continue

    const rule: ParsedMappingRule = { fieldKey }
    for (const sub of init.properties) {
      if (!ts.isPropertyAssignment(sub)) continue
      const subKey = getPropertyNameText(sub.name)
      const val = unwrapExpression(sub.initializer)
      if (subKey === 'tablo') rule.tablo = getStringLiteralValue(val)
      else if (subKey === 'sutun') rule.sutun = getStringLiteralValue(val)
      else if (subKey === 'iliskiliTablo') rule.iliskiliTablo = getStringLiteralValue(val)
      else if (subKey === 'iliskiliSutun') rule.iliskiliSutun = getStringLiteralValue(val)
      else if (subKey === 'iliskili_id') rule.iliskiliId = getStringLiteralValue(val)
      else if (subKey === 'deger') rule.deger = getStringLiteralValue(val)
      else if (subKey === 'altEslestirme' && ts.isObjectLiteralExpression(val)) {
        const alt: Record<string, string> = {}
        for (const aProp of val.properties) {
          if (!ts.isPropertyAssignment(aProp)) continue
          const ak = getPropertyNameText(aProp.name)
          const av = getStringLiteralValue(aProp.initializer)
          if (av !== undefined) alt[ak] = av
        }
        rule.altEslestirme = alt
      }
    }
    rules.push(rule)
  }
  return rules
}

/**
 * packages/document-templates/src/registry.ts dosyasından templateRegistry ve import haritasını okur.
 */
function parseTemplateRegistry(): {
  entries: RegistryTemplateMeta[]
  mappingVarToFolder: Map<string, string>
  aliases: Record<string, string>
} {
  const registryPath = path.join(REPO_ROOT, 'packages/document-templates/src/registry.ts')
  const sourceText = fs.readFileSync(registryPath, 'utf-8')
  const sf = ts.createSourceFile(registryPath, sourceText, ts.ScriptTarget.Latest, true)

  const mappingVarToFolder = new Map<string, string>()
  const entries: RegistryTemplateMeta[] = []
  const aliases: Record<string, string> = {}

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const mod = stmt.moduleSpecifier.text
      const m = mod.match(/^\.\/templates\/([^/]+)\/data\.mapping$/)
      if (m && stmt.importClause?.namedBindings && ts.isNamedImports(stmt.importClause.namedBindings)) {
        for (const spec of stmt.importClause.namedBindings.elements) {
          mappingVarToFolder.set(spec.name.text, m[1])
        }
      }
    }

    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
        const init = unwrapExpression(decl.initializer)
        if (decl.name.text === 'templateRegistry' && ts.isObjectLiteralExpression(init)) {
          for (const prop of init.properties) {
            if (!ts.isPropertyAssignment(prop)) continue
            const propObj = unwrapExpression(prop.initializer)
            if (!ts.isObjectLiteralExpression(propObj)) continue
            const registryKey = getPropertyNameText(prop.name)
            const meta: RegistryTemplateMeta = {
              registryKey,
              id: registryKey,
              title: registryKey,
              category: '',
              categoryLabel: ''
            }
            for (const fProp of propObj.properties) {
              if (!ts.isPropertyAssignment(fProp)) continue
              const fk = getPropertyNameText(fProp.name)
              const fv = unwrapExpression(fProp.initializer)
              if (fk === 'id') meta.id = getStringLiteralValue(fv) || meta.id
              else if (fk === 'title') meta.title = getStringLiteralValue(fv) || meta.title
              else if (fk === 'category') meta.category = getStringLiteralValue(fv) || ''
              else if (fk === 'categoryLabel') meta.categoryLabel = getStringLiteralValue(fv) || ''
              else if (fk === 'dataMapping' && ts.isIdentifier(fv)) meta.dataMappingVar = fv.text
              else if (fk === 'capabilities' && ts.isObjectLiteralExpression(fv)) {
                for (const cProp of fv.properties) {
                  if (!ts.isPropertyAssignment(cProp)) continue
                  const ck = getPropertyNameText(cProp.name)
                  if (ck === 'supportsKalemListesi') {
                    meta.supportsKalemListesi = getStringLiteralValue(cProp.initializer) === 'true'
                  }
                  if (ck === 'supportsFirmaListesi') {
                    meta.supportsFirmaListesi = getStringLiteralValue(cProp.initializer) === 'true'
                  }
                }
              }
            }
            entries.push(meta)
          }
        }
        if (decl.name.text === 'REGISTRY_LOOKUP' && ts.isObjectLiteralExpression(init)) {
          for (const prop of init.properties) {
            if (!ts.isPropertyAssignment(prop)) continue
            const k = getPropertyNameText(prop.name)
            const v = getStringLiteralValue(prop.initializer)
            if (v) aliases[k] = v
          }
        }
      }
    }
  }

  return { entries, mappingVarToFolder, aliases }
}

/**
 * Bir şablon klasöründeki .tsx / .hook.ts dosyalarında DATA_TeminKalem / ihtiyaç kalemleri kullanımını tarar.
 */
function scanTemplateFolderForKalemUsage(folderPath: string): {
  referencesKalem: boolean
  evidence: string[]
} {
  const files = walkFiles(folderPath, ['.ts', '.tsx']).filter(
    (f) => !f.endsWith('data.mapping.ts') && !f.endsWith('.schema.ts')
  )
  const evidence: string[] = []
  const pattern = /\b(ihtiyacKalemleri|fiyatKalemleri|normalizeIhtiyacKalemleri|DocumentTable|kalemler)\b/

  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf-8').split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      if (pattern.test(lines[i])) {
        evidence.push(`${toPosixRelative(file)}:${i + 1}`)
        break
      }
    }
  }

  return { referencesKalem: evidence.length > 0, evidence }
}

function analyzeMappingRules(
  rules: ParsedMappingRule[],
  meta: {
    templateKey: string
    registryKey: string | null
    ad: string
    category: string | null
    mappingFile: string
    mappingExportName: string
    inTemplateRegistry: boolean
    isAncillary: boolean
    supportsKalemListesiFlag: boolean | null
    folderPath?: string
  }
): TemplateInventoryItem {
  const tablesSet = new Set<string>()
  const explicitKalemColumnsSet = new Set<string>()
  const mappedItemFieldsSet = new Set<ItemField>()
  const implicitWildcardFieldsSet = new Set<ItemField>()
  const costDerivedFieldsSet = new Set<string>()
  const uncertainties: string[] = []

  let usesDataTeminKalemInMapping = false
  let usesDataTeminKalemWildcard = false
  let usesDataTeminKalemTeklif = false
  let usesDataTeminFirma = false
  let kalemScope: TemplateInventoryItem['kalemScope'] = 'none'

  const COST_DERIVED_COLUMNS = new Set([
    'yaklasik_maliyet',
    'toplam_yaklasik_maliyet',
    'sozlesme_bedeli',
    'teklif_tutari',
    'net_odenen',
    'kdv_tutari',
    'toplam_tutar'
  ])

  for (const r of rules) {
    if (r.tablo) tablesSet.add(r.tablo)
    if (r.iliskiliTablo) tablesSet.add(r.iliskiliTablo)

    if (r.tablo === 'DATA_TeminKalemTeklif' || r.iliskiliTablo === 'DATA_TeminKalemTeklif') {
      usesDataTeminKalemTeklif = true
    }
    if (r.tablo === 'DATA_TeminFirma' || r.iliskiliTablo === 'DATA_TeminFirma') {
      usesDataTeminFirma = true
    }

    if (r.tablo === 'DATA_TeminDosyasi' && r.sutun && COST_DERIVED_COLUMNS.has(r.sutun)) {
      costDerivedFieldsSet.add(`DATA_TeminDosyasi.${r.sutun} -> ${r.fieldKey}`)
    }

    if (r.tablo === 'DATA_TeminKalem') {
      usesDataTeminKalemInMapping = true
      if (r.iliskiliId === 'temin_dosya_id' || r.iliskiliId === 'dosya_id') {
        kalemScope = 'dossier-items'
      } else if (r.iliskiliId) {
        kalemScope = 'uncertain'
        uncertainties.push(`Beklenmeyen iliskili_id değeri: "${r.iliskiliId}" (${r.fieldKey})`)
      } else {
        kalemScope = 'dossier-items'
      }

      if (r.sutun === '*') {
        usesDataTeminKalemWildcard = true
        // resolveTableArray.ts tüm standart kalem kolonlarını okur
        for (const f of ALL_ITEM_FIELDS) implicitWildcardFieldsSet.add(f)
      } else if (r.sutun) {
        explicitKalemColumnsSet.add(r.sutun)
        const mapped = DB_COLUMN_TO_ITEM_FIELD[r.sutun]
        if (mapped) mappedItemFieldsSet.add(mapped)
      }

      if (r.altEslestirme) {
        for (const [tplKey, dbCol] of Object.entries(r.altEslestirme)) {
          explicitKalemColumnsSet.add(dbCol)
          const fromDb = DB_COLUMN_TO_ITEM_FIELD[dbCol]
          const fromTpl = TEMPLATE_KEY_TO_ITEM_FIELD[tplKey]
          if (fromDb) mappedItemFieldsSet.add(fromDb)
          else if (fromTpl) mappedItemFieldsSet.add(fromTpl)
          else if (dbCol !== 'id') {
            uncertainties.push(
              `altEslestirme alanı canonical ItemField'a eşlenemedi: ${tplKey} -> ${dbCol}`
            )
          }
        }
      }
    }
  }

  // resolveTableArray.ts içinde DATA_TeminKalem + teklif birleşimi otomatik yapılır;
  // ayrıca template dosyasında teklif/kalem referansı olup olmadığını da kontrol et
  const tsxScan = meta.folderPath
    ? scanTemplateFolderForKalemUsage(meta.folderPath)
    : { referencesKalem: false, evidence: [] }

  if (!usesDataTeminKalemInMapping && tsxScan.referencesKalem) {
    kalemScope = 'uncertain'
    uncertainties.push(
      `data.mapping.ts içinde DATA_TeminKalem tanımı yok ancak şablon bileşeni kalem/tablo alanlarını referanslıyor (${tsxScan.evidence.join(', ')}); veri previewData fallback veya snapshot üzerinden geliyor olabilir.`
    )
  }

  if (!usesDataTeminKalemInMapping && costDerivedFieldsSet.size > 0) {
    uncertainties.push(
      `DATA_TeminKalem doğrudan eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı: ${Array.from(costDerivedFieldsSet).join(', ')}`
    )
  }

  if (!meta.inTemplateRegistry && !meta.isAncillary) {
    uncertainties.push(
      `Şablon klasörü ve data.mapping.ts mevcut ancak packages/document-templates/src/registry.ts (templateRegistry) içine kayıtlı değil.`
    )
  }

  return {
    templateKey: meta.templateKey,
    registryKey: meta.registryKey,
    ad: meta.ad,
    category: meta.category,
    mappingFile: meta.mappingFile,
    mappingExportName: meta.mappingExportName,
    inTemplateRegistry: meta.inTemplateRegistry,
    isAncillary: meta.isAncillary,
    tables: Array.from(tablesSet).sort(),
    usesDataTeminKalemInMapping,
    usesDataTeminKalemWildcard,
    usesDataTeminKalemTeklif,
    usesDataTeminFirma,
    usesCostDerivedFieldsFromDosya: Array.from(costDerivedFieldsSet).sort(),
    kalemScope,
    explicitKalemColumns: Array.from(explicitKalemColumnsSet).sort(),
    mappedItemFields: ALL_ITEM_FIELDS.filter((f) => mappedItemFieldsSet.has(f)),
    implicitWildcardItemFields: ALL_ITEM_FIELDS.filter((f) => implicitWildcardFieldsSet.has(f)),
    templateTsxReferencesKalem: tsxScan.referencesKalem,
    templateTsxKalemEvidence: tsxScan.evidence,
    supportsKalemListesiFlag: meta.supportsKalemListesiFlag,
    uncertainties
  }
}

function extractMappingsFromFile(
  filePath: string
): Array<{ exportName: string; rules: ParsedMappingRule[] }> {
  const text = fs.readFileSync(filePath, 'utf-8')
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true)
  const found: Array<{ exportName: string; rules: ParsedMappingRule[] }> = []

  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    const isExported = stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    if (!isExported) continue

    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
      if (decl.name.text === 'ANCILLARY_MAPPINGS') continue
      const init = unwrapExpression(decl.initializer)
      if (ts.isObjectLiteralExpression(init)) {
        const rules = parseMappingObjectLiteral(init)
        if (rules.length > 0) {
          found.push({ exportName: decl.name.text, rules })
        }
      }
    }
  }
  return found
}

function collectTemplateInventory(): {
  templates: TemplateInventoryItem[]
  uncertainties: UncertaintyItem[]
} {
  const { entries: registryEntries, mappingVarToFolder, aliases } = parseTemplateRegistry()
  const templatesDir = path.join(REPO_ROOT, 'packages/document-templates/src/templates')
  const folders = fs
    .readdirSync(templatesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== '__tests__')
    .map((d) => d.name)
    .sort()

  const templates: TemplateInventoryItem[] = []
  const uncertainties: UncertaintyItem[] = []
  const handledFolders = new Set<string>()

  // 1. Registry'de kayıtlı tüm şablonlar
  for (const reg of registryEntries) {
    const folder = reg.dataMappingVar ? mappingVarToFolder.get(reg.dataMappingVar) : undefined
    if (!folder) {
      uncertainties.push({
        category: 'template',
        subject: reg.id,
        detail: `templateRegistry girişi (${reg.registryKey}) için dataMapping klasörü tespit edilemedi.`,
        source: 'packages/document-templates/src/registry.ts'
      })
      continue
    }
    handledFolders.add(folder)
    const mappingPath = path.join(templatesDir, folder, 'data.mapping.ts')
    if (!fs.existsSync(mappingPath)) {
      uncertainties.push({
        category: 'template',
        subject: reg.id,
        detail: `Beklenen data.mapping.ts bulunamadı: ${toPosixRelative(mappingPath)}`,
        source: 'packages/document-templates/src/registry.ts'
      })
      continue
    }

    const exportsInFile = extractMappingsFromFile(mappingPath)
    const primary =
      exportsInFile.find((e) => e.exportName === 'dataMapping') || exportsInFile[0]
    if (!primary) {
      uncertainties.push({
        category: 'mapping',
        subject: reg.id,
        detail: `${toPosixRelative(mappingPath)} içinde ProcessMapping nesnesi ayrıştırılamadı.`
      })
      continue
    }

    const item = analyzeMappingRules(primary.rules, {
      templateKey: reg.id,
      registryKey: reg.registryKey,
      ad: reg.title,
      category: reg.categoryLabel || reg.category,
      mappingFile: toPosixRelative(mappingPath),
      mappingExportName: primary.exportName,
      inTemplateRegistry: true,
      isAncillary: false,
      supportsKalemListesiFlag: reg.supportsKalemListesi ?? true,
      folderPath: path.join(templatesDir, folder)
    })

    // Aynı klasörde birden fazla mapping export'u varsa (örn. hizmet/mal ayrı mapping) raporla
    if (exportsInFile.length > 1) {
      const extraExports = exportsInFile
        .filter((e) => e.exportName !== primary.exportName)
        .map((e) => e.exportName)
      item.uncertainties.push(
        `Aynı data.mapping.ts içinde ek mapping export'ları mevcut: ${extraExports.join(', ')}`
      )
    }

    // Paylaşımlı mapping notu (örn. dogrudan_temin_sonuc_onay_belgesi -> dogrudan-temin-onay-belgesi)
    if (reg.id !== folder) {
      item.uncertainties.push(
        `Şablon kimliği (${reg.id}) ile data.mapping.ts klasörü (${folder}) farklıdır; paylaşımlı mapping kullanılıyor.`
      )
    }

    templates.push(item)
  }

  // 2. Klasörde olup templateRegistry'de olmayan şablonlar
  for (const folder of folders) {
    if (handledFolders.has(folder)) continue
    const mappingPath = path.join(templatesDir, folder, 'data.mapping.ts')
    if (!fs.existsSync(mappingPath)) {
      uncertainties.push({
        category: 'template',
        subject: folder,
        detail: `Şablon klasöründe data.mapping.ts yok ve templateRegistry'de kayıtlı değil.`,
        source: toPosixRelative(path.join(templatesDir, folder))
      })
      continue
    }
    const exportsInFile = extractMappingsFromFile(mappingPath)
    const primary =
      exportsInFile.find((e) => e.exportName === 'dataMapping') || exportsInFile[0]
    if (!primary) continue

    const item = analyzeMappingRules(primary.rules, {
      templateKey: folder,
      registryKey: null,
      ad: `${folder} (templateRegistry'de kayıtlı değil)`,
      category: 'Kayıt Dışı / Yardımcı',
      mappingFile: toPosixRelative(mappingPath),
      mappingExportName: primary.exportName,
      inTemplateRegistry: false,
      isAncillary: false,
      supportsKalemListesiFlag: null,
      folderPath: path.join(templatesDir, folder)
    })
    templates.push(item)
  }

  // 3. ANCILLARY_MAPPINGS
  const ancillaryPath = path.join(
    REPO_ROOT,
    'packages/document-templates/src/constants/ancillary-mappings.ts'
  )
  if (fs.existsSync(ancillaryPath)) {
    const ancillaryExports = extractMappingsFromFile(ancillaryPath)
    const exportToCanonical: Record<string, { key: string; title: string }> = {
      TasinirIslemFisiMapping: { key: 'tasinir-islem-fisi', title: 'Taşınır İşlem Fişi (TİF)' },
      IhaleKapagiMapping: { key: 'ihale-kapagi', title: 'İhale / Dosya Kapağı' },
      KapakIciIndeksSablonuMapping: {
        key: 'kapak-ici-indeks-sablonu',
        title: 'Kapak İçi İndeks Şablonu'
      },
      KlasorSirtligi3cmMapping: { key: 'klasor-sirtligi-3cm', title: 'Klasör Sırtlığı (3 cm)' },
      KlasorSirtligi5cmMapping: { key: 'klasor-sirtligi-5cm', title: 'Klasör Sırtlığı (5 cm)' },
      KlasorSirtligi75cmMapping: {
        key: 'klasor-sirtligi-7-5cm',
        title: 'Klasör Sırtlığı (7.5 cm)'
      }
    }

    for (const exp of ancillaryExports) {
      const info = exportToCanonical[exp.exportName] || {
        key: exp.exportName,
        title: exp.exportName
      }
      const item = analyzeMappingRules(exp.rules, {
        templateKey: info.key,
        registryKey: aliases[info.key] || null,
        ad: `${info.title} (Ancillary Mapping)`,
        category: 'Yardımcı / Kapak & TİF',
        mappingFile: toPosixRelative(ancillaryPath),
        mappingExportName: exp.exportName,
        inTemplateRegistry: Boolean(aliases[info.key]),
        isAncillary: true,
        supportsKalemListesiFlag: null
      })
      if (info.key === 'tasinir-islem-fisi' && aliases['tasinir-islem-fisi']) {
        item.uncertainties.push(
          `registry.ts içinde "tasinir-islem-fisi" alias'ı "${aliases['tasinir-islem-fisi']}" şablonuna yönleniyor; ancak ancillary-mappings.ts içinde ayrı TasinirIslemFisiMapping (DATA_TeminKalem bağımlı) tanımlı.`
        )
      }
      templates.push(item)
    }
  }

  for (const t of templates) {
    for (const u of t.uncertainties) {
      uncertainties.push({
        category: 'template',
        subject: t.templateKey,
        detail: u,
        source: t.mappingFile
      })
    }
  }

  return { templates, uncertainties }
}

/**
 * AST üzerinden tüm üretim kaynak dosyalarında DATA_TeminKalem tablosuna yazan SQL ifadelerini bulur.
 */
function findEnclosingFunction(node: TsNamespace.Node): { name: string; fnNode?: TsNamespace.Node } {
  let curr: TsNamespace.Node | undefined = node.parent
  while (curr) {
    if (ts.isFunctionDeclaration(curr) && curr.name) return { name: curr.name.text, fnNode: curr }
    if (ts.isMethodDeclaration(curr) && curr.name) {
      return { name: getPropertyNameText(curr.name), fnNode: curr }
    }
    if (
      (ts.isArrowFunction(curr) || ts.isFunctionExpression(curr)) &&
      curr.parent &&
      ts.isVariableDeclaration(curr.parent) &&
      ts.isIdentifier(curr.parent.name)
    ) {
      return { name: curr.parent.name.text, fnNode: curr }
    }
    if (
      (ts.isArrowFunction(curr) || ts.isFunctionExpression(curr)) &&
      curr.parent &&
      ts.isPropertyAssignment(curr.parent)
    ) {
      return { name: getPropertyNameText(curr.parent.name), fnNode: curr }
    }
    curr = curr.parent
  }
  return { name: '<module-scope>' }
}

function parseSqlWriteColumns(sql: string, op: 'INSERT' | 'UPDATE' | 'DELETE'): string[] {
  if (op === 'INSERT') {
    const m = sql.match(/INSERT\s+(?:OR\s+\w+\s+)?INTO\s+["`]?DATA_TeminKalem["`]?\s*\(([^)]+)\)/i)
    if (!m) return []
    return m[1]
      .split(',')
      .map((s) => s.trim().replace(/["`]/g, ''))
      .filter(Boolean)
  }
  if (op === 'UPDATE') {
    const m = sql.match(/UPDATE\s+["`]?DATA_TeminKalem["`]?\s+SET\s+([\s\S]+?)(?:\bWHERE\b|$)/i)
    if (!m) return []
    const cols: string[] = []
    const regex = /([a-zA-Z_][a-zA-Z0-9_]*)\s*=/g
    let match: RegExpExecArray | null
    while ((match = regex.exec(m[1])) !== null) {
      const col = match[1]
      if (col !== 'updated_at') cols.push(col)
    }
    return Array.from(new Set(cols))
  }
  return []
}

function classifyWritePath(
  relFile: string,
  fnName: string,
  op: 'INSERT' | 'UPDATE' | 'DELETE',
  cols: string[]
): KalemWritePath['category'] {
  if (relFile.includes('seed')) return 'seed-demo'
  if (relFile.includes('archive.ts')) return 'archive-copy'
  if (relFile.includes('hariciAktarimService')) return 'external-import'
  if (relFile.includes('linkManager')) return 'ihtiyac-raporu-link'
  if (relFile.includes('cloneDosya')) return 'clone-dossier'
  if (fnName === 'handleSaveEdit') return 'single-edit'
  if (fnName === 'handleDeleteItem') return 'delete'
  if (fnName === 'handleDeleteSelected') return 'bulk-delete'
  if (fnName === 'handleSaveAllExcelRows') return 'excel-inline-edit'
  if (fnName === 'handleExcelImport') return 'excel-import'
  if (fnName === 'handleSyncItemFromLibrary' || fnName === 'handleApplyKatalogUpdates') {
    return 'catalog-sync'
  }
  if (fnName === 'handleReorderItems' || fnName === 'handleMoveItem' || (op === 'UPDATE' && cols.length === 1 && cols[0] === 'sira_no')) {
    return 'reorder'
  }
  if (fnName === 'handleAddItem') return 'create-single'
  if (fnName === 'handleAddSelected') return 'create-library-bulk'
  if (fnName === 'handleBatchInsertItems') return 'create-batch'
  return 'other'
}

function collectKalemWritePaths(): {
  writePaths: KalemWritePath[]
  uncertainties: UncertaintyItem[]
} {
  const roots = [
    path.join(REPO_ROOT, 'apps/temin360-desktop/src'),
    path.join(REPO_ROOT, 'packages')
  ]
  const files = roots.flatMap((r) => walkFiles(r, ['.ts', '.tsx']))
  const writePaths: KalemWritePath[] = []
  const uncertainties: UncertaintyItem[] = []
  let seq = 1

  const SQL_WRITE_REGEX =
    /\b(INSERT(?:\s+OR\s+\w+)?\s+INTO|UPDATE|DELETE\s+FROM)\s+["`]?DATA_TeminKalem\b/i

  for (const file of files) {
    const rel = toPosixRelative(file)
    const content = fs.readFileSync(file, 'utf-8')
    if (!content.includes('DATA_TeminKalem')) continue

    const sf = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true)

    const visit = (node: TsNamespace.Node) => {
      let literalText: string | null = null
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        literalText = node.text
      } else if (ts.isTemplateExpression(node)) {
        literalText = node.getText(sf)
      }

      if (literalText && SQL_WRITE_REGEX.test(literalText)) {
        const opMatch = literalText.match(/\b(INSERT|UPDATE|DELETE)\b/i)
        const op = (opMatch ? opMatch[1].toUpperCase() : 'UPDATE') as 'INSERT' | 'UPDATE' | 'DELETE'
        const pos = sf.getLineAndCharacterOfPosition(node.getStart(sf))
        const line = pos.line + 1
        const enclosing = findEnclosingFunction(node)
        const fnName = enclosing.name
        const writtenCols = parseSqlWriteColumns(literalText, op)

        const mappedFieldsSet = new Set<ItemField>()
        const extraCols: string[] = []
        for (const col of writtenCols) {
          if (col === 'temin_dosya_id' || col === 'dosya_id' || col === 'created_at') continue
          const f = DB_COLUMN_TO_ITEM_FIELD[col]
          if (f) mappedFieldsSet.add(f)
          else extraCols.push(col)
        }

        // Çevre fonksiyon bağlamında IPC kanalı, teklif silme ve snapshot kontrolü ara
        const ctxBlock = enclosing.fnNode ? enclosing.fnNode.getText(sf) : content

        let ipcChannel = 'unknown'
        if (ctxBlock.includes('db:transaction') || ctxBlock.includes('dbClient.transaction')) {
          ipcChannel = ctxBlock.includes('dbClient.transaction')
            ? 'dbClient.transaction'
            : 'db:transaction'
        } else if (ctxBlock.includes('db:run') || ctxBlock.includes('runSql(')) {
          ipcChannel = 'db:run'
        } else if (rel.startsWith('apps/temin360-desktop/src/main/')) {
          ipcChannel = 'main-sqlite-direct'
        }

        const touchesTeklifTable = ctxBlock.includes('DATA_TeminKalemTeklif')
        const checksSnapshot =
          ctxBlock.includes('hasSnapshots') || ctxBlock.includes('DATA_TeminBelgeSnapshot')

        const category = classifyWritePath(rel, fnName, op, writtenCols)
        const snippet = literalText.replace(/\s+/g, ' ').trim().slice(0, 180)

        let notes: string | undefined
        if (category === 'single-edit') {
          notes =
            'Mevcut koruma yalnızca kalem_adi değişikliğinde ve hasSnapshots=true iken confirm() gösterir; miktar/birim/kdv/aciklama değişikliklerinde uyarı yoktur. Ayrıca tasinir_kodu/okas_kodu/poz_no bu formdan düzenlenmez.'
        } else if (category === 'bulk-delete' && rel.includes('IhtiyacListesiTab.tsx')) {
          notes =
            'Dosyalar ekranındaki ikincil toplu silme yolu; temin_dosya_id filtresi ve açık DATA_TeminKalemTeklif silmesi olmadan döngüde DELETE yapar (FK CASCADE bağımlı).'
        } else if (category === 'excel-import') {
          notes = 'Döngü içinde satır satır db:run INSERT yapar; transaction kullanmaz ve items:changed olayı yayınlamaz.'
        } else if (category === 'catalog-sync' && fnName === 'handleApplyKatalogUpdates') {
          notes = 'Döngü içinde satır satır db:run UPDATE yapar; toplu transaction kullanmaz.'
        } else if (category === 'other') {
          uncertainties.push({
            category: 'write-path',
            subject: `${rel}:${line}`,
            detail: `Sınıflandırılamayan DATA_TeminKalem yazma yolu (${op} / ${fnName}).`,
            source: `${rel}:${line}`
          })
        }

        writePaths.push({
          id: `WP-${String(seq++).padStart(2, '0')}`,
          category,
          file: rel,
          line,
          functionName: fnName,
          sqlOperation: op,
          ipcChannel,
          touchesTeklifTable,
          checksSnapshot,
          writtenDbColumns: writtenCols,
          mappedItemFields: ALL_ITEM_FIELDS.filter((f) => mappedFieldsSet.has(f)),
          extraDbColumns: extraCols,
          sqlSnippet: snippet,
          notes
        })
      }

      ts.forEachChild(node, visit)
    }

    visit(sf)
  }

  // archive.ts tablo listesi üzerinden dinamik INSERT yapıyor — ayrıca belirtelim
  const archiveFile = path.join(REPO_ROOT, 'apps/temin360-desktop/src/main/archive.ts')
  if (fs.existsSync(archiveFile)) {
    const archiveLines = fs.readFileSync(archiveFile, 'utf-8').split(/\r?\n/)
    const idx = archiveLines.findIndex((l) => l.includes("'DATA_TeminKalem'"))
    if (idx >= 0) {
      writePaths.push({
        id: `WP-${String(seq++).padStart(2, '0')}`,
        category: 'archive-copy',
        file: toPosixRelative(archiveFile),
        line: idx + 1,
        functionName: 'archiveDossiers (dynamic table copy)',
        sqlOperation: 'INSERT',
        ipcChannel: 'main-sqlite-direct',
        touchesTeklifTable: true,
        checksSnapshot: false,
        writtenDbColumns: ['* (dinamik tablo kopyalama)'],
        mappedItemFields: [...ALL_ITEM_FIELDS],
        extraDbColumns: [],
        sqlSnippet: "relatedTables = [..., 'DATA_TeminKalem', ...] -> archiveDb INSERT",
        notes: 'Aktif çalışma veritabanına değil, yeni oluşturulan arşiv SQLite dosyasına kopyalar (gateway kapsamı dışı aday).'
      })
    }
  }

  return { writePaths, uncertainties }
}

function buildFieldMatrix(
  templates: TemplateInventoryItem[],
  writePaths: KalemWritePath[]
): FieldMappingRow[] {
  const dbColsByField: Record<ItemField, string[]> = {
    kalem_adi: ['kalem_adi'],
    aciklama: ['aciklama', 'poz_tanimi'],
    miktar: ['miktar'],
    birim: ['birim', 'olcu_birimi'],
    kdv: ['kdv_orani'],
    tasinir_kodu: ['tasinir_kodu'],
    okas: ['okas_kodu'],
    poz_kodu: ['poz_no'],
    sira: ['sira_no']
  }

  const tplAliasesByField: Record<ItemField, string[]> = {
    kalem_adi: ['malzemeAdi', 'kalemAdi', 'imalatAdi', 'hizmetAdi', 'danismanlikKonusu'],
    aciklama: ['ozelligi', 'aciklama', 'teknikTarifi'],
    miktar: ['miktar'],
    birim: ['birimi', 'birim', 'olcuBirimi'],
    kdv: ['kdvOrani'],
    tasinir_kodu: ['kodu', 'tasinirKodu'],
    okas: ['okasKodu'],
    poz_kodu: ['kodu', 'pozNo'],
    sira: ['siraNo']
  }

  const fieldNotes: Record<ItemField, string> = {
    kalem_adi: 'Tüm kalem listesi ve teklif/kabul belgelerinde görünür; mevcut handleSaveEdit yalnız bu alan için uyarı verir.',
    aciklama: 'Teknik şartname ve kalem özellik sütunlarında görünür; Yapım işlerinde poz_tanimi ile birleşir.',
    miktar: 'Yaklaşık maliyet, teklif toplamları, sipariş, sözleşme, muayene/kabul ve ödeme tutarlarını doğrudan etkiler.',
    birim: 'Ölçü birimi değişimi teklif birim fiyatı ve miktar yorumunu geçersiz kılar.',
    kdv: 'KDV dahil/hariç maliyet ve fatura/ödeme hesaplarını etkiler (bazı belgelerde sütun olarak basılır).',
    tasinir_kodu: 'Mal alımı ihtiyaç listesi, TİF, taşınır kayıt görüşü ve stok eşleşmesinde kullanılır.',
    okas: 'DATA_TeminKalem.okas_kodu sütununda tutulur; çoğu data.mapping.ts altEslestirme içinde açıkça listelenmemiş (yalnız * wildcard üzerinden gelir).',
    poz_kodu: 'Yapım işleri kalemlerinde DATA_TeminKalem.poz_no; resolveTableArray.ts içinde kodu/pozNo olarak çözülür.',
    sira: 'DATA_TeminKalem.sira_no; DocumentTable görsel sıra numarasını 1..N indeksle üretse de ORDER BY COALESCE(sira_no, id) satır sırasını değiştirir.'
  }

  const nonDemoWrites = writePaths.filter(
    (w) => w.category !== 'seed-demo' && w.category !== 'archive-copy'
  )

  return ALL_ITEM_FIELDS.map((field) => {
    const explicitTpls = templates
      .filter((t) => t.mappedItemFields.includes(field))
      .map((t) => t.templateKey)
    const wildcardTpls = templates
      .filter(
        (t) =>
          t.usesDataTeminKalemWildcard &&
          !t.mappedItemFields.includes(field) &&
          t.implicitWildcardItemFields.includes(field)
      )
      .map((t) => t.templateKey)
    const writers = nonDemoWrites
      .filter((w) => w.mappedItemFields.includes(field) || w.sqlOperation === 'DELETE')
      .map((w) => `${w.id} (${w.functionName} @ ${w.file}:${w.line})`)

    return {
      itemField: field,
      dbColumns: dbColsByField[field],
      templateAliases: tplAliasesByField[field],
      dependentTemplatesExplicit: explicitTpls,
      dependentTemplatesWildcard: wildcardTpls,
      writePaths: writers,
      notes: fieldNotes[field]
    }
  })
}

function collectSystemUncertainties(templates: TemplateInventoryItem[]): UncertaintyItem[] {
  const defaultCapsNonKalem = templates
    .filter(
      (t) =>
        t.inTemplateRegistry &&
        !t.isAncillary &&
        t.supportsKalemListesiFlag === true &&
        !t.usesDataTeminKalemInMapping &&
        !t.templateTsxReferencesKalem
    )
    .map((t) => t.templateKey)

  const items: UncertaintyItem[] = [
    {
      category: 'schema',
      subject: 'DATA_TeminKalem ek sütunları (ItemField dışında kalanlar)',
      detail:
        'DATA_TeminKalem tablosunda ItemField (9 alan) dışında şu sütunlar vardır: tipi, barkod_id, poz_yili, poz_tanimi, poz_grubu_ref_id, olcu_birimi, yapi_sinifi, hizmet_kodu, hizmet_sinifi, sure, personel_sayisi, meslek_kodu, fiyat_donemi, gorsel_url, gorseller. Bunların etki analizine dahil edilip edilmeyeceği Aşama 2 öncesi netleştirilmelidir.',
      source: 'packages/database/src/tables/DATA_TeminKalem.ts'
    },
    {
      category: 'schema',
      subject: 'Geri alınamaz işlemlerin (Irreversible) DB kaynakları',
      detail:
        'Aşama 2 ports.ts içindeki listIrreversibles(dosyaId) için stok düşümü (DATA_TIF / DATA_TIF_Kalem / ambar tabloları), kabul tutanağı (DATA_TeminBelge / DATA_TeminBelgeSnapshot), ödeme emri ve sonuç onayı durumlarının kesin SQLite kaynak tabloları ve durum değerleri Aşama 4 adaptörü öncesi doğrulanmalıdır.',
      source: 'packages/database/src/tables/'
    },
    {
      category: 'resolver',
      subject: 'DefaultDocumentResolver + resolveFirmsAndItems dolaylı kalem/maliyet enjeksiyonu',
      detail:
        'DefaultDocumentResolver.ts data.mapping.ts üzerinde TemplateResolver çalıştırır; ancak renderer önizleme hattı (previewDataLoader -> resolveFirmsAndItems.ts) data.mapping.ts içinde DATA_TeminKalem tanımı olmasa bile dosya kalemlerini ve teklif/kazanan firma özetlerini baseData içine enjekte edebilmektedir. Bu nedenle yalnız data.mapping.ts taraması dolaylı bağımlı belgeleri eksik gösterebilir.',
      source:
        'packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts & packages/document-templates/src/previewData/resolveFirmsAndItems.ts'
    },
    {
      category: 'write-path',
      subject: 'IhtiyacListesiTab.tsx ikincil silme yolu & harici aktarım/klonlama/seed ayrımı',
      detail:
        'Dosya detayındaki IhtiyacListesiTab.tsx:199 doğrudan DELETE FROM DATA_TeminKalem çalıştırmaktadır. Ayrıca hariciAktarimService.ts, cloneDosya.ts, linkManager.ts, seedDosyalar.ts ve archive.ts de DATA_TeminKalem yazar. Aşama 3 mimari kuralında seed/archive/clone dosyalarının istisna mı olacağı yoksa gateway üzerinden mi geçeceği netleştirilmelidir.',
      source: 'apps/temin360-desktop/src/renderer/src/screens/dosyalar/tabs/IhtiyacListesiTab.tsx:199'
    },
    {
      category: 'write-path',
      subject: 'DATA_TeminKalemTeklif üzerindeki doğrudan yazma yolları',
      detail:
        'handleDeleteItem (useMalzemeListesi.ts:356) ve handleDeleteSelected (useMalzemeTablosuActions.ts:78) kalem silmeden önce DATA_TeminKalemTeklif satırlarını da siler. Aşama 3’te silme işlemi gateway üzerinden çalışırken eski teklif kayıtlarının korunması vs. FK ON DELETE CASCADE davranışı (DATA_TeminKalemTeklif.ts:28) çatışabilir; gerçek şema FK davranışı dikkatle ele alınmalıdır.',
      source: 'packages/database/src/tables/DATA_TeminKalemTeklif.ts:28'
    }
  ]

  if (defaultCapsNonKalem.length > 0) {
    items.push({
      category: 'template',
      subject: 'registry.ts DEFAULT_CAPS.supportsKalemListesi=true varsayılanı',
      detail: `${defaultCapsNonKalem.length} adet kayıtlı şablon DEFAULT_CAPS üzerinden supportsKalemListesi=true miras alıyor ancak ne data.mapping.ts ne TSX bileşeni DATA_TeminKalem kullanıyor (${defaultCapsNonKalem.join(', ')}). Aşama 2 registry.ts bu flag'e değil gerçek veri/maliyet bağımlılığına göre tanımlanmalıdır.`,
      source: 'packages/document-templates/src/registry.ts:119'
    })
  }

  return items
}

function renderMarkdown(report: {
  generatedAt: string
  summary: Record<string, number>
  templates: TemplateInventoryItem[]
  writePaths: KalemWritePath[]
  fieldMatrix: FieldMappingRow[]
  uncertainties: UncertaintyItem[]
}): string {
  const lines: string[] = []
  lines.push('# TEMİN 360 — Aşama 1: İhtiyaç Değişiklik Etki & Bağımlılık Envanter Raporu')
  lines.push('')
  lines.push(`> **Üretim:** \`node --experimental-strip-types scripts/inventory-impact.ts\` (Salt okunur statik AST envanteri)`)
  lines.push(`> **Kapsam:** Tüm belge şablonları (\`data.mapping.ts\` + \`ancillary-mappings.ts\` + \`registry.ts\`), \`DefaultDocumentResolver.ts\`, \`useMalzemeListesi.ts\`, \`MalzemeTablosu.tsx\`, \`MalzemeDosyalariPopover.tsx\` ve monorepo genelindeki tüm \`DATA_TeminKalem\` yazma yolları.`)
  lines.push('')

  lines.push('## 1. Özet Metrikler')
  lines.push('')
  lines.push('| Metrik | Değer |')
  lines.push('| --- | ---: |')
  lines.push(`| Toplam İncelenen Şablon / Mapping | ${report.summary.totalTemplates} |`)
  lines.push(`| \`templateRegistry\` Kayıtlı Şablon | ${report.summary.registeredTemplates} |`)
  lines.push(`| \`templateRegistry\` Dışı Klasör Şablonu | ${report.summary.unregisteredFolderTemplates} |`)
  lines.push(`| Yardımcı (Ancillary) Mapping | ${report.summary.ancillaryTemplates} |`)
  lines.push(`| \`data.mapping.ts\` içinde \`DATA_TeminKalem\` Kullanan Şablon | ${report.summary.templatesUsingKalemInMapping} |`)
  lines.push(`| \`DATA_TeminKalem\` Doğrudan Olmadan Maliyet/Kalem Referanslı Şablon | ${report.summary.templatesWithIndirectOrUncertainKalem} |`)
  lines.push(`| Tespit Edilen \`DATA_TeminKalem\` Yazma Yolu (Toplam) | ${report.summary.totalWritePaths} |`)
  lines.push(`| Aktif İş Akışı Yazma Yolu (Seed/Arşiv Hariç) | ${report.summary.productionWorkflowWritePaths} |`)
  lines.push(`| Toplam BELİRSİZ / Netleştirme Gerektiren Bulgu | ${report.summary.totalUncertainties} |`)
  lines.push('')

  lines.push('## 2. Şablon Bağımlılık Envanteri')
  lines.push('')
  lines.push('| templateKey | Ad | Kayıtlı | Tablolar | `DATA_TeminKalem` | Kapsam | Açık Eşlenen `ItemField` | Wildcard (`*`) | Maliyet Türevli / Not |')
  lines.push('| --- | --- | :---: | --- | :---: | --- | --- | :---: | --- |')

  for (const t of report.templates) {
    const regBadge = t.inTemplateRegistry ? 'Evet' : t.isAncillary ? 'Ancillary' : '**HAYIR**'
    const kalemBadge = t.usesDataTeminKalemInMapping
      ? 'Evet'
      : t.templateTsxReferencesKalem
        ? 'Dolaylı (TSX)'
        : 'Hayır'
    const explicitStr = t.mappedItemFields.length > 0 ? t.mappedItemFields.join(', ') : '-'
    const wildStr = t.usesDataTeminKalemWildcard ? 'Evet (`*`)' : 'Hayır'
    const notesParts: string[] = []
    if (t.usesCostDerivedFieldsFromDosya.length > 0) {
      notesParts.push(`Maliyet: ${t.usesCostDerivedFieldsFromDosya.length} alan`)
    }
    if (t.usesDataTeminFirma) notesParts.push('DATA_TeminFirma')
    if (t.usesDataTeminKalemTeklif) notesParts.push('DATA_TeminKalemTeklif')
    if (t.uncertainties.length > 0) notesParts.push(`⚠️ ${t.uncertainties.length} belirsiz`)

    lines.push(
      `| \`${t.templateKey}\` | ${t.ad} | ${regBadge} | ${t.tables.map((tb) => `\`${tb}\``).join(', ') || '-'} | ${kalemBadge} | \`${t.kalemScope}\` | ${explicitStr} | ${wildStr} | ${notesParts.join('; ') || '-'} |`
    )
  }
  lines.push('')

  lines.push('## 3. `DATA_TeminKalem` Tablosuna Yazan Tüm Kod Yolları')
  lines.push('')
  lines.push('| ID | Kategori | Dosya:Satır | Fonksiyon | SQL | Kanal | Teklif Sil/Yaz | Snapshot Kontrol | Eşlenen `ItemField` | Ek Sütunlar |')
  lines.push('| --- | --- | --- | --- | :---: | --- | :---: | :---: | --- | --- |')

  for (const w of report.writePaths) {
    const fieldsStr = w.mappedItemFields.length > 0 ? w.mappedItemFields.join(', ') : '-'
    const extraStr = w.extraDbColumns.length > 0 ? w.extraDbColumns.join(', ') : '-'
    lines.push(
      `| ${w.id} | \`${w.category}\` | \`${w.file}:${w.line}\` | \`${w.functionName}\` | \`${w.sqlOperation}\` | \`${w.ipcChannel}\` | ${w.touchesTeklifTable ? 'Evet' : 'Hayır'} | ${w.checksSnapshot ? 'Evet' : 'Hayır'} | ${fieldsStr} | ${extraStr} |`
    )
  }
  lines.push('')

  lines.push('### Yazma Yollarına İlişkin Kritik Bulgular')
  lines.push('')
  for (const w of report.writePaths.filter((x) => x.notes)) {
    lines.push(`- **${w.id} (\`${w.functionName}\` @ \`${w.file}:${w.line}\`):** ${w.notes}`)
  }
  lines.push('')

  lines.push('## 4. Alan Bazlı Eşleme Matrisi (`ItemField`)')
  lines.push('')
  lines.push('| ItemField | Gerçek DB Sütunu | Şablon Alias’ları | Açık Bağımlı Şablon Sayısı | Wildcard (`*`) Şablon Sayısı | Yazan Kod Yolu Sayısı | Açıklama |')
  lines.push('| --- | --- | --- | ---: | ---: | ---: | --- |')

  for (const f of report.fieldMatrix) {
    lines.push(
      `| \`${f.itemField}\` | ${f.dbColumns.map((c) => `\`${c}\``).join(', ')} | ${f.templateAliases.map((a) => `\`${a}\``).join(', ')} | ${f.dependentTemplatesExplicit.length} | ${f.dependentTemplatesWildcard.length} | ${f.writePaths.length} | ${f.notes} |`
    )
  }
  lines.push('')

  lines.push('## 5. `MalzemeDosyalariPopover.tsx` ve `DefaultDocumentResolver.ts` İnceleme Notları')
  lines.push('')
  lines.push(
    '- **`MalzemeDosyalariPopover.tsx`:** Salt okunurdur (`DATA_TeminKalem`, `DATA_TeminDosyasi`, `DATA_TeminKalemTeklif`, `TANIM_Birim`, `TANIM_Firma`, `DATA_TeminFirma` tablolarından yalnızca `SELECT` yapar). `DATA_TeminKalem` üzerine yazma yapmaz; çapraz dosya geçmişi ve birlikte alınan kalem analizi sunar.'
  )
  lines.push(
    '- **`DefaultDocumentResolver.ts`:** `getTemplateMapping(templateKey)` üzerinden `TemplateResolver.resolve()` çağırır. `resolveTableArray.ts` içinde `DATA_TeminKalem` için `sutun: "*"` kullanıldığında tüm satır alanları + `DATA_TeminFirma` + `DATA_TeminKalemTeklif` birleştirilir. `IhtiyacListesiResolver`, `LuzumMuzekkeresiResolver` ve `IhtiyacTalepFormuResolver` doğrudan `DefaultDocumentResolver` alt sınıflarıdır.'
  )
  lines.push(
    '- **`MalzemeTablosu.tsx`:** Kendi içinde SQL çalıştırmaz; tüm yazma işlemlerini `useMalzemeListesi.ts` (`handleSaveEdit`, `handleDeleteItem`, `handleReorderItems`, `handleMoveItem`, `handleSyncItemFromLibrary`, `handleSaveAllExcelRows`, `handleApplyKatalogUpdates`) ve `useMalzemeTablosuActions.ts` (`handleDeleteSelected`, `handleExcelImport`) üzerinden yürütür; ayrıca `IhtiyacRaporuBaglaModal` → `services/ihtiyac-raporu/linkManager.ts` yolunu tetikler.'
  )
  lines.push('')

  lines.push('## 6. BELİRSİZ (Doğrulanması / Karar Verilmesi Gerekenler)')
  lines.push('')
  lines.push(
    'Aşağıdaki maddeler statik kod analizinde kesin eşleşmeyen, çelişkili veya Aşama 2+ tasarım kararı gerektiren noktalardır; tahmin yapılmamıştır:'
  )
  lines.push('')
  for (let i = 0; i < report.uncertainties.length; i++) {
    const u = report.uncertainties[i]
    lines.push(
      `${i + 1}. **[${u.category.toUpperCase()}] \`${u.subject}\`:** ${u.detail}${u.source ? ` *(Kaynak: \`${u.source}\`)*` : ''}`
    )
  }
  lines.push('')

  return lines.join('\n')
}

function main(): void {
  const { templates, uncertainties: tplUncertainties } = collectTemplateInventory()
  const { writePaths, uncertainties: wpUncertainties } = collectKalemWritePaths()
  const fieldMatrix = buildFieldMatrix(templates, writePaths)
  const systemUncertainties = collectSystemUncertainties(templates)

  const allUncertainties = [...systemUncertainties, ...tplUncertainties, ...wpUncertainties]

  const summary = {
    totalTemplates: templates.length,
    registeredTemplates: templates.filter((t) => t.inTemplateRegistry && !t.isAncillary).length,
    unregisteredFolderTemplates: templates.filter((t) => !t.inTemplateRegistry && !t.isAncillary)
      .length,
    ancillaryTemplates: templates.filter((t) => t.isAncillary).length,
    templatesUsingKalemInMapping: templates.filter((t) => t.usesDataTeminKalemInMapping).length,
    templatesWithIndirectOrUncertainKalem: templates.filter(
      (t) =>
        !t.usesDataTeminKalemInMapping &&
        (t.templateTsxReferencesKalem || t.usesCostDerivedFieldsFromDosya.length > 0)
    ).length,
    totalWritePaths: writePaths.length,
    productionWorkflowWritePaths: writePaths.filter(
      (w) => w.category !== 'seed-demo' && w.category !== 'archive-copy'
    ).length,
    totalUncertainties: allUncertainties.length
  }

  const report = {
    generatedAt: new Date().toISOString(),
    summary,
    templates,
    writePaths,
    fieldMatrix,
    uncertainties: allUncertainties
  }

  const docsDir = path.join(REPO_ROOT, 'docs')
  fs.mkdirSync(docsDir, { recursive: true })

  const jsonPath = path.join(docsDir, 'impact-inventory.json')
  const mdPath = path.join(docsDir, 'impact-inventory.md')

  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n', 'utf-8')
  fs.writeFileSync(mdPath, renderMarkdown(report), 'utf-8')

  console.log(`[inventory-impact] Envanter üretildi:`)
  console.log(`  - ${toPosixRelative(jsonPath)}`)
  console.log(`  - ${toPosixRelative(mdPath)}`)
  console.log(`  - Şablonlar: ${summary.totalTemplates} (DATA_TeminKalem mapping: ${summary.templatesUsingKalemInMapping})`)
  console.log(`  - Yazma yolları: ${summary.totalWritePaths} (Aktif iş akışı: ${summary.productionWorkflowWritePaths})`)
  console.log(`  - BELİRSİZ bulgular: ${summary.totalUncertainties}`)
}

main()
