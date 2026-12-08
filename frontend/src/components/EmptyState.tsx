"use client";

interface EmptyStateProps {
  hasOptionalFilters: boolean;
  onClearOptional: () => void;
  onResetAll: () => void;
}

/** Explains empty results clearly and provides single-tap recovery actions. */
export function EmptyState({
  hasOptionalFilters,
  onClearOptional,
  onResetAll,
}: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <h2 className="text-base font-bold text-slate-900">No mandi rates matched this filter</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
        Either no mandis reported this crop/variety/grade combination on the selected date, or data
        for this region has not been synced yet.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {hasOptionalFilters && (
          <button
            type="button"
            onClick={onClearOptional}
            className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            Clear Variety, Grade &amp; Date
          </button>
        )}
        <button
          type="button"
          onClick={onResetAll}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          Reset All Filters
        </button>
      </div>
    </div>
  );
}
