"use client";

import { memo } from "react";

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
 * Compact ledger status bar showing last sync, reporting date, unit,
 * and a clear amber notice if cached rates are older than the freshness threshold.
 */
export const FreshnessBanner = memo(function FreshnessBanner({
  freshness,
  resolvedDate,
  priceUnit,
  lang,
}: FreshnessBannerProps) {
  const t = TRANSLATIONS[lang].freshness;
  const isStale = Boolean(freshness?.is_stale);

  return (
    <section aria-label={t.ariaLabel} className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-[#e2ddd0] bg-white px-4 py-2.5 text-xs text-stone-700 sm:text-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${isStale ? "bg-amber-600" : "bg-[#236b2c]"}`}
            />
            <span className="text-stone-500">{t.lastSync}</span>{" "}
            <strong className="font-medium text-stone-900">
              {freshness
                ? formatSyncTimestamp(freshness.last_successful_sync_at, lang, t.notSyncedYet)
                : "..."}
            </strong>
          </span>

          {resolvedDate && (
            <span>
              <span className="text-stone-500">{t.reportingDate}</span>{" "}
              <strong className="font-medium text-stone-900">
                {formatArrivalDate(resolvedDate, lang)}
              </strong>
            </span>
          )}
        </div>

        <span className="font-medium text-stone-600">
          {t.unitLabel.replace("{unit}", priceUnit)}
        </span>
      </div>

      {isStale && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-[#fdf6e7] px-4 py-2.5 text-sm text-amber-950"
        >
          <p className="font-semibold">{t.staleTitle}</p>
          <p className="mt-0.5 text-xs text-amber-900 sm:text-sm">
            {lang === "en" && freshness?.stale_reason ? freshness.stale_reason : t.staleFallback}
          </p>
        </div>
      )}
    </section>
  );
});
