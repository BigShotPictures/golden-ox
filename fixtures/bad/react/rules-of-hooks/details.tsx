import { useState } from "react";

export function Details({ enabled }: { enabled: boolean }) {
  if (!enabled) {
    return null;
  }

  const [open] = useState(false);

  return <details open={open} />;
}
