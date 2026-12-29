import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { IPC_PROCUREMENT_CHANNELS } from '@temin360/direct-procurement-core'
import { useWorkspaceSetupCheck } from '../useWorkspaceSetupCheck'

const mockWorkspaceStore = vi.hoisted(() => ({
  activeFilePath: 'D:/Test/kurum.temin'
}))

vi.mock('../../../store/workspaceStore', () => ({
  useWorkspaceStore: () => mockWorkspaceStore
}))

vi.mock('@renderer/store/workspaceStore', () => ({
  useWorkspaceStore: () => mockWorkspaceStore
}))

describe('useWorkspaceSetupCheck — Farklı PC ve Sıfır Kurulum İzolasyon Testleri', () => {
  let mockStatus: any
  let invokeMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    mockStatus = {
      isCompleted: false,
      isDismissed: false,
      isNewWorkspace: false,
      dosyaCount: 0,
      birimCount: 0,
      personelCount: 0,
      kurumAdi: 'Yeni Kurum',
      hasExistingData: false,
      sealedAsExisting: false
    }
    sessionStorage.clear()

    invokeMock = vi.fn().mockImplementation((channel: string) => {
      if (channel === IPC_PROCUREMENT_CHANNELS.KURULUM_CHECK_SETUP_STATUS) {
        return Promise.resolve({ success: true, data: mockStatus })
      }
      if (channel === IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS) {
        mockStatus.isDismissed = true
        return Promise.resolve({ success: true, data: { dismissed: true } })
      }
      return Promise.resolve({ success: true })
    })

    window.electron = {
      ipcRenderer: {
        invoke: invokeMock
      }
    } as any
  })

  it('1. Farklı PC senaryosu: Dosyada is_initial_setup_completed=true ise asla modal açılmamalı', async () => {
    mockStatus.isCompleted = true

    const { result } = renderHook(() => useWorkspaceSetupCheck())
    await act(async () => {
      await result.current.recheckSetup()
    })

    expect(result.current.needsSetup).toBe(false)
    expect(result.current.isModalOpen).toBe(false)
  })

  it('2. Farklı PC senaryosu: Kullanıcı daha önce setup_dismissed=true yapmışsa başka PCde popup açılmamalı', async () => {
    mockStatus.isDismissed = true

    const { result } = renderHook(() => useWorkspaceSetupCheck())
    await act(async () => {
      await result.current.recheckSetup()
    })

    expect(result.current.needsSetup).toBe(false)
    expect(result.current.isModalOpen).toBe(false)
  })

  it('3. Mevcut aktif dosya senaryosu: Dosya içinde temin dosyası veya birim varsa sıfır kurulum sayılmamalı', async () => {
    mockStatus.dosyaCount = 3
    mockStatus.birimCount = 2
    mockStatus.kurumAdi = 'Eskişehir İl Sağlık Müdürlüğü'
    mockStatus.hasExistingData = true
    mockStatus.sealedAsExisting = true

    const { result } = renderHook(() => useWorkspaceSetupCheck())
    await act(async () => {
      await result.current.recheckSetup()
    })

    expect(result.current.needsSetup).toBe(false)
    expect(result.current.isModalOpen).toBe(false)
    expect(invokeMock).toHaveBeenCalledWith(
      IPC_PROCUREMENT_CHANNELS.KURULUM_CHECK_SETUP_STATUS,
      { sessionDismissed: false }
    )
  })

  it('4. Gerçek sıfırdan oluşturulan dosya: is_new_workspace=true ve henüz kurulmamışsa modal açılmalı', async () => {
    mockStatus.isNewWorkspace = true
    mockStatus.birimCount = 0
    mockStatus.personelCount = 0
    mockStatus.kurumAdi = 'Yeni Kurum'
    mockStatus.hasExistingData = false

    const { result } = renderHook(() => useWorkspaceSetupCheck())
    await act(async () => {
      await result.current.recheckSetup()
    })

    expect(result.current.needsSetup).toBe(true)
    expect(result.current.isModalOpen).toBe(true)
  })

  it('5. closeSetupModal çağrıldığında KURULUM_DISMISS çağrılmalı ve modal kapanmalı', async () => {
    mockStatus.isNewWorkspace = true
    const { result } = renderHook(() => useWorkspaceSetupCheck())

    act(() => {
      result.current.closeSetupModal()
    })

    expect(result.current.isModalOpen).toBe(false)
    expect(invokeMock).toHaveBeenCalledWith(IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS)
  })
})
