"use client";

import { formatArrivalDate, formatSyncTimestamp } from "@/lib/format";
import { TRANSLATIONS, type Language } from "@/lib/i18n";
import type { FreshnessInfo } from "@/lib/types";

interface FreshnessBannerProps {
  freshness: FreshnessInfo | null;
  resolvedDate: string | null;
  priceUnit: string;
  lang: Language;
}

/**
 * Displays data freshness, active comparison date, unit verification note,
 * and an unmistakable stale-data warning whenever upstream refresh lags or fails.
 */
export function FreshnessBanner({
  freshness,
  resolvedDate,
  priceUnit,
  lang,
}: FreshnessBannerProps) {
  const t = TRANSLATIONS[lang].freshness;

  return (
    <section aria-label={t.ariaLabel} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm shadow-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
          <span>
            <strong className="font-semibold text-slate-900">{t.lastSync}</strong>{" "}
            {freshness
              ? formatSyncTimestamp(freshness.last_successful_sync_at, lang, t.notSyncedYet)
              : "..."}
          </span>
          {resolvedDate && (
            <span>
              <strong className="font-semibold text-slate-900">{t.reportingDate}</strong>{" "}
              {formatArrivalDate(resolvedDate, lang)}
            </span>
          )}
        </div>

        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 ring-1 ring-emerald-200">
          {t.unitLabel.replace("{unit}", priceUnit)}
        </span>
      </div>

      {freshness?.is_stale && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <p className="font-semibold">{t.staleTitle}</p>
          <p className="mt-0.5 text-amber-900">
            {lang === "en" && freshness.stale_reason ? freshness.stale_reason : t.staleFallback}
          </p>
        </div>
      )}
    </section>
  );
}
