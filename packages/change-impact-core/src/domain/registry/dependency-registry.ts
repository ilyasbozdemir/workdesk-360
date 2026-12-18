import {
  ALL_ITEM_FIELDS,
  DependencyGraph,
  type CalculationKey,
  type CalculationNode,
  type ChangeKind,
  type ConditionalBindingKind,
  type DependencyEdge,
  type DependencyNode,
  type DependencyScope,
  type DerivedFieldNode,
  type DocumentConsumerNode,
  type Severity,
  type SourceField,
  type SourceFieldNode,
  type SourceTable,
  type VerificationInfo,
} from '../models';

export interface DirectDependencyRule {
  readonly kind: 'direct';
  readonly sourceTable: SourceTable | string;
  readonly sourceFields: readonly SourceField[];
  readonly triggerChangeKinds?: readonly ChangeKind[];
  readonly scope: DependencyScope;
  readonly severity: Severity;
  readonly recalc?: readonly CalculationKey[];
  readonly affectedJsonFields?: readonly string[];
  readonly conditionalOn?: ConditionalBindingKind;
  readonly reasonTemplate: string;
  readonly verification: VerificationInfo;
}

export interface DerivedDependencyRule {
  readonly kind: 'derived';
  readonly sourceTable: SourceTable | string;
  readonly sourceFields: readonly SourceField[];
  readonly triggerChangeKinds?: readonly ChangeKind[];
  /** Intermediate calculation keys in upstream -> downstream order, e.g. ['bid-total', 'estimated-cost'] */
  readonly calculationChain: readonly CalculationKey[];
  /** Terminal derived table/column consumed by the template, e.g. DATA_TeminDosyasi.yaklasik_maliyet */
  readonly derivedTarget: {
    readonly table: string;
    readonly column: string;
    readonly aliases?: readonly string[];
    readonly label: string;
  };
  readonly scope: DependencyScope;
  readonly severity: Severity;
  readonly recalc: readonly CalculationKey[];
  readonly affectedJsonFields?: readonly string[];
  readonly conditionalOn?: ConditionalBindingKind;
  readonly reasonTemplate: string;
  readonly verification: VerificationInfo;
}

export type TemplateDependencyRule = DirectDependencyRule | DerivedDependencyRule;

export interface TemplateRegistration {
  readonly templateKey: string;
  readonly aliases?: readonly string[];
  readonly documentTitle: string;
  readonly scope: DependencyScope;
  /**
   * True when verified in Stage 1.5 to have ZERO item or derived cost dependency
   * (e.g. `butce-sorgusu`, `muayene-kabul-komisyonu`, `piyasa-fiyat-arastirma-gorevlendirmesi`).
   * Distinguishes verified independent templates from unknown/unregistered templates.
   */
  readonly independent?: boolean;
  readonly rules: readonly TemplateDependencyRule[];
}

export interface CalculationRegistration {
  readonly calcKey: CalculationKey;
  readonly label: string;
  readonly triggerTable?: SourceTable;
  readonly triggerFields: readonly SourceField[];
  readonly externalTriggerTable?: SourceTable;
  readonly externalTriggerFields?: readonly SourceField[];
  readonly triggerChangeKinds: readonly ChangeKind[];
  readonly externalInputs: readonly string[];
  readonly persistedAt: {
    readonly table: string;
    readonly column: string;
    readonly aliases?: readonly string[];
    readonly label: string;
  };
  /** Optional upstream calculation that feeds into this calculation (e.g. `bid-total -> estimated-cost`) */
  readonly upstreamCalcKey?: CalculationKey;
  readonly baseSeverity: Severity;
  readonly reasonTemplate: string;
  readonly producedBy?: string;
  readonly verification: VerificationInfo;
}

export interface DependencyRegistrySnapshot {
  readonly calculations: readonly CalculationRegistration[];
  readonly templates: readonly TemplateRegistration[];
}

export interface DependencyRegistry {
  normalizeKey(templateKey: string): string;
  hasTemplate(templateKey: string): boolean;
  getTemplate(templateKey: string): TemplateRegistration | undefined;
  listTemplates(): readonly TemplateRegistration[];
  listCalculations(): readonly CalculationRegistration[];
  getGraph(): DependencyGraph;
}

export function normalizeRegistryTemplateKey(rawKey: string): string {
  return rawKey
    .trim()
    .replace(/\.html$/i, '')
    .toLowerCase()
    .replace(/_/g, '-');
}

const ALL_CHANGE_KINDS: readonly ChangeKind[] = ['update', 'delete', 'create', 'reorder'];

/**
 * Immutable, adapter-friendly DependencyRegistry implementation backed by a multi-hop DependencyGraph.
 */
export class InMemoryDependencyRegistry implements DependencyRegistry {
  private readonly templatesByKey: ReadonlyMap<string, TemplateRegistration>;
  private readonly uniqueTemplates: readonly TemplateRegistration[];
  private readonly calculations: readonly CalculationRegistration[];
  private readonly graph: DependencyGraph;

