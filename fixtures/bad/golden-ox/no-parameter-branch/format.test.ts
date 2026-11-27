import { expect, test } from "vitest";

const format = (enabled: boolean) => (enabled ? "on" : "off");

test.each([true, false])("formats %s", (enabled) => {
  expect(format(enabled)).toBe(enabled ? "on" : "off");
});
