import React from "react";
import {
  Check,
  Copy,
  Edit3,
  FileSpreadsheet,
  History as HistoryIcon,
  Link2,
  Lock,
  Package,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { PrintDropdownButton } from "@renderer/screens/dosya/components/PrintDropdownButton";
import { MalzemeTabloPopover } from "../MalzemeTabloPopover";
import { DocumentImpactStatusBar } from "./DocumentImpactStatusBar";
import type {
  DossierDocumentSnapshotStatus,
  RecentChangeNotice,
} from "../../utils/itemChangeGuard";

interface MalzemeTablosuToolbarProps {
  items: any[];
  isYapim: boolean;
  isHizmet: boolean;
  isExportingMasterExcel: boolean;
  handleExportMasterExcel: () => Promise<void>;
  handleOpenSablonByDosyaAdi: (targetKey: string) => void;
  setIsAddModalOpen: (open: boolean) => void;
  disableDocumentGuidance?: boolean;
  combinedSablons: any[];
  sablons?: any[];
  activeStarredDocs?: string[] | null;
  ciktiLoading?: boolean;
  onSablonClick?: (sablon: any, title: string) => void;
  onQuickPrint?: (sablon: any) => void;
  onExport?: (sablon: any, format: "pdf" | "docx" | "udf") => void;
  onOpenExternal?: (sablon: any) => void;
  isSablonDisabled?: (cleanName: string) => boolean;
  selectedIdsCount: number;
  handleToggleSelectAll: () => void;
  handleClearSelection?: () => void;
  handleDuplicateSelected?: () => Promise<void>;
  handleDeleteSelected: () => Promise<void>;
  handleExcelImport: () => Promise<void>;
  handleDownloadTemplate: () => Promise<void>;
  handleExportToLibrary: () => Promise<void>;
  handleTriggerKatalogSync: () => void;
  onOpenIhtiyacRaporuModal?: () => void;
  hasLinkedIhtiyacRaporu?: boolean;
  isExcelMode?: boolean;
  setIsExcelMode?: (val: boolean) => void;
  hasSnapshots?: boolean;
  snapshotCount?: number;
  snapshotDocuments?: DossierDocumentSnapshotStatus[];
  activeQuoteCount?: number;
  recentChangeNotice?: RecentChangeNotice | null;
  onDismissChangeNotice?: () => void;
}

export function MalzemeTablosuToolbar({
  items,
  isYapim,
  isHizmet,
  isExportingMasterExcel,
  handleExportMasterExcel,
  handleOpenSablonByDosyaAdi,
  setIsAddModalOpen,
  disableDocumentGuidance,
  combinedSablons,
  sablons,
  activeStarredDocs,
  ciktiLoading,
  onSablonClick,
  onQuickPrint,
  onExport,
  onOpenExternal,
  isSablonDisabled,
  selectedIdsCount,
  handleToggleSelectAll,
  handleClearSelection,
  handleDuplicateSelected,
  handleDeleteSelected,
  handleExcelImport,
  handleDownloadTemplate,
  handleExportToLibrary,
  handleTriggerKatalogSync,
  onOpenIhtiyacRaporuModal,
  hasLinkedIhtiyacRaporu,
  isExcelMode,
  setIsExcelMode,
  hasSnapshots,
  snapshotCount = 0,
  snapshotDocuments = [],
  activeQuoteCount = 0,
  recentChangeNotice = null,
  onDismissChangeNotice,
}: MalzemeTablosuToolbarProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2.5 mb-2">
      <div className="sticky top-2 z-20 -mx-1 px-3 py-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col gap-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                {isYapim
                  ? "Dosyadaki İmalat / İş Kalemleri (Pozlar)"
                  : isHizmet
                  ? "Dosyadaki Hizmet Kalemleri"
                  : "Dosyadaki İhtiyaç Kalemleri"}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full font-bold">
                {items.length}
              </span>
            </h3>

            <button
              type="button"
              onClick={() => setIsExcelMode?.(!isExcelMode)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                isExcelMode
                  ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-xs"
                  : "bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/70 hover:bg-blue-100/70"
              }`}
              title={isExcelMode
                ? "Düzenleme modunu kapat ve tabloyu görüntüle"
                : "Tüm satırları doğrudan düzenle"}
            >
              {isExcelMode
                ? <Check className="w-3 h-3 shrink-0" />
                : <Edit3 className="w-3 h-3 shrink-0" />}
              <span>{isExcelMode ? "Düzenlemeyi Bitir" : "Düzenle"}</span>
            </button>

            {hasSnapshots && (
              <span
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80"
                title="Bu dosyaya ait resmî evrak çıktısı / snapshot kaydı bulunmaktadır."
              >
                <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Resmî Evrak ({snapshotCount})</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 relative flex-wrap">
            <button
              type="button"
              onClick={handleExportMasterExcel}
              disabled={isExportingMasterExcel}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 h-8 rounded-xl text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 transition-all cursor-pointer disabled:opacity-50"
              title="Doğrudan Temin Dosya Excel Raporunu (.xlsx) İndir"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {isExportingMasterExcel ? "Hazırlanıyor..." : "Excel Raporu"}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleOpenSablonByDosyaAdi("son-alim-fiyat-cetveli")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 h-8 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 transition-all cursor-pointer"
              title="Son Alım Fiyat Cetveli & Geçmiş Alım Fiyatları"
            >
              <HistoryIcon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Son Alım Fiyatları</span>
            </button>

            {!disableDocumentGuidance && combinedSablons.length > 0 &&
              onSablonClick && (
              <PrintDropdownButton
                kategori="1-ihtiyac-tespiti-ve-baslangic"
                sablons={sablons || []}
                overrideSablons={combinedSablons}
                activeStarredDocs={activeStarredDocs || []}
                ciktiLoading={ciktiLoading || false}
                handleOpenPreviewForSablon={onSablonClick}
                quickPrint={async (sablon) =>
                  onQuickPrint && onQuickPrint(sablon)}
                quickExport={async (sablon, format) =>
                  onExport && onExport(sablon, format)}
                quickOpenExternal={async (sablon) =>
                  onOpenExternal && onOpenExternal(sablon)}
                isSablonDisabled={isSablonDisabled}
                buttonHeightClass="py-1.5"
              />
            )}

            <MalzemeTabloPopover
              step={1}
              selectedCount={selectedIdsCount}
              totalCount={items.length}
              onSelectAll={handleToggleSelectAll}
              onDeleteSelected={handleDeleteSelected}
              onExportMasterExcel={handleExportMasterExcel}
              onExcelImport={handleExcelImport}
              onDownloadTemplate={handleDownloadTemplate}
              onExportToLibrary={handleExportToLibrary}
              onKatalogSync={handleTriggerKatalogSync}
              onIhtiyacRaporuBagla={onOpenIhtiyacRaporuModal}
              disableDocumentGuidance={disableDocumentGuidance}
              onIhtiyacListesi={() =>
                handleOpenSablonByDosyaAdi("ihtiyac-listesi")}
              onIhtiyacTalepFormu={() =>
                handleOpenSablonByDosyaAdi("ihtiyac-talep-formu")}
              onLuzumMuzekkeresi={() =>
                handleOpenSablonByDosyaAdi("luzum-muzekkeresi")}
              onLuzumMuzekkeresiOnayEki={() =>
                handleOpenSablonByDosyaAdi("luzum-muzekkeresi-onay-eki")}
              onLuzumMuzekkeresiTeslimTesellum={() =>
                handleOpenSablonByDosyaAdi("luzum-muzekkeresi-teslim-tesellum")}
              onHarcamaTalimati={() =>
                handleOpenSablonByDosyaAdi("harcama-talimati")}
              onHarcamaPusulasi={() =>
                handleOpenSablonByDosyaAdi("harcama-pusulasi")}
              onGorevlendirmeOnayi={() =>
                handleOpenSablonByDosyaAdi("komisyon-gorevlendirme-onayi")}
              onGorevlendirmeOnayEki={() =>
                handleOpenSablonByDosyaAdi("komisyon-gorevlendirme-onayi-eki")}
              onFiyatArastirmaKomisyonu={() =>
                handleOpenSablonByDosyaAdi("fiyat-arastirma-tutanagi")}
              onPiyasaArastirmaGorevlendirmesi={() =>
                handleOpenSablonByDosyaAdi(
                  "piyasa-fiyat-arastirma-gorevlendirmesi",
                )}
              onMuayeneKabulBelgesi={() =>
                handleOpenSablonByDosyaAdi("muayene-kabul-komisyonu")}
              onYaklasikMaliyetKomisyonu={() =>
                handleOpenSablonByDosyaAdi("yaklasik-maliyet-komisyonu")}
              onYaklasikMaliyetArastirmaMektubu={() =>
                handleOpenSablonByDosyaAdi("arastirma-mektubu")}
              onMuayeneKabulKomisyonu={() =>
                handleOpenSablonByDosyaAdi("muayene-kabul-komisyonu")}
              onSonAlimCetveli={() =>
                handleOpenSablonByDosyaAdi("son-alim-fiyat-cetveli")}
              onOnayBelgesi={() =>
                handleOpenSablonByDosyaAdi("dogrudan-temin-onay-belgesi")}
            />
          </div>
        </div>

        {/* Alt Şerit: İhtiyaç Raporu / Seçim Çip'leri (Sol) + Ana Ekleme Butonu (Sağ) */}
        <div className="flex items-center justify-between flex-wrap gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 flex-wrap">
            {onOpenIhtiyacRaporuModal && (
              <button
                type="button"
                onClick={onOpenIhtiyacRaporuModal}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  hasLinkedIhtiyacRaporu
                    ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border-indigo-200/90 dark:border-indigo-800/70"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
                title="İhtiyaç Raporunu Bu Doğrudan Temin Dosyasına Bağla & Kalemleri Otomatik Aktar"
              >
                <Link2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>
                  {hasLinkedIhtiyacRaporu
                    ? "İhtiyaç Raporu (Bağlı)"
                    : "İhtiyaç Raporu Bağla"}
                </span>
                {hasLinkedIhtiyacRaporu && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </button>
            )}

            {selectedIdsCount > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pl-1">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {selectedIdsCount} seçili
                </span>
                {handleDuplicateSelected && (
                  <button
                    type="button"
                    onClick={handleDuplicateSelected}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Çoğalt</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Sil</span>
                </button>
                {handleClearSelection && (
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                    title="Seçimi temizle"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 h-8 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs hover:shadow-sm transition-all cursor-pointer active:scale-98"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
            <span>
              {isYapim
                ? "Poz / İmalat Ekle"
                : isHizmet
                ? "Hizmet Kalemi Ekle"
                : "İhtiyaç Kalemi Ekle"}
            </span>
          </button>
        </div>
      </div>

      {/* İhtiyaç Raporu Sonrası Dinamik Evrak Durumu & Değişiklik Bildirim Ayarları */}
      <DocumentImpactStatusBar
        snapshotDocuments={snapshotDocuments}
        activeQuoteCount={activeQuoteCount}
        hasLinkedIhtiyacRaporu={hasLinkedIhtiyacRaporu}
        hasSnapshots={hasSnapshots}
        recentChangeNotice={recentChangeNotice}
        onDismissChangeNotice={onDismissChangeNotice}
        onOpenDocument={handleOpenSablonByDosyaAdi}
      />
    </div>
  );
}
