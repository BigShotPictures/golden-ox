import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const rule = "no-comments";
const directory = mkdtempSync(join(tmpdir(), "oxlint-comments-"));
after(() => rmSync(directory, { recursive: true, force: true }));

const config = ruleConfiguration(directory, rule, { publicApi: ["/packages/public/"] });
const defaultConfig = ruleConfiguration(directory, rule);
const safetyConfig = ruleConfiguration(directory, rule, { allow: ["WARNING", "SAFETY"] });
const safetyOnlyConfig = ruleConfiguration(directory, rule, { allow: ["SAFETY"] });

const functional = [
  "#!/usr/bin/env bun\nexport const count = 1;",
  "// oxlint-disable-next-line no-console\nconsole.log('ready');",
  "/* eslint-disable no-console */\nconsole.log('ready');\n/* eslint-enable no-console */",
  "// @ts-expect-error -- Invalid wire data\nconst count: number = 'bad';",
  "// @ts-ignore\nconst count: number = 'bad';",
  "// @ts-nocheck\nexport const count = 1;",
  "// prettier-ignore\nexport const count = 1;",
  "// nosemgrep: security.rule -- Input is escaped.\nexport const count = 1;",
  "/* v8 ignore next */\nexport const count = 1;",
  "/* c8 ignore start */\nexport const count = 1;\n/* c8 ignore stop */",
  "/* istanbul ignore file */\nexport const count = 1;",
  "export const count = /* @__PURE__ */ countItems();",
  "export const count = /* #__PURE__ */ countItems();",
  "export const count = /* #__INLINE__ */ countItems();",
  "/* @__NO_SIDE_EFFECTS__ */\nexport function count() { return 1; }",
  "import(/* webpackChunkName: 'sdk' */ './sdk');",
  "import(/* @vite-ignore */ path);",
  "// @boundaries-ignore k6 runtime module\nimport { check } from 'k6';",
  "/// <reference types='node' />\nexport const count = 1;",
  "/* @jsxImportSource react */\nexport const view = <div />;",
  "// SPDX-License-Identifier: MIT\nexport const count = 1;",
  "/**\n * @license MIT\n * Copyright 2026 Example\n */\nexport const count = 1;",
  "/*! @license MIT */\nexport const count = 1;",
  "/*\n * Copyright 2026 Example\n * SPDX-License-Identifier: MIT\n */\nexport const count = 1;",
  "export const count = 1;\n//# sourceMappingURL=sdk.js.map",
  "// WARNING: Retrying this operation charges the customer twice.\ncharge();",
  "const comment = '// ordinary comment';\nconst url = 'https://example.com';",
];

const forbidden = [
  "// Count the items\nexport const count = 1;",
  "/* Count the items */\nexport const count = 1;",
  "/** Count the items. */\nexport const count = 1;",
  "/*\n * Why this implementation exists.\n * More rationale.\n */\nexport const count = 1;",
  "// TODO: remove later\nexport const count = 1;",
  "// WARNING:\nexport const count = 1;",
  "// warning: retrying charges twice\ncharge();",
  "/* WARNING: Retrying charges twice. */\ncharge();",
  "/* WARNING: Retrying\ncharges twice. */\ncharge();",
  "// WARNING: Retrying charges twice.\n// More rationale\ncharge();",
  "// This mentions @ts-ignore but is prose.\nexport const count = 1;",
  "// prettier-ignore-this-explanation\nexport const count = 1;",
  "// webpack is the bundler\nexport const count = 1;",
  "// SAFETY: the caller validated the payload.\nexport const value = input as Payload;",
  "export const view = <div>{/* Explain the view */}</div>;",
];

for (const [code, result] of lintBatch(functional, true, rule, config)) {
  test(`preserves functional comments and warnings: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
    assert.equal(result.code, code);
  });
}

for (const [code, result] of lintBatch(forbidden, true, rule, config)) {
  test(`reports prohibited comments without deleting source: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes("Remove this comment"), result.output);
    assert.equal(result.code, code);
  });
}

const publicFile = "packages/public/sdk/src/subject.tsx";

