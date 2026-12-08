/**
 * Typed REST client communicating strictly with our FastAPI backend.
 * Every request accepts an optional `AbortSignal` so rapid filter taps cancel
 * superseded network calls and prevent out-of-order UI updates.
 */

import type { FiltersResponse, PricesResponse, SortField, SortOrder } from "./types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      search.set(key, String(value).trim());
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`API request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export interface FilterQueryParams {
  state?: string;
  district?: string;
  commodity?: string;
}

export function fetchFilters(
  params: FilterQueryParams,
  signal?: AbortSignal,
): Promise<FiltersResponse> {
  const qs = buildQuery({
    state: params.state,
    district: params.district,
    commodity: params.commodity,
  });
  return getJson<FiltersResponse>(`/v1/filters${qs}`, signal);
}

export interface PriceQueryParams {
  state?: string;
  district?: string;
  commodity?: string;
  variety?: string;
  grade?: string;
  arrivalDate?: string;
  sortBy?: SortField;
  sortOrder?: SortOrder;
  page?: number;
  pageSize?: number;
}

export function fetchPrices(
  params: PriceQueryParams,
  signal?: AbortSignal,
): Promise<PricesResponse> {
  const qs = buildQuery({
    state: params.state,
    district: params.district,
    commodity: params.commodity,
    variety: params.variety,
    grade: params.grade,
    arrival_date: params.arrivalDate,
    sort_by: params.sortBy ?? "modal_price",
    sort_order: params.sortOrder ?? "desc",
    page: params.page ?? 1,
    page_size: params.pageSize ?? 25,
  });
  return getJson<PricesResponse>(`/v1/prices${qs}`, signal);
}
