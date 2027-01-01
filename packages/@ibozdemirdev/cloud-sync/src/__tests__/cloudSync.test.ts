import { afterEach, describe, expect, it, vi } from 'vitest'
import { MinIOSyncService, PocketBaseSyncService } from '../index'

describe('@ibozdemirdev/cloud-sync', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('tests MinIO connection and lists filtered workspace files', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('OK', { status: 200 }))
      .mockResolvedValueOnce(
        new Response('<ListBucketResult><Contents><Key>a.temin</Key></Contents><Contents><Key>b.txt</Key></Contents></ListBucketResult>', {
          status: 200
        })
      )

    const service = new MinIOSyncService({ defaultBucket: 'backups', fileExtension: '.temin' })
    const health = await service.testConnection({ endpoint: 'http://localhost:9000', useSSL: false })
    expect(health.success).toBe(true)

    const list = await service.listWorkspaces({ endpoint: 'http://localhost:9000', useSSL: false })
    expect(list.success).toBe(true)
    expect(list.files).toEqual([{ key: 'a.temin', fileName: 'a.temin' }])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('returns error when MinIO endpoint is missing', async () => {
    const service = new MinIOSyncService()
    const res = await service.testConnection({ endpoint: '' })
    expect(res.success).toBe(false)
  })

  it('authenticates and lists PocketBase workspaces with fallback collection', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'pb-token' }), { status: 200 }))
      .mockResolvedValueOnce(new Response('Not Found', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: '1', title: 'Doc', file_name: 'doc.temin' }] }), {
          status: 200
        })
      )

    const service = new PocketBaseSyncService({ collection: 'workspaces', fallbackCollection: 'files' })
    const auth = await service.testConnection({
      url: 'http://localhost:8090',
      email: 'admin@example.com',
      password: 'secret'
    })
    expect(auth.success).toBe(true)
    expect(auth.token).toBe('pb-token')

    const list = await service.listWorkspaces({ url: 'http://localhost:8090', token: auth.token })
    expect(list.success).toBe(true)
    expect(list.items).toEqual([{ id: '1', title: 'Doc', file_name: 'doc.temin' }])
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })
})
