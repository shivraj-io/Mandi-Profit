"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fetchFilters, fetchPrices } from "@/lib/api";
import { TRANSLATIONS, type Language } from "@/lib/i18n";
import type { FiltersResponse, PricesResponse } from "@/lib/types";
import { EmptyState } from "./EmptyState";
import { FilterBar, type FilterSelection } from "./FilterBar";
import { FreshnessBanner } from "./FreshnessBanner";
import { MandiLogo } from "./MandiLogo";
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

function selectionsEqual(a: FilterSelection, b: FilterSelection): boolean {
  return (
    a.state === b.state &&
    a.district === b.district &&
    a.commodity === b.commodity &&
    a.variety === b.variety &&
    a.grade === b.grade &&
    a.arrivalDate === b.arrivalDate &&
    a.sortBy === b.sortBy &&
    a.sortOrder === b.sortOrder
  );
}

/**
 * Interactive MandiProfit dashboard hydrated directly from Server Component data.
 *
 * Explicit Search Flow:
 * - `draftSelection` drives cascading `/v1/filters` dropdowns immediately so users see
 *   valid crops/varieties/grades for the district they are picking.
 * - `appliedSelection` updates only when the user clicks "Search Rates / भाव देखें"
 *   (or Reset / Pagination), triggering `/v1/prices` and updating the shareable URL.
 */
export function MandiDashboard({
  initialSelection = DEFAULT_SELECTION,
  initialFilters = null,
  initialPrices = null,
}: MandiDashboardProps) {
  // Default to Hindi (`hi`) so SSR HTML and initial client render match cleanly
  const [lang, setLang] = useState<Language>("hi");
  const [draftSelection, setDraftSelection] = useState<FilterSelection>(initialSelection);
  const [appliedSelection, setAppliedSelection] = useState<FilterSelection>(initialSelection);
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

  // Sync applied filter state to URL via History API so Next.js doesn't re-fetch RSC
  useEffect(() => {
    if (skipInitialUrlSyncRef.current) {
      skipInitialUrlSyncRef.current = false;
      return;
    }
    const params = new URLSearchParams();
    if (appliedSelection.state && appliedSelection.state !== DEFAULT_STATE) {
      params.set("state", appliedSelection.state);
    }
    if (appliedSelection.district) params.set("district", appliedSelection.district);
    if (appliedSelection.commodity) params.set("commodity", appliedSelection.commodity);
    if (appliedSelection.variety) params.set("variety", appliedSelection.variety);
    if (appliedSelection.grade) params.set("grade", appliedSelection.grade);
    if (appliedSelection.arrivalDate) params.set("arrival_date", appliedSelection.arrivalDate);
    if (appliedSelection.sortBy !== "modal_price") params.set("sort_by", appliedSelection.sortBy);
    if (appliedSelection.sortOrder !== "desc") params.set("sort_order", appliedSelection.sortOrder);

    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/?${qs}` : "/");
  }, [appliedSelection]);

  // Update cascading dropdown options immediately as the user picks State/District/Crop
  useEffect(() => {
    if (skipInitialFiltersRef.current) {
      skipInitialFiltersRef.current = false;
      return;
    }

    const controller = new AbortController();
    setLoadingFilters(true);

    fetchFilters(
      {
        state: draftSelection.state || undefined,
        district: draftSelection.district || undefined,
        commodity: draftSelection.commodity || undefined,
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
  }, [draftSelection.state, draftSelection.district, draftSelection.commodity, lang]);

  // Fetch matching mandi rates when `appliedSelection` (via Search button) or `page` changes
  useEffect(() => {
    if (skipInitialPricesRef.current) {
      skipInitialPricesRef.current = false;
      return;
    }

    const controller = new AbortController();
    setLoadingPrices(true);

    fetchPrices(
      {
        state: appliedSelection.state || undefined,
        district: appliedSelection.district || undefined,
        commodity: appliedSelection.commodity || undefined,
        variety: appliedSelection.variety || undefined,
        grade: appliedSelection.grade || undefined,
        arrivalDate: appliedSelection.arrivalDate || undefined,
        sortBy: appliedSelection.sortBy,
        sortOrder: appliedSelection.sortOrder,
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
  }, [appliedSelection, page, lang]);

  const handleDraftChange = useCallback((patch: Partial<FilterSelection>) => {
    setDraftSelection((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSearch = useCallback(() => {
    setPage(1);
    setAppliedSelection(draftSelection);
  }, [draftSelection]);

  const handleClearOptional = useCallback(() => {
    setPage(1);
    setDraftSelection((prev) => {
      const next = { ...prev, variety: "", grade: "", arrivalDate: "" };
      setAppliedSelection(next);
      return next;
    });
  }, []);

  const handleResetAll = useCallback(() => {
    setPage(1);
    setDraftSelection(DEFAULT_SELECTION);
    setAppliedSelection(DEFAULT_SELECTION);
  }, []);

  const hasPendingChanges = useMemo(
    () => !selectionsEqual(draftSelection, appliedSelection),
    [draftSelection, appliedSelection],
  );

  const t = TRANSLATIONS[lang];
  const freshness = prices?.freshness ?? filters?.freshness ?? null;
  const resolvedDate = prices?.applied_filters.arrival_date ?? filters?.latest_arrival_date ?? null;
  const priceUnit = prices?.price_unit ?? "INR/quintal";
  const hasOptionalFilters = Boolean(
    appliedSelection.variety || appliedSelection.grade || appliedSelection.arrivalDate,
  );
  const highlightTopRate =
    page === 1 &&
    appliedSelection.sortBy === "modal_price" &&
    appliedSelection.sortOrder === "desc" &&
    (prices?.items.length ?? 0) > 1;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      {/* Grounded Masthead on Crisp White Surface for Transparent Logo Contrast */}
      <header className="border-t-[3px] border-b border-t-[#1e5631] border-b-[#dfd9cb] bg-white text-stone-900">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex items-center gap-3.5">
            <MandiLogo className="h-12 w-auto sm:h-14" />
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-wide text-[#1e5631] uppercase">
                  {lang === "hi" ? "मध्य प्रदेश मंडी भाव" : "Madhya Pradesh Mandi Rates"}
                </span>
              </div>
              <h1 className="text-lg font-bold tracking-tight text-stone-900 sm:text-2xl">
                {t.title}
              </h1>
              <p className="max-w-2xl text-xs text-stone-600 sm:text-sm">{t.subtitle}</p>
            </div>
          </div>

          <div
            role="group"
            aria-label={t.languageLabel}
            className="inline-flex shrink-0 self-start rounded-xl border border-[#d6d0c4] bg-[#f7f5ee] p-1 sm:self-center"
          >
            <button
              type="button"
              aria-pressed={lang === "hi"}
              onClick={() => handleLanguageChange("hi")}
              className={`min-h-[36px] rounded-lg px-3.5 py-1 text-xs font-semibold transition sm:text-sm ${
                lang === "hi"
                  ? "bg-[#1e5631] text-white shadow-2xs"
                  : "text-stone-700 hover:bg-[#ebe6d8]"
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
                  ? "bg-[#1e5631] text-white shadow-2xs"
                  : "text-stone-700 hover:bg-[#ebe6d8]"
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
          selection={draftSelection}
          loadingFilters={loadingFilters}
          loadingPrices={loadingPrices}
          hasPendingChanges={hasPendingChanges}
          lang={lang}
          onChange={handleDraftChange}
          onSearch={handleSearch}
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
