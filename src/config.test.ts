import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import config from "./config.ts";

type Diagnostic = { code: string; filename: string };
type Report = { diagnostics: Array<Diagnostic>; number_of_files: number };
type ResolvedConfig = {
  categories: unknown;
  plugins: Array<string>;
  rules: Record<string, unknown>;
  overrides: Array<{ files: Array<string>; rules: Record<string, unknown> }>;
};

const fixtures = fileURLToPath(new URL("../fixtures/", import.meta.url));
const oxlintBin = fileURLToPath(new URL("../node_modules/.bin/oxlint", import.meta.url));

const oxlint = (...args: Array<string>) => {
  const { stdout, stderr } = spawnSync(oxlintBin, ["-c", "oxlint.config.ts", ...args], { cwd: fixtures, encoding: "utf8" });
  assert.ok(stdout, stderr);
  return JSON.parse(stdout) as unknown;
};

const filesIn = (dir: string) =>
  readdirSync(join(fixtures, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(fixtures, join(entry.parentPath, entry.name)));

const gitRootRules: Record<string, true> = { "golden-ox/no-github-scripts": true };

const codesAtGitRoot = (rule: string) => {
  const root = mkdtempSync(join(fixtures, "tmp-git-root-"));

  try {
    cpSync(join(fixtures, "bad", rule), root, { recursive: true });
    mkdirSync(join(root, ".git"));
    const { stdout, stderr } = spawnSync(oxlintBin, ["-c", join(fixtures, "oxlint.config.ts"), "--format", "json", "."], { cwd: root, encoding: "utf8" });
    assert.ok(stdout, stderr);
    return (JSON.parse(stdout) as Report).diagnostics.map((diagnostic) => diagnostic.code);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

const sortKeys = (rules: Record<string, unknown> = {}) => Object.fromEntries(Object.entries(rules).sort(([a], [b]) => a.localeCompare(b)));

const severity = (value: unknown) => (Array.isArray(value) ? value[0] : value);

const pluginCodes: Record<string, Array<string>> = { nextjs: ["next"], react: ["react", "react-hooks"] };

const diagnosticCodes = (rule: string) => {
  const [plugin, name] = rule.includes("/") ? rule.split("/") : ["eslint", rule];
  return (pluginCodes[plugin] ?? [plugin]).map((code) => `${code}(${name})`);
};

const enabledIn = (rules: Record<string, unknown> = {}) =>
  Object.entries(rules)
    .filter(([, value]) => severity(value) !== "off")
    .map(([rule]) => rule);

const activeRules = [...new Set([...enabledIn(config.rules), ...(config.overrides ?? []).flatMap((override) => enabledIn(override.rules))])];

const lintable = (file: string) => /\.[cm]?[jt]sx?$/.test(file);

describe("preset", () => {
  describe("bad fixtures", () => {
    const report = oxlint("--format", "json", "bad") as Report;
    const badFiles = filesIn("bad").filter(lintable);
    const ruleOf = (file: string) => activeRules.find((rule) => file.startsWith(join("bad", rule, "/")));

    for (const rule of activeRules) {
      it(`${rule} has a fixture that triggers it`, () => {
        const files = badFiles.filter((file) => ruleOf(file) === rule);
        assert.ok(files.length > 0, `Add a fixture in fixtures/bad/${rule}/`);
        const expected = diagnosticCodes(rule);
        const codes = gitRootRules[rule]
          ? codesAtGitRoot(rule)
          : report.diagnostics.filter((diagnostic) => files.includes(diagnostic.filename)).map((diagnostic) => diagnostic.code);
        assert.ok(
          codes.some((code) => expected.includes(code)),
          `Expected ${expected.join(" or ")} in fixtures/bad/${rule}/, got: ${[...new Set(codes)].join(", ")}`,
        );
      });
    }

    it("puts every bad fixture in a folder for an active rule", () => {
      assert.deepEqual(
        badFiles.filter((file) => !ruleOf(file)),
        [],
      );
    });
  });

  it("finds no problems in the clean app", () => {
    const report = oxlint("--format", "json", "clean") as Report;
    assert.equal(report.number_of_files, filesIn("clean").filter((file) => /\.tsx?$/.test(file)).length);
    assert.deepEqual(
      report.diagnostics.map((diagnostic) => `${diagnostic.filename}: ${diagnostic.code}`),
      [],
    );
  });

  it("matches the rule snapshot", (t) => {
    const resolved = oxlint("--print-config") as ResolvedConfig;
    t.assert.snapshot({
      categories: resolved.categories,
      plugins: [...resolved.plugins].sort(),
      rules: sortKeys(resolved.rules),
      overrides: resolved.overrides.map((override) => ({ files: override.files, rules: sortKeys(override.rules) })),
    });
  });
});
