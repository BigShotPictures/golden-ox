import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ruleConfiguration } from "./lint.test-utils.ts";

const binary = fileURLToPath(new URL("../../node_modules/.bin/oxlint", import.meta.url));
const root = mkdtempSync(join(tmpdir(), "declared-inputs-"));

const files = {
  "package.json": { workspaces: { packages: ["pkgs/*"] } },
  "turbo.json": {
    tasks: { test: { inputs: ["$TURBO_DEFAULT$", "$TURBO_ROOT$/shared/**"] } },
  },
  "pkgs/app/package.json": {
    name: "@fixture/app",
    scripts: { test: "vitest run" },
    devDependencies: { "@fixture/lib": "workspace:*" },
  },
  "pkgs/app/turbo.json": {
    extends: ["//"],
    tasks: {
      test: {
        inputs: [
          "$TURBO_EXTENDS$",
          "!$TURBO_ROOT$/shared/**/*.generated.json",
          "$TURBO_ROOT$/iac/declared/**",
          "!../../iac/declared/generated",
          "$TURBO_ROOT$/workers/*/wrangler.jsonc",
        ],
      },
    },
  },
  "pkgs/lib/package.json": { name: "@fixture/lib" },
  "pkgs/other/package.json": { name: "@fixture/other" },
  "iac/declared/a.json": {},
  "iac/declared/generated/a.json": {},
  "shared/a.json": {},
  "shared/a.generated.json": {},
  "pkgs/routes/package.json": {
    name: "@fixture/routes",
    scripts: { test: "vitest run" },
  },
};

before(() => {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });

    writeFileSync(join(root, path), JSON.stringify(content));
  }

  mkdirSync(join(root, ".git"));

  mkdirSync(join(root, "pkgs/app/src"), { recursive: true });

  writeFileSync(
    join(root, "pkgs/app/src/data.contract.test.js"),
    'import "./contract-data.fixture.js";',
  );

  writeFileSync(
    join(root, "pkgs/app/src/unit.test.js"),
    'import "./unit-data.fixture.js";',
  );

  mkdirSync(join(root, "pkgs/routes/app/demo/embed.js"), { recursive: true });

  writeFileSync(
    join(root, "pkgs/routes/app/demo/embed.js/route.ts"),
    "export const GET = 1;",
  );
});

after(() => rmSync(root, { recursive: true, force: true }));

const imports = `import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
`;

const testFile = "pkgs/app/src/route.test.js";

type Diagnostic = {
  message: string;
  labels?: { span: { offset: number } }[];
};

function lint(code: string, file = testFile, allow?: Record<string, number>) {
  const filename = join(root, file);
  const config = ruleConfiguration(root, "declared-test-inputs", allow && { allow });

  writeFileSync(filename, `${imports}${code}`);

  const result = spawnSync(
    binary,
    ["--threads", "1", "--config", config, "--format", "json", filename],
    { cwd: root, encoding: "utf8", timeout: 30_000 },
  );

  if (result.error) {
    throw result.error;
  }

  assert.equal(result.stderr, "");
  assert.ok(result.status === 0 || result.status === 1, result.stdout);

  const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: Diagnostic[] };

  return diagnostics
    .toSorted(
      (a, b) =>
        (a.labels?.[0]?.span.offset ?? 0) - (b.labels?.[0]?.span.offset ?? 0) ||
        a.message.localeCompare(b.message),
    )
    .map(
      ({ message }) =>
        /Add "\$TURBO_ROOT\$\/(?<input>[^"]+)"/u.exec(message)?.groups?.[
          "input"
        ] ??
        /reads (?<path>.+?), outside/u.exec(message)?.groups?.["path"] ??
        message,
    );
}

