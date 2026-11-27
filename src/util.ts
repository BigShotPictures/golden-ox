import type { Context, ESTree } from "@oxlint/plugins";

export type Node = ESTree.Node;

export type FunctionNode = ESTree.Function | ESTree.ArrowFunctionExpression;

type Keyed = { computed: boolean; key: Node } | { computed: boolean; property: Node };

export const FILE_START = { line: 1, column: 0 };

export function staticString(node: Node | null | undefined): string | undefined {
  if (node?.type === "Literal") return typeof node.value === "string" ? node.value : undefined;
  if (node?.type === "TemplateLiteral" && node.expressions.length === 0) return node.quasis[0]?.value.cooked ?? undefined;
  return undefined;
}

export function nameOf(node: Node | null | undefined): string | undefined {
  return node?.type === "Identifier" || node?.type === "JSXIdentifier" ? node.name : staticString(node);
}

export function propertyName(node: Keyed): string | undefined {
  const key = "key" in node ? node.key : node.property;
  return node.computed ? staticString(key) : nameOf(key);
}

export function calleeName(node: ESTree.CallExpression): string | undefined {
  const { callee } = node;
  if (callee.type === "Identifier") return callee.name;
  return callee.type === "MemberExpression" ? propertyName(callee) : undefined;
}

export function jsxAttributeString(node: ESTree.JSXAttribute): string | undefined {
  return staticString(node.value?.type === "JSXExpressionContainer" ? node.value.expression : node.value);
}

export function isFunction(node: Node | null | undefined): node is FunctionNode {
  return node?.type === "FunctionDeclaration" || node?.type === "FunctionExpression" || node?.type === "ArrowFunctionExpression";
}

export function functionName(node: FunctionNode): string | undefined {
  if (node.type !== "ArrowFunctionExpression" && node.id) return node.id.name;
  let parent: Node = node.parent;
  while (parent.type === "TSSatisfiesExpression" || parent.type === "TSAsExpression") parent = parent.parent;
  return parent.type === "VariableDeclarator" ? nameOf(parent.id) : undefined;
}

export function stringListSchema(key: string) {
  return [{ type: "object", properties: { [key]: { type: "array", items: { type: "string" } } }, additionalProperties: false }];
}

export function stringListOption(context: Context, key: string): string[] {
  const options = context.options[0] as Record<string, string[] | undefined> | undefined;
  return options?.[key] ?? [];
}
