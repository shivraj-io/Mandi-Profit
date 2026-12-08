"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { fetchFilters, fetchPrices } from "@/lib/api";
import { TRANSLATIONS, type Language } from "@/lib/i18n";
import type { FiltersResponse, PricesResponse, SortField, SortOrder } from "@/lib/types";
import { EmptyState } from "./EmptyState";
import { FilterBar, type FilterSelection } from "./FilterBar";
import { FreshnessBanner } from "./FreshnessBanner";
import { PriceResults } from "./PriceResults";

const DEFAULT_STATE = "Madhya Pradesh";
const LANG_STORAGE_KEY = "mandiprofit_lang";

const DEFAULT_SELECTION: FilterSelection = {
  state: DEFAULT_STATE,
  district: "",
  commodity: "",
  variety: "",
  grade: "",
  arrivalDate: "",
  sortBy: "modal_price",
  sortOrder: "desc",
};

/**
 * Interactive MandiProfit dashboard with top Hindi/English language toggle.
 *
 * Optimizations:
 * 1. Cancels superseded filter/price requests via `AbortController` so rapid mobile taps
 *    never overwrite newer results with slower older responses.
 * 2. Syncs filter state into URL query parameters (`router.replace`) so farmers can
 *    bookmark or share a specific mandi rate view directly.
 * 3. Reads `localStorage` language preference inside `useEffect` (after hydration) so
 *    Next.js server/client HTML matches cleanly without hydration mismatch warnings.
 */
export function MandiDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Default to Hindi (`hi`) so farmers see the full page in Hindi immediately
  const [lang, setLang] = useState<Language>("hi");
  const [selection, setSelection] = useState<FilterSelection>(() => ({
    state: searchParams.get("state") || DEFAULT_STATE,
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

  // Restore saved language preference safely on client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "hi") {
        setLang(saved);
      }
    } catch {
      // Ignore storage errors in private/restricted browsers
    }
  }, []);

  const handleLanguageChange = useCallback((nextLang: Language) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Sync current filter state to URL without triggering a full page reload
  useEffect(() => {
    const params = new URLSearchParams();
    if (selection.state && selection.state !== DEFAULT_STATE) params.set("state", selection.state);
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
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setErrorMessage(TRANSLATIONS[lang].errorFilters);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingFilters(false);
        }
      });

    return () => controller.abort();
  }, [selection.state, selection.district, selection.commodity, lang]);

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
        setErrorMessage(TRANSLATIONS[lang].errorPrices);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingPrices(false);
        }
      });

    return () => controller.abort();
  }, [selection, page, lang]);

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

  const t = TRANSLATIONS[lang];
  const freshness = prices?.freshness ?? filters?.freshness ?? null;
  const resolvedDate = prices?.applied_filters.arrival_date ?? filters?.latest_arrival_date ?? null;
  const priceUnit = prices?.price_unit ?? "INR/quintal";
  const hasOptionalFilters = Boolean(
    selection.variety || selection.grade || selection.arrivalDate,
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header + Top Language Toggle */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-widest text-emerald-800 uppercase">
            {t.brandTag}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
        </div>

        <div
          role="group"
          aria-label={t.languageLabel}
          className="inline-flex shrink-0 self-start rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
        >
          <button
            type="button"
            aria-pressed={lang === "hi"}
            onClick={() => handleLanguageChange("hi")}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
              lang === "hi"
                ? "bg-emerald-700 text-white shadow-2xs"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            हिन्दी
          </button>
          <button
            type="button"
            aria-pressed={lang === "en"}
            onClick={() => handleLanguageChange("en")}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
              lang === "en"
                ? "bg-emerald-700 text-white shadow-2xs"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            English
          </button>
        </div>
      </header>

      {/* Freshness & Stale Warning */}
      <FreshnessBanner
        freshness={freshness}
        resolvedDate={resolvedDate}
        priceUnit={priceUnit}
        lang={lang}
      />

      {/* Cascading Filters & Sort */}
      <FilterBar
        filters={filters}
        selection={selection}
        loading={loadingFilters}
        lang={lang}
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
              <span>{t.loadingRates}</span>
            ) : lang === "hi" ? (
              <span>
                कुल <strong className="text-slate-950">{prices?.pagination.total_items ?? 0}</strong>{" "}
                में से <strong className="text-slate-950">{prices?.items.length ?? 0}</strong> मंडी
                भाव दिख रहे हैं
              </span>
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
            <PriceResults items={prices.items} lang={lang} />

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
                  {t.paginationPrev}
                </button>
                <span className="font-medium text-slate-700">
                  {t.paginationPage} {prices.pagination.page} {t.paginationOf}{" "}
                  {prices.pagination.total_pages}
                </span>
                <button
                  type="button"
                  disabled={page >= prices.pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 font-semibold text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t.paginationNext}
                </button>
              </nav>
            )}
          </>
        ) : (
          !loadingPrices && (
            <EmptyState
              hasOptionalFilters={hasOptionalFilters}
              lang={lang}
              onClearOptional={handleClearOptional}
              onResetAll={handleResetAll}
            />
          )
        )}
      </section>

      {/* PRD Required Disclaimer Footer */}
      <footer className="mt-auto border-t border-slate-200 pt-4 text-xs text-slate-600">
        <p>{lang === "en" && prices?.disclaimer ? prices.disclaimer : t.disclaimerFallback}</p>
        <p className="mt-1 text-slate-500">{t.sourceFooter}</p>
      </footer>
    </main>
  );
}
