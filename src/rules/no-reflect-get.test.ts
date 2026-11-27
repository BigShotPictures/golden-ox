import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester();
const rule = "no-reflect-get";
const errors = [{ messageId: "reflectGet" }];

tester.run(rule, plugin.rules[rule], {
  valid: [
    "map.get(key);",
    "Reflect.apply(fn, receiver, args);",
    "Reflect[method](target, key);",
    "const get = Reflect.get; get(target, key);",
    "function run(Reflect) { return Reflect.get(target, key); }",
    "function run() { const Reflect = custom; return Reflect['get'](target, key); }",
    "class Child extends Parent { constructor() { super(); } }",
  ],
  invalid: [
    { code: "Reflect.get(target, key);", errors },
    { code: "Reflect['get'](target, key);", errors },
    { code: "Reflect?.get(target, key);", errors },
  ],
});
