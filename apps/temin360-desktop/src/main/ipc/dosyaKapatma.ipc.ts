import {
  IPC_PROCUREMENT_CHANNELS,
  type ClosingCloseInputDto,
  type ClosingMutationResultDto,
  type ClosingSetLockInputDto,
  type ClosingUpdateEkapInputDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface DosyaKapatmaIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

function validateDossierId(rawId: unknown): number {
  const id = Number(rawId)
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Geçersiz dosya kimliği.')
  }
  return id
}

export function registerDosyaKapatmaIpc(deps: DosyaKapatmaIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.CLOSING_LIST_DOSSIERS, (event) =>
    handleSafeMainQuery<Record<string, unknown>[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.CLOSING_LIST_DOSSIERS,
      async () => {
        try {
          return await sqlExecutor.query<Record<string, unknown>>(
            `SELECT d.*,
              (SELECT COUNT(*) FROM DATA_TeminBelgeSnapshot s WHERE s.dosya_id = d.id AND COALESCE(s.is_deleted, 0) = 0) AS ready_count
             FROM DATA_TeminDosyasi d
             WHERE COALESCE(d.is_deleted, 0) = 0
             ORDER BY d.id DESC`
          )
        } catch {
          try {
            return await sqlExecutor.query<Record<string, unknown>>(
              `SELECT * FROM DATA_TeminDosyasi WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id DESC`
            )
          } catch {
            return await sqlExecutor.query<Record<string, unknown>>(
              `SELECT * FROM DATA_TeminDosyasi ORDER BY id DESC`
            )
          }
        }
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.CLOSING_SET_LOCK,
    (event, params: ClosingSetLockInputDto) =>
      handleSafeMainQuery<ClosingMutationResultDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.CLOSING_SET_LOCK,
        async () => {
          const id = validateDossierId(params?.id)
          const isLocked = params?.isLocked ? 1 : 0
          const lockReason =
            typeof params?.lockReason === 'string' && params.lockReason.trim().length > 0
              ? params.lockReason.trim()
              : null

          const existing = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
            [id]
          )
          if (!existing.length) {
            throw new Error('Dosya bulunamadı.')
          }

          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET is_locked = ?, lock_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              params: [isLocked, lockReason, id]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.CLOSING_CLOSE,
    (event, params: ClosingCloseInputDto) =>
      handleSafeMainQuery<ClosingMutationResultDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.CLOSING_CLOSE,
        async () => {
          const id = validateDossierId(params?.id)
          const existing = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
            [id]
          )
          if (!existing.length) {
            throw new Error('Dosya bulunamadı.')
          }

          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET status = 'kapandi', dosya_kapali_mi = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              params: [id]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.CLOSING_UPDATE_EKAP,
    (event, params: ClosingUpdateEkapInputDto) =>
      handleSafeMainQuery<ClosingMutationResultDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.CLOSING_UPDATE_EKAP,
        async () => {
          const id = validateDossierId(params?.id)
          const ekapNo =
            typeof params?.ekapNo === 'string' && params.ekapNo.trim().length > 0
              ? params.ekapNo.trim()
              : null
          const isEkapSent = params?.isEkapSent ? 1 : 0

          const existing = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
            [id]
          )
          if (!existing.length) {
            throw new Error('Dosya bulunamadı.')
          }

          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET ekap_no = ?, is_ekap_sent = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              params: [ekapNo, isEkapSent, id]
            }
          ])
          return { updated: true }
        }
      )
  )
}
