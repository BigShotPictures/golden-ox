import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const directory = mkdtempSync(join(tmpdir(), "no-unsignaled-poll-"));

after(() => rmSync(directory, { recursive: true, force: true }));

const rule = "no-unsignaled-poll";

function configuration(allow?: Record<string, number>) {
  return ruleConfiguration(directory, rule, allow && { allow });
}

const unsignaled = [
  "await expect.poll(() => requests).not.toHaveLength(0);",
  "await expect.poll(() => state.post).not.toHaveBeenCalledWith('old');",
  "await expect.poll(() => spy).not.toHaveReturned();",
  "await expect.poll(() => requests.length).toBe(1);",
  "await expect.poll(() => requests.length, { timeout: 5000 }).toBe(3);",
  "await expect.poll(() => traffic.requests.length).toBe(1);",
  "await expect.poll(() => requestedChunks.size).toBeGreaterThan(0);",
  "await expect.poll(() => { return sent.length; }).toBe(2);",
  "await expect.poll(() => received).toHaveLength(1);",
  "await expect.poll(() => replayUploads.uploads).toHaveLength(2);",
  "await expect.poll(() => onComplete.mock.calls.length).toBe(1);",
  "await expect.poll(() => reload.mock.settledResults[0]?.type).toBe('rejected');",
  "await expect\n  .poll(() => mutate.mock.calls.length)\n  .toBe(1);",
  "await expect.poll(() => spy).toHaveBeenCalledTimes(1);",
  "await expect.poll(() => state.post).toHaveBeenCalled();",
  "await vi.waitFor(() => expect(preload).toHaveBeenCalledTimes(2));",
  "await vi.waitFor(() => expect(state.post).toHaveBeenCalledOnce());",
  "await vi.waitFor(() => expect(cancel).not.toHaveBeenCalledWith(1));",
  "await vi.waitFor(() => expect(requests).toHaveLength(1));",
  "await vi.waitFor(() => expect(releases.length).toBeGreaterThan(index));",
  "await vi.waitFor(() => expect(cancel.mock.calls.length).toBeGreaterThan(0));",
  "await vi.waitFor(() => { expect(fetcher).toHaveBeenCalled(); });",
  "await vi.waitFor(() => workers.size, { timeout: 2000 });",
  "await vi.waitUntil(() => requests.length > 0);",
  "await vi.waitUntil(() => traffic.requests.size > 1, { timeout: 2000 });",
  "await vi.waitUntil(() => { return onComplete.mock.calls.length > 0; });",
  "await vi.waitUntil(() => !stopped && requests.length > 0);",
  "await vi.waitUntil(() => sent.length);",
];

const signaled = [
  "await expect.poll(() => result.current.items).not.toHaveLength(0);",
  "await expect.poll(() => result.current.save).not.toHaveBeenCalled();",
  "await expect.poll(() => document.title).not.toBe('Loading');",
  "await expect.poll(() => status).not.toStrictEqual({ ready: false });",
  "const request = Promise.withResolvers(); await request.promise;",
  "await expect.poll(() => result.current.items.length).toBe(2);",
  "await vi.waitFor(() => expect(result.current.pendingReplies).toHaveLength(1));",
  "await expect.poll(() => curves('overlaid-area').length).toBe(3);",
  "await expect.poll(() => rows.elements().length).toBe(6);",
  "await expect.poll(() => document.title).toBe('Slack');",
  "await expect.poll(rowLabels).toStrictEqual(['a']);",
  "await expect.poll(() => entered, { timeout: 5000 }).toBe(true);",
  "await expect.poll(() => status).toStrictEqual({ ready: true });",
  "await expect.poll(() => result.current.save).toHaveBeenCalled();",
  "await expect.poll(() => clients.at(-1)).toBeDefined();",
  "await expect.poll(() => client.isFetching()).toBe(0);",
  "await expect.poll(() => network.snapshot().pending.length).toBe(1);",
  "await vi.waitFor(() => expect(screen.getByText('Saved')).toBeVisible());",
  "await vi.waitFor(() => expect(status).toBe('ready'));",
  "await vi.waitFor(() => { const count = requests.length; expect(count).toBe(1); });",
  "expect(requests).toHaveLength(1); expect(onComplete).toHaveBeenCalledOnce();",
  "await vi.waitUntil(() => connected);",
  "await vi.waitUntil(() => element.isVisible());",
  "await vi.waitUntil(() => status.current === 'ready');",
  "await vi.waitUntil(() => result.current.requests.length > 0);",
];

