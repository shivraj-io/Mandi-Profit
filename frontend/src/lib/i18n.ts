/**
 * Lightweight bilingual dictionary (Hindi + English) for MandiProfit UI.
 * Keeping all UI copy in one typed dictionary avoids scattered ternaries
 * and guarantees type-safe parity between English and Hindi views.
 */

export type Language = "hi" | "en";

export interface Translations {
  brandTag: string;
  title: string;
  subtitle: string;
  languageLabel: string;
  loadingRates: string;
  showingPrefix: string;
  showingMiddle: string;
  showingSuffix: string;
  errorFilters: string;
  errorPrices: string;
  paginationPrev: string;
  paginationNext: string;
  paginationPage: string;
  paginationOf: string;
  disclaimerFallback: string;
  sourceFooter: string;
  snapshot: {
    highestCommon: string;
    lowestCommon: string;
    listedCount: string;
    marketsUnit: string;
  };
  freshness: {
    ariaLabel: string;
    lastSync: string;
    notSyncedYet: string;
    reportingDate: string;
    unitLabel: string;
    staleTitle: string;
    staleFallback: string;
  };
  filters: {
    ariaLabel: string;
    sectionTitle: string;
    quickCrops: string;
    state: string;
    district: string;
    allDistricts: string;
    crop: string;
    allCrops: string;
    variety: string;
    allVarieties: string;
    grade: string;
    allGrades: string;
    arrivalDate: string;
    latestDate: string;
    sortBy: string;
    sortModalDesc: string;
    sortModalAsc: string;
    sortMaxDesc: string;
    sortMarketAsc: string;
    searchBtn: string;
    searchingBtn: string;
    pendingHint: string;
    reset: string;
  };
  results: {
    mandi: string;
    crop: string;
    variety: string;
    grade: string;
    min: string;
    max: string;
    modal: string;
    modalCardLabel: string;
    perQuintal: string;
    topRateTag: string;
    priceSpread: string;
    arrivalDate: string;
    verifyRangeBadge: string;
    checkBadge: string;
    checkTooltip: string;
  };
  empty: {
    title: string;
    description: string;
    clearOptional: string;
    resetAll: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brandTag: "MandiProfit · Rate Discovery",
    title: "Compare Daily Mandi Crop Rates",
    subtitle:
      "Select your state, district, and crop to compare reported mandi prices side by side. No account needed.",
    languageLabel: "Language",
    loadingRates: "Loading mandi rates...",
    showingPrefix: "Showing",
    showingMiddle: "of",
    showingSuffix: "mandi records",
    errorFilters: "Unable to load mandi filter options. Please check API connectivity.",
    errorPrices: "Unable to load mandi rates right now. Please try again.",
    paginationPrev: "Previous",
    paginationNext: "Next",
    paginationPage: "Page",
    paginationOf: "of",
    disclaimerFallback:
      "Modal prices are reported mandi rates, not guaranteed sale rates. Confirm official price units (expected INR/quintal) before publication.",
    sourceFooter: "Source: AGMARKNET / Data.gov.in · Scope: Rate discovery and comparison only.",
    snapshot: {
      highestCommon: "Highest Common Price",
      lowestCommon: "Lowest Common Price",
      listedCount: "Results on This Page",
      marketsUnit: "mandi entries",
    },
    freshness: {
      ariaLabel: "Data freshness status",
      lastSync: "Last sync:",
      notSyncedYet: "Not synced yet",
      reportingDate: "Reporting date:",
      unitLabel: "Unit: {unit} (reported rate)",
      staleTitle: "Showing cached mandi rates (may be outdated)",
      staleFallback:
        "Latest market refresh is delayed. Check each mandi's arrival date before deciding.",
    },
    filters: {
      ariaLabel: "Filter mandi prices",
      sectionTitle: "Find & Compare Rates",
      quickCrops: "Popular Crops",
      state: "State",
      district: "District",
      allDistricts: "All Districts",
      crop: "Crop",
      allCrops: "All Crops",
      variety: "Variety (Optional)",
      allVarieties: "All Varieties",
      grade: "Grade (Optional)",
      allGrades: "All Grades",
      arrivalDate: "Arrival Date",
      latestDate: "Latest Available Date",
      sortBy: "Sort By",
      sortModalDesc: "Common Price: Highest First",
      sortModalAsc: "Common Price: Lowest First",
      sortMaxDesc: "Max Price: Highest First",
      sortMarketAsc: "Mandi Name: A to Z",
      searchBtn: "Search Rates",
      searchingBtn: "Searching...",
      pendingHint: "Click Search Rates to apply your selected filters.",
      reset: "Reset Filters",
    },
    results: {
      mandi: "Mandi",
      crop: "Crop",
      variety: "Variety",
      grade: "Grade",
      min: "Min",
      max: "Max",
      modal: "Common Price",
      modalCardLabel: "Common Price",
      perQuintal: "per quintal",
      topRateTag: "Highest",
      priceSpread: "Day's Range",
      arrivalDate: "Arrival Date",
      verifyRangeBadge: "Verify source range",
      checkBadge: "Check",
      checkTooltip: "Upstream min/modal/max range failed consistency check",
    },
    empty: {
      title: "No mandi rates matched this filter",
      description:
        "Either no mandis reported this crop/variety/grade combination on the selected date, or data for this region has not been synced yet.",
      clearOptional: "Clear Variety, Grade & Date",
      resetAll: "Reset All Filters",
    },
  },
  hi: {
    brandTag: "मंडी प्रॉफिट · लाइव मंडी भाव",
    title: "रोज़ाना मंडी फसल भाव की तुलना करें",
    subtitle:
      "अपना राज्य, जिला और फसल चुनें और अलग-अलग मंडियों के ताज़ा भाव देखें। किसी लॉगिन की ज़रूरत नहीं।",
    languageLabel: "भाषा",
    loadingRates: "मंडी भाव लोड हो रहे हैं...",
    showingPrefix: "कुल",
    showingMiddle: "में से",
    showingSuffix: "मंडी भाव दिख रहे हैं",
    errorFilters: "फ़िल्टर विकल्प लोड नहीं हो पाए। कृपया सर्वर कनेक्शन जांचें।",
    errorPrices: "अभी मंडी भाव लोड नहीं हो पा रहे हैं। कृपया दोबारा प्रयास करें।",
    paginationPrev: "पिछला",
    paginationNext: "अगला",
    paginationPage: "पेज",
    paginationOf: "/",
    disclaimerFallback:
      "मुख्य भाव मंडी में दर्ज सामान्य दरें हैं, ये बिक्री की पक्की गारंटी नहीं हैं। कृपया भाव की इकाई (INR/क्विंटल) की पुष्टि अवश्य करें।",
    sourceFooter: "स्रोत: AGMARKNET / Data.gov.in · केवल मंडी भाव देखने और तुलना के लिए।",
    snapshot: {
      highestCommon: "सबसे ज़्यादा मुख्य भाव",
      lowestCommon: "सबसे कम मुख्य भाव",
      listedCount: "इस पेज पर मंडी भाव",
      marketsUnit: "मंडी प्रविष्टियाँ",
    },
    freshness: {
      ariaLabel: "डेटा अपडेट की स्थिति",
      lastSync: "अंतिम अपडेट:",
      notSyncedYet: "अभी अपडेट नहीं हुआ",
      reportingDate: "भाव की तारीख:",
      unitLabel: "इकाई: {unit} (दर्ज भाव)",
      staleTitle: "पुराने सेव किए गए मंडी भाव दिखाए जा रहे हैं",
      staleFallback:
        "ताज़ा डेटा अपडेट होने में देरी हुई है। निर्णय लेने से पहले मंडी की तारीख ज़रूर देखें।",
    },
    filters: {
      ariaLabel: "मंडी भाव फ़िल्टर करें",
      sectionTitle: "मंडी और फसल चुनें",
      quickCrops: "प्रमुख फसलें",
      state: "राज्य",
      district: "जिला",
      allDistricts: "सभी जिले",
      crop: "फसल",
      allCrops: "सभी फसलें",
      variety: "किस्म (वैकल्पिक)",
      allVarieties: "सभी किस्में",
      grade: "ग्रेड (वैकल्पिक)",
      allGrades: "सभी ग्रेड",
      arrivalDate: "तारीख",
      latestDate: "सबसे ताज़ा तारीख",
      sortBy: "क्रम चुनें",
      sortModalDesc: "मुख्य भाव: सबसे ज़्यादा पहले",
      sortModalAsc: "मुख्य भाव: सबसे कम पहले",
      sortMaxDesc: "अधिकतम भाव: सबसे ज़्यादा पहले",
      sortMarketAsc: "मंडी नाम: A से Z",
      searchBtn: "भाव देखें",
      searchingBtn: "खोज रहे हैं...",
      pendingHint: "चुने गए फ़िल्टर के अनुसार भाव देखने के लिए 'भाव देखें' दबाएं।",
      reset: "फ़िल्टर साफ़ करें",
    },
    results: {
      mandi: "मंडी",
      crop: "फसल",
      variety: "किस्म",
      grade: "ग्रेड",
      min: "न्यूनतम",
      max: "अधिकतम",
      modal: "मुख्य भाव",
      modalCardLabel: "मुख्य भाव",
      perQuintal: "प्रति क्विंटल",
      topRateTag: "शीर्ष भाव",
      priceSpread: "आज का दायरा",
      arrivalDate: "तारीख",
      verifyRangeBadge: "स्रोत भाव जांचें",
      checkBadge: "जांचें",
      checkTooltip: "स्रोत से आए न्यूनतम/मॉडल/अधिकतम भाव में अंतर पाया गया",
    },
    empty: {
      title: "इस फ़िल्टर के लिए कोई मंडी भाव नहीं मिला",
      description:
        "चुनी गई तारीख पर इस फसल/किस्म/ग्रेड का भाव दर्ज नहीं हुआ है, या इस क्षेत्र का डेटा अभी अपडेट नहीं हुआ है।",
      clearOptional: "किस्म, ग्रेड और तारीख हटाएं",
      resetAll: "सभी फ़िल्टर साफ़ करें",
    },
  },
};
