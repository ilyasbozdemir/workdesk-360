import {
  compareSeverityDesc,
  isProtectedDocumentStatus,
  ITEM_FIELD_LABELS_TR,
  pickHigherSeverity,
  SEVERITY_RANK,
  type BelgeRef,
  type CalculationKey,
  type ChangeKind,
  type ChangeSource,
  type ConditionalBindingKind,
  type DependencyChain,
  type DiscoveredImpactPath,
  type DossierId,
  type DossierStage,
  type ImpactEntry,
  type ImpactReport,
  type Irreversible,
  type ItemChange,
  type ItemField,
  type ItemId,
  type RecommendedAction,
  type Severity,
  type SourceChange,
  type SourceField,
  type SourceRelationContext,
  type SourceTable,
  type VerificationInfo,
} from '../models';
import {
  DEFAULT_TEMIN360_RISK_POLICY,
  RiskPolicyEvaluator,
  type RiskPolicyConfig,
} from '../policies';
import type { DependencyRegistry } from '../registry';

export interface AnalyzeImpactInput {
  readonly dossierId: DossierId;
  readonly changes?: readonly (ItemChange | SourceChange)[];
  readonly sourceChanges?: readonly SourceChange[];
  readonly relationContext?: SourceRelationContext;
  readonly registry: DependencyRegistry;
  readonly stage: DossierStage;
  readonly documents?: readonly BelgeRef[];
  readonly irreversibles?: readonly Irreversible[];
  readonly source?: ChangeSource;
  readonly analyzedAt?: string;
  /**
   * When `documents` is empty or partial, whether to also emit impacts for all
   * registered templates matched in the dependency graph (default: true when `documents`
   * is omitted/empty, false when an explicit document inventory is supplied).
   */
  readonly includeUnmaterializedTemplates?: boolean;
}

const STRUCTURAL_DEFAULT_FIELDS: readonly ItemField[] = [
  'kalem_adi',
  'aciklama',
  'miktar',
  'birim',
  'kdv',
  'tasinir_kodu',
  'okas',
  'poz_kodu',
  'sira',
];

const CALC_ORDER: Readonly<Record<CalculationKey, number>> = {
  'bid-total': 1,
  'estimated-cost': 2,
  'contract-amount': 3,
};

interface TriggerActivation {
  readonly sourceTable: SourceTable;
  readonly field: SourceField;
  readonly isItemField: boolean;
  readonly kind: ChangeKind;
  readonly itemId?: ItemId;
  readonly recordId?: string | number;
  readonly relationContext?: SourceRelationContext;
}

interface MutableImpactBucket {
  readonly id: string;
  readonly targetKind: 'document' | 'calculation';
  readonly templateKey?: string;
  readonly calcKey?: CalculationKey;
  readonly title: string;
  dependencyKind: 'direct' | 'derived';
  readonly scope: ImpactEntry['scope'];
  severity: Severity;
  readonly currentDocStatus?: BelgeRef['status'];
  readonly isProtectedDocument?: boolean;
  readonly recalc: Set<CalculationKey>;
  readonly fields: Set<ItemField>;
  readonly sourceFields: Set<SourceField>;
  readonly sourceTables: Set<SourceTable>;
  readonly affectedJsonFields: Set<string>;
  readonly changeKinds: Set<ChangeKind>;
  readonly itemIds: Set<string>;
  readonly rawItemIds: ItemId[];
  readonly chainsByPath: Map<string, DependencyChain>;
  verification: VerificationInfo;
  reasonTemplate: string;
}

/**
 * Pure, stateless, deterministic Impact Analyzer.
 * Same logical input always produces an identical ImpactReport.
 */
export class ImpactAnalyzer {
  private readonly policyEvaluator: RiskPolicyEvaluator;

  constructor(policyConfig: RiskPolicyConfig = DEFAULT_TEMIN360_RISK_POLICY) {
    this.policyEvaluator = new RiskPolicyEvaluator(policyConfig);
  }

