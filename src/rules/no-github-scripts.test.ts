import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { lintLayout } from "./lint.test-utils.ts";

const root = mkdtempSync(join(tmpdir(), "no-github-scripts-"));
after(() => rmSync(root, { recursive: true, force: true }));

function lintRepository(files: readonly string[]) {
  const directory = mkdtempSync(join(root, "repository-"));

  mkdirSync(join(directory, ".git"));

  for (const file of files) {
    const path = join(directory, file);

    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "");
  }

  return lintLayout(directory, "no-github-scripts", { "src/index.ts": "export const value = 1;" }).map(({ message }) => message);
}

test("reports script files anywhere under .github", () => {
  assert.deepEqual(
    lintRepository([
      ".github/workflows/ci.yml",
      ".github/scripts/release.ts",
      ".github/actions/setup/run.sh",
      ".github/tools/report.py",
    ]),
    [
      "Forbidden files in .github: .github/actions/setup/run.sh, .github/scripts/release.ts, .github/tools/report.py. Use native tool features and maintained GitHub Actions instead of repository-owned CI scripts.",
    ],
  );
});

test("accepts workflow and action metadata", () => {
  assert.deepEqual(
    lintRepository([".github/workflows/ci.yml", ".github/actions/setup/action.yml", ".github/CODEOWNERS"]),
    [],
  );
});

test("accepts a repository without .github", () => {
  assert.deepEqual(lintRepository([]), []);
});
