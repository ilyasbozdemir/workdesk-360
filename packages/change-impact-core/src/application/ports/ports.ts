import type {
  BelgeRef,
  ChangeSource,
  DossierId,
  DossierStage,
  ImpactReport,
  Irreversible,
  Item,
  ItemChange,
  Severity,
} from '../../domain/models';
import type { DependencyRegistry } from '../../domain/registry';

/**
 * Opaque transaction handle created exclusively by `UnitOfWork.runInTransaction`.
 * Repository write methods require this token so writes cannot occur outside a UnitOfWork.
 */
export interface TransactionContext {
  readonly transactionId: string;
}

export interface UnitOfWork {
  runInTransaction<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T>;
}

export interface ItemApplyWriteResult {
  readonly updatedItems: readonly Item[];
  readonly affectedCount: number;
}

export interface ItemRepo {
  listByDossier(
    dossierId: DossierId,
    tx?: TransactionContext
  ): Promise<readonly Item[]>;
  getDossierStage(
    dossierId: DossierId,
    tx?: TransactionContext
  ): Promise<DossierStage>;
  listIrreversibles(
    dossierId: DossierId,
    tx?: TransactionContext
  ): Promise<readonly Irreversible[]>;
  applyChanges(
    dossierId: DossierId,
    changes: readonly ItemChange[],
    tx: TransactionContext
  ): Promise<ItemApplyWriteResult>;
}

export interface StaleDocumentMark {
  readonly templateKey: string;
  readonly documentId?: string | number;
  readonly severity: Severity;
  readonly reason: string;
  readonly staleSince: string;
}

export interface DocStatusRepo {
  listByDossier(
    dossierId: DossierId,
    tx?: TransactionContext
  ): Promise<readonly BelgeRef[]>;
  markStale(
    dossierId: DossierId,
    entries: readonly StaleDocumentMark[],
    tx: TransactionContext
  ): Promise<readonly BelgeRef[]>;
}

export interface Clock {
  now(): Date;
  nowIso(): string;
  nowMs(): number;
}

export interface IdGen {
  nextId(prefix?: string): string;
}

export type ProposalStatus = 'pending' | 'applied' | 'rejected' | 'expired';

export interface ChangeProposal {
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly source: ChangeSource;
  readonly changes: readonly ItemChange[];
  readonly report: ImpactReport;
  /** Content-derived composite revision fingerprint (ADR-5) */
  readonly dossierRevision: string;
  /** Per-item content revision fingerprints at proposal time */
  readonly itemRevisions: Readonly<Record<string, string>>;
  readonly status: ProposalStatus;
  readonly createdAt: string;
  readonly createdAtMs: number;
  /** Optional UX TTL timestamp; never accepted as the sole concurrency check */
  readonly expiresAtMs?: number;
  readonly updatedAt: string;
  readonly rejectionReason?: string;
  readonly appliedRevision?: string;
}

export interface ProposalStatusUpdateMeta {
  readonly rejectionReason?: string;
  readonly appliedRevision?: string;
}

export interface ProposalStore {
  save(proposal: ChangeProposal): Promise<void>;
  get(proposalId: string): Promise<ChangeProposal | null>;
  updateStatus(
    proposalId: string,
    status: ProposalStatus,
    updatedAt: string,
    meta?: ProposalStatusUpdateMeta
  ): Promise<void>;
  delete(proposalId: string): Promise<void>;
}

export interface DependencyRegistryProvider {
  getRegistry(): Promise<DependencyRegistry> | DependencyRegistry;
}
