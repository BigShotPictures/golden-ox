export function loadWithFallback(load: () => Promise<string>) {
  return load().catch((error: Error) => error.message);
}
