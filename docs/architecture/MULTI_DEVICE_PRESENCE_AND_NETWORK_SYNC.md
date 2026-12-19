# Çoklu Cihaz Algılama, Kurum/Birim Farkındalığı ve Güvenli Çalışma Yönlendirmesi

Bu belge, TEMİN 360'ta GitHub Issue #114 çoklu cihaz Google Drive yedekleme ve çakışma korumasının üzerine eklenen **kurum/birim bazlı çoklu cihaz aktiflik algılama**, **yumuşak sürüm/çakışma yönlendirmesi** ve **Ağ Paylaşımı modülü akıllı öneri** mimarisini tanımlar.

---

## 1. Kapsam ve Sınırlar

- Yalnızca **TEMİN 360** kapsamındadır (`apps/temin360-desktop`).
- Google Drive hiçbir zaman gerçek zamanlı ortak veritabanı veya eşzamanlı çalışma ortamı olarak sunulmaz.
- Atomik kilit varsayılmaz: Her cihaz Google Drive `TEMIN_360_YEDEKLER` klasöründe **yalnızca kendi adına** tekil bir kayıt (`presence_<kurumId>_<deviceId>.json`) yazar; iki cihaz aynı dosyayı ezmez.

---

## 2. Anonim Kurum/Birim Kapsamı ve Cihaz Kimliği

- `deviceId`: `<userData>/anonymous_device_id.json` içindeki kalıcı UUID v4 (yeniden başlatmalarda korunur; PII içermez).
- `kurumId` ve `birimId`: [`deriveOrgScopeIdentity`](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/main/ipc/workspace/devicePresenceEvaluator.ts) üzerinden `TANIM_Kurum` / `settings` verilerinden üretilen **16 karakterlik anonim SHA-256 özetleri**.
- **Doğrulama şartı:** Placeholder veya boş kurum adlarında `isVerified = false` döner; kurum doğrulanmadan diğer cihaz kayıtlarıyla hiçbir ilişki kurulmaz ve başka kurumların cihazları kesinlikle listelenmez.
- **Çoklu oturum tekilleştirme:** `deduplicateSameOrgRecords`, aynı `deviceId`'ye sahip birden fazla oturum veya geç gelen eski heartbeat mesajlarını en güncel `lastActiveAt` / `dataRevision` üzerinden tekilleştirir.

---

## 3. Lease / Heartbeat Yaşam Döngüsü ve Belirsiz Durum

- Aktif eşik (`DEFAULT_LEASE_TTL_MS`): **3 dakika** (`active`)
- Belirsiz eşik (`DEFAULT_UNCERTAIN_THRESHOLD_MS`): **20 dakika** (`uncertain`)
- Beklenmedik kapanma veya internet kesintisinde cihaz kaydının lease süresi dolduğunda durum önce **`Belirsiz`** olur; **asla kesin kapandı varsayılmaz** ve otomatik üzerine yazma tetiklenmez.
- Zarif uygulama kapanışında (`autoCloudSync.ts` -> `markDevicePresenceOffline`) kayıt `closedGracefully: true` ile güncellenir ve `offline` görünür.

---

## 4. Senaryolar ve Yumuşak Çakışma UX'i

Değerlendirme motoru: [`evaluateMultiDeviceAwareness`](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/main/ipc/workspace/devicePresenceEvaluator.ts)

- **Senaryo A (`SAME_UNIT_OTHER_DEVICE`):** Aynı kurum/birimde başka bir cihaz aktifse bilgi kartı ve Ağ Paylaşımı önerisi gösterilir.
- **Senaryo B (`SAME_FILE_OTHER_DEVICE`):** Aynı çalışma dosyası (`projectId`) başka bir aktif veya belirsiz cihazda açıksa uyarı verilir.
- **Senaryo C (`REMOTE_NEWER_REVISION` / `CONCURRENT_REVISION` / `REMOTE_UNCERTAIN`):**
  - `window.confirm` ile kullanıcıyı sıkıştıran sert akış yerine [`MultiDeviceAwarenessBanner`](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/components/ui/google-drive/MultiDeviceAwarenessBanner.tsx) üzerinden yumuşak seçenekler sunulur:
    - *Şimdilik Yerelde Devam Et*
    - *Buluttaki Sürümü Al (Yerel .bak Koru)*
    - *Ağ Paylaşımına Geç*
    - *Yine de Bu Sürümü Yükle*
  - Yerel değişiklik varsa otomatik adopt yapılmaz; `autoCloudSync.ts` kapanışta bile ön çakışma kontrolü yaparak yeni bulut sürümünün üzerine yazılmasını engeller.
- **Senaryo D (`NETWORK_SYNC_ACTIVE`):** `network:get-status` üzerinden Ağ Paylaşımı zaten aktifse gereksiz yönlendirme yapılmaz. Bağlantı kurulamıyor veya farklı ağlardaysa alternatif açıklama gösterilir.

---

## 5. Kontratlar ve IPC Kanalları

- Paylaşılan tipler: [`src/shared/types/devicePresence.ts`](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/shared/types/devicePresence.ts)
- IPC kanalları (`src/preload/index.ts` whitelist):
  - `workspace:get-device-presence`
  - `workspace:refresh-device-presence`
  - `network:get-status`
  - Renderer event: `workspace:device-presence-updated`, UI modal event: `open-network-sync-modal`