  constructor(snapshot: DependencyRegistrySnapshot) {
    this.calculations = [...snapshot.calculations];
    this.uniqueTemplates = [...snapshot.templates];

    const tplMap = new Map<string, TemplateRegistration>();
    for (const tpl of snapshot.templates) {
      const canonical = normalizeRegistryTemplateKey(tpl.templateKey);
      tplMap.set(canonical, { ...tpl, templateKey: canonical });
      if (tpl.aliases) {
        for (const alias of tpl.aliases) {
          tplMap.set(normalizeRegistryTemplateKey(alias), { ...tpl, templateKey: canonical });
        }
      }
    }
    this.templatesByKey = tplMap;
    this.graph = buildDependencyGraphFromSnapshot(snapshot);
  }

  normalizeKey(templateKey: string): string {
    const clean = normalizeRegistryTemplateKey(templateKey);
    const found = this.templatesByKey.get(clean);
    return found ? found.templateKey : clean;
  }

  hasTemplate(templateKey: string): boolean {
    return this.templatesByKey.has(normalizeRegistryTemplateKey(templateKey));
  }

  getTemplate(templateKey: string): TemplateRegistration | undefined {
    return this.templatesByKey.get(normalizeRegistryTemplateKey(templateKey));
  }

  listTemplates(): readonly TemplateRegistration[] {
    return this.uniqueTemplates;
  }

  listCalculations(): readonly CalculationRegistration[] {
    return this.calculations;
  }

  getGraph(): DependencyGraph {
    return this.graph;
  }
}

