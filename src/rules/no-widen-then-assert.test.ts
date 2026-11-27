import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-widen-then-assert";
const errors = [{ messageId: "widenThenAssert", data: { name: "erased" } }];

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(rule, plugin.rules[rule], {
  valid: [
    "const precise = { id: 1 }; precise as { id: number };",
    "const erased: unknown = load(); erased as string;",
    "const erased: unknown = 1; erased as object;",
    "const erased: object = { id: 1 }; erased as Shape;",
    "const erased: Record<string, unknown> = { id: 1 }; erased as Record<'id', unknown>;",
    "let erased: unknown = 1; erased as number;",
    "const erased: unknown = 1; function read() { return erased as number; }",
    "const erased: unknown = 1; { const erased = 2; erased as number; }",
    "erased as number; const erased: unknown = 1;",
    "function read(input: unknown = 1) { const erased: unknown = input; return erased as number; }",
  ],
  invalid: [
    { name: "unknown declaration", code: "const erased: (unknown) = 1; (erased) as number;", errors },
    { name: "broad initializer assertion", code: "const erased = (['a'] as any); <string[]>erased;", errors },
    {
      name: "object narrowed back to the original named type",
      code: "function read(input: Box<string>) { const erased: object = input; return erased as (Box< string >); }",
      errors,
    },
    {
      name: "object narrowed to a structural object type",
      code: "const initial = { id: 1 }; const alias = initial; const erased: object = alias; erased as { id: number };",
      errors,
    },
    {
      name: "broad Record narrowed to a more informative Record",
      code: "const erased: Readonly<Record<string | number, unknown>> = { id: 1 }; erased as Record<string, number>;",
      errors,
    },
    {
      name: "broad index signature narrowed to explicit properties",
      code: "const erased = <{ [key: string]: unknown }>{ id: 1 }; erased as { id: number };",
      errors,
    },
    {
      name: "object narrowed back to the original assertion type",
      code: "const erased: object = load() as Shape; erased as Shape;",
      errors,
    },
  ],
});
