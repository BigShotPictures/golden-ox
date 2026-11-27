export function total(prices: number[]) {
  function add(left: number, right: number) {
    return left + right;
  }

  return prices.reduce(add, 0);
}
