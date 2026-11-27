import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const directory = mkdtempSync(join(tmpdir(), "no-styling-class-assertion-"));
const rule = "no-styling-class-assertion";
const browserFixture = "fixture.browser.test.tsx";
const configuration = ruleConfiguration(directory, rule);
const oneAssertionAllowed = ruleConfiguration(directory, rule, { allow: { [`0/${browserFixture}`]: 1 } });

after(() => rmSync(directory, { recursive: true, force: true }));

const invalid = [
  'expect(el).toHaveClass("text-disabled-foreground");',
  'await expect.element(el).toHaveClass("bg-disabled", "text-disabled-foreground");',
  "expect(el).toHaveClass(/text-secondary-foreground/u);",
  'expect(el).not.toHaveClass("bg-component");',
  'expect(el).toHaveClass("bg-transparent");',
  `expect(el).toHaveClass(\`bg-(--\${color}-a3)\`);`,
  'expect(el).toHaveClass("opacity-0");',
  'expect(el).toHaveClass("invisible");',
  'expect(el).toHaveClass("hidden", "dark:block");',
  'expect(el).toHaveClass("dark:hidden");',
  'expect(el).toHaveClass("sr-only");',
  'expect(el).toHaveClass("flex text-danger-foreground");',
];

const valid = [
  'expect(el).toHaveClass("rounded-full");',
  'expect(el).toHaveClass("absolute", "int-btn-pill");',
  'expect(el).toHaveClass("overflow-hidden");',
  "expect(el).toHaveClass(expectedClass);",
  'expect(el).toHaveClass("text-sm");',
  'expect(el).toHaveAttribute("class", "opacity-0");',
  'expect(el).toHaveTextContent("hidden");',
];

for (const [code, result] of lintBatch(invalid, false, rule, configuration, browserFixture)) {
  test(`rejects the styling class assertion: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("Do not assert a styling class"), result.output);
  });
}

for (const [code, result] of lintBatch(valid, false, rule, configuration, browserFixture)) {
  test(`allows layout classes and other assertions: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

for (const [code, result] of lintBatch(invalid, false, rule, configuration, "fixture.test.tsx")) {
  test(`ignores files that are not browser tests: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

const countedCode = 'expect(el).toHaveClass("opacity-0");';

test("accepts the exact count and rejects additional assertions", () => {
  const exactCount = lint(countedCode, false, rule, oneAssertionAllowed, browserFixture);
  const exceededCount = lint(countedCode + countedCode, false, rule, oneAssertionAllowed, browserFixture);

  assert.equal(exactCount.status, 0);
  assert.equal(exceededCount.status, 1);
  assert.ok(exceededCount.output.includes("Do not assert a styling class"), exceededCount.output);
});

test("requires deleting a stale allowlist entry", () => {
  const staleCount = lint('expect(el).toHaveClass("rounded-full");', false, rule, oneAssertionAllowed, browserFixture);

  assert.equal(staleCount.status, 1);
  assert.ok(staleCount.output.includes("This file now has 0"), staleCount.output);
});
