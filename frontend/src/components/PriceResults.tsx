"use client";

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
}

/**
 * Responsive comparison view:
 * - Mobile (`< md`): stacked high-contrast cards highlighting Modal Price + Market.
 * - Desktop (`md+`): scannable comparison table with right-aligned INR numerals.
 */
export function PriceResults({ items, lang }: PriceResultsProps) {
  const t = TRANSLATIONS[lang].results;

  return (
    <div className="space-y-4">
      {/* Mobile Card List */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {items.map((row) => (
          <article
            key={row.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {formatMarketLabel(row.market, lang)}
                </h3>
                <p className="text-xs font-medium text-slate-600">
                  {formatDistrictLabel(row.district, lang)}, {formatStateLabel(row.state, lang)}
                </p>
              </div>
              <div className="text-right">
                <span className="block text-[11px] font-semibold tracking-wide text-emerald-800 uppercase">
                  {t.modalCardLabel}
                </span>
                <span className="text-xl font-extrabold text-emerald-900 tabular-nums">
                  {formatInrPrice(row.modal_price)}
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                {formatCropLabel(row.commodity, lang)}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                {t.variety}: {formatVarietyLabel(row.variety, lang)}
                {row.raw_variety !== row.variety ? ` (${row.raw_variety})` : ""}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                {t.grade}: {formatGradeLabel(row.grade, lang)}
              </span>
              {row.is_price_inconsistent && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  {t.verifyRangeBadge}
                </span>
              )}
            </div>

            <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
              <div>
                <dt className="text-slate-500">{t.min}</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {formatInrPrice(row.min_price)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">{t.max}</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {formatInrPrice(row.max_price)}
                </dd>
              </div>
              <div className="text-right">
                <dt className="text-slate-500">{t.arrivalDate}</dt>
                <dd className="font-semibold text-slate-900">
                  {formatArrivalDate(row.arrival_date, lang)}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      {/* Desktop Comparison Table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wider text-slate-600 uppercase">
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
              <th scope="col" className="px-4 py-3.5 text-right text-emerald-900">
                {t.modal}
              </th>
              <th scope="col" className="px-4 py-3.5 text-right">
                {t.arrivalDate}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {items.map((row) => (
              <tr key={row.id} className="transition hover:bg-emerald-50/40">
                <td className="px-4 py-3.5">
                  <div className="font-semibold text-slate-900">
                    {formatMarketLabel(row.market, lang)}
                  </div>
                  <div className="text-xs text-slate-500">
                    {formatDistrictLabel(row.district, lang)}, {formatStateLabel(row.state, lang)}
                  </div>
                </td>
                <td className="px-4 py-3.5 font-medium text-slate-800">
                  {formatCropLabel(row.commodity, lang)}
                </td>
                <td className="px-4 py-3.5 text-slate-700">
                  {formatVarietyLabel(row.variety, lang)}
                  {row.raw_variety !== row.variety && (
                    <span className="ml-1 text-xs text-slate-400">({row.raw_variety})</span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-slate-700">
                  {formatGradeLabel(row.grade, lang)}
                </td>
                <td className="px-4 py-3.5 text-right font-medium text-slate-800 tabular-nums">
                  {formatInrPrice(row.min_price)}
                </td>
                <td className="px-4 py-3.5 text-right font-medium text-slate-800 tabular-nums">
                  {formatInrPrice(row.max_price)}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-900 tabular-nums">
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
                <td className="px-4 py-3.5 text-right text-slate-700">
                  {formatArrivalDate(row.arrival_date, lang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
