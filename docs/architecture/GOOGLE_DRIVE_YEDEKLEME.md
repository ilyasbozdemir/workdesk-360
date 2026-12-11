# Google Drive Yedekleme ve Ağ Paylaşımı — Çoklu Cihaz Davranışı

## Desteklenen kullanım biçimleri

1. **Tek cihaz + Google Drive yedekleme:** Çalışma alanı tek cihazda açılır.
   Otomatik yedekleme yalnızca son başarılı senkronizasyondan bu yana değişiklik
   varsa gönderilir; değişiklik yoksa yükleme atlanır.
2. **Birden çok kişi/cihaz + Ağ Paylaşımı modülü:** Aynı çalışma alanı aynı ağda
   birden çok kişi tarafından kullanılacaksa cihazlar birbirini bağımsız Drive
   yedeğiyle ezme riskine karşı **Ağ Paylaşımı modülüne** bağlanmalıdır.
3. **Drive yedeği + Ağ Paylaşımı birlikte:** Ağ Paylaşımı aktifken Drive yedeği
   yalnızca yedekleme amaçlıdır; sürüm otoritesi Ağ Paylaşımı'daki canlı
   veridir. Çakışma tespitinde Drive yüklemesi durdurulur.

## Çakışma koruması

Yüklemeden önce buluttaki en güncel manifest (`projectId`, `dataRevision`,
`backupId`, `deviceId`) yerel revizyonla karşılaştırılır
(`gdriveConflict.ts` → `evaluateUploadConflict`):

| Durum | Davranış |
| --- | --- |
| Bulut revizyonu yerel revizyondan yeni | Otomatik yükleme durdurulur; kullanıcıya hangi cihazda yeni sürüm olduğu bildirilir. |
| Aynı revizyonda farklı cihazdan bağımsız değişiklik | Eşzamanlı değişiklik çakışması olarak durdurulur; "son yazan kazanır" uygulanmaz. Ağ Paylaşımı önerilir. |
| Bulut durumu doğrulanamıyor (ağ/API hatası) | Fail-closed: yükleme durdurulur, yerel ve bulut verisi korunur. |
| Değişiklik yok | Otomatik yedekleme gönderilmez. |
| Elle zorunlu yükleme | Çakışma varsa açık kullanıcı onayı istenir; onay olmadan başka sürüm ezilmez. |

## Bütünlük

`.temin` dosyası ve JSON manifesti tek başarı birimidir: manifest yüklenemezse
yetim `.temin` geri silinir ve yedek başarılı/senkronize işaretlenmez; yerel
senkronizasyon işaretleri (`markSynced`, `last_backup_id`) yalnızca her iki
yükleme de başarılı olunca güncellenir.

Çakışma veya belirsizlik durumunda hiçbir cihazın yerel verisi otomatik olarak
silinmez ya da ezilmez.
