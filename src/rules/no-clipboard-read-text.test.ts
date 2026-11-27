import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-clipboard-read-text";
const browserFile = "fixture.browser.test.tsx";

const reads = [
  "await expect(navigator.clipboard.readText()).resolves.toBe('s_1');",
  "await expect.poll(async () => navigator.clipboard.readText()).toContain('checkout-api');",
  "const original = await navigator.clipboard.readText();",
  "await expect.poll(navigator.clipboard.readText).toBe('x');",
  "await globalThis.navigator.clipboard.readText();",
  "await window.navigator.clipboard.readText();",
  "await navigator['clipboard']['readText']();",
];

const spies = [
  "const clipboard = vi.spyOn(navigator.clipboard, 'writeText'); expect(clipboard).toHaveBeenCalledWith('s_1');",
  "await navigator.clipboard.writeText('example');",
  "await expect(clipboard.mock.results[0]?.value).resolves.toBeUndefined();",
  "await reader.readText();",
  "await navigator.readText();",
  "await other.clipboard.readText();",
];

new RuleTester().run(rule, plugin.rules[rule], {
  valid: [
    ...spies.map((code) => ({ code, filename: browserFile })),
    ...reads.map((code) => ({ code, filename: "fixture.test.ts" })),
  ],
  invalid: reads.map((code) => ({
    code,
    filename: browserFile,
    errors: [/vi\.spyOn\(navigator\.clipboard, 'writeText'\)/u],
  })),
});