  analyze(input: AnalyzeImpactInput): ImpactReport {
    const {
      dossierId,
      changes = [],
      sourceChanges: explicitSourceChanges = [],
      relationContext,
      registry,
      stage,
      documents = [],
      irreversibles = [],
      analyzedAt = '1970-01-01T00:00:00.000Z',
    } = input;

    const itemChanges: ItemChange[] = [];
    const inputSourceChanges: SourceChange[] = [...explicitSourceChanges];
    for (const ch of changes) {
      if (isSourceChange(ch)) {
        inputSourceChanges.push(ch);
      } else {
        itemChanges.push(ch);
      }
    }

    const effectiveSource: ChangeSource =
      input.source ?? inferPrimarySource(itemChanges, inputSourceChanges);

    const activations = extractActivations(itemChanges, inputSourceChanges);
    const changedFields = uniqueSortedFields(
      activations.filter((a) => a.isItemField).map((a) => a.field as ItemField)
    );
    const changedSourceFields = uniqueSortedSourceFields(
      activations.map((a) => a.field)
    );
    const changeKinds = uniqueSortedKinds([
      ...itemChanges.map((c) => c.kind),
      ...inputSourceChanges.map((c) => c.kind),
    ]);
    const totalInputChanges = itemChanges.length + inputSourceChanges.length;

    // Index existing active documents by normalized templateKey
    const activeDocsByTemplate = new Map<string, BelgeRef[]>();
    const unknownEntries: ImpactEntry[] = [];

    for (const doc of documents) {
      if (doc.status === 'missing') continue;
      const normKey = registry.normalizeKey(doc.templateKey);
      if (!registry.hasTemplate(normKey)) {
        if (totalInputChanges > 0) {
          unknownEntries.push(
            buildUnknownDocumentImpact(doc, changedFields, changeKinds, activations)
          );
        }
        continue;
      }
      const list = activeDocsByTemplate.get(normKey) ?? [];
      list.push(doc);
      activeDocsByTemplate.set(normKey, list);
    }

    const includeUnmaterialized =
      input.includeUnmaterializedTemplates ?? documents.length === 0;

    const buckets = new Map<string, MutableImpactBucket>();
    const graph = registry.getGraph();

    for (const activation of activations) {
      const paths = graph.traceImpactsForSourceTrigger(
        activation.sourceTable,
        activation.field,
        activation.kind
      );
      const effectiveRelCtx = activation.relationContext ?? relationContext;

      for (const path of paths) {
        const condResult = evaluateConditionalBinding(
          path.conditionalOn,
          activation.recordId,
          effectiveRelCtx
        );
        if (!condResult.matched) continue;

        const effectivePath: DiscoveredImpactPath =
          condResult.unverifiedContext && path.baseSeverity === 'invalid'
            ? { ...path, baseSeverity: 'check' }
            : path;

        if (effectivePath.targetNode.kind === 'calculation') {
          const bucketId = `calc:${effectivePath.targetNode.calcKey}`;
          upsertBucket(buckets, bucketId, effectivePath, activation, undefined);
        } else {
          const tplKey = effectivePath.targetNode.templateKey;
          const matchingDocs = activeDocsByTemplate.get(tplKey);

          if (matchingDocs && matchingDocs.length > 0) {
            for (const docRef of matchingDocs) {
              // Single-item scoped doc only matches if itemId matches (when itemId is present on both)
              if (
                effectivePath.targetNode.scope === 'single-item' &&
                docRef.itemId !== undefined &&
                activation.itemId !== undefined &&
                String(docRef.itemId) !== String(activation.itemId)
              ) {
                continue;
              }
              const docSuffix =
                docRef.documentId !== undefined
                  ? `:${String(docRef.documentId)}`
                  : docRef.itemId !== undefined
                    ? `:item_${String(docRef.itemId)}`
                    : '';
              const bucketId = `doc:${tplKey}${docSuffix}`;
              upsertBucket(buckets, bucketId, effectivePath, activation, docRef);
            }
          } else if (includeUnmaterialized) {
            const bucketId = `doc:${tplKey}`;
            upsertBucket(buckets, bucketId, effectivePath, activation, undefined);
          }
        }
      }
    }

    // Materialize buckets with contextual severity adjustments (TİF, siraNo acceptance, verification gaps)
    let materializedEntries: ImpactEntry[] = [
      ...Array.from(buckets.values()).map((b) =>
        finalizeBucket(b, irreversibles)
      ),
      ...unknownEntries,
    ];

    // Evaluate declarative Guard / Risk policy
    const riskResult = this.policyEvaluator.evaluate({
      stage,
      source: effectiveSource,
      changeKinds,
      changedFields,
      documents,
      irreversibles,
      entries: materializedEntries,
    });

    // Escalate severity to 'blocked' on substantive/protected entries when guardLevel === 'locked'
    if (riskResult.guardLevel === 'locked') {
      materializedEntries = materializedEntries.map((entry) => {
        if (
          entry.severity === 'invalid' ||
          entry.isProtectedDocument ||
          (entry.severity === 'check' && stage !== 'draft')
        ) {
          return {
            ...entry,
            severity: 'blocked',
            recommendedAction: 'amendment-or-unlock-required',
          };
        }
        return entry;
      });
    }

    // Deterministic sorting: severity DESC, targetKind ('calculation' first), id ASC
    const sortedEntries = [...materializedEntries].sort((a, b) => {
      const sevCmp = compareSeverityDesc(a.severity, b.severity);
      if (sevCmp !== 0) return sevCmp;
      if (a.targetKind !== b.targetKind) {
        return a.targetKind === 'calculation' ? -1 : 1;
      }
      return a.id.localeCompare(b.id, 'en');
    });

    const calculationImpacts = sortedEntries.filter(
      (e) => e.targetKind === 'calculation'
    );
    const documentImpacts = sortedEntries.filter(
      (e) => e.targetKind === 'document'
    );
    const finalUnknownImpacts = sortedEntries.filter(
      (e) => e.dependencyKind === 'unknown' || e.severity === 'unknown'
    );

    const recalcSet = new Set<CalculationKey>();
    for (const entry of sortedEntries) {
      for (const rc of entry.recalc) {
        recalcSet.add(rc);
      }
    }
    const requiredRecalcs = Array.from(recalcSet).sort(
      (a, b) => CALC_ORDER[a] - CALC_ORDER[b]
    );

    const maxSeverity: Severity | 'none' =
      sortedEntries.length > 0 ? sortedEntries[0]!.severity : 'none';

    return {
      dossierId,
      stage,
      source: effectiveSource,
      guardLevel: riskResult.guardLevel,
      guardReasons: riskResult.reasons,
      matchedPolicyRuleIds: riskResult.matchedRuleIds,
      maxSeverity,
      changes: [...itemChanges],
      ...(inputSourceChanges.length > 0 ? { sourceChanges: [...inputSourceChanges] } : {}),
      changedFields,
      ...(changedSourceFields.length > 0 ? { changedSourceFields } : {}),
      changeKinds,
      entries: sortedEntries,
      documentImpacts,
      calculationImpacts,
      unknownImpacts: finalUnknownImpacts,
      requiredRecalcs,
      irreversibles: [...irreversibles],
      summary: {
        totalChanges: totalInputChanges,
        totalAffectedDocuments: documentImpacts.length,
        totalAffectedCalculations: calculationImpacts.length,
        totalUnknownDocuments: finalUnknownImpacts.length,
        hasBlockedImpacts: sortedEntries.some((e) => e.severity === 'blocked'),
        hasInvalidImpacts: sortedEntries.some((e) => e.severity === 'invalid'),
        requiresRecalculation: requiredRecalcs.length > 0,
      },
      analyzedAt,
    };
  }
}

