import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const binary = fileURLToPath(new URL("../../node_modules/.bin/oxlint", import.meta.url));
const plugin = fileURLToPath(new URL("../plugin.ts", import.meta.url));
const preset = fileURLToPath(new URL("../../fixtures/oxlint.config.ts", import.meta.url));
let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "colocated-tests-"));

  write(
    "package.json",
    JSON.stringify({
      name: "@example/recovery",
      type: "module",
      imports: { "#/*": "./src/*" },
      exports: {
        "./repeated/*": "./src/*/*.ts",
        "./admission": {
          monorepo: "./src/recovery/admission.ts",
          default: "./dist/admission.js",
        },
        "./*": "./src/*.ts",
      },
    }),
  );

  write("src/recovery/admission.ts", "export const admit = true;");

  write("src/recovery/policy.ts", "export const policy = true;");

  write("src/publication/publish.ts", "export const publish = true;");

  write("src/app.ts", "export const app = true;");
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

function write(filename: string, content: string) {
  const target = join(directory, filename);

  mkdirSync(dirname(target), { recursive: true });

  writeFileSync(target, content);

  return target;
}

function lint(filename: string, code: string, repository = false) {
  const target = write(filename, code);

  const config = write(
    "config.json",
    JSON.stringify({
      categories: { correctness: "off" },
      jsPlugins: [{ name: "golden-ox", specifier: plugin }],
      rules: { "golden-ox/colocated-tests": "error" },
    }),
  );

  const result = spawnSync(
    binary,
    ["--config", repository ? preset : config, "--threads", "1", target],
    { encoding: "utf8", timeout: 15_000 },
  );

  if (result.error) {
    throw result.error;
  }

  assert.equal(result.stderr, "");

  return result;
}

for (const name of ["admission", "$&"]) {
  test(`resolves every wildcard literally for ${name}`, () => {
    write(`src/${name}/${name}.ts`, "export const subject = true;");

    const result = lint(
      `test/${name}.test.ts`,
      `import { subject } from "@example/recovery/repeated/${name}"; test("subject", () => subject);`,
    );

    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes(`src/${name}`), result.stdout);
  });
}

for (const [filename, specifier] of [
  ["src/recovery/admission.test.ts", "./admission"],
  ["src/recovery/tests/admission.test.ts", "../admission"],
  ["src/recovery/tests/boundaries/admission.node.test.ts", "../../admission"],
  ["src/recovery/__tests__/admission.browser.test.tsx", "../admission"],
]) {
  test(`accepts owned test ${filename}`, () => {
    assert.equal(
      lint(filename, `import { admit } from '${specifier}'; export { admit };`)
        .status,
      0,
    );
  });
}

for (const specifier of [
  "../src/recovery/admission",
  "../src/recovery/admission.js",
  "@example/recovery/admission",
  "@example/recovery/recovery/admission",
  "#/recovery/admission",
]) {
  test(`finds the owner through ${specifier}`, () => {
    const result = lint(
      "test/admission.test.ts",
      `import { admit } from '${specifier}'; export { admit };`,
    );

    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes("src/recovery"), result.stdout);
  });
}

test("rejects placing a test inside an unrelated source feature", () => {
  assert.equal(
    lint(
      "src/publication/admission.test.ts",
      "import { admit } from '../recovery/admission'; export { admit };",
    ).status,
    1,
  );
});

test("groups several modules in the same feature", () => {
  assert.equal(
    lint(
      "test/scenarios.test.ts",
      "import { admit } from '../src/recovery/admission'; import { policy } from '../src/recovery/policy'; export { admit, policy };",
    ).status,
    1,
  );
});

test("retains cross-feature integration tests", () => {
  assert.equal(
    lint(
      "test/scenarios.test.ts",
      "import { admit } from '../src/recovery/admission'; import { publish } from '../src/publication/publish'; export { admit, publish };",
    ).status,
    0,
  );
});

