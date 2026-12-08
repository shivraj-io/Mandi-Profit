import { MandiDashboard } from "@/components/MandiDashboard";
import type { FilterSelection } from "@/components/FilterBar";
import { fetchFilters, fetchPrices } from "@/lib/api";
import type { SortField, SortOrder } from "@/lib/types";

export const dynamic = "force-dynamic";

const DEFAULT_STATE = "Madhya Pradesh";

function firstParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

/**
 * Server Component entry page.
 * Pre-fetches `/v1/filters` and `/v1/prices` in parallel on the server so the first
 * HTML byte already contains live mandi rates (eliminating initial LCP waterfalls & CLS).
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const initialSelection: FilterSelection = {
    state: firstParam(sp.state) || DEFAULT_STATE,
    district: firstParam(sp.district),
    commodity: firstParam(sp.commodity),
    variety: firstParam(sp.variety),
    grade: firstParam(sp.grade),
    arrivalDate: firstParam(sp.arrival_date),
    sortBy: (firstParam(sp.sort_by) as SortField) || "modal_price",
    sortOrder: (firstParam(sp.sort_order) as SortOrder) || "desc",
  };

  // Short timeout ensures SSR falls back gracefully to client fetch if API is offline
  const timeoutSignal = AbortSignal.timeout(3500);
  const [filtersResult, pricesResult] = await Promise.allSettled([
    fetchFilters(
      {
        state: initialSelection.state || undefined,
        district: initialSelection.district || undefined,
        commodity: initialSelection.commodity || undefined,
      },
      timeoutSignal,
    ),
    fetchPrices(
      {
        state: initialSelection.state || undefined,
        district: initialSelection.district || undefined,
        commodity: initialSelection.commodity || undefined,
        variety: initialSelection.variety || undefined,
        grade: initialSelection.grade || undefined,
        arrivalDate: initialSelection.arrivalDate || undefined,
        sortBy: initialSelection.sortBy,
        sortOrder: initialSelection.sortOrder,
        page: 1,
        pageSize: 25,
      },
      timeoutSignal,
    ),
  ]);

  const initialFilters = filtersResult.status === "fulfilled" ? filtersResult.value : null;
  const initialPrices = pricesResult.status === "fulfilled" ? pricesResult.value : null;

  return (
    <MandiDashboard
      initialSelection={initialSelection}
      initialFilters={initialFilters}
      initialPrices={initialPrices}
    />
  );
}
