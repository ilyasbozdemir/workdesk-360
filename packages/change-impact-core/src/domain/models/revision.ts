import type {
  BelgeRef,
  DossierStage,
  Irreversible,
  Item,
  ItemId,
} from './types';

export interface RevisionSnapshotInput {
  readonly stage: DossierStage;
  readonly items: readonly Item[];
  readonly documents: readonly BelgeRef[];
  readonly irreversibles: readonly Irreversible[];
}

export interface DossierRevisionState {
  readonly dossierRevision: string;
  readonly itemRevisions: Readonly<Record<string, string>>;
}

/**
 * Deterministic 64-bit FNV-1a hex fingerprint (encoded as two 32-bit halves in JS BigInt)
 * so content-based optimistic concurrency works identically in pure TypeScript
 * without relying on SQLite `updated_at` triggers or Node-only native modules (ADR-5).
 */
export function hashDeterministic(payload: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;

  for (let i = 0; i < payload.length; i++) {
    hash ^= BigInt(payload.charCodeAt(i));
    hash = (hash * prime) & mask;
  }

  return `rev_${hash.toString(16).padStart(16, '0')}`;
}

export function computeItemRevision(item: Item): string {
  const canonical = JSON.stringify([
    String(item.id),
    String(item.dossierId),
    item.kalem_adi ?? '',
    item.aciklama ?? '',
    Number(item.miktar),
    item.birim ?? '',
    item.kdv ?? null,
    item.tasinir_kodu ?? '',
    item.okas ?? '',
    item.poz_kodu ?? '',
    item.sira ?? null,
    item.gorsel ?? '',
    item.revision ?? null,
  ]);
  return hashDeterministic(canonical);
}

export function computeDossierRevisionState(
  input: RevisionSnapshotInput
): DossierRevisionState {
  const sortedItems = [...input.items].sort((a, b) =>
    String(a.id).localeCompare(String(b.id), 'en')
  );

  const itemRevisions: Record<string, string> = {};
  const itemTokens: string[] = [];
  for (const item of sortedItems) {
    const rev = computeItemRevision(item);
    itemRevisions[String(item.id)] = rev;
    itemTokens.push(`${String(item.id)}:${rev}`);
  }

  const sortedDocs = [...input.documents]
    .sort((a, b) =>
      `${a.templateKey}:${String(a.itemId ?? '')}`.localeCompare(
        `${b.templateKey}:${String(b.itemId ?? '')}`,
        'en'
      )
    )
    .map(
      (d) =>
        `${d.templateKey}|${d.status}|${Boolean(d.isSigned)}|${String(d.itemId ?? '')}|${String(d.revision ?? '')}`
    );

  const sortedIrreversibles = [...input.irreversibles]
    .sort((a, b) => a.id.localeCompare(b.id, 'en'))
    .map((ir) => `${ir.id}|${ir.kind}|${String(ir.itemId ?? '')}|${Boolean(ir.usesSequenceMatching)}`);

  const compositePayload = JSON.stringify({
    stage: input.stage,
    items: itemTokens,
    docs: sortedDocs,
    irreversibles: sortedIrreversibles,
  });

  return {
    dossierRevision: hashDeterministic(compositePayload),
    itemRevisions,
  };
}

export function hasItemChangedSinceProposal(
  proposalItemRevisions: Readonly<Record<string, string>>,
  currentItemRevisions: Readonly<Record<string, string>>,
  targetItemIds?: readonly ItemId[]
): boolean {
  if (targetItemIds && targetItemIds.length > 0) {
    for (const id of targetItemIds) {
      const key = String(id);
      if (proposalItemRevisions[key] !== currentItemRevisions[key]) {
        return true;
      }
    }
  }

  const proposalKeys = Object.keys(proposalItemRevisions);
  const currentKeys = Object.keys(currentItemRevisions);
  if (proposalKeys.length !== currentKeys.length) {
    return true;
  }

  for (const key of proposalKeys) {
    if (proposalItemRevisions[key] !== currentItemRevisions[key]) {
      return true;
    }
  }

  return false;
}
