import { expect, test } from "vitest";

test("records one request", async () => {
  const requests: Request[] = [];
  queueMicrotask(() => requests.push(new Request("https://example.com")));

  await expect.poll(() => requests.length).toBe(1);
});
