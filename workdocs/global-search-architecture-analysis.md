# TEMİN 360 — Global Search ve DuckDB Analitik Altyapısı Mimarisi

## 1. Mevcut Mimari İnceleme

### 1.1 Veritabanı Şeması ve Tablolar

**Ana Tablo: `DATA_TeminDosyasi`**
- 137 kolon içerir, temel alanlar: `id`, `temin_no`, `konu`, `tur`, `status`, `firma_id`, `birim_id`, `butce_yili`, `yaklasik_maliyet`, `durum`, `is_deleted`, `tags`, `created_at`
- `tur` alanı: Kamu alımı, İhale, Direkt temin gibi alım türlerini belirten kritik alan
- `tags`: Etiket sistemi ile aranabilir metin depolar
- `status`: `devam_ediyor`, `tamamlandi`, `iptal` gibi değerler
- Foreign keys: `firma_id` → `TANIM_Firma(id)`, `birim_id` → `TANIM_Birim(id)`

**İlişkilendirme Tabloları:**
- `DATA_TeminFirma`: `temin_dosya_id` → `DATA_TeminDosyasi(id)`, `firma_id` → `TANIM_Firma(id)`
- `DATA_TeminKalem`: Kalem/bütçe satırları, `temin_dosya_id` → `DATA_TeminDosyasi(id)`
- `DATA_TeminBelgeSnapshot`: Snapshot/versiyonlama, `dosya_id` → `DATA_TeminDosyasi(id)`
- `TANIM_Firma`: `id`, `unvan`, `vergi_no`, `unvan_kisa`, `tipi`
- `TANIM_Personel`: `id`, `ad_soyad`, `unvan`, `birim_id`
- `TANIM_Kurum`: Kurum/merkez bilgileri

**Diğer Önemli Tablolar:**
- `DATA_IhaleDosyasi`: İhale-specific veriler
- `DATA_IhaleKalem`: İhale kalemleri
- `DATA_Faturalar`: Fatura/kayıtlar
- `DATA_Komisyon`: Komisyon üye bilgileri
- `audit-trail`: `sys_audit_logs` tabloyla değişiklik tracking

### 1.2 Mevcut Arama Altyapısı

**FindInPage Component (`apps/temin360-desktop/src/renderer/src/components/layout/FindInPage.tsx`):**
- Sadece **sayfa içi metin arama** (client-side)
- Electron IPC üzerinden `win.webContents.findInPage(text)` kullanır
- `Ctrl+F` ile açılır, `Escape` ile kapatılır
- **Global veritabanı araması yapmaz** - sadece mevcut render edilmiş DOM/ sayfadaki metinleri arar
- IPC handler'ları (`find-in-page:start`, `find-in-page:stop`, `find-in-page:result`) sadece Electron web page find işlemlerini yönetir

**Global Arama Yok:** Uygulama genelinde (tüm dosyalar, firmalar, kalemler, teklifler vs.) arama için merkezi servis yok.

### 1.3 IPC ve Main Process Mimarisi

- `src/main/ipc/window.ipc.ts`: `find-in-page:start/stop/result` handler'ları
- `src/main/index.ts`: `find-in-page:toggle` olayını renderer'a yayar
- Tüm veri erişimi `window.electron.ipcRenderer.invoke('db:query', ...)` ile rendererdan main process'e yapılır
- Repository pattern through `@temin360/database` package (Kysely ORM over SQLite)

### 1.4 Store ve UI Veri Akışı

- `useWorkspaceStore`: `activeDosyaId`, `activeTeminNo`, `activeDosyaYili` gibi aktif dosya bilgisini tutar
- `useTabStore`: Açık sekmeler ve tab management
- Zustand stores: Modal states, settings, workspace context
- **Arama sonucunda** açılacak ekranlar: `APP_ROUTES.DOSYA_DETAY`, `APP_ROUTES.HAZIRLIK_VE_IHTIYAC`, `APP_ROUTES.DENETIM_MASASI` gibi

## 2. DuckDB Analitik Altyapısı

### 2.1 Hedef ve Kısıtlamalar

