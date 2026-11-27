import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester();
const rule = "no-reflect-apply";
const errors = [{ messageId: "reflectApply" }];

tester.run(rule, plugin.rules[rule], {
  valid: [
    "fn.apply(receiver, args);",
    "Reflect.get(target, key);",
    "Reflect[method](fn, receiver, args);",
    "const apply = Reflect.apply; apply(fn, receiver, args);",
    "function run(Reflect) { return Reflect.apply(fn, receiver, args); }",
    "function run() { const Reflect = custom; return Reflect['apply'](fn, receiver, args); }",
    "class Child extends Parent { constructor() { super(); } }",
  ],
  invalid: [
    { code: "Reflect.apply(fn, receiver, args);", errors },
    { code: "Reflect['apply'](fn, receiver, args);", errors },
    { code: "Reflect?.apply(fn, receiver, args);", errors },
  ],
});
