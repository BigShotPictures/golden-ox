import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { lint, lintBatch, ruleConfiguration } from "./lint.test-utils.ts";

const rule = "strict-msw";
const directory = mkdtempSync(join(tmpdir(), "oxlint-strict-msw-"));
const fixture = "src/native/bridge.fixture.ts";
const allowed = ruleConfiguration(directory, rule, { allow: { [fixture]: 1 } });

after(() => rmSync(directory, { recursive: true, force: true }));

const server = 'import { setupServer } from "msw/node";\n';
const worker = 'import { setupWorker } from "msw/browser";\n';

const lenient = [
  `${server}const network = setupServer(); network.listen();`,
  `${server}const network = setupServer(); network.listen({ onUnhandledRequest: "bypass" });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledRequest: "warn" });`,
  `${server}const network = setupServer(); network.listen({ "onUnhandledRequest": "warn" });`,
  `${server}const network = setupServer(); network.listen({ quiet: true });`,
  `${server}setupServer().listen({ onUnhandledRequest: "bypass" });`,
  `${server}const network = setupServer(); export function start() { network.listen(); }`,
  `${worker}const network = setupWorker(); await network.start({ onUnhandledRequest: "bypass" });`,
  `${worker}let network; network = setupWorker(); await network.start({ quiet: true });`,
  `${worker}let network: ReturnType<typeof setupWorker> | undefined;\nexport async function mount() { network = setupWorker(); await network.start({ onUnhandledRequest: "bypass" }); }\nexport function unmount() { network = undefined; }`,
  'import { setupServer as setup } from "msw/node";\nconst network = setup(); network.listen();',
  `${server}const network = setupServer(); network.listen({ onUnhandledFrame: "warn" });`,
  `${worker}const network = setupWorker(); await network.start({ onUnhandledFrame: "bypass" });`,
  `${server}const mode = "warn";\nconst network = setupServer(); network.listen({ onUnhandledRequest: mode });`,
  `${server}let handle = () => {};\nhandle = "bypass";\nconst network = setupServer(); network.listen({ onUnhandledFrame: handle });`,
  `${server}import { handle } from "./handle";\nconst network = setupServer(); network.listen({ onUnhandledFrame: handle });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledFrame: missing });`,
  `${server}export function start(handle) { setupServer().listen({ onUnhandledFrame: handle }); }`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", onUnhandledRequest: "bypass" });`,
  `${worker}setupWorker().start({ onUnhandledFrame: "error", "onUnhandledFrame": "warn" });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", ...options });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", ...{ onUnhandledRequest: "bypass" } });`,
  `${worker}setupWorker().start({ ...{ onUnhandledFrame: "error" }, ...{ onUnhandledFrame: "warn" } });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", [option]: "bypass" });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", ["onUnhandledRequest"]: "warn" });`,
  `${server}setupServer().listen({ get onUnhandledRequest() { return "bypass"; } });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", ...{ onUnhandledFrame: "warn" } });`,
  `${server}setupServer().listen({ onUnhandledFrame: "warn", ...options, onUnhandledRequest: "error" });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledFrame: "error", onUnhandledRequest: "bypass" });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledRequest: "bypass", onUnhandledFrame: "error" });`,
  `${worker}const network = setupWorker(); await network.start({ onUnhandledRequest: "error", onUnhandledFrame: "warn" });`,
];

