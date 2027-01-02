/**
 * @packageDocumentation
 * @module @temin360/direct-procurement-core
 *
 * # Doğrudan Temin Çekirdeği (Direct Procurement Core)
 *
 * Bu paket, 4734 Sayılı Kamu İhale Kanunu Madde 22 ve ilgili Doğrudan Temin Tebliği (Mevzuat No: 40666)
 * hükümleri doğrultusunda Doğrudan Temin süreçlerinin tüm iş kurallarını (domain logic),
 * kullanım senaryolarını (use cases) ve veritabanı/IPC altyapı adaptörlerini (infrastructure)
 * Clean Architecture / Domain-Driven Design (DDD) prensipleriyle yöneten etki alanı kütüphanesidir.
 *
 * Genel WorkDesk Core altyapısı `@worksuite-360/core` paketinden tüketilir ve dışa aktarılır.
 *
 * @author WorkDesk 360 / Temin 360 Team
 * @version 1.0.0
 */

// ─── 0. GENEL WORKDESK CORE ALTYAPISI (Re-exported from @worksuite-360/core) ───
export * from "@worksuite-360/core";

// ─── 1. DOĞRUDAN TEMİN DOMAIN KATMANI (Saf İş Mantığı) ─────────────────
export * from "./domain/money";
export * from "./domain/numeric";
export * from "./domain/kik/limits";
export * from "./domain/kik/tenPercentLimit";
export * from "./domain/pricing/calculateLineTotal";
export * from "./domain/procurement-file";
export * from "./domain/procurement-file/ProcurementStageContext";
export * from "./domain/archive/ArchiveChecklistRules";
export * from "./domain/file/DirectProcurementFile";
export * from "./domain/file/NeedItem";
export * from "./domain/file/Bidder";
export * from "./domain/file/QuoteMatrix";
export * from "./domain/file/AcceptanceRecord";
export * from "./domain/file/ProcurementStages";
export * from "./domain/file/templateAliases";
export * from "./domain/file/StageTransitionRules";
export * from "./domain/file/events";
export * from "./domain/profile/DeductionRule";
export * from "./domain/profile/ProcurementProfile";
export * from "./domain/profile/profiles";
export * from "./domain/pricing/PricingBasis";
export * from "./domain/pricing/ApproximateCostCalculator";
export * from "./domain/pricing/DossierPricingEvaluator";
export * from "./domain/pricing/marketComparison";
export * from "./domain/winner/WinnerSelectionStrategy";
export * from "./domain/services/DeductionCalculator";
export * from "./domain/services/TaxDeductionSummary";
export * from "./domain/services/Md22dLimitPolicy";
export * from "./domain/tax/kdvTevkifat";
export * from "./domain/inventory/tifEligibility";
export * from "./domain/rules/priceDifferenceRuleEngine";
export * from "./domain/calendar";
export * from "./domain/supplier/firmValidation";
export * from "./domain/documents/DocumentInstance";

// ─── 2. DOĞRUDAN TEMİN APPLICATION KATMANI (Use Cases, Portlar, Services, Contracts, DTOs) ──────
export type {
    AuditLogPort,
    DocumentStatusPort,
    FileRepository,
    RateProvider,
    StageProgressPort,
} from "./application/ports";
export type {
    IPrinterPort,
    PrinterInfo,
    PrintJobOptions,
    PrintJobResult,
    PrintMargins,
} from "./application/ports/IPrinterPort";
export type {
    CatalogTemplateSummary,
    InstalledTemplateVersion,
    ITemplateCatalogPort,
    ITemplatePackageStorePort,
    ITemplateRendererPort,
    OpenDocumentOptions,
    OpenedDocumentResult,
    TemplateColumnDescriptor,
    TemplateFieldDescriptor,
    TemplatePackageManifest,
    TemplatePackagePayload,
    TemplatePackageStatus,
    TemplateVariantDescriptor,
} from "./application/ports/ITemplatePackagePort";
export * from "./application/usecases/FileUseCase";
export * from "./application/usecases/OpenFile";
export * from "./application/usecases/EnterQuote";
export * from "./application/usecases/SelectWinner";
export * from "./application/usecases/ApproveResult";
export * from "./application/usecases/Acceptance";
export * from "./application/usecases/CalculateDeductions";
export * from "./application/usecases/CloneDossier";
export * from "./application/reactions/FileReactionManager";
export * from "./application/services";
export * from "./application/contracts";
export * from "./application/dto";

// ─── 3. DOĞRUDAN TEMİN INFRASTRUCTURE KATMANI ─────────────────────────
export * from "./infrastructure";
export { SystemPrinterAdapter } from "./infrastructure/adapters/PrinterAdapter";

// ─── 4. DOĞRUDAN TEMİN PRESENTATION KATMANI (Hooks & Mappers) ──────────
export * from "./presentation";

// ─── 5. DOĞRUDAN TEMİN COMPOSITION & DEPENDENCY INJECTION ─────────────
export * from "./dependency-injection";

// ─── 6. ORTAK BELGE, ROTA VE ALIM SÖZLEŞMELERİ (Contracts) ─────────────
export * from "./contracts";
