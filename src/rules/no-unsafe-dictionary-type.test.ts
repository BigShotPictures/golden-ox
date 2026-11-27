import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-unsafe-dictionary-type";
const unsafe = (value: string): RuleTester.Error => ({ messageId: "unsafeDictionary", data: { value } });

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(rule, plugin.rules[rule], {
  valid: [
    "type Table = Record<string, { id: string; raw: unknown }>;",
    "interface Table { [key: string]: string | number }",
    "type Table = Record<string, unknown & { id: string }>;",
    "type Table = { [Key in 'color' | 'size']: string };",
    "function read<T extends Readonly<Record<string, unknown>>>(value: T): T { return value; }",
    "import type { Record } from './types'; type Table = Record<string, unknown>;",
    "type Table<Record> = Record<string, unknown>;",
    "type Value = unknown; type Table = { [Value in 'color' | 'size']: Value };",
    "type Value = unknown; function run() { type Value = string; type Table = Record<string, Value>; }",
    "type Table = Record<string, Readonly<unknown>>; type Readonly<T> = { value: T };",
    "interface Owner { id: string } interface Item extends Owner {} type Table = Record<string, Item>;",
    "type Table = Record<string, { marker: never }>;",
  ],
  invalid: [
    { code: "type Table = Record<'fixed', unknown>;", errors: [unsafe("unknown")] },
    { code: "type Table = { [key: string]: any };", errors: [unsafe("any")] },
    { code: "interface Table { [key: string]: object }", errors: [unsafe("object")] },
    { code: "class Table { [key: string]: unknown }", errors: [unsafe("unknown")] },
    { code: "type Table = { [Key in 'color' | 'size']: {} };", errors: [unsafe("empty-object")] },
    { code: "type Table = Record<string, { marker?: never }>;", errors: [unsafe("empty-object")] },
    { code: "type Table = Record<string, Entry>; interface Entry { marker?: never }", errors: [unsafe("empty-object")] },
    { code: "type Table = Record<string, (string | object)>;", errors: [unsafe("union")] },
    { code: "type Table = Record<string, { id: string } & any>;", errors: [unsafe("any")] },
    { code: "type Table = Record<string, unknown & object>;", errors: [unsafe("unknown")] },
    { code: "type Table = Record<string, NonNullable<unknown>>;", errors: [unsafe("unknown")] },
    {
      code: "type Table = Readonly<Pick<Record<'sku', any>, 'sku'>>;",
      errors: [{ ...unsafe("any"), line: 1, column: 13 }],
    },
    {
      code: "type Table = Record<string, unknown>;\ndeclare const table: Table;\ntype AnotherTable = Table;",
      errors: [{ ...unsafe("unknown"), line: 1 }, { ...unsafe("unknown"), line: 3 }],
    },
    {
      code: "declare const table: Table<unknown>;\ntype Table<Value> = Record<string, Value>;",
      errors: [{ ...unsafe("unknown"), line: 1 }],
    },
    {
      code: "type Value = unknown;\ntype Table<T> = T extends [infer Value]\n  ? Record<string, Value>\n  : Record<string, Value>;",
      errors: [{ ...unsafe("unknown"), line: 4 }],
    },
  ],
});
