import { ImpactAnalyzer } from '../../domain/analyzer';
import type { DomainEventBus } from '../../domain/events';
import {
  computeDossierRevisionState,
  hasItemChangedSinceProposal,
  isProtectedDocumentStatus,
  type BelgeRef,
  type DossierId,
  type ImpactReport,
} from '../../domain/models';
import type {
  Clock,
  DependencyRegistryProvider,
  DocStatusRepo,
  ItemRepo,
  ProposalStore,
  StaleDocumentMark,
  UnitOfWork,
} from '../ports';

export type ApplyFailureCode =
  | 'PROPOSAL_NOT_FOUND'
  | 'PROPOSAL_ALREADY_PROCESSED'
  | 'PROPOSAL_EXPIRED'
  | 'REVISION_MISMATCH'
  | 'STALE_PROPOSAL'
  | 'GUARD_LOCKED'
  | 'CONFIRMATION_REQUIRED'
  | 'TRANSACTION_FAILED';

export interface ApplyProposalInput {
  readonly proposalId: string;
  /** Optional optimistic revision check provided by the caller */
  readonly expectedRevision?: string;
  /** Required when guardLevel === 'warn' */
  readonly confirmed?: boolean;
}

export interface ApplyProposalSuccess {
  readonly ok: true;
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly previousRevision: string;
  readonly nextRevision: string;
  readonly affectedItemCount: number;
  readonly staledDocuments: readonly BelgeRef[];
  readonly preservedProtectedDocuments: readonly BelgeRef[];
  readonly report: ImpactReport;
  readonly appliedAt: string;
}

export interface ApplyProposalFailure {
  readonly ok: false;
  readonly code: ApplyFailureCode;
  readonly message: string;
  readonly proposalId: string;
  readonly report?: ImpactReport;
}

export type ApplyProposalResult = ApplyProposalSuccess | ApplyProposalFailure;

class ControlledApplyAbortError extends Error {
  constructor(
    public readonly code: ApplyFailureCode,
    message: string,
    public readonly report?: ImpactReport
  ) {
    super(message);
    this.name = 'ControlledApplyAbortError';
  }
}

export interface ApplyProposalDeps {
  readonly itemRepo: Pick<
    ItemRepo,
    'listByDossier' | 'getDossierStage' | 'listIrreversibles' | 'applyChanges'
  >;
  readonly docStatusRepo: DocStatusRepo;
  readonly unitOfWork: UnitOfWork;
  readonly registryProvider: DependencyRegistryProvider;
  readonly proposalStore: ProposalStore;
  readonly clock: Clock;
  readonly analyzer: ImpactAnalyzer;
  readonly eventBus?: DomainEventBus;
}

/**
 * Applies a previously analyzed ChangeProposal atomically inside a single UnitOfWork:
 * 1. Re-verifies content revisions of both the dossier and individual items inside the transaction.
 * 2. Re-evaluates RiskPolicy guard against fresh state (`locked` aborts; `warn` requires `confirmed`).
 * 3. Writes item mutations and marks affected unsigned documents `stale` in the SAME transaction,
 *    while strictly preserving `signed` and `completed` documents.
 * 4. Emits domain events ONLY AFTER transaction commit succeeds.
 */
export class ApplyProposalUseCase {
  constructor(private readonly deps: ApplyProposalDeps) {}

