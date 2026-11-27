import { useMemo } from "react";

export function UserName({ user }: { user: Promise<{ name: string }> }) {
  const name = useMemo(async () => (await user).name, [user]);

  return <span>{name}</span>;
}
