# @temin360/direct-procurement-core — Kod Örnekleri

Bu belge, `@temin360/direct-procurement-core` paketinin günlük geliştirmede kullanılan temel API'leri için **gerçek kaynak kod imzalarına göre hazırlanmış** uçtan uca kullanım örneklerini içerir.

İlgili kaynaklar:
- [composeDirectProcurement.ts](../src/infrastructure/database/composeDirectProcurement.ts)
- [Container.ts](../src/dependency-injection/Container.ts)
- [application/usecases/](../src/application/usecases/)

---

## 1. Composition Root: `composeDirectProcurement`

`composeDirectProcurement(db)` tek satırda depo, olay veriyolu (`InProcessEventBus`), reaksiyon yöneticisi (`FileReactionManager`) ve kullanım senaryolarını (use-case) bağlar.

Dönen nesne:
`{ repo, bus, enterQuote, selectWinner, approveResult, recordAcceptance, approveAcceptance, calculateDeductions }`

```ts
import {
  composeDirectProcurement,
  BetterSqliteExecutor,
  IpcSqlExecutor,
} from '@temin360/direct-procurement-core'

// Electron Main süreci (better-sqlite3 ile doğrudan SQLite)
const mainCore = composeDirectProcurement(new BetterSqliteExecutor(db))

// Electron Renderer süreci (IPC köprüsü üzerinden)
const rendererCore = composeDirectProcurement(
  new IpcSqlExecutor(window.electron.ipcRenderer.invoke)
)
```

---

## 2. Birim Teklif Girişi (`enterQuote`)

```ts
await core.enterQuote.execute({
  fileId: 348,
  itemId: 1,
  bidderId: 10,
  unitPriceTL: '1550.00', // KDV hariç, string
  at: '2026-11-21',
})
```

- `QuoteChanged` etki alanı olayını üretir.
- `FileReactionManager` tamamlanmış araştırma belgelerini `beklemede` durumuna çeker ve yeniden üretim gerekçesi yazar.

---

## 3. Kazanan Seçimi (`selectWinner`)

```ts
const winner = await core.selectWinner.execute({
  fileId: 348,
  at: '2026-11-21',
})

console.log('Kazanan firma ID:', winner.bidderId)
console.log('KDV hariç toplam:', winner.total.toTLString()) // örn. "46.500,00"
console.log('Berabere kalanlar:', winner.tiedWith)          // number[]
```

- Varsayılan strateji `LowestTotalStrategy` (en düşük toplam teklif).
- `WinnerSelected` olayını yayınlar ve `LOG_SystemLog`'a denetim kaydı düşer.

---

## 4. Sonuç Onayı (`approveResult`)

```ts
await core.approveResult.execute({
  fileId: 348,
  at: '2026-11-21',
})
```

- `ResultApproved` olayını yayınlar.
- Dosyayı `yuklenici` aşamasına ilerletir, teklif matrisini kilitler ve denetim kaydı düşer.

---

## 5. Muayene ve Kabul Tutanağı (`recordAcceptance` & `approveAcceptance`)

```ts
// 1) Taslak kabul tutanağı oluştur (seqNo döner)
const seqNo = await core.recordAcceptance.execute({
  fileId: 348,
  date: '2026-11-25',
  lines: [
    { itemId: 1, quantity: 10 },
    { itemId: 2, quantity: 5 },
  ],
})

// 2) Tutanağı onayla
await core.approveAcceptance.execute({
  fileId: 348,
  seqNo,
  at: '2026-11-26',
})
```

- `approveAcceptance`, `AcceptanceApproved` olayını yayınlayarak dosyayı `kabul` aşamasına ilerletir.

---

## 6. Yasal Kesinti Hesabı (`calculateDeductions`)

Salt okuma (query) use-case'idir; veritabanına yazmaz ve olay üretmez.

```ts
const kesintiler = await core.calculateDeductions.execute({
  fileId: 348,
  date: '2026-11-21', // Oran yılı bu tarihe göre seçilir
})

for (const satir of kesintiler) {
  console.log({
    ruleId: satir.ruleId,
    label: satir.label,
    matrah: satir.matrah.toTLString(),
    tutar: satir.amount.toTLString(),
  })
}
```

