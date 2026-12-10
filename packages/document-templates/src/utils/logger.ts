/**
 * TEMİN 360 Belge Altyapısı Kontrollü Logger
 * - Normal koşumlarda (ve testlerde) beklenen fallback uyarılarını bastırır.
 * - `TEMIN_DEBUG=1` veya `localStorage.temin_debug === '1'` ile ayrıntılı tanı açılabilir.
 * - Ham belge payload'larını veya kişisel verileri asla loglamaz.
 */
export function isTemplateDebugEnabled(): boolean {
  if (
    typeof process !== "undefined" &&
    process.env?.TEMIN_DEBUG === "1"
  ) {
    return true;
  }
  if (typeof window !== "undefined") {
    try {
      return window.localStorage?.getItem("temin_debug") === "1";
    } catch {
      return false;
    }
  }
  return false;
}

function formatErrorBrief(err: unknown): string {
  if (!err) return "";
  return err instanceof Error ? err.message : String(err);
}

export const templateLogger = {
  debug(scope: string, message: string): void {
    if (!isTemplateDebugEnabled()) return;
    console.debug(`[${scope}] ${message}`);
  },
  warnFallback(scope: string, message: string, err?: unknown): void {
    if (!isTemplateDebugEnabled()) return;
    const detail = formatErrorBrief(err);
    console.warn(detail ? `[${scope}] ${message}: ${detail}` : `[${scope}] ${message}`);
  },
  error(scope: string, message: string, err?: unknown): void {
    const detail = formatErrorBrief(err);
    console.error(detail ? `[${scope}] ${message}: ${detail}` : `[${scope}] ${message}`);
  },
};
