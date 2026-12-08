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
 * Grounded mandi rate board:
 * - Mobile (`< md`): clean rate cards with restrained typography and clear Min / Max / Date strip.
 * - Desktop (`md+`): crisp ledger-style comparison table highlighting the primary price column.
 */
export function PriceResults({ items, lang }: PriceResultsProps) {
  const t = TRANSLATIONS[lang].results;

  return (
    <div className="space-y-4">
      {/* Mobile Rate Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {items.map((row) => (
          <article
            key={row.id}
            className="rounded-xl border border-[#e2ddd0] bg-white p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-stone-900">
                  {formatMarketLabel(row.market, lang)}
                </h3>
                <p className="mt-0.5 text-xs text-stone-600">
                  {formatDistrictLabel(row.district, lang)}, {formatStateLabel(row.state, lang)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <span className="block text-[11px] font-medium text-stone-500">
                  {t.modalCardLabel}
                </span>
                <span className="text-xl font-extrabold text-[#1b5e20] tabular-nums">
                  {formatInrPrice(row.modal_price)}
                </span>
                <span className="block text-[11px] text-stone-500">{t.perQuintal}</span>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-700">
              <span className="font-semibold text-stone-900">
                {formatCropLabel(row.commodity, lang)}
              </span>
              <span aria-hidden="true" className="text-stone-300">
                •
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

            <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[#eeeae0] pt-2.5 text-xs">
              <div>
                <dt className="text-stone-500">{t.min}</dt>
                <dd className="mt-0.5 font-semibold text-stone-900 tabular-nums">
                  {formatInrPrice(row.min_price)}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">{t.max}</dt>
                <dd className="mt-0.5 font-semibold text-stone-900 tabular-nums">
                  {formatInrPrice(row.max_price)}
                </dd>
              </div>
              <div className="text-right">
                <dt className="text-stone-500">{t.arrivalDate}</dt>
                <dd className="mt-0.5 font-medium text-stone-800">
                  {formatArrivalDate(row.arrival_date, lang)}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      {/* Desktop Ledger Table */}
      <div className="hidden overflow-x-auto rounded-xl border border-[#e2ddd0] bg-white md:block">
        <table className="min-w-full divide-y divide-[#e6e1d5] text-sm">
          <thead className="bg-[#f2efe6] text-left text-xs font-semibold text-stone-700">
            <tr>
              <th scope="col" className="px-4 py-3">
                {t.mandi}
              </th>
              <th scope="col" className="px-4 py-3">
                {t.crop}
              </th>
              <th scope="col" className="px-4 py-3">
                {t.variety}
              </th>
              <th scope="col" className="px-4 py-3">
                {t.grade}
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                {t.min}
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                {t.max}
              </th>
              <th scope="col" className="bg-[#e8f0e8] px-4 py-3 text-right text-[#184c1d]">
                {t.modal}
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                {t.arrivalDate}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eeeae0] bg-white">
            {items.map((row) => (
              <tr key={row.id} className="transition hover:bg-[#faf8f2]">
                <td className="px-4 py-3">
                  <div className="font-semibold text-stone-900">
                    {formatMarketLabel(row.market, lang)}
                  </div>
                  <div className="text-xs text-stone-500">
                    {formatDistrictLabel(row.district, lang)}, {formatStateLabel(row.state, lang)}
                  </div>
                </td>
                <td className="px-4 py-3 font-medium text-stone-800">
                  {formatCropLabel(row.commodity, lang)}
                </td>
                <td className="px-4 py-3 text-stone-700">
                  {formatVarietyLabel(row.variety, lang)}
                  {row.raw_variety !== row.variety && (
                    <span className="ml-1 text-xs text-stone-400">({row.raw_variety})</span>
                  )}
                </td>
                <td className="px-4 py-3 text-stone-700">{formatGradeLabel(row.grade, lang)}</td>
                <td className="px-4 py-3 text-right font-medium text-stone-700 tabular-nums">
                  {formatInrPrice(row.min_price)}
                </td>
                <td className="px-4 py-3 text-right font-medium text-stone-700 tabular-nums">
                  {formatInrPrice(row.max_price)}
                </td>
                <td className="bg-[#f4f8f4] px-4 py-3 text-right">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#1b5e20] tabular-nums">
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
                <td className="px-4 py-3 text-right text-stone-600">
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