- Dosya yoksa `DomainError('FILE_NOT_FOUND')`, kazanan seçilmemişse `DomainError('NO_WINNER')` fırlatır.

---

## 7. Yeni Dosya Açma (`OpenFileUseCase`)

`OpenFileUseCase`, `composeDirectProcurement` dönüş nesnesine dahil değildir; doğrudan `core.repo` ve `core.bus` ile oluşturulur.

```ts
import { OpenFileUseCase } from '@temin360/direct-procurement-core'

const openFile = new OpenFileUseCase(core.repo, core.bus)

await openFile.execute({
  id: 348,
  subject: 'Bilgisayar Sarf Malzemesi Alımı',
  date: '2026-11-20',
  items: [
    { id: 1, name: 'Toner', quantity: 10, unit: 'Adet', kdvPercent: 20 },
  ],
  bidders: [
    { id: 10, title: 'Örnek Bilişim Ltd. Şti.', taxNo: '1234567890' },
  ],
})
```

---

## 8. Uçtan Uca Yaşam Döngüsü (SQLite Olmadan — `InMemoryFileRepository`)

Birim testler veya hızlı prototipleme için SQLite gerektirmeden aynı akış bellek içi depo ile çalıştırılabilir:

```ts
import {
  InMemoryFileRepository,
  InProcessEventBus,
  OpenFileUseCase,
  EnterQuoteUseCase,
  SelectWinnerUseCase,
  ApproveResultUseCase,
  RecordAcceptanceUseCase,
  ApproveAcceptanceUseCase,
} from '@temin360/direct-procurement-core'

const repo = new InMemoryFileRepository()
const bus = new InProcessEventBus()

const openFile = new OpenFileUseCase(repo, bus)
const enterQuote = new EnterQuoteUseCase(repo, bus)
const selectWinner = new SelectWinnerUseCase(repo, bus)
const approveResult = new ApproveResultUseCase(repo, bus)
const recordAcceptance = new RecordAcceptanceUseCase(repo, bus)
const approveAcceptance = new ApproveAcceptanceUseCase(repo, bus)

await openFile.execute({
  id: 1,
  subject: 'Kırtasiye Alımı',
  date: '2026-11-01',
  items: [{ id: 100, name: 'A4 Kağıt', quantity: 50, unit: 'Kutu', kdvPercent: 20 }],
  bidders: [
    { id: 10, title: 'Firma A' },
    { id: 20, title: 'Firma B' },
  ],
})

await enterQuote.execute({ fileId: 1, itemId: 100, bidderId: 10, unitPriceTL: '120.00', at: '2026-11-02' })
await enterQuote.execute({ fileId: 1, itemId: 100, bidderId: 20, unitPriceTL: '115.00', at: '2026-11-02' })

const winner = await selectWinner.execute({ fileId: 1, at: '2026-11-03' })
await approveResult.execute({ fileId: 1, at: '2026-11-04' })

const seqNo = await recordAcceptance.execute({
  fileId: 1,
  date: '2026-11-10',
  lines: [{ itemId: 100, quantity: 50 }],
})
await approveAcceptance.execute({ fileId: 1, seqNo, at: '2026-11-10' })

console.log('Kazanan:', winner.bidderId, winner.total.toTLString()) // 20, "5.750,00"
```

---

## 9. `repo` Okuma ve Hata Yönetimi (`DomainError`)

```ts
import { DomainError } from '@temin360/direct-procurement-core'

try {
  const file = await core.repo.findById(348)
  if (!file) {
    throw new Error('Dosya bulunamadı')
  }

  const winner = await core.selectWinner.execute({ fileId: 348, at: '2026-11-21' })
  console.log('Kazanan:', winner.bidderId, winner.total.toTLString())
} catch (err) {
  if (err instanceof DomainError) {
    // İş kuralı / mevzuat / durum geçiş ihlali
    console.error(`[${err.code}] ${err.message}`)
  } else {
    throw err
  }
}
```

---

## 10. Saf Domain Yardımcıları (`Money`, KİK Limitleri, `%10` Sınırı)

