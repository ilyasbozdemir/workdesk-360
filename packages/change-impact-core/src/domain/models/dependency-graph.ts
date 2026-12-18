import type {
  CalculationKey,
  ChangeKind,
  ConditionalBindingKind,
  DependencyChain,
  DependencyChainStep,
  DependencyScope,
  ItemField,
  Severity,
  SourceField,
  SourceTable,
  VerificationInfo,
} from './types';

export interface SourceFieldNode {
  readonly kind: 'source-field';
  readonly id: string;
  readonly table: string;
  readonly field: SourceField;
  readonly columns: readonly string[];
  readonly label: string;
}

export interface CalculationNode {
  readonly kind: 'calculation';
  readonly id: string;
  readonly calcKey: CalculationKey;
  readonly label: string;
  readonly externalInputs: readonly string[];
  readonly producedBy?: string;
}

export interface DerivedFieldNode {
  readonly kind: 'derived-field';
  readonly id: string;
  readonly table: string;
  readonly column: string;
  /** Column aliases resolved by template engine (e.g. `odenek_tutari -> yaklasik_maliyet`) */
  readonly aliases?: readonly string[];
  readonly label: string;
}

export interface DocumentConsumerNode {
  readonly kind: 'document';
  readonly id: string;
  readonly templateKey: string;
  readonly documentTitle: string;
  readonly scope: DependencyScope;
  readonly label: string;
}

export type DependencyNode =
  | SourceFieldNode
  | CalculationNode
  | DerivedFieldNode
  | DocumentConsumerNode;

export interface DependencyEdge {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly dependencyKind: 'direct' | 'derived';
  /** Source fields that activate this edge (empty = structural create/delete only) */
  readonly triggerFields: readonly SourceField[];
  /** Change kinds that activate this edge */
  readonly triggerChangeKinds: readonly ChangeKind[];
  readonly baseSeverity: Severity;
  readonly recalc?: readonly CalculationKey[];
  readonly affectedJsonFields?: readonly string[];
  readonly conditionalOn?: ConditionalBindingKind;
  readonly reasonTemplate: string;
  readonly verification: VerificationInfo;
}

export interface DiscoveredImpactPath {
  readonly targetNode: CalculationNode | DocumentConsumerNode;
  readonly chain: DependencyChain;
  readonly edges: readonly DependencyEdge[];
  readonly dependencyKind: 'direct' | 'derived';
  readonly baseSeverity: Severity;
  readonly recalc: readonly CalculationKey[];
  readonly affectedJsonFields?: readonly string[];
  readonly conditionalOn?: ConditionalBindingKind;
  readonly verification: VerificationInfo;
  readonly reasonTemplate: string;
}

/**
 * Multi-hop directed Dependency Graph.
 *
 * Models both direct dependencies (`DATA_TeminKalem.kalem_adi -> ihtiyac-listesi`)
 * and multi-hop derived chains (`DATA_TeminKalem.miktar -> Teklif Toplamı -> Yaklaşık Maliyet -> Harcama Talimatı`).
 */
export class DependencyGraph {
  private readonly nodesById: ReadonlyMap<string, DependencyNode>;
  private readonly outgoingByNode: ReadonlyMap<string, readonly DependencyEdge[]>;
  private readonly sourceNodesByField: ReadonlyMap<SourceField, readonly SourceFieldNode[]>;
  private readonly sourceNodesByTableField: ReadonlyMap<string, readonly SourceFieldNode[]>;
  private readonly allEdges: readonly DependencyEdge[];

