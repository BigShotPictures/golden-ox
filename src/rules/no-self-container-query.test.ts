import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const primaryQuery = 'const frame = <div className="@container flex flex-col @3xl:flex-row" />;';

const selfQueries = [
  primaryQuery,
  'const frame = <div className="@3xl:flex-row flex @container" />;',
  'const frame = <div className="@container hover:@md:underline" />;',
  'const frame = <div className="@container @min-[400px]:grid" />;',
  'const frame = <div className="@container @max-3xl:hidden" />;',
  'const frame = <div className="@container/main @3xl:flex-row" />;',
  'const frame = <div className="@container/main @3xl/main:flex-row" />;',
  'const frame = <div className="@container-size @3xl:flex-row" />;',
  'const frame = <div className={cn("@container flex", "@3xl:flex-row")} />;',
  'const frame = <div className={cn("@container", active && "@lg:grid")} />;',
  `const frame = <div className={\`@container \${gap} @3xl:flex-row\`} />;`,
  'const frame = <Shell contentClassName="@container @3xl:p-8" />;',
  'const frame = <div className={"@container @xl:[&>*]:p-4"} />;',
  'const frame = <div className={flag ? "@container @md:block" : "flex"} />;',
  'const frame = <div className={cn("@container", flag ? "@md:block" : "flex")} />;',
  'const frame = <div className={cn(flag ? "@container" : "flex", other ? "@md:block" : "grid")} />;',
];

const ancestorQueries = [
  'const frame = <div className="@container"><div className="flex @3xl:flex-row" /></div>;',
  'const frame = <div className="@container/main @3xl/side:flex-row" />;',
  'const frame = <div className="@container-normal @3xl:flex-row" />;',
  'const frame = <div className="flex md:flex-row" />;',
  'const frame = <div className="@container flex md:flex-row" />;',
  'const frame = <div className="@container" data-state="@3xl:open" />;',
  'const frame = <div className="@container">{"@3xl:flex"}</div>;',
  'const classes = "@container @3xl:flex-row";',
  'const frame = <div className={flag ? "@container" : "@md:block"} />;',
  'const frame = <div className={cn("flex", flag ? "@container flex-col" : "@3xl:flex-row")} />;',
  `const frame = <div className={\`flex \${nested ? "@sm:flex" : "@container"}\`} />;`,
];

const tester = new RuleTester();

tester.run("no-self-container-query", plugin.rules["no-self-container-query"], {
  valid: ancestorQueries.map((code) => ({ code, filename: "fixture.tsx" })),
  invalid: [
    ...selfQueries.map((code) => ({ code, filename: "fixture.tsx", errors: [{ messageId: "selfQuery" }] })),
    {
      name: "names the variant and the fix",
      code: primaryQuery,
      filename: "fixture.jsx",
      errors: [/@3xl: never matches.*Move @container to a wrapper element/u],
    },
  ],
});
