import { useRef } from "react";

export function Counter() {
  const count = useRef(0);

  return <span>{count.current}</span>;
}
