import { basename } from "node:path";
import type { Context, ESTree, Rule, RuleMeta, Visitor } from "@oxlint/plugins";
import { FILE_START, type Node, propertyName, staticString, stringListOption, stringListSchema } from "./util.ts";

const SECURITY_HEADERS = new Map([
  ["content-security-policy", /\S/],
  ["strict-transport-security", /max-age=\d+/i],
  ["x-frame-options", /^(deny|sameorigin)$/i],
  ["x-content-type-options", /^nosniff$/i],
  ["referrer-policy", /\S/],
]);

function inNextConfig(create: (context: Context) => Visitor, meta?: RuleMeta): Rule {
  return {
    meta,
    create: (context) => (/^next\.config\.[cm]?[jt]s$/.test(basename(context.filename)) ? create(context) : {}),
  };
}

function findProperty(object: ESTree.ObjectExpression, name: string): ESTree.ObjectProperty | undefined {
  return object.properties.find(
    (property): property is ESTree.ObjectProperty => property.type === "Property" && propertyName(property) === name,
  );
}

function literalValue(node: Node) {
  return node.type === "Literal" ? node.value : undefined;
}

export const nextConfigRules: Record<string, Rule> = {
  "nextjs-missing-react-strict-mode": inNextConfig((context) => {
    let option: ESTree.ObjectProperty | undefined;
    return {
      ObjectExpression(node) {
        option ??= findProperty(node, "reactStrictMode");
      },
      "Program:exit"() {
        if (!option) {
          context.report({ loc: FILE_START, message: "Set `reactStrictMode: true` in the Next.js config." });
        } else if (literalValue(option.value) !== true) {
          context.report({ node: option, message: "`reactStrictMode` must be `true`." });
        }
      },
    };
  }),

  "nextjs-no-production-source-maps": inNextConfig((context) => ({
    ObjectExpression(node) {
      const option = findProperty(node, "productionBrowserSourceMaps");
      if (option && literalValue(option.value) !== false) {
        context.report({ node: option, message: "Production source maps make the source code public." });
      }
    },
  })),

  "nextjs-safe-svg-images": inNextConfig((context) => ({
    ObjectExpression(node) {
      const option = findProperty(node, "dangerouslyAllowSVG");
      if (option && literalValue(option.value) !== false && !findProperty(node, "contentSecurityPolicy")) {
        context.report({ node: option, message: "`dangerouslyAllowSVG` needs a `contentSecurityPolicy`." });
      }
    },
  })),

  "nextjs-safe-url-imports": inNextConfig(
    (context) => {
      const allowed = stringListOption(context, "urlImports");
      return {
        ObjectExpression(node) {
          const option = findProperty(node, "urlImports");
          if (!option) return;
          const entries = option.value.type === "ArrayExpression" ? option.value.elements : [option.value];
          for (const entry of entries) {
            const url = staticString(entry);
            if (entry && (url === undefined || !allowed.includes(url))) {
              context.report({ node: entry, message: "This URL import is not in the approved list." });
            }
          }
        },
      };
    },
    { schema: stringListSchema("urlImports") },
  ),

  "nextjs-missing-security-headers": inNextConfig((context) => {
    const missing = new Set(SECURITY_HEADERS.keys());
    return {
      ObjectExpression(node) {
        const header = staticString(findProperty(node, "key")?.value)?.toLowerCase();
        const validValue = header === undefined ? undefined : SECURITY_HEADERS.get(header);
        if (header === undefined || !validValue) return;
        missing.delete(header);
        const value = findProperty(node, "value");
        const text = staticString(value?.value);
        if (value && text !== undefined && !validValue.test(text)) {
          context.report({ node: value, message: `Security header "${header}" has an invalid value.` });
        }
      },
      "Program:exit"() {
        if (missing.size > 0) {
          context.report({ loc: FILE_START, message: `Missing security headers: ${[...missing].join(", ")}.` });
        }
      },
    };
  }),
};
