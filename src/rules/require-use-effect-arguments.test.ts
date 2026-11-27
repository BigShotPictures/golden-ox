import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "../plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

new RuleTester().run("require-use-effect-arguments", plugin.rules["require-use-effect-arguments"], {
  valid: [
    'import { useEffect } from "react"; useEffect(fn, []);',
    'import React from "react"; React.useEffect(fn, deps);',
    'import { useEffect as effect } from "react"; effect(fn, undefined);',
    'import { useEffect } from "other"; useEffect(fn);',
    'import { useLayoutEffect } from "react"; useLayoutEffect(fn);',
    'import * as React from "react"; React.useEffect(fn);',
    'import React from "react"; React["useEffect"](fn);',
    'import React from "react"; setup(React).useEffect(fn);',
    'useEffect(fn); import { useEffect } from "react";',
    "useEffect(fn);",
  ],
  invalid: [
    {
      code: 'import { useEffect } from "react"; useEffect(fn);',
      errors: ["useEffect must be called with a second argument (dependency array)."],
    },
    {
      code: 'import { useEffect as effect } from "react"; effect();',
      errors: ["effect must be called with a second argument (dependency array)."],
    },
    {
      code: 'import ReactAlias from "react"; ReactAlias.useEffect(fn);',
      errors: ["ReactAlias.useEffect must be called with a second argument (dependency array)."],
    },
    {
      code: 'import React from "react"; React[useEffect](fn);',
      errors: ["React.useEffect must be called with a second argument (dependency array)."],
    },
  ],
});
