import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const rule = "no-shared-signal";
const directory = mkdtempSync(join(tmpdir(), "no-shared-signal-"));
const fixture = "fixture.e2e.ts";
const allowed = ruleConfiguration(directory, rule, { allow: { [`0/${fixture}`]: 2 } });

after(() => rmSync(directory, { recursive: true, force: true }));

const sharedTimeouts = [
  "const REQUEST = { redirect: 'manual', signal: AbortSignal.timeout(30_000) } as const; test('x', async () => { await fetch(url, { ...REQUEST }); });",
  "const signal = AbortSignal.timeout(1000); export function load() { return fetch(url, { signal }); }",
  "describe('x', () => { const signal = AbortSignal.timeout(5000); test('y', async () => { await fetch(url, { signal }); }); });",
  "let signal; signal = AbortSignal.timeout(10);",
  "export const options = { signal: AbortSignal.any([AbortSignal.timeout(10)]) };",
  "class Client { static signal = AbortSignal.timeout(10); }",
];

const freshSignals = [
  "export function gatewayRequest() { return { redirect: 'manual', signal: AbortSignal.timeout(30_000) } as const; }",
  "test('x', async () => { const signal = AbortSignal.timeout(1000); await fetch(url, { signal }); });",
  "await ready(url, AbortSignal.timeout(25_000));",
  "export async function read(url, deadline = AbortSignal.timeout(10_000)) { return fetch(url, { signal: deadline }); }",
  "beforeEach(() => { controller = new AbortController(); });",
  "test('x', () => { const controller = new AbortController(); controller.abort(); });",
  "const request = () => ({ signal: AbortSignal.timeout(10) });",
  "const metadata = await fetch(url, { signal: AbortSignal.timeout(10_000) });",
  "const closed = await fetch(url, { signal: AbortSignal.timeout(1000) }).then(() => false);",
  "const shutdown = new AbortController(); process.once('SIGTERM', () => shutdown.abort());",
];

for (const [code, result] of lintBatch(sharedTimeouts, false, rule, undefined, fixture)) {
  test(`rejects a timeout signal created at module or describe scope: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("golden-ox(no-shared-signal)"), result.output);
    assert.ok(result.output.includes("starts counting when the module loads"), result.output);
  });
}

for (const [code, result] of lintBatch(freshSignals, false, rule, undefined, fixture)) {
  test(`allows signals created per request or per test: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
  });
}

test("rejects one AbortController shared by a test file's tests", () => {
  const result = lint(
    "const controller = new AbortController(); test('x', async () => { await load(controller.signal); });",
    false,
    rule,
    undefined,
    "fixture.test.ts",
  );

  assert.equal(result.status, 1);
  assert.ok(result.output.includes("shared by every test in the file"), result.output);
});

test("leaves module signals in production code alone", () => {
  const result = lint(
    "const controller = new AbortController(); const query = client(AbortSignal.timeout(60_000)); test('x', () => controller.abort());",
    false,
    rule,
    undefined,
    "server.ts",
  );

  assert.equal(result.status, 0, result.output);
});

test("accepts a file exactly at its allowlisted count", () => {
  const result = lint(
    "const a = AbortSignal.timeout(1); const b = AbortSignal.timeout(2);",
    false,
    rule,
    allowed,
    fixture,
  );

  assert.equal(result.status, 0, result.output);
});

test("asks to lower an allowlist entry once its file has fewer shared signals", () => {
  const result = lint("const a = AbortSignal.timeout(1);", false, rule, allowed, fixture);

  assert.equal(result.status, 1);
  assert.ok(result.output.includes("This file now has 1 shared signals"), result.output);
});
