import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-unknown-returns";
const unknownReturn = { messageId: "unknownReturn" };

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(rule, plugin.rules[rule], {
  valid: [
    "const read = (value: unknown) => value;",
    "type Payload = { id: string; raw: unknown }; declare function read(): Promise<Payload>;",
    "declare function read(): unknown[];",
    "declare function read(): unknown & { id: string };",
    "type Result<T> = { value: T }; declare function read(): Result<unknown>;",
    "declare namespace Contracts { type Promise<T> = { value: T } } declare function read(): Contracts.Promise<unknown>;",
    "type Promise<T> = { value: T }; declare function read(): Promise<unknown>;",
    "type Result = unknown; function read<Result>(value: Result): Result { return value; }",
    "type Node = { next?: Node }; declare function read(): Node;",
  ],
  invalid: [
    { code: "const read = (): unknown => 1;", errors: [{ ...unknownReturn, line: 1, column: 17 }] },
    { code: "const read = function (): Promise<unknown> { return Promise.resolve(1); };", errors: [unknownReturn] },
    {
      code: "async function read(): Promise<LoadResult> { return 1; }\ntype LoadResult = (string | unknown);",
      errors: [unknownReturn],
    },
    { code: "interface Reader { (): unknown }", errors: [unknownReturn] },
    { code: "type Factory = new () => unknown;", errors: [unknownReturn] },
    { code: "interface Factory { new (): unknown }", errors: [unknownReturn] },
    { code: "declare function read(): PromiseLike<unknown>;", errors: [unknownReturn] },
    {
      code: "class Reader { read(): unknown; read(): string { return ''; } }",
      errors: [unknownReturn],
    },
    { code: "type Reader = () => Promise<PromiseLike<unknown>>;", errors: [unknownReturn] },
    { code: "interface Reader { read(): unknown }", errors: [unknownReturn] },
    {
      code: "type Result<Input, Output = Input> = Output;\ndeclare function read(): Result<unknown>;",
      errors: [{ ...unknownReturn, line: 2 }],
    },
  ],
});
