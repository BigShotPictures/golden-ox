export function labels(items: { enabled: boolean; label: string }[]) {
  return items.filter((item) => item.enabled).map((item) => item.label);
}