function isSourceChange(ch: ItemChange | SourceChange): ch is SourceChange {
  return 'sourceTable' in ch;
}

const ITEM_FIELD_SET: ReadonlySet<string> = new Set(STRUCTURAL_DEFAULT_FIELDS.concat(['gorsel']));

function extractActivations(
  itemChanges: readonly ItemChange[],
  sourceChanges: readonly SourceChange[]
): TriggerActivation[] {
  const activations: TriggerActivation[] = [];

  for (const ch of itemChanges) {
    if (ch.kind === 'update') {
      for (const delta of ch.fieldDeltas) {
        activations.push({
          sourceTable: 'DATA_TeminKalem',
          field: delta.field,
          isItemField: true,
          kind: 'update',
          itemId: ch.itemId,
          recordId: ch.itemId,
        });
      }
    } else if (ch.kind === 'reorder') {
      activations.push({
        sourceTable: 'DATA_TeminKalem',
        field: 'sira',
        isItemField: true,
        kind: 'reorder',
        itemId: ch.itemId,
        recordId: ch.itemId,
      });
    } else if (ch.kind === 'delete') {
      const fields = [...STRUCTURAL_DEFAULT_FIELDS];
      if (ch.snapshot?.gorsel) {
        fields.push('gorsel');
      }
      for (const f of fields) {
        activations.push({
          sourceTable: 'DATA_TeminKalem',
          field: f,
          isItemField: true,
          kind: 'delete',
          itemId: ch.itemId,
          recordId: ch.itemId,
        });
      }
    } else if (ch.kind === 'create') {
      const fields = [...STRUCTURAL_DEFAULT_FIELDS];
      if (ch.values.gorsel) {
        fields.push('gorsel');
      }
      for (const f of fields) {
        activations.push({
          sourceTable: 'DATA_TeminKalem',
          field: f,
          isItemField: true,
          kind: 'create',
          itemId: ch.values.id ?? ch.tempId,
          recordId: ch.values.id ?? ch.tempId,
        });
      }
    }
  }

  for (const sc of sourceChanges) {
    const fields =
      sc.changedFields.length > 0
        ? sc.changedFields
        : (sc.fieldDeltas?.map((d) => d.field) ?? []);
    for (const f of fields) {
      const isItem = sc.sourceTable === 'DATA_TeminKalem' && ITEM_FIELD_SET.has(f);
      activations.push({
        sourceTable: sc.sourceTable,
        field: f,
        isItemField: isItem,
        kind: sc.kind,
        itemId: sc.sourceTable === 'DATA_TeminKalem' ? sc.recordId : undefined,
        recordId: sc.recordId,
        relationContext: sc.relationContext,
      });
    }
  }

  return activations;
}

