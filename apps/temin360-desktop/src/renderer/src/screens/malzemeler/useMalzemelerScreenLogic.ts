import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { APP_ROUTES } from '../../constants/routeConstants'
import { Kalem, countKalemDossierLinks, useMalzemelerHooks } from './index.hooks'
import { DataViewMode } from '../../components/ui/ViewToggle'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

export function useMalzemelerScreenLogic() {
  const navigate = useNavigate()
  const { kalemList, linkedDossierRows, isLoading: isKalemLoading, deleteKalem } = useMalzemelerHooks()

  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState('Tümü') // Tümü, Mal, Hizmet, Personel, Hizmet, Diğer, Yapım
  const [viewMode, setViewMode] = useState<DataViewMode>('grid')
  const [groupMode, setGroupMode] = useState<'none' | 'tasinir' | 'okas'>('none')
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleEdit = (item: Kalem) => {
    navigate({
      to: APP_ROUTES.YENI_MALZEME,
      search: { id: item.id } as Record<string, unknown>
    })
  }

  const getLinkedDossierCount = (item: Kalem): number => {
    const dosyaIds = new Set<number>()
    const normName = (item.kalem_adi || '').trim().toLowerCase()
    const barkod = (item.barkod_id || '').trim()
    const tasinir = (item.tasinir_kodu || '').trim()
    const poz = (item.poz_no || '').trim()

    for (const row of linkedDossierRows as any[]) {
      if (
        (barkod && (row.barkod_id || '').trim() === barkod) ||
        (normName && row.norm_name === normName) ||
        (tasinir && row.tasinir_kodu === tasinir) ||
        (poz && row.poz_no === poz)
      ) {
        dosyaIds.add(Number(row.temin_dosya_id))
      }
    }
    return dosyaIds.size
  }

  const handleDelete = async (item: Kalem) => {
    try {
      const kullanimSayisi = await countKalemDossierLinks(item)
      if (kullanimSayisi > 0) {
        await dialogs.alert({
          message:
            `"${item.kalem_adi}" kalemi silinemez!\n\n` +
            `Bu malzeme/hizmet, ${kullanimSayisi} doğrudan temin dosyasında kullanılmaktadır.\n\n` +
            `Dosyalarla ilişkili kayıtların silinmesine izin verilmez.`,
          variant: 'warning'
        })
        return
      }
    } catch {
      await dialogs.alert({
        message: 'Kullanım kontrolü yapılamadı. Lütfen tekrar deneyin.',
        variant: 'danger'
      })
      return
    }

    if (
      await dialogs.confirm({
        message: `"${item.kalem_adi}" kaydını silmek istediğinize emin misiniz?`,
        variant: 'danger'
      })
    ) {
      try {
        await deleteKalem(item.id)
      } catch (error: any) {
        await dialogs.alert({
          message: 'Silinirken hata oluştu: ' + error.message,
          variant: 'danger'
        })
      }
    }
  }

  const handleDeleteKalem = (item: Kalem) => {
    handleDelete(item)
  }

  const filteredList = useMemo(() => {
    return kalemList.filter((m) => {
      const matchesSearch =
        m.kalem_adi.toLowerCase().includes(search.toLowerCase()) ||
        (m.tasinir_kodu || '').toLowerCase().includes(search.toLowerCase()) ||
        (m.okas_kodu || '').toLowerCase().includes(search.toLowerCase()) ||
        m.barkod_id.toLowerCase().includes(search.toLowerCase())

      const matchesTab =
        activeTab === 'Tümü' ||
        m.tipi === activeTab ||
        (activeTab === 'Hizmet' && m.tipi?.startsWith('Hizmet'))

      return matchesSearch && matchesTab
    })
  }, [kalemList, search, activeTab])

  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredList.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(filteredList.map((x) => x.id))
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) {
      await dialogs.alert({
        message: 'Lütfen silinecek kalemleri seçin.',
        variant: 'warning'
      })
      return
    }

    if (
      !(await dialogs.confirm({
        message: `Seçilen ${selectedIds.length} kalemi silmek istediğinize emin misiniz?`,
        variant: 'danger'
      }))
    ) {
      return
    }

    let deletedCount = 0
    const inUseNames: string[] = []
    const failedNames: string[] = []

    for (const id of selectedIds) {
      const item = kalemList.find((x) => x.id === id)
      if (!item) continue

      try {
        const linkedCount = await countKalemDossierLinks(item)
        if (linkedCount > 0) {
          inUseNames.push(`${item.kalem_adi} (${linkedCount} dosya)`)
          continue
        }

        await deleteKalem(id)
        deletedCount++
      } catch (err: any) {
        failedNames.push(`${item.kalem_adi} (${err.message})`)
      }
    }

    let msg = ''
    if (deletedCount > 0) {
      msg += `${deletedCount} adet kalem başarıyla silindi.\n`
    }
    if (inUseNames.length > 0) {
      msg += `\n⚠️ Aşağıdaki ${inUseNames.length} kalem doğrudan temin dosyalarında kullanıldığı için SİLİNEMEDİ:\n`
      msg += inUseNames.map((n) => `- ${n}`).join('\n') + '\n'
    }
    if (failedNames.length > 0) {
      msg += `\n❌ Aşağıdaki ${failedNames.length} kalemi silerken hata oluştu:\n`
      msg += failedNames.map((n) => `- ${n}`).join('\n') + '\n'
    }

    await dialogs.alert({
      message: msg,
      variant: failedNames.length > 0 ? 'danger' : inUseNames.length > 0 ? 'warning' : 'success'
    })
    setSelectedIds([])
  }

  const groupedItems = useMemo(() => {
    if (groupMode === 'none') {
      return { Tümü: filteredList }
    }

    const groups: Record<string, typeof filteredList> = {}

    filteredList.forEach((item) => {
      let key = 'Diğer / Kodsuz'
      if (groupMode === 'tasinir') {
        if (item.tasinir_kodu) {
          const parts = item.tasinir_kodu.split('.')
          if (parts.length >= 2) {
            key = `${parts[0]}.${parts[1]}`
          } else {
            key = parts[0]
          }
        } else {
          key = 'Taşınır Kodsuz'
        }
      } else if (groupMode === 'okas') {
        if (item.okas_kodu) {
          const cleanOkas = item.okas_kodu.replace(/[^0-9]/g, '')
          if (cleanOkas.length >= 2) {
            key = `${cleanOkas.substring(0, 2)}xx`
          } else if (cleanOkas.length > 0) {
            key = `${cleanOkas}x`
          } else {
            key = item.okas_kodu
          }
        } else {
          key = 'OKAS Kodsuz'
        }
      }

      if (!groups[key]) {
        groups[key] = []
      }
      groups[key].push(item)
    })

    const sortedKeys = Object.keys(groups).sort((a, b) => {
      const isAExtra = a.includes('Kodsuz') || a.includes('Diğer')
      const isBExtra = b.includes('Kodsuz') || b.includes('Diğer')
      if (isAExtra && !isBExtra) return 1
      if (!isAExtra && isBExtra) return -1
      return a.localeCompare(b, undefined, {
        numeric: true,
        sensitivity: 'base'
      })
    })

    const sortedGroups: Record<string, typeof filteredList> = {}
    sortedKeys.forEach((k) => {
      sortedGroups[k] = groups[k]
    })

    return sortedGroups
  }, [filteredList, groupMode])

  return {
    kalemList,
    isKalemLoading,
    search,
    setSearch,
    activeTab,
    setActiveTab,
    viewMode,
    setViewMode,
    groupMode,
    setGroupMode,
    selectedIds,
    setSelectedIds,
    handleToggleSelect,
    handleEdit,
    handleDeleteKalem,
    getLinkedDossierCount,
    handleToggleSelectAll,
    handleDeleteSelected,
    filteredList,
    groupedItems
  }
}