for (const filename of [
  "test/admission.integration.test.ts",
  "test/integration/admission.test.ts",
  "test/e2e/admission.test.ts",
]) {
  test(`rejects detached single-owner integration placement ${filename}`, () => {
    assert.equal(
      lint(
        filename,
        "import { admit } from '@example/recovery/admission'; export { admit };",
      ).status,
      1,
    );
  });
}

for (const runtime of ["cloudflare:workers", "cloudflare:test"]) {
  test(`rejects detached single-owner runtime suites using ${runtime}`, () => {
    assert.equal(
      lint(
        "test/admission.worker.test.ts",
        `import '${runtime}'; import { admit } from '@example/recovery/admission'; export { admit };`,
      ).status,
      1,
    );
  });
}

test("does not treat an application entry point as a module owner", () => {
  assert.equal(
    lint(
      "test/http.test.ts",
      "import { app } from '../src/app'; export { app };",
    ).status,
    0,
  );
});

test("enforces colocation through the repository configuration", () => {
  const result = lint(
    "test/admission.test.ts",
    'import { admit } from "@example/recovery/admission";\n\nexport { admit };\n',
    true,
  );

  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes("golden-ox(colocated-tests)"), result.stdout);
});

test("finds dynamically imported subjects", () => {
  assert.equal(
    lint(
      "test/admission.test.ts",
      "export const subject = import('../src/recovery/admission');",
    ).status,
    1,
  );
});

for (const extension of ["cjs", "cts"]) {
  test(`finds required subjects in ${extension} tests`, () => {
    const result = lint(
      `test/admission.test.${extension}`,
      "const { admit } = require('../src/recovery/admission'); module.exports = admit;",
    );

    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes("src/recovery"), result.stdout);
  });
}

test("accepts a colocated CommonJS test", () => {
  assert.equal(
    lint(
      "src/recovery/admission.test.cjs",
      "const { admit } = require('./admission'); module.exports = admit;",
    ).status,
    0,
  );
});

test("resolves the require condition of package exports", () => {
  write(
    "package.json",
    JSON.stringify({
      name: "@example/recovery",
      exports: {
        "./subject": {
          import: "./src/publication/publish.ts",
          require: "./src/recovery/admission.ts",
        },
      },
    }),
  );

  const result = lint(
    "test/admission.test.cjs",
    "module.exports = require('@example/recovery/subject');",
  );

  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes("src/recovery"), result.stdout);
  assert.ok(!result.stdout.includes("src/publication"), result.stdout);
});

test("finds TypeScript import-equals subjects", () => {
  assert.equal(
    lint(
      "test/admission.test.cts",
      "import subject = require('../src/recovery/admission'); export = subject;",
    ).status,
    1,
  );
});

for (const code of [
  "function run(require) { return require('../src/recovery/admission'); } module.exports = run;",
  "const require = (name) => name; module.exports = require('../src/recovery/admission');",
  "require.resolve('../src/recovery/admission');",
  "const subject = '../src/recovery/admission'; require(subject);",
  "import type Subject = require('../src/recovery/admission');",
]) {
  test(`ignores non-module require evidence: ${code}`, () => {
    assert.equal(lint("test/admission.test.cts", code).status, 0);
  });
}

test("retains cross-feature CommonJS integration tests", () => {
  assert.equal(
    lint(
      "test/scenario.test.cjs",
      "require('../src/recovery/admission'); require('../src/publication/publish');",
    ).status,
    0,
  );
});

for (const code of [
  "module.exports = require('./admission');",
  "import subject = require('./admission'); export = subject;",
]) {
  test(`follows CommonJS source companions: ${code}`, () => {
    write("src/recovery/setup.fixture.cts", code);

    const result = lint(
      "test/scenario.test.cjs",
      "module.exports = require('../src/recovery/setup.fixture.cts');",
    );

    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes("src/recovery"), result.stdout);
  });
}

