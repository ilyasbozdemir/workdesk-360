import React from 'react'
import { InspectionTimelineModal } from '../../components/audit/InspectionTimelineModal'
import { usePiyasaFiyatArastirmasiScreen } from './index.hooks'
import { PfaHeader } from './components/PfaHeader'
import { PfaStats } from './components/PfaStats'
import { PfaInfoBand } from './components/PfaInfoBand'
import { PfaToolbar } from './components/PfaToolbar'
import { PfaList } from './components/PfaList'

export type { FiyatArastirmasiItem } from './index.utils'

export default function PiyasaFiyatArastirmasiScreen(): React.JSX.Element {
  const {
    data,
    filteredData,
    stats,
    isLoading,
    searchQuery,
    setSearchQuery,
    filterDurum,
    setFilterDurum,
    auditModalOpen,
    selectedAuditRecord,
    loadData,
    handleOpenDosya,
    handleOpenDosyaTakip,
    handleExportCSV,
    handleOpenAudit,
    handleCloseAudit
  } = usePiyasaFiyatArastirmasiScreen()

  return (
    <div className="flex flex-col gap-6 w-full max-w-[1600px] mx-auto pb-16 animate-in fade-in duration-300">
      <PfaHeader
        isLoading={isLoading}
        canExport={filteredData.length > 0}
        onRefresh={() => void loadData()}
        onExportCsv={handleExportCSV}
        onOpenGlobalAudit={() =>
          handleOpenAudit({
            title: 'Tüm Sistem ve Piyasa Araştırması Teftiş Günlüğü'
          })
        }
      />

      <PfaStats stats={stats} />

      <PfaInfoBand toplamYaklasikMaliyet={stats.toplamYaklasikMaliyet} />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
        <PfaToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterDurum={filterDurum}
          onFilterChange={setFilterDurum}
          totalCount={data.length}
          stats={stats}
        />

        <PfaList
          items={filteredData}
          isLoading={isLoading}
          onOpenDosya={handleOpenDosya}
          onOpenDosyaTakip={handleOpenDosyaTakip}
          onOpenAudit={handleOpenAudit}
        />
      </div>

      <InspectionTimelineModal
        isOpen={auditModalOpen}
        onClose={handleCloseAudit}
        recordId={selectedAuditRecord?.id}
        tableName={selectedAuditRecord?.tableName}
        title={selectedAuditRecord?.title}
      />
    </div>
  )
}
