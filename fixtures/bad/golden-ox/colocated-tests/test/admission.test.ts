import { expect, test } from "vitest";
import { admit } from "../src/recovery/admission.ts";

test("permits admission", () => {
  expect(admit).toBe(true);
});
