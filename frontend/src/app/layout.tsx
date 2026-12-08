import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MandiProfit — मंडी फसल भाव | Mandi Crop Rates",
  description:
    "Compare daily reported mandi crop prices across Madhya Pradesh districts without signing in.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi">
      {/* suppressHydrationWarning prevents false hydration errors from browser extensions (e.g. ColorZilla adding cz-shortcut-listen) */}
      <body
        suppressHydrationWarning
        className="min-h-screen antialiased selection:bg-[#d8e8d9] selection:text-[#143519]"
      >
        {children}
      </body>
    </html>
  );
}