for (const code of [
  "function run(require) { return require('./admission'); } module.exports = run;",
  "const { require } = { require: (name) => name }; module.exports = require('./admission');",
  "function run() { require('./admission'); var require; } module.exports = run;",
  "try {} catch (require) { require('./admission'); }",
  "{ const require = (name) => name; require('./admission'); }",
  "module.exports = function require() { return require('./admission'); };",
]) {
  test(`ignores shadowed require in a companion: ${code}`, () => {
    write("src/recovery/setup.fixture.cjs", code);

    assert.equal(
      lint(
        "test/scenario.test.ts",
        "import setup from '../src/recovery/setup.fixture.cjs'; export { setup };",
      ).status,
      0,
    );
  });
}

test("keeps unshadowed companion requires outside a local binding", () => {
  write(
    "src/recovery/setup.fixture.cjs",
    "function run(require) { return require('../publication/publish'); } module.exports = { run, subject: require('./admission') };",
  );

  const result = lint(
    "test/scenario.test.ts",
    "import setup from '../src/recovery/setup.fixture.cjs'; export { setup };",
  );

  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes("src/recovery"), result.stdout);
});

test("ignores type-only imports when identifying the subject", () => {
  assert.equal(
    lint(
      "test/scenarios.test.ts",
      "import type { admit } from '../src/recovery/admission'; export type Subject = typeof admit;",
    ).status,
    0,
  );
});

test("rejects generic tests inside an unrelated feature", () => {
  assert.equal(
    lint(
      "src/publication/scenarios.test.ts",
      "import { policy } from '../recovery/policy'; export { policy };",
    ).status,
    1,
  );
});

test("rejects detached single-owner Worker runtime projects", () => {
  assert.equal(
    lint(
      "test/worker/admission.test.ts",
      "import { admit } from '../../src/recovery/admission'; export { admit };",
    ).status,
    1,
  );
});

test("ignores stylesheet imports when identifying the subject", () => {
  write("src/publication/theme.css", "body {}");

  assert.equal(
    lint(
      "test/scenarios.test.ts",
      "import '../src/publication/theme.css'; import { policy } from '../src/recovery/policy'; export { policy };",
    ).status,
    1,
  );
});

test("resolves relative subjects when the package exports a single entry", () => {
  write(
    "package.json",
    JSON.stringify({ name: "@example/recovery", exports: "./src/app.ts" }),
  );

  assert.equal(
    lint(
      "test/admission.test.ts",
      "import { admit } from '../src/recovery/admission'; export { admit };",
    ).status,
    1,
  );
});

for (const [filename, helper] of [
  ["test/admission.test.ts", "admission.ts"],
  ["src/publication/admission.test.ts", "src/publication/admission.ts"],
]) {
  test(`ignores an unrelated same-stem neighbor at ${filename}`, () => {
    write(helper, "export const unrelated = true;");

    assert.equal(
      lint(
        filename,
        "import { admit } from '@example/recovery/admission'; export { admit };",
      ).status,
      1,
    );
  });
}

test("resolves realistic inherited aliases and fallback targets", () => {
  write(
    "config/base.json",
    JSON.stringify({
      compilerOptions: {
        baseUrl: "..",
        paths: { "@source/*": ["generated/*", "src/*"] },
      },
    }),
  );

  write(
    "tsconfig.json",
    '{ "extends": "./config/base.json", "include": ["src", "test"] }',
  );

  const result = lint(
    "test/admission.test.ts",
    "import { admit } from '@source/recovery/admission'; export { admit };",
  );

  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes("src/recovery"), result.stdout);
});

for (const filename of [
  "src/recovery/admission.integration.test.ts",
  "src/recovery/tests/worker/admission.test.ts",
  "src/recovery/tests/service-worker/admission.test.ts",
]) {
  test(`accepts locally owned runtime suites at ${filename}`, () => {
    assert.equal(
      lint(
        filename,
        "import 'cloudflare:test'; import { admit } from '@example/recovery/admission'; export { admit };",
      ).status,
      0,
    );
  });
}