function evaluateConditionalBinding(
  conditionalOn: ConditionalBindingKind | undefined,
  recordId: string | number | undefined,
  relationContext: SourceRelationContext | undefined
): { matched: boolean; unverifiedContext: boolean } {
  if (!conditionalOn) {
    return { matched: true, unverifiedContext: false };
  }
  if (!relationContext || recordId === undefined || recordId === null) {
    return { matched: true, unverifiedContext: true };
  }

  const target = String(recordId);
  const matchesSingle = (val: number | string | null | undefined): boolean =>
    val !== undefined && val !== null && String(val) === target;
  const matchesList = (list: readonly (number | string)[] | undefined): boolean =>
    Array.isArray(list) && list.some((v) => String(v) === target);

  switch (conditionalOn) {
    case 'dossier-birim':
      return { matched: matchesSingle(relationContext.dossierBirimId), unverifiedContext: false };
    case 'birim-harcama-yetkilisi':
      return {
        matched: matchesSingle(relationContext.birimHarcamaYetkilisiId),
        unverifiedContext: false,
      };
    case 'commission-personel':
      return {
        matched: matchesList(relationContext.commissionPersonelIds),
        unverifiedContext: false,
      };
    case 'commission-def':
      return {
        matched: matchesList(relationContext.commissionDefIds),
        unverifiedContext: false,
      };
    case 'dossier-hazirlayan':
      return {
        matched: matchesSingle(relationContext.dossierHazirlayanPersonelId),
        unverifiedContext: false,
      };
    case 'dossier-talep-eden':
      return {
        matched: matchesSingle(relationContext.dossierTalepEdenPersonelId),
        unverifiedContext: false,
      };
    case 'dossier-firma':
      return {
        matched: matchesList(relationContext.dossierFirmaIds),
        unverifiedContext: false,
      };
    default:
      return { matched: true, unverifiedContext: true };
  }
}

