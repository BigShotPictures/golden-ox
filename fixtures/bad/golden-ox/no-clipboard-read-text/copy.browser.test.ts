import { expect, test } from "vitest";

test("copies the reference", async () => {
  await expect(navigator.clipboard.readText()).resolves.toBe("s_1");
});
