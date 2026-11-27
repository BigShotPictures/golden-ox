import { expect, test } from "vitest";

test("checks readiness", { retry: 2 }, () => {
  expect(document.readyState).toBe("complete");
});