function upsertBucket(
  buckets: Map<string, MutableImpactBucket>,
  bucketId: string,
  path: DiscoveredImpactPath,
  activation: TriggerActivation,
  docRef: BelgeRef | undefined
): void {
  const isDoc = path.targetNode.kind === 'document';
  let bucket = buckets.get(bucketId);

  if (!bucket) {
    const protectedDoc =
      docRef !== undefined &&
      (isProtectedDocumentStatus(docRef.status) || Boolean(docRef.isSigned));

    bucket = {
      id: bucketId,
      targetKind: isDoc ? 'document' : 'calculation',
      templateKey:
        path.targetNode.kind === 'document'
          ? path.targetNode.templateKey
          : undefined,
      calcKey:
        path.targetNode.kind === 'calculation'
          ? path.targetNode.calcKey
          : undefined,
      title:
        docRef?.title ??
        (path.targetNode.kind === 'document'
          ? path.targetNode.documentTitle
          : path.targetNode.label),
      dependencyKind: path.dependencyKind,
      scope:
        path.targetNode.kind === 'document'
          ? path.targetNode.scope
          : 'dossier-summary',
      severity: path.baseSeverity,
      currentDocStatus: docRef?.status ?? (isDoc ? 'missing' : undefined),
      isProtectedDocument: isDoc ? protectedDoc : undefined,
      recalc: new Set<CalculationKey>(),
      fields: new Set<ItemField>(),
      sourceFields: new Set<SourceField>(),
      sourceTables: new Set<SourceTable>(),
      affectedJsonFields: new Set<string>(),
      changeKinds: new Set<ChangeKind>(),
      itemIds: new Set<string>(),
      rawItemIds: [],
      chainsByPath: new Map<string, DependencyChain>(),
      verification: path.verification,
      reasonTemplate: path.reasonTemplate,
    };
    buckets.set(bucketId, bucket);
  } else {
    if (SEVERITY_RANK[path.baseSeverity] > SEVERITY_RANK[bucket.severity]) {
      bucket.severity = path.baseSeverity;
      bucket.reasonTemplate = path.reasonTemplate;
    }
    if (path.dependencyKind === 'derived') {
      bucket.dependencyKind = 'derived';
    }
  }

  for (const r of path.recalc) {
    bucket.recalc.add(r);
  }
  if (activation.isItemField) {
    bucket.fields.add(activation.field as ItemField);
  }
  bucket.sourceFields.add(activation.field);
  bucket.sourceTables.add(activation.sourceTable);
  if (path.affectedJsonFields) {
    for (const jf of path.affectedJsonFields) {
      bucket.affectedJsonFields.add(jf);
    }
  }
  bucket.changeKinds.add(activation.kind);
  if (activation.itemId !== undefined) {
    const key = String(activation.itemId);
    if (!bucket.itemIds.has(key)) {
      bucket.itemIds.add(key);
      bucket.rawItemIds.push(activation.itemId);
    }
  }
  const chainKey = `${path.chain.formattedPath}::${(path.affectedJsonFields ?? []).join(',')}`;
  if (!bucket.chainsByPath.has(chainKey)) {
    bucket.chainsByPath.set(chainKey, path.chain);
  }
}

