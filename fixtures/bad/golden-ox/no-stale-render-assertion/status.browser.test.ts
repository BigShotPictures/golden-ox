import { expect, test } from "vitest";

declare const cache: { status: string };
declare const hook: { result: { current: string } };

test("renders the loaded status", async () => {
  await expect.poll(() => cache.status).toBe("ready");

  expect(hook.result.current).toBe("ready");
});
