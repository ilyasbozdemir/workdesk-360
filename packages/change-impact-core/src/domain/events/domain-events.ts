import type {
  BelgeRef,
  ChangeSource,
  DossierId,
  ImpactReport,
  ItemChange,
} from '../models';

export type DomainEventName =
  | 'impact:analyzed'
  | 'impact:applied'
  | 'impact:rejected'
  | 'documents:staled'
  | 'documents:regenerated';

export interface ImpactAnalyzedEvent {
  readonly type: 'impact:analyzed';
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly dossierRevision: string;
  readonly report: ImpactReport;
  readonly occurredAt: string;
}

export interface ImpactAppliedEvent {
  readonly type: 'impact:applied';
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly source: ChangeSource;
  readonly previousRevision: string;
  readonly nextRevision: string;
  /** Bulk changes emit ONE ImpactAppliedEvent carrying all item-level changes here */
  readonly changes: readonly ItemChange[];
  readonly report: ImpactReport;
  readonly staledDocuments: readonly BelgeRef[];
  readonly preservedProtectedDocuments: readonly BelgeRef[];
  readonly occurredAt: string;
}

export interface ImpactRejectedEvent {
  readonly type: 'impact:rejected';
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly reason: string;
  readonly report: ImpactReport;
  readonly occurredAt: string;
}

export interface DocumentsStaledEvent {
  readonly type: 'documents:staled';
  readonly proposalId: string;
  readonly dossierId: DossierId;
  readonly documents: readonly BelgeRef[];
  readonly occurredAt: string;
}

export interface DocumentsRegeneratedEvent {
  readonly type: 'documents:regenerated';
  readonly dossierId: DossierId;
  readonly documents: readonly BelgeRef[];
  readonly occurredAt: string;
}

export type ChangeImpactDomainEvent =
  | ImpactAnalyzedEvent
  | ImpactAppliedEvent
  | ImpactRejectedEvent
  | DocumentsStaledEvent
  | DocumentsRegeneratedEvent;

export type DomainEventHandler<E extends ChangeImpactDomainEvent = ChangeImpactDomainEvent> = (
  event: E
) => void | Promise<void>;

/**
 * Ephemeral in-process DomainEventBus contract.
 *
 * ARCHITECTURAL INVARIANT:
 * EventBus is NEVER a source of persistence truth. Durable state changes
 * must always commit inside `UnitOfWork` BEFORE events are published.
 */
export interface DomainEventBus {
  readonly isPersistentSourceOfTruth: false;
  publish(event: ChangeImpactDomainEvent): Promise<void>;
  subscribe<T extends DomainEventName>(
    eventType: T,
    handler: DomainEventHandler<Extract<ChangeImpactDomainEvent, { type: T }>>
  ): () => void;
  subscribeAll(handler: DomainEventHandler): () => void;
}

export class InMemoryDomainEventBus implements DomainEventBus {
  readonly isPersistentSourceOfTruth = false as const;

  private readonly typedListeners = new Map<
    DomainEventName,
    Set<DomainEventHandler<any>>
  >();
  private readonly wildcardListeners = new Set<DomainEventHandler>();

  async publish(event: ChangeImpactDomainEvent): Promise<void> {
    const specific = this.typedListeners.get(event.type);
    if (specific) {
      for (const listener of Array.from(specific)) {
        await listener(event);
      }
    }
    for (const listener of Array.from(this.wildcardListeners)) {
      await listener(event);
    }
  }

  subscribe<T extends DomainEventName>(
    eventType: T,
    handler: DomainEventHandler<Extract<ChangeImpactDomainEvent, { type: T }>>
  ): () => void {
    let set = this.typedListeners.get(eventType);
    if (!set) {
      set = new Set();
      this.typedListeners.set(eventType, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  subscribeAll(handler: DomainEventHandler): () => void {
    this.wildcardListeners.add(handler);
    return () => {
      this.wildcardListeners.delete(handler);
    };
  }
}
