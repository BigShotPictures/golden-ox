import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import type { JSONType } from "zod";
import { lintLayout, ruleConfiguration } from "./lint.test-utils.ts";

const root = mkdtempSync(join(tmpdir(), "package-exports-"));
const binary = fileURLToPath(new URL("../../node_modules/.bin/oxlint", import.meta.url));
const preset = fileURLToPath(new URL("../../fixtures/oxlint.config.ts", import.meta.url));
const rule = "package-exports";
const filename = "src/nested/client.ts";
const source = "export {};\n";

after(() => rmSync(root, { recursive: true, force: true }));

interface Manifest {
  exports?: JSONType;
  imports?: Record<string, string>;
}

function lintPackage(manifest: Manifest, files: Record<string, string> = { [filename]: source }) {
  return lintLayout(root, rule, { "package.json": JSON.stringify(manifest), ...files });
}

function writeFixture(manifest: Manifest) {
  const directory = mkdtempSync(join(root, "fixture-"));
  const file = join(directory, filename);

  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(join(directory, "package.json"), JSON.stringify(manifest));
  writeFileSync(file, source);

  return file;
}

function lintFrom(cwd: string, config: string, file: string) {
  const result = spawnSync(binary, ["--config", config, "--threads", "1", file], { cwd, encoding: "utf8", timeout: 15_000 });

  if (result.error) {
    throw result.error;
  }

  assert.equal(result.stderr, "");

  return result;
}

for (const target of ["./src/*.ts", "./src/*.tsx", "./src/*", "./*.js", "./*", "./src/../src/*.mts"]) {
  test(`rejects root source wildcard ${target} through nested conditions`, () => {
    const diagnostics = lintPackage({
      exports: { "./*": { import: { monorepo: target, default: "./dist/*.js" } } },
    });

    assert.equal(diagnostics.length, 1);
    const [diagnostic] = diagnostics;
    assert.ok(diagnostic?.message.includes(target), diagnostic?.message);
  });
}

for (const target of ["./src/client.ts", "./src/schema/*.ts", "./src/*/index.ts", "./dist/*.js", "./*.json", "./src/*.css"]) {
  test(`allows explicit entrypoints, namespaces and assets: ${target}`, () => {
    assert.deepEqual(lintPackage({ exports: { "./*": target } }), []);
  });
}

test("checks fallback arrays while respecting null exclusions", () => {
  const diagnostics = lintPackage({ exports: { "./*": [null, "./src/*.ts"], "./private/*": null } });

  assert.equal(diagnostics.length, 1);
  const [diagnostic] = diagnostics;
  assert.ok(diagnostic?.message.includes("./src/*.ts"), diagnostic?.message);
});

test("allows private aliases and packages without exports", () => {
  assert.deepEqual(lintPackage({ imports: { "#*": "./src/*.ts" } }), []);
});

test("enforces the rule through global configuration without local options", () => {
  const file = writeFixture({ exports: { "./*": "./src/*.ts" } });
  const result = lintFrom(dirname(preset), preset, file);

  assert.equal(result.status, 1);
  assert.match(result.stdout, /golden-ox\(package-exports\)/u);
});

test("reports one manifest once however many of its files are linted", () => {
  const files = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`src/module-${index}.ts`, source]));
  const diagnostics = lintPackage({ exports: { "./*": "./src/*.ts" } }, files);

  assert.equal(diagnostics.length, 1);
});

test("finds the owning package when lint runs from a nested directory", () => {
  const file = writeFixture({ exports: { "./*": "./src/*.ts" } });
  const result = lintFrom(dirname(file), ruleConfiguration(root, rule), file);

  assert.equal(result.status, 1);
  assert.match(result.stdout, /package\.json exposes arbitrary implementation/u);
});
