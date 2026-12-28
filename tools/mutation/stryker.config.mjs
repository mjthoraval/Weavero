// Stryker's settings. Started by run.mjs, which gives the files, the specs and the output through the environment.
import { fileURLToPath } from "node:url";

const list = (/** @type {string | undefined} */ v) => (v || "").split(",").filter(Boolean);
const here = (/** @type {string} */ f) => fileURLToPath(new URL(f, import.meta.url));

// The kinds of fault worth reading: a condition fixed to true or false, a block emptied (README.md, "What it changes").
const LEFT_OUT = ["ArithmeticOperator", "ArrayDeclaration", "ArrowFunction", "AssignmentOperator", "BooleanLiteral",
    "EqualityOperator", "LogicalOperator", "MethodExpression", "ObjectLiteral", "OptionalChaining", "Regex", "StringLiteral",
    "UnaryOperator", "UpdateOperator", "CallExpression"];

export default {
    testRunner: "mocha",
    plugins: [fileURLToPath(import.meta.resolve("@stryker-mutator/mocha-runner"))],
    testRunnerNodeArgs: ["--import=tsx"],
    mochaOptions: { spec: list(process.env.WV_MUT_SPECS), require: [here("mocha-hooks.mjs")] },
    mutate: list(process.env.WV_MUT_FILES),
    mutator: { excludedMutations: process.env.WV_MUT_ALL ? [] : LEFT_OUT },
    coverageAnalysis: "perTest",
    // A fault in a constant read at load time would rerun every test: too slow for what it shows.
    ignoreStatic: true,
    reporters: ["json"],
    jsonReporter: { fileName: process.env.WV_MUT_JSON },
    // Not in the copy the tests run on. docs/ must be there: a unit spec reads a page of it.
    ignorePatterns: ["tools", ".scaffold", "build", "bench", "reports", "test-targeted"],
    concurrency: Number(process.env.WV_MUT_WORKERS) || 2,
    timeoutMS: 5000,
    dryRunTimeoutMinutes: 15,
    checkers: [],
    disableTypeChecks: true,
    allowEmpty: true,
};
