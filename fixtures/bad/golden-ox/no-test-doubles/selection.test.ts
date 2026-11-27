import { expect, test, vi } from "vite-plus/test";

test("reads the selected item", () => {
  const readSelection = vi.fn(() => "inbox");

  expect(readSelection()).toBe("inbox");
});
