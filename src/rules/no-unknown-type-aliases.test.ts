import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-unknown-type-aliases";
const unknownAlias = (alias: string): RuleTester.Error => ({ messageId: "unknownAlias", data: { alias } });

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(rule, plugin.rules[rule], {
  valid: [
    "type Envelope = { value: unknown };",
    "type Result = Promise<unknown>;",
    "type Narrowed = unknown & { id: string };",
    "type Node = { next?: Node };",
    "type Identity<T> = T; type Result = Identity<string>;",
    "import type { External } from './contracts'; type Local = External;",
    "declare namespace Contracts { type External = string } type Local = Contracts.External;",
  ],
  invalid: [
    {
      code: "type Result = unknown;",
      errors: [{ ...unknownAlias("Result"), line: 1, column: 5 }],
    },
    { code: "type Result = (unknown);", errors: [unknownAlias("Result")] },
    { code: "type Result = string | unknown;", errors: [unknownAlias("Result")] },
    {
      code: "type Result = Payload;\ntype Payload = unknown;",
      errors: [{ ...unknownAlias("Result"), line: 1 }, { ...unknownAlias("Payload"), line: 2 }],
    },
    {
      code: "type Choice<Left, Right = Left> = Right;\ntype Result = Choice<unknown>;\ntype Concrete = Choice<unknown, string>;",
      errors: [{ ...unknownAlias("Result"), line: 2 }],
    },
    {
      code: "type Value = unknown;\ntype Generic<Value> = Value;\nfunction local() { type Value = string; type Result = Value; }",
      errors: [{ ...unknownAlias("Value"), line: 1 }],
    },
  ],
});
