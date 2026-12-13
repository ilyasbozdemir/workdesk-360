import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Files,
  LayoutDashboard,
  Package
} from 'lucide-react';
import { useTakip } from '../../system/takip/components/useTakip';
import { STAGE_ROUTES, STAGE_SHORT_LABELS } from '../../system/takip/components/useTakip';
import { TakipActiveDosyaSummary } from '../../system/takip/components/TakipActiveDosyaSummary';
import { TakipDosyaTarihlerWidget } from '../../system/takip/components/TakipDosyaTarihlerWidget';
import { TakipUretilenBelgelerWidget } from '../../system/takip/components/TakipUretilenBelgelerWidget';
import { TakipAsamaStepper } from '../../system/takip/components/TakipAsamaStepper';
import { TakipDosyaDetayBilgileri } from '../../system/takip/components/TakipDosyaDetayBilgileri';
import { TakipKalemlerVeFirmalarGrid } from '../../system/takip/components/TakipKalemlerVeFirmalarGrid';
import { TakipIsAkisiYonergesi } from '../../system/takip/components/TakipIsAkisiYonergesi';
import { TakipAsamaAciklamalari } from '../../system/takip/components/TakipAsamaAciklamalari';
import { DosyaEvrakAkisiScreen } from '../../dosya/sub-screens/DosyaEvrakAkisi';
import { DosyaNotlariWidget } from '../../notlar/components/DosyaNotlariWidget';
import { useTabStore } from '../../../store/tabStore';
import { APP_ROUTES } from '../../../constants/routeConstants';

type KlasikTab = 'ozet' | 'evraklar' | 'kalemler';

/**
 * KLASİK DOSYA DETAYI — ayrı screen dosyası (KlasikDosyaDetay.screen.tsx).
 * image-1'deki gibi giydirilmeden, kendi başlığı ve sekmeleriyle tam ekran açılır.
 * Tüm veri/state `useTakip()` hook'undan, tüm widget'lar mevcut bileşenlerdendir.
 */
export default function KlasikDosyaDetayScreen({
  onBackToNew
}: {
  onBackToNew?: () => void;
}): React.JSX.Element {
  const takip = useTakip();
  const { addTab } = useTabStore();
  const [activeTab, setActiveTab] = useState<KlasikTab>('ozet');
  const [showMevzuatGuide, setShowMevzuatGuide] = useState(false);

  const {
    activeDosyaId,
    activeDosya,
    dbBelgeler,
    kalemler,
    firmalar,
    komisyonlar,
    stages,
    currentAsamaSira,
    status,
    setStatus,
    acilisTarihi,
    setAcilisTarihi,
    sonTeklifTarihi,
    setSonTeklifTarihi,
    teminTarihi,
    setTeminTarihi,
    teslimTarihi,
    setTeslimTarihi,
    notlar,
    setNotlar,
    saveLoading,
    saveMessage,
    handleEditDosya,
    handleSurecAkisi,
    handleOpenInNewWindow,
    handleDelete,
    handleUpdateDosya,
    handleToggleSign,
    formatCurrency
  } = takip;

  const tabs: Array<{ id: KlasikTab; label: string; icon: React.ElementType; badge: number | null }> = [
    { id: 'ozet', label: 'Genel Bakış & Künye', icon: LayoutDashboard, badge: null },
    { id: 'evraklar', label: 'Evrak Akışı & Belgeler', icon: Files, badge: dbBelgeler?.length || null },
    { id: 'kalemler', label: 'Malzeme & Firmalar', icon: Package, badge: kalemler?.length || null }
  ];

  if (!activeDosya) {
    return (
      <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Klasik detay için aktif bir dosya seçili değil.
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 p-4 sm:p-5">
      {/* ÜST ÇUBUK — sadece geri dönüş, giydirme yok */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (onBackToNew) {
              onBackToNew();
            } else {
              addTab(APP_ROUTES.DOSYA_DETAY_MERKEZI);
            }
          }}
          className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-600 hover:text-white dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 cursor-pointer"
        >
          <ChevronDown className="h-3.5 w-3.5 rotate-90" /> Yeni birleşik görünüme dön
        </button>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Klasik Dosya Detayı · {activeDosya?.temin_no || '—'}
        </span>
      </div>

      {/* SEKMELER — klasik Takip detay menüsü */}
      <div className="border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <div className="flex gap-2 min-w-max">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-2xs'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/40 rounded-t-xl'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge !== null && (
                  <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SEKME 1: GENEL BAKIŞ & KÜNYE */}
      {activeTab === 'ozet' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <TakipActiveDosyaSummary
                activeDosya={activeDosya}
                kalemler={kalemler}
                firmalar={firmalar}
                formatCurrency={formatCurrency}
                onEditClick={handleEditDosya}
                onSurecAkisiClick={handleSurecAkisi}
                onOpenNewWindowClick={handleOpenInNewWindow}
                onDeleteClick={handleDelete}
              />

              <TakipAsamaStepper
                stages={stages}
                currentAsamaSira={currentAsamaSira}
                stageRoutes={STAGE_ROUTES}
                stageShortLabels={STAGE_SHORT_LABELS}
              />

              <TakipDosyaDetayBilgileri
                activeDosya={activeDosya}
                komisyonlar={komisyonlar}
                onEditClick={handleEditDosya}
                mode="ozet"
              />
            </div>

            <div className="lg:col-span-4 space-y-6">
              {activeDosyaId && (
                <DosyaNotlariWidget
                  dosyaId={activeDosyaId}
                  dosyaNo={activeDosya?.temin_no}
                />
              )}

              <TakipDosyaTarihlerWidget
                status={status}
                setStatus={setStatus}
                acilisTarihi={acilisTarihi}
                setAcilisTarihi={setAcilisTarihi}
                sonTeklifTarihi={sonTeklifTarihi}
                setSonTeklifTarihi={setSonTeklifTarihi}
                teminTarihi={teminTarihi}
                setTeminTarihi={setTeminTarihi}
                teslimTarihi={teslimTarihi}
                setTeslimTarihi={setTeslimTarihi}
                notlar={notlar}
                setNotlar={setNotlar}
                saveLoading={saveLoading}
                saveMessage={saveMessage}
                onSubmit={handleUpdateDosya}
              />

              <TakipUretilenBelgelerWidget
                dbBelgeler={dbBelgeler}
                onToggleSign={handleToggleSign}
              />
            </div>
          </div>

          {/* AÇILIR-KAPANIR MEVZUAT YÖNERGESİ */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMevzuatGuide((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 px-6 py-4 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  İş Akışı &amp; Mevzuat Yönergesi
                </span>
              </div>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showMevzuatGuide ? 'rotate-180' : ''}`} />
            </button>
            {showMevzuatGuide && (
              <div className="px-6 pb-6 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-6 animate-in fade-in duration-200">
                <TakipIsAkisiYonergesi />
                <TakipAsamaAciklamalari stages={stages} currentAsamaSira={currentAsamaSira} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* SEKME 2: EVRAK AKIŞI & BELGELER */}
      {activeTab === 'evraklar' && (
        <div className="h-[calc(100vh-16rem)] min-h-[620px] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <DosyaEvrakAkisiScreen />
        </div>
      )}

      {/* SEKME 3: MALZEME & FİRMALAR */}
      {activeTab === 'kalemler' && (
        <div className="space-y-6">
          <TakipKalemlerVeFirmalarGrid kalemler={kalemler} firmalar={firmalar} />
        </div>
      )}
    </div>
  );
}
