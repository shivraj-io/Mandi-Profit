"use client";

import { memo, useMemo } from "react";

import {
  formatArrivalDate,
  formatCropLabel,
  formatDistrictLabel,
  formatGradeLabel,
  formatStateLabel,
  formatVarietyLabel,
} from "@/lib/format";
import { TRANSLATIONS, type Language } from "@/lib/i18n";
import type { FiltersResponse, SortField, SortOrder } from "@/lib/types";

export interface FilterSelection {
  state: string;
  district: string;
  commodity: string;
  variety: string;
  grade: string;
  arrivalDate: string;
  sortBy: SortField;
  sortOrder: SortOrder;
}

interface FilterBarProps {
  filters: FiltersResponse | null;
  selection: FilterSelection;
  loadingFilters: boolean;
  loadingPrices: boolean;
  hasPendingChanges: boolean;
  lang: Language;
  onChange: (patch: Partial<FilterSelection>) => void;
  onSearch: () => void;
  onReset: () => void;
}

// Major MP crops surfaced as 1-tap shortcuts when present in the active district/state
const PRIORITY_CROPS = [
  "Soyabean",
  "Wheat",
  "Bengal Gram(Gram)(Whole)",
  "Garlic",
  "Onion",
  "Maize",
  "Mustard",
  "Potato",
];

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  options: string[];
  allLabel?: string;
  disabled?: boolean;
  formatOption?: (opt: string) => string;
  onChange: (value: string) => void;
}

/** Custom-styled native select with consistent chevron icon and accessible 44px touch target. */
function SelectField({
  id,
  label,
  value,
  options,
  allLabel,
  disabled = false,
  formatOption,
  onChange,
}: SelectFieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-stone-700">
        {label}
      </label>
      <div className="relative min-w-0">
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[44px] w-full appearance-none truncate rounded-xl border border-[#d6d0c4] bg-[#fcfbf8] py-2 pr-9 pl-3.5 text-sm font-medium text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition hover:border-[#b9b1a1] focus:border-[#1e5631] focus:bg-white focus:ring-2 focus:ring-[#1e5631]/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500"
        >
          {allLabel && <option value="">{allLabel}</option>}
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {formatOption ? formatOption(opt) : opt}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-500"
        >
          <path
            fillRule="evenodd"
            d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </div>
    </div>
  );
}

/**
 * Two-row search form: cascading options update live while price fetching
 * is triggered explicitly when the user clicks the primary Search button.
 */
