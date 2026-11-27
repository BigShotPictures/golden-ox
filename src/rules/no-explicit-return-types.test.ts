import assert from "node:assert/strict";
import { test } from "node:test";

import { lint, lintBatch } from "./lint.test-utils.ts";

const rule = "no-explicit-return-types";

const annotated = [
  "function count(): number { return 1; }",
  "function count(obj: { count: number }): number { return obj.count; }",
  "const count = function (): number { return 1; };",
  "const count = (): number => 1;",
  "const count = (): number => { return 1; };",
  "async function count(): Promise<number> { return 1; }",
  "function* count(): Generator<number> { yield 1; }",
  "const counter = { count(): number { return 1; } };",
  "class Counter { count(): number { return 1; } }",
  "class Counter { get count(): number { return 1; } }",
  "export default function count(): number { return 1; }",
  "const items = [1].map((n): number => n + 1);",
  "Schema.suspend((value: number): number => value);",
];

for (const [code, result] of lintBatch(annotated, true, rule)) {
  test(`reports implemented return annotations without autofixing: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
    assert.equal(result.output.match(/Remove the explicit return type/gu)?.length, 1);
    assert.equal(result.code, code);
  });
}

const allowed = [
  "function isString(value: unknown): value is string { return typeof value === 'string'; }",
  "function assertString(value: unknown): asserts value is string { if (typeof value !== 'string') throw Error(); }",
  "function fail(): never { throw new Error(); }",
  "const fail = (): never => { throw new Error(); };",
  "function count() { return 1; }",
  "const count = function () { return 1; };",
  "const count = () => 1;",
  "const count: () => number = () => 1;",
  "const count = () => 1 satisfies number;",
  "declare function count(): number;",
  "function count(value: string): string; function count(value: number): number; function count(value: string | number) { return value; }",
  "abstract class Counter { abstract count(): number; }",
  "interface Counter { count(): number; }",
  "type Counter = () => number;",
  "class Counter { constructor() {} }",
  "function fact(n: number): number { return n <= 1 ? 1 : n * fact(n - 1); }",
  "const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));",
  "const walk = Effect.fn('walk')(function* (n: number): Effect.fn.Return<number> { if (n <= 0) return 0; return 1 + (yield* walk(n - 1)); });",
  "class Walker { walk(n: number): number { return n <= 0 ? 0 : 1 + this.walk(n - 1); } }",
  "class Walker { static walk(n: number): number { return n <= 0 ? 0 : 1 + Walker.walk(n - 1); } }",
  "const Node = Schema.Struct({ children: Schema.Array(Schema.suspend((): Schema.Codec<Node> => Node)) });",
  "class Category extends Schema.Class<Category>('Category')({ children: Schema.Array(Schema.suspend((): Schema.Codec<Category> => Category)) }) {}",
  "const Node = z.object({ children: z.array(z.lazy((): z.ZodType<Node> => Node)) });",
];

for (const [code, result] of lintBatch(allowed, false, rule)) {
  test(`allows inferred returns and type-only signatures: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
  });
}

test("visits nested implementations independently", () => {
  const result = lint(
    "function outer(): number { const inner = (): number => 1; return inner(); }",
    false,
    rule,
  );

  assert.equal(result.status, 1, result.output);
  assert.equal(result.output.match(/Remove the explicit return type/gu)?.length, 2);
});