- **SQLite ana veri kaynağı kalmalı:** CRUD işlemleri, transaction yönetimi, veri bütünlüğü SQLite'da kalır
- **DuckDB sadece okuma/analitik:** Yalnızca SQLite'den türetilen/analitik amaçlı veriler için kullanılır
- **Ana uygulama performansı etkilenmemeli:** Analitik sorgular ana CRUD'yu yavaşlatmamalı
- **Incremental güncelleme:** DuckDB verileri SQLite değişiklikleriyle senkronizasyonla güncellenmeli
- **Electron Main Process entegrasyonu:** DuckDB dosyaları electron sandbox içinde güvenli bir şekilde yönetilmeli

### 2.2 DuckDB SQLite Extension Kullanımı

**Avantajları:**
- ` DuckDB`'nin SQLite uzantısı (`duckdb-sqlite-extension`), SQLite dosyası üzerinde doğrudan çalışabilir
- Virtual Tablolar (`virtual table`) ile SQLite verileri DuckDB namespace'ine sunulur
- Kurulum: `pnpm add duckdb` veya `npm add duckdb`
- Runtime: DuckDB binaries Electron'a paketlenmelidir

**Nasıl çalışır:**
```sql
-- SQLite dosyasını DuckDB'e bağlama
LOAD 'duckdb_0_9_0';
CALL sqlite_attach('path/to/database.db', 'mydb');

-- Analitik sorgular
SELECT mydb.turin_no, mydb.konu, COUNT(*) 
FROM mydb."DATA_TeminDosyasi" 
GROUP BY mydb.konu 
ORDER BY COUNT(*) DESC;
```

### 2.3 SQLite → DuckDB Veri Projection

**Incremental Yükleme Stratejisi:**
1. **Change Tracking:** SQLite `last_modified` veya `rowid` tracking ile değişen satırlar
2. **Batch Insert:** Periodic (hourly/day) büyük batch'ler DuckDB'a INSERT
3. **View-Based Approach:** DuckDB içinde SQLite'yi referans alan VIEW'lar oluşturulur
4. **Materialized Tables:** Seçilen kolonlar için materialized tables oluşturulur

**Örnek Projection:**
```sql
-- SQLite verilerinden sadece arama-relevant kolonlar
CREATE TABLE dossier_search_index AS
SELECT 
    id,
    temin_no,
    konu,
    tur,
    status,
    firma_id,
    birim_id,
    tags,
    substr(created_at, 1, 10) as tarih_kesimi
FROM sqlite.DATA_TeminDosyasi
WHERE is_deleted = 0;
```

### 2.4 Paket Boyutu ve Dağıtım

- DuckDB binary boyutu: ~25-40MB (WASM build ile daha küçük olabilir)
- Electron application'ın mevcut boyutuna ekstra %15-25 artışı beklenebilir
- **Decision:** DuckDB WASM build tercih edilebilir; Node.js binary yerine tarayıcı ortamında çalışacak şekilde yapılandırılmalı

### 2.5 SQLite ve DuckDB Arasında Veri Tutarlılığı

- **Read consistency:** DuckDB bağlantılarının READ ONLY olduğu için transaction isolation sorunları yok
- **Write propagation:** SQLite değişiklikleri DuckDB'a bildirildikten sonra yansıtılır
- **Conflict handling:** Eğer aynı veriyoku DuckDB ve SQLite arasında değişiklik olursa, SQLite kralı olur ve DuckDB re-projected edilir
- **Locking:** SQLite kilitleme DuckDB etkilenmez (DuckDB READ ONLY)

## 3. Global Search Mimarisi

### 3.1 Arama Kapsamı ve Kayıt Türleri

**Arama yapılacak kayıt türleri:**
1. **Temin Dosyaları** (`DATA_TeminDosyasi`): `temin_no`, `konu`, `tur`, `tags`
2. **Firmalar** (`TANIM_Firma`): `unvan`, `vergi_no`, `unvan_kisa`
3. **Personel** (`TANIM_Personel`): `ad_soyad`, `unvan`
4. **Kalemler** (`DATA_TeminKalem`): Açıklamalar, kodlar, miktarlar
5. **Belgeler** (`DATA_TeminBelgeSnapshot`): `sablon_kodu`, metadata
6. **Komisyon Üyeleri** (`DATA_TeminKomisyon`): `ad_soyad`, `gorev`, `imza_turu`
7. **İhale/Kalem bilgileri** (`DATA_IhaleDosyasi`, `DATA_IhaleKalem`)
8. **Faturalar** (`DATA_Faturalar`): `fatura_no`, `tedarikci_vkn`

