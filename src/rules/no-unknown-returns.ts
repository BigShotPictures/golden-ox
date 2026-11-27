import { defineRule, type ESTree } from "@oxlint/plugins";
import { resolvedTypeMatches, type TypeEnvironment, withTypeBindings } from "../lib/type-alias-resolution.ts";

function resolvesToUnknown(type: ESTree.TSType, environment: TypeEnvironment) {
  return resolvedTypeMatches(type, environment, (resolved, matches) => {
    if (resolved.type === "TSUnknownKeyword") {
      return true;
    }
    if (resolved.type === "TSParenthesizedType") {
      return matches(resolved.typeAnnotation);
    }
    if (resolved.type === "TSUnionType") {
      return resolved.types.some(matches);
    }
    if (
      resolved.type !== "TSTypeReference" ||
      resolved.typeName.type !== "Identifier" ||
      (resolved.typeName.name !== "Promise" && resolved.typeName.name !== "PromiseLike")
    ) {
      return false;
    }
    const value = resolved.typeArguments?.params[0];
    return value !== undefined && matches(value);
  });
}

export const noUnknownReturns = defineRule({
  createOnce(context) {
    const check = (type: ESTree.TSType, environment: TypeEnvironment) => {
      if (resolvesToUnknown(type, environment)) {
        context.report({ messageId: "unknownReturn", node: type });
      }
    };
    return withTypeBindings(context, (defer) => {
      const checkReturnType = (node: { returnType?: ESTree.TSTypeAnnotation | null }) => {
        if (node.returnType) {
          defer(check, node.returnType.typeAnnotation);
        }
      };
      return {
        ArrowFunctionExpression: checkReturnType,
        FunctionDeclaration: checkReturnType,
        FunctionExpression: checkReturnType,
        TSCallSignatureDeclaration: checkReturnType,
        TSConstructorType: checkReturnType,
        TSConstructSignatureDeclaration: checkReturnType,
        TSDeclareFunction: checkReturnType,
        TSEmptyBodyFunctionExpression: checkReturnType,
        TSFunctionType: checkReturnType,
        TSMethodSignature: checkReturnType,
      };
    });
  },
  meta: {
    docs: {
      description:
        "Disallow functions whose explicit return contract is unknown or Promise<unknown>.",
    },
    messages: {
      unknownReturn:
        "This function exposes `unknown` to its caller. Parse the value at its boundary and return a named domain type.",
    },
    type: "problem",
  },
});
