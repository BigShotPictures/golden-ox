import { useEffect, useState } from "react";

export function Counter({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  return <span>{count}</span>;
}
