import { contextBridge, ipcRenderer, webFrame } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Whitelist of authorized IPC channels for Preload gatekeeper
const allowedChannels = new Set([
  // DB
  'db:query',
  'search:query', // Global Search (FTS5) — mevcut useEntitySearch sözleşmesi
  'db:run',
  'db:execute',
  'db:get',
  'db:all',
  'db:transaction',
  'db:hard-delete-firma',
  'db:bulk-import',
  'db:get-settings',
  'db:save-settings',
  'db:check-auth-setup',
  'db:setup-auth',
  'db:set-remember-me',
  'db:get-password-history',
  'system:get-pc-info',
  'db:send-recovery-email',
  'db:verify-recovery-code',
  'db:reset-password',
  // Security & Field Encryption Recovery
  'security:get-encryption-status',
  'security:get-recovery-key',
  'security:export-recovery-kit',
  'security:unlock-with-recovery-key',
  'db:export-smtp',
  'db:import-smtp',
  'email:verify-smtp',
  'email:send-firm-distribution',
  // Excel / CSV / Import / Export
  'db:export-kalem-excel',
  'db:import-kalem-excel',
  'db:export-table-excel',
  'db:export-table-template',
  'db:import-table-excel',
  'db:export-tasinir-template',
  'db:import-tasinir-excel',
  'db:export-okas-template',
  'db:import-okas-excel',
  'excel:read-preview',
  'excel:import-raw',
  'export-excel',
  'import-xlsx',
  'db:get-mutation-log',
  'db:login',
  'db:get-schema-dict',
  'db:export-sqlite',
  'db:resetPlaceholders',
  // Archive & Year Summary
  'db:get-year-summary',
  'db:close-year-records',
  'db:archive-old-records',
  // Workspace
  'workspace:create',
  'workspace:open',
  'workspace:save',
  'workspace:save-as',
  'workspace:close',
  'workspace:check-changes',
  'workspace:is-dirty',
  'workspace:get-dirty-summary',
  'workspace:get-meta',
  'workspace:backup',
  'workspace:backup-server',
  'workspace:backup-email',
  'workspace:backup-gdrive',
  'workspace:pocketbase-test',
  'workspace:pocketbase-push',
  'workspace:pocketbase-list',
  'workspace:start-gdrive-oauth',
  'workspace:list-gdrive-files',
  'workspace:download-gdrive-file',
  'workspace:delete-gdrive-file',
  'workspace:get-gdrive-state',
  'workspace:dismiss-gdrive-file',
  'workspace:disconnect-gdrive',
  'workspace:get-device-info',
  'workspace:get-device-presence',
  'workspace:refresh-device-presence',
  'workspace:get-session-status',
  'get-active-session-status',
  'workspace:upload-file',
  'workspace:upload-file-buffer',
  'workspace:delete-attachment',
  'workspace:read-attachment-base64',
  'workspace:export-attachments-zip',
  'workspace:open-attachments-folder',
  'workspace:open-file',
  'workspace:verify-detsis',
  'workspace:get-detsis-cache',
  // Document
  'belge:get-all-cikti-data',
  'get-all-cikti-data',
  'belge:get-document-payload',
  'get-document-payload',
  'belge:get-document',
  'get-document',
  'belge:save-document',
  'save-document',
  'belge:reset-document',
  'reset-document',
  'belge:delete-document',
  'delete-document',
  'belge:export-docx',
  'export-docx',
  'app:export-docx',
  'app:save-docx-as',
  'save-docx-as',
  'belge:export-udf',
  'export-udf',
  'app:export-udf',
  'belge:export-zip',
  'export-zip',
  'app:export-zip',
  'belge:print-html',
  'print-html',
  'app:print-html',
  'belge:get-printers',
  'get-printers',
  'app:get-printers',
  'belge:preview-pdf',
  'preview-pdf',
  'belge:open-pdf-external',
  'open-pdf-external',
  'belge:export-pdf',
  'export-pdf',
  'app:export-pdf',
  'app:save-pdf-as',
  'save-pdf-as',
  'app:open-pdf-preview',
  'open-pdf-preview',
  'belge:export-html',
  'export-html',
  'belge:export-xlsx',
  'export-xlsx',
  'belge:import-docx',
  'import-docx',
  'belge:import-xlsx',
  'import-xlsx',
  'belge:open-excel',
  'open-excel',
  'belge:convert-docx-to-pdf',
  'belge:convert-images-to-pdf',
  'belge:save-base64-file',
  // Network / Sync
  'network:is-online',
  'network:get-status',
  'network:start-server',
  'network:stop-server',
  'network:connect-client',
  'network:disconnect-client',
  'network:start-express',
  'network:stop-express',
  'network:pull-db',
  'network:push-db',
  'network:can-undo-sync',
  'network:undo-sync',
  'sync:test-connection',
  'sync:run-sync',
  'sync:push',
  'sync:pull',
  'network:verify-detsis',
  'network:get-detsis-cache',
  'network:search-detsis',
  'workspace:search-detsis',
  'network:get-detsis-subunits',
  'network:get-detsis-categories',
  'network:get-detsis-special-types',
  // Template
  'template:export',
  'template:import',
  'template:read-system',
  'template:write-system',
  'template-platform:render',
  // App
  'app:get-version',
  'app:isPackaged',
  'app:force-quit',
  'app:get-recent-files',
  'app:add-recent-file',
  'app:remove-recent-file',
  'app:get-initial-file',
  'get-initial-file',
  'app:get-changelog',
  'get-changelog',
  'app:send-bug-report',
  'app:get-user-email',
  // Dialog
  'dialog:showSaveDialog',
  'dialog:showOpenDialog',
  // AI
  'ai:generate',
  'ai:test',
  // Updater
  'updater:check',
  'updater:download',
  'updater:quit-and-install',
  'updater:set-dev-version',
  'app:cancel-quit-timeout',
  // Dev & Testing
  'dev:run-tests',
  // Shell
  'shell:openExternal',
  'shell:openPath',
  'shell:showItemInFolder',
  'open-external-url',
  'open-external',
  // MinIO / Storage
  'workspace:minio-test',
  'workspace:minio-push',
  'workspace:minio-list',
  'workspace:minio-download',
  'workspace:minio-delete',
  // Logs
  'logs:get-path',
  'logs:open-file',
  'logs:open-dir',
  'logs:read-recent',
  // Belgelerim Kütüphanesi
  'kutuphane:grup:list',
  'kutuphane:grup:save',
  'kutuphane:grup:delete',
  'kutuphane:belge:list',
  'kutuphane:belge:get',
  'kutuphane:belge:create',
  'kutuphane:belge:saveRevision',
  'kutuphane:belge:updateMeta',
  'kutuphane:belge:trash',
  'kutuphane:belge:restore',
  'kutuphane:belge:permanentDelete',
  'kutuphane:belge:purgeExpired',
  'kutuphane:yertutucu:list',
  'kutuphane:yertutucu:save',
  'kutuphane:yertutucu:delete',
  'kutuphane:yertutucu:findUsages',
  'kutuphane:yertutucu:renameKey',
  'kutuphane:dosyaya-bagla',
  'kutuphane:dosya-ek-belgeleri:list',
  'kutuphane:sablona-yayinla',
  // Clipboard
  'clipboard:readText',
  'clipboard:writeText',
  // Audit Trail & Inspection
  'audit:get-history',
  'audit:verify-chain',
  'audit:seal-pending',
  // Finance & Accounting Service Channels
  'finance:get-incoming-procurements',
  'finance:get-budget-summary',
  'finance:execute-direct-payment',
  'accounting:get-mif-drafts',
  'accounting:get-oeb-drafts',
  // Workflow Engine, Tasks & Notifications
  'workflow:get-instance',
  'workflow:get-available-actions',
  'workflow:execute-transition',
  'workflow:get-history',
  'workflow:get-tasks',
  'workflow:get-notifications',
  'workflow:mark-notification-read',
  'workflow:mark-all-notifications-read',
  // Background Notification Manager
  'notifications:get-status',
  'notifications:scan-now',
  'notifications:update-config',
  // Direct Procurement Core Channels (@temin360/direct-procurement-core)
  'procurement:get-file',
  'procurement:enter-quote',
  'procurement:select-winner',
  'procurement:approve-result',
  'procurement:record-acceptance',
  'procurement:approve-acceptance',
  'procurement:calculate-deductions',
  'procurement:get-printers',
  'procurement:print-document',
  'procurement:get-file-list-item',
  'procurement:get-file-detail-view',
  'procurement:check-compliance',
  'procurement:generate-ekap-form',
  'procurement:firms:list-pool',
  'procurement:firms:list-dossier',
  'procurement:firms:invite',
  'procurement:firms:create-and-invite',
  'procurement:firms:update',
  'procurement:firms:remove',
  'procurement:items:fetch-bundle',
  'procurement:items:insert',
  'procurement:items:update',
  'procurement:items:delete',
  'procurement:items:reorder',
  'procurement:items:batch-insert',
  'procurement:items:duplicate',
  'procurement:items:sync-library',
  'procurement:files:list',
  'procurement:budget-ceiling:summary',
  'procurement:calendar:list-dossiers',
  'procurement:closing:list-dossiers',
  'procurement:closing:set-lock',
  'procurement:closing:close',
  'procurement:closing:update-ekap',
  'procurement:closing:normalize-temin-nos',
  'procurement:suppliers:list-matching-data',
  'procurement:suppliers:list-attached-dossiers',
  'procurement:suppliers:merge',
  'procurement:suppliers:assign-code',
  'procurement:suppliers:delete-stub',
  'procurement:suppliers:auto-assign-codes',
  'procurement:suppliers:sync-orphan-bids',
  'procurement:suppliers:list-history',
  'procurement:suppliers:list-dossier-items',
  'procurement:suppliers:list-won-dossiers',
  'procurement:dosya:get-summary-fields',
  'procurement:dosya:update-fields',
  'procurement:dosya:list-guard-firms',
  'procurement:dosya:list-ambar-options',
  'procurement:dosya:get-ready-snapshot-count',
  'procurement:dosya:list-overview-summaries',
  'procurement:dosya:list-attachments',
  'procurement:dosya:list-signed-docs',
  'procurement:dosya:update-signed-doc-json',
  'procurement:dosya:delete-signed-doc',
  'procurement:dosya:record-calculation-revision',
  'procurement:dosya:get-belge-adapter-data',
  'procurement:dosya:get-teklif-mektubu-data',
  'procurement:dosya:list-catalog-for-sync',
  'procurement:dosya:sync-kalem-from-catalog',
  'procurement:dosya:list-evrak-akisi-dossiers',
  'procurement:dosya:resolve-evrak-akisi-dossier',
  'procurement:dosya:get-evrak-akisi-context',
  'procurement:dosya:insert-signed-doc',
  'procurement:dosya:get-cikti-merkezi-status',
  'procurement:dosya:get-excel-export-bundle',
  'procurement:dosya:upsert-kanban-belge',
  'procurement:dosya:mark-docs-signed-bulk',
  'procurement:dosya:delete-kalem-with-bids',
  'procurement:dosya:insert-temin-kalem',
  'procurement:dosya:list-library-kalem-keys',
  'procurement:dosya:insert-library-kalem',
  'procurement:dosya:list-komisyon-with-sablons',
  'procurement:dosya:get-malzeme-excel-bundle',
  'procurement:dosya:get-dosya-screen-bundle',
  'procurement:dosya:get-db-table-counts',
  'procurement:dosya:get-piyasa-fiyat-bundle',
  'procurement:dosya:list-piyasa-komisyon',
  'procurement:dosya:upsert-piyasa-doc',
  'procurement:dosya:update-piyasa-doc-date',
  'procurement:dosya:delete-piyasa-doc',
  'procurement:dosya:get-komisyon-atama-bundle',
  'procurement:dosya:list-global-komisyon-members',
  'procurement:dosya:update-personnel-pref',
  'procurement:dosya:record-komisyon-history',
  'procurement:dosya:sync-global-komisyon',
  'procurement:dosya:get-komisyon-count',
  'procurement:dosya:mark-komisyon-seeded',
  'procurement:dosya:list-komisyon-raw',
  'procurement:dosya:update-sablon-tercihleri',
  'procurement:dosya:list-kabul-komisyon',
  'procurement:dosya:get-kabul-dosya-summary',
  'procurement:dosya:list-fatura-belgeleri',
  'procurement:dosya:insert-fatura-belge',
  'procurement:dosya:update-fatura-belge',
  'procurement:preview:dosya-lists',
  'procurement:preview:reference-lists',
  'procurement:preview:kurum-info',
  'procurement:preview:preload-document',
  'procurement:preview:sync-dossier-header',
  'procurement:ihtiyac-raporu:list',
  'procurement:ihtiyac-raporu:get',
  'procurement:ihtiyac-raporu:get-kalemler',
  'procurement:ihtiyac-raporu:next-no',
  'procurement:ihtiyac-raporu:create',
  'procurement:ihtiyac-raporu:update',
  'procurement:ihtiyac-raporu:save-kalemler',
  'procurement:ihtiyac-raporu:delete',
  'procurement:ihtiyac-raporu:duplicate',
  'procurement:ihtiyac-raporu:save-snapshot',
  'procurement:ihtiyac-raporu:link-to-dosya',
  'procurement:ihtiyac-raporu:unlink-from-dosya',
  'procurement:ihtiyac-raporu:dosya-options',
  'procurement:ihtiyac-raporu:linked-for-dosya',
  'procurement:birimler:list',
  'procurement:birimler:list-personel',
  'procurement:birimler:list-kurumsal-kodlar',
  'procurement:birimler:create',
  'procurement:birimler:update',
  'procurement:birimler:delete',
  'procurement:birimler:add-personel',
  'procurement:birimler:assign-personel',
  'procurement:birimler:remove-personel',
  'procurement:mali-yonetim:load-overview',
  'procurement:mali-yonetim:list-dosya-faturalar',
  'procurement:mali-yonetim:save-fatura',
  'procurement:mali-yonetim:toggle-fatura-durum',
  'procurement:mali-yonetim:delete-fatura',
  'procurement:mali-yonetim:toggle-sozlesme',
  'procurement:mali-yonetim:toggle-dosya-lock',
  'procurement:kurum:get',
  'procurement:kurum:list',
  'procurement:kurum:save',
  'procurement:kurum:create',
  'procurement:kurum:delete',
  'procurement:kurum:list-butce-odenek',
  'procurement:kurum:delete-butce-odenek',
  'procurement:kurum:list-kod-sozlugu',
  'procurement:kurulum:sync-and-fetch-takip',
  'procurement:kurulum:dismiss',
  'procurement:kurulum:complete',
  'procurement:kurulum:check-setup-status',
  'procurement:kurulum:apply-setup',
  'procurement:butcekod:list',
  'procurement:butcekod:create',
  'procurement:butcekod:update',
  'procurement:butcekod:delete',
  'procurement:denetim-masasi:load-overview',
  'procurement:denetim-masasi:load-dosya-detail',
  'procurement:denetim-masasi:toggle-dosya-completed',
  'procurement:home:get-dashboard-stats',
  'procurement:home:get-active-dosya-summary',
  'procurement:home:list-announcements-data',
  'procurement:home:get-reference-meta',
  'procurement:home:list-price-research-table',
  'procurement:commission:list-tasks',
  'procurement:commission:save-task',
  'procurement:commission:delete-task',
  'procurement:commission:get-detail',
  'procurement:commission:add-member-slot',
  'procurement:commission:delete-member-slot',
  'procurement:commission:assign-member-personnel',
  'procurement:commission:get-role-detail',
  'procurement:commission:list-active-personnel',
  'procurement:commission:list-templates',
  'procurement:commission:list-dossier-overview',
  'procurement:commission:list-history',
  'procurement:commission:get-hizli-kadro-bundle',
  'procurement:commission:save-hizli-kadro',
  'procurement:notlar:list',
  'procurement:notlar:list-dosyalar',
  'procurement:notlar:create',
  'procurement:notlar:toggle',
  'procurement:notlar:toggle-pin',
  'procurement:notlar:update',
  'procurement:notlar:delete',
  'procurement:files:create',
  'procurement:files:update',
  'procurement:files:delete',
  'procurement:files:hard-delete',
  'procurement:files:bulk-delete',
  'procurement:files:bulk-hard-delete',
  'procurement:files:open',
  'procurement:files:next-number',
  'procurement:files:counts',
  'procurement:files:clone',
  'procurement:reference:wizard-bundle',
  'procurement:reference:library-summary',
  'procurement:reference:quick-create-unit',
  'procurement:reference:mali-analiz-meta',
  'procurement:reference:update-kurum-muhasebe',
  'procurement:dosyalar:get-raw-by-id',
  'procurement:dosyalar:inspector-meta',
  'procurement:documents:get-context',
  'procurement:documents:list-templates',
  'procurement:documents:preview',
  'procurement:documents:export-pdf',
  'procurement:documents:compile-html',
  'procurement:doc-instance:create',
  'procurement:doc-instance:open',
  'procurement:doc-instance:get',
  'procurement:doc-instance:list',
  'procurement:doc-instance:update',
  'procurement:doc-instance:patch',
  'procurement:doc-instance:save',
  'procurement:doc-instance:delete',
  'procurement:doc-instance:reset',
  'procurement:doc-instance:lock',
  'procurement:doc-instance:unlock',
  'procurement:doc-instance:revisions',
  // Malzeme, Poz, OKAS, Taşınır, Ölçü Birimi & Personel
  'procurement:malzeme:add',
  'procurement:malzeme:check-barkod',
  'procurement:malzeme:check-name',
  'procurement:malzeme:count-dossier-links',
  'procurement:malzeme:delete',
  'procurement:malzeme:get',
  'procurement:malzeme:list',
  'procurement:malzeme:list-dossier-companions',
  'procurement:malzeme:list-dossier-usages',
  'procurement:malzeme:list-linked-dossier-rows',
  'procurement:malzeme:list-pozlar',
  'procurement:malzeme:search-in-dossiers',
  'procurement:malzeme:update',
  'procurement:okaskod:add',
  'procurement:okaskod:delete',
  'procurement:okaskod:list',
  'procurement:olcubirimi:delete',
  'procurement:olcubirimi:delete-donusum',
  'procurement:olcubirimi:list',
  'procurement:olcubirimi:list-donusumler',
  'procurement:olcubirimi:save',
  'procurement:olcubirimi:save-donusum',
  'procurement:personel:add',
  'procurement:personel:add-unvan-gecmisi',
  'procurement:personel:delete',
  'procurement:personel:delete-unvan-gecmisi',
  'procurement:personel:get-unvan-at-date',
  'procurement:personel:list',
  'procurement:personel:list-roller',
  'procurement:personel:list-unvan-gecmisi',
  'procurement:personel:update',
  'procurement:personel:update-unvan-gecmisi',
  'procurement:pfa:list',
  'procurement:poz:add',
  'procurement:poz:bulk-add',
  'procurement:poz:delete',
  'procurement:poz:list',
  'procurement:poz:update',
  'procurement:tasinirkod:add',
  'procurement:tasinirkod:delete',
  'procurement:tasinirkod:list',
  // Raporlar, Rota, Şablon & Test Ekranları
  'procurement:raporlar:butce-odenek-bundle',
  'procurement:raporlar:butce-odenek-save',
  'procurement:raporlar:dokuman-add',
  'procurement:raporlar:dokuman-delete',
  'procurement:raporlar:dokuman-dosya-options',
  'procurement:raporlar:dokuman-list',
  'procurement:raporlar:dosya-list',
  'procurement:raporlar:malzeme-harcama',
  'procurement:raporlar:meta',
  'procurement:raporlar:muhteviyat-bundle',
  'procurement:raporlar:olay-orgusu',
  'procurement:rota:auto-link-dosya-birim',
  'procurement:rota:get-bootstrap-data',
  'procurement:sablon:add-placeholder',
  'procurement:sablon:delete',
  'procurement:sablon:delete-placeholder',
  'procurement:sablon:history',
  'procurement:sablon:list',
  'procurement:sablon:list-db-columns',
  'procurement:sablon:list-db-tables',
  'procurement:sablon:list-placeholders',
  'procurement:sablon:save',
  'procurement:sablon:update-placeholder',
  'procurement:test-ekranlari:list-snapshots',
  // System (Takip, Aşamalar, Harici Aktarım, Hızlı Dosya, KİK Limitleri, Mali Sözlük)
  'procurement:system:dosya-persist-progress',
  'procurement:system:dosya-toggle-lock',
  'procurement:system:dosya-update-hesaplama-esasi',
  'procurement:system:dosya-update-kaynak-id',
  'procurement:system:dosya-update-stage-status',
  'procurement:system:get-starred-docs',
  'procurement:system:harici-execute-tx',
  'procurement:system:harici-get-dossier-lock',
  'procurement:system:harici-list-dossiers',
  'procurement:system:harici-list-temin-numbers',
  'procurement:system:harici-search-dossiers',
  'procurement:system:harici-sync-ihtiyac-raporu',
  'procurement:system:hizli-dosya-insert',
  'procurement:system:hizli-dosya-list',
  'procurement:system:hizli-dosya-soft-delete',
  'procurement:system:hizli-dosya-update',
  'procurement:system:kik-limit-delete',
  'procurement:system:kik-limit-list',
  'procurement:system:kik-limit-upsert',
  'procurement:system:list-asamalar',
  'procurement:system:mali-list-kod-sozlugu',
  'procurement:system:mali-save-kod-sozlugu',
  'procurement:system:set-starred-docs',
  'procurement:system:takip-delete-belge',
  'procurement:system:takip-list-all-belgeler',
  'procurement:system:takip-list-belgeler',
  'procurement:system:takip-list-komisyonlar',
  'procurement:system:takip-toggle-sign',
  'procurement:system:takip-update-belge',
  'procurement:system:takip-update-dosya',
  'procurement:system:takip-upsert-belge',
  // Unified Export Platform & Calendar (.ics)
  'export:save-file',
  'calendar:list-dossiers',
  'calendar:build-ics-preview',
  'calendar:export-ics',
  // Native Electron Dialog Sync Channels (Issue #20400 Focus Lock Fix)
  'dialog:alert-sync',
  'dialog:confirm-sync',
  // Fatura (5018 / BKMYBS) Channels
  'fatura:list',
  'fatura:check-duplicate',
  'fatura:create',
  'fatura:cancel',
  'fatura:scan-duplicates',
  // Observability / Telemetry Channels (PostHog + GlitchTip via Main Process)
  'telemetry:track-event',
  'telemetry:capture-error',
  'telemetry:operation-event',
  'telemetry:get-status',
  'telemetry:set-consent',
  'telemetry:flush',
  // Şablon Doğrulama Channels
  'sablon-dogrulama:get',
  'sablon-dogrulama:list',
  'sablon-dogrulama:save',
  // Ambar, Stok, Hareket & TİF Channels
  'ambar:list',
  'ambar:create',
  'ambar:update',
  'ambar:delete',
  'ambar:stok:list',
  'ambar:hareket:list',
  'ambar:hareket:create',
  'ambar:tif:list',
  'ambar:tif:create',
  'ambar:tif:delete',
  'ambar:tif:update-durum'
])

