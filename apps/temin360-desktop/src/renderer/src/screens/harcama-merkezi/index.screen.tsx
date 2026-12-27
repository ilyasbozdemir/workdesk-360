import React from 'react'
import { useHarcamaMerkeziScreen } from './index.hooks'
import { HarcamaMerkeziHero } from './components/HarcamaMerkeziHero'
import { HarcamaMerkeziModules } from './components/HarcamaMerkeziModules'
import { HarcamaMerkeziSimulator } from './components/HarcamaMerkeziSimulator'
import { HarcamaMerkeziWizard } from './components/HarcamaMerkeziWizard'

export default function HarcamaMerkeziScreen(): React.JSX.Element {
  const {
    institutionName,
    dosyalarCount,
    activeLimit,
    simulatedBudget,
    setSimulatedBudget,
    simulatedWorkType,
    setSimulatedWorkType,
    formatCurrency
  } = useHarcamaMerkeziScreen()

  return (
    <div className="flex flex-col gap-8 w-full max-w-[1600px] mx-auto pb-12 animate-in fade-in duration-300">
      <HarcamaMerkeziHero
        institutionName={institutionName}
        activeLimit={activeLimit}
        dosyalarCount={dosyalarCount}
        formatCurrency={formatCurrency}
      />

      <HarcamaMerkeziModules activeLimit={activeLimit} formatCurrency={formatCurrency} />

      <HarcamaMerkeziSimulator
        simulatedBudget={simulatedBudget}
        setSimulatedBudget={setSimulatedBudget}
        simulatedWorkType={simulatedWorkType}
        setSimulatedWorkType={setSimulatedWorkType}
        activeLimit={activeLimit}
        formatCurrency={formatCurrency}
      />

      <HarcamaMerkeziWizard activeLimit={activeLimit} formatCurrency={formatCurrency} />
    </div>
  )
}
