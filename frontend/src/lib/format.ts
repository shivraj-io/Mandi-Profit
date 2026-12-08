/**
 * Reusable formatting utilities.
 * `Intl.NumberFormat` and `Intl.DateTimeFormat` instances are created once at module
 * load time instead of per-row so large rate tables render with zero GC churn.
 */

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const SYNC_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata",
});

/** Format numeric/string decimal price using Indian comma grouping (e.g., `7,355`). */
export function formatInrPrice(rawPrice: string | number): string {
  const numeric = typeof rawPrice === "number" ? rawPrice : Number(rawPrice);
  if (!Number.isFinite(numeric)) {
    return String(rawPrice);
  }
  return `₹${INR_FORMATTER.format(numeric)}`;
}

/** Format ISO `YYYY-MM-DD` arrival date into `08 Dec 2026`. */
export function formatArrivalDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return DATE_FORMATTER.format(parsed);
}

/** Format UTC sync timestamp into readable IST time (`08 Dec 2026, 03:30 pm IST`). */
export function formatSyncTimestamp(isoTimestamp: string | null): string {
  if (!isoTimestamp) {
    return "Not synced yet";
  }
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp;
  }
  return `${SYNC_TIME_FORMATTER.format(parsed)} IST`;
}

const GRADE_DISPLAY_LABELS: Record<string, string> = {
  faq: "Standard",
  "non-faq": "Mixed",
  local: "Local",
  unspecified: "Not Specified",
};

const VARIETY_DISPLAY_LABELS: Record<string, string> = {
  other: "Other (General)",
  unspecified: "Not Specified",
};

/** Translate technical AGMARKNET grade codes into plain farmer-friendly labels. */
export function formatGradeLabel(rawGrade: string): string {
  const key = rawGrade.trim().toLowerCase();
  return GRADE_DISPLAY_LABELS[key] ?? rawGrade;
}

/** Clarify generic AGMARKNET variety placeholders without changing filter query values. */
export function formatVarietyLabel(rawVariety: string): string {
  const key = rawVariety.trim().toLowerCase();
  return VARIETY_DISPLAY_LABELS[key] ?? rawVariety;
}
