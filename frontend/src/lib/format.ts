/**
 * Reusable formatting utilities with bilingual Hindi/English support.
 * `Intl.NumberFormat` and `Intl.DateTimeFormat` instances are cached once at module
 * load time so large rate tables render with zero GC churn.
 */

import {
  CROP_HI_LABELS,
  DISTRICT_HI_LABELS,
  MARKET_HI_BASE_LABELS,
  STATE_HI_LABELS,
  VARIETY_HI_LABELS,
} from "./hi_labels";
import type { Language } from "./i18n";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

const DATE_FORMATTERS: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  hi: new Intl.DateTimeFormat("hi-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
};

const SYNC_TIME_FORMATTERS: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }),
  hi: new Intl.DateTimeFormat("hi-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }),
};

/** Format numeric/string decimal price using Indian comma grouping (e.g., `₹7,355`). */
export function formatInrPrice(rawPrice: string | number): string {
  const numeric = typeof rawPrice === "number" ? rawPrice : Number(rawPrice);
  if (!Number.isFinite(numeric)) {
    return String(rawPrice);
  }
  return `₹${INR_FORMATTER.format(numeric)}`;
}

/** Format ISO `YYYY-MM-DD` arrival date into localized short date. */
export function formatArrivalDate(isoDate: string, lang: Language = "en"): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return DATE_FORMATTERS[lang].format(parsed);
}

/** Format UTC sync timestamp into readable IST time. */
export function formatSyncTimestamp(
  isoTimestamp: string | null,
  lang: Language = "en",
  fallbackLabel = "Not synced yet",
): string {
  if (!isoTimestamp) {
    return fallbackLabel;
  }
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp;
  }
  return `${SYNC_TIME_FORMATTERS[lang].format(parsed)} IST`;
}

const GRADE_DISPLAY_LABELS: Record<Language, Record<string, string>> = {
  en: {
    faq: "Standard",
    "non-faq": "Mixed",
    local: "Local",
    large: "Large",
    medium: "Medium",
    small: "Small",
    "grade a": "Grade A",
    "grade b": "Grade B",
    "grade c": "Grade C",
    "grade range-1": "Grade Range-1",
    "grade range-2": "Grade Range-2",
    unspecified: "Not Specified",
  },
  hi: {
    faq: "स्टैंडर्ड",
    "non-faq": "मिक्स्ड",
    local: "लोकल",
    large: "बड़ा",
    medium: "मध्यम",
    small: "छोटा",
    "grade a": "ग्रेड A",
    "grade b": "ग्रेड B",
    "grade c": "ग्रेड C",
    "grade range-1": "ग्रेड रेंज-1",
    "grade range-2": "ग्रेड रेंज-2",
    unspecified: "निर्दिष्ट नहीं",
  },
};

const VARIETY_EN_LABELS: Record<string, string> = {
  other: "Other (General)",
  unspecified: "Not Specified",
};

/** Translate technical AGMARKNET grade codes into Standard / Mixed / localized labels. */
export function formatGradeLabel(rawGrade: string, lang: Language = "en"): string {
  const key = rawGrade.trim().toLowerCase();
  return GRADE_DISPLAY_LABELS[lang][key] ?? rawGrade;
}

/** Format variety option/display string in Hindi or English. */
export function formatVarietyLabel(rawVariety: string, lang: Language = "en"): string {
  const key = rawVariety.trim().toLowerCase();
  if (lang === "en") {
    return VARIETY_EN_LABELS[key] ?? rawVariety;
  }
  return VARIETY_HI_LABELS[key] ?? rawVariety;
}

/** Format state display string in Hindi or English. */
export function formatStateLabel(rawState: string, lang: Language = "en"): string {
  if (lang === "en") return rawState;
  return STATE_HI_LABELS[rawState.trim().toLowerCase()] ?? rawState;
}

/** Format district display string in Hindi or English. */
export function formatDistrictLabel(rawDistrict: string, lang: Language = "en"): string {
  if (lang === "en") return rawDistrict;
  return DISTRICT_HI_LABELS[rawDistrict.trim().toLowerCase()] ?? rawDistrict;
}

/** Format crop display string in Hindi or English. */
export function formatCropLabel(rawCrop: string, lang: Language = "en"): string {
  if (lang === "en") return rawCrop;
  return CROP_HI_LABELS[rawCrop.trim().toLowerCase()] ?? rawCrop;
}

const _MARKET_APMC_RE = /\s+APMC$/i;
const _MARKET_FV_RE = /\s*\(F&V\)$/i;

/**
 * Format AGMARKNET market names without the technical `APMC` suffix:
 * - English: `Nagda APMC` -> `Nagda`, `Nagda(F&V) APMC` -> `Nagda (F&V)`
 * - Hindi:   `Nagda APMC` -> `नागदा मंडी`, `Nagda(F&V) APMC` -> `नागदा (फल एवं सब्ज़ी) मंडी`
 */
export function formatMarketLabel(rawMarket: string, lang: Language = "en"): string {
  const trimmed = rawMarket.trim();
  const hasApmc = _MARKET_APMC_RE.test(trimmed);
  const withoutApmc = trimmed.replace(_MARKET_APMC_RE, "").trim();

  if (lang === "en") {
    return withoutApmc.replace(_MARKET_FV_RE, " (F&V)").trim();
  }

  const fullLookup = MARKET_HI_BASE_LABELS[trimmed.toLowerCase()];
  if (fullLookup) return fullLookup;

  const hasFv = _MARKET_FV_RE.test(withoutApmc);
  const base = withoutApmc.replace(_MARKET_FV_RE, "").trim();
  const key = base.toLowerCase();
  const hindiBase = MARKET_HI_BASE_LABELS[key] ?? DISTRICT_HI_LABELS[key] ?? base;
  const fvSuffix = hasFv ? " (फल एवं सब्ज़ी)" : "";
  const mandiSuffix = hasApmc ? " मंडी" : "";
  return `${hindiBase}${fvSuffix}${mandiSuffix}`;
}