function buildDependencyGraphFromSnapshot(
  snapshot: DependencyRegistrySnapshot
): DependencyGraph {
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  // 1. Source field nodes for DATA_TeminKalem
  for (const field of ALL_ITEM_FIELDS) {
    const id = `field:DATA_TeminKalem.${field}`;
    const node: SourceFieldNode = {
      kind: 'source-field',
      id,
      table: 'DATA_TeminKalem',
      field,
      columns: [field],
      label: `DATA_TeminKalem.${field}`,
    };
    nodes.set(id, node);
  }

  // 2. Calculation & persisted derived-field nodes
  const calcMap = new Map<CalculationKey, CalculationRegistration>();
  for (const calc of snapshot.calculations) {
    calcMap.set(calc.calcKey, calc);
    const calcNodeId = `calc:${calc.calcKey}`;
    const calcNode: CalculationNode = {
      kind: 'calculation',
      id: calcNodeId,
      calcKey: calc.calcKey,
      label: calc.label,
      externalInputs: calc.externalInputs,
      producedBy: calc.producedBy,
    };
    nodes.set(calcNodeId, calcNode);

    const derivedId = `derived:${calc.persistedAt.table}.${calc.persistedAt.column}`;
    if (!nodes.has(derivedId)) {
      const derivedNode: DerivedFieldNode = {
        kind: 'derived-field',
        id: derivedId,
        table: calc.persistedAt.table,
        column: calc.persistedAt.column,
        aliases: calc.persistedAt.aliases,
        label: calc.persistedAt.label,
      };
      nodes.set(derivedId, derivedNode);
    }

    // Edge: Calculation -> DerivedField
    const allCalcTriggerFields = [
      ...calc.triggerFields,
      ...(calc.externalTriggerFields ?? []),
    ];
    edges.push({
      id: `edge:${calcNodeId}->${derivedId}`,
      from: calcNodeId,
      to: derivedId,
      dependencyKind: 'derived',
      triggerFields: allCalcTriggerFields,
      triggerChangeKinds: calc.triggerChangeKinds,
      baseSeverity: calc.baseSeverity,
      recalc: [calc.calcKey],
      reasonTemplate: calc.reasonTemplate,
      verification: calc.verification,
    });
  }

  // Connect SourceFields -> Calculations (or Upstream DerivedField -> Downstream Calculation)
  for (const calc of snapshot.calculations) {
    const calcNodeId = `calc:${calc.calcKey}`;

    if (calc.upstreamCalcKey && calcMap.has(calc.upstreamCalcKey)) {
      const upstream = calcMap.get(calc.upstreamCalcKey)!;
      const upstreamDerivedId = `derived:${upstream.persistedAt.table}.${upstream.persistedAt.column}`;

      // Upstream derived field feeds downstream calculation
      edges.push({
        id: `edge:${upstreamDerivedId}->${calcNodeId}`,
        from: upstreamDerivedId,
        to: calcNodeId,
        dependencyKind: 'derived',
        triggerFields: Array.from(
          new Set([
            ...calc.triggerFields,
            ...(calc.externalTriggerFields ?? []),
            ...(upstream.externalTriggerFields ?? []),
          ])
        ),
        triggerChangeKinds: calc.triggerChangeKinds,
        baseSeverity: calc.baseSeverity,
        recalc: [upstream.calcKey, calc.calcKey],
        reasonTemplate: calc.reasonTemplate,
        verification: calc.verification,
      });

      // Fields unique to downstream calculation (not in upstream) connect directly from source-field
      const extraFields = calc.triggerFields.filter(
        (f) => !upstream.triggerFields.includes(f)
      );
      for (const field of extraFields) {
        const srcTable = calc.triggerTable ?? 'DATA_TeminKalem';
        const srcId = ensureSourceNode(nodes, srcTable, field);
        edges.push({
          id: `edge:${srcId}->${calcNodeId}`,
          from: srcId,
          to: calcNodeId,
          dependencyKind: 'derived',
          triggerFields: [field],
          triggerChangeKinds: calc.triggerChangeKinds,
          baseSeverity: calc.baseSeverity,
          recalc: [calc.calcKey],
          reasonTemplate: calc.reasonTemplate,
          verification: calc.verification,
        });
      }
    } else {
      for (const field of calc.triggerFields) {
        const srcTable = calc.triggerTable ?? 'DATA_TeminKalem';
        const srcId = ensureSourceNode(nodes, srcTable, field);
        edges.push({
          id: `edge:${srcId}->${calcNodeId}`,
          from: srcId,
          to: calcNodeId,
          dependencyKind: 'derived',
          triggerFields: [field],
          triggerChangeKinds: calc.triggerChangeKinds,
          baseSeverity: calc.baseSeverity,
          recalc: [calc.calcKey],
          reasonTemplate: calc.reasonTemplate,
          verification: calc.verification,
        });
      }
    }

    if (calc.externalTriggerTable && calc.externalTriggerFields) {
      for (const extField of calc.externalTriggerFields) {
        const extSrcId = ensureSourceNode(nodes, calc.externalTriggerTable, extField);
        edges.push({
          id: `edge:${extSrcId}->${calcNodeId}`,
          from: extSrcId,
          to: calcNodeId,
          dependencyKind: 'derived',
          triggerFields: [extField],
          triggerChangeKinds: calc.triggerChangeKinds,
          baseSeverity: calc.baseSeverity,
          recalc: [calc.calcKey],
          reasonTemplate: calc.reasonTemplate,
          verification: calc.verification,
        });
      }
    }
  }

  // 3. Template consumer nodes and direct/derived edges
  for (const tpl of snapshot.templates) {
    const canonicalKey = normalizeRegistryTemplateKey(tpl.templateKey);
    const docNodeId = `doc:${canonicalKey}`;
    const docNode: DocumentConsumerNode = {
      kind: 'document',
      id: docNodeId,
      templateKey: canonicalKey,
      documentTitle: tpl.documentTitle,
      scope: tpl.scope,
      label: tpl.documentTitle,
    };
    nodes.set(docNodeId, docNode);

    tpl.rules.forEach((rule, ruleIdx) => {
      const kinds =
        rule.triggerChangeKinds && rule.triggerChangeKinds.length > 0
          ? rule.triggerChangeKinds
          : ALL_CHANGE_KINDS;

      if (rule.kind === 'direct') {
        for (const field of rule.sourceFields) {
          const srcNodeId = ensureSourceNode(nodes, rule.sourceTable, field);
          edges.push({
            id: `edge:direct:${canonicalKey}:${ruleIdx}:${rule.sourceTable}:${field}`,
            from: srcNodeId,
            to: docNodeId,
            dependencyKind: 'direct',
            triggerFields: [field],
            triggerChangeKinds: kinds,
            baseSeverity: rule.severity,
            recalc: rule.recalc,
            affectedJsonFields: rule.affectedJsonFields,
            conditionalOn: rule.conditionalOn,
            reasonTemplate: rule.reasonTemplate,
            verification: rule.verification,
          });
        }
      } else {
        const derivedId = `derived:${rule.derivedTarget.table}.${rule.derivedTarget.column}`;
        if (!nodes.has(derivedId)) {
          nodes.set(derivedId, {
            kind: 'derived-field',
            id: derivedId,
            table: rule.derivedTarget.table,
            column: rule.derivedTarget.column,
            aliases: rule.derivedTarget.aliases,
            label: rule.derivedTarget.label,
          });
        }
        edges.push({
          id: `edge:derived:${canonicalKey}:${ruleIdx}:${derivedId}`,
          from: derivedId,
          to: docNodeId,
          dependencyKind: 'derived',
          triggerFields: rule.sourceFields,
          triggerChangeKinds: kinds,
          baseSeverity: rule.severity,
          recalc: rule.recalc,
          affectedJsonFields: rule.affectedJsonFields,
          conditionalOn: rule.conditionalOn,
          reasonTemplate: rule.reasonTemplate,
          verification: rule.verification,
        });
      }
    });
  }

  return new DependencyGraph(Array.from(nodes.values()), edges);
}

function ensureSourceNode(
  nodes: Map<string, DependencyNode>,
  table: string,
  field: SourceField
): string {
  const id = `field:${table}.${field}`;
  if (!nodes.has(id)) {
    nodes.set(id, {
      kind: 'source-field',
      id,
      table,
      field,
      columns: [field],
      label: `${table}.${field}`,
    });
  }
  return id;
}
