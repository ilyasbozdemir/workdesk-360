import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, FileText, Home, X } from 'lucide-react'
import { TabItem, getTabLabel } from '../../../../store/tabStore'

export interface SimpleTabsBarProps {
  viewMode: 'simple-dashboard' | 'tab-view'
  onSelectDashboard: () => void
  tabs: TabItem[]
  activeTabPath: string
  onSelectTab: (path: string) => void
  onCloseTab: (path: string) => void
  onReorderTabs?: (fromPath: string, toPath: string, position?: 'before' | 'after') => void
}

export const SimpleTabsBar: React.FC<SimpleTabsBarProps> = ({
  viewMode,
  onSelectDashboard,
  tabs,
  activeTabPath,
  onSelectTab,
  onCloseTab,
  onReorderTabs
}) => {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const [draggedPath, setDraggedPath] = useState<string | null>(null)
  const [dragOverPath, setDragOverPath] = useState<string | null>(null)
  const [dropSide, setDropSide] = useState<'before' | 'after'>('before')

  const updateScrollState = useCallback((): void => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateScrollState()
    const resizeObserver = new ResizeObserver(updateScrollState)
    resizeObserver.observe(el)
    window.addEventListener('resize', updateScrollState)
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', updateScrollState)
    }
  }, [tabs.length, updateScrollState])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const activeEl = el.querySelector('.simple-tab-pill.active')
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
    }
    const timer = window.setTimeout(updateScrollState, 220)
    return () => window.clearTimeout(timer)
  }, [viewMode, activeTabPath, tabs.length, updateScrollState])

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>): void => {
    const el = scrollRef.current
    if (!el) return
    if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY
    }
  }

  const scrollTabsBy = (delta: number): void => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' })
  }

  const resetDragState = (): void => {
    setDraggedPath(null)
    setDragOverPath(null)
  }

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, path: string): void => {
    if (!onReorderTabs || path === '/') {
      e.preventDefault()
      return
    }
    setDraggedPath(path)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', path)
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, targetPath: string): void => {
    if (!onReorderTabs || !draggedPath || draggedPath === targetPath) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const rect = e.currentTarget.getBoundingClientRect()
    const isRightHalf = e.clientX >= rect.left + rect.width / 2
    const nextSide: 'before' | 'after' =
      targetPath === '/' ? 'after' : isRightHalf ? 'after' : 'before'
    if (dragOverPath !== targetPath) setDragOverPath(targetPath)
    if (dropSide !== nextSide) setDropSide(nextSide)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetPath: string): void => {
    if (!onReorderTabs) return
    e.preventDefault()
    const fromPath = draggedPath || e.dataTransfer.getData('text/plain')
    if (fromPath && fromPath !== targetPath) {
      onReorderTabs(fromPath, targetPath, targetPath === '/' ? 'after' : dropSide)
    }
    resetDragState()
  }

  const handleTabMouseDown = (e: React.MouseEvent<HTMLElement>): void => {
    if (e.button === 1) {
      e.preventDefault()
    }
  }

  const handleTabAuxClick = (e: React.MouseEvent<HTMLElement>, path: string): void => {
    if (e.button !== 1) return
    e.preventDefault()
    e.stopPropagation()
    onCloseTab(path)
  }

  const hasOverflow = canScrollLeft || canScrollRight

  return (
    <div className="simple-tabs-bar-wrap">
      {hasOverflow && (
        <button
          type="button"
          className="simple-tabs-scroll-btn"
          disabled={!canScrollLeft}
          onClick={() => scrollTabsBy(-220)}
          title="Sola kaydır"
          aria-label="Sekmeleri sola kaydır"
        >
          <ChevronLeft size={14} />
        </button>
      )}

      <div
        ref={scrollRef}
        className="simple-tabs-bar"
        onWheel={handleWheel}
        onScroll={updateScrollState}
      >
        {/* Sabit Sekme: Sade Masaüstü (Genel Bakış) */}
        <button
          type="button"
          className={`simple-tab-pill ${viewMode === 'simple-dashboard' ? 'active' : ''}`}
          onClick={onSelectDashboard}
          title="Sade Yönetim & Belge Önizleme Masası"
        >
          <Home size={13} />
          <span>Sade Masaüstü</span>
        </button>

        {/* Açık Sekmeler */}
        {tabs.map((tab) => {
          const isTabActive = viewMode === 'tab-view' && activeTabPath === tab.path
          const label = tab.label && !tab.label.startsWith('/') ? tab.label : getTabLabel(tab.path)
          const isDragging = draggedPath === tab.path
          const isDragOver = dragOverPath === tab.path && draggedPath !== tab.path
          return (
            <div
              key={tab.path}
              draggable={Boolean(onReorderTabs) && tab.path !== '/'}
              onDragStart={(e) => handleDragStart(e, tab.path)}
              onDragOver={(e) => handleDragOver(e, tab.path)}
              onDragLeave={() => {
                if (dragOverPath === tab.path) setDragOverPath(null)
              }}
              onDrop={(e) => handleDrop(e, tab.path)}
              onDragEnd={resetDragState}
              className={`simple-tab-pill ${isTabActive ? 'active' : ''} ${isDragging ? 'dragging' : ''} ${isDragOver ? (dropSide === 'before' ? 'drag-over-before' : 'drag-over-after') : ''}`}
              onClick={() => onSelectTab(tab.path)}
              onMouseDown={handleTabMouseDown}
              onAuxClick={(e) => handleTabAuxClick(e, tab.path)}
              title={tab.path}
            >
              <FileText size={13} />
              <span>{label}</span>
              <span
                className="simple-tab-close"
                onClick={(e) => {
                  e.stopPropagation()
                  onCloseTab(tab.path)
                }}
                title="Sekmeyi Kapat"
              >
                <X size={11} />
              </span>
            </div>
          )
        })}
      </div>

      {hasOverflow && (
        <button
          type="button"
          className="simple-tabs-scroll-btn"
          disabled={!canScrollRight}
          onClick={() => scrollTabsBy(220)}
          title="Sağa kaydır"
          aria-label="Sekmeleri sağa kaydır"
        >
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  )
}
