import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

test("reads the Node version", () => {
  const version = execFileSync("node", ["--version"], { encoding: "utf8" });

  expect(version).toMatch(/^v\d/u);
});
