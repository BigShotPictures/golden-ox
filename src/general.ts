import type { Rule } from "@oxlint/plugins";
import { FILE_START, type Node, isFunction, nameOf, propertyName, staticString, stringListOption, stringListSchema } from "./util.ts";

export const generalRules: Record<string, Rule> = {
  "bfcache-integrity-no-unload-listeners": {
    create(context) {
      const message = "Do not use `unload` or `beforeunload`. They disable the back-forward cache. Use `pagehide` instead.";
      return {
        CallExpression(node) {
          const { callee } = node;
          const name = callee.type === "MemberExpression" ? propertyName(callee) : nameOf(callee);
          if (name === "addEventListener" && /^(before)?unload$/.test(staticString(node.arguments[0]) ?? "")) {
            context.report({ node, message });
          }
        },
        AssignmentExpression(node) {
          if (node.left.type === "MemberExpression" && /^on(before)?unload$/.test(propertyName(node.left) ?? "")) {
            context.report({ node, message });
          }
        },
      };
    },
  },

  "bfcache-integrity-require-noopener-attribute": {
    create(context) {
      return {
        CallExpression(node) {
          if (!/^(window|globalThis|self)\.open$/.test(context.sourceCode.getText(node.callee))) return;
          const features = node.arguments[2];
          const text = features ? staticString(features) : "";
          if (text !== undefined && !/noopener|noreferrer/.test(text)) {
            context.report({ node, message: "`window.open` must use `noopener` or `noreferrer`." });
          }
        },
      };
    },
  },

  "no-assign-window-location": {
    create(context) {
      return {
        AssignmentExpression(node) {
          if (/^((window|globalThis|self|document)\.)?location(\.href)?$/.test(context.sourceCode.getText(node.left))) {
            context.report({ node, message: "Do not assign to `window.location`. Use the router to navigate." });
          }
        },
      };
    },
  },

  "no-cors-headers": {
    create(context) {
      const check = (node: Node, text: string) => {
        if (/access-control-/i.test(text)) context.report({ node, message: "CORS headers need a security review." });
      };
      return {
        Literal(node) {
          if (typeof node.value === "string") check(node, node.value);
        },
        TemplateElement(node) {
          check(node, node.value.raw);
        },
      };
    },
  },

  "no-dangerous-html": {
    create(context) {
      const message = "Do not create DOM from HTML strings. Use DOM APIs or a sanitizer.";
      return {
        AssignmentExpression(node) {
          if (node.left.type === "MemberExpression" && /^(inner|outer)HTML$/.test(propertyName(node.left) ?? "")) {
            context.report({ node, message });
          }
        },
        CallExpression(node) {
          const { callee } = node;
          if (callee.type === "MemberExpression" && /^(insertAdjacentHTML|parseFromString)$/.test(propertyName(callee) ?? "")) {
            context.report({ node, message });
          }
        },
        JSXAttribute(node) {
          if (/^(dangerouslySetInnerHTML|srcDoc|srcdoc)$/.test(nameOf(node.name) ?? "")) context.report({ node, message });
        },
      };
    },
  },

  "set-cookie-validation": {
    meta: { schema: stringListSchema("cookieAllowList") },
    create(context) {
      const allowed = stringListOption(context, "cookieAllowList");
      const { sourceCode } = context;
      const check = (node: Node, name: string | undefined) => {
        if (name === undefined) context.report({ node, message: "The cookie name is not static. Use a name from the allowed cookie list." });
        else if (!allowed.includes(name)) context.report({ node, message: `Cookie "${name}" is not in the allowed cookie list.` });
      };
      const nameInHeader = (node: Node | undefined) => {
        const text = node?.type === "TemplateLiteral" ? node.quasis[0]?.value.cooked : staticString(node);
        return text?.includes("=") ? text.slice(0, text.indexOf("=")).trim() : undefined;
      };
      return {
        AssignmentExpression(node) {
          if (sourceCode.getText(node.left) === "document.cookie") check(node, nameInHeader(node.right));
        },
        CallExpression(node) {
          const { callee } = node;
          if (callee.type !== "MemberExpression") return;
          const method = propertyName(callee) ?? "";
          const [first, second] = node.arguments;
          if (/^(set|append|setHeader)$/.test(method) && staticString(first)?.toLowerCase() === "set-cookie") {
            check(node, nameInHeader(second));
          } else if (method === "set" && /cookie/i.test(sourceCode.getText(callee.object))) {
            const nameProperty =
              first?.type === "ObjectExpression"
                ? first.properties.find((property) => property.type === "Property" && propertyName(property) === "name")
                : undefined;
            check(node, staticString(nameProperty?.type === "Property" ? nameProperty.value : first));
          }
        },
      };
    },
  },

  "no-serial-async-calls": {
    create(context) {
      const awaitedDeclaration = (node: Node | undefined) =>
        node?.type === "VariableDeclaration" && node.declarations.length === 1 && node.declarations[0]?.init?.type === "AwaitExpression"
          ? node
          : undefined;
      return {
        BlockStatement(block) {
          block.body.forEach((statement, index) => {
            const previous = awaitedDeclaration(block.body[index - 1]);
            const current = awaitedDeclaration(statement);
            if (!previous || !current) return;
            const [start, end] = current.range;
            const usesPrevious = context.sourceCode
              .getDeclaredVariables(previous)
              .some((variable) =>
                variable.references.some((reference) => reference.identifier.range[0] >= start && reference.identifier.range[1] <= end),
              );
            if (!usesPrevious) {
              context.report({ node: current, message: "This `await` does not use the result of the `await` before it. Use `Promise.all`." });
            }
          });
        },
      };
    },
  },

  "no-unnecessary-prop-spreading": {
    create(context) {
      return {
        JSXSpreadAttribute(node) {
          if (node.argument.type === "ObjectExpression") {
            context.report({ node, message: "Do not spread an object literal into props. Pass each prop explicitly." });
          }
        },
      };
    },
  },

  "require-docs-on-exported-functions": {
    create(context) {
      const hasDocs = (node: Node) => {
        const comment = context.sourceCode.getCommentsBefore(node).at(-1);
        return comment?.type === "Block" && comment.value.startsWith("*");
      };
      return {
        Program(program) {
          const localFunctions = new Map<string, Node>();
          for (const statement of program.body) {
            if (statement.type === "FunctionDeclaration" && statement.id) localFunctions.set(statement.id.name, statement);
            if (statement.type !== "VariableDeclaration") continue;
            for (const declarator of statement.declarations) {
              if (isFunction(declarator.init) && declarator.id.type === "Identifier") localFunctions.set(declarator.id.name, statement);
            }
          }
          const exported = new Set<Node | undefined>();
          for (const statement of program.body) {
            if (statement.type === "ExportNamedDeclaration") {
              const { declaration } = statement;
              const declaresFunction =
                declaration?.type === "VariableDeclaration" && declaration.declarations.some((declarator) => isFunction(declarator.init));
              if (isFunction(declaration) || declaresFunction) exported.add(statement);
              if (statement.source) continue;
              for (const specifier of statement.specifiers) exported.add(localFunctions.get(nameOf(specifier.local) ?? ""));
            }
            if (statement.type === "ExportDefaultDeclaration") {
              const { declaration } = statement;
              if (isFunction(declaration)) exported.add(statement);
              if (declaration.type === "Identifier") exported.add(localFunctions.get(declaration.name));
            }
          }
          for (const node of exported) {
            if (node && !hasDocs(node)) context.report({ node, message: "Exported functions must have a JSDoc comment." });
          }
        },
      };
    },
  },

  "typescript-only": {
    create(context) {
      return {
        Program() {
          const { filename } = context;
          if (/\.[cm]?jsx?$/.test(filename) && !/(\.(config|setup)|\.eslintrc)\.[cm]?js$/.test(filename)) {
            context.report({ loc: FILE_START, message: "JavaScript files are not allowed. Convert the file to TypeScript." });
          }
        },
      };
    },
  },
};
