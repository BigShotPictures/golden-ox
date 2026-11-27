import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-chained-type-assertions";
const errors = [{ messageId: "chained" }];

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(rule, plugin.rules[rule], {
  valid: [
    "const result = value as string;",
    "const result = <string>value;",
    "const result = (['one'] as const) as const;",
    "const result = ((value as string) satisfies string) as string;",
  ],
  invalid: [
    { code: "const result = value as unknown as string;", errors },
    { code: "const result = <string>(<unknown>value);", errors },
    { code: "const result = ((<unknown>value)) as string;", errors },
    { code: "const result = <object>(([1] as const));", errors },
    { code: "const result = ((value as any) as unknown) as string;", errors },
  ],
});
