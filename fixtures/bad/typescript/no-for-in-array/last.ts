export function lastName(names: Array<string>) {
  let last: string | undefined;
  for (const index in names) {
    last = names[index];
  }
  return last;
}
