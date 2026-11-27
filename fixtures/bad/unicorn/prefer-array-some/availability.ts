export function hasStock(quantities: number[]) {
  return quantities.filter((quantity) => quantity > 0).length > 0;
}
