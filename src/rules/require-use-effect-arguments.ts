import type { Rule } from "@oxlint/plugins";

export const requireUseEffectArguments: Rule = {
  meta: { hasSuggestions: false, type: "problem" },
  create(context) {
    const useEffectNames = new Set<string>();

    return {
      CallExpression(node) {
        const { callee } = node;
        let name: string | undefined;

        if (callee.type === "Identifier") {
          name = callee.name;
        } else if (callee.type === "MemberExpression") {
          const { object, property } = callee;
          if (object.type === "Identifier" && property.type === "Identifier") {
            name = `${object.name}.${property.name}`;
          }
        }

        if (name && useEffectNames.has(name) && node.arguments.length < 2) {
          context.report({ message: `${name} must be called with a second argument (dependency array).`, node });
        }
      },
      ImportDeclaration(node) {
        if (node.source.value !== "react") return;

        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier" && specifier.imported.type === "Identifier" && specifier.imported.name === "useEffect") {
            useEffectNames.add(specifier.local.name);
          } else if (specifier.type === "ImportDefaultSpecifier") {
            useEffectNames.add(`${specifier.local.name}.useEffect`);
          }
        }
      },
    };
  },
};
