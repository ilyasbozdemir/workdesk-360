import { ImpactAnalyzer } from '../../domain/analyzer';
import {
  InMemoryDomainEventBus,
  type DomainEventBus,
} from '../../domain/events';
import type { BelgeRef, DossierId } from '../../domain/models';
import {
  DEFAULT_TEMIN360_RISK_POLICY,
  type RiskPolicyConfig,
} from '../../domain/policies';
import { createTemin360DefaultRegistry } from '../../domain/registry';
import {
  InMemoryProposalStore,
  SequentialIdGen,
  SystemClock,
} from '../../infrastructure/proposal-store';
import type {
  Clock,
  DependencyRegistryProvider,
  DocStatusRepo,
  IdGen,
  ItemRepo,
  ProposalStore,
  UnitOfWork,
} from '../ports';
import {
  ApplyProposalUseCase,
  ProposeChangesUseCase,
  RejectProposalUseCase,
  type ApplyProposalInput,
  type ApplyProposalResult,
  type ProposeChangesInput,
  type ProposeChangesResult,
  type RejectProposalInput,
  type RejectProposalResult,
} from '../use-cases';

export interface ChangeImpactGatewayOptions {
  readonly itemRepo: ItemRepo;
  readonly docStatusRepo: DocStatusRepo;
  readonly unitOfWork: UnitOfWork;
  readonly registryProvider?: DependencyRegistryProvider;
  readonly proposalStore?: ProposalStore;
  readonly clock?: Clock;
  readonly idGen?: IdGen;
  readonly eventBus?: DomainEventBus;
  readonly riskPolicy?: RiskPolicyConfig;
}

/**
 * Single authoritative entry point for item mutations subject to Change Impact control.
 *
 * Coordinates `propose` (read-only analysis + revision snapshot), `apply` (optimistic
 * concurrency verification + atomic UnitOfWork item & stale-document writes), and `reject`.
 */
export class ChangeImpactGateway {
  private readonly proposeUseCase: ProposeChangesUseCase;
  private readonly applyUseCase: ApplyProposalUseCase;
  private readonly rejectUseCase: RejectProposalUseCase;
  private readonly eventBus: DomainEventBus;
  private readonly clock: Clock;

  constructor(options: ChangeImpactGatewayOptions) {
    const clock = options.clock ?? new SystemClock();
    const idGen = options.idGen ?? new SequentialIdGen();
    const proposalStore = options.proposalStore ?? new InMemoryProposalStore();
    const eventBus = options.eventBus ?? new InMemoryDomainEventBus();
    const registryProvider: DependencyRegistryProvider =
      options.registryProvider ?? {
        getRegistry: () => createTemin360DefaultRegistry(),
      };
    const analyzer = new ImpactAnalyzer(
      options.riskPolicy ?? DEFAULT_TEMIN360_RISK_POLICY
    );

    this.clock = clock;
    this.eventBus = eventBus;

    this.proposeUseCase = new ProposeChangesUseCase({
      itemRepo: options.itemRepo,
      docStatusRepo: options.docStatusRepo,
      registryProvider,
      proposalStore,
      clock,
      idGen,
      analyzer,
      eventBus,
    });

    this.applyUseCase = new ApplyProposalUseCase({
      itemRepo: options.itemRepo,
      docStatusRepo: options.docStatusRepo,
      unitOfWork: options.unitOfWork,
      registryProvider,
      proposalStore,
      clock,
      analyzer,
      eventBus,
    });

    this.rejectUseCase = new RejectProposalUseCase({
      proposalStore,
      clock,
      eventBus,
    });
  }

  getEventBus(): DomainEventBus {
    return this.eventBus;
  }

  async propose(input: ProposeChangesInput): Promise<ProposeChangesResult> {
    return this.proposeUseCase.execute(input);
  }

  async apply(input: ApplyProposalInput): Promise<ApplyProposalResult> {
    return this.applyUseCase.execute(input);
  }

  async reject(input: RejectProposalInput): Promise<RejectProposalResult> {
    return this.rejectUseCase.execute(input);
  }

  async notifyDocumentsRegenerated(
    dossierId: DossierId,
    documents: readonly BelgeRef[]
  ): Promise<void> {
    await this.eventBus.publish({
      type: 'documents:regenerated',
      dossierId,
      documents: [...documents],
      occurredAt: this.clock.nowIso(),
    });
  }
}
