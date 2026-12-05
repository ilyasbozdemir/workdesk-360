import { ImpactAnalyzer } from '../../domain/analyzer';
import type { DomainEventBus } from '../../domain/events';
import {
  computeDossierRevisionState,
  type ChangeSource,
  type DossierId,
  type ImpactReport,
  type ItemChange,
} from '../../domain/models';
import type {
  ChangeProposal,
  Clock,
  DependencyRegistryProvider,
  DocStatusRepo,
  IdGen,
  ItemRepo,
  ProposalStore,
} from '../ports';

export interface ProposeChangesInput {
  readonly dossierId: DossierId;
  readonly changes: readonly ItemChange[];
  readonly source?: ChangeSource;
  /** Optional TTL duration in milliseconds (UX convenience only; never sole guard) */
  readonly ttlMs?: number;
}

export interface ProposeChangesResult {
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly dossierRevision: string;
  readonly itemRevisions: Readonly<Record<string, string>>;
  readonly report: ImpactReport;
  readonly createdAt: string;
  readonly expiresAtMs?: number;
}

export interface ProposeChangesDeps {
  readonly itemRepo: ItemRepo;
  readonly docStatusRepo: DocStatusRepo;
  readonly registryProvider: DependencyRegistryProvider;
  readonly proposalStore: ProposalStore;
  readonly clock: Clock;
  readonly idGen: IdGen;
  readonly analyzer: ImpactAnalyzer;
  readonly eventBus?: DomainEventBus;
}

/**
 * Evaluates a proposed item mutation batch without performing any repository writes.
 * Captures content-derived dossier and per-item revision tokens for optimistic concurrency.
 */
export class ProposeChangesUseCase {
  constructor(private readonly deps: ProposeChangesDeps) {}

  async execute(input: ProposeChangesInput): Promise<ProposeChangesResult> {
    const [items, stage, documents, irreversibles, registry] = await Promise.all([
      this.deps.itemRepo.listByDossier(input.dossierId),
      this.deps.itemRepo.getDossierStage(input.dossierId),
      this.deps.docStatusRepo.listByDossier(input.dossierId),
      this.deps.itemRepo.listIrreversibles(input.dossierId),
      Promise.resolve(this.deps.registryProvider.getRegistry()),
    ]);

    const createdAt = this.deps.clock.nowIso();
    const createdAtMs = this.deps.clock.nowMs();
    const expiresAtMs =
      input.ttlMs !== undefined && input.ttlMs > 0
        ? createdAtMs + input.ttlMs
        : undefined;

    const revisionState = computeDossierRevisionState({
      stage,
      items,
      documents,
      irreversibles,
    });

    const report = this.deps.analyzer.analyze({
      dossierId: input.dossierId,
      changes: input.changes,
      registry,
      stage,
      documents,
      irreversibles,
      source: input.source,
      analyzedAt: createdAt,
      includeUnmaterializedTemplates: false,
    });

    const proposalId = this.deps.idGen.nextId('prop');
    const proposal: ChangeProposal = {
      proposalId,
      dossierId: input.dossierId,
      source: report.source,
      changes: [...input.changes],
      report,
      dossierRevision: revisionState.dossierRevision,
      itemRevisions: revisionState.itemRevisions,
      status: 'pending',
      createdAt,
      createdAtMs,
      expiresAtMs,
      updatedAt: createdAt,
    };

    await this.deps.proposalStore.save(proposal);

    if (this.deps.eventBus) {
      await this.deps.eventBus.publish({
        type: 'impact:analyzed',
        proposalId,
        dossierId: input.dossierId,
        dossierRevision: revisionState.dossierRevision,
        report,
        occurredAt: createdAt,
      });
    }

    return {
      proposalId,
      dossierId: input.dossierId,
      dossierRevision: revisionState.dossierRevision,
      itemRevisions: revisionState.itemRevisions,
      report,
      createdAt,
      expiresAtMs,
    };
  }
}
