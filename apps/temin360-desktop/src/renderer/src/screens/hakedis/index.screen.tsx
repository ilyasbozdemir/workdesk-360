import React from "react";
import { formatTRY as formatCurrency } from "@renderer/utils/formatters";
import { useHakedisScreen } from "./index.hooks";
import { HakedisHeader } from "./components/HakedisHeader";
import { HakedisTabs } from "./components/HakedisTabs";
import { HakedisOzetKapak } from "./components/HakedisOzetKapak";
import { YesilDefterMetraj } from "./components/YesilDefterMetraj";
import { FiyatFarkiHesaplayici } from "./components/FiyatFarkiHesaplayici";
import { KesintilerVeStopaj } from "./components/KesintilerVeStopaj";
import { DiziPusulasiVeImzalar } from "./components/DiziPusulasiVeImzalar";

export default function HakedisScreen(): React.JSX.Element {
  const {
    activeDosyaId,
    activeTab,
    setActiveTab,
    bilgiler,
    kalemler,
    fiyatFarki,
    kesintiler,
    buHakedisImalatTutari,
    hesaplananFiyatFarki,
    brutHakedisTutari,
    kesintiResult,
    handleUpdateBilgiler,
    handleUpdateKalem,
    handleAddKalem,
    handleRemoveKalem,
    handleUpdateFiyatFarki,
    handleUpdateKesintiler,
    handleLoadFromActiveDosya,
    handleAktarToOeb,
    handlePrintA4,
  } = useHakedisScreen();

  return (
    <div className="flex flex-col gap-6 w-full max-w-[1600px] mx-auto pb-12 animate-in fade-in duration-300">
      <HakedisHeader
        hakedisNo={bilgiler.hakedisNo}
        onHakedisNoChange={(hakedisNo) => handleUpdateBilgiler({ hakedisNo })}
        onPrintA4={handlePrintA4}
      />

      <HakedisTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        kalemCount={kalemler.length}
        fiyatFarkiAktif={fiyatFarki.aktifMi}
      />

      <div className="min-h-[500px]">
        {activeTab === "ozet" && (
          <HakedisOzetKapak
            bilgiler={bilgiler}
            onUpdateBilgiler={handleUpdateBilgiler}
            buHakedisImalatTutari={buHakedisImalatTutari}
            fiyatFarkiTutari={hesaplananFiyatFarki}
            toplamKesintiler={kesintiResult.toplamKesintiler}
            netOdenecekTutar={kesintiResult.netOdenecekTutar}
            formatCurrency={formatCurrency}
          />
        )}

        {activeTab === "yesil_defter" && (
          <YesilDefterMetraj
            kalemler={kalemler}
            onUpdateKalem={handleUpdateKalem}
            onAddKalem={handleAddKalem}
            onRemoveKalem={handleRemoveKalem}
            onLoadFromActiveDosya={activeDosyaId
              ? handleLoadFromActiveDosya
              : undefined}
            formatCurrency={formatCurrency}
          />
        )}

        {activeTab === "fiyat_farki" && (
          <FiyatFarkiHesaplayici
            parametreler={fiyatFarki}
            onUpdateParametreler={handleUpdateFiyatFarki}
            buHakedisImalatTutari={buHakedisImalatTutari}
            hesaplananFiyatFarki={hesaplananFiyatFarki}
            formatCurrency={formatCurrency}
          />
        )}

        {activeTab === "kesintiler" && (
          <KesintilerVeStopaj
            parametreler={kesintiler}
            onUpdateParametreler={handleUpdateKesintiler}
            brutHakedisTutari={brutHakedisTutari}
            hesaplananStopaj={kesintiResult.hesaplananStopaj}
            hesaplananDamga={kesintiResult.hesaplananDamga}
            hesaplananKararPulu={kesintiResult.hesaplananKararPulu}
            hesaplananKdv={kesintiResult.hesaplananKdv}
            hesaplananKdvTevkifat={kesintiResult.hesaplananKdvTevkifat}
            toplamKesintiler={kesintiResult.toplamKesintiler}
            netOdenecekTutar={kesintiResult.netOdenecekTutar}
            formatCurrency={formatCurrency}
            onAktarToOeb={handleAktarToOeb}
          />
        )}

        {activeTab === "dizi_pusulasi" && (
          <DiziPusulasiVeImzalar
            bilgiler={bilgiler}
            buHakedisImalatTutari={buHakedisImalatTutari}
            fiyatFarkiTutari={hesaplananFiyatFarki}
            toplamKesintiler={kesintiResult.toplamKesintiler}
            netOdenecekTutar={kesintiResult.netOdenecekTutar}
            formatCurrency={formatCurrency}
            onPrintA4={handlePrintA4}
          />
        )}
      </div>
    </div>
  );
}