for (const reverse of [false, true]) {
  test(`keeps an imported local subject when equal-stem imports are reversed: ${reverse}`, () => {
    write("src/publication/admission.ts", "export const local = true;");

    const imports = [
      "import { admit } from '../recovery/admission';",
      "import { local } from './admission';",
    ];

    assert.equal(
      lint(
        "src/publication/admission.test.ts",
        (reverse ? imports.toReversed() : imports).join("\n"),
      ).status,
      0,
    );
  });
}

for (const reverse of [false, true]) {
  test(`retains ambiguous equal-stem subjects regardless of import order: ${reverse}`, () => {
    write("src/publication/admission.ts", "export const local = true;");

    const imports = [
      "import { admit } from '../src/recovery/admission';",
      "import { local } from '../src/publication/admission';",
    ];

    assert.equal(
      lint(
        "test/admission.test.ts",
        (reverse ? imports.toReversed() : imports).join("\n"),
      ).status,
      0,
    );
  });
}

test("ignores shared test companions when identifying the owner", () => {
  write("src/publication/setup.test-utils.ts", "export const setup = true;");

  write("src/publication/data.fixture.ts", "export const fixture = true;");

  assert.equal(
    lint(
      "test/scenarios.test.ts",
      "import { policy } from '../src/recovery/policy'; import { setup } from '../src/publication/setup.test-utils'; import { fixture } from '../src/publication/data.fixture'; export { policy, setup, fixture };",
    ).status,
    1,
  );
});

test("retains shared harness tests without a production subject", () => {
  write("src/publication/setup.test-utils.ts", "export const setup = true;");

  assert.equal(
    lint(
      "test/scenarios.test.ts",
      "import { setup } from '../src/publication/setup.test-utils'; export { setup };",
    ).status,
    0,
  );
});

test("retains cross-feature runtime integration suites", () => {
  assert.equal(
    lint(
      "test/worker/scenarios.integration.test.ts",
      "import 'cloudflare:test'; import { admit } from '@example/recovery/admission'; import { publish } from '@example/recovery/publication/publish'; export { admit, publish };",
    ).status,
    0,
  );
});

for (const variant of ["node", "browser", "integration", "e2e"]) {
  test(`rejects a detached single-owner ${variant} variant`, () => {
    assert.equal(
      lint(
        `test/admission.${variant}.test.ts`,
        "import { admit } from '@example/recovery/admission'; export { admit };",
      ).status,
      1,
    );
  });
}

test("allows an explicit entrypoint exception with an incidental local helper", () => {
  assert.equal(
    lint(
      "test/http.worker.test.ts",
      "/* oxlint-disable golden-ox/colocated-tests -- Exercises the Worker HTTP entrypoint; policy supplies request setup. */\nimport { exports } from 'cloudflare:workers'; import { policy } from '../src/recovery/policy'; export const response = exports.default.fetch(new Request('https://example.com', { method: policy ? 'GET' : 'POST' }));",
    ).status,
    0,
  );
});

for (const support of ["test", "tests", "__tests__"]) {
  test(`ignores private helpers in local ${support} directories as implementation subjects`, () => {
    write(
      `src/publication/${support}/accepted-publication.ts`,
      "export const setup = true;",
    );

    assert.equal(
      lint(
        "test/scenarios.test.ts",
        `import { setup } from '../src/publication/${support}/accepted-publication'; export { setup };`,
      ).status,
      0,
    );

    assert.equal(
      lint(
        "test/scenarios.test.ts",
        `import { policy } from '../src/recovery/policy'; import { setup } from '../src/publication/${support}/accepted-publication'; export { policy, setup };`,
      ).status,
      1,
    );
  });
}

for (const name of ["scenario", "admission-scenario"]) {
  test(`accepts a local subject with sibling setup imports independently of test name: ${name}`, () => {
    assert.equal(
      lint(
        `src/recovery/${name}.browser.test.ts`,
        "import { admit } from './admission'; import { publish } from '../publication/publish'; export { admit, publish };",
      ).status,
      0,
    );
  });
}

