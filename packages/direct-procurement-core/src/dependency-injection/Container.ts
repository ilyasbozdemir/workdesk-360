import type { SqlExecutor } from "@worksuite-360/core";
import { InProcessEventBus } from "@worksuite-360/core";
import type {
    AuditLogPort,
    DocumentStatusPort,
    FileRepository,
    RateProvider,
    StageProgressPort,
} from "../application/ports";
import { FileReactionManager } from "../application/reactions/FileReactionManager";
import {
    AcceptanceApproved,
    QuoteChanged,
    ResultApproved,
    WinnerSelected,
} from "../domain/file/events";
import { OpenFileUseCase } from "../application/usecases/OpenFile";
import { CloneDossierUseCase } from "../application/usecases/CloneDossier";
import { EnterQuoteUseCase } from "../application/usecases/EnterQuote";
import { SelectWinnerUseCase } from "../application/usecases/SelectWinner";
import { ApproveResultUseCase } from "../application/usecases/ApproveResult";
import {
    ApproveAcceptanceUseCase,
    RecordAcceptanceUseCase,
} from "../application/usecases/Acceptance";
import { CalculateDeductionsUseCase } from "../application/usecases/CalculateDeductions";
import {
    bindFileRepository,
    bindPreferencesStore,
    bindRateProvider,
    bindReactionAdapters,
} from "./RepositoryBinding";
import { DirectProcurementService } from "./DirectProcurementService";
import type { ITeminPreferencesStore } from "../infrastructure/database/contracts/ITeminPreferencesStore";
import { SqliteProcurementFileRepository } from "../infrastructure/persistence/repositories/SqliteProcurementFileRepository";
import { SqliteDossierCloneRepository } from "../infrastructure/persistence/repositories/SqliteDossierCloneRepository";
import { SqliteCommissionRepository } from "../infrastructure/persistence/repositories/SqliteCommissionRepository";
import { SqliteApprovalRepository } from "../infrastructure/persistence/repositories/SqliteApprovalRepository";
import { SqliteRequirementRepository } from "../infrastructure/persistence/repositories/SqliteRequirementRepository";
import { SqlitePriceResearchRepository } from "../infrastructure/persistence/repositories/SqlitePriceResearchRepository";
import { SqliteDossierFirmRepository } from "../infrastructure/persistence/repositories/SqliteDossierFirmRepository";
import { SqliteDossierItemRepository } from "../infrastructure/persistence/repositories/SqliteDossierItemRepository";
import { SqliteDocumentInstanceRepository } from "../infrastructure/persistence/repositories/SqliteDocumentInstanceRepository";
import { ProcurementFileService } from "../application/services/ProcurementFileService";
import { CommissionService } from "../application/services/CommissionService";
import { ApprovalService } from "../application/services/ApprovalService";
import { RequirementService } from "../application/services/RequirementService";
import { PriceResearchService } from "../application/services/PriceResearchService";
import { DossierFirmService } from "../application/services/DossierFirmService";
import { DossierItemService } from "../application/services/DossierItemService";
import { DocumentService } from "../application/services/DocumentService";
import {
    DocumentInstanceService,
    type DocumentOutputCompilePort,
} from "../application/services/DocumentInstanceService";
import {
    DocumentContextService,
    type DocumentHeaderResolverPort,
} from "../application/services/DocumentContextService";
import { PrinterService } from "../application/services/PrinterService";
import { CompliancePolicyService } from "../application/services/CompliancePolicyService";
import { DocumentExportService } from "../application/services/DocumentExportService";
import { DocumentTemplateManagerService } from "../application/services/DocumentTemplateManagerService";
import { DirectProcurementFacade } from "../application/services/DirectProcurementFacade";
import type {
    ITemplateCatalogPort,
    ITemplatePackageStorePort,
    ITemplateRendererPort,
} from "../application/ports/ITemplatePackagePort";
import { SystemPrinterAdapter } from "../infrastructure/adapters/PrinterAdapter";
import type { IPrinterPort } from "../application/ports/IPrinterPort";
import type { IProcurementFileRepository } from "../application/contracts/IProcurementFileRepository";
import type { IDossierCloneRepository } from "../application/contracts/IDossierCloneRepository";
import type { ICommissionRepository } from "../application/contracts/ICommissionRepository";
import type { IApprovalRepository } from "../application/contracts/IApprovalRepository";
import type { IRequirementRepository } from "../application/contracts/IRequirementRepository";
import type { IPriceResearchRepository } from "../application/contracts/IPriceResearchRepository";
import type { IDossierFirmRepository } from "../application/contracts/IDossierFirmRepository";
import type { IDossierItemRepository } from "../application/contracts/IDossierItemRepository";
import type { IDocumentInstanceRepository } from "../application/contracts/IDocumentInstanceRepository";

