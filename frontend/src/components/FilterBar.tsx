"use client";

import { formatArrivalDate, formatGradeLabel, formatVarietyLabel } from "@/lib/format";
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

/** Shared accessible dropdown field avoiding duplicated select markup across 6 filters. */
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
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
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
 * Cascading location, crop, optional variety/grade/date, and modal-price sort controls.
 * Minimum 44px touch targets ensure comfortable use on mobile screens.
 */
export function FilterBar({ filters, selection, loading, onChange, onReset }: FilterBarProps) {
  const sortValue = `${selection.sortBy}:${selection.sortOrder}`;

  return (
    <section
      aria-label="Filter mandi prices"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField
          id="filter-state"
          label="State"
          value={selection.state}
          options={filters?.states.length ? filters.states : ["Madhya Pradesh"]}
          disabled={loading && !filters}
          onChange={(state) =>
            onChange({ state, district: "", commodity: "", variety: "", grade: "", arrivalDate: "" })
          }
        />

        <SelectField
          id="filter-district"
          label="District"
          value={selection.district}
          options={filters?.districts ?? []}
          allLabel="All Districts"
          disabled={loading && !filters}
          onChange={(district) =>
            onChange({ district, commodity: "", variety: "", grade: "", arrivalDate: "" })
          }
        />

        <SelectField
          id="filter-commodity"
          label="Crop"
          value={selection.commodity}
          options={filters?.commodities ?? []}
          allLabel="All Crops"
          disabled={loading && !filters}
          onChange={(commodity) =>
            onChange({ commodity, variety: "", grade: "", arrivalDate: "" })
          }
        />

        <SelectField
          id="filter-variety"
          label="Variety (Optional)"
          value={selection.variety}
          options={filters?.varieties ?? []}
          allLabel="All Varieties"
          disabled={loading && !filters}
          formatOption={formatVarietyLabel}
          onChange={(variety) => onChange({ variety })}
        />

        <SelectField
          id="filter-grade"
          label="Grade (Optional)"
          value={selection.grade}
          options={filters?.grades ?? []}
          allLabel="All Grades"
          disabled={loading && !filters}
          formatOption={formatGradeLabel}
          onChange={(grade) => onChange({ grade })}
        />

        <SelectField
          id="filter-date"
          label="Arrival Date"
          value={selection.arrivalDate}
          options={filters?.arrival_dates ?? []}
          allLabel="Latest Available Date"
          disabled={loading && !filters}
          formatOption={formatArrivalDate}
          onChange={(arrivalDate) => onChange({ arrivalDate })}
        />

        <div className="flex flex-col gap-1">
          <label
            htmlFor="filter-sort"
            className="text-xs font-semibold tracking-wide text-slate-700 uppercase"
          >
            Sort By
          </label>
          <select
            id="filter-sort"
            value={sortValue}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(":") as [SortField, SortOrder];
              onChange({ sortBy, sortOrder });
            }}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
          >
            <option value="modal_price:desc">Modal Price: Highest First</option>
            <option value="modal_price:asc">Modal Price: Lowest First</option>
            <option value="max_price:desc">Max Price: Highest First</option>
            <option value="market:asc">Mandi Name: A to Z</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 active:bg-slate-200"
          >
            Reset Filters
          </button>
        </div>
      </div>
    </section>
  );
}