export const FilterBar = memo(function FilterBar({
  filters,
  selection,
  loadingFilters,
  loadingPrices,
  hasPendingChanges,
  lang,
  onChange,
  onSearch,
  onReset,
}: FilterBarProps) {
  const sortValue = `${selection.sortBy}:${selection.sortOrder}`;
  const t = TRANSLATIONS[lang].filters;

  const availableCrops = filters?.commodities ?? [];
  const quickCrops = useMemo(
    () => PRIORITY_CROPS.filter((crop) => availableCrops.includes(crop)).slice(0, 6),
    [availableCrops],
  );

  return (
    <section
      aria-label={t.ariaLabel}
      className="rounded-2xl border border-[#dfd9cb] bg-white p-4 shadow-[0_2px_8px_rgba(28,25,23,0.05)] sm:p-5"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
      >
        {/* Card Header + Reset */}
        <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-[#efeae0] pb-3">
          <h2 className="text-sm font-bold text-stone-900 sm:text-base">{t.sectionTitle}</h2>
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1e5631] transition hover:bg-[#eef5ee] active:bg-[#dfece0]"
          >
            {t.reset}
          </button>
        </div>

        {/* 1-Tap Popular Crop Shortcuts */}
        {quickCrops.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-stone-500">{t.quickCrops}:</span>
            <button
              type="button"
              onClick={() =>
                onChange({ commodity: "", variety: "", grade: "", arrivalDate: "" })
              }
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                selection.commodity === ""
                  ? "border-[#1e5631] bg-[#1e5631] text-white"
                  : "border-[#d8d2c5] bg-[#faf8f3] text-stone-700 hover:border-[#b7af9f]"
              }`}
            >
              {t.allCrops}
            </button>
            {quickCrops.map((crop) => {
              const active = selection.commodity === crop;
              return (
                <button
                  key={crop}
                  type="button"
                  onClick={() =>
                    onChange({ commodity: crop, variety: "", grade: "", arrivalDate: "" })
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#1e5631] bg-[#1e5631] text-white"
                      : "border-[#d8d2c5] bg-[#faf8f3] text-stone-700 hover:border-[#b7af9f]"
                  }`}
                >
                  {formatCropLabel(crop, lang)}
                </button>
              );
            })}
          </div>
        )}

        {/* Primary Row: State, District, Crop, Sort */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField
            id="filter-state"
            label={t.state}
            value={selection.state}
            options={filters?.states.length ? filters.states : ["Madhya Pradesh"]}
            disabled={loadingFilters && !filters}
            formatOption={(opt) => formatStateLabel(opt, lang)}
            onChange={(state) =>
              onChange({ state, district: "", commodity: "", variety: "", grade: "", arrivalDate: "" })
            }
          />

          <SelectField
            id="filter-district"
            label={t.district}
            value={selection.district}
            options={filters?.districts ?? []}
            allLabel={t.allDistricts}
            disabled={loadingFilters && !filters}
            formatOption={(opt) => formatDistrictLabel(opt, lang)}
            onChange={(district) =>
              onChange({ district, commodity: "", variety: "", grade: "", arrivalDate: "" })
            }
          />

          <SelectField
            id="filter-commodity"
            label={t.crop}
            value={selection.commodity}
            options={filters?.commodities ?? []}
            allLabel={t.allCrops}
            disabled={loadingFilters && !filters}
            formatOption={(opt) => formatCropLabel(opt, lang)}
            onChange={(commodity) =>
              onChange({ commodity, variety: "", grade: "", arrivalDate: "" })
            }
          />

          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="filter-sort" className="text-xs font-semibold text-stone-700">
              {t.sortBy}
            </label>
            <div className="relative min-w-0">
              <select
                id="filter-sort"
                value={sortValue}
                onChange={(e) => {
                  const [sortBy, sortOrder] = e.target.value.split(":") as [SortField, SortOrder];
                  onChange({ sortBy, sortOrder });
                }}
                className="min-h-[44px] w-full appearance-none truncate rounded-xl border border-[#d6d0c4] bg-[#fcfbf8] py-2 pr-9 pl-3.5 text-sm font-medium text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition hover:border-[#b9b1a1] focus:border-[#1e5631] focus:bg-white focus:ring-2 focus:ring-[#1e5631]/15 focus:outline-none"
              >
                <option value="modal_price:desc">{t.sortModalDesc}</option>
                <option value="modal_price:asc">{t.sortModalAsc}</option>
                <option value="max_price:desc">{t.sortMaxDesc}</option>
                <option value="market:asc">{t.sortMarketAsc}</option>
              </select>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-500"
              >
                <path
                  fillRule="evenodd"
                  d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Optional Refinements + Symmetrical Primary Search Button */}
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#f2eee4] pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField
            id="filter-variety"
            label={t.variety}
            value={selection.variety}
            options={filters?.varieties ?? []}
            allLabel={t.allVarieties}
            disabled={loadingFilters && !filters}
            formatOption={(opt) => formatVarietyLabel(opt, lang)}
            onChange={(variety) => onChange({ variety })}
          />

          <SelectField
            id="filter-grade"
            label={t.grade}
            value={selection.grade}
            options={filters?.grades ?? []}
            allLabel={t.allGrades}
            disabled={loadingFilters && !filters}
            formatOption={(opt) => formatGradeLabel(opt, lang)}
            onChange={(grade) => onChange({ grade })}
          />

          <SelectField
            id="filter-date"
            label={t.arrivalDate}
            value={selection.arrivalDate}
            options={filters?.arrival_dates ?? []}
            allLabel={t.latestDate}
            disabled={loadingFilters && !filters}
            formatOption={(opt) => formatArrivalDate(opt, lang)}
            onChange={(arrivalDate) => onChange({ arrivalDate })}
          />

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loadingPrices}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-xs transition focus:ring-2 focus:ring-[#1e5631]/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                hasPendingChanges
                  ? "bg-[#1e5631] ring-2 ring-[#e8b44c] hover:bg-[#163d22]"
                  : "bg-[#1e5631] hover:bg-[#163d22] active:bg-[#12331c]"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-4 w-4"
              >
                <path
                  fillRule="evenodd"
                  d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{loadingPrices ? t.searchingBtn : t.searchBtn}</span>
            </button>
          </div>
        </div>

        {hasPendingChanges && (
          <p className="mt-2.5 text-xs font-medium text-[#8c5a00]">{t.pendingHint}</p>
        )}
      </form>
    </section>
  );
});