/**
 * Dependency Injection Token Tanımları
 */
export const TOKENS = {
    SqlExecutor: Symbol.for("SqlExecutor"),
    EventBus: Symbol.for("EventBus"),
    FileRepository: Symbol.for("FileRepository"),
    PreferencesStore: Symbol.for("PreferencesStore"),
    AuditLog: Symbol.for("AuditLog"),
    DocumentStatus: Symbol.for("DocumentStatus"),
    StageProgress: Symbol.for("StageProgress"),
    RateProvider: Symbol.for("RateProvider"),
    ReactionManager: Symbol.for("ReactionManager"),

    // Repositories
    ProcurementFileRepository: Symbol.for("ProcurementFileRepository"),
    DossierCloneRepository: Symbol.for("DossierCloneRepository"),
    CommissionRepository: Symbol.for("CommissionRepository"),
    ApprovalRepository: Symbol.for("ApprovalRepository"),
    RequirementRepository: Symbol.for("RequirementRepository"),
    PriceResearchRepository: Symbol.for("PriceResearchRepository"),
    DossierFirmRepository: Symbol.for("DossierFirmRepository"),
    DossierItemRepository: Symbol.for("DossierItemRepository"),
    DocumentInstanceRepository: Symbol.for("DocumentInstanceRepository"),

    // Use Cases
    OpenFileUseCase: Symbol.for("OpenFileUseCase"),
    CloneDossierUseCase: Symbol.for("CloneDossierUseCase"),
    EnterQuoteUseCase: Symbol.for("EnterQuoteUseCase"),
    SelectWinnerUseCase: Symbol.for("SelectWinnerUseCase"),
    ApproveResultUseCase: Symbol.for("ApproveResultUseCase"),
    RecordAcceptanceUseCase: Symbol.for("RecordAcceptanceUseCase"),
    ApproveAcceptanceUseCase: Symbol.for("ApproveAcceptanceUseCase"),
    CalculateDeductionsUseCase: Symbol.for("CalculateDeductionsUseCase"),

    // Services
    DirectProcurementService: Symbol.for("DirectProcurementService"),
    ProcurementFileService: Symbol.for("ProcurementFileService"),
    CommissionService: Symbol.for("CommissionService"),
    ApprovalService: Symbol.for("ApprovalService"),
    RequirementService: Symbol.for("RequirementService"),
    PriceResearchService: Symbol.for("PriceResearchService"),
    DossierFirmService: Symbol.for("DossierFirmService"),
    DossierItemService: Symbol.for("DossierItemService"),
    DocumentService: Symbol.for("DocumentService"),
    DocumentInstanceService: Symbol.for("DocumentInstanceService"),
    DocumentContextService: Symbol.for("DocumentContextService"),
    PrinterPort: Symbol.for("PrinterPort"),
    PrinterService: Symbol.for("PrinterService"),
    CompliancePolicyService: Symbol.for("CompliancePolicyService"),
    DocumentExportService: Symbol.for("DocumentExportService"),
    DocumentTemplateManagerService: Symbol.for("DocumentTemplateManagerService"),
    DirectProcurementFacade: Symbol.for("DirectProcurementFacade"),
} as const;

export type TokenKey = keyof typeof TOKENS;

type Factory<T> = (container: DirectProcurementContainer) => T;

interface ServiceDescriptor<T = unknown> {
    factory?: Factory<T>;
    instance?: T;
    isSingleton: boolean;
}

