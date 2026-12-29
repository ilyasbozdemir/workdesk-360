import React from "react";
import { Eye } from "lucide-react";
import type { Doc } from "../../merkez/types";

export interface TutanaklarTabViewProps {
  tutanakDocs: Doc[];
  onOpenDoc: (doc: Doc) => void;
}

export function TutanaklarTabView({
  tutanakDocs,
  onOpenDoc,
}: TutanaklarTabViewProps): React.JSX.Element {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tutanakDocs.map((doc) => (
        <button
          key={doc.id}
          type="button"
          onClick={() => onOpenDoc(doc)}
          className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 cursor-pointer transition-all"
        >
          <div className="min-w-0">
            <span className="block truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
              {doc.n}
            </span>
            <span className="block text-[10.5px] text-slate-400">
              {doc.st === 3 ? "İmzalı" : doc.st >= 1 ? "Taslak" : "Hazır"}
            </span>
          </div>
          <Eye className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        </button>
      ))}
    </div>
  );
}
