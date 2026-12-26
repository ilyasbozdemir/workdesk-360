import { contextBridge, ipcRenderer } from 'electron'
import type {
  ButceTertip,
  CreateButceTertipInput,
  CreateEmanetTeminatInput,
  CreateHesapInput,
  CreateYevmiyeFisInput,
  DashboardSummary,
  EmanetTeminat,
  FisDurumu,
  FisTuru,
  HesapPlaniItem,
  KebirSummary,
  MizanSummary,
  PlanTipi,
  TeminatDurumu,
  TeminImportResult,
  YevmiyeFis
} from '../shared/types'

export interface MuhasebeApi {
  getDashboard: (planTipi: PlanTipi) => Promise<DashboardSummary>
  listAccounts: (planTipi: PlanTipi, search?: string) => Promise<HesapPlaniItem[]>
  createAccount: (input: CreateHesapInput) => Promise<HesapPlaniItem>
  listEntries: (
    planTipi: PlanTipi,
    durum?: FisDurumu | 'all',
    fisTuru?: FisTuru | 'all'
  ) => Promise<YevmiyeFis[]>
  getEntry: (fisId: number) => Promise<YevmiyeFis | null>
  createDraftEntry: (input: CreateYevmiyeFisInput) => Promise<YevmiyeFis>
  postEntry: (fisId: number) => Promise<YevmiyeFis>
  reverseEntry: (fisId: number, tarih?: string) => Promise<YevmiyeFis>
  deleteDraftEntry: (fisId: number) => Promise<boolean>
  getTrialBalance: (
    planTipi: PlanTipi,
    baslangic?: string | null,
    bitis?: string | null
  ) => Promise<MizanSummary>
  getLedger: (planTipi: PlanTipi, hesapKodu: string) => Promise<KebirSummary>
  listBudgetItems: (yil?: number) => Promise<ButceTertip[]>
  createBudgetItem: (input: CreateButceTertipInput) => Promise<ButceTertip>
  listGuarantees: (durum?: TeminatDurumu | 'all') => Promise<EmanetTeminat[]>
  createGuarantee: (input: CreateEmanetTeminatInput) => Promise<EmanetTeminat>
  updateGuaranteeStatus: (id: number, durum: TeminatDurumu) => Promise<EmanetTeminat>
  importFromTemin: () => Promise<TeminImportResult>
}

const muhasebeApi: MuhasebeApi = {
  getDashboard: (planTipi) => ipcRenderer.invoke('muhasebe:dashboard', planTipi),
  listAccounts: (planTipi, search) =>
    ipcRenderer.invoke('muhasebe:accounts:list', planTipi, search),
  createAccount: (input) => ipcRenderer.invoke('muhasebe:accounts:create', input),
  listEntries: (planTipi, durum, fisTuru) =>
    ipcRenderer.invoke('muhasebe:entries:list', planTipi, durum, fisTuru),
  getEntry: (fisId) => ipcRenderer.invoke('muhasebe:entries:get', fisId),
  createDraftEntry: (input) => ipcRenderer.invoke('muhasebe:entries:create-draft', input),
  postEntry: (fisId) => ipcRenderer.invoke('muhasebe:entries:post', fisId),
  reverseEntry: (fisId, tarih) =>
    ipcRenderer.invoke('muhasebe:entries:reverse', fisId, tarih),
  deleteDraftEntry: (fisId) => ipcRenderer.invoke('muhasebe:entries:delete-draft', fisId),
  getTrialBalance: (planTipi, baslangic, bitis) =>
    ipcRenderer.invoke('muhasebe:reports:trial-balance', planTipi, baslangic, bitis),
  getLedger: (planTipi, hesapKodu) =>
    ipcRenderer.invoke('muhasebe:reports:ledger', planTipi, hesapKodu),
  listBudgetItems: (yil) => ipcRenderer.invoke('muhasebe:budget:list', yil),
  createBudgetItem: (input) => ipcRenderer.invoke('muhasebe:budget:create', input),
  listGuarantees: (durum) => ipcRenderer.invoke('muhasebe:guarantees:list', durum),
  createGuarantee: (input) => ipcRenderer.invoke('muhasebe:guarantees:create', input),
  updateGuaranteeStatus: (id, durum) =>
    ipcRenderer.invoke('muhasebe:guarantees:update-status', id, durum),
  importFromTemin: () => ipcRenderer.invoke('muhasebe:import-temin')
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('muhasebeApi', muhasebeApi)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.muhasebeApi = muhasebeApi
}