**Arama sonuçları türü ayrımı:**
```
type SearchResult = {
  type: 'dossier' | 'firma' | 'personel' | 'kalem' | 'belge' | 'komisyon' | 'ihale' | 'fatura';
  id: number;
  title: string;           // Başlık/description
  subtitle?: string;       // Ek bilgi (tarih, firma vb.)
  matchText: string;       // Eşleşen metin parçası
  route: string;           // Navigation route
  score?: number;          // Arama skoru
};
```

### 3.2 Arama Teknolojileri Karşılaştırması

| Özellik | SQLite FTS5 | DuckDB FTS | Ayrım |
|---|---|---|---|
| **Kurulum** | Built-in, zero config | Extension gerek (`duckdb-fts`) | FTS5 daha basit |
| **Türkçe Destek** | `unicode=1` ile iyi | İktibari destek, custom tokenizer gerek | FTS5 Türkçe daha kolay |
| **Prefix Search** | `PREFIX('term')` ile | `LIKE 'term%'` veya custom | FTS5 prefix daha verimli |
| **Fuzzy Search** | `rank()` + `match()` | DuckDB'in `similarity()` func'ları | DuckDB daha gelişmiş |
| **Incremental Update**| `rebuild()` veya `delete+insert` | INSERT/DELETE opsiyonları | FTS5 rebuild daha maliyetli |
| **Karmaşık Joins** | Zor (sadece tek tablo) | JOIN destekli, VIEW üzerinden | DuckDB kat daha güçlü |
| **Scoring/ Ranking** | `rank()` fonskiyonu | `similarity()`, `distance()` | DuckDB richer scoring |
| **Memory Usage** | Düşük | Orta-Yük (columnar) | FTS5 daha hafif |
| **Concurrent Access**| SQLite locking | DuckDB OKUMLU (read-only) | FTS5 write support |

### 3.3 Önerilen Yaklaşım: Hibrit

**SQLite FTS5:** 
- Gerçek zamanlı, güncel arama ihtiyaçları için
- Küçük veri setleri, prefix/fuzzy search
- Uygulama içinde tek tablolü basit aramalar

**DuckDB:**
- Büyük veri analitiği, skorlama, karmaşık joins
- Tarih aralıkları, çoklu kriterli filtreler
- Toplu sonuç rankingı

**Arşiv/İndeks senkronizasyonu:** SQLite FTS5 anlık search için, DuckDB ise periyodik (hourly) yeniden hesaplanması ve raporlama için.

## 4. Ortak Mimari Tasarım

### 4.1 Soruların Cevapları

1. **SQLite + DuckDB + Global Search üçlüsü nasıl konumlandırılmalı?**
   - SQLite: Güncel CRUD + anlık FTS5 search
   - DuckDB: Materialized view/analitic projeksiyon + toplu raporlama
   - Global Search: Her iki teknolojiyi birleştiren servis katmanı

2. **DuckDB analitik altyapısı ve Global Search aynı veri projeksiyonunu paylaşabilir mi?**
   - Evet, aynı `search_index` projeksiyonu hem analytics hem search için kullanılabilir
   - Farklı scoring/ranking algoritmaları farklı kullanım senaryoları için

3. **Arama indeksini DuckDB içerisinde tutmak mantıklı mı?**
   - Büyük veri hacimli, periyodik güncelleme ihtiyaçlı senaryolarda Evet
   - Gerçek zamanlı ihtiyaçlarda FTS5 daha iyidir

4. **FTS5 kullanmak daha mı doğru?**
   - Gerçek zamanlı, düşük latency ihtiyaçlarında Evet
   - Basit prefix/fuzzy search ihtiyaçlarında

