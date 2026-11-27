import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-known-value-widening";
const widening = (subject: string, target: string) => [{ messageId: "widening", data: { subject, target } }];

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(rule, plugin.rules[rule], {
  valid: [
    "const value = { id: 1 };",
    "const value: unknown = read();",
    "let value = { id: 1 }; const widened: unknown = value;",
    "const dictionary: Record<string, number> = {};",
    "type Dictionary<T> = Record<string, T>; const dictionary: Dictionary<number> = {};",
    "type Shape = { id: number }; const value: Shape = { id: 1 };",
    "let target: unknown; target = read();",
    "const value = { id: 1 } satisfies { id: number };",
    "function isText(value: unknown): value is string { return typeof value === 'string'; } isText(read());",
    "function consume(value: unknown): boolean { return !!value; } consume('text');",
  ],
  invalid: [
    {
      name: "annotated variable initializer",
      code: "const value = { id: 1 }; const copy = value; const widened: unknown = copy;",
      errors: widening("binding `widened`", "unknown"),
    },
    {
      name: "assignment to an annotated variable",
      code: "let widened: object; widened = { id: 1 };",
      errors: widening("binding `widened`", "object"),
    },
    {
      name: "initialized field",
      code: "class Example { 'details': { id: number } = { id: 1 }; }",
      errors: widening("property `details`", "anonymous object"),
    },
    {
      name: "initialized accessor field",
      code: "class Example { accessor details: unknown = { id: 1 }; }",
      errors: widening("property `details`", "unknown"),
    },
    {
      name: "return statement",
      code: "class Example { 'read'(): object { return { id: 1 }; } }",
      errors: widening("return value of `read`", "object"),
    },
    {
      name: "expression-bodied arrow function",
      code: "const read = (): Record<string, number> => ({ id: 1 });",
      errors: widening("return value of `read`", "open dictionary"),
    },
    {
      name: "as assertion",
      code: "const result = { id: 1 } as unknown;",
      errors: widening("assertion", "unknown"),
    },
    {
      name: "only the widening assertion is reported when passing a literal asserted as unknown to a predicate",
      code: "function isText(value: unknown): value is string { return typeof value === 'string'; } isText('text' as unknown);",
      errors: widening("assertion", "unknown"),
    },
    {
      name: "angle-bracket assertion",
      code: "type Dictionary<T> = Record<string, T>; const result = <Dictionary<number>>{ id: 1 };",
      errors: widening("assertion", "generic container"),
    },
    {
      name: "outermost assertion only",
      code: "const result = { id: 1 } as unknown as object;",
      errors: widening("assertion", "object"),
    },
    {
      name: "type predicate argument at the subject parameter index",
      code: "function isText(label: string, value: unknown): value is string { return typeof value === 'string'; } isText('label', 'text');",
      errors: widening("argument for parameter `value` of `isText`", "unknown"),
    },
    {
      name: "typed local function result passed to a type predicate",
      code: "const isText = (value: unknown): value is string => typeof value === 'string'; function text(): string { return 'text'; } isText(text());",
      errors: widening("argument for parameter `value` of `isText`", "unknown"),
    },
    {
      name: "annotated parameter passed to an inline type predicate",
      code: "function check(text: string) { return ((value: unknown): value is string => typeof value === 'string')(text); }",
      errors: widening("argument for parameter `value` of `anonymous function`", "unknown"),
    },
  ],
});