/**
 * DirectProcurement IoC/DI Konteyneri
 *
 * Bağımlılıkların merkezi kaydını, yaşam döngüsünü ve lazy-resolution
 * mekanizmasını yönetir.
 */
export class DirectProcurementContainer {
    private readonly services = new Map<symbol, ServiceDescriptor>();

    /**
     * Hazır bir nesne örneğini (singleton) kaydeder.
     */
    registerInstance<T>(token: symbol, instance: T): this {
        this.services.set(token, {
            instance,
            isSingleton: true,
        });
        return this;
    }

    /**
     * Fabrika fonksiyonu ile servis kaydeder.
     */
    registerFactory<T>(
        token: symbol,
        factory: Factory<T>,
        isSingleton = true,
    ): this {
        this.services.set(token, {
            factory,
            isSingleton,
        });
        return this;
    }

    /**
     * Servisin kayıtlı olup olmadığını kontrol eder.
     */
    has(token: symbol): boolean {
        return this.services.has(token);
    }

    /**
     * Belirtilen token'a karşılık gelen servisi çözümler.
     */
    resolve<T>(token: symbol): T {
        const descriptor = this.services.get(token);
        if (!descriptor) {
            throw new Error(
                `[DirectProcurementContainer] '${String(token)}' için kayıtlı bağımlılık bulunamadı.`,
            );
        }

        if (descriptor.instance !== undefined) {
            return descriptor.instance as T;
        }

        if (descriptor.factory) {
            const resolved = descriptor.factory(this) as T;
            if (descriptor.isSingleton) {
                descriptor.instance = resolved;
            }
            return resolved;
        }

        throw new Error(
            `[DirectProcurementContainer] '${String(token)}' çözümlenemedi.`,
        );
    }

    // Kolay erişim özellikleri
    get service(): DirectProcurementService {
        return this.resolve<DirectProcurementService>(
            TOKENS.DirectProcurementService,
        );
    }

    get repository(): FileRepository {
        return this.resolve<FileRepository>(TOKENS.FileRepository);
    }

    get eventBus(): InProcessEventBus {
        return this.resolve<InProcessEventBus>(TOKENS.EventBus);
    }
}

export interface ContainerOptions {
    customEventBus?: InProcessEventBus;
    getWorkspaceIdentity?: () => string;
    headerResolver?: DocumentHeaderResolverPort;
    clearHeaderCache?: (dossierId?: number) => void;
    documentOutputCompiler?: DocumentOutputCompilePort;
    templateStore?: ITemplatePackageStorePort;
    templateCatalog?: ITemplateCatalogPort;
    templateRenderer?: ITemplateRendererPort;
}

/**
 * Verilen SqlExecutor ile tam yapılandırılmış Doğrudan Temin DI Konteyneri kurar.
 */