for (const [code, paths] of [
  [
    'readFileSync(resolve(import.meta.dirname, "../../../iac/other/state.json"));',
    ["iac/other/state.json"],
  ],
  [
    'readFileSync(new URL("../../../iac/other/state.json", import.meta.url));',
    ["iac/other/state.json"],
  ],
  [
    'const root = resolve(import.meta.dirname, "../../.."); readFileSync(resolve(root, "pkgs/other/src/index.js"));',
    ["pkgs/other/src/index.js"],
  ],
  ['readFileSync("../../iac/other/state.json");', ["iac/other/state.json"]],
  [
    'const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim(); execFileSync("git", ["grep", "-l", "createTestHarness", "--", "src"], { cwd: root });',
    ["src"],
  ],
  [
    'const root = execFileSync("git", ["rev-parse", "--show-toplevel"]).toString().trim(); execFileSync("git", ["ls-files", "**/package.json"], { cwd: root });',
    ["**/package.json"],
  ],
  [
    'const repository = (path) => readFileSync(resolve(import.meta.dirname, "../../..", path)); repository("iac/other/b.json");',
    ["iac/other/b.json"],
  ],
  [
    'readFileSync(resolve(import.meta.dirname, "../../../iac/declared/state.json"));',
    ["iac/declared/state.json"],
  ],
  [
    'readFileSync(resolve(import.meta.dirname, "../../lib/src/index.js"));',
    ["pkgs/lib/src/index.js"],
  ],
  [
    'const root = resolve(import.meta.dirname, "../../.."); for (const name of ["a"]) readFileSync(resolve(root, "workers", name, "wrangler.jsonc"));',
    ["workers/a/wrangler.jsonc"],
  ],
] as const) {
  test(`reports a read outside the package: ${code}`, () => {
    assert.deepEqual(lint(code), paths);
  });
}

for (const code of [
  'const root = resolve(import.meta.dirname, "../../.."); const units = ["iac/a.hcl", "iac/b.hcl"]; const read = (unit) => readFileSync(join(root, unit)); for (const unit of units) read(unit);',
  'const root = resolve(import.meta.dirname, "../../.."); const read = (unit) => readFileSync(join(root, unit)); ["iac/a.hcl", "iac/b.hcl"].flatMap((unit) => read(unit));',
]) {
  test(`reports each element of a literal array a helper reads in a loop: ${code}`, () => {
    assert.deepEqual(lint(code), ["iac/a.hcl, iac/b.hcl"]);
  });
}

for (const code of [
  'readFileSync(resolve(import.meta.dirname, "fixture.json"));',
  'const root = resolve(import.meta.dirname, "../../.."); export const all = (file) => readFileSync(resolve(root, file));',
  'mkdtempSync(resolve(import.meta.dirname, "../../../.tmp-"));',
  'execFileSync("git", ["grep", "-l", "needle", "--", "src"]);',
]) {
  test(`allows own, unresolvable and write paths: ${code}`, () => {
    assert.deepEqual(lint(code), []);
  });
}

test("checks only test code", () => {
  assert.deepEqual(
    lint(
      'readFileSync(resolve(import.meta.dirname, "../../../iac/other/state.json"));',
      "pkgs/app/src/route.js",
    ),
    [],
  );
});

test("reports reads in a new editor buffer before it is saved", { timeout: 5_000 }, async ({ signal }) => {
  const configPath = ruleConfiguration(root, "declared-test-inputs");
  const workspaceUri = pathToFileURL(root).href;
  const uri = pathToFileURL(join(root, "pkgs/app/src/new.test.js")).href;
  const server = spawn(binary, ["--threads", "1", "--lsp"], { cwd: root, signal });
  server.on("error", (error) => server.stdout.destroy(error));

  function send(message: Record<string, unknown>) {
    const body = JSON.stringify({ jsonrpc: "2.0", ...message });
    server.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  }

  try {
    send({
      id: 1,
      method: "initialize",
      params: {
        capabilities: {},
        workspaceFolders: [{ uri: workspaceUri, name: "fixture" }],
        initializationOptions: [{ workspaceUri, options: { configPath } }],
      },
    });

    let pending = Buffer.alloc(0);
    for await (const chunk of server.stdout) {
      pending = Buffer.concat([pending, chunk]);
      for (let headerEnd = pending.indexOf("\r\n\r\n"); headerEnd !== -1; headerEnd = pending.indexOf("\r\n\r\n")) {
        const size = /Content-Length: (\d+)/iu.exec(pending.toString("utf8", 0, headerEnd))?.[1];
        assert.ok(size);
        const end = headerEnd + 4 + Number(size);
        if (pending.length < end) break;
        const { id, method, params } = JSON.parse(pending.toString("utf8", headerEnd + 4, end));
        pending = pending.subarray(end);

        if (id === 1) {
          send({ method: "initialized", params: {} });
          send({
            method: "textDocument/didOpen",
            params: {
              textDocument: {
                uri,
                languageId: "javascript",
                version: 1,
                text: `${imports}readFileSync(resolve(import.meta.dirname, "../../../iac/other/state.json"));`,
              },
            },
          });
        } else if (method === "textDocument/publishDiagnostics" && params.uri === uri) {
          assert.equal(params.diagnostics.length, 1);
          assert.match(params.diagnostics[0].message, /reads iac\/other\/state\.json, outside pkgs\/app/u);
          return;
        }
      }
    }

    assert.fail("Oxlint exited before publishing diagnostics");
  } finally {
    server.kill();
  }
});