// Native Dialogs synchronous bridge for standard alert() and confirm() APIs
const electronDialogs = {
  alertSync: (message: string): void => {
    ipcRenderer.sendSync('dialog:alert-sync', String(message ?? ''))
  },
  confirmSync: (message: string): boolean => {
    return Boolean(ipcRenderer.sendSync('dialog:confirm-sync', String(message ?? '')))
  }
}

// Whitelist of authorized fire-and-forget IPC send channels
const allowedSendChannels = new Set([
  'window-minimize',
  'window-maximize',
  'window-close',
  'window-toggle-devtools',
  'window:open-external',
  'window:open-secondary',
  'window:open-dosya',
  'window:close-secondary-windows',
  'tab:open-in-window',
  'tab:return-to-parent',
  'app:cancel-quit-timeout',
  'app:data-changed',
  'find-in-page:start',
  'find-in-page:stop',
  'open-external-url',
  'open-external'
])

// Whitelist of authorized main -> renderer IPC event channels
const allowedListenChannels = new Set([
  'updater:status',
  'app:quit-request',
  'app:navigate',
  'app:data-changed',
  'db:invalidated',
  'tab:returned-from-window',
  'open-external-file',
  'find-in-page:toggle',
  'find-in-page:result',
  'workspace:dirty-changed',
  'workspace:gdrive-status',
  'network:db-pushed',
  'network:db-pulled',
  'sync:document-updated',
  'notifications:updated'
])

