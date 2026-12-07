import React, { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Contact, Edit, FileSpreadsheet, Layers, Plus, Search, Shield, Trash2, Users } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { DataViewMode, ViewToggle } from '../../../components/ui/ViewToggle'
import { ExcelActions } from '../../../components/ui/ExcelActions'
import { ExportPreviewModal } from '../../../components/ui/ExportPreviewModal'
import { exportService } from '../../../services/export/exportPlatform'
import { personelOdsMapper, personelVCardMapper } from '../../../services/export/mappers/TeminExportMappers'
import { Personel, Rol } from '../personel.hooks'

interface PersonelListViewProps {
  personelList: Personel[]
  rollerList: Rol[]
  isPersonelLoading: boolean
  isSubComponent?: boolean
  dataViewMode: DataViewMode
  setDataViewMode: (mode: DataViewMode) => void
  openForm: (e?: React.MouseEvent, p?: Personel) => void
  handleViewClick: (p: Personel) => void
  handleDelete: (e: React.MouseEvent, id: number) => Promise<void>
}

export function PersonelListView({
  personelList,
  rollerList,
  isPersonelLoading,
  isSubComponent = false,
  dataViewMode,
  setDataViewMode,
  openForm,
  handleViewClick,
  handleDelete
}: PersonelListViewProps): React.JSX.Element {
  const queryClient = useQueryClient()
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const handleImportPersonelRecords = async (rows: Record<string, string>[]) => {
    const valid = rows.filter((r) => (r.ad_soyad || r['Ad Soyad'] || '').trim().length > 0)
    if (valid.length === 0) return
    const queries = valid.map((r) => ({
      sql: `INSERT INTO TANIM_Personel (ad_soyad, unvan, gorev, birim, telefon, eposta, aktif_mi)
            VALUES (?, ?, ?, ?, ?, ?, 1)`,
      params: [
        (r.ad_soyad || r['Ad Soyad'] || '').trim(),
        (r.unvan || r['Kadro Unvanı'] || r['Unvan'] || '').trim() || null,
        (r.gorev || r['Görevi'] || r['Görev'] || '').trim() || null,
        (r.birim || r['Birim'] || '').trim() || null,
        (r.telefon || r['Telefon'] || '').trim() || null,
        (r.eposta || r['E-Posta'] || '').trim() || null
      ]
    }))
    await window.electron.ipcRenderer.invoke('db:transaction', queries)
    await queryClient.invalidateQueries({ queryKey: ['personel'] })
  }

  const filteredPersonel = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return personelList
    return personelList.filter(
      (p) =>
        (p.ad_soyad || '').toLowerCase().includes(q) ||
        (p.unvan || '').toLowerCase().includes(q) ||
        (p.gorev || '').toLowerCase().includes(q) ||
        (p.birim || '').toLowerCase().includes(q)
    )
  }, [personelList, searchQuery])

  const exportConfig = useMemo(
    () => ({
      fileNameBase: 'personel-listesi',
      sourceModule: 'temin360.personel',
      vcardData: filteredPersonel.map((p) => personelVCardMapper.map(p)),
      tabularRows: filteredPersonel.map((p) => ({
        ad_soyad: p.ad_soyad,
        unvan: p.unvan || '',
        gorev: p.gorev || '',
        birim: p.birim || '',
        telefon: p.telefon || '',
        eposta: p.eposta || ''
      })),
      odsSheet: personelOdsMapper.map(filteredPersonel) as any
    }),
    [filteredPersonel]
  )

  return (
    <div
      className={
        isSubComponent
          ? 'flex flex-col gap-4 w-full animate-in fade-in duration-200'
          : 'p-4 sm:p-6 flex flex-col gap-4 w-full animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-y-auto max-h-full'
      }
    >
      <ExportPreviewModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        title="Personel Dışa Aktarım & Format Önizleme"
        description={`${filteredPersonel.length} personeli vCard (.vcf), CSV, JSON veya OpenDocument (.ods) formatında önizleyip indirin ya da dosyadan içe aktarın.`}
        config={exportConfig}
        onImportRecords={handleImportPersonelRecords}
        importLabel="Dosyadan Aç & Ekle (.vcf / .csv / .json)"
      />
      <div className="sticky top-0 z-20 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Personel Yönetimi
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                  {filteredPersonel.length} / {personelList.length} Kayıt
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kurum personeli, kadro unvanı ve görev tanımları
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
          <Button
            variant="outline"
            onClick={() => setIsExportOpen(true)}
            className="h-8 gap-1.5 border-slate-200 dark:border-slate-700 text-xs px-2.5 rounded-xl cursor-pointer font-semibold"
            title="Personelleri vCard, CSV, JSON veya ODS formatlarında önizleyip dışa aktar"
          >
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden lg:inline">Format Önizleme</span>
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              const contacts = filteredPersonel.map((p) => personelVCardMapper.map(p))
              await exportService.exportAndDeliver({
                format: 'vcard',
                data: contacts,
                options: {
                  version: '4.0',
                  fileNameBase: 'personel-iletisim',
                  sourceModule: 'temin360.personel',
                },
              })
            }}
            className="h-8 gap-1.5 border-slate-200 dark:border-slate-700 text-xs px-2.5 rounded-xl cursor-pointer font-semibold"
            title="Personel iletişim kartlarını vCard (.vcf) olarak dışa aktar"
          >
            <Contact className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden lg:inline">vCard</span>
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              const sheet = personelOdsMapper.map(filteredPersonel)
              await exportService.exportAndDeliver({
                format: 'ods',
                data: sheet,
                options: {
                  fileNameBase: 'personel-listesi',
                  sourceModule: 'temin360.personel',
                },
              })
            }}
            className="h-8 gap-1.5 border-slate-200 dark:border-slate-700 text-xs px-2.5 rounded-xl cursor-pointer font-semibold"
            title="Personel listesini OpenDocument (.ods) olarak dışa aktar"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden lg:inline">ODS</span>
          </Button>
          <ExcelActions tableName="TANIM_Personel" title="Personeller" uniqueCol="id" />
          <Button
            onClick={(e) => openForm(e)}
            className="h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 shadow-xs flex items-center px-3 text-xs font-semibold text-white rounded-xl shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Yeni Personel Ekle
          </Button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col flex-1 overflow-hidden min-h-[400px]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Kayıtlı Personeller ({filteredPersonel.length})
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <ViewToggle viewMode={dataViewMode} onChange={setDataViewMode} />
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ad, unvan, görev veya birim ara..."
                className="w-full h-8 pl-8 pr-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-full text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4">
          {isPersonelLoading ? (
            <div className="p-8 text-center text-slate-450 dark:text-slate-500 animate-pulse italic">
              Yükleniyor...
            </div>
          ) : filteredPersonel.length === 0 ? (
            <div className="p-16 flex flex-col items-center justify-center text-slate-450 bg-slate-50 dark:bg-slate-950 rounded-xl">
              <Users className="w-12 h-12 mb-3 text-slate-300 dark:text-slate-700" />
              <h3 className="text-base font-semibold text-slate-700 dark:text-slate-300">
                {personelList.length === 0 ? 'Henüz Personel Eklenmemiş' : 'Sonuç Bulunamadı'}
              </h3>
              <p className="text-xs mt-1 text-slate-500">
                {personelList.length === 0
                  ? 'Süreçlerde görev alacak personeli hemen eklemeye başlayın.'
                  : 'Arama kriterlerinize uygun personel bulunamadı.'}
              </p>
            </div>
          ) : dataViewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredPersonel.map((p) => {
                const assignedRoles = rollerList.filter((r) => r.varsayilan_personel_id === p.id)

                return (
                  <div
                    key={p.id}
                    onClick={() => handleViewClick(p)}
                    className="flex flex-col p-4 bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 rounded-2xl hover:border-blue-400 dark:hover:border-blue-700 hover:shadow-md transition-all group relative cursor-pointer"
                  >
                    <div className="absolute top-3 right-3 flex gap-0.5 opacity-75 group-hover:opacity-100 transition-opacity">
                      <Button
                        title="Düzenle"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => openForm(e, p)}
                        className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        title="Sil"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => handleDelete(e, p.id)}
                        className="h-7 w-7 p-0 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-3 mb-3 pr-12">
                      <div className="w-10 h-10 shrink-0 rounded-full overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
                        {p.avatar ? (
                          <img
                            src={p.avatar}
                            alt={p.ad_soyad}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-sm uppercase">
                            {p.ad_soyad.slice(0, 2)}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate">
                          {p.ad_soyad}
                        </h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                          <span className="text-slate-400 font-semibold">Unvan:</span>{' '}
                          {p.unvan || 'Belirtilmedi'}
                        </p>
                        <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium truncate">
                          <span className="text-amber-600/80 font-semibold">Görev:</span>{' '}
                          {p.gorev || 'Belirtilmedi'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400 mb-4 flex-1">
                      {p.birim && <div className="truncate">🏢 {p.birim}</div>}
                      {p.sicil_no && <div className="truncate">📋 Sicil No: {p.sicil_no}</div>}
                      {p.telefon && <div>📞 {p.telefon}</div>}
                      {p.eposta && <div className="truncate">✉️ {p.eposta}</div>}
                    </div>

                    <div className="flex flex-wrap gap-1 mt-auto border-t border-slate-200/60 dark:border-slate-800/60 pt-3">
                      {assignedRoles.length > 0 ? (
                        assignedRoles.map((role) => (
                          <span
                            key={role.rol_kodu}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50"
                          >
                            <Shield className="w-3 h-3" /> {role.rol_adi}
                          </span>
                        ))
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">Özel yetki yok</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-400">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-xs uppercase font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Ad Soyad</th>
                    <th className="px-4 py-3">Kadro / Meslek Unvanı</th>
                    <th className="px-4 py-3">Kurum Görevi</th>
                    <th className="px-4 py-3">Birim</th>
                    <th className="px-4 py-3">Telefon</th>
                    <th className="px-4 py-3 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredPersonel.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => handleViewClick(p)}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group cursor-pointer"
                    >
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                        {p.ad_soyad}
                      </td>
                      <td className="px-4 py-3">{p.unvan || '-'}</td>
                      <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                        {p.gorev || '-'}
                      </td>
                      <td className="px-4 py-3">{p.birim || '-'}</td>
                      <td className="px-4 py-3">{p.telefon || '-'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => openForm(e, p)}
                            className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => handleDelete(e, p.id)}
                            className="h-7 w-7 p-0 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/15"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
