import React from 'react'
import { BkmybsHeader } from './components/MaliYonetimHeader'
import { ButceOdenekTab } from './components/tabs/ButceOdenekTab'
import { KikLimitTab } from './components/tabs/KikLimitTab'
import { MifOebTab } from './components/tabs/MifOebTab'
import { TkysZimmetTab } from './components/tabs/TkysZimmetTab'
import { EmanetTeminatTab } from './components/tabs/EmanetTeminatTab'
import { SozlesmeTaahhutTab } from './components/tabs/SozlesmeTaahhutTab'
import { MaliIslemlereAktarModal } from './components/modals/MaliIslemlereAktarModal'
import { DosyalarVeFaturalariTab } from './components/tabs/DosyalarVeFaturalariTab'
import { MevzuatScreen } from '@renderer/screens/system/MevzuatScreen'
import { useGlobalDocumentPreviewStore } from '@renderer/store/globalDocumentPreviewStore'
import { useBkmybsMaliYonetim } from './index.hooks'

export default function BkmybsMaliYonetimScreen(): React.JSX.Element {
  const {
    activeRole,
    handleRoleChange,
    activeTab,
    handleTabChange,
    selectedYil,
    handleYilChange,
    availableYears,
    selectedDosyaId,
    handleDosyaChange,
    tertipler,
    kikKota,
    mifListesi,
    tkysListesi,
    emanetListesi,
    sozlesmeListesi,
    dosyalar,
    isAktarModalOpen,
    setIsAktarModalOpen,
    handleUpdateIdareTuru,
    handleMifDurumGuncelle,
    handleYeniMifEklendi,
    handleCreateMifFromDosya,
    toplamKullanilabilirOdenek,
    toplamBaslangicOdenegi,
    bekleyenMifSayisi,
    onayliMifSayisi,
    bekleyenTifSayisi,
    aktifTeminatToplami,
    yururlukteSozlesmeBedeli
  } = useBkmybsMaliYonetim()

  return (
    <div className="p-3 sm:p-5 lg:p-8 w-full min-w-0 flex flex-col gap-5 sm:gap-6 animate-in fade-in slide-in-from-bottom-3 duration-500 max-w-7xl mx-auto">
      {/* 1. ÜST COMMAND BAR, SWITCHER & METRİKLER */}
      <BkmybsHeader
        activeRole={activeRole}
        onRoleChange={handleRoleChange}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        kikKota={kikKota}
        toplamKullanilabilirOdenek={toplamKullanilabilirOdenek}
        toplamBaslangicOdenegi={toplamBaslangicOdenegi}
        bekleyenMifSayisi={bekleyenMifSayisi}
        onayliMifSayisi={onayliMifSayisi}
        bekleyenTifSayisi={bekleyenTifSayisi}
        aktifTeminatToplami={aktifTeminatToplami}
        yururlukteSozlesmeBedeli={yururlukteSozlesmeBedeli}
        selectedYil={selectedYil}
        onYilChange={handleYilChange}
        availableYears={availableYears}
        selectedDosyaId={selectedDosyaId}
        onDosyaChange={handleDosyaChange}
        dosyalar={dosyalar}
      />

      {/* 2. AKTİF SEKME İÇERİĞİ */}
      <div className="min-h-[500px]">
        {activeTab === 'butce' && (
          <ButceOdenekTab tertipler={tertipler} activeRole={activeRole} />
        )}

        {activeTab === 'limit' && (
          <KikLimitTab
            kikKota={kikKota}
            onUpdateIdareTuru={handleUpdateIdareTuru}
            activeRole={activeRole}
          />
        )}

        {activeTab === 'mif' && (
          <MifOebTab
            mifListesi={mifListesi}
            dosyalar={dosyalar}
            onCreateMifFromDosya={handleCreateMifFromDosya}
            onOpenOebModal={(mif) => {
              useGlobalDocumentPreviewStore.getState().openDocument({
                documentId: 'odeme-yazisi',
                dosyaId: mif.dosyaId,
                documentTitle: `Ödeme Emri Belgesi — ${mif.dosyaNo || '#' + mif.dosyaId}`
              })
            }}
            onMifDurumGuncelle={handleMifDurumGuncelle}
            activeRole={activeRole}
          />
        )}

        {activeTab === 'tkys' && (
          <TkysZimmetTab tkysListesi={tkysListesi} activeRole={activeRole} />
        )}

        {activeTab === 'emanet' && (
          <EmanetTeminatTab emanetListesi={emanetListesi} activeRole={activeRole} />
        )}

        {activeTab === 'sozlesme' && (
          <SozlesmeTaahhutTab sozlesmeListesi={sozlesmeListesi} activeRole={activeRole} />
        )}

        {activeTab === 'dosyalar' && (
          <DosyalarVeFaturalariTab
            activeRole={activeRole}
            selectedYil={selectedYil}
            selectedDosyaId={selectedDosyaId}
          />
        )}

        {activeTab === 'mevzuat' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <MevzuatScreen
              defaultTab="oranlar"
              initialCategory="mali"
              isBkmybsEmbed={true}
            />
          </div>
        )}
      </div>

      {/* 4. MALİ İŞLEMLERE AKTAR & MİF ÜRET MODALI */}
      <MaliIslemlereAktarModal
        isOpen={isAktarModalOpen}
        onClose={() => setIsAktarModalOpen(false)}
        tertipler={tertipler}
        onAktar={handleYeniMifEklendi}
      />
    </div>
  )
}