5. **Arama ve analitik veri projeksiyonları tek bir servis üzerinden yönetilebilir mi?**
   - Evet, `SearchService` singleton pattern üzerinden
   - Service: `search(query)` → FTS5 immediate + DuckDB batch sonuçlarını birleştirir

6. **Ana verideki değişiklikler arama ve analitik sistemlere nasıl aktarılmalı?**
   - **Event-driven:** SQLite trigger'lar → Change Data Capture → Queue (Kafka/RabbitMQ) → DuckDB update
   - **Ya da:** Periodic polling (her 5-15 dakikada bir) SQLite değişikliklerini tespit et ve DuckDB/a FTS'yi refresh et

7. **Event tabanlı incremental update mi, periyodik senkronizasyon mu tercih edilmeli?**
   - **Hibrit:** Anlık kritik değişiklikler için event-driven, toplu rapor/analitik için periyodik
   - Örnek: Fiyat değişikliği anında FTS5 rebuild, butce raporu günlük DuckDB projeksiyonu

8. **`.temin` dosya formatında DuckDB dosyası bulundurmak mantıklı mı?**
   - `.temin` dosyalar tek kullanıcı/modala özeldir → DuckDB büyük ölçekli ortak arama için
   - Farklı depolama: `.temin` = dosya bazlı, DuckDB = merkezsel analitik

9. **DuckDB genel bir uygulama veritabanı mı olmalı, yoksa her `.temin` dosyasına özel mi çalışmalı?**
   - **Tek merkezsel DuckDB dosyası:** `~/.temin360/analytics.duckdb`
   - Her projede replicate edilmemiş, ortak metadata/analitik için
   - `.temin` dosyaları SQLite içinde kalır, DuckDB sadece agregasyon için

10. **Mevcut Core paketleri bu yapıyı nasıl destekleyebilir?**
    - `packages/core`: SearchService interface + FTS5 helper
    - `packages/document-templates`: Indexable alan mappings
    - `packages/database`: Change tracking kolonları, migration/additional indexes
    - `packages/audit-trail`: Search index update event'leri için veri kaynağı

### 4.2 Mimarisi Öneri

```mermaid
graph TD
    %% Renderer Layer
    UI[UI: Search Input Component]
    FindInPage[FindInPage: Ctrl+F sayfa araması]
    
    %% Main Process
    Main[Main Process: IPC Bridge]
    DBSqlite[SQLite: Ana Veritabanı]
    DBDuck[DuckDB: Analytic Store]
    
    %% Search Service
    SearchSvc[Search Service: Hybrid FTS5 + DuckDB]
    FTS5[SQLite FTS5 Virtual Table]
    
    %% Event Flow
    Trig[SQLite Triggers] → Cdc[CDC/Change Queue] → DuckDB[DuckDB Rebuild]
    
    UI -->|Ctrl+F| FindInPage
    UI -->|Global Search Query| SearchSvc
    SearchSvc -->|FTS5| DBSqlite
    SearchSvc -->|SQL| DBDuck
    DBSqlite -->|Triggers| Cdc
    Cdc -->|Batch| DBDuck
    
    style UI fill:#e3f2fd,stroke:#1976d2,stroke-width:2px
    style SearchSvc fill:#e8f5e9,stroke:#388e3c,stroke-width:2px
```

### 4.3 Search Service Tasarımı

**Arayüz (packages/core):**
```typescript
interface SearchService {
  search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
  indexDossier(dossierId: number): Promise<void>;
  indexFirma(firmaId: number): Promise<void>;
  invalidateCache(): Promise<void>;
}
```

**Uygulama:**
- `search()`: Önce FTS5 (anlık) results al, ardından DuckDB (skorlu/ranked) results al, sonucu birleştir/unique yap
- `indexDossier()`: SQLite değişiklik olduğunda tetiklenir, FTS5 rebuild + DuckDB incremental update
- Cache: In-memory LRU store, max 50 son query, TTL 5 dakika

### 4.4 IPC ve Arama Akışı

