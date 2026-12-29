import React from "react";
import { Check, FileText, Loader2, Save, Users } from "lucide-react";
import type { Doc } from "../merkez/types";
import {
  DossierPendingCommissionProposalHost,
  KomisyonAtamaTable,
  KomisyonAtamaTabs,
  KomisyonOverlapWarning,
  useKomisyonAtama,
} from "../../sub-screens/components/MalzemeListesi/components/komisyon-atama";

export interface DosyaDetayKomisyonPanelProps {
  dosyaId?: number | null;
  onOpenDoc: (doc: Doc) => void;
}

/**
 * Dosya Detayı V2 içinde sade komisyon atama paneli:
 * Sadece Piyasa Fiyat Araştırması Görevlileri ve Muayene Kabul Komisyonu.
 */
export function DosyaDetayKomisyonPanel({
  dosyaId,
  onOpenDoc,
}: DosyaDetayKomisyonPanelProps): React.JSX.Element {
  const {
    activeTab,
    setActiveTab,
    alimYontemi,
    overlapWarnings,
    personeller,
    gorevler,
    currentRows,
    loading,
    saving,
    saveSuccess,
    handlePersonelChange,
    handleGorevChange,
    handleToggleBelgedeGoster,
    handleRowFieldChange,
    handleAddRow,
    handleRemoveRow,
    handleApplyToAllDossiers,
    handleSave,
  } = useKomisyonAtama({
    isOpen: true,
    onClose: () => {},
    initialType: "yaklasik_maliyet",
    activeDosyaId: dosyaId ?? null,
  });

  const handleOpenOnayBelgesi = (): void => {
    if (activeTab === "muayene_kabul") {
      onOpenDoc({
        id: 0,
        n: "Muayene Kabul Komisyonu Görevlendirmesi",
        s: 4,
        st: 0,
      });
    } else {
      onOpenDoc({
        id: 0,
        n: "Piyasa Araştırma Görevlendirmesi",
        s: 2,
        st: 0,
      });
    }
  };

  if (!dosyaId) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        Komisyon bilgileri için geçerli bir dosya seçilmedi.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <KomisyonAtamaTabs
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          alimYontemi={alimYontemi}
        />
      </div>

      <DossierPendingCommissionProposalHost dosyaId={dosyaId} />

      <KomisyonOverlapWarning warnings={overlapWarnings} />

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          <span>Komisyon üyeleri yükleniyor...</span>
        </div>
      ) : (
        <KomisyonAtamaTable
          rows={currentRows}
          personeller={personeller}
          gorevler={gorevler}
          activeTab={activeTab}
          alimYontemi={alimYontemi}
          onPersonelChange={handlePersonelChange}
          onGorevChange={handleGorevChange}
          onToggleBelgedeGoster={handleToggleBelgedeGoster}
          onRowFieldChange={handleRowFieldChange}
          onAddRow={handleAddRow}
          onRemoveRow={handleRemoveRow}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={handleOpenOnayBelgesi}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-700 cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>
            {activeTab === "muayene_kabul"
              ? "Kabul Komisyon Onay Yazısı"
              : "Komisyon Onayı"}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleApplyToAllDossiers()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition-colors hover:border-indigo-300 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60 cursor-pointer"
            title="Bu dosyadaki komisyon kadrosunu tüm aktif dosyalara uygula"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Tüm Dosyalara Uygula</span>
          </button>

          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSave(activeTab)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : saveSuccess ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{saveSuccess ? "Kaydedildi" : "Kaydet"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
