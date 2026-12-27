import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { APP_ROUTES } from '../../constants/routeConstants'
import { useWorkspaceStore } from '../../store/workspaceStore'
import {
  FiyatArastirmasiItem,
  PfaFilterDurum,
  PfaAuditRecord,
  computePfaStats,
  filterPfaData,
  exportPfaCsv,
  fetchPfaList
} from './index.utils'

export function usePiyasaFiyatArastirmasiScreen() {
  const navigate = useNavigate()
  const [data, setData] = useState<FiyatArastirmasiItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterDurum, setFilterDurum] = useState<PfaFilterDurum>('all')
  const [auditModalOpen, setAuditModalOpen] = useState(false)
  const [selectedAuditRecord, setSelectedAuditRecord] = useState<PfaAuditRecord | null>(null)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const items = await fetchPfaList()
      setData(items)
    } catch (err) {
      console.error('Piyasa fiyat araştırma verileri çekilemedi:', err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadData])

  const stats = useMemo(() => computePfaStats(data), [data])

  const filteredData = useMemo(
    () => filterPfaData(data, searchQuery, filterDurum),
    [data, searchQuery, filterDurum]
  )

  const handleOpenDosya = useCallback(
    (id: number) => {
      if (id > 0) {
        useWorkspaceStore.getState().setActiveDosyaId(id)
        navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })
      }
    },
    [navigate]
  )

  const handleOpenDosyaTakip = useCallback(
    (id: number, e?: React.MouseEvent) => {
      e?.stopPropagation()
      if (id > 0) {
        useWorkspaceStore.getState().setActiveDosyaId(id)
        navigate({ to: APP_ROUTES.DOSYA_DETAY })
      }
    },
    [navigate]
  )

  const handleExportCSV = useCallback(() => {
    exportPfaCsv(filteredData)
  }, [filteredData])

  const handleOpenAudit = useCallback((record: PfaAuditRecord) => {
    setSelectedAuditRecord(record)
    setAuditModalOpen(true)
  }, [])

  const handleCloseAudit = useCallback(() => {
    setAuditModalOpen(false)
    setSelectedAuditRecord(null)
  }, [])

  return {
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
  }
}
