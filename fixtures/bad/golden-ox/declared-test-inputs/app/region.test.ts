import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("has a shared region setting", () => {
  const settings = readFileSync(new URL("../settings.json", import.meta.url), "utf8");

  expect(settings).toContain("eu-west-1");
});
