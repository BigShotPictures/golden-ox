import assert from "node:assert/strict";
import { test } from "node:test";
import { value } from "../src/value.ts";

test("exports the default value", () => {
  assert.equal(value, 1);
});
