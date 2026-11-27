import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { lintLayout } from "./lint.test-utils.ts";

const root = mkdtempSync(join(tmpdir(), "scripts-dir-"));
after(() => rmSync(root, { recursive: true, force: true }));

const code = "export const value = 1;\n";

test("no-scripts-directory reports every file in an unlisted scripts folder", () => {
  const diagnostics = lintLayout(root, "no-scripts-directory", {
    "package/scripts/sync.ts": code,
    "package/scripts/nested/plan.ts": code,
    "package/src/scripts.ts": code,
    "package/src/value.ts": code,
  });

  assert.deepEqual(diagnostics.map(({ file }) => file).toSorted(), [
    "package/scripts/nested/plan.ts",
    "package/scripts/sync.ts",
  ]);
  assert.match(diagnostics[0]?.message ?? "", /is a scripts folder/u);
});

test("no-scripts-directory holds an allowlist entry to its exact file count", () => {
  const diagnostics = lintLayout(
    root,
    "no-scripts-directory",
    {
      "exact/scripts/a.ts": code,
      "exact/scripts/run.sh": "echo run\n",
      "grown/scripts/a.ts": code,
      "grown/scripts/b.ts": code,
      "stale/scripts/a.ts": code,
    },
    { "exact/scripts": 2, "grown/scripts": 1, "stale/scripts": 2 },
  );

  const messages = new Map(diagnostics.map(({ file, message }) => [file.split("/")[0], message]));

  assert.equal(diagnostics.length, 2);
  assert.equal(messages.get("exact"), undefined);
  assert.match(messages.get("grown") ?? "", /holds 2 files/u);
  assert.match(messages.get("stale") ?? "", /lower its no-scripts-directory allowlist entry from 2 to 1/u);
});
