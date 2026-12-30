# Ortak Masaüstü UI Paketi Planı (`@worksuite-360/ui`)

## Amaç

Monorepo genelindeki tüm Electron masaüstü uygulamaları (`temin360-desktop`, `app-workspace`, `gelir360-desktop`, `mulk360-desktop`, `muhasebe360-desktop`, `personel360-desktop`, `flowdesk-desktop`, `disk-analiz-360-desktop`) şu an pencere kontrolleri, üst başlık (titlebar), yan menü ve tema tokenlarını ayrı ayrı kopyalamaktadır.

Bu tekrarları kaldırmak için ortak bileşenler tek bir workspace paketine (`packages/ui` — `@worksuite-360/ui`) taşınacaktır.

## İlk Aşamada Taşınan Ortak Bileşenler (`packages/ui`)

Durum: **İlk iskelet ve bileşenler oluşturuldu** (uygulama geçişleri bir sonraki aşamada yapılacaktır).

1. **`WindowControls`** (Kaynak referans: `apps/temin360-desktop/src/renderer/src/components/layout/header/WindowControls.tsx`)
   - `h-9`, `w-9 sm:w-10`, `minimize`, `maximize` (`Square` / `Copy`), `close`, `aria-label`, `hover:bg-rose-600`, `no-drag`
   - IPC bağlamasından bağımsız prop arayüzü: `{ onMinimize, onMaximize, onClose, isMaximized?, minimizeLabel?, maximizeLabel?, closeLabel? }`
2. **`DesktopTitlebar`**
   - Uygulama ikonu, başlık, alt başlık, rozet, orta/sağ slotlar, tema değiştirici (`isDark`, `onToggleTheme`), sağda `WindowControls`
3. **`DesktopFooter`** (Kaynak referans: `apps/temin360-desktop/src/renderer/src/components/layout/Footer.tsx`)
   - IPC ve store bağlamasından bağımsız alt durum çubuğu (`fileName`, `onFileClick`, `institutionName`, `metaItems`, `left`/`center`/`right` slotlar, `version`, `onAboutClick`)
4. **`SidebarShell`** (Kaynak referans: `apps/temin360-desktop/src/renderer/src/components/layout/Sidebar.tsx`)
   - Daraltılabilir ortak yan menü kabuğu (`header`, `children`, `footer`, kontrollü/kontrolsüz `isCollapsed`)
5. **`DesktopShell`**
   - `titlebar`, `sidebar`, `tabsBar`, `main` (`children`) ve `footer` düzenini birleştiren ana masaüstü kabuğu
6. **Ortak Tema Tokenları (`@worksuite-360/ui/tokens.css`)**
   - Ara renk tonları (`slate-55` .. `955` vb.), `--theme-bg-*`, `--theme-text-*`, `--theme-border-*`, `--theme-primary`, `--theme-card-*`, `--theme-sidebar-*`, `.custom-scrollbar`, `.no-scrollbar` ve `.app-drag-region` / `.app-no-drag` yardımcıları
7. **Temel UI Primitifleri (`@worksuite-360/ui/primitives`)**
   - `Button`, `Badge`, `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`), `EmptyState`, `Modal`

## Sıradaki Aşama

- Uygulamaların (`temin360-desktop`, `gelir360-desktop`, `app-workspace` vb.) `package.json` dosyalarına `"@worksuite-360/ui": "workspace:*"` eklenip kademeli geçiş yapılması.
- İhtiyaç duyulan ek ortak bileşenlerin (`Toast`, `Popover`, `DropdownMenu` vb.) aynı genel prop yaklaşımıyla eklenmesi.

## Kural

Yeni eklenecek her KAMU 360 modül uygulaması (`gelir360-desktop`, `mulk360-desktop` vb.) Temin 360'ın tüm 4734 ekranlarını kopyalamaz; bu ortak kabuk ve tek Ana Ekran üzerinden geliştirilir.
