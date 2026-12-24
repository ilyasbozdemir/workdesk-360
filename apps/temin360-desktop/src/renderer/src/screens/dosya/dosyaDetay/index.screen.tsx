import React from "react";
import { DosyaNotlariWidget } from "../../notlar/components/DosyaNotlariWidget";
import { DosyaEvrakAkisiScreen } from "../sub-screens/DosyaEvrakAkisi";
import { useDosyaDetayScreen } from "./index.hooks";
import { DosyaDetayV2 } from "./v2/index.screen";

export interface DosyaDetayScreenProps {
  onClose?: () => void;
  onOpenClassic?: () => void;
}

export function DosyaDetayScreen(
  _props: DosyaDetayScreenProps,
): React.JSX.Element {
  const {
    activeDosyaId,
    activeDosya,
    vm,
    ihaleUsulu,
    idareAdi,
    kararTarihi,
    currentStageNo,
    winnerFirma,
    firmalarV2,
    kalemlerV2,
    openBelge,
    handleOpenStage,
    handleAddKalem,
    handleEditDosya,
    handleAksiyon,
    handleOpenFatura,
  } = useDosyaDetayScreen();

  if (!activeDosya || !vm) {
    return (
      <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Aktif bir dosya seçili değil.
      </div>
    );
  }

  return (
    <div className="w-full">
      <DosyaDetayV2
        dosyaId={activeDosya.id}
        baslik={vm.baslik}
        dosyaNo={vm.dosyaNo}
        ihaleUsulu={ihaleUsulu}
        idareAdi={idareAdi}
        birimAdi={vm.birim}
        tur={vm.tur}
        durum={vm.durum}
        yaklasikMaliyet={vm.yaklasikMaliyet}
        kararTarihi={kararTarihi}
        acilisTarihi={vm.tarihler.acilis}
        sonTeklifTarihi={vm.tarihler.sonTeklif}
        teslimTarihi={vm.tarihler.teslim}
        currentStageNo={currentStageNo}
        winnerFirma={winnerFirma}
        firmalar={firmalarV2}
        docs={vm.belgeler}
        kalemler={kalemlerV2}
        onOpenDoc={openBelge}
        onOpenStage={handleOpenStage}
        onAddKalem={handleAddKalem}
        onEditDosya={handleEditDosya}
        onOpenCiktiMerkezi={() => handleAksiyon("yazdir")}
        onOpenEvrakAkisi={() => handleAksiyon("evrak-akisi")}
        onOpenMaliIslemler={() => handleAksiyon("mali")}
        onOpenFatura={handleOpenFatura}
        onOpenDenetim={() => handleAksiyon("denetim")}
        belgelerSlot={
          <DosyaEvrakAkisiScreen embedded initialDosyaId={activeDosya.id} />
        }
        notlarSlot={activeDosyaId
          ? (
            <DosyaNotlariWidget
              dosyaId={activeDosyaId}
              dosyaNo={activeDosya.temin_no}
            />
          )
          : null}
      />
    </div>
  );
}

export default DosyaDetayScreen;
