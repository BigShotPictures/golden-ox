import { expect, test } from "vitest";

test("parses within the deadline", () => {
  const started = Date.now();

  JSON.parse('{"ready": true}');

  expect(Date.now() - started).toBeLessThan(20);
});
