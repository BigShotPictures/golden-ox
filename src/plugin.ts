import type { Plugin } from "@oxlint/plugins";
import { generalRules } from "./general.ts";
import { nextConfigRules } from "./next-config.ts";
import { nextjsRules } from "./nextjs.ts";
import { colocatedTests } from "./rules/colocated-tests.ts";
import { declaredTestInputs } from "./rules/declared-test-inputs.ts";
import { maxExportsPerModule } from "./rules/max-exports-per-module.ts";
import { maxFileLines } from "./rules/max-file-lines.ts";
import { maxFilesPerDirectory } from "./rules/max-files-per-directory.ts";
import { noArrayFilterMap } from "./rules/no-array-filter-map.ts";
import { noChainedTypeAssertions } from "./rules/no-chained-type-assertions.ts";
import { noClipboardReadText } from "./rules/no-clipboard-read-text.ts";
import { noColdImportInTest } from "./rules/no-cold-import-in-test.ts";
import { noColdStartInTest } from "./rules/no-cold-start-in-test.ts";
import { noComments } from "./rules/no-comments.ts";
import { noConditionalEmptyObjectSpread } from "./rules/no-conditional-empty-object-spread.ts";
import { noConditionalExpect } from "./rules/no-conditional-expect.ts";
import { noElapsedTimeBound } from "./rules/no-elapsed-time-bound.ts";
import { noExplicitReturnTypes } from "./rules/no-explicit-return-types.ts";
import { noFixedSleep } from "./rules/no-fixed-sleep.ts";
import { noFlakeMasking } from "./rules/no-flake-masking.ts";
import { noGithubScripts } from "./rules/no-github-scripts.ts";
import { noImportedMutation } from "./rules/no-imported-mutation.ts";
import { noInlineHexEncoding } from "./rules/no-inline-hex-encoding.ts";
import { noInstanceof } from "./rules/no-instanceof.ts";
import { noKnownValueWidening } from "./rules/no-known-value-widening.ts";
import { noObjectParameters } from "./rules/no-object-parameters.ts";
import { noOnlyTests } from "./rules/no-only-tests.ts";
import { noParameterBranch } from "./rules/no-parameter-branch.ts";
import { noPrefixCluster } from "./rules/no-prefix-cluster.ts";
import { noProjectMaxWorkers } from "./rules/no-project-max-workers.ts";
import { noReduceAccumulatorCopy } from "./rules/no-reduce-accumulator-copy.ts";
import { noReflectApply } from "./rules/no-reflect-apply.ts";
import { noReflectGet } from "./rules/no-reflect-get.ts";
import { noScriptsDirectory } from "./rules/no-scripts-directory.ts";
import { noSelfContainerQuery } from "./rules/no-self-container-query.ts";
import { noSharedSignal } from "./rules/no-shared-signal.ts";
import { noSilentCatch } from "./rules/no-silent-catch.ts";
import { noStaleRenderAssertion } from "./rules/no-stale-render-assertion.ts";
import { noStylingClassAssertion } from "./rules/no-styling-class-assertion.ts";
import { noTestDoubles } from "./rules/no-test-doubles.ts";
import { noUnknownReturns } from "./rules/no-unknown-returns.ts";
import { noUnknownTypeAliases } from "./rules/no-unknown-type-aliases.ts";
import { noUnsafeDictionaryType } from "./rules/no-unsafe-dictionary-type.ts";
import { noUnsignaledPoll } from "./rules/no-unsignaled-poll.ts";
import { noWidenThenAssert } from "./rules/no-widen-then-assert.ts";
import { packageExports } from "./rules/package-exports.ts";
import { packageScripts } from "./rules/package-scripts.ts";
import { paddingBetweenStatements } from "./rules/padding-between-statements.ts";
import { requireUseEffectArguments } from "./rules/require-use-effect-arguments.ts";
import { strictMsw } from "./rules/strict-msw.ts";
import { testDirOnlyCrossFunctional } from "./rules/test-dir-only-cross-functional.ts";
import { testFileNames } from "./rules/test-file-names.ts";

const plugin: Plugin = {
  meta: { name: "golden-ox" },
  rules: {
    ...generalRules,
    ...nextjsRules,
    ...nextConfigRules,
    "colocated-tests": colocatedTests,
    "declared-test-inputs": declaredTestInputs,
    "max-exports-per-module": maxExportsPerModule,
    "max-file-lines": maxFileLines,
    "max-files-per-directory": maxFilesPerDirectory,
    "no-array-filter-map": noArrayFilterMap,
    "no-chained-type-assertions": noChainedTypeAssertions,
    "no-clipboard-read-text": noClipboardReadText,
    "no-cold-import-in-test": noColdImportInTest,
    "no-cold-start-in-test": noColdStartInTest,
    "no-comments": noComments,
    "no-conditional-empty-object-spread": noConditionalEmptyObjectSpread,
    "no-conditional-expect": noConditionalExpect,
    "no-elapsed-time-bound": noElapsedTimeBound,
    "no-explicit-return-types": noExplicitReturnTypes,
    "no-fixed-sleep": noFixedSleep,
    "no-flake-masking": noFlakeMasking,
    "no-github-scripts": noGithubScripts,
    "no-imported-mutation": noImportedMutation,
    "no-inline-hex-encoding": noInlineHexEncoding,
    "no-instanceof": noInstanceof,
    "no-known-value-widening": noKnownValueWidening,
    "no-object-parameters": noObjectParameters,
    "no-only-tests": noOnlyTests,
    "no-parameter-branch": noParameterBranch,
    "no-prefix-cluster": noPrefixCluster,
    "no-project-max-workers": noProjectMaxWorkers,
    "no-reduce-accumulator-copy": noReduceAccumulatorCopy,
    "no-reflect-apply": noReflectApply,
    "no-reflect-get": noReflectGet,
    "no-scripts-directory": noScriptsDirectory,
    "no-self-container-query": noSelfContainerQuery,
    "no-shared-signal": noSharedSignal,
    "no-silent-catch": noSilentCatch,
    "no-stale-render-assertion": noStaleRenderAssertion,
    "no-styling-class-assertion": noStylingClassAssertion,
    "no-test-doubles": noTestDoubles,
    "no-unknown-returns": noUnknownReturns,
    "no-unknown-type-aliases": noUnknownTypeAliases,
    "no-unsafe-dictionary-type": noUnsafeDictionaryType,
    "no-unsignaled-poll": noUnsignaledPoll,
    "no-widen-then-assert": noWidenThenAssert,
    "package-exports": packageExports,
    "package-scripts": packageScripts,
    "padding-between-statements": paddingBetweenStatements,
    "require-use-effect-arguments": requireUseEffectArguments,
    "strict-msw": strictMsw,
    "test-dir-only-cross-functional": testDirOnlyCrossFunctional,
    "test-file-names": testFileNames,
  },
};

export default plugin;