  constructor(
    nodes: readonly DependencyNode[],
    edges: readonly DependencyEdge[]
  ) {
    const nodeMap = new Map<string, DependencyNode>();
    const fieldMap = new Map<SourceField, SourceFieldNode[]>();
    const tableFieldMap = new Map<string, SourceFieldNode[]>();

    for (const node of nodes) {
      if (nodeMap.has(node.id)) {
        throw new Error(`Duplicate DependencyNode id: "${node.id}"`);
      }
      nodeMap.set(node.id, node);
      if (node.kind === 'source-field') {
        const list = fieldMap.get(node.field) ?? [];
        list.push(node);
        fieldMap.set(node.field, list);

        const tfKey = `${node.table}.${node.field}`;
        const tfList = tableFieldMap.get(tfKey) ?? [];
        tfList.push(node);
        tableFieldMap.set(tfKey, tfList);
      }
    }

    const outMap = new Map<string, DependencyEdge[]>();
    const sortedEdges = [...edges].sort((a, b) => a.id.localeCompare(b.id, 'en'));

    for (const edge of sortedEdges) {
      if (!nodeMap.has(edge.from)) {
        throw new Error(`DependencyEdge "${edge.id}" references missing source node "${edge.from}"`);
      }
      if (!nodeMap.has(edge.to)) {
        throw new Error(`DependencyEdge "${edge.id}" references missing target node "${edge.to}"`);
      }
      const list = outMap.get(edge.from) ?? [];
      list.push(edge);
      outMap.set(edge.from, list);
    }

    this.nodesById = nodeMap;
    this.outgoingByNode = outMap;
    this.sourceNodesByField = fieldMap;
    this.sourceNodesByTableField = tableFieldMap;
    this.allEdges = sortedEdges;
  }

  getNode(nodeId: string): DependencyNode | undefined {
    return this.nodesById.get(nodeId);
  }

  getNodes(): readonly DependencyNode[] {
    return Array.from(this.nodesById.values());
  }

  getEdges(): readonly DependencyEdge[] {
    return this.allEdges;
  }

  getOutgoingEdges(nodeId: string): readonly DependencyEdge[] {
    return this.outgoingByNode.get(nodeId) ?? [];
  }

  /**
   * Deterministically discovers all direct and transitive paths activated by
   * a given `(field, changeKind)` pair. Cycle-safe via visited node set per path.
   */
  traceImpactsForTrigger(
    field: ItemField,
    changeKind: ChangeKind
  ): readonly DiscoveredImpactPath[] {
    return this.traceImpactsForSourceTrigger('DATA_TeminKalem', field, changeKind);
  }

  /**
   * Deterministically discovers all direct and transitive paths activated by
   * a given `(sourceTable, field, changeKind)` tuple.
   */
  traceImpactsForSourceTrigger(
    sourceTable: SourceTable | string,
    field: SourceField,
    changeKind: ChangeKind
  ): readonly DiscoveredImpactPath[] {
    const tfKey = `${sourceTable}.${field}`;
    const startNodes =
      this.sourceNodesByTableField.get(tfKey) ??
      (sourceTable === 'DATA_TeminKalem' ? this.sourceNodesByField.get(field) ?? [] : []);
    const results: DiscoveredImpactPath[] = [];

    for (const startNode of startNodes) {
      this.walkPaths(
        startNode,
        field,
        changeKind,
        [toChainStep(startNode)],
        [],
        new Set([startNode.id]),
        results
      );
    }

    return results;
  }

