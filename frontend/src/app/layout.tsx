import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MandiProfit — Mandi Crop Rate Comparison",
  description:
    "Compare the latest reported crop prices across mandis in Ujjain and Madhya Pradesh without signing in.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-emerald-200 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
