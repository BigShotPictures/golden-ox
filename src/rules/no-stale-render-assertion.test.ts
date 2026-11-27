import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const stale = [
  'await expect.poll(() => client.getQueryState(["k"])?.status).toBe("success"); expect(hook.result.current).toStrictEqual(value);',
  "await expect.poll(() => observed.at(-1)).toStrictEqual({}); expect(requests).toHaveLength(1); expect(hook.result.current).toStrictEqual([]);",
  "await vi.waitFor(() => expect(spy).toHaveBeenCalled()); expect(hook.result.current.items).toHaveLength(1);",
  "await vi.waitUntil(() => store.getState().ready); expect(hook.result.current).toBe(1);",
  "const state = await vi.waitFor(() => store.getState()); expect(hook.result.current).toBe(state);",
  "await expect.poll(() => other.result.current).toBe(1); expect(hook.result.current).toBe(1);",
  "await expect.poll(() => cache.status).toBe(1); await requested(1); expect(requests).toHaveLength(1); expect(hook.result.current).toStrictEqual(value);",
  "await expect.poll(() => cache.status).toBe(1); await received.promise; expect(hook.result.current).toBe(1);",
  'await expect.poll(() => client.getQueryState(["k"])?.status, { timeout: 5000 }).toBe("success"); expect(hook.result.current?.state).toBe("downtime");',
];

const fresh = [
  "await expect.poll(() => hook.result.current).toBe(1); expect(hook.result.current).toBe(1);",
  "await expect.poll(() => hook.result.current.items.map(({ id }) => id)).toStrictEqual([]); expect(hook.result.current.feed).toBe(x);",
  "await vi.waitFor(() => expect(hook.result.current).toBe(1)); expect(hook.result.current).toBe(1);",
  "const hook = await renderHook(() => useX()); expect(hook.result.current).toBeNull();",
  "await hook.rerender({}); expect(hook.result.current).toBe(1);",
  "await expect.poll(() => other).toBe(1); await act(() => {}); expect(hook.result.current).toBe(1);",
  'await expect.poll(() => other).toBe(1); await expect.element(screen.getByText("x")).toBeVisible(); expect(hook.result.current).toBe(1);',
  "await expect.poll(() => other).toBe(1); const hook = await renderHook(() => useX()); expect(hook.result.current).toBe(1);",
  "await expect.poll(() => other).toBe(1); await expect(hook.result.current).resolves.toBe(1);",
  "expect(hook.result.current).toBe(1);",
  "await expect.poll(() => other).toBe(1); expect(hook.result).toBeDefined();",
  "await expect.poll(() => other).toBe(1); expect(result.current).toBe(1);",
];

function fixture(body: string, filename = "fixture.browser.test.js") {
  return { code: `test("x", async () => { ${body} });`, filename };
}

const tester = new RuleTester();

tester.run("no-stale-render-assertion", plugin.rules["no-stale-render-assertion"], {
  valid: [
    ...fresh.map((body) => fixture(body)),
    {
      name: "leaves non-browser test files alone",
      ...fixture(
        "await expect.poll(() => other).toBe(1); expect(hook.result.current).toBe(1);",
        "fixture.test.js",
      ),
    },
  ],
  invalid: stale.map((body) => ({ ...fixture(body), errors: [{ messageId: "stale" }] })),
});
