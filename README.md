<p align="center">
  <img src="./assets/readme/hero.webp" width="100%" alt="golden-ox: strict Oxlint rules for React, Next.js and Turborepo. A real golden-ox error flags two serial await calls and asks for Promise.all.">
</p>

<p align="center">
  <img src="./assets/readme/badges.svg" alt="oxlint 1.95+, tsrs 7.1 beta, license ISC">
</p>

golden-ox is our Oxlint preset for TypeScript repositories that use React, Next.js and Turborepo. We aim to give coding agents deterministic guidance instead of tuning prompts, so they get better results on their own. One `extends` line gives you an opinionated rule set. It ports most of the Vercel Conformance rules and adds rules for tests, types and repository layout. See [Inspiration](#inspiration) for the projects we learned from.

- **About 300 rules.** 72 are written in the `golden-ox` plugin. The rest are built-in Oxlint rules that we select and configure. [`src/config.test.ts.snapshot`](./src/config.test.ts.snapshot) lists all of them.
- **Two packages only.** The preset needs Oxlint and `tsrs`. No ESLint, no other lint plugins.
- **Each rule has proof.** Each active rule has a bad fixture that must trigger it, and a clean Next.js app must pass.

## <img src="./assets/readme/section-quick-start.svg" width="100%" alt="Quick start">

Some rules use type information. Install `tsrs` with Oxlint.

```sh
pnpm add -D @bigshotpictures/golden-ox oxlint tsrs
```

```ts
// oxlint.config.ts
import goldenOx from "@bigshotpictures/golden-ox";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [goldenOx],
  env: goldenOx.env,
  ignorePatterns: goldenOx.ignorePatterns,
  rules: {
    "golden-ox/set-cookie-validation": ["error", { cookieAllowList: ["session"] }],
    "golden-ox/nextjs-safe-next-public-env-usage": ["error", { allow: ["NEXT_PUBLIC_SITE_URL"] }],
    "golden-ox/nextjs-safe-url-imports": ["error", { urlImports: ["https://cdn.skypack.dev"] }],
  },
});
```

Set `env` and `ignorePatterns` in the root config. Oxlint reads them only from there.

To use only the plugin, add `"@bigshotpictures/golden-ox/plugin"` to `jsPlugins`.

## <img src="./assets/readme/section-approach.svg" width="100%" alt="Our approach">

golden-ox is our opinion about how to lint a TypeScript repository. It is strict on purpose. These rules check JavaScript, TypeScript, tests and repository structure.

All rules are in this repository. We select the rules, we set their severity, and we change them when our opinion changes.

## <img src="./assets/readme/section-rules.svg" width="100%" alt="Rules">

### Rule behavior

- `no-console` is an error in all files. Use a structured logger, for example [evlog](https://www.evlog.dev). Add a file override where console output is correct, for example in CLI code.
- `typescript/no-misused-promises` reports promise-returning callbacks where `void` is expected. This includes async JSX event handlers. React projects can set `checksVoidReturn: { attributes: false }` in a JSX file override and catch rejections in the handler:

  ```ts
  overrides: [
    {
      files: ["**/*.{jsx,tsx}"],
      rules: {
        "typescript/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
      },
    },
  ],
  ```

- `import/no-namespace` forbids `import * as X`. Generated shadcn/ui and Radix code uses this form. Change it to named imports.
- `golden-ox/no-comments` forbids prose comments. It permits TSDoc on exported API, which `golden-ox/require-docs-on-exported-functions` requires.
- `golden-ox/test-file-names` forbids `.spec.ts`, the default name for Playwright tests. Use `.test.ts`.
- `golden-ox/padding-between-statements` can give many warnings on existing code. Run `oxlint --fix` to correct them.
- `unicorn/prefer-top-level-await` is off because it conflicts with `node/no-top-level-await`.

<details>
<summary><strong>Conformance rules from other rules</strong> (14)</summary>

| Conformance rule | Oxlint rule |
| :-- | :-- |
| NO_EVAL | `no-eval`, `no-implied-eval`, `no-new-func` |
| NO_DOCUMENT_WRITE | `no-restricted-properties` (`document.write`, `document.writeln`) |
| NO_VARIABLE_IMPORT_REFERENCES | `import/no-dynamic-require` with `esmodule` |
| NO_INLINE_SVG | `react/forbid-elements` (`svg`) |
| NO_MIXED_ASYNC_MODULES | `node/no-top-level-await` (flags the top-level `await`, not the importer) |
| PACKAGE_MANAGEMENT_NO_CIRCULAR_IMPORTS | `import/no-cycle` |
| REACT_STABLE_CONTEXT_PROVIDER_VALUE | `react/jsx-no-constructed-context-values` |
| TESTS_NO_ONLY | `golden-ox/no-only-tests` |
| TESTS_NO_CONDITIONAL_ASSERTIONS | `golden-ox/no-conditional-expect` |
| NEXTJS_USE_NEXT_IMAGE | `nextjs/no-img-element` |
| NEXTJS_USE_NEXT_FONT | `nextjs/no-page-custom-font` (JSX only, not CSS `@font-face`) |
| NEXTJS_USE_NATIVE_FETCH | `no-restricted-imports` |
| NEXTJS_NO_CLIENT_DEPS_IN_MIDDLEWARE | `no-restricted-imports` in `middleware` and `proxy` files (direct imports only) |
| NO_FETCH_FROM_MIDDLEWARE | `no-restricted-globals` (`fetch`) in `middleware` and `proxy` files (direct calls only) |

</details>

<details>
<summary><strong>Rules from the <code>golden-ox</code> plugin</strong> (75, 72 on in the preset)</summary>

Conformance rule names use kebab-case. The other plugin rules check tests, type use, code style, and repository structure.

| Rule | Notes |
| :-- | :-- |
| `golden-ox/bfcache-integrity-no-unload-listeners` | |
| `golden-ox/bfcache-integrity-require-noopener-attribute` | |
| `golden-ox/no-assign-window-location` | |
| `golden-ox/no-cors-headers` | |
| `golden-ox/no-dangerous-html` | |
| `golden-ox/no-serial-async-calls` | Flags two `const x = await ...` lines in sequence when the second does not use the first. |
| `golden-ox/no-unnecessary-prop-spreading` | Flags only object literals: `{...{ foo }}`. |
| `golden-ox/require-docs-on-exported-functions` | |
| `golden-ox/set-cookie-validation` | Option: `cookieAllowList`. |
| `golden-ox/typescript-only` | Ignores `*.config.js` and `*.setup.js` files. |
| `golden-ox/nextjs-missing-react-strict-mode` | `next.config.*` only. |
| `golden-ox/nextjs-missing-security-headers` | `next.config.*` only. |
| `golden-ox/nextjs-no-production-source-maps` | `next.config.*` only. |
| `golden-ox/nextjs-safe-svg-images` | `next.config.*` only. |
| `golden-ox/nextjs-safe-url-imports` | `next.config.*` only. Option: `urlImports`. |
| `golden-ox/nextjs-no-async-layout` | Off in the preset. Looks at one file only. |
| `golden-ox/nextjs-no-async-page` | Off in the preset. Looks at one file only. |
| `golden-ox/nextjs-require-explicit-dynamic` | Off in the preset. Do not use with Partial Prerendering. |
| `golden-ox/nextjs-no-before-interactive` | |
| `golden-ox/nextjs-no-dynamic-auto` | |
| `golden-ox/nextjs-no-fetch-in-server-props` | |
| `golden-ox/nextjs-no-get-initial-props` | |
| `golden-ox/nextjs-no-self-hosted-videos` | Flags local video paths in code. |
| `golden-ox/nextjs-safe-next-public-env-usage` | Option: `allow`. |
| `golden-ox/nextjs-unneeded-get-server-side-props` | |
| `golden-ox/nextjs-use-next-script` | Permits `<script type="application/ld+json">`. |
| `golden-ox/colocated-tests` | Requires tests next to the code they test or in its local `test/` directory. |
| `golden-ox/declared-test-inputs` | Requires Turbo `test` inputs for files that a test reads outside its package. |
| `golden-ox/max-exports-per-module` | Limits each module to six named exports by default. |
| `golden-ox/max-file-lines` | Limits each source file to 500 lines by default. Excludes tests and generated files. |
| `golden-ox/max-files-per-directory` | Limits each directory to 20 source files by default. |
| `golden-ox/no-array-filter-map` | Forbids adjacent array `filter` and `map` calls. Use lazy iterator helpers or one transformation. |
| `golden-ox/no-chained-type-assertions` | Forbids chains of TypeScript `as` and angle-bracket assertions. |
| `golden-ox/no-clipboard-read-text` | Forbids `navigator.clipboard.readText()` in browser test files. |
| `golden-ox/no-cold-import-in-test` | Forbids dynamic imports that only a test can reach. |
| `golden-ox/no-cold-start-in-test` | Forbids starting processes, browsers, or worker runtimes in a test body. |
| `golden-ox/no-comments` | Forbids prose comments. It permits directives, selected prefixes, and public API TSDoc. |
| `golden-ox/no-conditional-empty-object-spread` | Forbids object spreads that use an empty object to omit fields on one branch. |
| `golden-ox/no-conditional-expect` | Forbids assertions inside conditional branches and `catch` blocks. |
| `golden-ox/no-elapsed-time-bound` | Forbids assertions that set a maximum for elapsed wall-clock time. |
| `golden-ox/no-explicit-return-types` | Forbids explicit return types on function implementations. |
| `golden-ox/no-fixed-sleep` | Forbids fixed delays in tests and hooks, and Playwright timed waits. |
| `golden-ox/no-flake-masking` | Forbids test retries and raised test timeouts. |
| `golden-ox/no-github-scripts` | Forbids `.ts`, `.sh`, and `.py` scripts in `.github/`. |
| `golden-ox/no-imported-mutation` | Forbids changes to imported objects in tests, fixtures, and test utilities. |
| `golden-ox/no-inline-hex-encoding` | Forbids loops that convert each byte to hex with `toString(16).padStart(2, "0")`. |
| `golden-ox/no-instanceof` | Permits `instanceof` only when the right operand is a name that ends in `Error` or `Exception`. |
| `golden-ox/no-known-value-widening` | Forbids explicit broad or anonymous types that discard known information about a value. |
| `golden-ox/no-object-parameters` | Forbids inline object parameter types. Use a type from the module that owns the input. |
| `golden-ox/no-only-tests` | Forbids `.only` on tests and test suites. |
| `golden-ox/no-parameter-branch` | Forbids branches in `test.each` bodies that depend on the test parameters. |
| `golden-ox/no-prefix-cluster` | Forbids groups of sibling modules with the same name prefix. Put them in a directory. |
| `golden-ox/no-project-max-workers` | Forbids `maxWorkers` in a named Vitest project. |
| `golden-ox/no-reduce-accumulator-copy` | Forbids copies of growing reducer accumulators. |
| `golden-ox/no-reflect-apply` | Forbids `Reflect.apply`. Call the typed function directly. |
| `golden-ox/no-reflect-get` | Forbids `Reflect.get`. Use typed property access. |
| `golden-ox/no-scripts-directory` | Forbids code in `scripts/` directories. |
| `golden-ox/no-self-container-query` | Forbids container query variants on the element that declares the container. |
| `golden-ox/no-shared-signal` | Forbids shared `AbortSignal.timeout` and `AbortController` instances in test files. |
| `golden-ox/no-silent-catch` | Forbids discarded promises with empty rejection handlers. |
| `golden-ox/no-stale-render-assertion` | Forbids reading a rendered hook value after polling a different value. Poll the value itself. |
| `golden-ox/no-styling-class-assertion` | Forbids assertions on Tailwind color and visibility classes in `*.browser.test.tsx` files. |
| `golden-ox/no-test-doubles` | Forbids replacements for real dependencies in tests. It permits spies that only record calls. |
| `golden-ox/no-unknown-returns` | Forbids explicit `unknown` and `Promise<unknown>` return types. |
| `golden-ox/no-unknown-type-aliases` | Forbids type aliases that resolve to `unknown`. |
| `golden-ox/no-unsafe-dictionary-type` | Forbids dictionary value types such as `unknown`, `any`, `object`, or `{}`. |
| `golden-ox/no-unsignaled-poll` | Forbids polling recorded calls or request state, and loops that wait for a clock deadline in tests. |
| `golden-ox/no-widen-then-assert` | Forbids assigning a known value to a wider local `const` type and then asserting a narrower type. |
| `golden-ox/package-exports` | Forbids unrestricted source exports in `package.json`. |
| `golden-ox/package-scripts` | Warns on nonstandard script names or scripts that run TypeScript directly with Node or Bun. |
| `golden-ox/padding-between-statements` | Requires blank lines between statements outside compact statement groups. Has an autofix. |
| `golden-ox/require-use-effect-arguments` | Requires the dependency array argument in React `useEffect` calls. |
| `golden-ox/strict-msw` | Requires MSW to report unhandled requests or frames as errors. |
| `golden-ox/test-dir-only-cross-functional` | Reserves `test/` directories for end-to-end, integration, runtime, and black-box tests. |
| `golden-ox/test-file-names` | Requires standard names for test, fixture, and test utility files. |

</details>

## <img src="./assets/readme/section-develop.svg" width="100%" alt="Develop">

```sh
pnpm typecheck
pnpm test
pnpm build
```

The tests in `src/rules/` and `src/plugin.test.ts` check the plugin rules. `src/config.test.ts` runs the full preset on `fixtures/`:

- `fixtures/bad/<rule>/`: each active rule must have a folder, and the files in it must cause `<rule>`.
- `fixtures/clean/`: a small Next.js app. The preset must find no problems in it.
- `src/config.test.ts.snapshot`: all active rules, with severity and options. When you change the config or upgrade Oxlint, update the snapshot and examine the diff:

```sh
node --test --test-update-snapshots src/config.test.ts
```

## Shipping

Open a PR for every change to `main`. A second reviewer is not required. The `Verify package` check must pass. It installs from the lockfile, runs the tests, builds a tarball, and imports both public exports in a clean consumer project. A merge does not publish a package.

1. Open a release PR with the new `package.json` version and release notes in the PR body. Merge it after CI passes.
2. In **Actions → Release → Run workflow**, select `main` and enter the exact version. The workflow tests that commit and saves `package.tgz`.
3. Have the release agent check the run summary, package contents, and release notes. Check the package name, version, commit, and SHA-256 before approval.
4. Only `@ogrodev` can approve the `npm-release` deployment. Approval publishes the verified tarball to npm. Reject it if the contents or commit are wrong.

**Registry setup:** Set the [npm trusted publisher](https://docs.npmjs.com/trusted-publishers/) for `@bigshotpictures/golden-ox` to GitHub Actions: owner `BigShotPictures`, repository `golden-ox`, workflow `release.yml`, environment `npm-release`. Allow `npm publish`. Do not store an npm token in GitHub. If the package does not exist yet, use the verified tarball for the first [staged release](https://docs.npmjs.com/staged-publishing/) with your npm account and 2FA, then set up the trusted publisher.

**Bad release:** Deprecate the bad version on npm. Fix or revert it through a PR and release a new version. An npm version cannot be overwritten.

## <img src="./assets/readme/section-credits.svg" width="100%" alt="Inspiration" id="inspiration">

We started from the work of these projects. Some rules are ports of their rules. Some rules follow their documentation.

| Project | What we took |
| :-- | :-- |
| [Vercel Conformance](https://vercel.com/docs/conformance/rules) | The Conformance rules for Next.js, React, tests and security. |
| [`@cloudflare/oxlint-config`](https://github.com/cloudflare/oxlint-config) | The rules and settings for type safety, promise handling and type-only imports. |
| [`@nkzw/oxlint-config`](https://github.com/nkzw-tech/oxlint-config) and [`@nkzw/eslint-plugin`](https://github.com/nkzw-tech/eslint-plugin) | The base rule set, `no-instanceof` and `require-use-effect-arguments`. |
| [`anti-slop`](https://github.com/dmmulroy/anti-slop) | The type quality rules: `no-unknown-returns`, `no-widen-then-assert`, `no-reflect-get` and nine others. |
| [`landmines`](https://github.com/interfere-inc/landmines) | The rules for honest tests, comments, file size and repository layout. |
| [`eslint-plugin-no-only-tests`](https://github.com/levibuzolic/eslint-plugin-no-only-tests) | `no-only-tests`. |

Thank you to the authors. Refer to [Third-party notices](THIRD_PARTY_NOTICES.md) for the licenses.

## License

ISC.
