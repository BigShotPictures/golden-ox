import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import config, { conformanceRules } from "./config.ts";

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

const sortKeys = (rules: Record<string, unknown> = {}) => Object.fromEntries(Object.entries(rules).sort(([a], [b]) => a.localeCompare(b)));

const severity = (value: unknown) => (Array.isArray(value) ? value[0] : value);

const diagnosticCode = (rule: string) => {
  const [plugin, name] = rule.includes("/") ? rule.split("/") : ["eslint", rule];
  return `${plugin === "nextjs" ? "next" : plugin}(${name})`;
};

const conformanceRulesFromUpstream = ["golden-ox/no-only-tests", "golden-ox/no-conditional-expect"];

const ownedRules = [
  ...new Set([
    ...Object.entries(conformanceRules)
      .filter(([, value]) => severity(value) !== "off")
      .map(([rule]) => rule),
    ...(config.overrides ?? [])
      .filter((override) => override.files.includes("**/{middleware,proxy}.{js,ts}"))
      .flatMap((override) => Object.keys(override.rules ?? {})),
    ...conformanceRulesFromUpstream,
  ]),
];

describe("preset", () => {
  describe("bad fixtures", () => {
    const report = oxlint("--format", "json", "bad") as Report;
    const badFiles = filesIn("bad");
    const ruleOf = (file: string) => ownedRules.find((rule) => file.startsWith(join("bad", rule, "/")));

    for (const rule of ownedRules) {
      it(`${rule} has a fixture`, () => {
        assert.ok(badFiles.some((file) => ruleOf(file) === rule), `Add a fixture in fixtures/bad/${rule}/`);
      });
    }

    for (const file of badFiles) {
      it(`${file} triggers its rule`, () => {
        const rule = ruleOf(file);
        assert.ok(rule, `${file} is not in a folder for a rule that the preset owns`);
        const codes = report.diagnostics.filter((diagnostic) => diagnostic.filename === file).map((diagnostic) => diagnostic.code);
        assert.ok(codes.includes(diagnosticCode(rule)), `Expected ${diagnosticCode(rule)}, got: ${codes.join(", ")}`);
      });
    }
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
