import React from 'react'
import { useIslakImzaScreen } from './index.hooks'
import type { IslakImzaBelgeBilgileri } from './index.utils'
import { IslakImzaHeader } from './components/IslakImzaHeader'
import { DocumentInfoForm } from './components/document-info-form'
import { SignerList } from './components/signer-list'
import { A4Preview } from './components/a4-preview'
import { StatusTimeline } from './components/status-timeline'
import { SignedUploadDropzone } from './components/signed-upload-dropzone'

interface IslakImzaliBelgeScreenProps {
  initialBilgiler?: Partial<IslakImzaBelgeBilgileri>
  isEmbedded?: boolean
}

export default function IslakImzaliBelgeScreen({
  initialBilgiler,
  isEmbedded = false
}: IslakImzaliBelgeScreenProps): React.JSX.Element {
  const {
    bilgiler,
    signers,
    setSigners,
    asamalar,
    yuklenenler,
    activeTab,
    setActiveTab,
    toastMessage,
    handlePrint,
    handleBilgilerChange,
    handleAsamaGuncelle,
    handleYukle,
    handleSil
  } = useIslakImzaScreen(initialBilgiler)

  return (
    <div
      className={`w-full ${
        isEmbedded ? 'space-y-4' : 'min-h-screen bg-slate-50 dark:bg-slate-900/60 p-4 md:p-6'
      }`}
    >
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-2xl border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
          {toastMessage}
        </div>
      )}

      <IslakImzaHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onPrint={handlePrint}
      />

      {activeTab === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-4">
            <DocumentInfoForm bilgiler={bilgiler} onChange={handleBilgilerChange} />
            <SignerList signers={signers} onChange={setSigners} />
          </div>

          <div className="lg:col-span-6 bg-slate-100/80 dark:bg-slate-950/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex justify-center overflow-x-auto">
            <A4Preview bilgiler={bilgiler} signers={signers} onPrintPreview={handlePrint} />
          </div>
        </div>
      )}

      {activeTab === 'takip' && (
        <div className="space-y-4">
          <StatusTimeline asamalar={asamalar} onAsamaGuncelle={handleAsamaGuncelle} />
          <SignedUploadDropzone
            yuklenenler={yuklenenler}
            onYukle={handleYukle}
            onSil={handleSil}
          />
        </div>
      )}
    </div>
  )
}
