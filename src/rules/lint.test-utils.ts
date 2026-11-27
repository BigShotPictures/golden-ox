import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const binary = fileURLToPath(new URL("../../node_modules/.bin/oxlint", import.meta.url));
const plugin = fileURLToPath(new URL("../plugin.ts", import.meta.url));

const defaultRules = {
  style: "no-comments",
  types: "no-explicit-return-types",
  testing: "no-test-doubles",
};

type Diagnostic = {
  filename: string;
  severity: string;
  message: string;
  code: string;
  labels?: Array<{ span: { offset: number } }>;
};

type Report = { diagnostics: Array<Diagnostic>; number_of_files: number };

type LintResult = { status: number | null; output: string; code: string };

const ruleName = (target: string) =>
  target.includes("/") ? (target.split("/").at(-1) ?? target) : (defaultRules[target as keyof typeof defaultRules] ?? target);

const configFor = (rule: string, options?: Readonly<Record<string, unknown>>) =>
  JSON.stringify({
    categories: { correctness: "off" },
    jsPlugins: [{ name: "golden-ox", specifier: plugin }],
    rules: { [`golden-ox/${rule}`]: options === undefined ? "error" : ["error", options] },
  });

const run = (args: Array<string>, cwd?: string) => {
  const result = spawnSync(binary, ["--threads", "1", ...args], { cwd, encoding: "utf8", timeout: 30_000 });

  if (result.error) {
    throw result.error;
  }

  assert.equal(result.stderr, "");

  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`Oxlint exited with status ${result.status}: ${result.stdout}`);
  }

  return result;
};

function runLint(
  codes: ReadonlyArray<string>,
  fix = false,
  target = "testing",
  configuration?: string,
  filename = "fixture.tsx",
  typeAware = false,
): Array<LintResult> {
  const directory = mkdtempSync(join(tmpdir(), "golden-ox-rule-"));
  const files = codes.map((_, index) => join(directory, String(index), filename));
  const config = join(directory, "config.json");

  try {
    for (const [index, code] of codes.entries()) {
      const file = join(directory, String(index), filename);

      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, code);
    }

    writeFileSync(config, configFor(ruleName(target)));

    const result = run([
      "--config",
      configuration ?? config,
      ...(fix ? ["--fix"] : []),
      ...(typeAware ? ["--type-aware"] : []),
      ...(codes.length > 1 ? ["--format", "json"] : []),
      ...files,
    ]);

    if (codes.length === 1) {
      return files.map((file) => ({ status: result.status, output: result.stdout, code: readFileSync(file, "utf8") }));
    }

    const report = JSON.parse(result.stdout) as Report;

    assert.equal(report.number_of_files, codes.length);
    assert.ok(report.diagnostics.every(({ filename: path }) => files.includes(path)));
    assert.equal(result.status, report.diagnostics.some(({ severity }) => severity === "error") ? 1 : 0);

    return files.map((file) => {
      const diagnostics = report.diagnostics.filter(({ filename: path }) => path === file);

      return {
        status: diagnostics.some(({ severity }) => severity === "error") ? 1 : 0,
        output: JSON.stringify(diagnostics),
        code: readFileSync(file, "utf8"),
      };
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

type LintOptions = [fix?: boolean, target?: string, configuration?: string, filename?: string, typeAware?: boolean];

export function lint(code: string, ...options: LintOptions) {
  const [result] = runLint([code], ...options);

  if (!result) {
    throw new Error("Oxlint did not return a fixture result");
  }

  return result;
}

export function lintBatch(codes: ReadonlyArray<string>, ...options: LintOptions) {
  const results = runLint(codes, ...options);

  return codes.map((code, index) => {
    const result = results[index];

    if (!result) {
      throw new Error(`Oxlint did not return fixture ${index}`);
    }

    return [code, result] as const;
  });
}

export function ruleConfiguration(directory: string, rule: string, options?: Readonly<Record<string, unknown>>) {
  const file = join(directory, `${crypto.randomUUID()}.json`);

  writeFileSync(file, configFor(ruleName(rule), options));

  return file;
}

const lintedFile = /\.[cm]?[jt]sx?$/u;

export function lintLayout(
  root: string,
  rule: string,
  files: Record<string, string>,
  allow?: Record<string, number>,
  options: Readonly<Record<string, unknown>> = {},
) {
  const directory = mkdtempSync(join(root, "fixture-"));

  for (const [name, content] of Object.entries(files)) {
    const file = join(directory, name);

    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  const ruleOptions = allow
    ? {
        ...options,
        allow: Object.fromEntries(Object.entries(allow).map(([key, count]) => [`${basename(directory)}/${key}`, count])),
      }
    : Object.keys(options).length > 0
      ? options
      : undefined;

  const config = join(root, `${crypto.randomUUID()}.json`);

  writeFileSync(config, configFor(rule, ruleOptions));

  const linted = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && lintedFile.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted();

  if (linted.length === 0) {
    return [];
  }

  const result = run(["--config", config, "--format", "json", ...linted], root);
  const report = JSON.parse(result.stdout) as Report;
  const offset = (diagnostic: Diagnostic) => diagnostic.labels?.[0]?.span.offset ?? 0;

  return linted.flatMap((file) =>
    report.diagnostics
      .filter(({ filename }) => filename === file || join(root, filename) === file)
      .toSorted((a, b) => offset(a) - offset(b))
      .map(({ message }) => ({ message, file: file.slice(directory.length + 1) })),
  );
}
