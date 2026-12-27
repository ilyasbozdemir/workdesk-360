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
    estimatedCostCalculation?: string | null;
    estimatedCostIncludesVat?: boolean;
    vatRate?: string | null;
    ekapNumber?: string | null;
    isEkapSent?: boolean;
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
    includeDeleted?: boolean;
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
    description?: string;
    procurementNumber?: string;
    documentNumber?: string;
    openingDate?: string;
    procurementType: string;
    tenderMethod?: string;
    economicCode?: string;
    status: string;
    isLocked: boolean;
    lockReason?: string;
    isDeleted?: boolean;
    estimatedCost: number;
    estimatedCostCalculation?: string;
    estimatedCostIncludesVat?: boolean;
    vatRate?: string;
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
    unitId?: number;
    unitName?: string;
    projectId?: number;
    projectCode?: string;
    projectName?: string;
    projectColor?: string;
    tags?: string[];
    stageId?: number;
    repetitionNumber?: number;
    ekapNumber?: string;
    isEkapSent?: boolean;
    contactPersonName?: string;
    approvingPersonnelName?: string;
    presentingPersonnelName?: string;
    preparingPersonnelName?: string;
    requestingPersonnelName?: string;
    source?: string;
    sourceRecordId?: string;
    createdAt?: string | Date;
    updatedAt?: string | Date;
    permissions?: ProcurementFilePermissionsDto;
}
