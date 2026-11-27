import { createContext, type ReactNode } from "react";

const Theme = createContext({ dark: false });

export const ThemeProvider = ({ children }: { children: ReactNode }) => (
  <Theme.Provider value={{ dark: true }}>{children}</Theme.Provider>
);
