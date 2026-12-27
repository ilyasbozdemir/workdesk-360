import type { AppError, Result } from "@worksuite-360/core";
import type {
    CloneDossierSource,
    CloneDossierCustomOptions,
    CloneDossierResult,
} from "../usecases/CloneDossier";

export interface DossierCounts {
    itemCount: number;
    firmCount: number;
    commissionCount: number;
}

export interface CloneDossierCommand {
    sourceDossierId: number;
    sourceOverride?: CloneDossierSource;
    existingFiles?: readonly CloneDossierSource[];
    options?: CloneDossierCustomOptions;
}

export interface IDossierCloneRepository {
    calculateNextTeminNo(
        targetYear: number,
        existingFiles?: readonly CloneDossierSource[],
    ): Promise<string>;

    getDossierCounts(dosyaId: number): Promise<DossierCounts>;

    cloneDossier(
        command: CloneDossierCommand,
    ): Promise<Result<CloneDossierResult, AppError>>;
}
