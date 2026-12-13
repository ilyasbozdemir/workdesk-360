import React, { useMemo } from "react";
import { copyToClipboard } from "../../../../../utils/copyToClipboard";

function escapeDebugRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** JSON sözdizimi renklendirmesi. Veriyi değiştirmez; yalnızca metni biçimlendirir. */
function DebugJsonLine(
  { line, search }: { line: string; search: string },
): React.JSX.Element {
  const tokens = line.split(
    /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
  );
  const searchLower = search.trim().toLocaleLowerCase();
  return (
    <>
      {tokens.map((token, i) => {
        const isKey = /^"(?:\\.|[^"\\])*"$/.test(token) &&
          /^\s*:/.test(tokens[i + 1] ?? "");
        const isString = token.startsWith('"');
        const isBoolean = /^(true|false)$/.test(token);
        const isNull = token === "null";
        const isNumber = /^-?\d/.test(token);
        const color = isKey
          ? "text-sky-700 dark:text-sky-300"
          : isString
          ? "text-emerald-700 dark:text-emerald-300"
          : isBoolean
          ? "text-violet-700 dark:text-violet-300"
          : isNull
          ? "text-rose-600 dark:text-rose-300"
          : isNumber
          ? "text-amber-700 dark:text-amber-300"
          : "text-slate-500 dark:text-slate-400";
        if (!searchLower) {
          return (
            <span key={i} className={color}>
              {token}
            </span>
          );
        }
        const pieces = token.split(
          new RegExp(`(${escapeDebugRegex(searchLower)})`, "gi"),
        );
        return (
          <span key={i} className={color}>
            {pieces.map((piece, j) =>
              piece.toLocaleLowerCase() === searchLower
                ? (
                  <mark
                    key={j}
                    className="rounded bg-yellow-300 text-slate-950"
                  >
                    {piece}
                  </mark>
                )
                : <React.Fragment key={j}>{piece}</React.Fragment>
            )}
          </span>
        );
      })}
    </>
  );
}

interface DocumentPreviewDebugModalProps {
  isOpen: boolean;
  onClose: () => void;
  debugJson: string;
  debugSearch: string;
  setDebugSearch: (val: string) => void;
}

export function DocumentPreviewDebugModal({
  isOpen,
  onClose,
  debugJson,
  debugSearch,
  setDebugSearch,
}: DocumentPreviewDebugModalProps): React.JSX.Element | null {
  // Şablona props olarak giden ham veri JSON'unu (Mustache/template data gibi) doğrudan göster
  const visibleJson = useMemo(() => {
    try {
      const parsed = JSON.parse(debugJson) as {
        documentData?: Record<string, unknown>;
      };
      if (parsed?.documentData && typeof parsed.documentData === "object") {
        return JSON.stringify(parsed.documentData, null, 2);
      }
    } catch {
      // ham debugJson ile devam et
    }
    return debugJson;
  }, [debugJson]);

  if (!isOpen) return null;

  return (
    <div
      className="absolute inset-0 z-[100] flex items-center justify-center bg-slate-950/50 dark:bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="DocumentPreviewCanvas JSON Debug"
        className="flex h-full max-h-[850px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-[#0d1117] dark:text-slate-200"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-700 dark:bg-[#161b22]">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              DocumentPreviewCanvas · JSON Debug
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Gelen prop değerleri · Salt okunur · React güncellemeleriyle
              yenilenir
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              onClick={() => void copyToClipboard(visibleJson)}
            >
              JSON Kopyala
            </button>
            <button
              type="button"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([visibleJson], { type: "application/json" }),
                );
                const link = document.createElement("a");
                link.href = url;
                link.download = "document-template-data.json";
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              JSON İndir
            </button>
            <button
              type="button"
              aria-label="Debug penceresini kapat"
              className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              onClick={onClose}
            >
              Kapat ✕
            </button>
          </div>
        </header>
        <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-[#0d1117]">
          <label
            htmlFor="document-debug-search"
            className="shrink-0 text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            JSON'da ara
          </label>
          <input
            id="document-debug-search"
            type="search"
            value={debugSearch}
            onChange={(event) => setDebugSearch(event.target.value)}
            placeholder="Alan adı veya değer..."
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-indigo-400"
          />
          <span className="shrink-0 text-xs text-slate-500">
            {visibleJson.split("\n").length} satır
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-slate-50/40 px-5 py-4 font-mono text-[12px] leading-6 dark:bg-[#0d1117]">
          <pre className="min-w-max whitespace-pre">
            {visibleJson.split('\n').map((line, index) => (
              <div key={index} className="flex gap-5 hover:bg-slate-200/50 dark:hover:bg-white/5">
                <span className="w-10 shrink-0 select-none text-right text-slate-400 dark:text-slate-600">
                  {index + 1}
                </span>
                <span>
                  <DebugJsonLine line={line} search={debugSearch} />
                </span>
              </div>
            ))}
          </pre>
        </div>
        <footer className="border-t border-slate-200 bg-slate-50 px-5 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-[#161b22] dark:text-slate-400">
          Veriler yalnızca görüntülenir; formData ve diğer prop'lar
          değiştirilmez.
        </footer>
      </section>
    </div>
  );
}
