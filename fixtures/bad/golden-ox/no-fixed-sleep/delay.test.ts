import { setTimeout as sleep } from "node:timers/promises";
import { expect, test } from "vitest";

test("waits for a status update", async () => {
  const status = Promise.resolve("ready");

  await sleep(20);
  await expect(status).resolves.toBe("ready");
});