for (const [code, result] of lintBatch(unsignaled, false, rule, configuration(), "fixture.test.ts")) {
  test(`rejects a deadline-bound poll on recorder state: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("golden-ox(no-unsignaled-poll)"), result.output);
    assert.ok(result.output.includes("Await a signal instead of polling"), result.output);
  });
}

for (const [code, result] of lintBatch(signaled, false, rule, configuration(), "fixture.test.ts")) {
  test(`allows signals and polls on observable state: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

const twoPolls =
  "await expect.poll(() => requests.length).toBe(1);\nawait expect.poll(() => requests.length).toBe(2);";

test("accepts a file exactly at its allowlisted count", () => {
  assert.equal(
    lint(
      twoPolls,
      false,
      rule,
      configuration({ "0/fixture.test.ts": 2 }),
      "fixture.test.ts",
    ).status,
    0,
  );
});

test("rejects polls beyond a file's allowlisted count", () => {
  const result = lint(
    twoPolls,
    false,
    rule,
    configuration({ "0/fixture.test.ts": 1 }),
    "fixture.test.ts",
  );

  assert.equal(result.status, 1);
  assert.ok(result.output.includes("Await a signal instead of polling"), result.output);
});

test("asks to lower an allowlist entry once its file has fewer polls", () => {
  const result = lint(
    "await expect.poll(() => requests.length).toBe(1);",
    false,
    rule,
    configuration({ "0/fixture.test.ts": 3 }),
    "fixture.test.ts",
  );

  assert.equal(result.status, 1);
  assert.ok(result.output.includes("This file now has 1 unsignaled polls"), result.output);
  assert.ok(result.output.includes("0/fixture.test.ts"), result.output);
});

test("ignores allowlist entries that only share a filename suffix", () => {
  assert.equal(
    lint(
      "await expect.poll(() => requests.length).toBe(1);",
      false,
      rule,
      configuration({ "ixture.test.ts": 1 }),
      "fixture.test.ts",
    ).status,
    1,
  );
});

for (const [code, result] of lintBatch(
  [
    'import { expect as check } from "vitest"; await check.poll(() => requests.length).toBe(1);',
    'import { expect as check } from "vitest"; await check.poll(() => spy).toHaveBeenCalled();',
    'import { vi as timers } from "vitest"; await timers.waitFor(() => expect(requests).toHaveLength(1));',
    'import { expect as check, vi as timers } from "vitest"; await timers.waitFor(() => check(onCall).toHaveBeenCalledOnce());',
    'import { expect as check, vitest as timers } from "vitest"; await timers.waitFor(() => check(releases.length).toBeGreaterThan(0));',
    'import { vi as timers } from "vitest"; await timers.waitUntil(() => requests.length > 0);',
    'import { vitest as timers } from "vite-plus/test"; await timers.waitUntil(() => requests.length > 0);',
  ],
  false,
  rule,
  configuration(),
  "fixture.test.ts",
)) {
  test(`rejects recorder polls through named import aliases: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("Await a signal instead of polling"), result.output);
  });
}

for (const [code, result] of lintBatch(
  [
    "function verify(expect) { return expect.poll(() => requests.length).toBe(1); }",
    "function verify(vi) { return vi.waitFor(() => expect(requests).toHaveLength(1)); }",
    'import { expect } from "./assertions"; await expect.poll(() => requests.length).toBe(1);',
    'import { vi } from "./clock"; await vi.waitFor(() => expect(requests).toHaveLength(1));',
    'import { vi } from "vitest"; function verify(expect) { return vi.waitFor(() => expect(requests).toHaveLength(1)); }',
    'import { expect as check } from "vitest"; await check.poll(() => result.current.items.length).toBe(2);',
    'import { expect as check, vi as timers } from "vitest"; await timers.waitFor(() => check(status).toBe("ready"));',
    'import { expect as check } from "vitest"; { const check = localAssertion; await check.poll(() => requests.length).toBe(1); }',
    "function verify(vi) { return vi.waitUntil(() => requests.length > 0); }",
    'import { vi } from "./clock"; await vi.waitUntil(() => requests.length > 0);',
    'import { vi as timers } from "vitest"; await timers.waitUntil(() => result.current.items.length > 0);',
  ],
  false,
  rule,
  configuration(),
  "fixture.test.ts",
)) {
  test(`allows shadowed bindings and aliased observable state: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

for (const [code, result] of lintBatch(
  [
    'import { expect } from "@playwright/test"; await expect.poll(() => requests.length).toBe(1);',
    'import { expect as check } from "@playwright/test"; await check.poll(() => requests.length).toBe(1);',
    'import { expect } from "playwright/test"; await expect.poll(() => requests.length).toBe(1);',
    'import { expect as check } from "playwright/test"; await check.poll(() => requests.length).toBe(1);',
    'import { expect } from "vite-plus/test"; await expect.poll(() => requests.length).toBe(1);',
    'import { expect as check } from "vite-plus/test"; await check.poll(() => requests.length).toBe(1);',
    'import { expect as check, vi as timers } from "vite-plus/test"; await timers.waitFor(() => check(requests).toHaveLength(1));',
    'import { expect, vi } from "vite-plus/test"; await vi.waitFor(() => expect(requests).toHaveLength(1));',
  ],
  false,
  rule,
  configuration(),
  "fixture.test.ts",
)) {
  test(`rejects recorder polls through known framework imports: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("Await a signal instead of polling"), result.output);
  });
}

for (const [code, result] of lintBatch(
  [
    'import { expect as check } from "@playwright/test"; await check.poll(() => result.current.items.length).toBe(2);',
    'import { expect as check, vi as timers } from "vite-plus/test"; await timers.waitFor(() => check(status).toBe("ready"));',
    'import { expect } from "playwright/test"; function verify(expect) { return expect.poll(() => requests.length).toBe(1); }',
    'import { expect } from "vite-plus"; await expect.poll(() => requests.length).toBe(1);',
  ],
  false,
  rule,
  configuration(),
  "fixture.test.ts",
)) {
  test(`allows observable state and shadows of framework imports: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}
const clockLoops = [
  "async function waitForIngest(page) { const deadline = nowMillis() + 60_000; while (nowMillis() < deadline) { if (await page.getByText('x').isVisible()) return; await page.reload(); } }",
  "export async function settled() { const deadline = Date.now() + 5000; while (Date.now() < deadline) { if (await ready()) return; await sleep(100); } throw new Error('timeout'); }",
  "test('x', async () => { const end = performance.now() + 100; do { await tick(); } while (performance.now() < end); });",
  "test('x', async () => { for (;;) { if (Date.now() > deadline) throw new Error('late'); if (await ready()) break; } });",
  "test('x', async () => { while (true) { const rows = await query(); if (rows.length > 0 || clock.now() > limit) break; } });",
  "test('x', async () => { for (let i = 0; new Date() < until; i++) { await probe(i); } });",
];

const clockFree = [
  "test('x', async () => { const end = performance.now() + 50; while (performance.now() < end) {} });",
  "test('x', async () => { for (let attempt = 0; attempt < 3; attempt++) { await send(); } });",
  "test('x', async () => { while (Date.now() < deadline) { queue.push(() => fetchLater()); } });",
  "test('x', async () => { while (Date.now() < deadline) { spin(async () => { await tick(); }); } });",
  "test('x', async () => { for (let i = 0; i < 3; i++) { const started = Date.now(); await run(i); durations.push(Date.now() - started); } });",
];

for (const [code, result] of lintBatch(clockLoops, false, rule, configuration(), "fixture.test.ts")) {
  test(`rejects a loop that awaits until a clock deadline: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("golden-ox(no-unsignaled-poll)"), result.output);
    assert.ok(result.output.includes("instead of looping until a clock deadline"), result.output);
  });
}

for (const [code, result] of lintBatch(clockFree, false, rule, configuration(), "fixture.test.ts")) {
  test(`allows busy waits, bounded retries and timing loops: ${code}`, () => {
    assert.equal(result.status, 0);
  });
}

for (const filename of [
  "helper.fixture.ts",
  "helper.test-utils.ts",
  "test/helper.ts",
  "e2e/fixtures/helper.ts",
]) {
  test(`checks clock loops in test support file ${filename}`, () => {
    assert.equal(
      lint(clockLoops[1] ?? "", false, rule, configuration(), filename)
        .status,
      1,
    );
  });
}

test("leaves clock loops in production code alone", () => {
  assert.equal(
    lint(
      clockLoops[1] ?? "",
      false,
      rule,
      configuration(),
      "src/deploy.ts",
    ).status,
    0,
  );
});