  private walkPaths(
    currentNode: DependencyNode,
    field: SourceField,
    changeKind: ChangeKind,
    stepsSoFar: readonly DependencyChainStep[],
    edgesSoFar: readonly DependencyEdge[],
    visitedIds: ReadonlySet<string>,
    results: DiscoveredImpactPath[]
  ): void {
    const outgoing = this.outgoingByNode.get(currentNode.id) ?? [];

    for (const edge of outgoing) {
      if (visitedIds.has(edge.to)) continue;
      if (!isEdgeTriggered(edge, field, changeKind)) continue;

      const nextNode = this.nodesById.get(edge.to);
      if (!nextNode) continue;

      const nextSteps = [...stepsSoFar, toChainStep(nextNode)];
      const nextEdges = [...edgesSoFar, edge];

      if (nextNode.kind === 'calculation' || nextNode.kind === 'document') {
        const isDerived =
          nextEdges.length > 1 ||
          nextEdges.some((e) => e.dependencyKind === 'derived') ||
          stepsSoFar.some((s) => s.nodeKind === 'calculation' || s.nodeKind === 'derived-field');

        const recalcSet = new Set<CalculationKey>();
        for (const step of nextSteps) {
          const stepNode = this.nodesById.get(step.nodeId);
          if (stepNode?.kind === 'calculation') {
            recalcSet.add(stepNode.calcKey);
          }
        }
        for (const e of nextEdges) {
          if (e.recalc) {
            for (const r of e.recalc) recalcSet.add(r);
          }
        }

        const terminalEdge = edge;
        const conditionalOn = nextEdges.find((e) => e.conditionalOn)?.conditionalOn;
        results.push({
          targetNode: nextNode,
          chain: {
            steps: nextSteps,
            formattedPath: nextSteps.map((s) => s.label).join(' → '),
            ...(terminalEdge.affectedJsonFields
              ? { affectedJsonFields: terminalEdge.affectedJsonFields }
              : {}),
          },
          edges: nextEdges,
          dependencyKind: isDerived ? 'derived' : 'direct',
          baseSeverity: terminalEdge.baseSeverity,
          recalc: Array.from(recalcSet),
          ...(terminalEdge.affectedJsonFields
            ? { affectedJsonFields: terminalEdge.affectedJsonFields }
            : {}),
          ...(conditionalOn ? { conditionalOn } : {}),
          verification: pickPathVerification(nextEdges),
          reasonTemplate: terminalEdge.reasonTemplate,
        });
      }

      const nextVisited = new Set(visitedIds);
      nextVisited.add(nextNode.id);
      this.walkPaths(nextNode, field, changeKind, nextSteps, nextEdges, nextVisited, results);
    }
  }
}

function isEdgeTriggered(
  edge: DependencyEdge,
  field: SourceField,
  changeKind: ChangeKind
): boolean {
  if (
    edge.triggerChangeKinds.length > 0 &&
    !edge.triggerChangeKinds.includes(changeKind)
  ) {
    return false;
  }
  if (
    edge.triggerFields.length > 0 &&
    !edge.triggerFields.includes(field)
  ) {
    return false;
  }
  return true;
}

function toChainStep(node: DependencyNode): DependencyChainStep {
  switch (node.kind) {
    case 'source-field':
      return {
        nodeId: node.id,
        nodeKind: 'source-field',
        label: node.label,
        reference: `${node.table}.${node.field}`,
      };
    case 'calculation':
      return {
        nodeId: node.id,
        nodeKind: 'calculation',
        label: node.label,
        reference: node.calcKey,
      };
    case 'derived-field':
      return {
        nodeId: node.id,
        nodeKind: 'derived-field',
        label: node.label,
        reference: `${node.table}.${node.column}`,
      };
    case 'document':
      return {
        nodeId: node.id,
        nodeKind: 'document',
        label: node.label,
        reference: node.templateKey,
      };
  }
}

function pickPathVerification(edges: readonly DependencyEdge[]): VerificationInfo {
  const priority: Record<VerificationInfo['status'], number> = {
    unverified: 4,
    'schema-gap': 3,
    'contract-gap': 2,
    verified: 1,
  };

  let chosen = edges[0]?.verification ?? { status: 'verified', evidence: [] };
  const allEvidence = new Set<string>();

  for (const e of edges) {
    for (const ev of e.verification.evidence) {
      allEvidence.add(ev);
    }
    if (priority[e.verification.status] > priority[chosen.status]) {
      chosen = e.verification;
    }
  }

  return {
    status: chosen.status,
    evidence: Array.from(allEvidence),
    note: chosen.note,
  };
}
