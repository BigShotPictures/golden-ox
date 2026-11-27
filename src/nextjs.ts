import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { ESTree, Rule } from "@oxlint/plugins";
import {
  FILE_START,
  type FunctionNode,
  type Node,
  calleeName,
  functionName,
  isFunction,
  jsxAttributeString,
  nameOf,
  propertyName,
  staticString,
  stringListOption,
  stringListSchema,
} from "./util.ts";

const SERVER_PROPS = "getServerSideProps";
const DYNAMIC_EXPORT = 'ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[id.name="dynamic"]';

function isAppFile(filename: string, names: string): boolean {
  return filename.split(/[\\/]/).includes("app") && new RegExp(`^(${names})\\.[jt]sx?$`).test(basename(filename));
}

function noAsyncComponent(file: "page" | "layout"): Rule {
  return {
    create(context) {
      const hasLoadingFile = () =>
        ["js", "jsx", "ts", "tsx"].some((extension) => existsSync(join(dirname(context.filename), `loading.${extension}`)));
      if (!isAppFile(context.filename, file) || (file === "page" && hasLoadingFile())) return {};
      const asyncComponents: Node[] = [];
      let dynamic: string | undefined;
      return {
        [DYNAMIC_EXPORT](node: ESTree.VariableDeclarator) {
          dynamic = staticString(node.init);
        },
        ":function[async=true]"(node: FunctionNode) {
          if (node.parent.type === "ExportDefaultDeclaration" || /^[A-Z]/.test(functionName(node) ?? "")) asyncComponents.push(node);
        },
        "Program:exit"() {
          if (dynamic !== undefined && dynamic !== "auto") return;
          for (const node of asyncComponents) {
            context.report({
              node,
              message: `An async component blocks the ${file} render. Put it in <Suspense> or set the \`dynamic\` segment option.`,
            });
          }
        },
      };
    },
  };
}

export const nextjsRules: Record<string, Rule> = {
  "nextjs-no-async-page": noAsyncComponent("page"),
  "nextjs-no-async-layout": noAsyncComponent("layout"),

  "nextjs-no-before-interactive": {
    create(context) {
      return {
        JSXAttribute(node) {
          if (nameOf(node.name) === "strategy" && jsxAttributeString(node) === "beforeInteractive") {
            context.report({ node, message: "`beforeInteractive` delays hydration. Use a different strategy." });
          }
        },
      };
    },
  },

  "nextjs-no-dynamic-auto": {
    create(context) {
      return {
        [DYNAMIC_EXPORT](node: ESTree.VariableDeclarator) {
          if (staticString(node.init) === "force-dynamic") {
            context.report({ node, message: "Do not use `force-dynamic`. Use `cache: 'no-store'` on `fetch` or call `cookies()`." });
          }
        },
      };
    },
  },

  "nextjs-require-explicit-dynamic": {
    create(context) {
      if (!isAppFile(context.filename, "page|route")) return {};
      let dynamic: string | undefined;
      return {
        [DYNAMIC_EXPORT](node: ESTree.VariableDeclarator) {
          dynamic = staticString(node.init);
        },
        "Program:exit"() {
          if (dynamic === undefined || dynamic === "auto") {
            context.report({ loc: FILE_START, message: "Export a `dynamic` segment option with a value other than `auto`." });
          }
        },
      };
    },
  },

  "nextjs-no-fetch-in-server-props": {
    create(context) {
      return {
        CallExpression(node) {
          const url = node.arguments[0];
          if (nameOf(node.callee) !== "fetch" || !url) return;
          if (!/^["'`](\/(?!\/)|\$\{[^}]+\}\/api\/)/.test(context.sourceCode.getText(url))) return;
          let ancestor: Node | null = node.parent;
          while (ancestor && !(isFunction(ancestor) && functionName(ancestor) === SERVER_PROPS)) ancestor = ancestor.parent;
          if (ancestor) {
            context.report({ node, message: "Do not fetch your own API in `getServerSideProps`. Call the shared code directly." });
          }
        },
      };
    },
  },

  "nextjs-no-get-initial-props": {
    create(context) {
      const check = (node: Node, name: string | undefined) => {
        if (name === "getInitialProps") {
          context.report({ node, message: "Do not use `getInitialProps`. Use `getServerSideProps` or `getStaticProps`." });
        }
      };
      return {
        AssignmentExpression(node) {
          if (node.left.type === "MemberExpression") check(node, propertyName(node.left));
        },
        MethodDefinition(node) {
          check(node, propertyName(node));
        },
        PropertyDefinition(node) {
          check(node, propertyName(node));
        },
      };
    },
  },

  "nextjs-unneeded-get-server-side-props": {
    create(context) {
      return {
        ":function"(node: FunctionNode) {
          if (functionName(node) !== SERVER_PROPS) return;
          const usesContext = context.sourceCode
            .getDeclaredVariables(node)
            .some((variable) => variable.references.length > 0 && variable.defs.some((definition) => definition.type === "Parameter"));
          if (!usesContext) {
            context.report({ node, message: "`getServerSideProps` does not use the request context. Use `getStaticProps`." });
          }
        },
      };
    },
  },

  "nextjs-safe-next-public-env-usage": {
    meta: { schema: stringListSchema("allow") },
    create(context) {
      const allowed = stringListOption(context, "allow");
      const isProcessEnv = (node: Node | null | undefined) => node != null && context.sourceCode.getText(node) === "process.env";
      const check = (node: Node, name: string | undefined) => {
        if (name?.startsWith("NEXT_PUBLIC_") && !allowed.includes(name)) {
          context.report({ node, message: `"${name}" is not in the allowed NEXT_PUBLIC_* list.` });
        }
      };
      return {
        MemberExpression(node) {
          if (isProcessEnv(node.object)) check(node, propertyName(node));
        },
        VariableDeclarator(node) {
          if (node.id.type !== "ObjectPattern" || !isProcessEnv(node.init)) return;
          for (const property of node.id.properties) {
            if (property.type === "Property") check(property, propertyName(property));
          }
        },
      };
    },
  },

  "nextjs-no-self-hosted-videos": {
    create(context) {
      return {
        Literal(node) {
          const { value } = node;
          if (typeof value === "string" && /\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(value) && !/^(https?:)?\/\//.test(value)) {
            context.report({ node, message: "Do not host video files in the application. Serve them from a video CDN." });
          }
        },
      };
    },
  },

  "nextjs-use-next-script": {
    create(context) {
      const message = "Use `next/script` to load scripts.";
      return {
        JSXOpeningElement(node) {
          if (nameOf(node.name) !== "script") return;
          const isJsonLd = node.attributes.some(
            (attribute) =>
              attribute.type === "JSXAttribute" &&
              nameOf(attribute.name) === "type" &&
              jsxAttributeString(attribute) === "application/ld+json",
          );
          if (!isJsonLd) context.report({ node, message });
        },
        CallExpression(node) {
          if (calleeName(node) === "createElement" && staticString(node.arguments[0])?.toLowerCase() === "script") {
            context.report({ node, message });
          }
        },
      };
    },
  },
};