for (const suffix of ["fixture", "test-utils"]) {
  test(`finds the local subject through a ${suffix} despite incidental imports`, () => {
    write(
      `src/recovery/setup.${suffix}.ts`,
      "import { admit } from './admission'; export const setup = () => admit;",
    );

    assert.equal(
      lint(
        "src/recovery/scenario.test.ts",
        `import { setup } from './setup.${suffix}'; import { publish } from '../publication/publish'; export { setup, publish };`,
      ).status,
      0,
    );
  });
}

for (const suffix of ["fixture", "test-utils"]) {
  test(`rejects a detached subject reached through a ${suffix}`, () => {
    write(
      `src/recovery/setup.${suffix}.ts`,
      "export { admit } from './admission';",
    );

    const result = lint(
      "test/scenario.worker.test.ts",
      `import { admit } from '../src/recovery/setup.${suffix}'; export { admit };`,
    );

    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes("src/recovery"), result.stdout);
  });
}

test("recognizes a local subject rendered by a shared parent fixture", () => {
  write("src/recovery/detail/page.ts", "export const page = true;");

  write(
    "src/recovery/pages.fixture.ts",
    "export { page } from './detail/page'; export { admit } from './admission';",
  );

  assert.equal(
    lint(
      "src/recovery/detail/scenario.test.ts",
      "import { page } from '../pages.fixture'; import { publish } from '../../publication/publish'; export { page, publish };",
    ).status,
    0,
  );
});

test("follows cyclic local fixture composition without following production dependencies", () => {
  write(
    "src/recovery/admission.ts",
    "export { publish as admit } from '../publication/publish';",
  );

  write(
    "src/recovery/first.fixture.ts",
    "export { second } from './second.fixture'; export { admit } from './admission';",
  );

  write(
    "src/recovery/second.fixture.ts",
    "export { admit as second } from './first.fixture';",
  );

  const result = lint(
    "test/scenario.test.ts",
    "import { second } from '../src/recovery/first.fixture'; export { second };",
  );

  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes("src/recovery"), result.stdout);
});

test("does not infer subjects from package test harness setup", () => {
  write(
    "test/runtime/setup.fixture.ts",
    "export const setup = () => import('../../src/recovery/admission');",
  );

  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { setup } from './runtime/setup.fixture'; export { setup };",
    ).status,
    0,
  );
});

test("ignores type-only companion imports when identifying subjects", () => {
  write(
    "src/recovery/setup.fixture.ts",
    "import type { admit } from './admission'; import { type policy } from './policy'; export type { publish } from '../publication/publish'; export const setup = true;",
  );

  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { setup } from '../src/recovery/setup.fixture'; export { setup };",
    ).status,
    0,
  );
});

test("does not infer a shared organizational folder as the subject of sibling features", () => {
  write("src/providers/auth/identity.ts", "export const identity = true;");

  write("src/providers/shell/startup.ts", "export const startup = true;");

  assert.equal(
    lint(
      "test/startup.test.ts",
      "import { identity } from '../src/providers/auth/identity'; import { startup } from '../src/providers/shell/startup'; export { identity, startup };",
    ).status,
    0,
  );
});

test("abstains when a fixture cannot be parsed instead of blaming incidental setup", () => {
  write("src/recovery/setup.fixture.ts", "export const broken = ;");

  assert.equal(
    lint(
      "src/recovery/scenario.test.ts",
      "import './setup.fixture'; import { publish } from '../publication/publish'; export { publish };",
    ).status,
    0,
  );
});

test("ignores inline type re-exports in companions", () => {
  write(
    "src/recovery/setup.fixture.ts",
    "export { type admit } from './admission'; export const setup = true;",
  );

  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { setup } from '../src/recovery/setup.fixture'; export { setup };",
    ).status,
    0,
  );
});

