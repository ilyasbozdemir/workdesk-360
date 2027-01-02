export interface SchemaRetryOptions {
  repairSchema?: () => Promise<void>
  sqlQuery?: string
  knownTables?: Set<string>
  knownColumns?: Set<string>
  ignoredTables?: Set<string>
  logger?: Pick<Console, 'error'>
}

let repairInFlight: Promise<void> | null = null

export function extractMissingColumn(error: unknown): string | null {
  const msg = String(error instanceof Error ? error.message : error || '')
  let m = msg.match(/no such column:\s*(?:\w+\.)?(\w+)/i)
  if (m) return m[1]
  m = msg.match(/has no column named\s+(\w+)/i)
  return m ? m[1] : null
}

export function extractMissingTable(error: unknown): string | null {
  const msg = String(error instanceof Error ? error.message : error || '')
  const m = msg.match(/no such table:\s*(?:\w+\.)?["`[]?([a-zA-Z0-9_]+)["`\]]?/i)
  return m ? m[1] : null
}

export function isSchemaError(error: unknown): boolean {
  const errorMsg = String(error instanceof Error ? error.message : error || '')
  return (
    errorMsg.includes('no such column') ||
    errorMsg.includes('no such table') ||
    errorMsg.includes('has no column named')
  )
}

/**
 * Wraps an async SQLite operation. If a missing column/table error occurs for a
 * known schema object, runs `repairSchema` once (deduplicated across concurrent calls)
 * and retries the operation once.
 */
export async function withSchemaRetry<T>(
  fn: () => Promise<T>,
  options: SchemaRetryOptions = {}
): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    if (!isSchemaError(error) || !options.repairSchema) {
      throw error
    }

    const logger = options.logger ?? console
    const missingTable = extractMissingTable(error)
    const lowerTable = missingTable?.toLowerCase() ?? null

    if (lowerTable) {
      if (options.ignoredTables?.has(lowerTable)) throw error
      if (options.knownTables && !options.knownTables.has(lowerTable)) throw error
    }

    const missingColumn = extractMissingColumn(error)
    const lowerCol = missingColumn?.toLowerCase() ?? null
    if (lowerCol && options.knownColumns && !options.knownColumns.has(lowerCol)) {
      logger.error(
        `[db-migration] Column "${missingColumn}" is not defined in schema. SQL: ${options.sqlQuery || 'unknown'}`
      )
      throw error
    }

    if (!repairInFlight) {
      repairInFlight = options.repairSchema().finally(() => {
        repairInFlight = null
      })
    }

    await repairInFlight
    return await fn()
  }
}
