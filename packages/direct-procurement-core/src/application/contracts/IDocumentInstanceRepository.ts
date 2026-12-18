import type {
  DocumentInstance,
  DocumentRevisionReason,
  DocumentRevisionRecord,
  DocumentScopeType,
} from "../../domain/documents/DocumentInstance";

export interface CreateDocumentInstanceRepoInput {
  documentId: string;
  dosyaId: number;
  sablonId?: number | null;
  sablonKodu: string;
  scopeType: DocumentScopeType;
  scopeId: string | null;
  scopeKey: string;
  title?: string | null;
  data: Record<string, unknown>;
  sablonVersiyon?: number;
  isLocked?: boolean;
  createdBy?: number | null;
  revisionReason?: DocumentRevisionReason | string;
}

export interface SaveDocumentInstanceRepoInput {
  documentId: string;
  dosyaId: number;
  sablonKodu: string;
  sablonId?: number | null;
  candidateKeys?: string[];
  title?: string | null;
  data: Record<string, unknown>;
  expectedVersion?: number;
  sablonVersiyon?: number;
  isLocked?: boolean;
  allowUnlock?: boolean;
  updatedBy?: number | null;
  revisionReason?: DocumentRevisionReason | string | null;
  syncDossierHeader?: {
    sunulacakMakam?: string | null;
  };
}

export type SaveDocumentInstanceRepoOutcome =
  | { status: "saved"; record: DocumentInstance }
  | { status: "not_found" }
  | { status: "locked"; record: DocumentInstance }
  | {
      status: "conflict";
      expectedVersion: number;
      actualVersion: number;
      serverRecord: DocumentInstance;
    };

export interface DeleteDocumentInstanceRepoInput {
  documentId: string;
  reason?: string;
  archiveBeforeDelete?: boolean;
  deletedBy?: number | null;
}

export type DeleteDocumentInstanceRepoOutcome =
  | { status: "deleted" }
  | { status: "not_found" }
  | { status: "locked"; record: DocumentInstance };

export interface IDocumentInstanceRepository {
  findByDocumentId(documentId: string): Promise<DocumentInstance | null>;

  findByLookup(params: {
    dosyaId: number;
    sablonKodu: string;
    candidateKeys?: string[];
    scopeKey?: string;
  }): Promise<DocumentInstance | null>;

  listByDosyaId(
    dosyaId: number,
    filter?: {
      sablonKodu?: string;
      candidateKeys?: string[];
      scopeType?: DocumentScopeType;
      scopeId?: string;
      includeCopies?: boolean;
    },
  ): Promise<DocumentInstance[]>;

  create(input: CreateDocumentInstanceRepoInput): Promise<DocumentInstance>;

  saveWithVersion(
    input: SaveDocumentInstanceRepoInput,
  ): Promise<SaveDocumentInstanceRepoOutcome>;

  deleteByDocumentId(
    input: DeleteDocumentInstanceRepoInput,
  ): Promise<DeleteDocumentInstanceRepoOutcome>;

  listRevisions(documentId: string): Promise<DocumentRevisionRecord[]>;
}
