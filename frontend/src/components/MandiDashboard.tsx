"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { fetchFilters, fetchPrices } from "@/lib/api";
import type { FiltersResponse, PricesResponse, SortField, SortOrder } from "@/lib/types";
import { EmptyState } from "./EmptyState";
import { FilterBar, type FilterSelection } from "./FilterBar";
import { FreshnessBanner } from "./FreshnessBanner";
import { PriceResults } from "./PriceResults";

const DEFAULT_SELECTION: FilterSelection = {
  state: "",
  district: "",
  commodity: "",
  variety: "",
  grade: "",
  arrivalDate: "",
  sortBy: "modal_price",
  sortOrder: "desc",
};

/**
 * Interactive MandiProfit dashboard.
 *
 * Optimizations:
 * 1. Cancels superseded filter/price requests via `AbortController` so rapid mobile taps
 *    never overwrite newer results with slower older responses.
 * 2. Syncs filter state into URL query parameters (`router.replace`) so farmers can
 *    bookmark or share a specific mandi rate view directly.
 * 3. Pre-selects Ujjain, Madhya Pradesh (and its first available crop) on first visit
 *    when no query filters are supplied, matching the PRD's primary user journey.
 */
export function MandiDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [selection, setSelection] = useState<FilterSelection>(() => ({
    state: searchParams.get("state") ?? "",
    district: searchParams.get("district") ?? "",
    commodity: searchParams.get("commodity") ?? "",
    variety: searchParams.get("variety") ?? "",
    grade: searchParams.get("grade") ?? "",
    arrivalDate: searchParams.get("arrival_date") ?? "",
    sortBy: (searchParams.get("sort_by") as SortField) || "modal_price",
    sortOrder: (searchParams.get("sort_order") as SortOrder) || "desc",
  }));
  const [page, setPage] = useState<number>(1);
  const [filters, setFilters] = useState<FiltersResponse | null>(null);
  const [prices, setPrices] = useState<PricesResponse | null>(null);
  const [loadingFilters, setLoadingFilters] = useState<boolean>(true);
  const [loadingPrices, setLoadingPrices] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ensures default Ujjain/MP pre-selection runs at most once on initial empty visit
  const initializedDefaultsRef = useRef<boolean>(false);

  // Sync current filter state to URL without triggering a full page reload
  useEffect(() => {
    const params = new URLSearchParams();
    if (selection.state) params.set("state", selection.state);
    if (selection.district) params.set("district", selection.district);
    if (selection.commodity) params.set("commodity", selection.commodity);
    if (selection.variety) params.set("variety", selection.variety);
    if (selection.grade) params.set("grade", selection.grade);
    if (selection.arrivalDate) params.set("arrival_date", selection.arrivalDate);
    if (selection.sortBy !== "modal_price") params.set("sort_by", selection.sortBy);
    if (selection.sortOrder !== "desc") params.set("sort_order", selection.sortOrder);

    const qs = params.toString();
    router.replace(qs ? `/?${qs}` : "/", { scroll: false });
  }, [router, selection]);

  // Fetch cascading filter dropdown options whenever state, district, or crop changes
  useEffect(() => {
    const controller = new AbortController();
    setLoadingFilters(true);

    fetchFilters(
      {
        state: selection.state || undefined,
        district: selection.district || undefined,
        commodity: selection.commodity || undefined,
      },
      controller.signal,
    )
      .then((data) => {
        setFilters(data);
        setErrorMessage(null);

        // Apply PRD default focus (Madhya Pradesh -> Ujjain -> Soyabean) on clean first load
        if (!initializedDefaultsRef.current) {
          initializedDefaultsRef.current = true;
          const isInitialEmpty =
            !selection.state && !selection.district && !selection.commodity;
          if (isInitialEmpty && data.states.length > 0) {
            const preferredState = data.states.includes("Madhya Pradesh")
              ? "Madhya Pradesh"
              : data.states[0];
            const preferredDistrict = data.districts.includes("Ujjain")
              ? "Ujjain"
              : data.districts[0] ?? "";
            const preferredCrop = data.commodities.includes("Soyabean")
              ? "Soyabean"
              : data.commodities[0] ?? "";

            setSelection((prev) => ({
              ...prev,
              state: preferredState,
              district: preferredDistrict,
              commodity: preferredCrop,
            }));
          }
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setErrorMessage("Unable to load mandi filter options. Please check API connectivity.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingFilters(false);
        }
      });

    return () => controller.abort();
  }, [selection.state, selection.district, selection.commodity]);

  // Fetch matching mandi rates whenever any filter, sort, or page changes
  useEffect(() => {
    const controller = new AbortController();
    setLoadingPrices(true);

    fetchPrices(
      {
        state: selection.state || undefined,
        district: selection.district || undefined,
        commodity: selection.commodity || undefined,
        variety: selection.variety || undefined,
        grade: selection.grade || undefined,
        arrivalDate: selection.arrivalDate || undefined,
        sortBy: selection.sortBy,
        sortOrder: selection.sortOrder,
        page,
        pageSize: 25,
      },
      controller.signal,
    )
      .then((data) => {
        setPrices(data);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setErrorMessage("Unable to load mandi rates right now. Please try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingPrices(false);
        }
      });

    return () => controller.abort();
  }, [selection, page]);

  const handleFilterChange = useCallback((patch: Partial<FilterSelection>) => {
    setPage(1);
    setSelection((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleClearOptional = useCallback(() => {
    setPage(1);
    setSelection((prev) => ({ ...prev, variety: "", grade: "", arrivalDate: "" }));
  }, []);

  const handleResetAll = useCallback(() => {
    setPage(1);
    setSelection(DEFAULT_SELECTION);
  }, []);

  const freshness = prices?.freshness ?? filters?.freshness ?? null;
  const resolvedDate = prices?.applied_filters.arrival_date ?? filters?.latest_arrival_date ?? null;
  const priceUnit = prices?.price_unit ?? "INR/quintal";
  const hasOptionalFilters = Boolean(
    selection.variety || selection.grade || selection.arrivalDate,
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header */}
      <header className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-widest text-emerald-800 uppercase">
            MandiProfit · Rate Discovery
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Compare Daily Mandi Crop Rates
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select your state, district, and crop to compare reported mandi prices side by side. No
            account needed.
          </p>
        </div>
      </header>

      {/* Freshness & Stale Warning */}
      <FreshnessBanner
        freshness={freshness}
        resolvedDate={resolvedDate}
        priceUnit={priceUnit}
      />

      {/* Cascading Filters & Sort */}
      <FilterBar
        filters={filters}
        selection={selection}
        loading={loadingFilters}
        onChange={handleFilterChange}
        onReset={handleResetAll}
      />

      {/* Error State */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {/* Results Header + Live Region */}
      <section aria-live="polite" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
          <p>
            {loadingPrices ? (
              <span>Loading mandi rates...</span>
            ) : (
              <span>
                Showing <strong className="text-slate-950">{prices?.items.length ?? 0}</strong> of{" "}
                <strong className="text-slate-950">{prices?.pagination.total_items ?? 0}</strong>{" "}
                mandi records
              </span>
            )}
          </p>
        </div>

        {loadingPrices && !prices ? (
          <div className="space-y-3">
            {[1, 2, 3].map((skeleton) => (
              <div
                key={skeleton}
                className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white/70"
              />
            ))}
          </div>
        ) : prices && prices.items.length > 0 ? (
          <>
            <PriceResults items={prices.items} />

            {/* Pagination */}
            {prices.pagination.total_pages > 1 && (
              <nav
                aria-label="Pagination"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 font-semibold text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-medium text-slate-700">
                  Page {prices.pagination.page} of {prices.pagination.total_pages}
                </span>
                <button
                  type="button"
                  disabled={page >= prices.pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 font-semibold text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        ) : (
          !loadingPrices && (
            <EmptyState
              hasOptionalFilters={hasOptionalFilters}
              onClearOptional={handleClearOptional}
              onResetAll={handleResetAll}
            />
          )
        )}
      </section>

      {/* PRD Required Disclaimer Footer */}
      <footer className="mt-auto border-t border-slate-200 pt-4 text-xs text-slate-600">
        <p>
          {prices?.disclaimer ??
            "Modal prices are reported mandi rates, not guaranteed sale rates. Confirm official price units (expected INR/quintal) before publication."}
        </p>
        <p className="mt-1 text-slate-500">
          Source: AGMARKNET / Data.gov.in · Scope: Rate discovery and comparison only.
        </p>
      </footer>
    </main>
  );
}
