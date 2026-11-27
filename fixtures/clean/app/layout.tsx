import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { ThemeProvider } from "./theme-provider.tsx";

const inter = Inter({ subsets: ["latin"], display: "swap" });

/** Metadata for every page. */
export const metadata: Metadata = { title: "Shop" };

/** The root layout. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.className}>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
