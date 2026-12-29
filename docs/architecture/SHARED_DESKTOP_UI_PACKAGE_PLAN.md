# Ortak Masaüstü UI Paketi Planı (`@worksuite-360/ui`)

## Amaç

Monorepo genelindeki tüm Electron masaüstü uygulamaları (`temin360-desktop`, `app-workspace`, `gelir360-desktop`, `mulk360-desktop`, `muhasebe360-desktop`, `personel360-desktop`, `flowdesk-desktop`, `disk-analiz-360-desktop`) şu an pencere kontrolleri, üst başlık (titlebar), yan menü ve tema tokenlarını ayrı ayrı kopyalamaktadır.

Bu tekrarları kaldırmak için ortak bileşenler tek bir workspace paketine (`packages/ui` — `@worksuite-360/ui`) taşınacaktır.

## İlk Aşamada Taşınacak Ortak Bileşenler

1. **`WindowControls`** (Kaynak referans: `apps/temin360-desktop/src/renderer/src/components/layout/header/WindowControls.tsx`)
   - `h-9`, `w-9 sm:w-10`, `minimize`, `maximize`, `close`, `aria-label`, `hover:bg-rose-600`, `no-drag`
   - IPC bağlamasından bağımsız prop arayüzü: `{ onMinimize, onMaximize, onClose, isMaximized? }`
2. **`DesktopTitlebar`**
   - Uygulama ikonu, başlık, alt başlık, tema değiştirici (`ThemeToggle`), sağda `WindowControls`
3. **Ortak Tema Tokenları (`tokens.css`)**
   - `--theme-bg-*`, `--theme-text-*`, `--theme-border-*`, `--theme-primary`, `--theme-card-*`, scrollbar ve `app-drag-region` yardımcıları
4. **Temel UI Primitifleri**
   - `Button`, `Badge`, `Card`, `Modal`, `Toast`, `EmptyState`, `SidebarShell`

## Kural

Yeni eklenecek her KAMU 360 modül uygulaması (`gelir360-desktop`, `mulk360-desktop` vb.) Temin 360'ın tüm 4734 ekranlarını kopyalamaz; bu ortak kabuk ve tek Ana Ekran üzerinden geliştirilir.
