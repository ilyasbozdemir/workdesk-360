import type {
    BudgetType,
    ContractType,
    ProcurementFileType,
} from "../../../domain/procurement-file/ProcurementFile";

export interface CreateProcurementFileDto {
    subject: string;
    procurementType: ProcurementFileType;
    procurementNumber?: string;
    documentNumber?: string;
    budgetYear?: number;
    budgetType?: BudgetType;
    unitId?: number;
    unitName?: string;
    contractType?: ContractType;
    estimatedCost?: number;
}

export interface UpdateProcurementFileDto {
    subject?: string;
    description?: string;
    procurementNumber?: string;
    documentNumber?: string;
    procurementType?: ProcurementFileType;
    budgetYear?: number;
    budgetType?: BudgetType;
    contractType?: ContractType;
    presentedAuthority?: string;
    unitId?: number;
    unitName?: string;
    budgetCode?: string;
    estimatedCost?: number;
    deliveryDays?: number;
    deliveryDate?: string | null;
    requiresContract?: boolean;
    calculationBasis?: string | null;
    estimatedCostDate?: string | null;
    procurementDate?: string | null;
    priceResearchApprovalStatus?: "taslak" | "onaylandi" | null;
    priceResearchApprovalDate?: string | null;
    archiveChecklist?: string | null;
    archiveLocation?: string | null;
    archiveFolderNo?: string | null;
    archiveShelfNo?: string | null;
    isClosed?: boolean;
    status?: string;
    isLocked?: boolean;
    lockReason?: string | null;
    templatePreferences?: Record<string, unknown> | null;
    templatePreferencesPatch?: Record<string, unknown>;
}

export interface ListProcurementFilesFilter {
    year?: number;
    activeOnly?: boolean;
    procurementNumber?: string;
}

export interface ProcurementFilePermissionsDto {
    canEdit?: boolean;
    canApprove?: boolean;
    canDelete?: boolean;
    reason?: string;
}

/**
 * ProcurementFileDto
 *
 * Hem liste hem detay ekranının ortak tükettiği temel DTO.
 * Farklı mapper'lar bu DTO'dan farklı ViewModel'ler üretir.
 */
export interface ProcurementFileDto {
    id: number;
    subject: string;
    procurementNumber?: string;
    documentNumber?: string;
    procurementType: string;
    status: string;
    isLocked: boolean;
    lockReason?: string;
    estimatedCost: number;
    totalAmount?: number;
    budgetYear?: number;
    budgetType?: string;
    contractType?: string;
    deliveryDays?: number;
    deliveryDate?: string;
    requiresContract?: boolean;
    calculationBasis?: string;
    estimatedCostDate?: string;
    procurementDate?: string;
    priceResearchApprovalStatus?: string;
    priceResearchApprovalDate?: string | null;
    archiveChecklist?: string | null;
    archiveLocation?: string;
    archiveFolderNo?: string;
    archiveShelfNo?: string;
    isClosed?: boolean;
    templatePreferences?: Record<string, unknown>;
    unitName?: string;
    createdAt?: string | Date;
    updatedAt?: string | Date;
    permissions?: ProcurementFilePermissionsDto;
}
