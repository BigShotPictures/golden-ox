import { defineRule, type ESTree, type SourceCode, type Variable } from "@oxlint/plugins";
import {
  classifyUnsafeDictionaryValue,
  classifyWideningTarget,
  isKnownEvidenceExpression,
} from "../lib/dictionary-types.ts";
import {
  containsUnknownType,
  functionParameterBindingName,
  functionParameterTypeAnnotation,
} from "../lib/function-parameters.ts";
import { resolveVariable } from "../lib/scope.ts";
import { type TypeEnvironment, withTypeBindings } from "../lib/type-alias-resolution.ts";

type TypeAssertion = ESTree.TSAsExpression | ESTree.TSTypeAssertion;
type FunctionOwner = ESTree.ArrowFunctionExpression | ESTree.Function;
type InitializedProperty = ESTree.AccessorProperty | ESTree.PropertyDefinition;
type WideningTarget = ReturnType<typeof classifyWideningTarget>;

function unwrapExpression(expression: ESTree.Expression): ESTree.Expression {
  let current = expression;
  while (
    current.type === "ParenthesizedExpression" ||
    current.type === "TSAsExpression" ||
    current.type === "TSSatisfiesExpression" ||
    current.type === "TSTypeAssertion" ||
    current.type === "TSNonNullExpression"
  ) {
    current = current.expression;
  }
  return current;
}

function variableDeclarator(variable: Variable) {
  if (variable.defs.length !== 1) {
    return null;
  }
  const [definition] = variable.defs;
  return definition?.type === "Variable" && definition.node.type === "VariableDeclarator"
    ? definition.node
    : null;
}

function isStableConstVariable(variable: Variable, declarator: ESTree.VariableDeclarator) {
  return (
    declarator.parent.type === "VariableDeclaration" &&
    declarator.parent.kind === "const" &&
    variable.references.every((reference) => reference.init || !reference.isWrite())
  );
}

function hasKnownEvidence(
  sourceCode: SourceCode,
  expression: ESTree.Expression,
  visitedVariables = new Set<Variable>(),
): boolean {
  if (isKnownEvidenceExpression(expression)) {
    return true;
  }
  const unwrapped = unwrapExpression(expression);
  if (unwrapped.type !== "Identifier") {
    return false;
  }
  const variable = resolveVariable(sourceCode, unwrapped);
  if (variable === null || visitedVariables.has(variable)) {
    return false;
  }
  const declarator = variableDeclarator(variable);
  if (declarator === null || declarator.init === null || !isStableConstVariable(variable, declarator)) {
    return false;
  }
  visitedVariables.add(variable);
  return hasKnownEvidence(sourceCode, declarator.init, visitedVariables);
}

function isFunctionExpression(node: ESTree.Node | null): node is FunctionOwner {
  return (
    node?.type === "ArrowFunctionExpression" ||
    node?.type === "FunctionDeclaration" ||
    node?.type === "FunctionExpression" ||
    node?.type === "TSDeclareFunction" ||
    node?.type === "TSEmptyBodyFunctionExpression"
  );
}

function localFunctionForCall(sourceCode: SourceCode, callee: ESTree.Expression) {
  const unwrapped = unwrapExpression(callee);
  if (isFunctionExpression(unwrapped)) {
    return unwrapped;
  }
  if (unwrapped.type !== "Identifier") {
    return null;
  }
  const variable = resolveVariable(sourceCode, unwrapped);
  if (variable === null || variable.defs.length !== 1) {
    return null;
  }
  const [definition] = variable.defs;
  if (definition === undefined) {
    return null;
  }
  if (definition.type === "FunctionName" && isFunctionExpression(definition.node)) {
    return definition.node;
  }
  if (definition.type !== "Variable" || definition.node.type !== "VariableDeclarator") {
    return null;
  }
  const initializer = definition.node.init;
  if (initializer === null) {
    return null;
  }
  const unwrappedInitializer = unwrapExpression(initializer);
  return isFunctionExpression(unwrappedInitializer) ? unwrappedInitializer : null;
}

