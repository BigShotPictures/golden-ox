import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const message = 'The "instanceof" operator is not allowed.';

new RuleTester().run("no-instanceof", plugin.rules["no-instanceof"], {
  valid: ["value instanceof Error;", "value instanceof CustomException;", "value instanceof CustomError;", "value === Error;"],
  invalid: [
    { code: "value instanceof Array;", errors: [message] },
    { code: "value instanceof ErrorFactory;", errors: [message] },
    { code: "value instanceof errors.CustomError;", errors: [message] },
  ],
});
