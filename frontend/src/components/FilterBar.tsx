"use client";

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
  loading: boolean;
  lang: Language;
  onChange: (patch: Partial<FilterSelection>) => void;
  onReset: () => void;
}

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

/** Shared accessible dropdown field with clean earthy borders and 44px mobile touch height. */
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
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-stone-700">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[44px] w-full rounded-lg border border-[#d6d0c4] bg-[#fcfbf8] px-3 py-2 text-sm font-medium text-stone-900 transition focus:border-[#1e5631] focus:bg-white focus:ring-2 focus:ring-[#1e5631]/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500"
      >
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {formatOption ? formatOption(opt) : opt}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Clean two-row filter layout:
 * Row 1 prioritizes primary lookup controls (State, District, Crop, Sort).
 * Row 2 holds optional refinements (Variety, Grade, Date, Reset).
 */
export function FilterBar({ filters, selection, loading, lang, onChange, onReset }: FilterBarProps) {
  const sortValue = `${selection.sortBy}:${selection.sortOrder}`;
  const t = TRANSLATIONS[lang].filters;

  return (
    <section
      aria-label={t.ariaLabel}
      className="rounded-xl border border-[#e2ddd0] bg-white p-4 sm:p-5"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField
          id="filter-state"
          label={t.state}
          value={selection.state}
          options={filters?.states.length ? filters.states : ["Madhya Pradesh"]}
          disabled={loading && !filters}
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
          disabled={loading && !filters}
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
          disabled={loading && !filters}
          formatOption={(opt) => formatCropLabel(opt, lang)}
          onChange={(commodity) =>
            onChange({ commodity, variety: "", grade: "", arrivalDate: "" })
          }
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="filter-sort" className="text-xs font-semibold text-stone-700">
            {t.sortBy}
          </label>
          <select
            id="filter-sort"
            value={sortValue}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(":") as [SortField, SortOrder];
              onChange({ sortBy, sortOrder });
            }}
            className="min-h-[44px] w-full rounded-lg border border-[#d6d0c4] bg-[#fcfbf8] px-3 py-2 text-sm font-medium text-stone-900 transition focus:border-[#1e5631] focus:bg-white focus:ring-2 focus:ring-[#1e5631]/15 focus:outline-none"
          >
            <option value="modal_price:desc">{t.sortModalDesc}</option>
            <option value="modal_price:asc">{t.sortModalAsc}</option>
            <option value="max_price:desc">{t.sortMaxDesc}</option>
            <option value="market:asc">{t.sortMarketAsc}</option>
          </select>
        </div>

        <SelectField
          id="filter-variety"
          label={t.variety}
          value={selection.variety}
          options={filters?.varieties ?? []}
          allLabel={t.allVarieties}
          disabled={loading && !filters}
          formatOption={(opt) => formatVarietyLabel(opt, lang)}
          onChange={(variety) => onChange({ variety })}
        />

        <SelectField
          id="filter-grade"
          label={t.grade}
          value={selection.grade}
          options={filters?.grades ?? []}
          allLabel={t.allGrades}
          disabled={loading && !filters}
          formatOption={(opt) => formatGradeLabel(opt, lang)}
          onChange={(grade) => onChange({ grade })}
        />

        <SelectField
          id="filter-date"
          label={t.arrivalDate}
          value={selection.arrivalDate}
          options={filters?.arrival_dates ?? []}
          allLabel={t.latestDate}
          disabled={loading && !filters}
          formatOption={(opt) => formatArrivalDate(opt, lang)}
          onChange={(arrivalDate) => onChange({ arrivalDate })}
        />

        <div className="flex items-end">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[44px] w-full rounded-lg border border-[#d6d0c4] bg-[#f4f1e8] px-4 py-2 text-sm font-semibold text-stone-800 transition hover:bg-[#eae5d7] active:bg-[#e1dbc9]"
          >
            {t.reset}
          </button>
        </div>
      </div>
    </section>
  );
}
