export function isReady(check: () => Promise<boolean>) {
  if (check()) {
    return true;
  }
  return false;
}
