import type { AppError, IRepository, Result } from "@worksuite-360/core";
import type { ProcurementFile } from "../../domain/procurement-file/ProcurementFile";

export interface IProcurementFileRepository extends IRepository<ProcurementFile, number> {
    findByNumber(procurementNumber: string): Promise<ProcurementFile | null>;
    findByYear(year: number): Promise<ProcurementFile[]>;
    findActiveFiles(): Promise<ProcurementFile[]>;
    findAll?(options?: { includeDeleted?: boolean }): Promise<ProcurementFile[]>;
    hardDelete?(id: number): Promise<Result<void, AppError>>;
    bulkDelete?(ids: number[]): Promise<Result<void, AppError>>;
    bulkHardDelete?(ids: number[]): Promise<Result<void, AppError>>;
}
