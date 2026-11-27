import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, test } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";
import { lintLayout } from "./lint.test-utils.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-imported-mutation";
const filename = "fixture.test.js";
const errors = [{ messageId: "mutation" }];
const testFileMutation = 'import { env } from "./worker-bindings"; Object.assign(env, { A: "1" });';

new RuleTester().run(rule, plugin.rules[rule], {
  invalid: [
    ...[
      'import { deadline } from "./request"; deadline.milliseconds = 50;',
      'import { deadline } from "./request"; test("x", () => { deadline.milliseconds = 50; });',
      'import { env } from "./worker-bindings"; env.DEPLOY_ENV = "production";',
      'import { auth } from "./fixture"; auth.claims.org.role = "3";',
      'import { uploads } from "./fixture"; uploads.requests.length = 0;',
      'import * as request from "./request"; request.deadline.milliseconds = 50;',
      'import config from "motion"; config.useManualTiming = true;',
      'import { counters } from "./state"; counters.total += 1;',
      'import { counters } from "./state"; counters.total++;',
      'import { counters } from "./state"; --counters.total;',
      'import * as state from "./state"; state.counters.total--;',
      'import { env } from "./worker-bindings"; Object.assign(env, { DEPLOY_ENV: "production" });',
      'import { env } from "./worker-bindings"; Object.defineProperty(env, "FLAGS", { value: 1 });',
      'import { env } from "./worker-bindings"; Object.defineProperties(env, { FLAGS: { value: 1 } });',
      'import { env } from "./worker-bindings"; Reflect.deleteProperty(env, "DEPLOY_ENV");',
      'import { env } from "./worker-bindings"; Reflect.set(env, "DEPLOY_ENV", "production");',
      'import { env } from "./worker-bindings"; Reflect.defineProperty(env, "FLAGS", { value: 1 });',
      'import * as request from "./request"; Object.assign(request.deadline, { milliseconds: 50 });',
      'import { env } from "./worker-bindings"; delete env.DEPLOY_ENV;',
      'import { env } from "./worker-bindings"; afterEach(() => Object.assign(env, original));',
    ].map((code) => ({ code, filename, errors })),
    ...["fixture.fixture.js", "helpers.test-utils.js", "nested/dir/env.spec.js"].map((file) => ({
      name: `checks ${file} like a test file`,
      code: testFileMutation,
      filename: file,
      errors,
    })),
  ],
  valid: [
    ...[
      'import { env } from "./worker-bindings"; const copy = Object.assign({}, env, { DEPLOY_ENV: "production" });',
      'import { env } from "./worker-bindings"; const copy = { ...env }; Object.assign(copy, { DEPLOY_ENV: "production" });',
      'import { env } from "./worker-bindings"; const copy = { ...env }; Reflect.deleteProperty(copy, "DEPLOY_ENV");',
      'import { env } from "./worker-bindings"; Reflect.get(env, "DEPLOY_ENV"); Object.keys(env);',
      'import { env } from "./worker-bindings"; const copy = { ...env }; delete copy.DEPLOY_ENV;',
      'import { withEnv } from "./worker-bindings"; withEnv({ DEPLOY_ENV: "production" }, () => 1);',
      'import { deadline } from "./request"; test("x", () => { const deadline = { milliseconds: 0 }; deadline.milliseconds = 50; });',
      "const local = { milliseconds: 0 }; local.milliseconds = 50;",
      'import { requestK2 } from "./request"; requestK2({ deadlineMs: 50 });',
      'import { env } from "./worker-bindings"; const copy = { ...env }; copy.DEPLOY_ENV = "production";',
      'import { deadline } from "./request"; expect(deadline.milliseconds).toBe(30_000);',
      "let value; value = 1;",
    ].map((code) => ({ code, filename })),
    {
      name: "ignores production files",
      code: 'import { deadline } from "./request"; deadline.milliseconds = 50;',
      filename: "fixture.js",
    },
  ],
});

const root = mkdtempSync(join(tmpdir(), "golden-ox-no-imported-mutation-"));
const allowedFile = "src/legacy/env.test.js";
const allow = { [allowedFile]: 2 };

after(() => rmSync(root, { recursive: true, force: true }));

test("counts calls toward an allowlist entry", () => {
  const code =
    'import { env } from "./worker-bindings"; Object.assign(env, { A: "1" }); Reflect.deleteProperty(env, "A");';

  assert.deepEqual(lintLayout(root, rule, { [allowedFile]: code }, allow), []);

  const diagnostics = lintLayout(root, rule, { [allowedFile]: `${code} env.B = "2";` }, allow);

  assert.equal(diagnostics.length, 3);
  for (const { message } of diagnostics) {
    assert.match(message, /^Assigning to, defining or deleting a property of an imported binding/u);
  }
});

test("allowlists a file at its exact count and reports a stale entry", () => {
  const two = 'import { env } from "./worker-bindings"; env.A = "1"; env.B = "2";';

  assert.deepEqual(lintLayout(root, rule, { [allowedFile]: two }, allow), []);

  const grown = lintLayout(root, rule, { [allowedFile]: `${two} env.C = "3";` }, allow);

  assert.equal(grown.length, 3);
  for (const { message } of grown) {
    assert.match(message, /^Assigning to, defining or deleting a property of an imported binding/u);
  }

  const stale = lintLayout(root, rule, { [allowedFile]: 'import { env } from "./worker-bindings"; env.A = "1";' }, allow);

  assert.equal(stale.length, 1);
  assert.match(stale[0]?.message ?? "", /^This file now has 1 imported-binding mutations;/u);
});