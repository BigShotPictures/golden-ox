import { expect, test } from "vitest";

test("marks the page ready", () => {
  expect.poll(() => document.body.dataset.status).toBe("ready");
});