```ts
import {
  Money,
  getKikLimitForDate,
  md22dLimiti,
  md21fLimiti,
  denetleYuzde10Siniri,
} from '@temin360/direct-procurement-core'

// Para hesabı (kuruş tabanlı, kayan nokta hatasız)
const satirToplam = Money.fromTL('1550.00').mulDecimal('2.5')
console.log(satirToplam.toTLString()) // "3.875,00"

// KİK parasal limitleri (4734 md. 22/d ve md. 21/f)
const donem = getKikLimitForDate('2026-11-21')
const limit22d = md22dLimiti('2026-11-21', 'buyuksehir')
const limit21f = md21fLimiti('2026-11-21')
console.log(donem.kaynak, limit22d.toTLString(), limit21f.toTLString())

// %10 bütçe ödenek sınırı kontrolü
const kontrol = denetleYuzde10Siniri({
  kategori: 'mal',
  odenek: Money.fromTL('10000000'),
  mevcutHarcama: Money.fromTL('900000'),
  yeniAlim: Money.fromTL('50000'),
})
console.log('Sınır aşılmadı mı?', kontrol.sinirAsilmadi)
```

---

## 11. Tam DI Konteyner Kullanımı (`createDirectProcurementContainer`)

Main süreçte `DirectProcurementService`, `DirectProcurementFacade` ve belge/repository servislerinin tamamını bağlamak için kullanılır (bkz. `apps/temin360-desktop/src/main/ipc/procurement.ipc.ts`).

```ts
import {
  createDirectProcurementContainer,
  TOKENS,
  type DirectProcurementFacade,
  type DirectProcurementService,
} from '@temin360/direct-procurement-core'

const container = createDirectProcurementContainer(sqlExecutor, {
  getWorkspaceIdentity: () => sqlExecutor.getWorkspaceIdentity(),
})

const service = container.resolve<DirectProcurementService>(TOKENS.DirectProcurementService)
const facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade)
```

---

## 12. Uygulama Servisleri ve Facade (`DirectProcurementFacade`)

`DirectProcurementFacade` ve `application/services/` altındaki servisler, doğrudan temin dosyasının tüm alt kaynaklarını (ihtiyaç, kalem, firma, komisyon, onay, piyasa araştırması, belge örneği, uyumluluk, yazdırma) tek katmandan yönetir:

- `ProcurementFileService`
- `RequirementService`
- `DossierItemService`
- `DossierFirmService`
- `CommissionService`
- `ApprovalService`
- `PriceResearchService`
- `DocumentService`
- `DocumentInstanceService`
- `DocumentContextService`
- `DocumentExportService`
- `DocumentTemplateManagerService`
- `CompliancePolicyService`
- `PrinterService`

```ts
import {
  createDirectProcurementContainer,
  TOKENS,
  type DirectProcurementFacade,
  type DocumentInstanceService,
  type CompliancePolicyService,
} from '@temin360/direct-procurement-core'

const container = createDirectProcurementContainer(sqlExecutor)
const facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade)
const documentInstances = container.resolve<DocumentInstanceService>(
  TOKENS.DocumentInstanceService
)
const compliance = container.resolve<CompliancePolicyService>(TOKENS.CompliancePolicyService)

// Dosya listeleme / detay / kilitleme / belge bağlamı
const files = await facade.listFiles()
const detail = await facade.getFileDetailView(348)
const docCtx = await facade.getDocumentContext(348)
await facade.listDossierFirms(348)
await facade.completeAndLockFile(348, 'Sonuç onayı tamamlandı')
```

---

## 13. Fiyat Farkı & Mevzuat Kural Motoru (`fiyatFarkiRuleEngine`)

```ts
import {
  evaluateProcurementRule,
  getApplicableFiyatFarkiEsasi,
  validateProcurementFeature,
} from '@temin360/direct-procurement-core'

const kuralSonucu = evaluateProcurementRule({
  procurementType: 'DOGRUDAN_TEMIN',
  feature: 'FIYAT_FARKI',
  alimKonusu: 'hizmet',
  hasContract: true,
  declaredBeforeOffer: true,
  hasContractPriceDiffClause: true,
  referenceDate: '2026-11-21',
})

console.log(kuralSonucu.allowed, kuralSonucu.applicableBasisHint, kuralSonucu.messages)

const ekFiyatFarkiKontrol = validateProcurementFeature({
  procurementType: 'DOGRUDAN_TEMIN',
  feature: 'EK_FIYAT_FARKI',
  alimKonusu: 'mal',
  referenceDate: '2026-11-21',
})
if (!ekFiyatFarkiKontrol.ok) {
  console.warn(ekFiyatFarkiKontrol.error.code, ekFiyatFarkiKontrol.error.message)
}

const esas = getApplicableFiyatFarkiEsasi('yapim')
// "2013/5217 Sayılı Yapım İşleri Fiyat Farkı Esasları"
```

