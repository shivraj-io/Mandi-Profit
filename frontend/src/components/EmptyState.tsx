"use client";

import { TRANSLATIONS, type Language } from "@/lib/i18n";

interface EmptyStateProps {
  hasOptionalFilters: boolean;
  lang: Language;
  onClearOptional: () => void;
  onResetAll: () => void;
}

/** Explains empty results clearly and provides single-tap recovery actions. */
export function EmptyState({
  hasOptionalFilters,
  lang,
  onClearOptional,
  onResetAll,
}: EmptyStateProps) {
  const t = TRANSLATIONS[lang].empty;

  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <h2 className="text-base font-bold text-slate-900">{t.title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">{t.description}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {hasOptionalFilters && (
          <button
            type="button"
            onClick={onClearOptional}
            className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            {t.clearOptional}
          </button>
        )}
        <button
          type="button"
          onClick={onResetAll}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          {t.resetAll}
        </button>
      </div>
    </div>
  );
}