function variableTypeAnnotation(sourceCode: SourceCode, variable: Variable) {
  if (variable.defs.length !== 1) {
    return null;
  }
  const [definition] = variable.defs;
  if (definition === undefined) {
    return null;
  }
  if (
    definition.type === "Variable" &&
    definition.node.type === "VariableDeclarator" &&
    definition.node.id.type === "Identifier"
  ) {
    return definition.node.id.typeAnnotation ?? null;
  }
  if (definition.type !== "Parameter" || !isFunctionExpression(definition.node)) {
    return null;
  }
  const parameter = definition.node.params.find(
    (candidate) => functionParameterBindingName(candidate, sourceCode) === variable.name,
  );
  return parameter === undefined ? null : (functionParameterTypeAnnotation(parameter) ?? null);
}

function hasInformativeType(type: ESTree.TSType, environment: TypeEnvironment) {
  return classifyUnsafeDictionaryValue(type, environment) === null;
}

function hasKnownCallArgumentEvidence(
  sourceCode: SourceCode,
  expression: ESTree.Expression,
  environment: TypeEnvironment,
  visitedVariables = new Set<Variable>(),
): boolean {
  if (expression.type === "ParenthesizedExpression" || expression.type === "TSNonNullExpression") {
    return hasKnownCallArgumentEvidence(
      sourceCode,
      expression.expression,
      environment,
      visitedVariables,
    );
  }
  if (expression.type === "TSAsExpression" || expression.type === "TSTypeAssertion") {
    return hasInformativeType(expression.typeAnnotation, environment);
  }
  if (expression.type === "TSSatisfiesExpression") {
    return hasKnownCallArgumentEvidence(
      sourceCode,
      expression.expression,
      environment,
      visitedVariables,
    );
  }
  if (expression.type === "CallExpression") {
    const owner = localFunctionForCall(sourceCode, expression.callee);
    const returnType = owner?.returnType?.typeAnnotation;
    return returnType !== undefined && hasInformativeType(returnType, environment);
  }
  if (expression.type !== "Identifier") {
    return isKnownEvidenceExpression(expression);
  }
  const variable = resolveVariable(sourceCode, expression);
  if (variable === null || visitedVariables.has(variable)) {
    return false;
  }
  const annotation = variableTypeAnnotation(sourceCode, variable);
  if (annotation !== null) {
    return hasInformativeType(annotation.typeAnnotation, environment);
  }
  const declarator = variableDeclarator(variable);
  if (declarator === null || declarator.init === null || !isStableConstVariable(variable, declarator)) {
    return false;
  }
  visitedVariables.add(variable);
  return hasKnownCallArgumentEvidence(sourceCode, declarator.init, environment, visitedVariables);
}

function typePredicateSubjectIndex(sourceCode: SourceCode, owner: FunctionOwner) {
  const predicate = owner.returnType?.typeAnnotation;
  if (predicate?.type !== "TSTypePredicate" || predicate.parameterName.type !== "Identifier") {
    return null;
  }
  const predicateParameterName = predicate.parameterName.name;
  const index = owner.params.findIndex(
    (parameter) => functionParameterBindingName(parameter, sourceCode) === predicateParameterName,
  );
  return index === -1 ? null : index;
}

function annotationTarget(
  annotation: ESTree.TSTypeAnnotation | null | undefined,
  environment: TypeEnvironment,
) {
  return annotation == null ? null : classifyWideningTarget(annotation.typeAnnotation, environment);
}

function enclosingFunction(node: ESTree.ReturnStatement) {
  let current = node.parent;
  while (current.type !== "Program") {
    if (
      current.type === "ArrowFunctionExpression" ||
      current.type === "FunctionDeclaration" ||
      current.type === "FunctionExpression"
    ) {
      return current;
    }
    current = current.parent;
  }
  return null;
}

