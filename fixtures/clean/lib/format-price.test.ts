import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPrice } from "./format-price.ts";

void test("formats cents as dollars", () => {
  assert.equal(formatPrice(1999), "$19.99");
});
