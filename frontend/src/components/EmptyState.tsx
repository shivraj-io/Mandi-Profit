"use client";

import { TRANSLATIONS, type Language } from "@/lib/i18n";

interface EmptyStateProps {
  hasOptionalFilters: boolean;
  lang: Language;
  onClearOptional: () => void;
  onResetAll: () => void;
}

/** Minimal, calm empty state explaining why no rates matched and how to recover. */
export function EmptyState({
  hasOptionalFilters,
  lang,
  onClearOptional,
  onResetAll,
}: EmptyStateProps) {
  const t = TRANSLATIONS[lang].empty;

  return (
    <div className="rounded-xl border border-[#d6d0c4] bg-white px-6 py-10 text-center">
      <h2 className="text-base font-bold text-stone-900">{t.title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">{t.description}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {hasOptionalFilters && (
          <button
            type="button"
            onClick={onClearOptional}
            className="min-h-[44px] rounded-lg bg-[#1e5631] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#174426]"
          >
            {t.clearOptional}
          </button>
        )}
        <button
          type="button"
          onClick={onResetAll}
          className="min-h-[44px] rounded-lg border border-[#d6d0c4] bg-[#f7f5ee] px-4 py-2 text-sm font-semibold text-stone-800 transition hover:bg-[#eee9dc]"
        >
          {t.resetAll}
        </button>
      </div>
    </div>
  );
}
