import React from 'react'
import { Crown, PackageOpen, Puzzle, ShieldCheck } from 'lucide-react'
import { useModulMagazasiLogic } from './hooks/useModulMagazasiLogic'
import { ModulMagazasiHeader } from './components/ModulMagazasiHeader'
import { ModulCard } from './components/ModulCard'
import { ModulDetailView } from './components/ModulDetailView'
import { ModulUninstallModal } from './components/ModulUninstallModal'
import type { ModulPaketi } from './modulMagazasi.types'

export const ModulMagazasiScreen: React.FC = () => {
  const {
    searchQuery,
    setSearchQuery,
    activeKategori,
    setActiveKategori,
    activeDetailModul,
    setActiveDetailModul,
    isInstalled,
    isTrashed,
    getRemainingTrashDays,
    installingId,
    handleStartInstall,
    handleRestore,
    uninstallCandidate,
    handlePromptUninstall,
    handleConfirmTrash,
    handleConfirmPermanent,
    handleCloseUninstallModal,
    filteredModuller,
    groupedModuller,
    stats
  } = useModulMagazasiLogic()

  const showGroupedSections = activeKategori === 'tum' && !searchQuery.trim()

  const renderGrid = (items: ModulPaketi[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {items.map((modul) => (
        <ModulCard
          key={modul.id}
          modul={modul}
          isInstalled={isInstalled(modul.id)}
          isTrashed={isTrashed(modul.id)}
          remainingTrashDays={getRemainingTrashDays(modul.id)}
          isInstalling={installingId === modul.id}
          onInstall={handleStartInstall}
          onRestore={handleRestore}
          onPromptUninstall={handlePromptUninstall}
          onOpenDetail={setActiveDetailModul}
        />
      ))}
    </div>
  )

  return (
    <div className="min-h-full p-6 md:p-8 space-y-8 max-w-8xl mx-auto">
      {activeDetailModul ? (
        /* Tam Ekran Modül Detay & Belge İnceleme Görünümü */
        <ModulDetailView
          modul={activeDetailModul}
          isInstalled={isInstalled(activeDetailModul.id)}
          isInstalling={installingId === activeDetailModul.id}
          onBack={() => setActiveDetailModul(null)}
          onInstall={handleStartInstall}
          onPromptUninstall={handlePromptUninstall}
        />
      ) : (
        <>
          {/* Üst Başlık, Arama ve Filtreler */}
          <ModulMagazasiHeader
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activeKategori={activeKategori}
            onSelectKategori={setActiveKategori}
            stats={stats}
          />

          {/* Modül Kartları Izgarası */}
          {filteredModuller.length > 0 ? (
            showGroupedSections ? (
              <div className="space-y-10">
                {/* 1. İsteğe Bağlı Ücretsiz Eklentiler */}
                {groupedModuller.freeEklentiler.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                          <Puzzle className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                            İsteğe Bağlı Ücretsiz Eklentiler
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            İhtiyacınız olduğunda kurun, menüyü ve gelişmiş araçları açın; kullanmıyorsanız kaldırıp sadeleştirin.
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-200 dark:border-indigo-500/30">
                        {stats.installedExtensions}/{stats.freeExtensions} kurulu
                      </span>
                    </div>
                    {renderGrid(groupedModuller.freeEklentiler)}
                  </section>
                )}

                {/* 2. Plus Vitrini */}
                {groupedModuller.plusModuller.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-xs">
                          <Crown className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                            Temin 360 Plus ile Açılanlar
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Doğrudan temin dışındaki ihale, yapay zeka ve çoklu birim paketleri (ücretsiz sürümde vitrin görünümü).
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800/60">
                        {groupedModuller.plusModuller.length} Plus paket
                      </span>
                    </div>
                    {renderGrid(groupedModuller.plusModuller)}
                  </section>
                )}

                {/* 3. Free Sürümde Dahil Çekirdek Modüller */}
                {groupedModuller.cekirdekModuller.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                            Ücretsiz Sürümde Her Zaman Dahil
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            4734 Doğrudan Temin günlük akışının çekirdek parçalarıdır; kurulum gerektirmez.
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                        {groupedModuller.cekirdekModuller.length} çekirdek
                      </span>
                    </div>
                    {renderGrid(groupedModuller.cekirdekModuller)}
                  </section>
                )}
              </div>
            ) : (
              renderGrid(filteredModuller)
            )
          ) : (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
              <PackageOpen className="w-12 h-12 text-slate-400 dark:text-slate-500 mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-300">
                Aramanıza Uygun Modül Bulunamadı
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Farklı anahtar kelimeler ile arama yapabilir veya filtreyi &apos;Tümü&apos; olarak
                seçebilirsiniz.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('')
                  setActiveKategori('tum')
                }}
                className="mt-4 px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
              >
                Filtreleri Sıfırla
              </button>
            </div>
          )}
        </>
      )}

      {/* Kaldırma / Çöp Kutusuna Taşıma Onay Modalı */}
      <ModulUninstallModal
        modul={uninstallCandidate}
        isOpen={Boolean(uninstallCandidate)}
        onClose={handleCloseUninstallModal}
        onConfirmTrash={handleConfirmTrash}
        onConfirmPermanent={handleConfirmPermanent}
      />
    </div>
  )
}

export default ModulMagazasiScreen
