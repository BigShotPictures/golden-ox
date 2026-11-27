export function copyResult(load: () => Promise<{ name: string }>) {
  return { ...load() };
}
