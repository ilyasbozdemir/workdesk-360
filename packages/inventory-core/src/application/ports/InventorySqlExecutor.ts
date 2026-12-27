export interface InventorySqlStatement {
  sql: string
  params?: readonly unknown[]
}

/**
 * `MainSqlExecutor` ile yapısal olarak uyumlu minimal SQL çalıştırıcı arayüzü.
 * `@temin360/direct-procurement-core` paketine bağımlılık oluşturmaz.
 */
export interface InventorySqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<T[]>
  transaction(statements: readonly InventorySqlStatement[]): Promise<void>
}

export interface InventoryIpcMainLike {
  handle(channel: string, handler: (event: unknown, ...args: unknown[]) => unknown): void
  removeHandler?(channel: string): void
}

export interface InventoryIpcRendererLike {
  invoke(channel: string, ...args: unknown[]): Promise<unknown>
}
