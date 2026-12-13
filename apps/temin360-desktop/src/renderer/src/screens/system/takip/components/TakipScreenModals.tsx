/* eslint-disable */
import React from "react";
import { AITextGeneratorModal } from "../../../../components/ui/AITextGeneratorModal";
import { EkapIknModal } from "../../../dosyalar/components/EkapIknModal";
import { MaliyetAyarlariPopover } from "../../../dosyalar/components/MaliyetAyarlariPopover";
import type { TeminDosyasi } from "../../../dosyalar/dosyalar.hooks";
import { TakipDosyaDetayDialog } from "./TakipDosyaDetayDialog";

interface TakipScreenModalsProps {
  isDetailModalOpen: boolean;
  onCloseDetailModal: () => void;
  selectedDetailDosya: TeminDosyasi | null;
  formatCurrency: (val: number) => string;
  onEditDosya: (dosyaId: number) => void;
  onOpenSurec: (dosya: TeminDosyasi) => void;
  onDosyaUpdated: (updated: Partial<TeminDosyasi> & { id: number }) => void;
  onGoToDetailTab: (dosya: TeminDosyasi) => void;
  handleOpenInNewWindow: (dosya: TeminDosyasi) => void;
  handleOpenMaliyetAyarlari: (dosya: any) => void;
  handleOpenAI: (dosya?: Partial<TeminDosyasi>) => void;
  handleUpdateStatus: (id: number, status: string) => Promise<void>;
  handleEkapGonder: (id: number) => void;
  handleKilidiAc: (id: number) => Promise<void>;
  handleDelete: (id: number) => Promise<void>;
  handleHardDelete: (id: number) => Promise<void>;
  showAIModal: boolean;
  selectedFileForAI: Partial<TeminDosyasi> | null;
  institutionName?: string;
  onCloseAI: () => void;
  ekapModalOpen: boolean;
  ekapInputVal: string;
  setEkapInputVal: (val: string) => void;
  onCloseEkap: () => void;
  onSubmitEkap: () => Promise<void>;
  selectedDosyaForMaliyet: any | null;
  setSelectedDosyaForMaliyet: (val: any | null) => void;
  onSaveMaliyetAyarlari: () => Promise<void>;
}

export function TakipScreenModals({
  isDetailModalOpen,
  onCloseDetailModal,
  selectedDetailDosya,
  formatCurrency,
  onEditDosya,
  onOpenSurec,
  onDosyaUpdated,
  onGoToDetailTab,
  handleOpenInNewWindow,
  handleOpenMaliyetAyarlari,
  handleOpenAI,
  handleUpdateStatus,
  handleEkapGonder,
  handleKilidiAc,
  handleDelete,
  handleHardDelete,
  showAIModal,
  selectedFileForAI,
  institutionName,
  onCloseAI,
  ekapModalOpen,
  ekapInputVal,
  setEkapInputVal,
  onCloseEkap,
  onSubmitEkap,
  selectedDosyaForMaliyet,
  setSelectedDosyaForMaliyet,
  onSaveMaliyetAyarlari,
}: TakipScreenModalsProps): React.JSX.Element {
  return (
    <>
      <TakipDosyaDetayDialog
        isOpen={isDetailModalOpen}
        onClose={onCloseDetailModal}
        dosya={selectedDetailDosya}
        formatCurrency={formatCurrency}
        onEdit={onEditDosya}
        onOpenSurec={onOpenSurec}
        onDosyaUpdated={onDosyaUpdated}
        onGoToDetailTab={onGoToDetailTab}
        handleOpenInNewWindow={handleOpenInNewWindow}
        handleOpenMaliyetAyarlari={handleOpenMaliyetAyarlari}
        handleOpenAI={handleOpenAI}
        handleUpdateStatus={handleUpdateStatus}
        handleEkapGonder={handleEkapGonder}
        handleKilidiAc={handleKilidiAc}
        handleDelete={handleDelete}
        handleHardDelete={handleHardDelete}
      />

      {showAIModal && selectedFileForAI && (
        <AITextGeneratorModal
          isOpen={true}
          isAdvisorMode={true}
          fieldName="Mevzuat Analizi"
          title="Yapay Zeka Asistanı"
          initialPrompt=""
          systemInstruction={selectedFileForAI.konu ===
              "Genel Mevzuat Danışmanlığı"
            ? "Sen profesyonel bir kamu ihale ve doğrudan temin (4734 Sayılı Kanun) asistanısın. Kullanıcıya genel mevzuat veya idari işleyiş hakkında rehberlik edeceksin.\n\nÖNEMLİ GİZLİLİK KURALI: Gerçek kurum veya kişi isimlerini maskele."
            : `Sen profesyonel bir kamu ihale ve doğrudan temin (4734 Sayılı Kanun) asistanısın. Kullanıcı sana sistemdeki bir dosyası hakkında danışacak.\n\nŞu anki Aktif Dosya Bilgileri:\n- Dosya No: [DOSYA_NO]\n- Konu: [DOSYA_KONU]\n- Maliyet: [DOSYA_MALIYET]\n- İhale Şekli (Madde): [DOSYA_IHALE_SEKLI]\n\nÖNEMLİ GİZLİLİK KURALI: Gerçek kurum, şahıs isimleri veya adresleri [Kurum Adı], [İlgili Kişi] şeklinde maskele. Eğer dosyayla ilgili analiz veya rehberlik yaparken dosya numarası, konu, maliyet veya ihale şeklinden bahsedeceksen kesinlikle [DOSYA_NO], [DOSYA_KONU], [DOSYA_MALIYET], [DOSYA_IHALE_SEKLI] şeklinde olan bu yer tutucuları aynen koru, gerçek veriyi asla kullanma.`}
          placeholderMappings={{
            "[DOSYA_NO]": selectedFileForAI.temin_no || "Belirtilmemiş",
            "[DOSYA_KONU]": selectedFileForAI.konu || "Belirtilmemiş",
            "[DOSYA_MALIYET]":
              (selectedFileForAI.yaklasik_maliyet || 0).toLocaleString(
                "tr-TR",
              ) + " TL",
            "[DOSYA_IHALE_SEKLI]": selectedFileForAI.ihale_sekli ||
              "Belirtilmemiş",
            "[KURUM_ADI]": institutionName || "Belirtilmemiş",
            "[BIRIM_ADI]": (selectedFileForAI as any).birim_adi ||
              "Belirtilmemiş",
          }}
          onClose={onCloseAI}
          onApply={(text) => {
            console.log("AI tavsiyesi:", text);
            onCloseAI();
          }}
        />
      )}

      <EkapIknModal
        isOpen={ekapModalOpen}
        inputVal={ekapInputVal}
        setInputVal={setEkapInputVal}
        onClose={onCloseEkap}
        onSubmit={onSubmitEkap}
      />

      <MaliyetAyarlariPopover
        selectedDosya={selectedDosyaForMaliyet}
        setSelectedDosya={setSelectedDosyaForMaliyet}
        onSave={onSaveMaliyetAyarlari}
      />
    </>
  );
}
