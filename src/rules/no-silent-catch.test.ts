import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, test } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";

import plugin from "../plugin.ts";
import { lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-silent-catch";
const filename = "src/task.js";

const invalid = [
  "flush().catch(() => {});",
  "flush().catch(() => undefined);",
  "flush().catch(() => null);",
  "flush().catch(() => void 0);",
  "flush().catch((_error) => {});",
  "flush().catch(async () => {});",
  "flush().catch(function () {});",
  "void reader.cancel().catch(() => undefined);",
  "void body?.cancel().catch(() => undefined);",
  "document.fonts.ready.then(measure).catch(() => {});",
  "flush().catch(() => {}).finally(done);",
  "flush().then(done, () => {});",
  "function hide() { this.flush().catch(() => {}); }",
];

const valid = [
  "const body = await response.json().catch(() => null);",
  "await bucket.delete(key).catch(() => undefined);",
  "const pending = flush().catch(() => undefined);",
  "function settle() { return flush().catch(() => {}); }",
  "ctx.waitUntil(flush().catch(() => {}));",
  "const settled = Promise.all([a.catch(() => null), b]);",
  "flush().catch((error) => log.warn('flush failed', { error }));",
  "flush().catch(() => false);",
  "flush().then(done);",
  "fireAndForget(flush());",
];

const testFiles = [
  "src/race.test.js",
  "src/race.worker.test.js",
  "src/test/fixtures/health.js",
  "src/e2e/signout.js",
];

new RuleTester({ languageOptions: { sourceType: "module" } }).run(rule, plugin.rules[rule], {
  valid: [
    ...valid.map((code) => ({ code, filename })),
    ...testFiles.map((file) => ({
      name: `ignores test file ${file}`,
      code: "pending.catch(() => undefined);",
      filename: file,
    })),
  ],
  invalid: invalid.map((code) => ({ code, filename, errors: [{ messageId: "silentCatch" }] })),
});

test("allowlists a file at its exact count and reports a stale entry", () => {
  const directory = mkdtempSync(join(tmpdir(), "no-silent-catch-"));
  const fixture = "src/legacy/flush.js";
  const one = "flush().catch(() => {});";
  const two = `${one} ${one}`;

  try {
    const allowed = ruleConfiguration(directory, rule, { allow: { [fixture]: 2 } });
    const results = lintBatch([two, `${two} ${one}`, one], false, rule, allowed, fixture);

    assert.deepEqual(results.map(([, result]) => result.status), [0, 1, 1]);
    assert.deepEqual(
      results.map(([, result]) =>
        (JSON.parse(result.output) as { message: string }[]).map(({ message }) => message.split(":")[0]),
      ),
      [
        [],
        Array<string>(3).fill("Discarded promise with an empty rejection handler"),
        ["This file now has 1 discarded silent catches; lower its no-silent-catch allowlist entry for src/legacy/flush.js in .oxlintrc.jsonc to 1, or remove the entry at 0."],
      ],
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
