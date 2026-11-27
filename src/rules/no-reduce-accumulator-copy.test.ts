import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });
const rule = "no-reduce-accumulator-copy";
const errors = [{ messageId: "accumulatorCopy" }];
const arrayCopies = ["concat", "slice", "toSpliced", "toSorted", "toReversed", "with"];

tester.run(rule, plugin.rules[rule], {
  valid: [
    "values.reduce((acc, value) => Object.assign(acc, value), {});",
    "values.reduce((acc, value) => Object.assign({}, value), {});",
    "values.reduce((acc, value) => Array.from(value), []);",
    "values.reduce((acc, value) => acc.concat(value), seed);",
    "values.reduce((acc, value) => acc.concat(value));",
    "values.reduce((acc, value) => { acc.push(value); return acc; }, []);",
    "values.reduce((acc) => { let copy = acc; copy = []; return Array.from(copy); }, []);",
    "values.reduce((acc) => { const Array = helpers; return Array.from(acc); }, []);",
    "values.reduce((acc) => { const Object = helpers; return Object.assign({}, acc); }, {});",
    "values.reduce(function (acc) { function nested() { return Array.from(acc); } return nested(); }, []);",
    "values.reduce((acc) => wrap(() => Array.from(acc)), []);",
    "values.reduce(seed, (acc) => Array.from(acc));",
  ],
  invalid: [
    { code: "values.reduce((acc, value) => Object.assign({}, acc, value), {});", errors },
    { code: "values.reduceRight((acc, value) => Object['assign']({}, value, acc), {});", errors },
    { code: "values.reduce((acc) => Array.from(acc), []);", errors },
    {
      code: "values.reduceRight(function (acc = []) { const alias = acc; return Array['from'](alias); }, []);",
      errors,
    },
    {
      code: "function run(seed: Array<number>) { return values.reduce((acc) => (acc!).slice(), seed); }",
      errors,
    },
    ...arrayCopies.map((method) => ({
      code: `values.reduce((acc) => acc.${method}(), []);`,
      errors,
    })),
  ],
});
