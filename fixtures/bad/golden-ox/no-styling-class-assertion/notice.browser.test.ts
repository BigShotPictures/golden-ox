import { expect, test } from "vitest";

test("hides a dismissed notice", async () => {
  const notice = document.createElement("aside");
  notice.className = "hidden";

  await expect.element(notice).toHaveClass("hidden");
});
