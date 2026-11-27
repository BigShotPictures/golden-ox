export function getHandler(target: { handle(): void }) {
  return target.handle;
}
