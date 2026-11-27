import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const directory = mkdtempSync(join(tmpdir(), "no-fixed-sleep-"));

after(() => rmSync(directory, { recursive: true, force: true }));

const rule = "no-fixed-sleep";

function configuration(allow: Record<string, number>) {
  return ruleConfiguration(directory, rule, { allow });
}

const sleeps = [
  "test('x', () => new Promise((resolve) => setTimeout(resolve, 20)));",
  "test('x', function () { return new Promise((resolve) => setTimeout(resolve, 20)); });",
  'import { setTimeout as sleep } from "node:timers/promises"; beforeEach(() => sleep(20));',
  "afterEach(() => { return scheduler.wait(20); });",
  "it('x', () => Bun.sleep(20));",
  "test('x', () => act(() => scheduler.wait(20)));",
  "test('x', () => load().then(() => { return scheduler.wait(20); }));",
  "test.each([1])('x %s', () => scheduler.wait(20));",
  "test('x', async () => { await new Promise((resolve) => { setTimeout(resolve, 250); }); });",
  "test('x', async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });",
  "test('x', async () => { await new Promise<void>((done) => globalThis.setTimeout(() => done(), 31_000)); });",
  "it('x', async () => { await new Promise((resolve) => window.setTimeout(resolve, 600)); });",
  'import { setTimeout as sleep } from "node:timers/promises"; test("x", async () => { await sleep(500); });',
  'import { setTimeout } from "timers/promises"; afterEach(async () => { await setTimeout(20); });',
  'import * as timers from "node:timers/promises"; test("x", async () => { await timers.setTimeout(20); });',
  'import timers from "timers/promises"; test("x", async () => { await timers.setTimeout(20); });',
  'import * as timers from "timers/promises"; afterEach(async () => { await timers["setTimeout"](20); });',
  'import { scheduler as timerScheduler } from "node:timers/promises"; test("x", async () => { await timerScheduler.wait(20); });',
  'import * as timers from "node:timers/promises"; test("x", async () => { await timers.scheduler.wait(20); });',
  'import timers from "timers/promises"; test("x", async () => { await timers["scheduler"]["wait"](20); });',
  'import { "setTimeout" as sleep } from "node:timers/promises"; test("x", async () => { await sleep(20); });',
  "beforeEach(async () => { await scheduler.wait(10); });",
  "test('x', async () => { await Bun.sleep(100); });",
  "test('x', () => { Bun.sleepSync(100); });",
  "beforeEach(() => { Bun.sleepSync(20); });",
  "test('x', () => { act(() => { Bun.sleepSync(10); }); });",
  "test('x', () => { vi.useFakeTimers(); Bun.sleepSync(100); });",
  "test.each([1])('x %s', async () => { await scheduler.wait(1); });",
  "test.concurrent('x', async () => { await scheduler.wait(1); });",
  "it.skipIf(ci)('x', async function () { await scheduler.wait(1); });",
  "test('x', async () => { await new Promise((resolve) => setTimeout(() => { resolve(); }, 100)); });",
  "test('x', async () => { await new Promise((resolve) => setTimeout(function () { resolve(); }, 100)); });",
  "it('x', async () => { await act(async () => { release(); await new Promise((resolve) => setTimeout(resolve, 50)); }); });",
  "it('x', () => act(async () => { await scheduler.wait(1); }));",
  "test('x', async () => { await React.act(async () => { await act(async () => { await scheduler.wait(1); }); }); });",
  "test('x', async () => { await waitFor(async () => { await scheduler.wait(1); expect(ready).toBe(true); }); });",
  "test('x', async () => { await load().then(async () => { await Bun.sleep(5); }); });",
  "beforeEach(() => load().catch(async () => { await scheduler.wait(1); }));",
  "afterEach(() => load().finally(async () => { await scheduler.wait(1); }));",
  "test('x', async () => { await act(() => load().then(async () => { await scheduler.wait(1); })); });",
  "test('x', async () => { await test.step('open', async () => { await scheduler.wait(1); }); });",
  "const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)); test('x', async () => { await sleep(200); });",
  "test('x', async () => { await pause(200); }); function pause(ms) { return new Promise((resolve) => { setTimeout(resolve, ms); }); }",
  "const nap = function (ms) { return Bun.sleep(ms); }; beforeEach(async () => { await nap(5); });",
  'import { setTimeout as wait } from "node:timers/promises"; const sleep = (ms) => wait(ms); test("x", async () => { await sleep(5); });',
  "test('x', async () => { jest.useRealTimers(); await scheduler.wait(1); });",
];