function sourceKeyName(sourceCode: SourceCode, key: ESTree.PropertyKey) {
  if (key.type === "Identifier" || key.type === "PrivateIdentifier") {
    return key.name;
  }
  if (key.type === "Literal") {
    return String(key.value);
  }
  return sourceCode.getText(key);
}

function functionName(sourceCode: SourceCode, owner: FunctionOwner) {
  if (owner.id !== null) {
    return owner.id.name;
  }
  const parent = owner.parent;
  if (parent.type === "VariableDeclarator" && parent.id.type === "Identifier") {
    return parent.id.name;
  }
  if (parent.type === "MethodDefinition") {
    return sourceKeyName(sourceCode, parent.key);
  }
  return "anonymous function";
}

function isEmptyObjectExpression(expression: ESTree.Expression) {
  const unwrapped = unwrapExpression(expression);
  return unwrapped.type === "ObjectExpression" && unwrapped.properties.length === 0;
}

export const noKnownValueWidening = defineRule({
  createOnce(context) {
    const annotatedBindings = new Set<string>();
    const predicateNames = new Set<string>();
    const reportFlow = (expression: ESTree.Expression, destination: WideningTarget, subject: string) => {
      if (destination === null) {
        return;
      }
      if (
        (destination.kind === "open dictionary" || destination.kind === "generic container") &&
        isEmptyObjectExpression(expression)
      ) {
        return;
      }
      if (!hasKnownEvidence(context.sourceCode, expression)) {
        return;
      }
      context.report({
        data: { subject, target: destination.kind },
        messageId: "widening",
        node: expression,
      });
    };

    const checkAssignment = (node: ESTree.AssignmentExpression, environment: TypeEnvironment) => {
      if (node.left.type !== "Identifier" || !annotatedBindings.has(node.left.name)) {
        return;
      }
      const variable = resolveVariable(context.sourceCode, node.left);
      if (variable === null) {
        return;
      }
      const declarator = variableDeclarator(variable);
      if (declarator === null || declarator.id.type !== "Identifier") {
        return;
      }
      reportFlow(
        node.right,
        annotationTarget(declarator.id.typeAnnotation, environment),
        `binding \`${declarator.id.name}\``,
      );
    };

    const checkPredicateCall = (node: ESTree.CallExpression, environment: TypeEnvironment) => {
      const callee = unwrapExpression(node.callee);
      if (callee.type === "Identifier" && !predicateNames.has(callee.name)) {
        return;
      }
      const owner = localFunctionForCall(context.sourceCode, node.callee);
      if (owner === null) {
        return;
      }
      const parameterIndex = typePredicateSubjectIndex(context.sourceCode, owner);
      if (parameterIndex === null) {
        return;
      }
      const parameter = owner.params[parameterIndex];
      const argument = node.arguments[parameterIndex];
      if (parameter === undefined || argument === undefined || argument.type === "SpreadElement") {
        return;
      }
      const parameterAnnotation = functionParameterTypeAnnotation(parameter);
      if (parameterAnnotation == null || !containsUnknownType(parameterAnnotation.typeAnnotation)) {
        return;
      }
      if (!hasKnownCallArgumentEvidence(context.sourceCode, argument, environment)) {
        return;
      }
      context.report({
        data: {
          subject: `argument for parameter \`${functionParameterBindingName(parameter, context.sourceCode)}\` of \`${functionName(context.sourceCode, owner)}\``,
          target: "unknown",
        },
        messageId: "widening",
        node: argument,
      });
    };

    const checkProperty = (node: InitializedProperty, environment: TypeEnvironment) => {
      if (node.value !== null) {
        reportFlow(
          node.value,
          annotationTarget(node.typeAnnotation, environment),
          `property \`${sourceKeyName(context.sourceCode, node.key)}\``,
        );
      }
    };
    const checkReturn = (
      node: ESTree.ReturnStatement | ESTree.ArrowFunctionExpression,
      environment: TypeEnvironment,
    ) => {
      const owner = node.type === "ArrowFunctionExpression" ? node : enclosingFunction(node);
      const expression = node.type === "ArrowFunctionExpression" ? node.body : node.argument;
      if (owner?.returnType && expression !== null && expression.type !== "BlockStatement") {
        reportFlow(
          expression,
          annotationTarget(owner.returnType, environment),
          `return value of \`${functionName(context.sourceCode, owner)}\``,
        );
      }
    };
    const checkAssertion = (node: TypeAssertion, environment: TypeEnvironment) => {
      reportFlow(
        node.expression,
        classifyWideningTarget(node.typeAnnotation, environment),
        "assertion",
      );
    };
    const checkVariable = (node: ESTree.VariableDeclarator, environment: TypeEnvironment) => {
      if (node.id.type === "Identifier" && node.init !== null) {
        reportFlow(
          node.init,
          annotationTarget(node.id.typeAnnotation, environment),
          `binding \`${node.id.name}\``,
        );
      }
    };

    return withTypeBindings(context, (defer) => {
      const property = (node: InitializedProperty) => {
        if (node.typeAnnotation && node.value) {
          defer(checkProperty, node);
        }
      };
      const assertion = (node: TypeAssertion) => {
        if (node.parent.type !== "TSAsExpression" && node.parent.type !== "TSTypeAssertion") {
          defer(checkAssertion, node);
        }
      };
      return {
        AccessorProperty: property,
        ArrowFunctionExpression(node) {
          if (node.returnType && node.body.type !== "BlockStatement") {
            defer(checkReturn, node);
          }
        },
        AssignmentExpression(node) {
          if (node.operator === "=" && node.left.type === "Identifier") {
            defer(checkAssignment, node);
          }
        },
        CallExpression(node) {
          const callee = unwrapExpression(node.callee);
          if (callee.type === "Identifier" || isFunctionExpression(callee)) {
            defer(checkPredicateCall, node);
          }
        },
        Program() {
          predicateNames.clear();
          annotatedBindings.clear();
        },
        PropertyDefinition: property,
        ReturnStatement(node) {
          if (node.argument) {
            defer(checkReturn, node);
          }
        },
        TSAsExpression: assertion,
        TSTypeAssertion: assertion,
        TSTypePredicate(node) {
          const owner = node.parent.parent;
          if (!isFunctionExpression(owner) || owner.returnType?.typeAnnotation !== node) {
            return;
          }
          if (owner.id) {
            predicateNames.add(owner.id.name);
          }
          let initializer: ESTree.Node = owner;
          while (
            initializer.parent !== null &&
            "expression" in initializer.parent &&
            initializer.parent.expression === initializer
          ) {
            initializer = initializer.parent;
          }
          const declaration = initializer.parent;
          if (declaration?.type === "VariableDeclarator" && declaration.init === initializer) {
            if (declaration.id.type === "Identifier") {
              predicateNames.add(declaration.id.name);
            } else {
              for (const variable of context.sourceCode.getDeclaredVariables(declaration)) {
                predicateNames.add(variable.name);
              }
            }
          }
        },
        VariableDeclarator(node) {
          if (node.id.type === "Identifier" && node.id.typeAnnotation) {
            annotatedBindings.add(node.id.name);
            if (node.init) {
              defer(checkVariable, node);
            }
          }
        },
      };
    });
  },
  meta: {
    docs: {
      description:
        "Disallow syntactically established values from flowing into explicitly broad or anonymous target types that discard useful evidence.",
    },
    messages: {
      widening:
        "The explicit {{target}} type on {{subject}} discards known type evidence. Keep inference, validate with `satisfies`, or use a named owner contract.",
    },
    type: "problem",
  },
});
