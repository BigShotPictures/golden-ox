import { useEffect } from "react";

export const useResize = (listener: () => void) => {
  useEffect(() => {
    window.addEventListener("resize", listener);
    return () => window.removeEventListener("resize", listener);
  });
};
