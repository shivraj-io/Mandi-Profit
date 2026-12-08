"use client";

import { memo, useMemo } from "react";

import { formatCropLabel, formatInrPrice, formatMarketLabel } from "@/lib/format";
import { TRANSLATIONS, type Language } from "@/lib/i18n";
import type { MandiPriceItem } from "@/lib/types";

interface MarketSnapshotProps {
  items: MandiPriceItem[];
  totalItems: number;
  lang: Language;
}

/**
 * Compact 3-card overview summarizing the current comparison slice
 * (highest common rate, lowest common rate, and listed count) without extra API calls.
 */
export const MarketSnapshot = memo(function MarketSnapshot({ items, totalItems, lang }: MarketSnapshotProps) {
  const t = TRANSLATIONS[lang].snapshot;

  const summary = useMemo(() => {
    if (items.length === 0) return null;
    let highest = items[0];
    let lowest = items[0];
    for (const item of items) {
      if (Number(item.modal_price) > Number(highest.modal_price)) highest = item;
      if (Number(item.modal_price) < Number(lowest.modal_price)) lowest = item;
    }
    return { highest, lowest };
  }, [items]);

  if (!summary) return null;

  return (
    <section
      aria-label={t.highestCommon}
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      <div className="min-w-0 rounded-xl border border-[#cfe0d0] bg-[#f4f9f4] px-4 py-3">
        <p className="text-xs font-medium text-[#2c5932]">{t.highestCommon}</p>
        <p className="mt-1 text-xl font-extrabold text-[#163d22] tabular-nums">
          {formatInrPrice(summary.highest.modal_price)}
        </p>
        <p className="mt-0.5 truncate text-xs text-stone-700">
          {formatMarketLabel(summary.highest.market, lang)} ·{" "}
          {formatCropLabel(summary.highest.commodity, lang)}
        </p>
      </div>

      <div className="min-w-0 rounded-xl border border-[#dfd9cb] bg-white px-4 py-3">
        <p className="text-xs font-medium text-stone-500">{t.lowestCommon}</p>
        <p className="mt-1 text-xl font-bold text-stone-900 tabular-nums">
          {formatInrPrice(summary.lowest.modal_price)}
        </p>
        <p className="mt-0.5 truncate text-xs text-stone-600">
          {formatMarketLabel(summary.lowest.market, lang)} ·{" "}
          {formatCropLabel(summary.lowest.commodity, lang)}
        </p>
      </div>

      <div className="min-w-0 rounded-xl border border-[#dfd9cb] bg-white px-4 py-3">
        <p className="text-xs font-medium text-stone-500">{t.listedCount}</p>
        <p className="mt-1 text-xl font-bold text-stone-900 tabular-nums">
          {items.length}
          <span className="ml-1.5 text-sm font-medium text-stone-500">/ {totalItems}</span>
        </p>
        <p className="mt-0.5 text-xs text-stone-600">{t.marketsUnit}</p>
      </div>
    </section>
  );
});
