import React from 'react'

export interface ProcurementRuleMessage {
  ruleId: string
  effect: string
  text: string
  legalBasis: Array<{ text: string }>
}

export interface ProcurementRuleMessagesProps {
  messages: ProcurementRuleMessage[]
}

export const ProcurementRuleMessages: React.FC<ProcurementRuleMessagesProps> = ({ messages }) => {
  if (!messages.length) return null
  return (
    <div className="mt-1.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/20 px-2.5 py-2 space-y-1">
      {messages.map((m) => (
        <div key={`${m.ruleId}-${m.effect}`}>
          <p className="text-[10px] leading-snug font-semibold text-amber-800 dark:text-amber-300">
            {m.text}
          </p>
          {m.legalBasis.length > 0 && (
            <p className="text-[9px] leading-snug text-amber-700/80 dark:text-amber-400/80">
              Mevzuat dayanağı: {m.legalBasis.map((b) => b.text).join('; ')}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}
