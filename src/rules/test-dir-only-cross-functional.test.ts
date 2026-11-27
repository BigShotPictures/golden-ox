import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { lintLayout } from "./lint.test-utils.ts";

const root = mkdtempSync(join(tmpdir(), "test-dir-"));
after(() => rmSync(root, { recursive: true, force: true }));

const unit =
  'import assert from "node:assert/strict";\nimport { test } from "node:test";\nimport { value } from "../src/value";\ntest("value", () => { assert.equal(value, 1); });\n';

function workspace(name: string, tests: Record<string, string>) {
  return {
    [`${name}/package.json`]: JSON.stringify({ name, type: "module" }),
    [`${name}/src/value.ts`]: "export const value = 1;\n",
    ...Object.fromEntries(Object.entries(tests).map(([file, code]) => [`${name}/${file}`, code])),
  };
}

test("test-dir-only-cross-functional reports unit tests in test directories", () => {
  const diagnostics = lintLayout(root, "test-dir-only-cross-functional", {
    ...workspace("package", {
      "test/value.test.ts": unit,
      "src/area/area.ts": "export const area = 1;\n",
      "src/area/test/area.test.ts": 'import { area } from "../area";\nexport const checked = area;\n',
    }),
  });

  assert.deepEqual(diagnostics.map(({ file }) => file).toSorted(), [
    "package/src/area/test/area.test.ts",
    "package/test/value.test.ts",
  ]);
  assert.match(
    diagnostics[0]?.message ?? "",
    /test directories hold only end-to-end, integration, Worker runtime and black-box suites/u,
  );
});

test("test-dir-only-cross-functional accepts colocated, black-box and cross-functional suites", () => {
  assert.deepEqual(
    lintLayout(root, "test-dir-only-cross-functional", {
      ...workspace("package", {
        "src/value.test.ts": unit.replace("../src/value", "./value"),
        "test/black-box.test.ts":
          'import assert from "node:assert/strict";\nimport { test } from "node:test";\ntest("runs", () => { assert.equal(1, 1); });\n',
        "test/value.integration.test.ts": unit,
        "test/e2e/value.test.ts": unit.replaceAll("../src", "../../src"),
        "test/worker.test.ts": `import { SELF } from "cloudflare:test";\n${unit}await SELF.fetch("https://example.com");\n`,
      }),
    }),
    [],
  );
});

test("test-dir-only-cross-functional accepts suites matching configured cross-functional patterns", () => {
  const files = workspace("package", {
    "test/harness.test.ts": `import { startHarness } from "@acme/harness";\n${unit}`,
  });

  assert.deepEqual(
    lintLayout(root, "test-dir-only-cross-functional", files, undefined, {
      crossFunctional: ["[\"']@acme/harness[\"']"],
    }),
    [],
  );
  assert.deepEqual(
    lintLayout(root, "test-dir-only-cross-functional", files).map(({ file }) => file),
    ["package/test/harness.test.ts"],
  );
});

test("test-dir-only-cross-functional holds an allowlist entry to its exact count", () => {
  const diagnostics = lintLayout(
    root,
    "test-dir-only-cross-functional",
    {
      ...workspace("exact", { "test/a.test.ts": unit, "test/b.test.ts": unit }),
      ...workspace("grown", { "test/a.test.ts": unit, "test/b.test.ts": unit }),
      ...workspace("stale", { "test/a.test.ts": unit }),
      ...workspace("resolved", {
        "test/a.integration.test.ts": unit,
        "src/value.test.ts": unit.replace("../src/value", "./value"),
      }),
    },
    {
      "exact/test": 2,
      "grown/test": 1,
      "stale/test": 2,
      "resolved/test": 1,
    },
  );

  const messages = new Map(diagnostics.map(({ file, message }) => [file.split("/")[0], message]));

  assert.equal(diagnostics.length, 3);
  assert.equal(messages.get("exact"), undefined);
  assert.match(messages.get("grown") ?? "", /holds 2 unit tests/u);
  assert.match(messages.get("stale") ?? "", /lower its test-dir-only-cross-functional allowlist entry from 2 to 1/u);
  assert.match(messages.get("resolved") ?? "", /remove its test-dir-only-cross-functional allowlist entry/u);
});