const twoReads =
  'readFileSync(resolve(import.meta.dirname, "../../../iac/declared/a.json")); readFileSync(resolve(import.meta.dirname, "../../../iac/other/b.json"));';

test("an allowlisted file still declares each read as a Turbo test input", () => {
  assert.deepEqual(lint(twoReads, testFile, { [testFile]: 2 }), [
    "iac/other/b.json",
  ]);
});

test("an allowlisted file with fully declared reads passes", () => {
  assert.deepEqual(
    lint(
      'readFileSync(resolve(import.meta.dirname, "../../../iac/declared/a.json"));',
      testFile,
      { [testFile]: 1 },
    ),
    [],
  );
});

test("reports reads that Turbo excludes from inherited and local inputs", () => {
  assert.deepEqual(
    lint(
      [
        "iac/declared/a.json",
        "iac/declared/generated/a.json",
        "shared/a.json",
        "shared/a.generated.json",
      ]
        .map((path) => `readFileSync(resolve(import.meta.dirname, "../../../${path}"));`)
        .concat('execFileSync("git", ["ls-files", "--", "shared"], { cwd: resolve(import.meta.dirname, "../../..") });')
        .join("\n"),
      testFile,
      { [testFile]: 5 },
    ),
    ["iac/declared/generated/a.json", "shared/a.generated.json", "shared"],
  );
});

test("the allowlist only shrinks: a new read past the count is reported", () => {
  assert.deepEqual(lint(twoReads, testFile, { [testFile]: 1 }), [
    "iac/declared/a.json",
    "iac/other/b.json",
  ]);
});

test("an allowlist entry above the file's reads is stale", () => {
  assert.deepEqual(lint(twoReads, testFile, { [testFile]: 3 }), [
    `${testFile} now makes 2 out-of-package reads; lower its declared-test-inputs allowlist entry to 2, or remove it at 0.`,
  ]);
});

test("a repository-wide git scan from the root is a read outside the package", () => {
  assert.equal(
    lint(
      'const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim(); execFileSync("git", ["ls-files"], { cwd: root });',
    ).length,
    1,
  );
});

test("a loop variable inside a template argument expands per element", () => {
  assert.deepEqual(
    lint(
      'const root = resolve(import.meta.dirname, "../../.."); const read = (file) => readFileSync(join(root, file)); for (const unit of ["a", "b"]) read(`iac/${unit}.hcl`);',
    ),
    ["iac/a.hcl, iac/b.hcl"],
  );
});

const loopReads =
  'const root = resolve(import.meta.dirname, "../../.."); for (const name of ["a", "b"]) readFileSync(resolve(root, "services", name, "wrangler.jsonc"));';

test("the allowlist counts each path a loop reads, not the read call", () => {
  assert.deepEqual(lint(loopReads, testFile, { [testFile]: 1 }), [
    "services/a/wrangler.jsonc, services/b/wrangler.jsonc",
  ]);
});

test("an allowlisted loop reports every undeclared path", () => {
  assert.deepEqual(lint(loopReads, testFile, { [testFile]: 2 }), [
    "services/a/wrangler.jsonc",
    "services/b/wrangler.jsonc",
  ]);
});

test("an allowlist entry for a file the rule no longer checks is stale", () => {
  assert.deepEqual(
    lint("export const value = 1;", "pkgs/app/src/route.js", {
      "pkgs/app/src/route.js": 1,
    }),
    [
      "pkgs/app/src/route.js now makes 0 out-of-package reads; lower its declared-test-inputs allowlist entry to 0, or remove it at 0.",
    ],
  );
});

const outsideRead =
  'readFileSync(resolve(import.meta.dirname, "../../../iac/other/state.json"));';

for (const [file, paths] of [
  ["pkgs/app/src/contract-data.fixture.js", []],
  ["pkgs/app/src/unit-data.fixture.js", ["iac/other/state.json"]],
] as const) {
  test(`a helper that only contract tests import is skipped, other helpers are checked: ${file}`, () => {
    assert.deepEqual(lint(outsideRead, file), paths);
  });
}

test("a second lint of a helper gives the same result", () => {
  const file = "pkgs/app/src/contract-data.fixture.js";

  assert.deepEqual(lint(outsideRead, file), lint(outsideRead, file));
});

test("a directory named like a source file is not read as a source", () => {
  assert.deepEqual(lint(outsideRead, "pkgs/routes/app/helper.fixture.js"), [
    "iac/other/state.json",
  ]);
});
