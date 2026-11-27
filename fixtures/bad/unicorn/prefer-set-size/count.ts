export function countDistinct(tags: string[]) {
  return [...new Set(tags)].length;
}