function finalizeBucket(
  bucket: MutableImpactBucket,
  irreversibles: readonly Irreversible[]
): ImpactEntry {
  let effectiveSeverity = bucket.severity;

  const hasTif = irreversibles.some(
    (i) => i.kind === 'tif-approved' || i.kind === 'stock-posted'
  );
  const hasSequenceAcceptance = irreversibles.some(
    (i) => i.kind === 'acceptance-approved' && i.usesSequenceMatching !== false
  );

  // ADR-2: tasinir_kodu becomes critical/invalid if TİF or stock movement exists
  if (bucket.fields.has('tasinir_kodu') && hasTif) {
    effectiveSeverity = pickHigherSeverity(effectiveSeverity, 'invalid');
  }

  // ADR-2 & K6: sira change becomes invalid/critical when siraNo-matched acceptance exists
  if (bucket.fields.has('sira') && hasSequenceAcceptance) {
    effectiveSeverity = pickHigherSeverity(effectiveSeverity, 'invalid');
  }

  // Unverified dependency edges conservatively report 'unknown' if lower than 'invalid'
  if (
    bucket.verification.status === 'unverified' &&
    SEVERITY_RANK[effectiveSeverity] < SEVERITY_RANK.unknown
  ) {
    effectiveSeverity = 'unknown';
  }

  const triggeredByFields = uniqueSortedFields(Array.from(bucket.fields));
  const triggeredBySourceFields = uniqueSortedSourceFields(Array.from(bucket.sourceFields));
  const sourceTables = Array.from(bucket.sourceTables).sort((a, b) => a.localeCompare(b, 'en'));
  const affectedJsonFields = Array.from(bucket.affectedJsonFields).sort((a, b) =>
    a.localeCompare(b, 'en')
  );
  const triggeredByChangeKinds = uniqueSortedKinds(Array.from(bucket.changeKinds));
  const recalc = Array.from(bucket.recalc).sort(
    (a, b) => CALC_ORDER[a] - CALC_ORDER[b]
  );
  const chains = Array.from(bucket.chainsByPath.values()).sort((a, b) =>
    a.formattedPath.localeCompare(b.formattedPath, 'tr')
  );

  const recommendedAction = computeRecommendedAction(
    effectiveSeverity,
    recalc.length > 0,
    Boolean(bucket.isProtectedDocument)
  );

  const fieldLabels =
    triggeredByFields.length > 0
      ? triggeredByFields.map((f) => ITEM_FIELD_LABELS_TR[f]).join(', ')
      : triggeredBySourceFields.join(', ');
  const primaryChain = chains[0]?.formattedPath ?? bucket.title;

  const reason = bucket.reasonTemplate
    .replace('{fields}', fieldLabels || 'Kaynak')
    .replace('{document}', bucket.title)
    .replace('{chain}', primaryChain);

  return {
    id: bucket.id,
    targetKind: bucket.targetKind,
    templateKey: bucket.templateKey,
    calcKey: bucket.calcKey,
    title: bucket.title,
    dependencyKind: bucket.dependencyKind,
    scope: bucket.scope,
    severity: effectiveSeverity,
    currentDocStatus: bucket.currentDocStatus,
    isProtectedDocument: bucket.isProtectedDocument,
    recommendedAction,
    recalc,
    triggeredByFields,
    ...(triggeredBySourceFields.length > 0 ? { triggeredBySourceFields } : {}),
    ...(sourceTables.length > 0 ? { sourceTables } : {}),
    ...(affectedJsonFields.length > 0 ? { affectedJsonFields } : {}),
    triggeredByChangeKinds,
    affectedItemIds: [...bucket.rawItemIds].sort((a, b) =>
      String(a).localeCompare(String(b), 'en')
    ),
    chains,
    verification: bucket.verification,
    reason,
  };
}

