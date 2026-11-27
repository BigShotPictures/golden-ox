import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const rule = "no-flake-masking";
const directory = mkdtempSync(join(tmpdir(), "oxlint-flake-masking-"));
const slowTest = "src/slow/build.test.ts";
const configFile = "vitest.config.ts";
const allowed = ruleConfiguration(directory, rule, {
  allow: { [slowTest]: 1, [configFile]: 2 },
});

after(() => rmSync(directory, { recursive: true, force: true }));

const retries = [
  'test("loads", { retry: 2 }, async () => {});',
  'it("loads", { retry: 2 }, async () => {});',
  'describe("loader", { retry: 3 }, () => {});',
  'test.concurrent("loads", { retry: 1 }, async () => {});',
  'test.each([1, 2])("loads %i", { retry: 1 }, async () => {});',
  `test.each\`value\n\${1}\`("loads $value", { retry: 1 }, async () => {});`,
  `it.concurrent.each\`value\n\${1}\`("loads $value", async () => {}, { retry: 2 });`,
  `describe.each\`value\n\${1}\`("loader $value", { retry: 3 }, () => {});`,
  'test("loads", async () => {}, { retry: 2 });',
  "vi.setConfig({ retry: 2 });",
  "export default defineConfig({ test: { retry: 2 } });",
  "export default defineConfig({ test: { retry: process.env.CI ? 2 : 0 } });",
  "export default defineConfig({ test: { projects: [{ test: { name: 'node', retry: 1 } }] } });",
  'import { defineConfig } from "@playwright/test";\nexport default defineConfig({ retries: 2 });',
  'import { defineConfig } from "@playwright/test";\nexport default defineConfig({ projects: [{ name: "chromium", retries: 3 }] });',
  'import { test } from "@playwright/test";\ntest.describe.configure({ retries: 2 });',
  'import { jest } from "@jest/globals";\njest.retryTimes(3);',
  "jest.retryTimes(1);",
];

const timeouts = [
  'test("loads", async () => {}, 60_000);',
  'it("loads", async () => {}, 30000);',
  'test("loads", async () => {}, LONG_TIMEOUT);',
  'test("loads", async () => {}, 2 * 60_000);',
  'test("loads", { timeout: 60_000 }, async () => {});',
  'test("loads", async () => {}, { timeout: 60_000 });',
  'test.each([1])("loads %i", async () => {}, 20_000);',
  `test.each\`value\n\${1}\`("loads $value", async () => {}, 20_000);`,
  `it.each\`value\n\${1}\`("loads $value", { timeout: 20_000 }, async () => {});`,
  `describe.each\`value\n\${1}\`("loader $value", () => {}, { timeout: 20_000 });`,
  'test.skipIf(ci)("loads", async () => {}, 20_000);',
  'describe("loader", { timeout: 60_000 }, () => {});',
  'import { test } from "bun:test";\ntest("loads", async () => {}, 60_000);',
  'import { test as base } from "@playwright/test";\nconst test = base.extend({});\ntest("loads", async () => {}, 60_000);',
  'import { test } from "./fixtures";\ntest("loads", async () => {}, 60_000);',
  "vi.setConfig({ testTimeout: 45_000 });",
  "vi.setConfig({ hookTimeout: 45_000 });",
  "export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 60_000 } });",
  "export default defineConfig({ test: { testTimeout: 60000, hookTimeout: 60000 } });",
  "export default defineConfig({ test: { projects: [{ test: { name: 'e2e', testTimeout: 60_000 } }] } });",
];

const valid = [
  'test("loads", async () => {});',
  'test("loads", { tags: ["slow"] }, async () => {});',
  'test("loads", { concurrent: true }, function load() {});',
  'test.each([1, 2])("loads %i", async () => {});',
  `test.each\`value\n\${1}\`("loads $value", async () => {});`,
  `it.concurrent.each\`value\n\${1}\`("loads $value", { tags: ["slow"] }, async () => {});`,
  `test.each\`input\n\${{ retry: 2, timeout: 30_000 }}\`("loads $input", async () => {});`,
  "beforeAll(async () => { await server.listen(); }, 60_000);",
  "afterAll(() => server.close(), 30_000);",
  "await expect.poll(() => count(), { timeout: 5_000 }).toBe(1);",
  "await vi.waitFor(() => expect(count()).toBe(1), { timeout: 5_000 });",
  "const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });",
  "queue.retry({ delaySeconds: 30 });",
  "const policy = { retry: { maxAttempts: 1 } };",
  "vi.setConfig({ fakeTimers: { now: 0 } });",
  'function describe(value: string, suffix: string, options: { separator: string }) { return value + options.separator + suffix; }\nconst options = { separator: " " };\nexport const label = describe("first", "second", options);',
  'const suite = { add(name: string, input: string, expected: number) {} };\nsuite.add("parses dates", "2026-01-01", 3);',
  "const test = (name: string, input: string, at: Date) => name;\ntest('recording', 'r1', new Date());",
  'import { defineConfig } from "@playwright/test";\nexport default defineConfig({ retries: 0 });',
  "jest.retryTimes(0);",
  "export default defineConfig({ retries: 2 });",
  "const flaky = { describe: { configure() {} } };\nflaky.describe.configure({ retries: 2 });",
];

for (const [code, result] of lintBatch(retries, false, rule)) {
  test(`rejects test retries: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("Do not retry tests"), result.output);
  });
}

for (const [code, result] of lintBatch(timeouts, false, rule)) {
  test(`rejects timeout bumps: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("Do not raise a test's timeout"), result.output);
  });
}

for (const [code, result] of lintBatch(valid, false, rule)) {
  test(`accepts tests that do not mask flakes: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

for (const [code, result] of lintBatch(
  [
    'test("builds", async () => {}, 120_000);',
    'test("builds", { timeout: 120_000 }, async () => {});',
  ],
  false,
  rule,
  allowed,
  slowTest,
)) {
  test(`accepts timeouts in allowlisted files: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

test("accepts config timeouts in allowlisted files", () => {
  const result = lint(
    "export default defineConfig({ test: { testTimeout: 60_000, hookTimeout: 60_000 } });",
    false,
    rule,
    allowed,
    configFile,
  );
  assert.equal(result.status, 0);
});

test("still rejects retries in allowlisted files", () => {
  const result = lint('test("builds", { retry: 2 }, async () => {});', false, rule, allowed, slowTest);
  assert.equal(result.status, 1);
  assert.ok(result.output.includes("Do not retry tests"), result.output);
});

test("rejects timeouts outside the allowlist", () => {
  const result = lint('test("builds", async () => {}, 120_000);', false, rule, allowed, "src/fast/build.test.ts");
  assert.equal(result.status, 1);
});

test("rejects allowlisted files without timeouts", () => {
  const result = lint('test("builds", async () => {});', false, rule, allowed, slowTest);
  assert.equal(result.status, 1);
  assert.ok(result.output.includes("lower its no-flake-masking allowlist entry"), result.output);
});

test("rejects timeouts beyond the allowlisted count", () => {
  const result = lint(
    'test("builds", async () => {}, 120_000);\ntest("links", async () => {}, 120_000);',
    false,
    rule,
    allowed,
    slowTest,
  );
  assert.equal(result.status, 1);
  assert.ok(result.output.includes("Do not raise a test's timeout"), result.output);
});
