import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });
const rule = "no-array-filter-map";
const filterMap = { messageId: "arrayFilterMap", data: { first: "filter", second: "map" } };
const mapFilter = { messageId: "arrayFilterMap", data: { first: "map", second: "filter" } };

tester.run(rule, plugin.rules[rule], {
  valid: [
    "[1, 2].map(Number).map(String);",
    "[1, 2].filter(Boolean).filter(Number);",
    "[1, 2].filter(Boolean).slice().map(Number);",
    "[1, 2].values().filter(Boolean).map(Number).toArray();",
    "source.filter(Boolean).map(Number);",
    "[1, 2][operation](Boolean).map(Number);",
    "function run(items: Set<number>) { return items.filter(Boolean).map(Number); }",
    "let values: number[] = [1]; values = [2]; values.filter(Boolean).map(Number);",
  ],
  invalid: [
    { code: "[1, 2].filter(Boolean).map(Number);", errors: [filterMap] },
    { code: "[1, 2]['map'](Number)['filter'](Boolean);", errors: [mapFilter] },
    {
      code: "const values = [1, 2]; const copy = values.slice(); (copy!).filter(Boolean).map(Number);",
      errors: [filterMap],
    },
    {
      code: "function run(items: readonly [number, number]) { return items.map(Number).filter(Boolean); }",
      errors: [mapFilter],
    },
    {
      code: "function run(items: ReadonlyArray<number>) { return items?.filter(Boolean).map(Number); }",
      errors: [filterMap],
    },
  ],
});
