import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-conditional-empty-object-spread";
const errors = [{ messageId: "avoid" }];

new RuleTester().run(rule, plugin.rules[rule], {
  valid: [
    "const result = { ...value };",
    "const result = { ...{} };",
    "const result = { ...(flag ? { first: 1 } : { second: 2 }) };",
    "const result = [ ...(flag ? {} : { value: 1 }) ];",
    "fn(...(flag ? { value: 1 } : {}));",
  ],
  invalid: [
    { code: "const result = { ...(flag ? {} : { value: 1 }) };", errors },
    { code: "const result = { ...((flag ? { value: 1 } : {})) };", errors },
    { code: "const result = { ...(flag ? {} : {}) };", errors },
  ],
});
