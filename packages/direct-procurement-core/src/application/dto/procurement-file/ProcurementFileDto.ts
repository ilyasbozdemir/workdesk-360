import type {
    BudgetType,
    ContractType,
    ProcurementFileType,
} from "../../../domain/procurement-file/ProcurementFile";

export interface ProcurementFileExtraWriteFields {
    description?: string | null;
    openingDate?: string | null;
    workDefinition?: string | null;
    additionalHeaderLine?: string | null;
    placeOfNeed?: string | null;
    eBudget?: string | null;
    functionalCode?: string | null;
    accountingUnit?: string | null;
    spendingUnit?: string | null;
    financingCode?: string | null;
    economicCode?: string | null;
    tenderType?: string | null;
    tenderMethod?: string | null;
    hasSubcontractor?: boolean;
    allowsPartialOffers?: boolean;
    investmentProjectNumber?: string | null;
    projectId?: number | null;
    projectName?: string | null;
    tags?: string[] | string | null;
    hasAdvancePayment?: boolean;
    isMultiYear?: boolean;
    requiresContract?: boolean;
    commissionSeedStatus?: number | null;
    workDescriptionItems?: string[] | string | null;
    estimatedCostCalculation?: string | null;
    estimatedCostIncludesVat?: boolean;
    vatRate?: string | null;
    calculationBasis?: string | null;
    commissionOpinion?: string | null;
    isMedicalDeviceProcurement?: boolean;
    contactPersonId?: number | null;
    offerDeadline?: string | null;
    deliveryDate?: string | null;
    deliveryDays?: number;
    budgetCode?: string;
    procurementDate?: string | null;
    winningCompanyId?: number | null;
    approvingPersonnelId?: number | null;
    preparingPersonnelId?: number | null;
    requestingPersonnelId?: number | null;
    presentingPersonnelId?: number | null;
    stageId?: number | null;
    legislationId?: number | null;
    processTemplateId?: number | null;
    notes?: string | null;
    repetitionNumber?: number | null;
    status?: string;
    ekapNumber?: string | null;
    isEkapSent?: boolean;
    orderedDocuments?: string[] | string | null;
    starredDocuments?: string[] | string | null;
    skippedDocuments?: string[] | string | null;
    source?: string | null;
    transferGroupId?: string | null;
    sourceRecordId?: string | null;
    isLocked?: boolean;
    lockReason?: string | null;
    templatePreferences?: Record<string, unknown> | null;
    presentedAuthority?: string;
}

export interface CreateProcurementFileDto extends ProcurementFileExtraWriteFields {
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
    resolveNumberCollision?: boolean;
}

export interface UpdateProcurementFileDto extends ProcurementFileExtraWriteFields {
    subject?: string;
    procurementNumber?: string;
    documentNumber?: string;
    procurementType?: ProcurementFileType;
    budgetYear?: number;
    budgetType?: BudgetType;
    contractType?: ContractType;
    unitId?: number;
    unitName?: string;
    estimatedCost?: number;
    estimatedCostDate?: string | null;
    priceResearchApprovalStatus?: "taslak" | "onaylandi" | null;
    priceResearchApprovalDate?: string | null;
    archiveChecklist?: string | null;
    archiveLocation?: string | null;
    archiveFolderNo?: string | null;
    archiveShelfNo?: string | null;
    isClosed?: boolean;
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
    winningCompanyId?: number;
    winningCompanyName?: string;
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
