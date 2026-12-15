import { describe, expect, it } from 'vitest';
import {
  ChangeImpactGateway,
  InMemoryDomainEventBus,
  InMemoryProposalStore,
  SequentialIdGen,
  type BelgeRef,
  type ChangeImpactDomainEvent,
  type Clock,
  type DocStatusRepo,
  type DossierId,
  type DossierStage,
  type Irreversible,
  type Item,
  type ItemApplyWriteResult,
  type ItemChange,
  type ItemRepo,
  type StaleDocumentMark,
  type TransactionContext,
  type UnitOfWork,
} from '../../src';

/**
 * Transactional in-memory test harness simulating atomic snapshot/rollback semantics
 * so UnitOfWork atomicity, write counts, and concurrency behavior can be verified rigorously.
 */
function createGatewayTestHarness(initial?: {
  readonly stage?: DossierStage;
  readonly items?: readonly Item[];
  readonly documents?: readonly BelgeRef[];
  readonly irreversibles?: readonly Irreversible[];
  readonly failOnMarkStale?: boolean;
}) {
  let committedStage: DossierStage = initial?.stage ?? 'documents-generated';
  let committedItems: Item[] = [...(initial?.items ?? [])];
  let committedDocs: BelgeRef[] = [...(initial?.documents ?? [])];
  let committedIrreversibles: Irreversible[] = [...(initial?.irreversibles ?? [])];

  let stagedItems: Item[] | null = null;
  let stagedDocs: BelgeRef[] | null = null;
  let activeTxId: string | null = null;

  let applyChangesCallCount = 0;
  let markStaleCallCount = 0;
  let failOnMarkStale = Boolean(initial?.failOnMarkStale);
  let nowMs = 1_700_000_000_000;

  const clock: Clock = {
    now: () => new Date(nowMs),
    nowIso: () => new Date(nowMs).toISOString(),
    nowMs: () => nowMs,
  };

  const unitOfWork: UnitOfWork = {
    async runInTransaction<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T> {
      const tx: TransactionContext = { transactionId: `tx_${Date.now()}` };
      activeTxId = tx.transactionId;
      stagedItems = committedItems.map((i) => ({ ...i }));
      stagedDocs = committedDocs.map((d) => ({ ...d }));

      try {
        const result = await work(tx);
        // Atomic commit
        committedItems = stagedItems;
        committedDocs = stagedDocs;
        return result;
      } finally {
        activeTxId = null;
        stagedItems = null;
        stagedDocs = null;
      }
    },
  };

  const assertActiveTx = (tx: TransactionContext) => {
    if (!tx || tx.transactionId !== activeTxId || !stagedItems || !stagedDocs) {
      throw new Error('Write attempted outside active UnitOfWork transaction!');
    }
  };

  const itemRepo: ItemRepo = {
    async listByDossier(dossierId: DossierId, tx?: TransactionContext) {
      const source = tx && stagedItems ? stagedItems : committedItems;
      return source.filter((i) => String(i.dossierId) === String(dossierId));
    },
    async getDossierStage() {
      return committedStage;
    },
    async listIrreversibles(dossierId: DossierId) {
      return committedIrreversibles.filter(
        (ir) => String(ir.dossierId) === String(dossierId)
      );
    },
    async applyChanges(
      dossierId: DossierId,
      changes: readonly ItemChange[],
      tx: TransactionContext
    ): Promise<ItemApplyWriteResult> {
      assertActiveTx(tx);
      applyChangesCallCount += 1;
      let next = [...stagedItems!];

      for (const ch of changes) {
        if (ch.kind === 'update') {
          next = next.map((item) => {
            if (String(item.id) !== String(ch.itemId)) return item;
            const updated: Record<string, unknown> = { ...item };
            for (const d of ch.fieldDeltas) {
              updated[d.field] = d.nextValue;
            }
            return updated as unknown as Item;
          });
        } else if (ch.kind === 'reorder') {
          next = next.map((item) =>
            String(item.id) === String(ch.itemId)
              ? { ...item, sira: ch.nextSira }
              : item
          );
        } else if (ch.kind === 'delete') {
          next = next.filter((item) => String(item.id) !== String(ch.itemId));
        } else if (ch.kind === 'create') {
          next.push({
            id: ch.values.id ?? `new_${next.length + 1}`,
            dossierId,
            ...ch.values,
          });
        }
      }

      stagedItems = next;
      return {
        updatedItems: next.filter((i) => String(i.dossierId) === String(dossierId)),
        affectedCount: changes.length,
      };
    },
  };

  const docStatusRepo: DocStatusRepo = {
    async listByDossier(_dossierId: DossierId, tx?: TransactionContext) {
      return tx && stagedDocs ? [...stagedDocs] : [...committedDocs];
    },
    async markStale(
      _dossierId: DossierId,
      entries: readonly StaleDocumentMark[],
      tx: TransactionContext
    ): Promise<readonly BelgeRef[]> {
      assertActiveTx(tx);
      markStaleCallCount += 1;
      if (failOnMarkStale) {
        throw new Error('Simulated SQLite disk full error while marking documents stale');
      }

      const staleKeys = new Set(entries.map((e) => e.templateKey));
      const staledResult: BelgeRef[] = [];

      stagedDocs = stagedDocs!.map((doc) => {
        if (!staleKeys.has(doc.templateKey)) return doc;
        const updated: BelgeRef = {
          ...doc,
          status: 'stale',
          updatedAt: clock.nowIso(),
        };
        staledResult.push(updated);
        return updated;
      });

      return staledResult;
    },
  };

  const eventBus = new InMemoryDomainEventBus();
  const recordedEvents: ChangeImpactDomainEvent[] = [];
  eventBus.subscribeAll((ev) => {
    recordedEvents.push(ev);
  });

  const proposalStore = new InMemoryProposalStore();
  const gateway = new ChangeImpactGateway({
    itemRepo,
    docStatusRepo,
    unitOfWork,
    proposalStore,
    clock,
    idGen: new SequentialIdGen(),
    eventBus,
  });

  return {
    gateway,
    eventBus,
    recordedEvents,
    proposalStore,
    advanceClockMs: (delta: number) => {
      nowMs += delta;
    },
    setFailOnMarkStale: (val: boolean) => {
      failOnMarkStale = val;
    },
    mutateItemOutOfBand: (itemId: number | string, patch: Partial<Item>) => {
      committedItems = committedItems.map((it) =>
        String(it.id) === String(itemId) ? { ...it, ...patch } : it
      );
    },
    setStageOutOfBand: (nextStage: DossierStage) => {
      committedStage = nextStage;
    },
    getCommittedItems: () => [...committedItems],
    getCommittedDocs: () => [...committedDocs],
    getWriteCounts: () => ({
      applyChangesCallCount,
      markStaleCallCount,
    }),
  };
}

