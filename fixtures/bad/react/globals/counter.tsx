let renderCount = 0;

export function Counter() {
  renderCount += 1;

  return <span>{renderCount}</span>;
}
