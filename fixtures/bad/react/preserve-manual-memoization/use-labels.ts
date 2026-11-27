import { useCallback, useId } from "react";

export function useLabels(label: string) {
  const labels: Array<string> = [];
  const id = useId();
  labels.push(`${id}: ${label}`);

  return useCallback(() => labels.slice(), [labels]);
}
