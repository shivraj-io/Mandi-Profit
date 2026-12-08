"use client";

import { memo } from "react";

import {
  formatArrivalDate,
  formatCropLabel,
  formatDistrictLabel,
  formatGradeLabel,
  formatInrPrice,
  formatMarketLabel,
  formatStateLabel,
  formatVarietyLabel,
} from "@/lib/format";
import { TRANSLATIONS, type Language } from "@/lib/i18n";
import type { MandiPriceItem } from "@/lib/types";

interface PriceResultsProps {
  items: MandiPriceItem[];
  lang: Language;
  highlightTopRate?: boolean;
}

/**
 * Visualizes where the day's Common Price sits between Min and Max without extra clutter.
 * Falls back to a centered marker when Min === Max.
 */
function PriceRangeTrack({ min, modal, max }: { min: string; modal: string; max: string }) {
  const minVal = Number(min);
  const maxVal = Number(max);
  const modalVal = Number(modal);
  let pct = 50;
  if (Number.isFinite(minVal) && Number.isFinite(maxVal) && maxVal > minVal) {
    pct = Math.min(100, Math.max(0, ((modalVal - minVal) / (maxVal - minVal)) * 100));
  }

  return (
    <div
      aria-hidden="true"
      className="relative h-1.5 w-full rounded-full bg-[#e8e3d6]"
    >
      <div
        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1e5631] shadow-2xs"
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}

/**
 * Responsive mandi rate comparison:
 * - Mobile (`< md`): structured cards with clear price hierarchy + visual day-range bar.
 * - Desktop (`md+`): high-clarity register table with subtle top-rate emphasis.
 */
export const PriceResults = memo(function PriceResults({ items, lang, highlightTopRate = false }: PriceResultsProps) {
  const t = TRANSLATIONS[lang].results;

  return (
    <div className="space-y-4">
      {/* Mobile Rate Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {items.map((row, idx) => {
          const isTop = highlightTopRate && idx === 0;
          return (
            <article
              key={row.id}
              className={`rounded-2xl border bg-white p-4 shadow-[0_1px_4px_rgba(28,25,23,0.05)] ${
                isTop ? "border-[#8fb894] ring-1 ring-[#1e5631]/15" : "border-[#dfd9cb]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-stone-900">
                      {formatMarketLabel(row.market, lang)}
                    </h3>
                    {isTop && (
                      <span className="rounded-md bg-[#e6f2e7] px-2 py-0.5 text-[11px] font-semibold text-[#184c1d]">
                        {t.topRateTag}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-stone-600">
                    {formatDistrictLabel(row.district, lang)}, {formatStateLabel(row.state, lang)}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span className="block text-[11px] font-medium text-stone-500">
                    {t.modalCardLabel}
                  </span>
                  <span className="text-xl font-extrabold text-[#163d22] tabular-nums">
                    {formatInrPrice(row.modal_price)}
                  </span>
                  <span className="block text-[11px] text-stone-500">{t.perQuintal}</span>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-700">
                <span className="rounded bg-[#f4f1e8] px-2 py-0.5 font-semibold text-stone-900">
                  {formatCropLabel(row.commodity, lang)}
                </span>
                <span>
                  {t.variety}: {formatVarietyLabel(row.variety, lang)}
                  {row.raw_variety !== row.variety ? ` (${row.raw_variety})` : ""}
                </span>
                <span aria-hidden="true" className="text-stone-300">
                  •
                </span>
                <span>
                  {t.grade}: {formatGradeLabel(row.grade, lang)}
                </span>
                {row.is_price_inconsistent && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                    {t.verifyRangeBadge}
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-2 border-t border-[#efeae0] pt-3">
                <PriceRangeTrack
                  min={row.min_price}
                  modal={row.modal_price}
                  max={row.max_price}
                />
                <dl className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-stone-500">{t.min}</dt>
                    <dd className="font-semibold text-stone-900 tabular-nums">
                      {formatInrPrice(row.min_price)}
                    </dd>
                  </div>
                  <div className="text-center">
                    <dt className="text-stone-500">{t.max}</dt>
                    <dd className="font-semibold text-stone-900 tabular-nums">
                      {formatInrPrice(row.max_price)}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-stone-500">{t.arrivalDate}</dt>
                    <dd className="font-medium text-stone-800">
                      {formatArrivalDate(row.arrival_date, lang)}
                    </dd>
                  </div>
                </dl>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop Register Table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-[#dfd9cb] bg-white shadow-[0_2px_8px_rgba(28,25,23,0.05)] md:block">
        <table className="min-w-full divide-y divide-[#e6e1d5] text-sm">
          <thead className="bg-[#f3efe5] text-left text-xs font-semibold text-stone-700">
            <tr>
              <th scope="col" className="px-4 py-3.5">
                {t.mandi}
              </th>
              <th scope="col" className="px-4 py-3.5">
                {t.crop}
              </th>
              <th scope="col" className="px-4 py-3.5">
                {t.variety}
              </th>
              <th scope="col" className="px-4 py-3.5">
                {t.grade}
              </th>
              <th scope="col" className="px-4 py-3.5 text-right">
                {t.min}
              </th>
              <th scope="col" className="px-4 py-3.5 text-right">
                {t.max}
              </th>
              <th scope="col" className="w-28 px-4 py-3.5 text-center">
                {t.priceSpread}
              </th>
              <th scope="col" className="bg-[#e8f0e8] px-4 py-3.5 text-right text-[#163d22]">
                {t.modal}
              </th>
              <th scope="col" className="px-4 py-3.5 text-right">
                {t.arrivalDate}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eeeae0] bg-white">
            {items.map((row, idx) => {
              const isTop = highlightTopRate && idx === 0;
              return (
                <tr
                  key={row.id}
                  className={`transition hover:bg-[#faf8f2] ${isTop ? "bg-[#f9fcf9]" : ""}`}
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-900">
                        {formatMarketLabel(row.market, lang)}
                      </span>
                      {isTop && (
                        <span className="rounded bg-[#e6f2e7] px-1.5 py-0.5 text-[10px] font-semibold text-[#184c1d]">
                          {t.topRateTag}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-500">
                      {formatDistrictLabel(row.district, lang)}, {formatStateLabel(row.state, lang)}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-stone-800">
                    {formatCropLabel(row.commodity, lang)}
                  </td>
                  <td className="px-4 py-3.5 text-stone-700">
                    {formatVarietyLabel(row.variety, lang)}
                    {row.raw_variety !== row.variety && (
                      <span className="ml-1 text-xs text-stone-400">({row.raw_variety})</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-stone-700">{formatGradeLabel(row.grade, lang)}</td>
                  <td className="px-4 py-3.5 text-right font-medium text-stone-700 tabular-nums">
                    {formatInrPrice(row.min_price)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-medium text-stone-700 tabular-nums">
                    {formatInrPrice(row.max_price)}
                  </td>
                  <td className="px-4 py-3.5">
                    <PriceRangeTrack
                      min={row.min_price}
                      modal={row.modal_price}
                      max={row.max_price}
                    />
                  </td>
                  <td className="bg-[#f4f8f4] px-4 py-3.5 text-right">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#163d22] tabular-nums">
                      {formatInrPrice(row.modal_price)}
                      {row.is_price_inconsistent && (
                        <span
                          title={t.checkTooltip}
                          className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900"
                        >
                          {t.checkBadge}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right text-stone-600">
                    {formatArrivalDate(row.arrival_date, lang)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});
