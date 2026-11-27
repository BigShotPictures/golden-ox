import { expect, test } from "vitest";

const signal = AbortSignal.timeout(1000);

test("starts with an active request signal", () => {
  expect(signal.aborted).toBe(false);
});