```
Renderer → Main Process:
  1. Ctrl+F → find-in-page:toggle (mevcut, değiştirilmemeli)
  2. Global Search → ipcRenderer.invoke('search:start', query)
    → Main: SearchService.search(query)
      → SQLite FTS5 query + DuckDB similarity query
      → Results map & rank
      → Renderer: display results

Main → Renderer:
  ← search:result → {results: SearchResult[], total, query}
```

## 5. Performans ve Veri Bütünlüğü Riskleri

### 5.1 Performans Tahmini

| Senaryo | Örnek Sorgu | Beklenen Gecikme |
|---|---|---|
| **Küçük arama (≤50 sonuç)** | `SELECT ... FROM fts_dossier WHERE fts MATCH 'term'` | < 100ms (SQLite FTS5) |
| **Büyük arama (100+ sonuç)** | DuckDB similarity + JOIN'lar | 200-500ms |
| **Prefix search** | `PREFIX('2024')` | < 50ms |
| **Türkçe kelime arama** | `'yapım isleri'` | < 100ms |
| **Güncelleme (index rebuild)** | FTS5 rebuild 1000 record | 1-3 saniyelik batch |
| **DuckDB incremental update** | 5000 record INSERT | 2-5 saniye |

### 5.2 Riskler ve Mitigasyon

| Risk | Olasılık | Etki | Mitigasyon |
|---|---|---|---|
| **DuckDB boyutu artışı** | Yüksek | Uygulama boyutunu artırır | WASM build, sadece gerekli moduliler |
| **Senkronization gecikmesi** | Orta | Eskimiş search results | Event-driven update + fallback FTS5 |
| **Türkçe tokenizer uyuşmazlığı** | Orta | Yanlış eşleşmeler | FTS5 `unicode=1` + custom Turkish stemmer |
| **Concurrent search kilitleme** | Düşük | Arama başarısız olur | SQLite WAL mode, DuckDB read-only |
| **Memory usage artışı** | Orta | Electron RAM tüketimi | Cache limitleri, result sayfası bazlı pagination |

### 5.3 Veri Bütünlüğü

- **FTS5:** `is_deleted` filtresi ile soft delete onderstein
- **DuckDB:** `WHERE is_deleted = 0` koşulu ile tutarlı projeksiyon
- **Change tracking:** SQLite `updated_at` timestamp tracking, her güncelleme sonrası `rebuildIndex()` tetiklemesi
- **Audit trail:** Tüm index güncellemeleri `sys_audit_logs` kaydı ile izlenir

## 6. Önerilen Klasör ve Paket Yapısı

```
packages/
├── core/                    # Paylaşılan tipi ve helper'lar
│   └── search/              # SearchService interface + FTS5 helper
│       ├── types.ts
│       ├── fts5.ts          # SQLite FTS5 virtual table creation
│       └── duckdb.ts        # DuckDB connection + projection
│
├── database/                # Veritabanı katmanı
│   └── schema/              # Migration + FTS5 index definitions
│       └── add-fts5-indexes.sql
│
├── document-templates/     # Indexable field mappings
│   └── search-mappings.ts  # Hangilerin searchable olduğunu tanımla
│
├── audit-trail/            # Change events için listenerlar
│   └── search-index-updater.ts
│
└── renderer/
    └── components/
        └── search/          # UI component'ler
            ├── SearchBar.tsx
            ├── SearchResults.tsx
            └── SearchFilter.tsx
```

### 7. Aşamalı Uygulama Planı

#### Faza 1: Temel FTS5 Entegrasyonı (1-2 hafta)
- [ ] SQLite FTS5 virtual table creation script'ları
- [ ] `SearchService` interface ve basit implementasyonu
- [ ] `SearchBar` UI component'i
- [ ] Mevcut `DATA_TeminDosyasi` için FTS5 index
- [ ] Test: Basit konu/ tamin_no araması

#### Faza 2: DuckDB Analytic Projection (2-3 hafta)
- [ ] DuckDB WASM build entegrasyonu
- [ ] SQLite → DuckDB incremental projection
- [ ] Score/ranking algoritmaları
- [ ] Arama sonuçlarını birleştirme (FTS5 + DuckDB)