test("prefers local subprocess companions over parent fixture setup", () => {
  write("src/recovery/ledger.fixture.ts", "export { policy } from './policy';");

  write(
    "src/recovery/worker/worker.fixture.ts",
    "export const runWorker = true;",
  );

  assert.equal(
    lint(
      "src/recovery/worker/scenario.test.ts",
      "import { runWorker } from './worker.fixture'; import { policy } from '../ledger.fixture'; export { runWorker, policy };",
    ).status,
    0,
  );
});

test("keeps direct subjects enforceable when an opaque local companion exists", () => {
  write("src/publication/setup.fixture.ts", "export const setup = true;");

  assert.equal(
    lint(
      "src/publication/scenario.test.ts",
      "import { setup } from './setup.fixture'; import { admit } from '../recovery/admission'; export { setup, admit };",
    ).status,
    1,
  );
});

test("does not trace a local companion into another feature's setup", () => {
  write(
    "src/publication/setup.fixture.ts",
    "export { policy } from '../recovery/ledger.fixture';",
  );

  write("src/recovery/ledger.fixture.ts", "export { policy } from './policy';");

  assert.equal(
    lint(
      "src/publication/scenario.test.ts",
      "import { policy } from './setup.fixture'; export { policy };",
    ).status,
    0,
  );
});

test("ignores nonlocal schema imports in runtime companions", () => {
  write(
    "src/scenario.fixture.ts",
    "import { policy } from './recovery/policy'; export const run = () => policy;",
  );

  assert.equal(
    lint(
      "src/scenario.test.ts",
      "import { run } from './scenario.fixture'; export { run };",
    ).status,
    0,
  );
});

test("ignores direct inline type-only imports", () => {
  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { type admit } from '../src/recovery/admission'; export type Subject = typeof admit;",
    ).status,
    0,
  );
});

test("retains value evidence in a mixed type and value import", () => {
  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { type admit, policy } from '../src/recovery/policy'; export { policy };",
    ).status,
    1,
  );
});

test("traces dynamic subjects within a source-local test companion", () => {
  write(
    "src/recovery/setup.fixture.ts",
    "export const setup = () => import('./admission');",
  );

  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { setup } from '../src/recovery/setup.fixture'; export { setup };",
    ).status,
    1,
  );
});

for (const crossFeature of [
  "export { harness } from '../../../test/harness.fixture';",
  "export { harness } from '../../publication/harness.fixture';",
  "export { publish } from '../../publication/publish';",
]) {
  test(`does not assign remote composite fixture ownership: ${crossFeature}`, () => {
    write("test/harness.fixture.ts", "export const harness = true;");

    write("src/publication/harness.fixture.ts", "export const harness = true;");

    write(
      "src/recovery/test/scenario.fixture.ts",
      `export { admit } from '../admission'; ${crossFeature}`,
    );

    assert.equal(
      lint(
        "test/scenario.test.ts",
        "import { admit } from '../src/recovery/test/scenario.fixture'; export { admit };",
      ).status,
      0,
    );
  });
}

test("retains local evidence from composite fixtures", () => {
  write(
    "src/recovery/setup.fixture.ts",
    "export { admit } from './admission'; export { publish } from '../publication/publish';",
  );

  assert.equal(
    lint(
      "src/recovery/scenario.test.ts",
      "import { admit } from './setup.fixture'; import { publish } from '../publication/publish'; export { admit, publish };",
    ).status,
    0,
  );
});

test("treats source fixtures combined with package harnesses as ambiguous", () => {
  write("test/harness.fixture.ts", "export const harness = true;");

  write(
    "src/recovery/setup.fixture.ts",
    "export { admit } from './admission';",
  );

  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { harness } from './harness.fixture'; import { admit } from '../src/recovery/setup.fixture'; export { harness, admit };",
    ).status,
    0,
  );
});

test("package harnesses do not exempt direct production subjects", () => {
  write("test/harness.fixture.ts", "export const harness = true;");

  assert.equal(
    lint(
      "test/scenario.test.ts",
      "import { harness } from './harness.fixture'; import { admit } from '../src/recovery/admission'; export { harness, admit };",
    ).status,
    1,
  );
});
