export function merge(labels: Record<string, string>[]) {
  return labels.reduce((merged, label) => Object.assign({}, merged, label), {});
}
