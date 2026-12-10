import type {
  ChangeProposal,
  Clock,
  IdGen,
  ProposalStatus,
  ProposalStatusUpdateMeta,
  ProposalStore,
} from '../../application/ports';

/**
 * Pure in-memory ProposalStore implementation.
 * Stores immutable copies of proposals; TTL metadata is preserved only as an
 * auxiliary UX hint while revision verification remains authoritative in Gateway.apply().
 */
export class InMemoryProposalStore implements ProposalStore {
  private readonly store = new Map<string, ChangeProposal>();

  async save(proposal: ChangeProposal): Promise<void> {
    this.store.set(proposal.proposalId, structuredCloneProposal(proposal));
  }

  async get(proposalId: string): Promise<ChangeProposal | null> {
    const found = this.store.get(proposalId);
    return found ? structuredCloneProposal(found) : null;
  }

  async updateStatus(
    proposalId: string,
    status: ProposalStatus,
    updatedAt: string,
    meta?: ProposalStatusUpdateMeta
  ): Promise<void> {
    const existing = this.store.get(proposalId);
    if (!existing) {
      throw new Error(`Proposal not found: "${proposalId}"`);
    }
    this.store.set(proposalId, {
      ...existing,
      status,
      updatedAt,
      rejectionReason: meta?.rejectionReason ?? existing.rejectionReason,
      appliedRevision: meta?.appliedRevision ?? existing.appliedRevision,
    });
  }

  async delete(proposalId: string): Promise<void> {
    this.store.delete(proposalId);
  }

  size(): number {
    return this.store.size;
  }
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }

  nowIso(): string {
    return new Date().toISOString();
  }

  nowMs(): number {
    return Date.now();
  }
}

export class SequentialIdGen implements IdGen {
  private counter = 0;

  nextId(prefix = 'id'): string {
    this.counter += 1;
    return `${prefix}_${String(this.counter).padStart(6, '0')}`;
  }
}

function structuredCloneProposal(proposal: ChangeProposal): ChangeProposal {
  return {
    ...proposal,
    changes: [...proposal.changes],
    itemRevisions: { ...proposal.itemRevisions },
  };
}
