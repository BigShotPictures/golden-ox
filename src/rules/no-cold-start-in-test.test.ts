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

const rule = "no-cold-start-in-test";
const tester = new RuleTester({ languageOptions: { sourceType: "module" } });
const directory = mkdtempSync(join(tmpdir(), rule));

after(() => rmSync(directory, { recursive: true, force: true }));

const starts = [
  ['import { spawn as start } from "node:child_process";', 'start("bun")'],
  ['import * as child from "child_process";', 'child.execFile("bun")'],
  ['import { execa } from "execa";', 'execa("bun")'],
  ['import { $ } from "execa";', "$`bun --version`"],
  ["", 'Bun.spawn(["bun"])'],
  ['import { createVitest } from "vitest/node";', "createVitest({})"],
  ['import { chromium as engine } from "@playwright/test";', "engine.launch()"],
  ['import { Miniflare } from "miniflare";', "new Miniflare({})"],
  ['import { unstable_dev } from "wrangler";', 'unstable_dev("worker.ts")'],
  ["", "postgresContainer.start()"],
  ['import { generateProject } from "./project";', "generateProject()"],
];

const hooks = [
  "test.beforeAll(async () => { await chromium.launch(); });",
  "beforeAll(async () => { await chromium.launch(); });",
  'test("x", () => { onTestFinished(async () => { await chromium.launch(); }); });',
  'test("x", () => { beforeEach(async () => { await chromium.launch(); }); });',
  "test.extend({ browser: async ({}, use) => { await use(await chromium.launch()); } });",
  'test("x", () => { const chromium = { launch() {} }; chromium.launch(); });',
  "async function fixture() { return chromium.launch(); }",
];

const synchronousStarts = [
  ['import { execSync } from "node:child_process";', 'execSync("ls")'],
  [
    'import { execFileSync as run } from "child_process";',
    'run("git", ["init"])',
  ],
  ['import * as child from "node:child_process";', 'child.execSync("ls")'],
];

const coldHelpers = [
  'function start() { return spawnSync("bun"); } test("x", () => { start(); });',
  'const start = () => spawnSync("bun"); test("x", () => { start(); });',
  'const start = function () { spawnSync("bun"); }; test("x", async () => { await start(); });',
  'function boot() { spawnSync("bun"); } function start() { boot(); } test("x", () => { start(); });',
  'test("x", () => { start(); }); function start() { spawnSync("bun"); }',
  'async function start() { await Promise.all([1].map(() => spawnSync("bun"))); } test.each([1])("x", async () => { await start(); });',
];

const warmHelpers = [
  'function start() { spawnSync("bun"); } beforeAll(() => { start(); });',
  'function start() { spawnSync("bun"); } test("x", () => { onTestFinished(() => start()); });',
  'function start() { return 1; } test("x", () => { start(); });',
  'function start() { spawnSync("bun"); } const started = start(); test("x", () => { expect(started).toBe(1); });',
  'function start() { other(); } function other() { return 1; } test("x", () => { start(); });',
];

const wrappedStarts = [
  'import { execFile } from "node:child_process"; import { promisify } from "node:util"; const execute = promisify(execFile); test("x", async () => { await execute("bun"); });',
  'import { execFile } from "child_process"; import util from "util"; test("x", async () => { await util.promisify(execFile)("bun"); });',
  'import { createTestHarness } from "wrangler"; const server = createTestHarness(); test("x", async () => { await server.listen(); });',
];

const inProcess = [
  'import { execFile } from "node:child_process"; import { promisify } from "node:util"; const execute = promisify(execFile); beforeAll(async () => { await execute("bun"); });',
  'import { promisify } from "node:util"; const wait = promisify(setTimeout); test("x", async () => { await wait(1); });',
  'import { createTestHarness } from "wrangler"; const server = createTestHarness(); beforeAll(async () => { await server.listen(); }); test("x", async () => { await server.fetch("/"); });',
  'import { setupServer } from "msw/node"; const network = setupServer(); test("x", () => { network.listen(); });',
];

const playwright = 'import { chromium } from "playwright";';
const childProcess = 'import { spawnSync } from "node:child_process";';
const valid = (name: string, code: string): RuleTester.ValidTestCase => ({ name: `${name}: ${code}`, code });
const invalid = (name: string, code: string): RuleTester.InvalidTestCase => ({
  ...valid(name, code),
  errors: [{ messageId: "cold" }],
});

tester.run(rule, plugin.rules[rule], {
  valid: [
    ...hooks.map((code) => valid("allows hooks, fixtures and shadowed imports", `${playwright} ${code}`)),
    ...warmHelpers.map((code) => valid("allows helpers outside tests and helpers that stay in process", `${childProcess} ${code}`)),
    ...inProcess.map((code) => valid("allows in-process promisify, harness hooks and other servers", code)),
  ],
  invalid: [
    ...starts.map(([imports, call]) => invalid(
      "reports cold starts through nested callbacks",
      `${imports} test.each([1])('case', async () => { await Promise.all([1].map(async () => ${call})); });`,
    )),
    ...synchronousStarts.map(([imports, call]) => invalid(
      "reports synchronous process starts in a test",
      `${imports} test("x", () => { ${call}; });`,
    )),
    ...coldHelpers.map((code) => invalid("reports a local helper that starts a process", `${childProcess} ${code}`)),
    ...wrappedStarts.map((code) => invalid("reports promisified processes and Worker harness restarts", code)),
  ],
});

test("enforces the exact lifecycle exception count", () => {
  const code = 'test("x", () => { Bun.spawn(["bun"]); });';
  const filename = "fixture.js";
  const config = ruleConfiguration(directory, rule, { allow: { [filename]: 1 } });
  const [[, exact], [, stale]] = lintBatch([code, ""], false, rule, config, filename);
  assert.deepEqual(JSON.parse(exact.output), []);
  assert.equal(stale.status, 1);
  const diagnostics: { message: string }[] = JSON.parse(stale.output);
  assert.equal(diagnostics.length, 1);
  assert.match(diagnostics[0].message, /This file now has 0 cold starts/u);
});

const configuredStarts = [
  'import { createTestHarness } from "./harness"; const server = createTestHarness(); test("x", async () => { await server.update({ workers: [] }); });',
  'import { createTestHarness } from "./database"; const server = createTestHarness(); test("x", async () => { await server.reset(); });',
];
const harnessConfig = ruleConfiguration(directory, rule, { harnessModules: ["./harness", "./database"] });
const defaults = new Map(lintBatch(configuredStarts, false, rule));

for (const [code, result] of lintBatch(configuredStarts, false, rule, harnessConfig)) {
  test(`reports restarts of configured harness modules: ${code}`, () => {
    assert.equal(result.status, 1);
    const diagnostics: { message: string }[] = JSON.parse(result.output);
    assert.equal(diagnostics.length, 1);
    assert.match(diagnostics[0].message, /Starting a process or runtime inside a test body/u);
    assert.deepEqual(JSON.parse(defaults.get(code)?.output ?? "null"), []);
  });
}
