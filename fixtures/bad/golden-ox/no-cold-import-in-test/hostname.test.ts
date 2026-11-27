import { expect, test } from "vitest";

test("reads the hostname", async () => {
  const { hostname } = await import("node:os");

  expect(hostname()).not.toBe("");
});
