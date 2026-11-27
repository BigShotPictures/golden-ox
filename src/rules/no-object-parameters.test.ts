import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });
const rule = "no-object-parameters";
const errors = (parameter: string) => [{ messageId: "objectParameter", data: { parameter } }];

tester.run(rule, plugin.rules[rule], {
  valid: [
    "function handle(value) { return value; }",
    "function handle(value: unknown): object { return {}; }",
    "type Owner = { value: string }; function handle(value: Owner) { return value; }",
    "function handle(value: Array<object>) { return value; }",
    "function handle(value: object & { id: string }) { return value; }",
    "type Input = object; function handle<Input>(value: Input) { return value; }",
    "type Input<T> = T; function handle(value: Input<string>) { return value; }",
  ],
  invalid: [
    { code: "function handle(value: object) {}", errors: errors("value") },
    { code: "const handle = (value: (object | null)) => value;", errors: errors("value") },
    {
      code: "const handle = function (value: Input = {}) { return value; }; type Input = object;",
      errors: errors("value"),
    },
    {
      code: "type Input<T = object> = T; const handle = (value: Input) => value;",
      errors: errors("value"),
    },
    { code: "function handle({ visible }: object) {}", errors: errors("{ visible }") },
    {
      code: "type Input<T> = T; function handle(...values: Input<object>) {}",
      errors: errors("values"),
    },
    {
      code: "class Owner { constructor(public value: object = {}) {} }",
      errors: errors("value"),
    },
    { code: "interface Handler { (value: object): void }", errors: errors("value") },
    { code: "type Handler = new (value: object) => unknown;", errors: errors("value") },
    { code: "interface Handler { new (value: object): unknown }", errors: errors("value") },
    { code: "declare function handle(value: object): void;", errors: errors("value") },
    { code: "abstract class Handler { abstract run(value: object): void; }", errors: errors("value") },
    { code: "type Handler = (value: object) => void;", errors: errors("value") },
    { code: "interface Handler { run(value: object): void }", errors: errors("value") },
  ],
});
