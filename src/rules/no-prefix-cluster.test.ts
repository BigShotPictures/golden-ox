import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { lintLayout } from "./lint.test-utils.ts";

const root = mkdtempSync(join(tmpdir(), "prefix-cluster-"));
after(() => rmSync(root, { recursive: true, force: true }));

const moduleCode = "export const value = 1;\n";

function cluster(directory: string, stem: string, names: readonly string[]) {
  return Object.fromEntries(names.map((name) => [`${directory}/${stem}-${name}.ts`, moduleCode]));
}

test("no-prefix-cluster reports three prefixed modules once, counting tests with their module", () => {
  const diagnostics = lintLayout(root, "no-prefix-cluster", {
    "flat/trace.ts": moduleCode,
    "flat/trace-row.test.ts": moduleCode,
    ...cluster("flat", "trace", ["row", "list", "header"]),
    ...cluster("pair", "trace", ["row", "list"]),
  });

  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0]?.file, "flat/trace-header.ts");
  assert.match(
    diagnostics[0]?.message ?? "",
    /^4 modules in .*\/flat share the trace- prefix\. Group them in a trace\/ folder\.$/u,
  );
});

test("no-prefix-cluster skips routes, verb stems, folder stutter and non-TypeScript clusters", () => {
  assert.deepEqual(
    lintLayout(root, "no-prefix-cluster", {
      ...cluster("app/src/routes", "settings", ["a", "b", "c"]),
      ...cluster("hooks", "use", ["a", "b", "c"]),
      ...cluster("components/traces", "trace", ["row", "list", "header"]),
      ...cluster("chart-card/test", "chart", ["a", "b", "c"]),
      "sql/index.ts": moduleCode,
      "sql/mv-a.sql": "",
      "sql/mv-b.sql": "",
      "sql/mv-c.sql": "",
    }),
    [],
  );
});

test("no-prefix-cluster holds an allowlist entry to its exact count", () => {
  const diagnostics = lintLayout(
    root,
    "no-prefix-cluster",
    {
      ...cluster("exact", "span", ["a", "b", "c"]),
      ...cluster("grown", "span", ["a", "b", "c", "d"]),
      ...cluster("stale", "span", ["a", "b", "c"]),
      "resolved/index.ts": moduleCode,
      ...cluster("resolved/span", "span", ["a", "b", "c"]),
    },
    {
      "exact/span-*": 3,
      "grown/span-*": 3,
      "stale/span-*": 5,
      "resolved/span-*": 3,
    },
  );

  const messages = new Map(diagnostics.map(({ file, message }) => [file.split("/")[0], message]));

  assert.equal(diagnostics.length, 3);
  assert.equal(messages.get("exact"), undefined);
  assert.match(messages.get("grown") ?? "", /grew to 4 modules/u);
  assert.match(messages.get("stale") ?? "", /lower its no-prefix-cluster allowlist entry from 5 to 3/u);
  assert.match(messages.get("resolved") ?? "", /remove its no-prefix-cluster allowlist entry/u);
});
