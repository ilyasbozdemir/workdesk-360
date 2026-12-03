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
  readonly changes: readonly ItemChange[];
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
  readonly field: ItemField;
  readonly kind: ChangeKind;
  readonly itemId?: ItemId;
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
      changes,
      registry,
      stage,
      documents = [],
      irreversibles = [],
      analyzedAt = '1970-01-01T00:00:00.000Z',
    } = input;

    const effectiveSource: ChangeSource =
      input.source ?? inferPrimarySource(changes);

    const activations = extractActivations(changes);
    const changedFields = uniqueSortedFields(activations.map((a) => a.field));
    const changeKinds = uniqueSortedKinds(changes.map((c) => c.kind));

    // Index existing active documents by normalized templateKey
    const activeDocsByTemplate = new Map<string, BelgeRef[]>();
    const unknownEntries: ImpactEntry[] = [];

    for (const doc of documents) {
      if (doc.status === 'missing') continue;
      const normKey = registry.normalizeKey(doc.templateKey);
      if (!registry.hasTemplate(normKey)) {
        if (changes.length > 0) {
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
      const paths = graph.traceImpactsForTrigger(activation.field, activation.kind);
      for (const path of paths) {
        if (path.targetNode.kind === 'calculation') {
          const bucketId = `calc:${path.targetNode.calcKey}`;
          upsertBucket(buckets, bucketId, path, activation, undefined);
        } else {
          const tplKey = path.targetNode.templateKey;
          const matchingDocs = activeDocsByTemplate.get(tplKey);

          if (matchingDocs && matchingDocs.length > 0) {
            for (const docRef of matchingDocs) {
              // Single-item scoped doc only matches if itemId matches (when itemId is present on both)
              if (
                path.targetNode.scope === 'single-item' &&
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
              upsertBucket(buckets, bucketId, path, activation, docRef);
            }
          } else if (includeUnmaterialized) {
            const bucketId = `doc:${tplKey}`;
            upsertBucket(buckets, bucketId, path, activation, undefined);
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
      changes: [...changes],
      changedFields,
      changeKinds,
      entries: sortedEntries,
      documentImpacts,
      calculationImpacts,
      unknownImpacts: finalUnknownImpacts,
      requiredRecalcs,
      irreversibles: [...irreversibles],
      summary: {
        totalChanges: changes.length,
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

function extractActivations(changes: readonly ItemChange[]): TriggerActivation[] {
  const activations: TriggerActivation[] = [];

  for (const ch of changes) {
    if (ch.kind === 'update') {
      for (const delta of ch.fieldDeltas) {
        activations.push({
          field: delta.field,
          kind: 'update',
          itemId: ch.itemId,
        });
      }
    } else if (ch.kind === 'reorder') {
      activations.push({
        field: 'sira',
        kind: 'reorder',
        itemId: ch.itemId,
      });
    } else if (ch.kind === 'delete') {
      const fields = [...STRUCTURAL_DEFAULT_FIELDS];
      if (ch.snapshot?.gorsel) {
        fields.push('gorsel');
      }
      for (const f of fields) {
        activations.push({
          field: f,
          kind: 'delete',
          itemId: ch.itemId,
        });
      }
    } else if (ch.kind === 'create') {
      const fields = [...STRUCTURAL_DEFAULT_FIELDS];
      if (ch.values.gorsel) {
        fields.push('gorsel');
      }
      for (const f of fields) {
        activations.push({
          field: f,
          kind: 'create',
          itemId: ch.values.id ?? ch.tempId,
        });
      }
    }
  }

  return activations;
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
  bucket.fields.add(activation.field);
  bucket.changeKinds.add(activation.kind);
  if (activation.itemId !== undefined) {
    const key = String(activation.itemId);
    if (!bucket.itemIds.has(key)) {
      bucket.itemIds.add(key);
      bucket.rawItemIds.push(activation.itemId);
    }
  }
  if (!bucket.chainsByPath.has(path.chain.formattedPath)) {
    bucket.chainsByPath.set(path.chain.formattedPath, path.chain);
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

  const fieldLabels = triggeredByFields
    .map((f) => ITEM_FIELD_LABELS_TR[f])
    .join(', ');
  const primaryChain = chains[0]?.formattedPath ?? bucket.title;

  const reason = bucket.reasonTemplate
    .replace('{fields}', fieldLabels || 'Kalem')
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

function inferPrimarySource(changes: readonly ItemChange[]): ChangeSource {
  const explicit = changes.find((c) => c.source !== undefined)?.source;
  if (explicit) return explicit;
  if (changes.length === 0) return 'api';
  if (changes.every((c) => c.kind === 'reorder')) return 'reorder';
  if (changes.every((c) => c.kind === 'delete')) {
    return changes.length > 1 ? 'bulk-delete' : 'delete';
  }
  if (changes.every((c) => c.kind === 'create')) return 'create';
  return changes.length > 1 ? 'excel-grid' : 'single-edit';
}

function uniqueSortedFields(fields: readonly ItemField[]): ItemField[] {
  return Array.from(new Set(fields)).sort((a, b) => a.localeCompare(b, 'en'));
}

function uniqueSortedKinds(kinds: readonly ChangeKind[]): ChangeKind[] {
  return Array.from(new Set(kinds)).sort((a, b) => a.localeCompare(b, 'en'));
}