const signals = [
  "test('x', () => operation());",
  "test('x', () => { return operation(); });",
  "test('x', () => { scheduler.wait(20); });",
  "test('x', () => { vi.useFakeTimers(); return new Promise((resolve) => setTimeout(resolve, 20)); });",
  "test('x', () => serve(() => scheduler.wait(20)));",
  "test('x', () => { function delayed() { return scheduler.wait(20); } return run(delayed); });",
  "const delayed = () => scheduler.wait(20); test('x', () => run(delayed));",
  "test('x', async () => { await operation(); });",
  "test('x', async () => { const ready = Promise.withResolvers(); await ready.promise; });",
  "test('x', async () => { vi.useFakeTimers(); await new Promise((resolve) => { setTimeout(resolve, 250); }); });",
  "test('x', async () => { serve(async () => { await scheduler.wait(10); return new Response(); }); });",
  "async function backoff(attempt) { await scheduler.wait(2 ** attempt); } test('x', async () => { await backoff(1); });",
  "test('x', async () => { await Promise.race([work, new Promise((resolve) => { setTimeout(() => resolve('pending'), 0); })]); });",
  "test('x', async () => { await new Promise((resolve) => { setTimeout(resolve, 10); queueMicrotask(resolve); }); });",
  "test('x', async () => { await new Promise((resolve) => { emitter.once('done', resolve); }); });",
  'import { setImmediate } from "node:timers/promises"; test("x", async () => { await setImmediate(); });',
  'import * as timers from "node:timers/promises"; test("x", async () => { await timers.setImmediate(); });',
  'import * as timers from "./timers"; test("x", async () => { await timers.setTimeout(20); });',
  'import { setTimeout as sleep } from "node:timers/promises"; test("x", async (sleep) => { await sleep(20); });',
  'import * as timers from "node:timers/promises"; test("x", async (timers) => { await timers.setTimeout(20); });',
  'const scheduler = { wait: operation }; test("x", async () => { await scheduler.wait(20); });',
  "test('x', async () => { const timer = setTimeout(cancel, 10); await work(); clearTimeout(timer); });",
  "test('x', async ({ page }) => { await page.route(url, async (route) => { await scheduler.wait(300); await route.fulfill({ status: 200 }); }); });",
  "test('x', async () => { await server.listen(async () => { await scheduler.wait(10); }); });",
  "beforeEach(async () => { await run(async () => { await scheduler.wait(10); }); });",
  "test('x', async () => { await act(async () => { serve(async () => { await scheduler.wait(10); return new Response(); }); }); });",
  "async function settle() { await act(async () => { await scheduler.wait(1); }); } test('x', async () => { await settle(); });",
  "act(async () => { await scheduler.wait(1); });",
  'import { expect, jest, test } from "@jest/globals"; test("x", async () => { jest.useFakeTimers({ advanceTimers: true }); await new Promise((resolve) => setTimeout(resolve, 200)); expect(1).toBe(1); });',
  'import { jest, test } from "bun:test"; test("x", async () => { jest.useFakeTimers(); await new Promise((resolve) => setTimeout(resolve, 200)); });',
  "const load = (id) => fetch(id); test('x', async () => { await load('a'); });",
  "const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)); export async function retry() { await sleep(5); }",
  "export function waitSync() { Bun.sleepSync(10); }",
  "test('x', () => { serve(() => { Bun.sleepSync(10); return new Response(); }); });",
  "export const player = { play: async () => { await Bun.sleep(10); } };",
];