const strict = [
  `${server}const network = setupServer(); network.listen({ onUnhandledRequest: "error" });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error" });`,
  `${server}const network = setupServer(); network.listen({ "onUnhandledRequest": "error" });`,
  `${server}const network = setupServer(); network.listen({ "onUnhandledFrame": "error" });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledRequest(request, print) { print.error(); } });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledRequest: (request) => { unhandled.push(request.url); } });`,
  `${worker}const network = setupWorker(); await network.start({ quiet: true, onUnhandledRequest: "error" });`,
  `${server}const network = setupServer(); network.close(); network.resetHandlers();`,
  'import { createServer } from "node:http";\nconst server = createServer(); server.listen();',
  "const server = createTestHarness(); await server.listen();",
  "function setupServer() { return { listen() {} }; }\nsetupServer().listen();",
  `${worker}export const network = setupWorker();`,
  `${server}const network = setupServer(); network.listen({ onUnhandledFrame: "error" });`,
  `${worker}const network = setupWorker(); await network.start({ onUnhandledFrame: "error" });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledFrame({ defaults }) { defaults.error(); } });`,
  `${server}function handle(request, print) { print.error(); }\nconst network = setupServer(); network.listen({ onUnhandledRequest: handle });`,
  `${server}const handle = ({ defaults }) => { defaults.error(); };\nconst network = setupServer(); network.listen({ onUnhandledFrame: handle });`,
  `${server}setupServer().listen({ onUnhandledRequest: "bypass", onUnhandledRequest: "error" });`,
  `${worker}setupWorker().start({ ...options, onUnhandledFrame: "error" });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", ...{ quiet: true } });`,
  `${server}setupServer().listen({ ...{ onUnhandledRequest: "error" } });`,
  `${worker}setupWorker().start({ onUnhandledFrame: "warn", ...{ ...{ onUnhandledFrame: "error" } } });`,
  `${server}setupServer().listen({ [option]: "bypass", onUnhandledRequest: "error" });`,
  `${server}setupServer().listen({ ["onUnhandledRequest"]: "error" });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", 1: "metadata", [2]: "other" });`,
  `${server}setupServer().listen({ onUnhandledRequest: "error", onUnhandledFrame: "warn", ...{ onUnhandledFrame: "error" } });`,
  `${server}setupServer().listen({ onUnhandledRequest: "bypass", onUnhandledFrame: "error", ...{ onUnhandledRequest: "error" } });`,
  `${server}const network = setupServer(); network.listen({ onUnhandledFrame: "error", onUnhandledRequest: "error" });`,
];

for (const [code, result] of lintBatch(lenient, false, rule)) {
  test(`rejects lenient MSW starts: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes(String.raw`onUnhandledRequest: \"error\"`), result.output);
    assert.ok(result.output.includes(String.raw`onUnhandledFrame: \"error\"`), result.output);
  });
}

for (const [code, result] of lintBatch(strict, false, rule)) {
  test(`accepts strict or unrelated starts: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
  });
}

test("accepts allowlisted files", () => {
  const result = lint(`${worker}const network = setupWorker(); await network.start();`, false, rule, allowed, fixture);
  assert.equal(result.status, 0, result.output);
});

test("rejects allowlisted files that start MSW strictly", () => {
  const result = lint(
    `${worker}const network = setupWorker(); await network.start({ onUnhandledRequest: "error" });`,
    false,
    rule,
    allowed,
    fixture,
  );
  assert.equal(result.status, 1);
  assert.ok(result.output.includes("lower its strict-msw allowlist entry"), result.output);
});

const namespaceServer = 'import * as msw from "msw/node";\n';
const namespaceWorker = 'import * as msw from "msw/browser";\n';

const lenientNamespace = [
  `${namespaceServer}msw.setupServer().listen();`,
  `${namespaceServer}const network = msw.setupServer(); network.listen({ onUnhandledRequest: "bypass" });`,
  `${namespaceServer}let network; network = msw.setupServer(); network.listen();`,
  `${namespaceServer}msw["setupServer"]().listen({ onUnhandledFrame: "warn" });`,
  `${namespaceServer}const network = msw.setupServer(); export function start() { network.listen(); }`,
  `${namespaceWorker}await msw.setupWorker().start();`,
  `${namespaceWorker}const network = msw.setupWorker(); await network.start({ onUnhandledRequest: "bypass" });`,
  `${namespaceWorker}await msw["setupWorker"]().start({ onUnhandledFrame: "warn" });`,
];

for (const [code, result] of lintBatch(lenientNamespace, false, rule)) {
  test(`rejects lenient namespace-import MSW starts: ${code}`, () => {
    assert.equal(result.status, 1);
    assert.ok(result.output.includes("strict-msw"), result.output);
  });
}

const strictNamespace = [
  `${namespaceServer}msw.setupServer().listen({ onUnhandledRequest: "error" });`,
  `${namespaceServer}msw["setupServer"]().listen({ onUnhandledFrame: "error" });`,
  `${namespaceWorker}await msw.setupWorker().start({ onUnhandledRequest: "error" });`,
  `${namespaceWorker}await msw["setupWorker"]().start({ onUnhandledFrame: "error" });`,
  `${namespaceServer}export function start(msw) { msw.setupServer().listen(); }`,
  `${namespaceServer}{ const msw = helper; msw.setupServer().listen(); }`,
  'import * as msw from "./test-helper";\nmsw.setupServer().listen();',
  `${namespaceServer}msw[factory]().listen();`,
];

for (const [code, result] of lintBatch(strictNamespace, false, rule)) {
  test(`accepts strict or unrelated namespace starts: ${code}`, () => {
    assert.equal(result.status, 0, result.output);
  });
}
