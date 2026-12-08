import { Suspense } from "react";

import { MandiDashboard } from "@/components/MandiDashboard";

/**
 * Root entry page. Wraps `MandiDashboard` (which reads URL search params) in `<Suspense>`
 * as required by Next.js App Router static/dynamic pre-rendering rules.
 */
export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8 text-sm text-slate-600">
          Loading MandiProfit...
        </div>
      }
    >
      <MandiDashboard />
    </Suspense>
  );
}
