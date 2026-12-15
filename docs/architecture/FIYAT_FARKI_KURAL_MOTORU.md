# Fiyat Farkı / Ek Fiyat Farkı Mevzuat Kural Motoru

Bu belge, `@temin360/direct-procurement-core` paketindeki merkezi fiyat farkı
kural motorunu ve doğrudan temin alımlarındaki kullanımını açıklar.

## 1. Merkezi kural modeli

Dosya: `packages/direct-procurement-core/src/domain/rules/fiyatFarkiRuleEngine.ts`

```ts
type ProcurementType = "DOGRUDAN_TEMIN" | "ACIK_IHALE" | "BELLI_ISTEKLILER" | "PAZARLIK";
type ProcurementFeature = "EK_FIYAT_FARKI" | "FIYAT_FARKI";
type RuleEffect = "DISABLE" | "REQUIRE_CONDITION" | "WARN";

interface Rule {
  id: string;
  appliesTo: ProcurementType[];
  feature: ProcurementFeature;
  effect: RuleEffect;
  message: string;
  legalBasis: { text: string; ref: string }[];
  validFrom?: string;  // ISO YYYY-MM-DD
  validUntil?: string; // ISO YYYY-MM-DD
}
```

`evaluateProcurementRule(context)` alım türü, özellik, sözleşme durumu ve işlem
tarihine göre sonuç üretir:

- `allowed` / `disabled`
- `matchedRuleIds`
- `messages` (kural metni + mevzuat dayanağı)
- `applicableBasisHint` (mal → 2013/5216, hizmet/danışmanlık → 2013/5215, yapım → 2013/5217)
- `auditRecord` (denetim kaydı için)

### Varsayılan kurallar

| Kural | Özellik | Etki | Özet |
| --- | --- | --- | --- |
| `DT_EK_FF_YOK` | `EK_FIYAT_FARKI` | `DISABLE` | 4734 sayılı Kanun 22. maddesi kapsamında doğrudan temin alımları ek fiyat farkı kapsamına girmez. |
| `DT_FF_SARTLI` | `FIYAT_FARKI` | `REQUIRE_CONDITION` | Doğrudan teminde fiyat farkı zorunlu değildir; teklif öncesi öngörülmeli, sözleşme düzenlenmeli ve sözleşmede açık hüküm bulunmalıdır. |

`REQUIRE_CONDITION` kuralı şu durumlarda engel üretir:

- `hasContract === false` (sözleşmesiz / sipariş usulü)
- `declaredBeforeOffer === false`
- `hasContractPriceDiffClause === false`

## 2. Backend doğrulaması ve denetim kaydı

- `validateProcurementFeature(context)` engelli taleplerde
  `LEGISLATION_RULE_VIOLATION` kodlu `AppError` döner; `details` içinde
  `matchedRuleIds`, `legalBasis` ve `auditRecord` bulunur.
- `CompliancePolicyService.validatePriceDifferenceRequest(context, auditPort, actor)`
  aynı doğrulamayı yapar ve `LOG_SystemLog` tablosuna
  `PRICE_DIFF_RULE_ALLOWED` / `PRICE_DIFF_RULE_BLOCKED` kaydı yazar.

IPC kanalı: `procurement:check-compliance`

- Main süreçte `registerProcurementIpc` tarafından kaydedilir
  (`apps/temin360-desktop/src/main/ipc/procurement.ipc.ts`).
- Renderer kayıt akışı (`yeni.hooks.ts`) fiyat farkı dayanağı
  "Fiyat Farkı Ödenmeyecek" dışında bir değerse kayıt öncesi bu kanalı çağırır
  ve kural ihlalinde kaydı engeller.

## 3. UI davranışı

- `IhaleVeTeklifFinansalSection`: "Fiyat Farkı Dayanağı" alanı doğrudan temin
  dosyalarında da görünür. Kural engelliyse alan devre dışı bırakılır; kural
  metni ve mevzuat dayanağı alanın altında gösterilir.
- "Ek Fiyat Farkı" alanı doğrudan teminde devre dışı gösterilir ve
  `DT_EK_FF_YOK` mesajı ile mevzuat dayanağı açıklanır.
- `KabulFaturaHakedisCard`: fiyat farkı kuralı engelliyse "Fiyat Farkı Ekle"
  düğmesi yerine engel nedeni ve mevzuat dayanağı gösterilir.

## 4. Testler

- `packages/direct-procurement-core/src/domain/rules/__tests__/fiyatFarkiRuleEngine.test.ts`
  — kural değerlendirme, tarih geçerliliği, mal/hizmet/yapım dayanakları,
  backend reddi ve denetim kaydı.
- `apps/temin360-desktop/src/main/ipc/__tests__/procurementIpc.test.ts`
  — `procurement:check-compliance` kanalı üzerinden doğrudan temin ek fiyat
  farkı reddi ve sözleşmeli fiyat farkı kabulü + `LOG_SystemLog` kaydı.

## 5. Yeni kural ekleme

1. `DEFAULT_PROCUREMENT_RULES` dizisine yeni `Rule` ekleyin (veya kural
   deposunu genişletin).
2. `feature`, `appliesTo`, `effect` ve `legalBasis` alanlarını doldurun.
3. Kural motoru testlerine senaryo ekleyin.
4. UI'da ilgili alanın `disabled` durumunu ve mesaj gösterimini kontrol edin.
