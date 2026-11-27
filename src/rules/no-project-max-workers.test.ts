import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const rule = "no-project-max-workers";
const namedProject = "export default { test: { name: 'worker', maxWorkers: 1 } };";

new RuleTester().run(rule, plugin.rules[rule], {
  valid: [
    ...[
      "export default { test: { maxWorkers: 1 } };",
      "export default { test: { name: 'worker', fileParallelism: false } };",
      "export default { test: { name: 'worker' } };",
      "export default { other: { name: 'worker', maxWorkers: 1 } };",
      "export default { test: config };",
      "export default { test: { name: 'worker', ...options } };",
      "export default { test: { [name]: 'worker', maxWorkers: 1 } };",
    ].map((code) => ({ code, filename: "vitest.config.ts" })),
    { code: namedProject, filename: "vite.config.ts", name: "does not constrain unrelated configuration" },
  ],
  invalid: [
    namedProject,
    "export default defineConfig({ test: { maxWorkers: 2, name: 'worker' } });",
    "export default { test: { 'name': 'worker', 'maxWorkers': 1 } };",
    "export default { ['test']: { ['name']: 'worker', ['maxWorkers']: 1 } };",
    "export default { test: { projects: [{ test: { name: 'worker', maxWorkers: 1 } }] } };",
  ].map((code) => ({ code, filename: "vitest.worker.config.mts", errors: [/fileParallelism: false/u] })),
});