describe('ChangeImpactGateway — Propose / Apply / Reject & Concurrency Suite', () => {
  const baseItems: readonly Item[] = [
    {
      id: 1,
      dossierId: 42,
      kalem_adi: 'A4 Fotokopi Kağıdı',
      aciklama: '80 gr 1. hamur',
      miktar: 100,
      birim: 'Paket',
      kdv: 20,
      tasinir_kodu: '150.01.01',
      sira: 1,
    },
  ];

  const baseDocs: readonly BelgeRef[] = [
    { templateKey: 'ihtiyac-listesi', title: 'İhtiyaç Listesi', status: 'generated' },
    { templateKey: 'harcama-talimati', title: 'Harcama Talimatı', status: 'generated' },
  ];

  it('1. Propose işlemi hiçbir DB yazması yapmaz ve impact:analyzed olayı üretir', async () => {
    const h = createGatewayTestHarness({ items: baseItems, documents: baseDocs });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 100, nextValue: 150 }],
        },
      ],
    });

    expect(proposal.proposalId).toBe('prop_000001');
    expect(proposal.dossierRevision).toMatch(/^rev_[0-9a-f]{16}$/);
    expect(h.getWriteCounts()).toEqual({
      applyChangesCallCount: 0,
      markStaleCallCount: 0,
    });
    expect(h.getCommittedItems()[0]?.miktar).toBe(100);
    expect(h.recordedEvents.map((e) => e.type)).toEqual(['impact:analyzed']);
  });

  it('2. Apply geçerli proposal için kalemi günceller ve etkilenen belgeleri aynı UnitOfWork içinde stale yapar', async () => {
    const h = createGatewayTestHarness({ items: baseItems, documents: baseDocs });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 100, nextValue: 150 }],
        },
      ],
    });

    // Warn seviyesinde onaysız çağrı engellenir
    const unconfirmed = await h.gateway.apply({
      proposalId: proposal.proposalId,
      confirmed: false,
    });
    expect(unconfirmed.ok).toBe(false);
    if (!unconfirmed.ok) {
      expect(unconfirmed.code).toBe('CONFIRMATION_REQUIRED');
    }

    // Onaylı çağrı başarıyla uygulanır
    const applied = await h.gateway.apply({
      proposalId: proposal.proposalId,
      expectedRevision: proposal.dossierRevision,
      confirmed: true,
    });

    expect(applied.ok).toBe(true);
    if (applied.ok) {
      expect(applied.nextRevision).not.toBe(applied.previousRevision);
      expect(applied.staledDocuments.map((d) => d.templateKey)).toEqual([
        'ihtiyac-listesi',
        'harcama-talimati',
      ]);
    }

    expect(h.getCommittedItems()[0]?.miktar).toBe(150);
    expect(h.getCommittedDocs().every((d) => d.status === 'stale')).toBe(true);
    expect(h.recordedEvents.map((e) => e.type)).toEqual([
      'impact:analyzed',
      'impact:applied',
      'documents:staled',
    ]);
  });

  it('3. Eski expectedRevision ile çağrılan apply işlemi REVISION_MISMATCH ile reddedilir', async () => {
    const h = createGatewayTestHarness({ items: baseItems, documents: baseDocs });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 100, nextValue: 120 }],
        },
      ],
    });

    const res = await h.gateway.apply({
      proposalId: proposal.proposalId,
      expectedRevision: 'rev_000000000000dead',
      confirmed: true,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('REVISION_MISMATCH');
    }
    expect(h.getCommittedItems()[0]?.miktar).toBe(100);
    expect(h.recordedEvents.some((e) => e.type === 'impact:applied')).toBe(false);
  });

  it('4. Proposal sonrasında kalem başka bir akıştan değişirse TTL geçerli olsa bile STALE_PROPOSAL ile reddedilir', async () => {
    const h = createGatewayTestHarness({ items: baseItems, documents: baseDocs });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      ttlMs: 60_000,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 100, nextValue: 120 }],
        },
      ],
    });

    // Yalnızca 1 saniye geçti (TTL dolmadı), ancak başka pencere kalemi değiştirdi!
    h.advanceClockMs(1_000);
    h.mutateItemOutOfBand(1, { miktar: 999 });

    const res = await h.gateway.apply({
      proposalId: proposal.proposalId,
      confirmed: true,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('STALE_PROPOSAL');
    }
    expect(h.getCommittedItems()[0]?.miktar).toBe(999);
    expect(h.recordedEvents.some((e) => e.type === 'impact:applied')).toBe(false);
  });

  it('5. Guard seviyesi locked ise apply işlemi GUARD_LOCKED ile reddedilir', async () => {
    const h = createGatewayTestHarness({
      stage: 'approved',
      items: baseItems,
      documents: [{ templateKey: 'dogrudan-temin-onay-belgesi', status: 'signed', isSigned: true }],
    });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 100, nextValue: 200 }],
        },
      ],
    });

    expect(proposal.report.guardLevel).toBe('locked');

    const res = await h.gateway.apply({
      proposalId: proposal.proposalId,
      confirmed: true,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('GUARD_LOCKED');
    }
    expect(h.getCommittedItems()[0]?.miktar).toBe(100);
  });

  it('6. Transaction başarısız olursa UnitOfWork atomik rollback yapar ve başarılı işlem eventi yayınlanmaz', async () => {
    const h = createGatewayTestHarness({
      items: baseItems,
      documents: baseDocs,
      failOnMarkStale: true,
    });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 100, nextValue: 150 }],
        },
      ],
    });

    const res = await h.gateway.apply({
      proposalId: proposal.proposalId,
      confirmed: true,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('TRANSACTION_FAILED');
    }

    // Kalem yazması yapılmış olsa bile markStale patladığı için UnitOfWork rollback yaptı!
    expect(h.getCommittedItems()[0]?.miktar).toBe(100);
    expect(h.getCommittedDocs().every((d) => d.status === 'generated')).toBe(true);

    // Başarılı işlem event'i KESİNLİKLE yayınlanmamalı
    expect(h.recordedEvents.some((e) => e.type === 'impact:applied')).toBe(false);
    expect(h.recordedEvents.some((e) => e.type === 'documents:staled')).toBe(false);
  });

  it('7. Signed ve completed durumundaki belgeler korunur; stale olarak üzerine yazılmaz', async () => {
    const h = createGatewayTestHarness({
      stage: 'approved',
      items: baseItems,
      documents: [
        {
          templateKey: 'ihtiyac-listesi',
          title: 'İhtiyaç Listesi (İmzalı)',
          status: 'signed',
          isSigned: true,
        },
        {
          templateKey: 'teknik-sartname',
          title: 'Teknik Şartname (Taslak Üretilmiş)',
          status: 'generated',
        },
      ],
    });

    // Onay sonrası aciklama değişikliği: R09 kuralı ile warn verir, imzalı belge korunur!
    const proposal = await h.gateway.propose({
      dossierId: 42,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [
            { field: 'aciklama', previousValue: '80 gr 1. hamur', nextValue: '90 gr ekstra beyaz' },
          ],
        },
      ],
    });

    expect(proposal.report.guardLevel).toBe('warn');

    const applied = await h.gateway.apply({
      proposalId: proposal.proposalId,
      confirmed: true,
    });

    expect(applied.ok).toBe(true);
    if (applied.ok) {
      expect(applied.staledDocuments.map((d) => d.templateKey)).toEqual(['teknik-sartname']);
      expect(applied.preservedProtectedDocuments.map((d) => d.templateKey)).toEqual([
        'ihtiyac-listesi',
      ]);
    }

    const docsAfter = h.getCommittedDocs();
    expect(docsAfter.find((d) => d.templateKey === 'ihtiyac-listesi')?.status).toBe('signed');
    expect(docsAfter.find((d) => d.templateKey === 'teknik-sartname')?.status).toBe('stale');
  });

  it('8. Reject işlemi veritabanına dokunmadan öneriyi reddeder ve impact:rejected yayınlar', async () => {
    const h = createGatewayTestHarness({ items: baseItems, documents: baseDocs });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'kalem_adi', previousValue: 'A4', nextValue: 'A3' }],
        },
      ],
    });

    const rejected = await h.gateway.reject({
      proposalId: proposal.proposalId,
      reason: 'Kullanıcı düzenlemeden vazgeçti.',
    });

    expect(rejected.ok).toBe(true);
    if (rejected.ok) {
      expect(rejected.status).toBe('rejected');
      expect(rejected.reason).toBe('Kullanıcı düzenlemeden vazgeçti.');
    }

    expect(h.getWriteCounts()).toEqual({
      applyChangesCallCount: 0,
      markStaleCallCount: 0,
    });
    expect(h.recordedEvents.map((e) => e.type)).toEqual([
      'impact:analyzed',
      'impact:rejected',
    ]);

    // Reddedilmiş öneri sonradan uygulanamaz
    const retryApply = await h.gateway.apply({
      proposalId: proposal.proposalId,
      confirmed: true,
    });
    expect(retryApply.ok).toBe(false);
    if (!retryApply.ok) {
      expect(retryApply.code).toBe('PROPOSAL_ALREADY_PROCESSED');
    }
  });

  it('9. Excel toplu düzenleme (bulk apply) tek bir impact:applied olayı üretir ve alt kalemleri içinde taşır', async () => {
    const h = createGatewayTestHarness({
      items: [
        ...baseItems,
        {
          id: 2,
          dossierId: 42,
          kalem_adi: 'Tükenmez Kalem',
          miktar: 50,
          birim: 'Adet',
          kdv: 20,
          sira: 2,
        },
      ],
      documents: baseDocs,
    });

    const proposal = await h.gateway.propose({
      dossierId: 42,
      source: 'excel-grid',
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 100, nextValue: 110 }],
          source: 'excel-grid',
        },
        {
          kind: 'update',
          itemId: 2,
          fieldDeltas: [{ field: 'miktar', previousValue: 50, nextValue: 60 }],
          source: 'excel-grid',
        },
      ],
    });

    const applied = await h.gateway.apply({
      proposalId: proposal.proposalId,
      confirmed: true,
    });

    expect(applied.ok).toBe(true);
    const appliedEvents = h.recordedEvents.filter((e) => e.type === 'impact:applied');
    expect(appliedEvents).toHaveLength(1);
    expect(appliedEvents[0]?.changes).toHaveLength(2);
  });
});
