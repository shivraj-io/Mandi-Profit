"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { fetchFilters, fetchPrices } from "@/lib/api";
import { TRANSLATIONS, type Language } from "@/lib/i18n";
import type { FiltersResponse, PricesResponse } from "@/lib/types";
import { EmptyState } from "./EmptyState";
import { FilterBar, type FilterSelection } from "./FilterBar";
import { FreshnessBanner } from "./FreshnessBanner";
import { MarketSnapshot } from "./MarketSnapshot";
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

interface MandiDashboardProps {
  initialSelection?: FilterSelection;
  initialFilters?: FiltersResponse | null;
  initialPrices?: PricesResponse | null;
}

/**
 * Interactive MandiProfit dashboard hydrated directly from Server Component data.
 *
 * Performance optimizations:
 * 1. Consumes SSR `initialFilters` and `initialPrices` on first paint — zero client
 *    request waterfall and zero layout shift (CLS) on initial load.
 * 2. Cancels superseded filter/price requests via `AbortController` on rapid taps.
 * 3. Keeps existing MarketSnapshot & PriceResults softly visible (`opacity-65`) during
 *    refetch instead of unmounting them, preventing vertical layout jumps.
 */
export function MandiDashboard({
  initialSelection = DEFAULT_SELECTION,
  initialFilters = null,
  initialPrices = null,
}: MandiDashboardProps) {
  const router = useRouter();

  // Default to Hindi (`hi`) so SSR HTML and initial client render match cleanly
  const [lang, setLang] = useState<Language>("hi");
  const [selection, setSelection] = useState<FilterSelection>(initialSelection);
  const [page, setPage] = useState<number>(1);
  const [filters, setFilters] = useState<FiltersResponse | null>(initialFilters);
  const [prices, setPrices] = useState<PricesResponse | null>(initialPrices);
  const [loadingFilters, setLoadingFilters] = useState<boolean>(!initialFilters);
  const [loadingPrices, setLoadingPrices] = useState<boolean>(!initialPrices);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Skip redundant initial mount fetches when SSR already provided valid payloads
  const skipInitialFiltersRef = useRef<boolean>(Boolean(initialFilters));
  const skipInitialPricesRef = useRef<boolean>(Boolean(initialPrices));
  const skipInitialUrlSyncRef = useRef<boolean>(true);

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

  // Sync filter changes to URL without triggering an unnecessary replace on initial mount
  useEffect(() => {
    if (skipInitialUrlSyncRef.current) {
      skipInitialUrlSyncRef.current = false;
      return;
    }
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
    if (skipInitialFiltersRef.current) {
      skipInitialFiltersRef.current = false;
      return;
    }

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
    if (skipInitialPricesRef.current) {
      skipInitialPricesRef.current = false;
      return;
    }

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
  const highlightTopRate =
    page === 1 &&
    selection.sortBy === "modal_price" &&
    selection.sortOrder === "desc" &&
    (prices?.items.length ?? 0) > 1;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      {/* Grounded Full-Width Krishi Masthead */}
      <header className="border-b border-[#0f2c18] bg-[#163d22] text-white">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-[#e8b44c]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M12 21V9" />
                  <path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5Z" />
                  <path d="M12 13c3 0 5-2 5-5-3 0-5 2-5 5Z" />
                  <path d="M12 9c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4Z" />
                  <path d="M12 9c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4Z" />
                </svg>
              </span>
              <span className="text-sm font-bold tracking-tight text-[#e8b44c]">
                {lang === "hi" ? "मंडी प्रॉफिट" : "MandiProfit"}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{t.title}</h1>
            <p className="max-w-2xl text-xs text-emerald-100/85 sm:text-sm">{t.subtitle}</p>
          </div>

          <div
            role="group"
            aria-label={t.languageLabel}
            className="inline-flex shrink-0 self-start rounded-xl border border-white/15 bg-black/20 p-1 sm:self-center"
          >
            <button
              type="button"
              aria-pressed={lang === "hi"}
              onClick={() => handleLanguageChange("hi")}
              className={`min-h-[36px] rounded-lg px-3.5 py-1 text-xs font-semibold transition sm:text-sm ${
                lang === "hi"
                  ? "bg-white text-[#163d22] shadow-2xs"
                  : "text-emerald-100 hover:bg-white/10"
              }`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              aria-pressed={lang === "en"}
              onClick={() => handleLanguageChange("en")}
              className={`min-h-[36px] rounded-lg px-3.5 py-1 text-xs font-semibold transition sm:text-sm ${
                lang === "en"
                  ? "bg-white text-[#163d22] shadow-2xs"
                  : "text-emerald-100 hover:bg-white/10"
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-5 sm:gap-5 sm:px-6 sm:py-6">
        {/* Freshness & Stale Warning */}
        <FreshnessBanner
          freshness={freshness}
          resolvedDate={resolvedDate}
          priceUnit={priceUnit}
          lang={lang}
        />

        {/* Search, Popular Crop Shortcuts & Filters */}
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
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          >
            {errorMessage}
          </div>
        )}

        {/* Market Snapshot + Rate Comparison */}
        <section
          aria-live="polite"
          className={`space-y-4 transition-opacity duration-150 ${
            loadingPrices && prices ? "opacity-65" : "opacity-100"
          }`}
        >
          {prices && prices.items.length > 0 && (
            <MarketSnapshot
              items={prices.items}
              totalItems={prices.pagination.total_items}
              lang={lang}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 sm:text-sm">
            <p>
              {loadingPrices ? (
                <span>{t.loadingRates}</span>
              ) : lang === "hi" ? (
                <span>
                  कुल{" "}
                  <strong className="text-stone-900">{prices?.pagination.total_items ?? 0}</strong>{" "}
                  में से <strong className="text-stone-900">{prices?.items.length ?? 0}</strong>{" "}
                  मंडी भाव दिख रहे हैं
                </span>
              ) : (
                <span>
                  Showing <strong className="text-stone-900">{prices?.items.length ?? 0}</strong> of{" "}
                  <strong className="text-stone-900">{prices?.pagination.total_items ?? 0}</strong>{" "}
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
                  className="h-24 animate-pulse rounded-2xl border border-[#dfd9cb] bg-white/80"
                />
              ))}
            </div>
          ) : prices && prices.items.length > 0 ? (
            <>
              <PriceResults
                items={prices.items}
                lang={lang}
                highlightTopRate={highlightTopRate}
              />

              {/* Pagination */}
              {prices.pagination.total_pages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-between rounded-xl border border-[#dfd9cb] bg-white px-4 py-2.5 text-sm shadow-[0_1px_3px_rgba(28,25,23,0.04)]"
                >
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[40px] rounded-lg border border-[#d6d0c4] bg-[#faf8f2] px-3.5 font-semibold text-stone-800 transition hover:bg-[#f0ece1] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t.paginationPrev}
                  </button>
                  <span className="font-medium text-stone-700">
                    {t.paginationPage} {prices.pagination.page} {t.paginationOf}{" "}
                    {prices.pagination.total_pages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= prices.pagination.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                    className="min-h-[40px] rounded-lg border border-[#d6d0c4] bg-[#faf8f2] px-3.5 font-semibold text-stone-800 transition hover:bg-[#f0ece1] disabled:cursor-not-allowed disabled:opacity-40"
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
        <footer className="mt-auto border-t border-[#e2ddd0] pt-4 text-xs text-stone-600">
          <p>{lang === "en" && prices?.disclaimer ? prices.disclaimer : t.disclaimerFallback}</p>
          <p className="mt-1 text-stone-500">{t.sourceFooter}</p>
        </footer>
      </main>
    </div>
  );
}
