import { expect, test } from "vitest";
import { deadline } from "./deadline.ts";

test("sets a shorter deadline", () => {
  deadline.milliseconds = 50;

  expect(deadline.milliseconds).toBe(50);
});
