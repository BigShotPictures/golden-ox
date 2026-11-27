import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, test } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";
import { lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-cold-import-in-test";
const tester = new RuleTester({ languageOptions: { sourceType: "module" } });
const directory = mkdtempSync(join(tmpdir(), rule));

after(() => rmSync(directory, { recursive: true, force: true }));

const cold = [
  'test("x", async () => { await import("./instrumentation.js"); });',
  'test.each([1])("x", async () => { await Promise.all([1].map(async () => import("./server.js"))); });',
  'it("x", async () => { await import(`./client.js`); });',
  'async function load() { vi.resetModules(); return import("./instrumentation.js"); } test("x", async () => { await load(); });',
  'const load = async () => import("./instrumentation.js"); test("x", async () => { await load(); });',
  'async function boot() { return import("./a.js"); } async function load() { return boot(); } test("x", async () => { await load(); });',
  'test("x", async () => { await load(); }); async function load() { return import("./a.js"); }',
  'describe("d", () => { test("x", async () => { await import("./a.js"); }); });',
];

const coldHooks = [
  'beforeAll(async () => { await import("./instrumentation.js"); }); test("x", async () => { await import("./instrumentation.js"); });',
  'describe("d", () => { beforeAll(async () => { await import("./a.js"); }); test("x", async () => { await import("./a.js"); }); });',
  'test.beforeAll(async () => { await import("./a.js"); }); test("x", async () => { await import("./a.js"); });',
  'beforeEach(async () => { await import("./a.js"); }); test("x", () => { expect(1).toBe(1); });',
  'afterEach(async () => { await import("./a.js"); });',
  'test("x", async () => { onTestFinished(async () => { await import("./a.js"); }); });',
];

const warm = [
  'await import("./instrumentation.js"); test("x", async () => { await import("./instrumentation.js"); });',
  'import { register } from "./instrumentation.js"; test("x", async () => { await import("./instrumentation.js"); });',
  'import "./instrumentation"; test("x", async () => { await import("./instrumentation.js"); });',
  'async function load() { vi.resetModules(); return import("./a.js"); } beforeAll(async () => { await load(); }); test("x", async () => { await load(); });',
  'async function load() { return import("./a.js"); } await load(); test("x", async () => { await load(); });',
  'test("x", async ({ name }) => { await import(name); });',
  'async function load() { return import("./a.js"); } export const loaded = load;',
];

tester.run(rule, plugin.rules[rule], {
  valid: warm.map((code) => ({ name: `allows warm, hook and non-test imports: ${code}`, code })),
  invalid: [
    ...cold.map((code) => ({
      name: `reports a cold dynamic import only a test reaches: ${code}`,
      code,
      errors: [{ messageId: "cold" }],
    })),
    ...coldHooks.map((code) => ({
      name: `reports the first cold import a hook makes directly, under its own message: ${code}`,
      code,
      errors: [{ messageId: "coldHook" }],
    })),
    {
      name: "reports a hook's own cold import and a different one a test reaches",
      code: 'beforeAll(async () => { await import("./b.js"); }); test("x", async () => { await import("./a.js"); });',
      errors: [{ messageId: "coldHook" }, { messageId: "cold" }],
    },
  ],
});

test("enforces the exact allowlisted count", () => {
  const code = 'test("x", async () => { await import("./a.js"); });';
  const filename = "fixture.js";
  const config = ruleConfiguration(directory, rule, { allow: { [filename]: 1 } });
  const [[, exact], [, stale]] = lintBatch([code, ""], false, rule, config, filename);
  assert.deepEqual(JSON.parse(exact.output), []);
  assert.equal(stale.status, 1);
  const diagnostics: { message: string }[] = JSON.parse(stale.output);
  assert.equal(diagnostics.length, 1);
  assert.match(diagnostics[0].message, /This file now has 0 cold imports in tests/u);
});

const typeOnly = [
  'import type { Data } from "./a.js"; test("x", async () => { await import("./a.js"); });',
  'import { type Data } from "./a.js"; test("x", async () => { await import("./a.js"); });',
  'import { type Data, type Row } from "./a.js"; test("x", async () => { await import("./a.js"); });',
];

const withValues = [
  'import { type Data, load } from "./a.js"; test("x", async () => { await import("./a.js"); });',
  'import "./a.js"; test("x", async () => { await import("./a.js"); });',
];

for (const [code, result] of lintBatch(typeOnly, false, rule, undefined, "fixture.test.ts")) {
  test(`reports a load that only an erased type import precedes: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes(rule), result.output);
  });
}

for (const [code, result] of lintBatch(withValues, false, rule, undefined, "fixture.test.ts")) {
  test(`keeps a type import that also loads a value warm: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}