// Secure gated wrapper exposing only authorized channels to renderer
const secureElectronAPI = {
  ...electronAPI,
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url)
  },
  dialog: electronDialogs,
  ipcRenderer: {
    invoke: (channel: string, ...args: any[]) => {
      if (!allowedChannels.has(channel)) {
        console.error(`[Preload Security] Access denied for unauthorized channel: '${channel}'`)
        return Promise.reject(new Error(`[Preload Security] Channel access denied: '${channel}'`))
      }
      return ipcRenderer.invoke(channel, ...args)
    },
    sendSync: (channel: string, ...args: any[]) => {
      if (!allowedChannels.has(channel)) {
        console.error(`[Preload Security] Access denied for unauthorized channel: '${channel}'`)
        return undefined
      }
      return ipcRenderer.sendSync(channel, ...args)
    },
    send: (channel: string, ...args: any[]) => {
      if (!allowedSendChannels.has(channel)) {
        console.error(`[Preload Security] Access denied for unauthorized send channel: '${channel}'`)
        return
      }
      ipcRenderer.send(channel, ...args)
    },
    on: (channel: string, listener: (...args: any[]) => void) => {
      if (!allowedListenChannels.has(channel)) {
        console.error(`[Preload Security] Access denied for unauthorized listen channel: '${channel}'`)
        return () => {}
      }
      return electronAPI.ipcRenderer.on(channel, listener)
    },
    once: (channel: string, listener: (...args: any[]) => void) => {
      if (!allowedListenChannels.has(channel)) {
        console.error(`[Preload Security] Access denied for unauthorized listen channel: '${channel}'`)
        return () => {}
      }
      return electronAPI.ipcRenderer.once(channel, listener)
    },
    removeListener: (channel: string, listener: (...args: any[]) => void) => {
      if (!allowedListenChannels.has(channel)) {
        return
      }
      ipcRenderer.removeListener(channel, listener)
    },
    removeAllListeners: (channel: string) => {
      if (!allowedListenChannels.has(channel)) {
        return
      }
      ipcRenderer.removeAllListeners(channel)
    }
  }
}

