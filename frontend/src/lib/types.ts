/**
 * Shared TypeScript contracts mirroring FastAPI `/v1` JSON schemas.
 */

export interface FreshnessInfo {
  last_successful_sync_at: string | null;
  last_sync_status: string | null;
  is_stale: boolean;
  stale_reason: string | null;
  stale_threshold_hours: number;
}

export interface FiltersResponse {
  states: string[];
  districts: string[];
  commodities: string[];
  varieties: string[];
  grades: string[];
  arrival_dates: string[];
  latest_arrival_date: string | null;
  freshness: FreshnessInfo;
}

export interface MandiPriceItem {
  id: number;
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  raw_commodity: string;
  raw_variety: string;
  raw_grade: string;
  arrival_date: string;
  min_price: string;
  max_price: string;
  modal_price: string;
  price_unit: string;
  is_price_inconsistent: boolean;
  fetched_at: string;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export type SortField = "modal_price" | "min_price" | "max_price" | "market" | "arrival_date";
export type SortOrder = "asc" | "desc";

export interface AppliedPriceFilters {
  state: string | null;
  district: string | null;
  commodity: string | null;
  variety: string | null;
  grade: string | null;
  arrival_date: string | null;
  sort_by: SortField;
  sort_order: SortOrder;
}

export interface PricesResponse {
  items: MandiPriceItem[];
  pagination: PaginationMeta;
  applied_filters: AppliedPriceFilters;
  freshness: FreshnessInfo;
  price_unit: string;
  disclaimer: string;
}
