import React, { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { DATA_META, type DataId, type DosyaContextDTO, STAGES, UI_TEXTS } from '../belgeEngine'
import { resolveStageRoute } from '../dosyaBelgeAdapter'
import type { FieldSlotProps, FillDrawerProps } from '../types'

function DefaultFieldSlot({
  fieldId,
  value,
  onChange,
  autoFocus
}: FieldSlotProps): React.JSX.Element {
  const meta = DATA_META[fieldId]
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (autoFocus) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus()
      }, 30)
      return () => window.clearTimeout(id)
    }
    return undefined
  }, [autoFocus])

  if (meta.inputType === 'number') {
    const numVal = Number(value ?? 0)
    return (
      <div className="space-y-1">
        <label
          htmlFor={`drawer-field-${fieldId}`}
          className="block text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          {meta.label}
        </label>
        <input
          ref={inputRef}
          id={`drawer-field-${fieldId}`}
          type="number"
          min={0}
          value={numVal}
          placeholder={meta.placeholder}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500"
        />
        {meta.hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.hint}</p>}
      </div>
    )
  }

  if (meta.inputType === 'text') {
    return (
      <div className="space-y-1">
        <label
          htmlFor={`drawer-field-${fieldId}`}
          className="block text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          {meta.label}
        </label>
        <input
          ref={inputRef}
          id={`drawer-field-${fieldId}`}
          type="text"
          value={String(value ?? '')}
          placeholder={meta.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500"
        />
        {meta.hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.hint}</p>}
      </div>
    )
  }

  return (
    <label
      htmlFor={`drawer-field-${fieldId}`}
      className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 cursor-pointer"
    >
      <input
        ref={inputRef}
        id={`drawer-field-${fieldId}`}
        type="checkbox"
        checked={Boolean(value)}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-4 h-4 accent-indigo-600 rounded cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
      />
      <span className="min-w-0">
        <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
          {meta.label}
        </span>
        {meta.hint && (
          <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {meta.hint}
          </span>
        )}
      </span>
    </label>
  )
}

export function FillDrawer({
  isOpen,
  docEval,
  ctx,
  focusFieldId,
  renderFieldSlot,
  onClose,
  onSavePatch,
  onOpenStage
}: FillDrawerProps): React.JSX.Element | null {
  const drawerRef = useRef<HTMLDivElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const missingDataIds: DataId[] = useMemo(() => {
    if (!docEval) return []
    const allMissing = [...docEval.hardMissing, ...docEval.softMissing]
    const seen = new Set<DataId>()
    const result: DataId[] = []
    for (const m of allMissing) {
      if (m.need.kind === 'data' && !seen.has(m.need.id)) {
        seen.add(m.need.id)
        result.push(m.need.id)
      }
    }
    if (result.length === 0 && focusFieldId) {
      result.push(focusFieldId)
    }
    return result
  }, [docEval, focusFieldId])

  const [draftState, setDraftState] = useState<{
    sessionKey: string
    values: Partial<DosyaContextDTO>
  }>({ sessionKey: '', values: {} })

  const currentSessionKey = `${docEval?.node.key ?? 'none'}-${isOpen ? 'open' : 'closed'}`
  const draft = useMemo(
    () => (draftState.sessionKey === currentSessionKey ? draftState.values : {}),
    [draftState, currentSessionKey]
  )

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus()
      previousFocusRef.current = null
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !docEval) return null

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault()
    const finalPatch: Partial<DosyaContextDTO> = { ...draft }
    for (const id of missingDataIds) {
      const meta = DATA_META[id]
      if (finalPatch[meta.field] === undefined) {
        ;(finalPatch as Record<string, unknown>)[meta.field] = ctx[meta.field]
      }
    }
    if (onSavePatch) {
      onSavePatch(finalPatch)
    } else if (onOpenStage) {
      const stageCfg = STAGES.find((s) => s.step === docEval.node.stage)
      if (stageCfg) {
        onOpenStage(resolveStageRoute(stageCfg.routeKey, ctx.alimTuru))
      }
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end items-end md:items-stretch">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden
      />

      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fill-drawer-title"
        className="relative z-10 w-full md:max-w-md max-h-[85vh] md:max-h-none md:h-full bg-white dark:bg-slate-900 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 rounded-t-2xl md:rounded-none shadow-2xl flex flex-col motion-safe:animate-in motion-safe:slide-in-from-bottom md:motion-safe:slide-in-from-right"
      >
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h2
              id="fill-drawer-title"
              className="text-sm font-extrabold text-slate-900 dark:text-slate-100"
            >
              {UI_TEXTS.drawerTitle} · {docEval.node.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {UI_TEXTS.drawerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={UI_TEXTS.drawerCancelLabel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {missingDataIds.map((fieldId, idx) => {
              const meta = DATA_META[fieldId]
              const currentValue =
                draft[meta.field] !== undefined ? draft[meta.field] : ctx[meta.field]
              const autoFocus = focusFieldId ? focusFieldId === fieldId : idx === 0

              const slotProps: FieldSlotProps = {
                fieldId,
                value: currentValue as number | string | boolean | null | undefined,
                autoFocus,
                onChange: (nextVal) =>
                  setDraftState((prev) => ({
                    sessionKey: currentSessionKey,
                    values: {
                      ...(prev.sessionKey === currentSessionKey ? prev.values : {}),
                      [meta.field]: nextVal
                    }
                  }))
              }

              return (
                <div key={fieldId}>
                  {renderFieldSlot ? (
                    renderFieldSlot(slotProps)
                  ) : (
                    <DefaultFieldSlot {...slotProps} />
                  )}
                </div>
              )
            })}
          </div>

          <div className="shrink-0 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-950/40">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              {UI_TEXTS.drawerCancelLabel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              {onSavePatch ? UI_TEXTS.drawerSaveLabel : 'İlgili Aşamaya Git'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