export function createDirectProcurementContainer(
    db: SqlExecutor,
    options?: ContainerOptions,
): DirectProcurementContainer {
    const container = new DirectProcurementContainer();

    // 1. Altyapı ve Veritabanı
    container.registerInstance<SqlExecutor>(TOKENS.SqlExecutor, db);

    // 2. Olay Yolu (Event Bus) ve Reaksiyon Adaptörleri
    const adapters = bindReactionAdapters(db);
    container.registerInstance<AuditLogPort>(TOKENS.AuditLog, adapters.audit);
    container.registerInstance<DocumentStatusPort>(
        TOKENS.DocumentStatus,
        adapters.docStatus,
    );
    container.registerInstance<StageProgressPort>(
        TOKENS.StageProgress,
        adapters.stageProgress,
    );

    const bus = options?.customEventBus ??
        new InProcessEventBus((f) =>
            adapters.audit.write({
                title: `Olay işleyici hatası: ${f.handler}`,
                message: `${f.event.name} (dosya #${f.event.dosyaId}): ${
                    f.error instanceof Error ? f.error.message : String(f.error)
                }`,
                level: "error",
            }),
        );
    container.registerInstance<InProcessEventBus>(TOKENS.EventBus, bus);

    const reactionManager = new FileReactionManager(
        adapters.docStatus,
        adapters.stageProgress,
        adapters.audit,
    );
    reactionManager.register(bus);
    container.registerInstance(TOKENS.ReactionManager, reactionManager);

    // 3. Repositories & Providers
    container.registerFactory<FileRepository>(
        TOKENS.FileRepository,
        () => bindFileRepository(db),
    );
    container.registerFactory<ITeminPreferencesStore>(
        TOKENS.PreferencesStore,
        () => bindPreferencesStore(db),
    );
    container.registerFactory<RateProvider>(
        TOKENS.RateProvider,
        () => bindRateProvider(db),
    );
    container.registerFactory<IProcurementFileRepository>(
        TOKENS.ProcurementFileRepository,
        () => new SqliteProcurementFileRepository(db),
    );
    container.registerFactory<IDossierCloneRepository>(
        TOKENS.DossierCloneRepository,
        () => new SqliteDossierCloneRepository(db),
    );
    container.registerFactory<ICommissionRepository>(
        TOKENS.CommissionRepository,
        () => new SqliteCommissionRepository(db),
    );
    container.registerFactory<IApprovalRepository>(
        TOKENS.ApprovalRepository,
        () => new SqliteApprovalRepository(db),
    );
    container.registerFactory<IRequirementRepository>(
        TOKENS.RequirementRepository,
        () => new SqliteRequirementRepository(db),
    );
    container.registerFactory<IPriceResearchRepository>(
        TOKENS.PriceResearchRepository,
        () => new SqlitePriceResearchRepository(db),
    );
    container.registerFactory<IDossierFirmRepository>(
        TOKENS.DossierFirmRepository,
        () => new SqliteDossierFirmRepository(db),
    );
    container.registerFactory<IDossierItemRepository>(
        TOKENS.DossierItemRepository,
        () => new SqliteDossierItemRepository(db),
    );
    container.registerFactory<IDocumentInstanceRepository>(
        TOKENS.DocumentInstanceRepository,
        () => new SqliteDocumentInstanceRepository(db),
    );

    // 4. Use Cases
    container.registerFactory<OpenFileUseCase>(
        TOKENS.OpenFileUseCase,
        (c) =>
            new OpenFileUseCase(
                c.resolve<FileRepository>(TOKENS.FileRepository),
                c.resolve<InProcessEventBus>(TOKENS.EventBus),
            ),
    );
    container.registerFactory<CloneDossierUseCase>(
        TOKENS.CloneDossierUseCase,
        (c) =>
            new CloneDossierUseCase(
                c.resolve<IDossierCloneRepository>(TOKENS.DossierCloneRepository),
            ),
    );

    container.registerFactory<EnterQuoteUseCase>(
        TOKENS.EnterQuoteUseCase,
        (c) =>
            new EnterQuoteUseCase(
                c.resolve<FileRepository>(TOKENS.FileRepository),
                c.resolve<InProcessEventBus>(TOKENS.EventBus),
            ),
    );

    container.registerFactory<SelectWinnerUseCase>(
        TOKENS.SelectWinnerUseCase,
        (c) =>
            new SelectWinnerUseCase(
                c.resolve<FileRepository>(TOKENS.FileRepository),
                c.resolve<InProcessEventBus>(TOKENS.EventBus),
            ),
    );

    container.registerFactory<ApproveResultUseCase>(
        TOKENS.ApproveResultUseCase,
        (c) =>
            new ApproveResultUseCase(
                c.resolve<FileRepository>(TOKENS.FileRepository),
                c.resolve<InProcessEventBus>(TOKENS.EventBus),
            ),
    );

    container.registerFactory<RecordAcceptanceUseCase>(
        TOKENS.RecordAcceptanceUseCase,
        (c) =>
            new RecordAcceptanceUseCase(
                c.resolve<FileRepository>(TOKENS.FileRepository),
                c.resolve<InProcessEventBus>(TOKENS.EventBus),
            ),
    );

    container.registerFactory<ApproveAcceptanceUseCase>(
        TOKENS.ApproveAcceptanceUseCase,
        (c) =>
            new ApproveAcceptanceUseCase(
                c.resolve<FileRepository>(TOKENS.FileRepository),
                c.resolve<InProcessEventBus>(TOKENS.EventBus),
            ),
    );

    container.registerFactory<CalculateDeductionsUseCase>(
        TOKENS.CalculateDeductionsUseCase,
        (c) =>
            new CalculateDeductionsUseCase(
                c.resolve<FileRepository>(TOKENS.FileRepository),
                c.resolve<RateProvider>(TOKENS.RateProvider),
            ),
    );

    // 5. DirectProcurementService (Merkezi Uygulama Servisi)
    container.registerFactory<DirectProcurementService>(
        TOKENS.DirectProcurementService,
        (c) =>
            new DirectProcurementService({
                repo: c.resolve<FileRepository>(TOKENS.FileRepository),
                enterQuote: c.resolve<EnterQuoteUseCase>(
                    TOKENS.EnterQuoteUseCase,
                ),
                selectWinner: c.resolve<SelectWinnerUseCase>(
                    TOKENS.SelectWinnerUseCase,
                ),
                approveResult: c.resolve<ApproveResultUseCase>(
                    TOKENS.ApproveResultUseCase,
                ),
                recordAcceptance: c.resolve<RecordAcceptanceUseCase>(
                    TOKENS.RecordAcceptanceUseCase,
                ),
                approveAcceptance: c.resolve<ApproveAcceptanceUseCase>(
                    TOKENS.ApproveAcceptanceUseCase,
                ),
                calculateDeductions: c.resolve<CalculateDeductionsUseCase>(
                    TOKENS.CalculateDeductionsUseCase,
                ),
            }),
    );

    // 6. Application Services
    container.registerFactory<ProcurementFileService>(
        TOKENS.ProcurementFileService,
        (c) => new ProcurementFileService(c.resolve<IProcurementFileRepository>(TOKENS.ProcurementFileRepository)),
    );
    container.registerFactory<CommissionService>(
        TOKENS.CommissionService,
        (c) => new CommissionService(c.resolve<ICommissionRepository>(TOKENS.CommissionRepository)),
    );
    container.registerFactory<ApprovalService>(
        TOKENS.ApprovalService,
        (c) => new ApprovalService(c.resolve<IApprovalRepository>(TOKENS.ApprovalRepository)),
    );
    container.registerFactory<RequirementService>(
        TOKENS.RequirementService,
        (c) => new RequirementService(c.resolve<IRequirementRepository>(TOKENS.RequirementRepository)),
    );
    container.registerFactory<PriceResearchService>(
        TOKENS.PriceResearchService,
        (c) => new PriceResearchService(c.resolve<IPriceResearchRepository>(TOKENS.PriceResearchRepository)),
    );
    container.registerFactory<DossierFirmService>(
        TOKENS.DossierFirmService,
        (c) => new DossierFirmService(c.resolve<IDossierFirmRepository>(TOKENS.DossierFirmRepository)),
    );
    container.registerFactory<DossierItemService>(
        TOKENS.DossierItemService,
        (c) => new DossierItemService(c.resolve<IDossierItemRepository>(TOKENS.DossierItemRepository)),
    );
    container.registerFactory<DocumentService>(
        TOKENS.DocumentService,
        (c) => new DocumentService(c.resolve<IApprovalRepository>(TOKENS.ApprovalRepository)),
    );
    container.registerFactory<DocumentInstanceService>(
        TOKENS.DocumentInstanceService,
        (c) =>
            new DocumentInstanceService(
                c.resolve<IDocumentInstanceRepository>(TOKENS.DocumentInstanceRepository),
                options?.documentOutputCompiler,
            ),
    );
    container.registerFactory<DocumentContextService>(
        TOKENS.DocumentContextService,
        (c) => {
            const svc = new DocumentContextService({
                fileRepository: c.resolve<IProcurementFileRepository>(TOKENS.ProcurementFileRepository),
                dossierItemRepository: c.resolve<IDossierItemRepository>(TOKENS.DossierItemRepository),
                dossierFirmRepository: c.resolve<IDossierFirmRepository>(TOKENS.DossierFirmRepository),
                db: c.resolve<SqlExecutor>(TOKENS.SqlExecutor),
                getWorkspaceIdentity: options?.getWorkspaceIdentity,
                headerResolver: options?.headerResolver,
                clearHeaderCache: options?.clearHeaderCache,
            });
            // Domain event'leri (QuoteChanged, WinnerSelected, ResultApproved, AcceptanceApproved) sonrası
            // ilgili dosyanın DocumentContext önbelleğini otomatik geçersiz kıl
            const eventBus = c.resolve<InProcessEventBus>(TOKENS.EventBus);
            const invalidateOnDomainEvent = (ev: { dosyaId?: number }) => {
                svc.invalidate(ev?.dosyaId && ev.dosyaId > 0 ? ev.dosyaId : undefined);
            };
            eventBus
                .on(QuoteChanged, "document-context-invalidate-quote", invalidateOnDomainEvent)
                .on(WinnerSelected, "document-context-invalidate-winner", invalidateOnDomainEvent)
                .on(ResultApproved, "document-context-invalidate-result", invalidateOnDomainEvent)
                .on(AcceptanceApproved, "document-context-invalidate-acceptance", invalidateOnDomainEvent);
            return svc;
        },
    );

    // 7. Non-DB External Services (Yazıcı, Mevzuat Uyumluluk, Dışa Aktarım, En Üst Cephe)
    container.registerFactory<IPrinterPort>(
        TOKENS.PrinterPort,
        () => new SystemPrinterAdapter(),
    );
    container.registerFactory<PrinterService>(
        TOKENS.PrinterService,
        (c) => new PrinterService(c.resolve<IPrinterPort>(TOKENS.PrinterPort)),
    );
    container.registerFactory<CompliancePolicyService>(
        TOKENS.CompliancePolicyService,
        () => new CompliancePolicyService(),
    );
    container.registerFactory<DocumentExportService>(
        TOKENS.DocumentExportService,
        () => new DocumentExportService(),
    );
    container.registerFactory<DocumentTemplateManagerService>(
        TOKENS.DocumentTemplateManagerService,
        (c) =>
            new DocumentTemplateManagerService({
                store: options?.templateStore,
                catalog: options?.templateCatalog,
                renderer: options?.templateRenderer,
                contextService: c.resolve<DocumentContextService>(
                    TOKENS.DocumentContextService,
                ),
            }),
    );

    // 8. En Üst Seviye Orkestrasyon Servisi (Master Facade)
    container.registerFactory<DirectProcurementFacade>(
        TOKENS.DirectProcurementFacade,
        (c) =>
            new DirectProcurementFacade({
                fileService: c.resolve<ProcurementFileService>(TOKENS.ProcurementFileService),
                requirementService: c.resolve<RequirementService>(TOKENS.RequirementService),
                commissionService: c.resolve<CommissionService>(TOKENS.CommissionService),
                priceResearchService: c.resolve<PriceResearchService>(TOKENS.PriceResearchService),
                dossierFirmService: c.resolve<DossierFirmService>(TOKENS.DossierFirmService),
                dossierItemService: c.resolve<DossierItemService>(TOKENS.DossierItemService),
                approvalService: c.resolve<ApprovalService>(TOKENS.ApprovalService),
                documentService: c.resolve<DocumentService>(TOKENS.DocumentService),
                documentContextService: c.resolve<DocumentContextService>(TOKENS.DocumentContextService),
                printerService: c.resolve<PrinterService>(TOKENS.PrinterService),
                complianceService: c.resolve<CompliancePolicyService>(TOKENS.CompliancePolicyService),
                exportService: c.resolve<DocumentExportService>(TOKENS.DocumentExportService),
                templateManager: c.resolve<DocumentTemplateManagerService>(TOKENS.DocumentTemplateManagerService),
                cloneDossierUseCase: c.resolve<CloneDossierUseCase>(TOKENS.CloneDossierUseCase),
                coreProcurementService: c.resolve<DirectProcurementService>(TOKENS.DirectProcurementService),
            }),
    );

    return container;
}
