import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { lintLayout } from "./lint.test-utils.ts";
import { bespokeScripts } from "./package-scripts.ts";

const root = mkdtempSync(join(tmpdir(), "package-scripts-"));

after(() => rmSync(root, { recursive: true, force: true }));

function manifest(scripts: Record<string, string>) {
  return JSON.stringify({ name: "fixture", scripts });
}

test("bespokeScripts accepts standard task names that call a tool", () => {
  assert.deepEqual(
    bespokeScripts(
      manifest({
        build: "vite build",
        dev: "wrangler dev",
        "lint:oxlint": "oxlint .",
        test: "vitest run",
        typecheck: "tsgo --noEmit",
        typegen: "wrangler types",
      }),
    ),
    [],
  );
});

test("bespokeScripts flags suffixed names and TypeScript files run with a runtime", () => {
  assert.deepEqual(
    bespokeScripts(
      manifest({
        "build:image": "docker build .",
        "deploy:wait": "bun run wait.ts",
        evals: "braintrust eval",
        test: "node ../test-config/src/cli.ts run",
        typegen: "bun --bun src/generate.mts && wrangler types",
        dev: "tsx watch.ts",
      }),
    ),
    ["build:image", "deploy:wait", "dev", "evals", "test", "typegen"],
  );
});

function lintPackage(scripts: Record<string, string>, { allow, names }: { allow?: number; names?: string[] } = {}) {
  return lintLayout(
    root,
    "package-scripts",
    { "package.json": manifest(scripts), "src/value.ts": "export const value = 1;\n" },
    allow === undefined ? undefined : { "package.json": allow },
    names ? { names } : {},
  );
}

function assertDiagnostic(diagnostics: ReadonlyArray<{ message: string }>, expected: string) {
  assert.equal(diagnostics.length, 1);
  const [diagnostic] = diagnostics;
  assert.ok(diagnostic?.message.includes(expected), diagnostic?.message);
}

test("package-scripts accepts starting a JavaScript entry point with Node", () => {
  assert.deepEqual(lintPackage({ start: "node server.js" }), []);
});

test("package-scripts reports bespoke scripts and holds allowlist entries to exact counts", () => {
  assert.deepEqual(lintPackage({ build: "vite build" }), []);
  assertDiagnostic(lintPackage({ "check:bundle": "bun check.ts" }), "defines bespoke scripts: check:bundle");
  assert.deepEqual(lintPackage({ evals: "braintrust eval" }, { allow: 1 }), []);
  assertDiagnostic(lintPackage({ evals: "braintrust eval", bench: "bun bench.ts" }, { allow: 1 }), "defines 2 bespoke scripts");
  assertDiagnostic(lintPackage({ build: "vite build" }, { allow: 1 }), "remove its package-scripts allowlist entry");
});

test("bespokeScripts accepts the task names it is given", () => {
  assert.deepEqual(bespokeScripts(manifest({ "build:js": "tsdown -F emit-js", evals: "braintrust eval" }), new Set(["build:js"])), [
    "evals",
  ]);
});

test("package-scripts accepts extra standard names from the names option", () => {
  const scripts = {
    "build:js": "tsdown -F emit-js",
    "build:types": "tsdown -F emit-dts",
  };

  assert.deepEqual(lintPackage(scripts, { names: ["build:js", "build:types"] }), []);
  assertDiagnostic(lintPackage(scripts), "defines bespoke scripts: build:js, build:types");
  assertDiagnostic(lintPackage({ "build:js": "bun build.ts" }, { names: ["build:js"] }), "defines bespoke scripts: build:js");
});
