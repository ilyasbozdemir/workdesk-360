import React from "react";
import type { DocumentPreviewVersion } from "../../../../constants/documentPreviewVersion";
import { PREVIEW_VERSION_OPTIONS } from "../index.utils";

export interface PreviewVersionSwitcherProps {
  effectiveVersion: DocumentPreviewVersion;
  onChangeVersion: (next: DocumentPreviewVersion) => void;
}

export function PreviewVersionSwitcher({
  effectiveVersion,
  onChangeVersion,
}: PreviewVersionSwitcherProps): React.JSX.Element {
  return (
    <div className="fixed top-62 left-[70%] -translate-x-1/2 z-[70] flex items-center gap-1 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-md p-0.5 text-[11px] font-semibold opacity-90 hover:opacity-100 transition-opacity">
      {PREVIEW_VERSION_OPTIONS.map((option) => {
        const isActive = effectiveVersion === option.version;
        return (
          <button
            key={option.version}
            type="button"
            title={option.title}
            onClick={() => onChangeVersion(option.version)}
            className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
              isActive
                ? option.activeClassName
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
