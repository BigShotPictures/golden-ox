import type { Context, ESTree, SourceCode, Visitor } from "@oxlint/plugins";
import { bindsTypeParameter } from "./lexical-type-parameters.ts";

type Binding =
  | ESTree.Class
  | ESTree.ImportDefaultSpecifier
  | ESTree.ImportNamespaceSpecifier
  | ESTree.ImportSpecifier
  | ESTree.TSEnumDeclaration
  | ESTree.TSInterfaceDeclaration
  | ESTree.TSTypeAliasDeclaration;

export type TypeEnvironment = {
  bindingsByName: Map<string, Map<ESTree.Node, Binding | null>>;
  visitorKeys: SourceCode["visitorKeys"];
};

type Check<Node extends ESTree.Node> = (node: Node, environment: TypeEnvironment) => void;
type Defer = <Node extends ESTree.Node>(check: Check<Node>, node: Node) => void;
type Substitutions = ReadonlyMap<string, { substitutions: Substitutions; type: ESTree.TSType }>;
type Matcher = (type: ESTree.TSType, matches: (child: ESTree.TSType) => boolean) => boolean;

const environmentsByProgram = new WeakMap<ESTree.Program, TypeEnvironment>();

function enclosingTypeScope(node: ESTree.Node) {
  let current = node.parent;
  while (current !== null) {
    if (
      current.type === "Program" ||
      current.type === "BlockStatement" ||
      current.type === "TSModuleBlock" ||
      current.type === "StaticBlock" ||
      current.type === "SwitchStatement"
    ) {
      return current;
    }
    current = current.parent;
  }
  return node;
}

const bindingTypes: readonly Binding["type"][] = [
  "ClassDeclaration",
  "ClassExpression",
  "ImportDefaultSpecifier",
  "ImportNamespaceSpecifier",
  "ImportSpecifier",
  "TSEnumDeclaration",
  "TSInterfaceDeclaration",
  "TSTypeAliasDeclaration",
];

function recordBinding(node: Binding, environment: TypeEnvironment) {
  const name = ("local" in node ? node.local : node.id)?.name;
  if (name === undefined) {
    return;
  }
  let scopes = environment.bindingsByName.get(name);
  if (!scopes) {
    scopes = new Map();
    environment.bindingsByName.set(name, scopes);
  }
  const scope = enclosingTypeScope(node);
  scopes.set(scope, scopes.has(scope) ? null : node);
}

export function withTypeBindings(context: Context, createVisitors: (defer: Defer) => Visitor): Visitor {
  const checks: Array<Check<ESTree.Node>> = [];
  const nodes: ESTree.Node[] = [];
  const visitors = createVisitors((check, node) => {
    checks.push(check as Check<ESTree.Node>);
    nodes.push(node);
  });
  let environment: TypeEnvironment | null = null;
  let collect = false;
  const indexedVisitors: Record<string, Visitor[string]> = visitors;
  for (const kind of bindingTypes) {
    const visit = indexedVisitors[kind];
    indexedVisitors[kind] = (node: Binding) => {
      if (collect && environment !== null) {
        recordBinding(node, environment);
      }
      visit?.(node);
    };
  }
  const start = visitors.Program as (() => void) | undefined;
  visitors.Program = (program) => {
    checks.length = 0;
    nodes.length = 0;
    const cached = environmentsByProgram.get(program);
    collect = cached === undefined;
    if (cached === undefined) {
      environment = {
        bindingsByName: new Map(),
        visitorKeys: context.sourceCode.visitorKeys,
      };
      environmentsByProgram.set(program, environment);
    } else {
      environment = cached;
    }
    start?.();
  };
  visitors["Program:exit"] = () => {
    if (environment !== null) {
      for (let i = 0; i < checks.length; i += 1) {
        checks[i](nodes[i], environment);
      }
    }
    checks.length = 0;
    nodes.length = 0;
    environment = null;
  };
  return visitors;
}

export function visibleTypeBinding(name: string, use: ESTree.Node, environment: TypeEnvironment) {
  const scopes = environment.bindingsByName.get(name);
  let child: ESTree.Node | null = null;
  for (let node: ESTree.Node | null = use; node; node = node.parent) {
    if (scopes?.has(node)) {
      return scopes.get(node);
    }
    if (bindsTypeParameter(node, child, name, environment.visitorKeys)) {
      return null;
    }
    child = node;
  }
  return undefined;
}

export function visibleTypeAlias(name: string, use: ESTree.Node, environment: TypeEnvironment) {
  if (!environment.bindingsByName.has(name)) {
    return null;
  }
  const declaration = visibleTypeBinding(name, use, environment);
  return declaration?.type === "TSTypeAliasDeclaration" ? declaration : null;
}

function aliasSubstitutions(alias: ESTree.TSTypeAliasDeclaration, reference: ESTree.TSTypeReference, base: Substitutions) {
  const parameters = alias.typeParameters?.params ?? [];
  const arguments_ = reference.typeArguments?.params ?? [];
  const next = new Map(base);
  for (const [index, parameter] of parameters.entries()) {
    const explicitArgument = arguments_[index];
    const argument = explicitArgument ?? parameter.default;
    if (argument === null || argument === undefined) {
      return null;
    }
    const argumentSubstitutions = explicitArgument === undefined ? next : base;
    next.set(parameter.name.name, {
      substitutions: new Map(argumentSubstitutions),
      type: argument,
    });
  }
  return next;
}

export function resolvedTypeMatches(type: ESTree.TSType, environment: TypeEnvironment, matcher: Matcher) {
  const evaluate = (
    current: ESTree.TSType,
    substitutions: Substitutions,
    resolvingAliases: ReadonlySet<ESTree.TSTypeAliasDeclaration>,
  ): boolean => {
    if (current.type === "TSTypeReference") {
      const name = current.typeName.type === "Identifier" ? current.typeName.name : null;
      if (name !== null) {
        const substitution = substitutions.get(name);
        if (substitution !== undefined && !current.typeArguments?.params.length) {
          return evaluate(substitution.type, substitution.substitutions, resolvingAliases);
        }
        const alias = visibleTypeAlias(name, current, environment);
        if (alias !== null && !resolvingAliases.has(alias)) {
          const nextSubstitutions = aliasSubstitutions(alias, current, substitutions);
          if (nextSubstitutions !== null) {
            const nextResolving = new Set(resolvingAliases);
            nextResolving.add(alias);
            return evaluate(alias.typeAnnotation, nextSubstitutions, nextResolving);
          }
        }
      }
    }
    return matcher(current, (child) => evaluate(child, substitutions, resolvingAliases));
  };

  return evaluate(type, new Map(), new Set());
}
