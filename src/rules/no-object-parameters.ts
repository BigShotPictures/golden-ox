import { defineRule, type ESTree } from "@oxlint/plugins";
import {
  functionParameterBindingName,
  functionParameterTypeAnnotation,
} from "../lib/function-parameters.ts";
import { withTypeBindings, resolvedTypeMatches, type TypeEnvironment } from "../lib/type-alias-resolution.ts";

const resolvesToObject = (type: ESTree.TSType, environment: TypeEnvironment): boolean =>
  resolvedTypeMatches(type, environment, (resolved, matches) => {
    if (resolved.type === "TSObjectKeyword") {
      return true;
    }
    if (resolved.type === "TSParenthesizedType") {
      return matches(resolved.typeAnnotation);
    }
    return resolved.type === "TSUnionType" && resolved.types.some(matches);
  });

export const noObjectParameters = defineRule({
  createOnce(context) {
    const checkParameter = (parameter: ESTree.ParamPattern, environment: TypeEnvironment) => {
      const type = functionParameterTypeAnnotation(parameter)?.typeAnnotation;
      if (type && resolvesToObject(type, environment)) {
        context.report({
          data: { parameter: functionParameterBindingName(parameter, context.sourceCode) },
          messageId: "objectParameter",
          node: type,
        });
      }
    };

    return withTypeBindings(context, (defer) => {
      const checkParameters = (node: ESTree.Node) => {
        if (
          !("params" in node) ||
          node.type === "TSTypeParameterDeclaration" ||
          node.type === "TSTypeParameterInstantiation"
        ) {
          return;
        }
        for (const parameter of node.params) {
          if (functionParameterTypeAnnotation(parameter)) {
            defer(checkParameter, parameter);
          }
        }
      };
      return {
        ArrowFunctionExpression: checkParameters,
        FunctionDeclaration: checkParameters,
        FunctionExpression: checkParameters,
        TSCallSignatureDeclaration: checkParameters,
        TSConstructorType: checkParameters,
        TSConstructSignatureDeclaration: checkParameters,
        TSDeclareFunction: checkParameters,
        TSEmptyBodyFunctionExpression: checkParameters,
        TSFunctionType: checkParameters,
        TSMethodSignature: checkParameters,
      };
    });
  },
  meta: {
    docs: {
      description:
        "Disallow object function parameters; inputs must use an owner-provided type and be parsed at their boundary.",
    },
    messages: {
      objectParameter:
        "Parameter `{{parameter}}` uses the broad `object` type. Accept a named owner type; parse external input at its boundary before calling this function.",
    },
    type: "problem",
  },
});