  async execute(input: ApplyProposalInput): Promise<ApplyProposalResult> {
    const proposal = await this.deps.proposalStore.get(input.proposalId);
    if (!proposal) {
      return {
        ok: false,
        code: 'PROPOSAL_NOT_FOUND',
        message: `Değişiklik önerisi bulunamadı: ${input.proposalId}`,
        proposalId: input.proposalId,
      };
    }

    if (proposal.status !== 'pending') {
      return {
        ok: false,
        code: 'PROPOSAL_ALREADY_PROCESSED',
        message: `Değişiklik önerisi zaten işlenmiş (durum: ${proposal.status}).`,
        proposalId: input.proposalId,
        report: proposal.report,
      };
    }

    const nowMs = this.deps.clock.nowMs();
    const nowIso = this.deps.clock.nowIso();

    if (proposal.expiresAtMs !== undefined && nowMs > proposal.expiresAtMs) {
      await this.deps.proposalStore.updateStatus(
        proposal.proposalId,
        'expired',
        nowIso
      );
      return {
        ok: false,
        code: 'PROPOSAL_EXPIRED',
        message: 'Değişiklik önerisinin geçerlilik süresi doldu; lütfen yeniden analiz çalıştırın.',
        proposalId: input.proposalId,
        report: proposal.report,
      };
    }

    if (
      input.expectedRevision !== undefined &&
      input.expectedRevision !== proposal.dossierRevision
    ) {
      return {
        ok: false,
        code: 'REVISION_MISMATCH',
        message:
          'Beklenen dosya revizyonu öneri revizyonu ile eşleşmiyor; işlem reddedildi.',
        proposalId: input.proposalId,
        report: proposal.report,
      };
    }

    const registry = await Promise.resolve(
      this.deps.registryProvider.getRegistry()
    );

    try {
      const committed = await this.deps.unitOfWork.runInTransaction(
        async (tx) => {
          const [freshItems, freshStage, freshDocs, freshIrreversibles] =
            await Promise.all([
              this.deps.itemRepo.listByDossier(proposal.dossierId, tx),
              this.deps.itemRepo.getDossierStage(proposal.dossierId, tx),
              this.deps.docStatusRepo.listByDossier(proposal.dossierId, tx),
              this.deps.itemRepo.listIrreversibles(proposal.dossierId, tx),
            ]);

          const currentRevState = computeDossierRevisionState({
            stage: freshStage,
            items: freshItems,
            documents: freshDocs,
            irreversibles: freshIrreversibles,
          });

          if (
            currentRevState.dossierRevision !== proposal.dossierRevision ||
            hasItemChangedSinceProposal(
              proposal.itemRevisions,
              currentRevState.itemRevisions
            )
          ) {
            throw new ControlledApplyAbortError(
              'STALE_PROPOSAL',
              'Öneri oluşturulduktan sonra dosya veya kalem verileri değişti; bayat öneri uygulanamaz.',
              proposal.report
            );
          }

          const freshReport = this.deps.analyzer.analyze({
            dossierId: proposal.dossierId,
            changes: proposal.changes,
            registry,
            stage: freshStage,
            documents: freshDocs,
            irreversibles: freshIrreversibles,
            source: proposal.source,
            analyzedAt: nowIso,
            includeUnmaterializedTemplates: false,
          });

          if (freshReport.guardLevel === 'locked') {
            throw new ControlledApplyAbortError(
              'GUARD_LOCKED',
              freshReport.guardReasons.join(' ') ||
                'Koruma politikası gereği değişiklik kilitlenmiştir.',
              freshReport
            );
          }

          if (freshReport.guardLevel === 'warn' && input.confirmed !== true) {
            throw new ControlledApplyAbortError(
              'CONFIRMATION_REQUIRED',
              freshReport.guardReasons.join(' ') ||
                'Bu değişiklik için açık kullanıcı onayı gereklidir.',
              freshReport
            );
          }

          // 1. Apply item changes inside the transaction
          const writeRes = await this.deps.itemRepo.applyChanges(
            proposal.dossierId,
            proposal.changes,
            tx
          );

          // 2. Partition affected documents: preserve signed/completed; mark unsigned generated/draft as stale
          const freshDocsByNormKey = new Map<string, BelgeRef[]>();
          for (const doc of freshDocs) {
            const k = registry.normalizeKey(doc.templateKey);
            const arr = freshDocsByNormKey.get(k) ?? [];
            arr.push(doc);
            freshDocsByNormKey.set(k, arr);
          }

          const preservedProtectedDocuments: BelgeRef[] = [];
          const staleMarks: StaleDocumentMark[] = [];
          const seenStaleKeys = new Set<string>();

          for (const docImpact of freshReport.documentImpacts) {
            if (!docImpact.templateKey) continue;
            // Pure informational impacts (e.g. harmless reorder) do not invalidate documents
            if (docImpact.severity === 'info') continue;

            const normKey = registry.normalizeKey(docImpact.templateKey);
            const matchingDocs = freshDocsByNormKey.get(normKey) ?? [];

            for (const doc of matchingDocs) {
              if (doc.status === 'missing') continue;
              if (isProtectedDocumentStatus(doc.status) || Boolean(doc.isSigned)) {
                preservedProtectedDocuments.push(doc);
                continue;
              }
              const dedupeKey = `${doc.templateKey}:${String(doc.documentId ?? '')}`;
              if (!seenStaleKeys.has(dedupeKey)) {
                seenStaleKeys.add(dedupeKey);
                staleMarks.push({
                  templateKey: doc.templateKey,
                  documentId: doc.documentId,
                  severity: docImpact.severity,
                  reason: docImpact.reason,
                  staleSince: nowIso,
                });
              }
            }
          }

          const staledDocuments =
            staleMarks.length > 0
              ? await this.deps.docStatusRepo.markStale(
                  proposal.dossierId,
                  staleMarks,
                  tx
                )
              : [];

          const updatedDocs = await this.deps.docStatusRepo.listByDossier(
            proposal.dossierId,
            tx
          );
          const nextRevState = computeDossierRevisionState({
            stage: freshStage,
            items: writeRes.updatedItems,
            documents: updatedDocs,
            irreversibles: freshIrreversibles,
          });

          return {
            freshReport,
            affectedItemCount: writeRes.affectedCount,
            staledDocuments,
            preservedProtectedDocuments,
            nextRevision: nextRevState.dossierRevision,
          };
        }
      );

      await this.deps.proposalStore.updateStatus(
        proposal.proposalId,
        'applied',
        nowIso,
        { appliedRevision: committed.nextRevision }
      );

      if (this.deps.eventBus) {
        await this.deps.eventBus.publish({
          type: 'impact:applied',
          proposalId: proposal.proposalId,
          dossierId: proposal.dossierId,
          source: proposal.source,
          previousRevision: proposal.dossierRevision,
          nextRevision: committed.nextRevision,
          changes: proposal.changes,
          report: committed.freshReport,
          staledDocuments: committed.staledDocuments,
          preservedProtectedDocuments: committed.preservedProtectedDocuments,
          occurredAt: nowIso,
        });

        if (committed.staledDocuments.length > 0) {
          await this.deps.eventBus.publish({
            type: 'documents:staled',
            proposalId: proposal.proposalId,
            dossierId: proposal.dossierId,
            documents: committed.staledDocuments,
            occurredAt: nowIso,
          });
        }
      }

      return {
        ok: true,
        proposalId: proposal.proposalId,
        dossierId: proposal.dossierId,
        previousRevision: proposal.dossierRevision,
        nextRevision: committed.nextRevision,
        affectedItemCount: committed.affectedItemCount,
        staledDocuments: committed.staledDocuments,
        preservedProtectedDocuments: committed.preservedProtectedDocuments,
        report: committed.freshReport,
        appliedAt: nowIso,
      };
    } catch (err) {
      if (err instanceof ControlledApplyAbortError) {
        return {
          ok: false,
          code: err.code,
          message: err.message,
          proposalId: proposal.proposalId,
          report: err.report ?? proposal.report,
        };
      }

      const errMsg =
        err instanceof Error
          ? err.message
          : ' İşlem sırasında beklenmeyen transaction hatası oluştu.';

      return {
        ok: false,
        code: 'TRANSACTION_FAILED',
        message: errMsg,
        proposalId: proposal.proposalId,
        report: proposal.report,
      };
    }
  }
}