const publicDocumentation = [
  "/** Counts items. */\nexport function count() { return 1; }",
  "/** Counts items. */\n// oxlint-disable-next-line no-unused-vars\nexport function count() { return 1; }",
  "/** Counts items. */\n/* eslint-disable no-unused-vars */\n// prettier-ignore\nexport function count() { return 1; }",
  "/** Counts items. */\nexport const count = () => 1;",
  "/** Counts items. */\nfunction count() { return 1; }\nexport { count };",
  "/** Counts items. */\nconst count = () => 1;\nexport { count as total };",
  "/** Counts items. */\nfunction count() { return 1; }\nexport default count;",
  "/** Counts items. */\nexport default function count() { return 1; }",
  "/** Options. */\nexport interface Options { /** Retry limit. */ retries: number; }",
  "export type Options = { /** Retry limit. */ retries: number; };",
  "interface Options { /** @deprecated Use attempts. */ retries: number; }\nexport function count(options: Options) { return options.retries; }",
  "interface Result { /** Number of items. */ count: number; }\nexport function count(): Result { return { count: 1 }; }",
  "interface Options { /** Retry limit. */ retries: number; }\ntype Settings = Options;\nexport const count = (options: Settings) => options.retries;",
  "interface Options { /** Retry limit. */ retries: number; }\nexport interface Settings { options: Options; }",
  "export const options = { /** Retry limit. */ retries: 1 };",
  "export class Counter { /** Counts items. */ count() { return 1; } }",
  "export enum Mode { /** Enables capture. */ Capture }",
  "/** Options. */\ninterface Options { /** Retry limit. */ retries: number; }\nexport type { Options };",
  "/**\n * Counts items.\n * @param items Items to count.\n * @returns Number of items.\n */\nexport function count(items: string[]) { return items.length; }",
];

for (const [code, result] of lintBatch(publicDocumentation, true, rule, config, publicFile)) {
  test(`preserves exported public API documentation: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
    assert.equal(result.code, code);
  });
}

const internalDocumentation = [
  "/** Internal helper. */\nfunction count() { return 1; }",
  "/** Internal options. */\ninterface Options { retries: number; }",
  "export function count() { /** Internal step. */ const value = 1; return value; }",
  "export function count() { interface Local { /** Internal field. */ value: number; } return 1; }",
  "interface Local { /** Internal field. */ value: number; }\nexport function count() { const local: Local = { value: 1 }; return local.value; }",
  "interface Local { /** Internal field. */ value: number; }\nexport const count = () => ({ value: 1 } as Local);",
  "interface Options { /** Internal field. */ value: number; }\nexport function count<Options>(options: Options) { return options; }",
  "/** Counts items. */\nconst internal = 1;\nexport function count() { return internal; }",
  "export class Counter { /** Internal method. */ private count() { return 1; } }",
  "export class Counter { /** Internal field. */ #count = 1; }",
  "/** @internal Implementation detail. */\nexport const count = 1;",
  "// Counts items.\nexport function count() { return 1; }",
  "/* Counts items. */\nexport function count() { return 1; }",
  "/** Orphaned documentation. */",
];

for (const [code, result] of lintBatch(internalDocumentation, true, rule, config, publicFile)) {
  test(`rejects internal documentation in public packages: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes("Remove this comment"), result.output);
    assert.equal(result.code, code);
  });
}

const ambientContracts = [
  "/** SDK environment. */\ninterface ImportMetaEnv { /** Enables tracing. */ readonly VITE_TRACING?: string; }",
  "export {};\ndeclare global { /** SDK environment. */ interface ImportMetaEnv { /** Enables tracing. */ readonly VITE_TRACING?: string; } }",
];

for (const [code, result] of lintBatch(ambientContracts, true, rule, config, "packages/public/sdk/src/environment.d.ts")) {
  test(`preserves ambient public contracts: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
    assert.equal(result.code, code);
  });
}

const defaultPublicDocumentation = [
  "/** Counts items. */\nexport function count() { return 1; }",
  "/** Options. */\nexport interface Options { /** Retry limit. */ retries: number; }",
];

for (const [code, result] of lintBatch(defaultPublicDocumentation, true, rule, defaultConfig, "src/count.ts")) {
  test(`treats every file as public API without publicApi: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
    assert.equal(result.code, code);
  });
}

for (const [code, result] of lintBatch(
  ["/** Counts items. */\nexport function count() { return 1; }"],
  true,
  rule,
  config,
  "src/internal/count.ts",
)) {
  test(`rejects exported documentation outside publicApi: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
  });
}

const allowedPrefixes = [
  "// WARNING: Retrying this operation charges the customer twice.\ncharge();",
  "// SAFETY: the caller validated the payload.\nexport const value = input as Payload;",
  "export const value =\n  // SAFETY: the caller validated the payload.\n  input as Payload;",
];

for (const [code, result] of lintBatch(allowedPrefixes, true, rule, safetyConfig)) {
  test(`preserves allowed comment prefixes: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
    assert.equal(result.code, code);
  });
}

