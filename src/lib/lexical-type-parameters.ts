import type { ESTree, SourceCode } from "@oxlint/plugins";

type VisitorKeys = SourceCode["visitorKeys"];

function isNode(value: unknown): value is ESTree.Node {
  return typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
}

function hasInferTypeParameter(node: ESTree.Node, name: string, visitorKeys: VisitorKeys): boolean {
  if (node.type === "TSInferType" && node.typeParameter.name.name === name) {
    return true;
  }
  const fields = node as unknown as Readonly<Record<string, unknown>>;
  for (const key of visitorKeys[node.type] ?? []) {
    const value = fields[key];
    if (isNode(value) && hasInferTypeParameter(value, name, visitorKeys)) {
      return true;
    }
    if (Array.isArray(value) && value.some((child: unknown) => isNode(child) && hasInferTypeParameter(child, name, visitorKeys))) {
      return true;
    }
  }
  return false;
}

export function bindsTypeParameter(node: ESTree.Node, child: ESTree.Node | null, name: string, visitorKeys: VisitorKeys) {
  return (
    ("typeParameters" in node && node.typeParameters?.params.some((parameter) => parameter.name.name === name)) ||
    (node.type === "TSMappedType" && (child === node.nameType || child === node.typeAnnotation) && node.key.name === name) ||
    (node.type === "TSConditionalType" && child === node.trueType && hasInferTypeParameter(node.extendsType, name, visitorKeys))
  );
}
