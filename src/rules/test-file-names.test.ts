import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { lint, lintLayout } from "./lint.test-utils.ts";

const root = mkdtempSync(join(tmpdir(), "test-file-names-"));
after(() => rmSync(root, { recursive: true, force: true }));

const code = "export {};\n";

for (const filename of [
  "src/recovery/admission.ts",
  "src/recovery/admission.test.ts",
  "src/recovery/admission.browser.test.tsx",
  "src/recovery/admission.fixture.ts",
  "src/recovery/admission.fixture.tsx",
  "src/recovery/admission.test-utils.ts",
  "src/routes/-session.fixture.tsx",
  "src/fixtures/population.ts",
  "src/fixture-rows.ts",
  "src/table-helpers.ts",
  "test/recovery/admission.test.ts",
  "test/e2e/sign-in.e2e.ts",
]) {
  test(`accepts ${filename}`, () => {
    assert.deepEqual(lintLayout(root, "test-file-names", { "package.json": "{}", [filename]: code }), []);
  });
}

for (const [filename, message] of [
  ["src/admission.spec.ts", "<subject>.test.ts"],
  ["src/admission.tests.tsx", "<subject>.test.ts"],
  ["src/admission-fixture.ts", "<subject>.fixture.ts"],
  ["src/admission-fixtures.ts", "<subject>.fixture.ts"],
  ["src/admission.fixtures.ts", "<subject>.fixture.ts"],
  ["src/fixtures.ts", "<subject>.fixture.ts"],
  ["src/routes/-fixture.ts", "<subject>.fixture.ts"],
  ["src/admission.test-helper.ts", "<subject>.test-utils.ts"],
  ["src/admission.helper.ts", "<subject>.test-utils.ts"],
  ["src/admission.mock.tsx", "<subject>.test-utils.ts"],
  ["src/admission.harness.ts", "<subject>.test-utils.ts"],
  ["src/tests/admission.test.ts", "not tests"],
  ["src/__tests__/admission.test.ts", "not __tests__"],
]) {
  test(`rejects ${filename}`, () => {
    const diagnostics = lintLayout(root, "test-file-names", { "package.json": "{}", [filename]: code });

    assert.ok(diagnostics.some((diagnostic) => diagnostic.message.includes(message)), JSON.stringify(diagnostics));
  });
}

test("ignores test-named ancestors outside the owning package", () => {
  assert.deepEqual(
    lintLayout(root, "test-file-names", {
      "package.json": "{}",
      "tests/package/package.json": "{}",
      "tests/package/src/policy.ts": code,
    }),
    [],
  );
});

test("enforces the rule through the repository configuration", () => {
  const configuration = fileURLToPath(new URL("../../fixtures/oxlint.config.ts", import.meta.url));
  const result = lint(code, false, "test-file-names", configuration, "src/admission.spec.ts");

  assert.equal(result.status, 1);
  assert.match(result.output, /golden-ox\(test-file-names\)/u);
});