const disallowedPrefixes = [
  "// SAFETY:\nexport const value = input as Payload;",
  "// safety: the caller validated the payload.\nexport const value = input as Payload;",
  "/* SAFETY: the caller validated the payload. */\nexport const value = input as Payload;",
  "/* SAFETY: the caller validated\nthe payload. */\nexport const value = input as Payload;",
  "// SAFETY: the caller validated the payload.\n// More rationale\nexport const value = input as Payload;",
  "// SAFETYNET: the caller validated the payload.\nexport const value = input as Payload;",
  "// NOTE: the caller validated the payload.\nexport const value = input as Payload;",
];

for (const [code, result] of lintBatch(disallowedPrefixes, true, rule, safetyConfig)) {
  test(`rejects comments outside allowed prefixes: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes("Remove this comment"), result.output);
  });
}

for (const [code, result] of lintBatch(
  ["// WARNING: Retrying this operation charges the customer twice.\ncharge();"],
  true,
  rule,
  safetyOnlyConfig,
)) {
  test(`rejects WARNING: when allow omits it: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes("Remove this comment"), result.output);
  });
}

for (const [code, result] of lintBatch(
  ["// SAFETY: the caller validated the payload.\nexport const value = input as Payload;"],
  true,
  rule,
  safetyOnlyConfig,
)) {
  test(`allows SAFETY: when allow lists only it: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
    assert.equal(result.code, code);
  });
}

const publicHeritage = [
  "/** Base options. */\ninterface Base { /** @deprecated Use attempts. */ retries: number; }\nexport interface Options extends Base {}",
  "interface Middle extends Base {}\n/** Base options. */\ninterface Base { /** Retry limit. */ retries: number; }\nexport interface Options extends Middle {}",
  "/** Values accepted by the contract. */\ninterface Base<T> { /** Current value. */ value: T; }\nexport interface Options extends Base<string> {}",
  "/** Base options. */\ntype Base = { /** Retry limit. */ retries: number; };\nexport interface Options extends Base {}",
  "interface Left { /** Left value. */ left: number; }\ninterface Right { /** Right value. */ right: number; }\nexport interface Options extends Left, Right {}",
  "/** Counter contract. */\ninterface Contract { /** Current count. */ count: number; }\nexport class Counter implements Contract { count = 0; }",
  "/** Generic value contract. */\ninterface Contract<T> { /** Current value. */ value: T; }\nexport class Value implements Contract<string> { value = ''; }",
  "/** Counter contract. */\ntype Contract = { /** Current count. */ count: number; };\nclass Counter implements Contract { count = 0; }\nexport { Counter };",
];

for (const [code, result] of lintBatch(publicHeritage, true, rule, config, publicFile)) {
  test(`preserves public heritage contract documentation: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
    assert.equal(result.code, code);
  });
}

const internalHeritage = [
  "interface Base { /** Internal value. */ value: number; }\ninterface Internal extends Base {}\nexport const value = 1;",
  "interface Base { /** Internal value. */ value: number; }\nexport function create() { class Internal implements Base { value = 1; } return new Internal().value; }",
  "interface Base { /** Unused outer value. */ value: number; }\nexport interface Options<Base> { value: Base; }",
  "interface Base { /** Internal value. */ value: number; }\nexport class Value { private value: Base = { value: 1 }; }",
  "interface Base { /** Unused outer value. */ value: number; }\nexport class Value<Base> { value: Base; constructor(value: Base) { this.value = value; } }",
];

for (const [code, result] of lintBatch(internalHeritage, true, rule, config, publicFile)) {
  test(`keeps internal contracts outside public heritage: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes("Remove this comment"), result.output);
    assert.equal(result.code, code);
  });
}

const heritageOutsidePublicApi = [
  "/** Base options. */\ninterface Base { /** @deprecated Use attempts. */ retries: number; }\nexport interface Options extends Base {}",
  "/** Counter contract. */\ninterface Contract { /** Current count. */ count: number; }\nexport class Counter implements Contract { count = 0; }",
];

for (const [code, result] of lintBatch(heritageOutsidePublicApi, true, rule, config, "packages/internal/sdk/src/subject.tsx")) {
  test(`does not expose heritage outside publicApi: ${code}`, () => {
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes("Remove this comment"), result.output);
    assert.equal(result.code, code);
  });
}
