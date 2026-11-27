import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";

import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-elapsed-time-bound";
const filename = "fixture.test.js";
const elapsed = [{ messageId: "elapsed" }];

const bodies = [
  "expect(Date.now() - started).toBeLessThan(1500);",
  "expect(performance.now() - started).toBeLessThanOrEqual(1500);",
  "const elapsed = Date.now() - started; expect(elapsed).toBeLessThan(1500);",
  "const elapsed = performance.now() - started; expect(elapsed).not.toBeGreaterThan(1500);",
  "expect(started - Date.now()).not.toBeGreaterThanOrEqual(0);",
];

const valid = [
  "test('delay', () => { expect(Date.now() - started).toBeGreaterThan(10); });",
  "test('delay', () => { expect(Date.now() - started).toBeGreaterThanOrEqual(10); });",
  "test('delay', () => { expect(Date.now() - started).not.toBeLessThan(10); });",
  "test('size', () => { expect(total - used).toBeLessThan(10); });",
  "test('clock', () => { vi.useFakeTimers(); expect(Date.now() - started).toBeLessThan(10); });",
  "beforeEach(() => vi.useFakeTimers()); test('clock', () => { expect(Date.now() - started).toBeLessThan(10); });",
  "describe('clock', () => { beforeEach(() => vi.useFakeTimers()); test('x', () => { expect(Date.now() - started).toBeLessThan(10); }); });",
  "const elapsed = Date.now() - started; test('x', () => { expect(elapsed).toBeLessThan(10); });",
  "test('scope', () => { const elapsed = Date.now() - started; { const elapsed = 1; expect(elapsed).toBeLessThan(10); } });",
];

new RuleTester().run(rule, plugin.rules[rule], {
  valid: [
    ...valid.map((code) => ({ code, filename })),
    {
      name: "ignores production files",
      code: "expect(Date.now() - started).toBeLessThan(10);",
      filename: "fixture.js",
    },
  ],
  invalid: [
    ...bodies.map((body) => ({
      code: `test('deadline', () => { ${body} });`,
      filename,
      errors: elapsed,
    })),
    {
      name: "a sibling fake-clock test does not hide a real-clock bound",
      code: "test('fake', () => { vi.useFakeTimers(); }); test('real', () => { expect(Date.now() - started).toBeLessThan(10); });",
      filename,
      errors: elapsed,
    },
  ],
});