// Custom typed APIs for renderer
const api = {
  aiGenerate: (options: {
    prompt: string
    systemInstruction?: string
    enableDatabaseAccess?: boolean
    activeDosyaId?: number | null
  }) => ipcRenderer.invoke('ai:generate', options),
  aiTest: (provider: string, apiKey: string) => ipcRenderer.invoke('ai:test', provider, apiKey),
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),
  getPrinters: () => ipcRenderer.invoke('app:get-printers'),
  printHtml: (payload: any, options?: any) => ipcRenderer.invoke('app:print-html', payload, options),
  setDevVersion: (mode: boolean, version: string) =>
    ipcRenderer.invoke('updater:set-dev-version', mode, version),
  runTests: () => ipcRenderer.invoke('dev:run-tests'),
  openLogFile: () => ipcRenderer.invoke('logs:open-file'),
  openLogFolder: () => ipcRenderer.invoke('logs:open-dir'),
  readRecentLogs: (lineCount?: number) => ipcRenderer.invoke('logs:read-recent', lineCount),
  getAuditHistory: (filter?: { recordId?: number; tableName?: string; limit?: number }) =>
    ipcRenderer.invoke('audit:get-history', filter),
  verifyAuditChain: () => ipcRenderer.invoke('audit:verify-chain'),
  getActiveSessionStatus: () => ipcRenderer.invoke('get-active-session-status'),
  templatePlatform: {
    render: (request: {
      templateId: string
      data?: Record<string, unknown>
      orientation?: 'portrait' | 'landscape'
      margins?: { top?: number; right?: number; bottom?: number; left?: number }
    }) => ipcRenderer.invoke('template-platform:render', request)
  },
  finance: {
    getIncomingProcurements: () => ipcRenderer.invoke('finance:get-incoming-procurements'),
    getBudgetSummary: () => ipcRenderer.invoke('finance:get-budget-summary'),
    executeDirectPayment: (payload: any) =>
      ipcRenderer.invoke('finance:execute-direct-payment', payload)
  },
  accounting: {
    getMifDrafts: () => ipcRenderer.invoke('accounting:get-mif-drafts'),
    getOebDrafts: () => ipcRenderer.invoke('accounting:get-oeb-drafts')
  },
  workflow: {
    getInstance: (dosyaId: number) => ipcRenderer.invoke('workflow:get-instance', dosyaId),
    getAvailableActions: (payload: { dosyaId: number; actorRole?: string; actorId?: string }) =>
      ipcRenderer.invoke('workflow:get-available-actions', payload),
    executeTransition: (payload: {
      dosyaId: number
      transitionId: string
      actorRole: string
      actorId?: string
      reason?: string
      faturaNo?: string
      faturaTarihi?: string
    }) => ipcRenderer.invoke('workflow:execute-transition', payload),
    getHistory: (dosyaId: number) => ipcRenderer.invoke('workflow:get-history', dosyaId),
    getTasks: (filter?: { dosyaId?: number; role?: string; status?: string }) =>
      ipcRenderer.invoke('workflow:get-tasks', filter),
    getNotifications: (unreadOnly?: boolean) =>
      ipcRenderer.invoke('workflow:get-notifications', unreadOnly),
    markNotificationRead: (id: string) =>
      ipcRenderer.invoke('workflow:mark-notification-read', id),
    markAllNotificationsRead: () =>
      ipcRenderer.invoke('workflow:mark-all-notifications-read')
  },
  notifications: {
    getStatus: () => ipcRenderer.invoke('notifications:get-status'),
    scanNow: () => ipcRenderer.invoke('notifications:scan-now'),
    updateConfig: (partial: {
      enabled?: boolean
      desktopNotificationsEnabled?: boolean
      launchAtLogin?: boolean
      startHidden?: boolean
      minimizeToTray?: boolean
      notificationConsentAsked?: boolean
      intervalMs?: number
      staleDaysThreshold?: number
      upcomingDaysThreshold?: number
    }) => ipcRenderer.invoke('notifications:update-config', partial)
  },
  telemetry: {
    trackEvent: (payload: {
      event: string
      properties?: Record<string, unknown>
      correlation?: Record<string, unknown>
    }) => ipcRenderer.invoke('telemetry:track-event', payload),
    captureError: (payload: Record<string, unknown>) =>
      ipcRenderer.invoke('telemetry:capture-error', payload),
    reportOperation: (payload: Record<string, unknown>) =>
      ipcRenderer.invoke('telemetry:operation-event', payload),
    getStatus: () => ipcRenderer.invoke('telemetry:get-status'),
    setConsent: (consent: { analyticsEnabled?: boolean; errorReportingEnabled?: boolean }) =>
      ipcRenderer.invoke('telemetry:set-consent', consent),
    flush: () => ipcRenderer.invoke('telemetry:flush')
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', secureElectronAPI)
    contextBridge.exposeInMainWorld('api', api)
    contextBridge.exposeInMainWorld('electronDialogs', electronDialogs)

    // Electron Windows Focus-Bug (#20400, #41603) Çözümü:
    // Standart window.alert ve window.confirm çağrılarını Main World içinde anında bağla
    webFrame.executeJavaScript(`
      try {
        window.alert = function(message) {
          if (window.electronDialogs && typeof window.electronDialogs.alertSync === 'function') {
            window.electronDialogs.alertSync(String(message ?? ''));
          }
        };
        window.confirm = function(message) {
          if (window.electronDialogs && typeof window.electronDialogs.confirmSync === 'function') {
            return Boolean(window.electronDialogs.confirmSync(String(message ?? '')));
          }
          return false;
        };
      } catch (e) {
        console.error('[Preload] Failed to inject dialog polyfills into main world:', e);
      }
    `)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electron = secureElectronAPI
  // @ts-ignore
  window.api = api
  // @ts-ignore
  window.electronDialogs = electronDialogs
  // @ts-ignore
  window.alert = (message?: any) => electronDialogs.alertSync(String(message ?? ''))
  // @ts-ignore
  window.confirm = (message?: any) => electronDialogs.confirmSync(String(message ?? ''))
}
