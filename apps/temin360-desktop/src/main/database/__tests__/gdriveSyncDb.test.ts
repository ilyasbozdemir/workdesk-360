import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  GdriveSyncStore,
  buildProjectKey,
  computeFileSha256,
  getGdriveSyncDbPath
} from '../gdriveSyncDb'

describe('GdriveSyncStore (external gdrive-sync.sqlite)', () => {
  let tmpDir: string
  let workspaceFile: string
  let store: GdriveSyncStore

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin-gdrive-sync-test-'))
    workspaceFile = path.join(tmpDir, 'sample.temin')
    fs.writeFileSync(workspaceFile, 'initial-content-v1')
    store = new GdriveSyncStore(tmpDir)
  })

  afterEach(() => {
    store.close()
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('creates standalone gdrive-sync.sqlite file in userData directory', () => {
    const dbPath = getGdriveSyncDbPath(tmpDir)
    expect(dbPath).toBe(path.join(tmpDir, 'gdrive-sync.sqlite'))
    store.setConfig('probe', 'ok')
    expect(fs.existsSync(dbPath)).toBe(true)
    expect(store.getConfig('probe')).toBe('ok')
  })

  it('skips duplicate push when .temin content hash is unchanged', () => {
    const projectKey = buildProjectKey('proj-1', workspaceFile)
    expect(store.hasUnpushedChanges({ projectKey, filePath: workspaceFile, dataRevision: 1 })).toBe(
      true
    )

    const hash = computeFileSha256(workspaceFile)
    store.upsertProjectState({
      projectKey,
      filePath: workspaceFile,
      lastSyncAt: new Date().toISOString(),
      lastSyncRevision: 1,
      contentHash: hash,
      lastBackupFileId: 'drive-file-1',
      lastBackupFileName: 'sample_2026-12-24_12-00.temin'
    })

    // Aynı içerik → tekrar push edilmemeli
    expect(store.hasUnpushedChanges({ projectKey, filePath: workspaceFile, dataRevision: 1 })).toBe(
      false
    )

    // İçerik değişti → push gerekli
    fs.writeFileSync(workspaceFile, 'updated-content-v2')
    expect(store.hasUnpushedChanges({ projectKey, filePath: workspaceFile, dataRevision: 1 })).toBe(
      true
    )
  })

  it('tracks deleted and dismissed files and clears deleted reference from project state', () => {
    const projectKey = buildProjectKey('proj-2', workspaceFile)
    store.upsertProjectState({
      projectKey,
      filePath: workspaceFile,
      lastBackupFileId: 'drive-file-del',
      lastBackupFileName: 'sample_old.temin'
    })

    store.markFileDismissed({
      gdriveFileId: 'drive-file-del',
      fileName: 'sample_old.temin',
      projectKey,
      reason: 'deleted'
    })
    store.clearDeletedFileFromProjectState('drive-file-del')

    expect(store.isFileDismissed('drive-file-del')).toBe(true)
    expect(store.getDismissedFileIds(projectKey)).toContain('drive-file-del')

    const state = store.getProjectState(projectKey)
    expect(state?.last_backup_file_id).toBeNull()
    expect(state?.last_backup_file_name).toBeNull()
  })

  it('resets state and marks disconnected_at when disconnected from settings', () => {
    const projectKey = buildProjectKey('proj-3', workspaceFile)
    store.upsertProjectState({
      projectKey,
      filePath: workspaceFile,
      lastBackupFileId: 'drive-file-3'
    })
    store.recordBackupEvent({
      projectKey,
      fileName: 'sample.temin',
      gdriveFileId: 'drive-file-3',
      status: 'uploaded'
    })
    store.markFileDismissed({
      gdriveFileId: 'drive-file-3',
      projectKey,
      reason: 'dismissed'
    })

    store.resetAllStateOnDisconnect()

    expect(store.getProjectState(projectKey)).toBeNull()
    expect(store.getHistory(projectKey)).toHaveLength(0)
    expect(store.getDismissedFileIds(projectKey)).toHaveLength(0)
    expect(store.getConfig('disconnected_at')).toBeTruthy()
  })
})
