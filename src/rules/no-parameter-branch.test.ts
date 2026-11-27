import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const directory = mkdtempSync(join(tmpdir(), "no-parameter-branch-"));
const rule = "no-parameter-branch";
const filename = "fixture.test.ts";

after(() => rmSync(directory, { recursive: true, force: true }));

const invalid = [
  "test.each([true])('x', flag => { expect(value).toBe(flag ? 1 : 2); });",
  "it.for([true])('x', ({flag}) => { expect(flag ? 1 : 2).not.toBe(0); });",
  "test.each([[true]])('x', ([flag]) => { expect(value).resolves.toEqual(flag ? a : b); });",
  "describe.each([true])('group', flag => { test('x', () => { expect.element(el).not.toHaveTextContent(flag ? 'a' : 'b'); }); });",
  "test.each([true])('x', flag => { expect.poll(() => { if (flag) return 1; return 2; }).toBe(1); });",
  "test.each([true])('x', flag => { expect((() => { switch(flag) { case true: return 1; default: return 2; } })()).toBe(1); });",
  "test.concurrent.each([true])('x', function(flag = true) { expect(value).rejects.toEqual(flag ? a : b); });",
  `test.each\`flag\n\${true}\`('x', ({flag}) => { expect.soft(value).toBe(flag ? 1 : 2); });`,
];

const valid = [
  "test.each([{expected: 1}])('x', ({expected}) => { expect(value).toBe(expected); });",
  "test.each([true])('x', flag => { const value = flag ? 1 : 2; expect(value).toBe(1); });",
  "test.each([true])('x', flag => { if (flag) setup(); expect(value).toBe(1); });",
  "test.each([true])('x', flag => { const fake = (flag) => expect(value).toBe(flag ? 1 : 2); });",
  "test.each([true])('x', flag => { expect(value).toBe(other ? 1 : 2); });",
  "test.each([true])('x', flag => { expect(value).toBe(object.flag ? 1 : 2); });",
  "test('x', flag => { expect(value).toBe(flag ? 1 : 2); });",
  "describe.each([true])('x', flag => { expect(value).toBe(flag ? 1 : 2); });",
  "test.each([true])('x', flag => { expect.assertions(flag ? 1 : 2); });",
];

for (const [code, result] of lintBatch(invalid, false, rule, undefined, filename)) {
  test(`rejects the prohibited assertion shape: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.match(result.output, /The expected value for a case belongs/u);
  });
}

for (const [code, result] of lintBatch(valid, false, rule, undefined, filename)) {
  test(`allows independent expectations and out-of-scope code: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

const countedCode = "test.each([true])('x', flag => { expect(value).toBe(flag ? 1 : 2); });";
const configuration = ruleConfiguration(directory, rule, { allow: { [`0/${filename}`]: 1 } });

test("accepts the exact count and rejects additional assertions", () => {
  const exactCount = lint(countedCode, false, rule, configuration, filename);
  const exceededCount = lint(countedCode + countedCode, false, rule, configuration, filename);

  assert.equal(exactCount.status, 0);
  assert.equal(exceededCount.status, 1);
  assert.match(exceededCount.output, /The expected value for a case belongs/u);
});

test("requires deleting a stale allowlist entry", () => {
  const staleCount = lint("test('x', () => { expect(value).toBe(1); });", false, rule, configuration, filename);

  assert.equal(staleCount.status, 1);
  assert.match(staleCount.output, /This file now has 0/u);
});