---

## 14. Tedarikçi / İstekli Doğrulama (`firmValidation`)

TCKN, VKN, IBAN, e-posta doğrulama/maskeleme ve firma kayıt doğrulaması:

```ts
import {
  validateTckn,
  validateVergiNo,
  validateTurkishIban,
  validateTurkishIbanDetailed,
  formatIban,
  maskIban,
  validateEmail,
  validateFirmaInput,
  deriveTeklifFlags,
  isImzaSirkuleriExpiringSoon,
  YASAKLILIK_DURUMLARI,
  TEKLIF_DURUMLARI,
} from '@temin360/direct-procurement-core'

validateTckn('12345678901')
validateVergiNo('1234567890')
validateTurkishIban('TR330006100519786457841326')
validateTurkishIbanDetailed('TR33 0006 1005 1978 6457 8413 26')
formatIban('TR330006100519786457841326')
maskIban('TR330006100519786457841326')
validateEmail('info@ornek.com.tr')

const flags = deriveTeklifFlags('TEKLIF_VERDI')
const firmaKontrol = validateFirmaInput({
  firma_tipi: 'TUZEL',
  unvan: 'Örnek Bilişim Ltd. Şti.',
  vergi_no: '1234567890',
  email: 'info@ornek.com.tr',
  kep_adresi: 'ornek@hs01.kep.tr',
})
console.log(firmaKontrol.valid, firmaKontrol.errors, flags)
```

---

## 15. Arşiv ve Kapanış Kontrol Listesi (`ArchiveChecklistRules`)

```ts
import {
  DEFAULT_ARCHIVE_LOCATIONS,
  DEFAULT_ARCHIVE_DOCUMENTS,
  buildMergedArchiveChecklist,
  toggleArchiveChecklistItem,
  addArchiveChecklistItemIfMissing,
  calculateArchiveChecklistProgress,
  isDossierClosedStatus,
} from '@temin360/direct-procurement-core'

const checklist = buildMergedArchiveChecklist(null, [])
const updated = toggleArchiveChecklistItem(checklist, checklist[0]?.id ?? 'onay_belgesi')
const progress = calculateArchiveChecklistProgress(updated) // { total, completed, percent }
const closed = isDossierClosedStatus('arsivlendi')
console.log(progress, closed, DEFAULT_ARCHIVE_LOCATIONS.length, DEFAULT_ARCHIVE_DOCUMENTS.length)
```

---

## 16. Dosya Takvimi ve ICS Dışa Aktarım (`calendar`)

```ts
import {
  generateIcsCalendar,
  escapeIcsText,
  formatIcsDateOnly,
} from '@temin360/direct-procurement-core'

const icsContent = generateIcsCalendar(events, {
  prodId: '-//WorkDesk 360//Temin 360//TR',
  calName: 'TEMİN 360 Doğrudan Temin Takvimi',
})
```

---

## 17. Ortak Alım ve Belge Sözleşmeleri (`@temin360/direct-procurement-core/contracts`)

```ts
import {
  ALIM_USULLERI,
  KANUN_MADDELERI,
  type TemplateRouteDefinition,
  type CommissionSignatureType,
  type RouteAssignee,
  type RouteOverride,
  type RouteValues,
} from '@temin360/direct-procurement-core/contracts'

console.log(ALIM_USULLERI, KANUN_MADDELERI)
```

---

## 18. Opsiyonel React Hook Katmanı (`@temin360/direct-procurement-core/hooks`)

`react` opsiyonel `peerDependency`'dir; 5 standart hook dışa aktarılır:

```ts
import {
  useProcurementFile,
  useCommission,
  useApproval,
  useRequirement,
  usePriceResearch,
} from '@temin360/direct-procurement-core/hooks'
```

---

## 19. IPC Köprüsü (`IpcGateway`)