for (const [code, result] of lintBatch(sleeps, false, rule, undefined, "fixture.test.ts")) {
  test(`rejects a fixed sleep in a test or hook body: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("golden-ox(no-fixed-sleep)"), result.output);
    assert.ok(result.output.includes("Replace this fixed sleep with a signal"), result.output);
  });
}

for (const [code, result] of lintBatch(signals, false, rule, undefined, "fixture.test.ts")) {
  test(`allows signals, fake timers, and simulated latency: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

test("reports sleeps in callbacks of configured run-now callees", () => {
  const result = lint(
    "test('x', async () => { await within(async () => { await scheduler.wait(1); }); });",
    false,
    rule,
    ruleConfiguration(directory, rule, {
      runNow: ["within"],
    }),
    "fixture.test.ts",
  );

  assert.equal(result.status, 1);
  assert.ok(result.output.includes("Replace this fixed sleep with a signal"), result.output);
});

test("replaces the default run-now callees when configured", () => {
  assert.equal(
    lint(
      "test('x', async () => { await act(async () => { await scheduler.wait(1); }); });",
      false,
      rule,
      ruleConfiguration(directory, rule, {
        runNow: ["within"],
      }),
      "fixture.test.ts",
    ).status,
    0,
  );
});

const twoSleeps =
  "test('x', async () => { await scheduler.wait(1); await scheduler.wait(2); });";

test("counts a returned await expression only once", () => {
  assert.equal(
    lint(
      "test('x', async () => { return await scheduler.wait(1); });",
      false,
      rule,
      configuration({ "0/fixture.test.ts": 1 }),
      "fixture.test.ts",
    ).status,
    0,
  );
});

test("accepts a file exactly at its allowlisted count", () => {
  assert.equal(
    lint(
      twoSleeps,
      false,
      rule,
      configuration({ "0/fixture.test.ts": 2 }),
      "fixture.test.ts",
    ).status,
    0,
  );
});

test("rejects sleeps beyond a file's allowlisted count", () => {
  const result = lint(
    twoSleeps,
    false,
    rule,
    configuration({ "0/fixture.test.ts": 1 }),
    "fixture.test.ts",
  );

  assert.equal(result.status, 1);
  assert.ok(result.output.includes("Replace this fixed sleep with a signal"), result.output);
});

test("asks to lower an allowlist entry once its file has fewer sleeps", () => {
  const result = lint(
    "test('x', async () => { await operation(); });",
    false,
    rule,
    configuration({ "0/fixture.test.ts": 1 }),
    "fixture.test.ts",
  );

  assert.equal(result.status, 1);
  assert.ok(result.output.includes("This file now has 0 fixed sleeps"), result.output);
});

const timedWaits = [
  "test('x', async ({ page }) => { await page.waitForTimeout(5000); });",
  "export async function settle(page) { await page.waitForTimeout(SETTLE_MS); }",
  "export async function open(frame) { await frame.waitForLoadState('networkidle'); }",
  "test('x', async ({ page }) => { await page.goto(url, { waitUntil: 'networkidle' }); });",
  "await page.goto(url, { waitUntil: 'networkidle0' });",
  "test('x', async ({ page }) => { vi.useFakeTimers(); await page.waitForTimeout(1); });",
];

const signaledWaits = [
  "test('x', async ({ page }) => { await expect(page.getByText('Saved')).toBeVisible(); });",
  "test('x', async ({ page }) => { await page.waitForLoadState('domcontentloaded'); });",
  "test('x', async ({ page }) => { await page.goto(url, { waitUntil: 'load' }); });",
  "test('x', async ({ page }) => { await page.waitForResponse('**/api/save'); });",
  "const options = { waitUntil: idle };",
];

for (const [code, result] of lintBatch(timedWaits, false, rule, undefined, "fixture.e2e.ts")) {
  test(`rejects a timed Playwright wait anywhere: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("golden-ox(no-fixed-sleep)"), result.output);
    assert.ok(result.output.includes("Replace this timed Playwright wait"), result.output);
  });
}

for (const [code, result] of lintBatch(signaledWaits, false, rule, undefined, "fixture.e2e.ts")) {
  test(`allows Playwright waits on page state: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

test("counts timed waits toward the file's allowlist entry", () => {
  assert.equal(
    lint(
      "test('x', async ({ page }) => { await scheduler.wait(1); await page.waitForTimeout(1); });",
      false,
      rule,
      configuration({ "0/fixture.e2e.ts": 2 }),
      "fixture.e2e.ts",
    ).status,
    0,
  );
});

const storySleeps = [
  "export const Default = { play: () => Bun.sleep(50) };",
  "export const Default = { play() { return scheduler.wait(50); } };",
  "export const Default = { play: async () => { await new Promise((resolve) => setTimeout(resolve, 100)); } };",
  "export const Default = { async play() { await Bun.sleep(50); } };",
  "export const Default = { play: () => { Bun.sleepSync(50); } };",
  "export const Default = meta.story({ play: async ({ step }) => { await step('open', async () => { await scheduler.wait(10); }); } });",
  "const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)); export const Default = { play: async () => { await sleep(50); } };",
];

const storySignals = [
  "export const Default = { render: () => Bun.sleep(50) };",
  "export const Default = { play: async () => { await expect(canvas.getByText('Ready')).toBeVisible(); } };",
  "export const Default = { render: () => { Bun.sleepSync(10); return null; } };",
  "export const Default = { play: async () => { serve(async () => { await scheduler.wait(10); return new Response(); }); } };",
];

for (const [code, result] of lintBatch(storySleeps, false, rule, undefined, "Button.stories.tsx")) {
  test(`rejects a fixed sleep in a Storybook play function: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("golden-ox(no-fixed-sleep)"), result.output);
    assert.ok(result.output.includes("Replace this fixed sleep with a signal"), result.output);
  });
}

for (const [code, result] of lintBatch(storySignals, false, rule, undefined, "Button.stories.tsx")) {
  test(`allows non-play code and signals in stories: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}
