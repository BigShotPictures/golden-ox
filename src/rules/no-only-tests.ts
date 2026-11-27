import type { ESTree, Rule } from "@oxlint/plugins";

const defaultOptions = {
  block: ["describe", "it", "context", "test", "tape", "fixture", "serial", "Feature", "Scenario", "Given", "And", "When", "Then"],
  focus: ["only"],
  functions: [] as string[],
  fix: false,
};

const nameListSchema = { type: "array", items: { type: "string" }, uniqueItems: true } as const;

function getCallPath(node: ESTree.Node): string {
  const path: string[] = [];
  let current = node;

  for (;;) {
    if (current.type === "MemberExpression" && !current.computed && current.property.type === "Identifier") {
      path.push(current.property.name);
      current = current.object;
    } else if (current.type === "CallExpression") {
      current = current.callee;
    } else {
      if (current.type === "Identifier") path.push(current.name);
      return path.reverse().join(".");
    }
  }
}

export const noOnlyTests: Rule = {
  meta: {
    docs: { description: "disallow focused/only tests", category: "Possible Errors", recommended: true },
    fixable: "code",
    schema: [
      {
        type: "object",
        properties: {
          block: { ...nameListSchema, default: defaultOptions.block },
          focus: { ...nameListSchema, default: defaultOptions.focus },
          functions: { ...nameListSchema, default: defaultOptions.functions },
          fix: { type: "boolean", default: defaultOptions.fix },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = context.options[0] as Partial<typeof defaultOptions> | undefined;
    const blocks = options?.block ?? defaultOptions.block;
    const focus = options?.focus ?? defaultOptions.focus;
    const functions = options?.functions ?? defaultOptions.functions;
    const fix = !!options?.fix;

    return {
      Identifier(node) {
        if (functions.includes(node.name)) {
          context.report({ node, message: `${node.name} not permitted` });
        }

        if (node.parent.type !== "MemberExpression" || !focus.includes(node.name)) return;

        const callPath = getCallPath(node.parent);
        if (!blocks.find((block) => callPath.startsWith(block.endsWith("*") ? block.slice(0, -1) : `${block}.`))) return;

        const rangeStart = node.range?.[0];
        const rangeEnd = node.range?.[1];
        context.report({
          node,
          message: `${callPath} not permitted`,
          fix: fix && rangeStart != null && rangeEnd != null ? (fixer) => fixer.removeRange([rangeStart - 1, rangeEnd]) : undefined,
        });
      },
    };
  },
};
