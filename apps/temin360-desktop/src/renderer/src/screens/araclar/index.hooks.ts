import { useState, useMemo, useEffect, useCallback } from 'react'
import {
  AraclarTabType,
  TOOLS,
  filterAraclarTools,
  getAraclarTabFromUrl
} from './index.utils'

export function useAraclarScreen() {
  const [activeTab, setActiveTab] = useState<AraclarTabType>(() => getAraclarTabFromUrl())
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const handleLocationChange = () => {
      setActiveTab(getAraclarTabFromUrl())
    }
    window.addEventListener('hashchange', handleLocationChange)
    window.addEventListener('popstate', handleLocationChange)
    return () => {
      window.removeEventListener('hashchange', handleLocationChange)
      window.removeEventListener('popstate', handleLocationChange)
    }
  }, [])

  const handleSelectTab = useCallback((tabId: AraclarTabType) => {
    setActiveTab(tabId)
    if (typeof window !== 'undefined') {
      const hash = window.location.hash || ''
      const hashPath = hash.split('?')[0] || '#/araclar'
      window.location.hash = `${hashPath}?tab=${tabId}`
    }
  }, [])

  const filteredTools = useMemo(() => filterAraclarTools(searchQuery), [searchQuery])

  const activeTool = useMemo(
    () => TOOLS.find((t) => t.id === activeTab) || TOOLS[0],
    [activeTab]
  )

  return {
    activeTab,
    searchQuery,
    setSearchQuery,
    filteredTools,
    activeTool,
    totalToolsCount: TOOLS.length,
    handleSelectTab
  }
}
