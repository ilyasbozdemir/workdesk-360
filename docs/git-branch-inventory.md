# WorkDesk 360 / Temin 360 — Git Branch Envanteri

> **Kapsam ve İlkeler:** Bu envanter `d:\Github\ilyas-bozdemir\workdesk-360` deposundaki tüm local (`refs/heads/*`, 26 dal) ve remote (`refs/remotes/origin/*`, 29 dal) branch'leri, GitHub PR geçmişini (`gh pr list --state all --limit 200`, 66 PR kaydı) ve canlı uzak sunucu referanslarını (`git ls-remote --heads origin`) kapsamaktadır. Analiz boyunca hiçbir merge, rebase, reset, cherry-pick veya branch silme işlemi yapılmamıştır.
> **Canlı Durum Notu:** Analizin başında local `main` `220170a8` (PR #85) konumundayken, çalışma anında local `main` fast-forward edilerek `origin/main` ile eşitlenmiştir: güncel `refs/heads/main == refs/remotes/origin/main == a853f7bf` (`2026-11-22 08:06:01 +0300`, `Feat/temin360 desktop (#89)`). Aşağıdaki `origin/main` kıyaslamaları `a853f7bf` referansını temel alır.

---

## 1. Özet Tablo: Ana ve Aktif Zincir Branch'ler (`origin/main` Üzerine Yığılmış Yığın / Stack)

Repository'de **22 Kasım 2026** sonrası `main` (`a853f7bf`) hiç güncellenmemiştir; buna karşılık 9 açık PR ve bunların kümülatif dalları tek bir **lineer/kapsayıcı yığın (stacked branches)** oluşturur (`ancestor -> descendant` kapsamı `git merge-base --is-ancestor` ile doğrulanmıştır).

| # | Branch (Local / Remote) | Son Commit SHA | Tarih | Son Commit Mesajı | `origin/main` (`a853f7bf`) Kıyas (Behind / Ahead) | Merge Base (`origin/main`) | Türetildiği Kaynak / Bağlam | Açık / Kapalı PR İlişkisi | `origin/main` veya `feat/change-impact` İçinde mi? |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `main` & `origin/main` | `a853f7bf` | `2026-11-22 08:06:01 +0300` | `Feat/temin360 desktop (#89)` | `0 / 0` (önceki local `220170a8` 1 gerideydi) | `a853f7bf` | Ana üretim hattı | PR #89 (**MERGED**) | Evet (`origin/main`) / Evet (`feat/change-impact`) |
| 2 | `fix/electron-dialog-focus-lock` (`local` = `origin`) | `1d5304cc` | `2026-11-16 23:18:03 +0300` | `fix(finance): default karar pulu to 0 across finance modules and remove redundant transfer button from subscreen` | `9 / 54` | `76814bc6` (`PR #77`) | PR #77 sonrası `feat/harcama-talimati-route-and-mutemet` / `main` hattı | PR #78 (**MERGED** `fb52082b`); sonrasında **PR #88 OPEN** (ek commitler var) | Hayır / **Evet** (`feat/change-impact` atası) |
| 3 | `fix/accoting-screens` (`local` = `origin`) | `c0dd3829` | `2026-11-18 13:00:56 +0300` | `chore: release v1.0.0-rc.30` | `2 / 21` | `32cc35a5` (`PR #84`) | `release/temin360-v1.0.0-rc.21` sonrası `main`; PR #85 squash sonrası `rc.22..rc.30` eklendi | PR #85 (**MERGED** `220170a8`); sonrasında **PR #87 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 4 | `feat/temin360-tauri` (`local` = `origin`) | `d6f8dd95` | `2026-11-20 18:33:36 +0300` | `fix(ui): takiplistesi basligini gruplandirarak dağınık buton kalabalığını giderme...` | `2 / 33` | `32cc35a5` (`PR #84`) | `fix/accoting-screens` (`c0dd3829`) üzerine çıktı (`+12` commit) | **PR #86 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 5 | `feat/temin360-desktop` (`local` = `origin`) | `a4b49a08` | `2026-11-22 12:06:51 +0300` | `feat(core): add ITeminPreferencesStore contract, finalize sqlite repositories and add unit tests` | `1 / 168` | `220170a8` (`PR #85`) | `feat/temin360-tauri` + `fix/electron-dialog-focus-lock` birleşimli masaüstü çalışma hattı | PR #89 (**MERGED** `a853f7bf`); sonrasında PR #89 squash sonrası ek commitler için **PR #90 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 6 | `feat/core-playground` (`local` = `origin`) | `14f13bfb` | `2026-11-22 16:31:25 +0300` | `feat(core): package-level verification, ACID sqlite transaction, and test suite expansion` | `1 / 189` | `220170a8` (`PR #85`) | `feat/temin360-desktop` (`a4b49a08`) üzerinden türedi (`+21` commit) | **PR #91 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 7 | `feat/direct-procurement-core` (`local` = `origin`) | `59638ca9` | `2026-11-23 20:14:36 +0300` | `fix(playground): resolve repository-contract ID validation and isolate in-memory fallback models` | `1 / 205` | `220170a8` (`PR #85`) | `feat/core-playground` (`14f13bfb`) üzerine çıktı (`+16` commit) | **PR #92 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 8 | `feat/playground-temin-lab` (**LOCAL** / geride kalmış!) | `bd0ff3ed` | `2026-11-24 19:58:47 +0300` | `perf(vscode): exclude nft.json and ensure all .next patterns are blocked` | `0 / 219` | `a853f7bf` (`PR #89`) | `feat/direct-procurement-core` + `origin/main` merge (`+15` commit) | PR #93'ün eski local ucu (remote'dan **31 commit geride**) | Hayır / **Evet** (`origin/feat/template-platform-v2` atası) |
| 9 | `origin/feat/template-platform-v2` (`remote only`) | `1be096b7` | `2026-11-24 21:44:38 +0300` | `feat(packages): add @temin360/template-platform with modular Handlebars and document designer architecture` | `0 / 235` | `a853f7bf` (`PR #89`) | Local `feat/playground-temin-lab` (`bd0ff3ed`) üzerine çıktı (`+16` commit) | **PR #95 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 10 | `origin/feat/playground-temin-lab` (`remote`) | `4b74b35c` | `2026-11-25 09:07:43 +0300` | `feat(e2e): complete stage 6 full lifecycle verification with zero-seed persistence` | `0 / 250` | `a853f7bf` (`PR #89`) | `origin/feat/template-platform-v2` (`1be096b7`) üzerine çıktı (`+15` commit) | **PR #93 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 11 | `feat/temin360-workflow-e2e-studio` (`local` = `origin`) | `5e9c73f3` | `2026-12-02 20:33:06 +0300` | `chore: remove analysis text file` | `0 / 289` | `a853f7bf` (`PR #89`) | `origin/feat/playground-temin-lab` (`4b74b35c`) üzerine çıktı (`+39` commit) | **PR #94 OPEN** | Hayır / **Evet** (`feat/change-impact` atası) |
| 12 | `feat/change-impact` (`local` = `origin`) | `d7ce6e02` | `2026-12-05 11:25:36 +0300` | `chore: release v1.0.0-rc.52` | `0 / 312` | `a853f7bf` (`PR #89`) | `feat/temin360-workflow-e2e-studio` (`5e9c73f3`) üzerine çıktı (`+23` commit) | **PR #98 OPEN** | Hayır / **HEAD / Aktif Yığın Tepe Noktası** |

---

## 2. Squash-Merge Gölge Branch'leri (PR Merge Edilmiş, Ama Eski Branch Uçları Hâlâ Duranlar)

GitHub'da PR'lar **Squash & Merge** yöntemiyle `main`'e yeni commit SHA'larıyla aktarıldığı için, aşağıdaki branch uçları `git branch --merged` kontrollerinde görünmez (`isMergedIntoOriginMain: false`, `isMergedIntoFeatChangeImpact: false`), ancak içerikleri büyük ölçüde `main` içinde yer alır. Bazılarında ise PR merge edildikten **sonra** ek commit kaldığı için net diff vardır:

| Branch (Local / Remote) | Son Commit SHA | Tarih | Behind / Ahead (`origin/main`) | İlişkili PR | PR Sonrası Kalan Fark (`origin/main...branch` 3-dot) | Durum Değerlendirmesi |
|---|---|---|---|---|---|---|
| `origin/release/temin360-v1.0.0-rc.21` | `cefee1dd` | `2026-11-17 17:17:50` | `3 / 1` | PR #83, #84 (**MERGED**) | `6` dosya (versiyon/tag sync; squash `32cc35a5` içinde) | Merge edilmiş release dalı (güvenle temizlenebilir) |
| `feat/dosyalar-faturalar-scope-and-table` (`local` = `origin`) | `528e07c7` | `2026-11-17 12:27:16` | `5 / 5` | PR #82 (**MERGED** `0b27fabf`) | `38` dosya (bkmybs/Siparis/rc.20; PR #82 squash + PR #85/+ #89 sonrası devam etti) | Squash-merged gölge dal; içeriği PR #82 ve `feat/change-impact` tarafından kapsandı |
| `origin/feat/harcama-talimati-route-and-mutemet` | `786839be` | `2026-11-17 08:09:44` | `6 / 55` | PR #76, #77, #79 (**MERGED**) | `8` dosya | Squash-merged gölge dal |
| `origin/release/v1.0.0-rc.19` | `c665dbdb` | `2026-11-16 23:29:01` | `7 / 1` | PR #81 (**MERGED** `6d75be69`) | `10` dosya (`rc.19` manifest/pkg) | Squash-merged release dalı |
| `origin/fix/finance-karar-pulu-and-subscreen` | `a40cccdf` | `2026-11-16 23:19:40` | `8 / 1` | PR #80 (**MERGED** `831d395d`) | `6` dosya (karar pulu 0 varsayılanı) | Squash-merged gölge dal |
| `origin/fix/kunye-header-and-footer-cleanup` | `6302bad5` | `2026-11-15 11:07:36` | `12 / 1` | PR #75 (**MERGED** `1bacea66`) | `3` dosya | Squash-merged gölge dal |
| `origin/fix/clean-template-titles-and-teslim-alan` | `4bc7314b` | `2026-11-14 23:44:57` | `13 / 5` | PR #74 (**MERGED** `6148279c`) | `26` dosya (`AGENTS.md`, `DOGRUDAN_TEMIN_TEBLIGI_40666.md`, `teslim-tesellum`) | Squash-merged gölge dal |
| `origin/fix/temin-selector-center-and-zindex` | `8a52bf50` | `2026-11-14 21:02:17` | `14 / 3` | PR #73 (**MERGED** `a1eb9c0c`) | `45` dosya (`TeminSelector`, `luzum-muzekkeresi-onay-eki`) | Squash-merged gölge dal |
| `chore/update-benchmarks-and-stats` (`local` = `origin`) | `96c7ecf4` | `2026-11-14 20:17:11` | `15 / 1` | PR #72 (**MERGED** `445cc5c2`) | `3` dosya | Squash-merged gölge dal |
| `fix/audit-remediation-rc18` (`local` = `origin`) | `3b324c53` | `2026-11-14 19:35:35` | `16 / 46` | PR #71 (**MERGED** `b9f40c80`) | `98` dosya (`SimpleLayout`, `sqlSchemaAudit.test.ts`, vb.) | Squash-merged gölge dal |
| `feat/document-engine-architecture-cleanup` (`local` = `origin`) | `4501c53a` | `2026-11-13 19:08:10` | `17 / 31` | PR #69 (**MERGED** `0f62203d`) | `5` dosya (`sqlSchemaAudit.test.ts`, vb.) | Squash-merged gölge dal |
| `feat/temin360-refactor` (`local` = `origin`) | `518feb6d` | `2026-11-13 12:53:13` | `18 / 35` | PR #68 (CLOSED), PR #70 (**MERGED** `aac400ad`) | `166` dosya | Squash-merged gölge dal |
| `refactor/preview-data-to-package` (`local only`) | `5fc6c302` | `2026-11-10 13:00:04` | `18 / 8` | PR yok (ancak `feat/temin360-refactor`, `feat/document-engine-architecture-cleanup`, `fix/audit-remediation-rc18` atası!) | `54` dosya (`previewData` pakete taşıma) | Atası olduğu PR #69/#70/#71 üzerinden `main`'e squash-merged oldu |
| `feature/route-data-bridge-decouple` (`local` = `origin`) | `a6ebf3bf` | `2026-11-08 15:37:54` | `36 / 7` | PR #50 (**MERGED** `72107b5c`) | `122` dosya (`rc.14`, route contracts) | Squash-merged gölge dal |
| `origin/fix/workspace-launch-allowlist` | `6c136006` | `2026-11-08 13:41:38` | `37 / 85` | PR #41, #42, #49 (**MERGED**); PR #48 (CLOSED) | `334` dosya (`workflow-engine`, allowlist) | Squash-merged gölge dal |
| `feat/document-engine-example-pr` (`local` = `origin`) | `5fbdfb4b` | `2026-11-04 12:23:15` | `39 / 57` | PR #44, #46 (**MERGED**); PR #45 (CLOSED) | `147` dosya | Squash-merged gölge dal |
| `origin/refactor/document-engine-package` | `32a556d3` | `2026-10-31 16:29:00` | `41 / 4` | PR #43 (**MERGED** `cd2fd593`) | `21` dosya (`packages/document-engine`) | Squash-merged gölge dal |
| `fix/temin360-schema-followup` (`local` = `origin`) | `6166f1dd` | `2026-10-31 11:32:54` | `43 / 1` | PR #40 (**MERGED** `40b7ebc7`) | `5` dosya | Squash-merged gölge dal |
| `chore/module-branches-ruleset` (`local only`) | `d55b3218` | `2026-10-31 11:29:02` | `43 / 2` | PR yok (içerik `main`'deki ruleset dosyalarına girdi) | `3` dosya (`.github/BRANCH_PROTECTION.md`, `.github/rulesets/`) | Eski chore dalı |
| `fix/temin360-schema-integrity` (`local` = `origin`) | `7300d8c8` | `2026-10-31 11:08:38` | `45 / 7` | PR #39 (CLOSED, PR #38/#40 üzerinden gitti) | `7` dosya | Kapatılmış PR dalı |

---

## 3. Yerel / Uzak Ayrışmış veya Anormal Diff İçeren Tarihsel Branch'ler

| Branch (Local / Remote) | Son Commit SHA | Tarih | Behind / Ahead (`origin/main`) | Durum ve Kök Neden |
|---|---|---|---|---|
| `backup/clean-document-engine` (`local only`) | `d13c503a` | `2026-10-31 22:03:46` | `40 / 8` | `cd2fd593` (#43) ve `282af43e` merge'i; içinde `cf4152a6` commit'i yer alıyor ve `apps/ihale360-desktop` (`~516k` satır) silindiği için `1536 files changed, 2093 insertions(+), 516645 deletions(-)` görünüyor. **Kesinlikle merge edilmemelidir.** |
| `clean-document-engine` (`local only`) | `d13c503a` | `2026-10-31 22:03:46` | `40 / 8` | `backup/clean-document-engine` ile birebir aynı commit (`d13c503a`). |
| `refactor/document-engine-package` (**LOCAL**) | `21fd5b2d` | `2026-10-31 16:09:03` | `42 / 9` | `origin/refactor/document-engine-package` (`32a556d3`) ile **uyuşmuyor**. Local uç `apps/ihale360-desktop` silen ve `apps/belge360-desktop` ekleyen eski denemeyi (`1489 dosya, -516.715 satır`) içeriyor. |

---

## 4. `origin/main` Atasında Yer Alan Tarihi / Arşiv / Modül Branch'leri (Değişiklik Farkı = 0)

Bu branch'ler `git merge-base --is-ancestor <ref> origin/main` kontrolünde doğrudan **`main` (`a853f7bf`) içinde yer alır** (`aheadOrigin: 0`). Hiçbirinde `main`'e eklenecek yeni değişiklik kalmamıştır:

| Branch (Local / Remote) | Son Commit SHA | Tarih | Behind `origin/main` | Notlar |
|---|---|---|---|---|
| `origin/module/temin360` | `36c46117` | `2026-11-09 12:41:21` | `18` | `rc.16` (#67) seviyesinde kaldı; PR #37, #38 (**MERGED**) |
| `origin/module/disk-analiz`, `origin/module/flowdesk`, `origin/module/ihale360`, `origin/module/personel360` | `36c46117` | `2026-11-09 12:41:21` | `18` | Temin360 dışı modül dağıtım dalları (`rc.16` üzerinde dondurulmuş) |
| `module/temin360`, `module/disk-analiz`, `module/flowdesk`, `module/ihale360`, `module/personel360` (**LOCAL**) | `db4f5b22` | `2026-11-08 20:06:02` | `31` | Remote `module/*` dallarının da 13 commit gerisinde (PR #54 seviyesi) |
| `archive/ihale360-desktop` (`local only`) | `f04f2d6b` | `2026-10-28 08:18:52` | `64` | Arşiv dalı; `main` içinde |
| `origin/feat/accessibility-font-scaling-13` | `d772fff0` | `2026-10-17 21:17:53` | `264` | PR #28 (**CLOSED**), commitler atada |
| `refactor/modularization` (`local` = `origin`) | `7dcc3645` | `2026-10-11 15:46:58` | `385` | PR #26, #27 (**MERGED**) |
| `refactor/split-large-files` (`local`) | `82dbb442` | `2026-10-03 19:18:28` | `503` | PR #22–#25 (**MERGED**); remote uçtan (`8274921a`) 1 commit önde ve o commit de `main`'de |
| `origin/refactor/split-large-files` (`remote`) | `8274921a` | `2026-10-03 18:47:23` | `504` | `main` içinde |
| `origin/fix/edit-button-input-state-management` | `fd8ea893` | `2026-07-15 13:40:40` | `1234` | Temmuz 2026 tarihli eski dal; `main` içinde |

---

## 5. Silinmiş (Remote Head'i Artık Bulunmayan) PR Branch'leri

GitHub PR kayıtlarında (`gh pr list --state all`) `headExists: false` olarak doğrulanan, yani merge edildikten sonra hem local hem remote branch'i silinmiş PR'lar şunlardır:

- **PR #51** (`fix/ci-release-missing-app`, merge `c44cf5c8`, `2026-11-08`)
- **PR #52** (`fix/ci-module-electron-download`, merge `f10f8498`, `2026-11-08`)
- **PR #53** (`fix/antet-birim-and-sidebar-cleanup`, merge `bdf2da58`, `2026-11-08`)
- **PR #54** (`fix/antet-birim-attachment-and-rota`, merge `db4f5b22`, `2026-11-08`)
- **PR #55** (`fix/strip-detsis-hierarchy-arrow-from-antet`, merge `54644dde`, `2026-11-08`)
- **PR #56** (`fix/unit-personnel-role-link-and-antet-binding`, merge `cb87cd06`, `2026-11-08`)
- **PR #57** (`fix-personel-birim-id-and-antet-binding`, merge `f1bbab16`, `2026-11-08`)
- **PR #58** (`feat-official-header-definition-contract`, merge `38883c6f`, `2026-11-08`)
- **PR #59** (`fix-ci-fixtures-and-dates`, merge `835a8c6a`, `2026-11-08`)
- **PR #60** (`fix/antet-birim-personel-entegrasyonu`, merge `3301bff1`, `2026-11-08`)
- **PR #61** (`chore/format-birim-personel-hooks`, merge `0439f181`, `2026-11-08`)
- **PR #62** (`fix/kurum-muhatap-basligi-kayit-kaliciligi`, merge `38cecf4f`, `2026-11-08`)
- **PR #63** (`feat/dynamic-header-architecture`, merge `e2486537`, `2026-11-08`)
- **PR #64** (`release/v1.0.0-rc.15`, merge `d47a89ee`, `2026-11-08`)
- **PR #65** (`fix-kurum-data-retention-and-schema47-tests`, merge `a9b00872`, `2026-11-09`)
- **PR #66** (`chore-manifest-current-version-and-rc15`, merge `342c2c08`, `2026-11-09`)
- **PR #67** (`release/v1.0.0-rc.16`, merge `36c46117`, `2026-11-09`)

---

## 6. Branch Soy Ağacı ve Kapsam İlişkisi Özeti

```
main (a853f7bf, 2026-11-22, PR #89)
 └── feat/temin360-desktop (a4b49a08, PR #90 OPEN) [atasında: fix/accoting-screens (#87), feat/temin360-tauri (#86), fix/electron-dialog-focus-lock (#88)]
      └── feat/core-playground (14f13bfb, PR #91 OPEN)
           └── feat/direct-procurement-core (59638ca9, PR #92 OPEN)
                └── feat/playground-temin-lab (local: bd0ff3ed)
                     └── origin/feat/template-platform-v2 (1be096b7, PR #95 OPEN)
                          └── origin/feat/playground-temin-lab (4b74b35c, PR #93 OPEN)
                               └── feat/temin360-workflow-e2e-studio (5e9c73f3, PR #94 OPEN)
                                    └── feat/change-impact (d7ce6e02, PR #98 OPEN)  <-- TÜM AÇIK PR'LARI KAPSAR
```