#### Faza 3: Global Search UI ve IPC (1 hafta)
- [ ] Global search paneli UI
- [ ] IPC handler'lar (`search:start`, `search:result`)
- [ ] Result navigation (next/prev, type filter)
- [ ] Kayıt türüne göre navigation (route generation)

#### Faza 4: Event-driven Senkronizasyon (1 hafta)
- [ ] SQLite trigger'lar ile Change Tracking
- [ ] DuckDB incremental rebuild
- [ ] Audit trail entegrasyonu

#### Faza 5: Optimization ve Testing (1 hafta)
- [ ] Performans testing ( büyük veri hacimli)
- [ ] Türkçe karakter testleri
- [ ] Fuzzy search doğrulama
- [ ] Memory usage profiling

### 8. Alternatif Mimari ve Karar Tablosu

| Kriter | FTS5 Sadece | DuckDB Sadece | Hibrit (Önerilen) |
|---|---|---|---|
| **Gerçek zamanlı latency** | ✅ < 100ms | ❌ 200-500ms | ✅ FTS5 anlık + DuckDB batch |
| **Karmaşık filtreleme** | ⚠️ Tek tablo | ✅ JOIN'lar | ✅ Hibrid approach |
| **Türkçe stemming** | ✅ Kolay | ⚠️ Extensions gerektirir | ✅ FTS5 + DuckDB custom |
| **Incremental update** | ⚠️ Rebuild maliyetli | ✅ INSERT/DELETE | ✅ FTS5 rebuild + DuckDB incremental |
| **Paket boyutu** | ✅ Küçük (+5MB) | ⚠️ Büyük (+30MB) | ✅ DuckDB WASM optimize |
| **Arama skoringu** | ⚠️ Sınırlı `rank()` | ✅ `similarity()` | ✅ FTS5 ranking + DuckDB scoring |
| **Kullanım karmaşıklığı** | ✅ Düşük | ❌ Yüksek | ⚠️ Orta (iki teknoloji) |

**Karar:** Büyük müşteri tabanlı, karmaşık arama ihtiyaçları olan TEMİN 360 için **Hibrit (FTS5 + DuckDB)** en iyi seçim. Basit aramalar FTS5 ile, analytics/raporlama ve skorlama DuckDB ile yürütülür.

## 9. Core Paketlerine Etki

1. **`packages/core`**: `SearchService` tipi tanımlaması, FTS5 helper fonksiyonlar, DuckDB bağlantı konfigürasyonu
2. **`packages/database`**: Migration script'lar, FTS5 virtual table definitions, triggertan CHANGE Tracking kolonları
3. **`packages/document-templates`**: `searchableFields` mappings, hangi sablonların hangi kolonların indexleneceği
4. **`packages/audit-trail`**: Search index update event'leri, değişiklik log'ları
5. **`packages/contracts`**: `SearchResult` ve `SearchOptions` typed contract'lar

## 10. Sonuç

**Özetle:**
- Mevcut `FindInPage` sadece **sayfa içi Ctrl+F** işlemi için, global arama için yeniden kullanılmayacak
- **Yeni bir `SearchService`** tasarlanmalı: FTS5 (anlık) + DuckDB (analitik) hibrid approach
- **Global Search UI** Ctrl+F'den farklı, uygulama genelinde her sayfada erişilebilen bir paneli olacak
- **Veri tutarlılığı:** Event-driven sync + periodic rebuild ile sağlanır
- **Performance:** Küçük aramalar < 100ms, büyük/analitik aramalar 200-500ms toleransındadır
- **Türkçe destek:** FTS5 `unicode=1` + custom stemmer, DuckDB benzer fonksiyonları

**İleri Adım:** Bu analiz onaylandıktan sonra Faza 1 (FTS5 temel entegrasyonu) başlatılmalı. İlk olarak `DATA_TeminDosyasi` için FTS5 index oluşturup arama işlevselliğini doğrulayın, ardından DuckDB incremental projection ile genişletin.

---
*Bu belge yalnızca mimari analiz ve tasarım amaçlıdır. Kod değişikliği, paket kurulum veya migration bu aşamada yapılmayacaktır.*