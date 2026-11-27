export function options(verbose: boolean) {
  return { ...(verbose ? { level: "debug" } : {}) };
}