Electron Main süreçte IPC handler'larını tek çağrıyla kaydetmek için:

```ts
import {
  IPC_PROCUREMENT_CHANNELS,
  registerAllProcurementIpcHandlers,
  serializeIpcResult,
} from '@temin360/direct-procurement-core'
```

Tüm kanallar `IPC_PROCUREMENT_CHANNELS` altında tek merkezde tanımlıdır (örnek kullanım: `apps/temin360-desktop/src/main/ipc/procurement.ipc.ts`).

---

## 20. Dosya Klonlama (`CloneDossierUseCase`)

```ts
import {
  CloneDossierUseCase,
  extractMaxTeminSeq,
  resolveCloneTargetYear,
  buildCleanClonePayload,
  type DossierDbExecutor,
} from '@temin360/direct-procurement-core'

// Mevcut dosya numaralarından bir sonraki sıra numarasını bulma
const maxSeq = extractMaxTeminSeq(['2026/001', '2026/014'])
const targetYear = resolveCloneTargetYear({ targetYear: 2026 })

// Klonlanacak temiz payload hazırlama
const payload = buildCleanClonePayload(sourceDossier, {
  targetYear,
  teminNo: `${targetYear}/${String(maxSeq + 1).padStart(3, '0')}`,
})

// DB üzerinden tam klonlama
const cloneUseCase = new CloneDossierUseCase(cloneRepository)
const cloned = await cloneUseCase.execute({
  sourceDosyaId: 348,
  targetYear: 2026,
})
```

---

## 21. Fiyatlama & Yaklaşık Maliyet (`domain/pricing`)

```ts
import {
  ApproximateCostCalculator,
  calculateLineTotal,
  evaluateDossierPricing,
  calculateMatrixEstimatedCost,
  normalizePricingBasis,
  findLowestTotalMatrixFirm,
  findActiveWinnerFirm,
  findLowestBidFirm,
  PRICING_BASIS_ORTALAMA,
  PRICING_BASIS_EN_DUSUK,
} from '@temin360/direct-procurement-core'

// Yaklaşık maliyet hesabı (ortalama / en düşük esas)
const basis = normalizePricingBasis(PRICING_BASIS_ORTALAMA) // veya PRICING_BASIS_EN_DUSUK
const lineTotal = calculateLineTotal(1550, 10)

const calc = new ApproximateCostCalculator()
const evaluation = evaluateDossierPricing({
  items,
  firms,
  offers,
  pricingBasis: basis,
})

const lowestFirm = findLowestBidFirm(firms, offers)
const activeWinner = findActiveWinnerFirm(firms)
```

---

## 22. Aşama & Geçiş Kuralları (`ProcurementStages` & `StageTransitionRules`)

```ts
import {
  DOCUMENT_STAGES,
  PROCUREMENT_STAGE_IDS,
  STAGE_DOCUMENT_CODES,
  STAGE_TRANSITION_RULES,
  getStageById,
  getStageDocumentItems,
  getStageToolbarItems,
  getStageForTemplate,
  getRequiredRulesForStage,
  evaluateStageRules,
  hasAnyDocumentSnapshot,
  normalizeDocumentCode,
} from '@temin360/direct-procurement-core'

const stage = getStageById(PROCUREMENT_STAGE_IDS.PIYASA_FIYAT_ARASTIRMASI)
const toolbarItems = getStageToolbarItems(stage!.id)
const rules = getRequiredRulesForStage(PROCUREMENT_STAGE_IDS.KABUL_VE_ODEME)

const hasSnapshot = hasAnyDocumentSnapshot(snapshots, STAGE_DOCUMENT_CODES.ONAY_BELGESI)
const ruleCheck = evaluateStageRules(targetStageId, context)
```

---

## 23. Türkçe Metin Araçları (`@temin360/direct-procurement-core/text`)

```ts
import {
  normalizeTurkishMatchKey,
  registerSqliteTextFunctions,
} from '@temin360/direct-procurement-core/text'

// Türkçe karakter duyarsız eşleştirme anahtarı
const key = normalizeTurkishMatchKey('İstanbul Bilişim A.Ş.')

// better-sqlite3 bağlantısına Türkçe metin fonksiyonlarını kaydetme
registerSqliteTextFunctions(db)
```
