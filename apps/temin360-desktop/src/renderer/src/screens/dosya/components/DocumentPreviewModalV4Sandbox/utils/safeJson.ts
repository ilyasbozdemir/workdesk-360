export function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? 'null'
  } catch (err) {
    return `<<JSON stringify error: ${err instanceof Error ? err.message : String(err)}>>`
  }
}
