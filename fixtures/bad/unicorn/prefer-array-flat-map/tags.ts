export function collectTags(items: { tags: string[] }[]) {
  return items.map((item) => item.tags).flat();
}
