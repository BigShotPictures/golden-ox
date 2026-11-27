"use client";

import type { ReactNode } from "react";
import { createContext, useMemo, useState } from "react";

/** The current color scheme. */
export const ThemeContext = createContext({ dark: false, toggle: () => {} });

/** Provides the color scheme to client components. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false);
  const value = useMemo(() => ({ dark, toggle: () => setDark((current) => !current) }), [dark]);

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
