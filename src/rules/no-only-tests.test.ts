import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const defaultBlocks = ["describe", "it", "context", "test", "tape", "fixture", "serial", "Feature", "Scenario", "Given", "And", "When", "Then"];

new RuleTester().run("no-only-tests", plugin.rules["no-only-tests"], {
  valid: [
    'test("case", fn);',
    'test.skip("case", fn);',
    'contest.only("case", fn);',
    'runner.test.only("case", fn);',
    'test["only"]("case", fn);',
    "test[only](fn);",
    "fit(fn);",
    { code: "test.only(fn);", options: [{ block: ["suite"] }] },
    { code: "suiteGroup.only(fn);", options: [{ block: ["suite"] }] },
    { code: "test.only(fn);", options: [{ focus: ["focus"] }] },
    { code: "test.only(fn);", options: [{ focus: [] }] },
  ],
  invalid: [
    ...defaultBlocks.map((block) => ({ code: `${block}.only(fn);`, errors: [`${block}.only not permitted`] })),
    {
      code: 'import { test } from "@playwright/test"; test.describe.only("suite", fn);',
      errors: ["test.describe.only not permitted"],
    },
    { code: "test.extend(fixtures).only(fn);", errors: ["test.extend.only not permitted"] },
    { code: "const focused = test.only;", errors: ["test.only not permitted"], output: null },
    {
      code: "suite.only(fn);",
      options: [{ block: ["suite"] }],
      errors: ["suite.only not permitted"],
    },
    {
      code: "suiteGroup.only(fn);",
      options: [{ block: ["suite*"] }],
      errors: ["suiteGroup.only not permitted"],
    },
    {
      code: "it.focus(fn);",
      options: [{ focus: ["focus"] }],
      errors: ["it.focus not permitted"],
    },
    {
      code: "fit(fn); const focused = fdescribe;",
      options: [{ functions: ["fit", "fdescribe"], fix: true }],
      errors: ["fit not permitted", "fdescribe not permitted"],
      output: null,
    },
    {
      code: 'test.describe.only("suite", fn);',
      options: [{ fix: true }],
      errors: ["test.describe.only not permitted"],
      output: 'test.describe("suite", fn);',
    },
    {
      code: "test. only(fn);",
      options: [{ fix: true }],
      errors: ["test.only not permitted"],
      output: "test(fn);",
    },
    {
      code: "test\n  .only(fn);",
      options: [{ fix: true }],
      errors: ["test.only not permitted"],
      output: "test(fn);",
    },
    {
      code: "test.only(fn);",
      options: [{ fix: false }],
      errors: ["test.only not permitted"],
      output: null,
    },
  ],
});
