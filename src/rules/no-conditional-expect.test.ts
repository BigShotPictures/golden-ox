import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const rule = "no-conditional-expect";
const directory = mkdtempSync(join(tmpdir(), "no-conditional-expect-"));
const fixture = "fixture.test.ts";
const allowed = ruleConfiguration(directory, rule, { allow: { [`0/${fixture}`]: 1 } });

after(() => rmSync(directory, { recursive: true, force: true }));

const invalid = [
  "import {test, expect} from 'bun:test'; test('x', () => { if (ready) expect(value).toBe(1); });",
  "test('x', () => { const fake = () => { if (ready) expect(value).not.toBe(0); }; });",
  "test('x', () => { const fake = function() { switch(kind) { case 1: expect(value).resolves.toBe(1); } }; });",
  "test('x', () => { const fake = { run() { ready ? expect.soft(value).toBe(1) : work(); } }; });",
  "it('x', () => { ready && expect.element(el).toBeVisible(); });",
  "it('x', () => { ready || expect.poll(() => value).toBe(1); });",
  "it('x', () => { ready ?? expect(value).toBe(1); });",
  "test('x', () => { try { work(); } catch { expect(value).toBe(1); } });",
  "test.for([true])('x', flag => { function fake() { if (flag) expect(value).toBe(1); } });",
  "test('x', () => { if (ready) { const fake = () => expect(value).toBe(1); } });",
];

const valid = [
  "test('x', () => { expect(value).toBe(1); });",
  "function helper() { if (ready) expect(value).toBe(1); } test('x', helper);",
  "const helper = () => { if (ready) expect(value).toBe(1); }; test('x', () => helper());",
  "if (ready) test('x', () => { expect(value).toBe(1); });",
  "describe('x', () => { if (ready) expect(value).toBe(1); });",
  "test('x', () => { if (ready) expect.assertions(1); expect(value).toBe(1); });",
  "test('x', () => { expect(value).toBe(ready ? 1 : 2); });",
  "test('x', () => { if (expect(value).toBe(1)) work(); });",
  "test('x', () => { expect(value).toBe(1) && work(); });",
  "test('x', () => { try { expect(value).toBe(1); } catch { work(); } });",
];

for (const [code, result] of lintBatch(invalid, false, rule, undefined, fixture)) {
  test(`rejects the prohibited assertion shape: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("An expect inside a branch of a fake"), result.output);
  });
}

for (const [code, result] of lintBatch(valid, false, rule, undefined, fixture)) {
  test(`allows independent expectations and out-of-scope code: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
  });
}

test("accepts the exact count and rejects additional assertions", () => {
  const code = "test('x', () => { if (ready) expect(value).toBe(1); });";
  const exactCount = lint(code, false, rule, allowed, fixture);
  const exceededCount = lint(code + code, false, rule, allowed, fixture);

  assert.equal(exactCount.status, 0, exactCount.output);
  assert.equal(exceededCount.status, 1);
  assert.ok(exceededCount.output.includes("An expect inside a branch of a fake"), exceededCount.output);
});

test("requires deleting a stale allowlist entry", () => {
  const staleCount = lint("test('x', () => { expect(value).toBe(1); });", false, rule, allowed, fixture);
  assert.equal(staleCount.status, 1);
  assert.ok(staleCount.output.includes("This file now has 0"), staleCount.output);
});
