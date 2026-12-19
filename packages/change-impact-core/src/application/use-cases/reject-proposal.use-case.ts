import type { DomainEventBus } from '../../domain/events';
import type { DossierId, ImpactReport } from '../../domain/models';
import type { Clock, ProposalStore } from '../ports';

export interface RejectProposalInput {
  readonly proposalId: string;
  readonly reason?: string;
}

export interface RejectProposalSuccess {
  readonly ok: true;
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly status: 'rejected';
  readonly reason: string;
  readonly rejectedAt: string;
  readonly report: ImpactReport;
}

export interface RejectProposalFailure {
  readonly ok: false;
  readonly code: 'PROPOSAL_NOT_FOUND' | 'PROPOSAL_ALREADY_PROCESSED';
  readonly message: string;
  readonly proposalId: string;
}

export type RejectProposalResult = RejectProposalSuccess | RejectProposalFailure;

export interface RejectProposalDeps {
  readonly proposalStore: ProposalStore;
  readonly clock: Clock;
  readonly eventBus?: DomainEventBus;
}

/**
 * Rejects a pending proposal without modifying any dossier items or document statuses.
 */
export class RejectProposalUseCase {
  constructor(private readonly deps: RejectProposalDeps) {}

  async execute(input: RejectProposalInput): Promise<RejectProposalResult> {
    const proposal = await this.deps.proposalStore.get(input.proposalId);
    if (!proposal) {
      return {
        ok: false,
        code: 'PROPOSAL_NOT_FOUND',
        message: `Reddedilecek öneri bulunamadı: ${input.proposalId}`,
        proposalId: input.proposalId,
      };
    }

    if (proposal.status !== 'pending') {
      return {
        ok: false,
        code: 'PROPOSAL_ALREADY_PROCESSED',
        message: `Öneri zaten işlenmiş (durum: ${proposal.status}).`,
        proposalId: input.proposalId,
      };
    }

    const rejectedAt = this.deps.clock.nowIso();
    const reason = input.reason?.trim() || 'Kullanıcı tarafından iptal edildi.';

    await this.deps.proposalStore.updateStatus(
      proposal.proposalId,
      'rejected',
      rejectedAt,
      { rejectionReason: reason }
    );

    if (this.deps.eventBus) {
      await this.deps.eventBus.publish({
        type: 'impact:rejected',
        proposalId: proposal.proposalId,
        dossierId: proposal.dossierId,
        reason,
        report: proposal.report,
        occurredAt: rejectedAt,
      });
    }

    return {
      ok: true,
      proposalId: proposal.proposalId,
      dossierId: proposal.dossierId,
      status: 'rejected',
      reason,
      rejectedAt,
      report: proposal.report,
    };
  }
}