function buildUnknownDocumentImpact(
  doc: BelgeRef,
  changedFields: readonly ItemField[],
  changeKinds: readonly ChangeKind[],
  activations: readonly TriggerActivation[]
): ImpactEntry {
  const seenIds = new Set<string>();
  const itemIds: ItemId[] = [];
  for (const act of activations) {
    if (act.itemId !== undefined && !seenIds.has(String(act.itemId))) {
      seenIds.add(String(act.itemId));
      itemIds.push(act.itemId);
    }
  }

  const title = doc.title ?? doc.templateKey;
  return {
    id: `doc:unknown:${doc.templateKey}`,
    targetKind: 'document',
    templateKey: doc.templateKey,
    title,
    dependencyKind: 'unknown',
    scope: 'dossier-items',
    severity: 'unknown',
    currentDocStatus: doc.status,
    isProtectedDocument:
      isProtectedDocumentStatus(doc.status) || Boolean(doc.isSigned),
    recommendedAction: 'inspect-unknown-template',
    recalc: [],
    triggeredByFields: changedFields,
    triggeredByChangeKinds: changeKinds,
    affectedItemIds: itemIds.sort((a, b) =>
      String(a).localeCompare(String(b), 'en')
    ),
    chains: [
      {
        steps: [
          {
            nodeId: `doc:unknown:${doc.templateKey}`,
            nodeKind: 'document',
            label: title,
            reference: doc.templateKey,
          },
        ],
        formattedPath: `DATA_TeminKalem.? → ${title} (Kayıtsız Şablon)`,
      },
    ],
    verification: {
      status: 'unverified',
      evidence: [],
      note: 'Şablon DependencyRegistry içinde tanımlı olmadığı için temkinli kural gereği unknown olarak işaretlendi.',
    },
    reason: `'${title}' (${doc.templateKey}) bağımlılık sicilinde tanımlı değil; kalem değişikliğinden etkilenmiş olabilir.`,
  };
}

function computeRecommendedAction(
  severity: Severity,
  needsRecalc: boolean,
  isProtectedDoc: boolean
): RecommendedAction {
  if (severity === 'blocked' || isProtectedDoc) {
    return 'amendment-or-unlock-required';
  }
  if (severity === 'unknown') {
    return 'inspect-unknown-template';
  }
  if (severity === 'invalid') {
    return needsRecalc ? 'recalculate-and-regenerate' : 'regenerate-document';
  }
  if (severity === 'check') {
    return needsRecalc ? 'recalculate-and-regenerate' : 'review-document';
  }
  return 'none';
}

function inferPrimarySource(
  changes: readonly ItemChange[],
  sourceChanges: readonly SourceChange[] = []
): ChangeSource {
  const explicit =
    changes.find((c) => c.source !== undefined)?.source ??
    sourceChanges.find((c) => c.source !== undefined)?.source;
  if (explicit) return explicit;
  if (changes.length === 0 && sourceChanges.length === 0) return 'api';
  if (changes.length > 0) {
    if (changes.every((c) => c.kind === 'reorder')) return 'reorder';
    if (changes.every((c) => c.kind === 'delete')) {
      return changes.length > 1 ? 'bulk-delete' : 'delete';
    }
    if (changes.every((c) => c.kind === 'create')) return 'create';
    return changes.length > 1 ? 'excel-grid' : 'single-edit';
  }
  return 'api';
}

function uniqueSortedSourceFields(fields: readonly SourceField[]): SourceField[] {
  return Array.from(new Set(fields)).sort((a, b) => a.localeCompare(b, 'en'));
}

function uniqueSortedFields(fields: readonly ItemField[]): ItemField[] {
  return Array.from(new Set(fields)).sort((a, b) => a.localeCompare(b, 'en'));
}

function uniqueSortedKinds(kinds: readonly ChangeKind[]): ChangeKind[] {
  return Array.from(new Set(kinds)).sort((a, b) => a.localeCompare(b, 'en'));
}
