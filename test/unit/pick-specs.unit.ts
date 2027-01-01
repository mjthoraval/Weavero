// Node-tier tests for scripts/pick-specs-lib.mjs -- the import graph behind
// `npm run test:pick` (`npm run test:unit`, no Zotero), on a fixture tree.
// @ts-ignore
import { existsSync, readFileSync } from "node:fs";
// @ts-ignore
import { fileURLToPath } from "node:url";
import { expect } from "chai";
import { COMMON, pickSpecs, parseCutList, parseDiff, parseImports, analyzeSource, enclosingDef, changedMessages, greenRun, namesakes, notGreen, sameRun, wordsGone } from "../../scripts/pick-specs-lib.mjs";

const UTIL = [
    "export function wvHelperA(x) {",
    "    return inner(x) + 1;",
    "}",
    "",
    "function inner(x) {",
    "    return x * 2;",
    "}",
    "",
    "export function wvUnused() {",
    "    return 0;",
    "}",
    "",
].join("\n");
const MID = [
    "import { wvHelperA } from \"./util\";",
    "",
    "export function wvMid(y) {",
    "    return wvHelperA(y);",
    "}",
    "",
].join("\n");
const FEATURE = [
    "import { wvMid } from \"../lib/mid\";",
    "import {",
    "    wvUnused,",
    "} from \"../lib/util\";",
    "import { WV_BADGE } from \"../lib/badge\";",
    "",
    "const _featureMethods = {",
    "    _wvFeatureRun(a: number) {",
    "        const cb = () => {",
    "            return wvMid(a);",
    "        };",
    "        return cb();",
    "    },",
    "    _wvFeatureOther() {",
    "        // Guard: test/guarded.spec.js",
    "        return wvUnused();",
    "    },",
    "    _wvFeatureBadge() {",
    "        return WV_BADGE;",
    "    },",
    "};",
    "export const featureMethods = _featureMethods;",
    "",
].join("\n");
const BADGE = "export const WV_BADGE = \"<svg/>\";\n";
const SPLIT = [
    "import { wvHelperA } from \"../lib/util\";",
    "class _SplitMixin {",
    "    _wvSplitThing() {",
    "        return wvHelperA(1);",
    "    }",
    "}",
    "export const splitMethods = _SplitMixin;",
    "",
].join("\n");
const INDEX = [
    "import { featureMethods } from \"./modules/panel\";",
    "import { splitMethods } from \"./modules/tab-split\";",
    "Object.assign({}, featureMethods, splitMethods);",
    "",
].join("\n");

const SRC = new Map<string, string>([
    ["src/index.ts", INDEX],
    ["src/lib/util.ts", UTIL],
    ["src/lib/mid.ts", MID],
    ["src/lib/badge.ts", BADGE],
    ["src/lib/orphan.ts", "export function wvOrphan() {\n    return 1;\n}\n"],
    ["src/modules/panel.ts", FEATURE],
    ["src/modules/tab-split.ts", SPLIT],
]);
const SPECS = new Map<string, string>([
    ["feature-run.spec.js", "it('runs', () => plugin._wvFeatureRun(1));"],
    ["feature-other.spec.js", "it('other', () => plugin._wvFeatureOther());"],
    ["feature-badge.spec.js", "it('badge', () => plugin._wvFeatureBadge());"],
    ["guarded.spec.js", "it('guarded', () => {});"],
    ["split-a.spec.js", "it('split', () => {});"],
    ["lib-util.spec.js", "it('lib', () => lib.wvHelperA(2));"],
    ["popups.spec.js", "it('popups', () => {});"],
    ["unrelated-1.spec.js", "it('x', () => {});"],
    ["unrelated-2.spec.js", "it('y', () => {});"],
    ["unrelated-3.spec.js", "it('z', () => {});"],
    ["unrelated-4.spec.js", "it('w', () => {});"],
    ["unrelated-5.spec.js", "it('v', () => {});"],
]);
const ENTRIES = ["src/index.ts"];
/** A plugin class, as src/index.ts has one. */
const PLUGIN = [
    "import { featureMethods } from \"./modules/panel\";",
    "const WV_LIB = { wvUnused,",
    "    wvHelperA, wvMid };",
    "class WeaveroPlugin {",
    "    async onStartup() {",
    "        wvStart(this);",
    "    }",
    "    _wvFeatureOther() {",
    "        return wvUnused();",
    "    }",
    "}",
    "Object.defineProperties(",
    "    WeaveroPlugin.prototype,",
    "    splitMethods,",
    ");",
    "",
].join("\n");
const withPlugin = () => new Map(SRC).set("src/index.ts", PLUGIN);

/** One `git diff --unified=0` hunk replacing new line `at` of `path`. */
const hunk = (path: string, at: number, minus: string[], plus: string[]) =>
    `+++ b/${path}\n@@ -${at},${minus.length} +${at},${plus.length} @@\n` + minus.map((l) => "-" + l).join("\n")
    + (minus.length ? "\n" : "") + plus.map((l) => "+" + l).join("\n") + "\n";
const lineOf = (text: string, needle: string) => text.split("\n").findIndex((l) => l.includes(needle)) + 1;
const run = (changed: string[], diffText: string, src = SRC) =>
    pickSpecs({ changed, diff: parseDiff(diffText), src, specs: SPECS, entries: ENTRIES });

describe("pick-specs — the import graph", () => {
    it("a private lib helper: through its exported users, transitively, up to the methods that call them", () => {
        const at = lineOf(UTIL, "return x * 2");
        const r = run(["src/lib/util.ts"], hunk("src/lib/util.ts", at, ["    return x * 2;"], ["    return x * 3;"]));
        expect([...r.picked.keys()].sort()).to.deep.equal([
            "test/feature-run.spec.js", "test/lib-util.spec.js", "test/popups.spec.js", "test/split-a.spec.js",
        ]);
        expect(r.picked.get("test/feature-run.spec.js")).to.equal("names _wvFeatureRun (src/modules/panel.ts, which uses src/lib/util.ts)");
        expect(r.picked.get("test/split-a.spec.js")).to.equal("split view changed (src/modules/tab-split.ts uses src/lib/util.ts)");
        expect(r.picked.get("test/popups.spec.js")).to.equal("base set");
        expect(r.full).to.deep.equal([]);
    });
    it("a lib function used by one method picks that method's specs only", () => {
        const at = lineOf(UTIL, "return 0");
        const r = run(["src/lib/util.ts"], hunk("src/lib/util.ts", at, ["    return 0;"], ["    return -1;"]));
        expect(r.picked.has("test/feature-other.spec.js")).to.equal(true);
        expect(r.picked.has("test/feature-run.spec.js")).to.equal(false);
        expect(r.picked.has("test/split-a.spec.js")).to.equal(false);
        expect(r.full).to.deep.equal([]);
    });
    it("a changed method is named directly; a guard named on a changed line is picked", () => {
        const at = lineOf(FEATURE, "Guard: test/guarded.spec.js");
        const r = run(["src/modules/panel.ts"], hunk("src/modules/panel.ts", at, ["        // Guard: test/old.spec.js"], ["        // Guard: test/guarded.spec.js"]));
        expect(r.picked.get("test/guarded.spec.js")).to.equal("named by a changed line of src/modules/panel.ts");
        // a comment line alone moves no definition
        expect(r.picked.has("test/feature-other.spec.js")).to.equal(false);
        expect(r.full).to.deep.equal([]);
    });
    it("a removed top-level definition (moved to a lib file) reaches the methods that used it", () => {
        const at = lineOf(FEATURE, "const _featureMethods");
        const diffText = hunk("src/modules/panel.ts", lineOf(FEATURE, "WV_BADGE }"), [], ["import { WV_BADGE } from \"../lib/badge\";"])
            + `@@ -6,2 +${at - 1},0 @@\n-const WV_BADGE = "<svg>"\n-    + "</svg>";\n`;
        const r = run(["src/modules/panel.ts", "src/lib/badge.ts"], diffText
            + `+++ b/src/lib/badge.ts\n@@ -0,0 +1 @@\n+export const WV_BADGE = "<svg/>";\n`);
        expect(r.picked.get("test/feature-badge.spec.js")).to.match(/^names _wvFeatureBadge \(src\/modules\/panel\.ts/);
        expect(r.full).to.deep.equal([]);
    });
    it("only an import line changed: nothing to follow, no full-suite verdict", () => {
        const r = run(["src/modules/panel.ts"], hunk("src/modules/panel.ts", 3, ["    wvOld,"], ["    wvUnused,"]));
        expect(r.full).to.deep.equal([]);
        expect([...r.picked.keys()]).to.deep.equal(["test/popups.spec.js"]);
    });
    it("the feature registry (src/features.ts, imported by no runtime file) needs no Zotero spec", () => {
        const src = new Map(SRC);
        src.set("src/features.ts", "export const WV_FEATURES = [\n    { id: \"a\", wiring: [\"wv-feature-run\"] },\n];\n");
        const r = run(["src/features.ts"], hunk("src/features.ts", 2, ["    { id: \"a\" },"], ["    { id: \"a\", wiring: [\"wv-feature-run\"] },"]), src);
        expect(r.full).to.deep.equal([]);
        expect([...r.picked.keys()]).to.deep.equal(["test/popups.spec.js"]);
    });
});

describe("pick-specs — when it says: run the full suite", () => {
    it("src/index.ts: a line outside its methods, or in one that starts or stops the add-on", () => {
        const r = run(["src/index.ts"], hunk("src/index.ts", 3, ["Object.assign({}, featureMethods);"], ["Object.assign({}, featureMethods, splitMethods);"]));
        expect(r.full).to.deep.equal(["src/index.ts changed outside its methods"]);
        const at = lineOf(PLUGIN, "wvStart(");
        expect(run(["src/index.ts"], hunk("src/index.ts", at, [], [PLUGIN.split("\n")[at - 1]]), withPlugin()).full).to.deep.equal(["onStartup() of src/index.ts changed"]);
    });
    it("src/index.ts: an import, a name given to the tests, a bundle, a private method are followed", () => {
        const of = (needle: string, minus: string[] = []) => { const at = lineOf(PLUGIN, needle); return run(["src/index.ts"], hunk("src/index.ts", at, minus, [PLUGIN.split("\n")[at - 1]]), withPlugin()); };
        expect(of("import {").full).to.deep.equal([]);
        const lib = of("wvHelperA, wvMid", ["    wvHelperA };"]);
        expect([[...lib.picked.keys()], lib.full], "only the new name counts").to.deep.equal([["test/popups.spec.js"], []]);
        expect(of("wvHelperA, wvMid", ["    wvMid };"]).picked.has("test/lib-util.spec.js")).to.equal(true);
        expect(of("splitMethods,").full).to.deep.equal([]);
        const m = of("return wvUnused");
        expect([m.picked.get("test/feature-other.spec.js"), m.full]).to.deep.equal(["names _wvFeatureOther (src/index.ts)", []]);
    });
    it("the scaffold config changed", () => {
        expect(run(["zotero-plugin.config.ts"], "").full).to.include("the scaffold config changed: it shapes every run");
    });
    it("a changed file no file imports (and no entry point)", () => {
        const r = run(["src/lib/orphan.ts"], hunk("src/lib/orphan.ts", 2, ["    return 1;"], ["    return 2;"]));
        expect(r.full).to.deep.equal(["src/lib/orphan.ts: no file imports it, and it is no entry point"]);
    });
    it("a change that reaches no spec the picker can name", () => {
        const src = new Map(SRC);
        src.set("src/modules/panel.ts", FEATURE.replace("_wvFeatureOther()", "_wvFeatureUnnamed()"));
        const at = lineOf(FEATURE, "return wvUnused()");
        const r = run(["src/modules/panel.ts"], hunk("src/modules/panel.ts", at, ["        return 1;"], ["        return wvUnused();"]), src);
        expect(r.full).to.deep.equal(["src/modules/panel.ts: its change reaches no spec the picker can name"]);
        // The registry names the file: the specs of its features, and no more.
        src.set("src/features.ts", "export const WV_FEATURES = [\n    {\n        id: \"a\",\n        modules: [\"modules/panel.ts\", \"lib/util.ts\"],\n        wiring: [],\n        specs: [\"guarded.spec.js\",\n            \"gone.spec.js\"],\n    },\n];\n");
        const q = run(["src/modules/panel.ts"], hunk("src/modules/panel.ts", at, ["        return 1;"], ["        return wvUnused();"]), src);
        expect([q.full, q.picked.get("test/guarded.spec.js")]).to.deep.equal([[], "a spec of the feature src/modules/panel.ts belongs to"]);
    });
    it("beside the specs that name a change, always: those named after the file, and those of its features", () => {
        const src = new Map(SRC), at = lineOf(FEATURE, "return wvUnused()");
        src.set("src/features.ts", "export const WV_FEATURES = [\n    {\n        modules: [\"modules/panel.ts\"],\n        specs: [\"guarded.spec.js\"],\n    },\n];\n");
        const r = run(["src/modules/panel.ts"], hunk("src/modules/panel.ts", at, ["        return 1;"], ["        return wvUnused();"]), src);
        expect(r.picked.get("test/feature-other.spec.js")).to.match(/^names _wvFeatureOther/);
        expect(r.picked.get("test/guarded.spec.js")).to.equal("a spec of the feature src/modules/panel.ts belongs to");
        const all = ["people-table.spec.js", "people-table-wide.spec.js", "people-tables.spec.js", "people.spec.js", "index-page.spec.js"];
        expect(namesakes("src/modules/people-table.ts", all)).to.deep.equal(["people-table.spec.js", "people-table-wide.spec.js"]);
        expect(namesakes("src/prefs/index.ts", all), "no spec is about a file called index").to.deep.equal([]);
    });
    it("a name in too many specs picks none of them, and is said", () => {
        const at = lineOf(FEATURE, "return wvUnused()"), change = hunk("src/modules/panel.ts", at, [], ["        return wvUnused();"]);
        const of = (n: number) => {
            const specs = new Map(SPECS);
            for (let i = 1; i < n; i++) specs.set(`many-${i}.spec.js`, "plugin._wvFeatureOther();");
            const r = pickSpecs({ changed: ["src/modules/panel.ts"], diff: parseDiff(change), src: SRC, specs, entries: ["src/index.ts"] });
            return [r.picked.has("test/many-1.spec.js"), r.common];
        };
        expect(of(COMMON)).to.deep.equal([true, []]);
        expect(of(COMMON + 1)).to.deep.equal([false, [`_wvFeatureOther (${COMMON + 1})`]]);
    });
    it("a namespace import of a changed file is not followed", () => {
        const src = new Map(SRC);
        src.set("src/modules/ns.ts", "import * as U from \"../lib/util\";\nconst m = {\n    _wvNs() {\n        return U.wvHelperA(1);\n    },\n};\n");
        const at = lineOf(UTIL, "return x * 2");
        const r = run(["src/lib/util.ts"], hunk("src/lib/util.ts", at, ["    return x * 2;"], ["    return x * 3;"]), src);
        expect(r.full).to.include("src/modules/ns.ts imports src/lib/util.ts as a namespace: not followed");
    });
    it("more than half of the suite picked", () => {
        const changed = ["test/unrelated-1.spec.js", "test/unrelated-2.spec.js", "test/unrelated-3.spec.js", "test/unrelated-4.spec.js", "test/unrelated-5.spec.js", "test/guarded.spec.js"];
        expect(run(changed, "").full).to.deep.equal(["more than half of the suite picked (7 of 12)"]);
    });
});

describe("pick-specs — what is no code: strings, pictures, helpers, packages", () => {
    const FTL = "# a word\nweavero-badge-tip =\n    .label = Badge\nweavero-run = Run it\n    twice\nweavero-loose = Loose\n";
    const withStrings = () => {
        const src = new Map(SRC);
        src.set("src/locale/en-US/weavero.ftl", FTL);
        src.set("src/modules/panel.ts", FEATURE.replace("return WV_BADGE;", "return l10n(\"weavero-badge-tip\");"));
        return src;
    };
    it("the words a string no longer says: a spec that holds them, not the string's name", () => {
        const lines = parseDiff("+++ b/a.ftl\n@@ -1,3 +1,3 @@\n-a = Sends { $n } papers, nothing of yours.\n-    .label = Suggested\n-b = Run it\n+a = Sends { $n } papers, nothing else.\n+    .label = Proposed\n+b = Run it\n").get("a.ftl")!;
        expect(wordsGone(lines)).to.deep.equal({ runs: ["papers nothing of", "nothing of yours"], quoted: ["Suggested"] });
        const src = withStrings(), specs = new Map(SPECS);
        specs.set("tips.spec.js", "assert.match(tip, /^Sends \\d+ papers,\\nnothing of yours\\.$/);");
        specs.set("label.spec.js", "assert.equal(label, \"Suggested\");");
        const r = pickSpecs({ changed: ["src/locale/en-US/weavero.ftl"], diff: new Map([["src/locale/en-US/weavero.ftl", lines]]), src, specs, entries: ["src/index.ts"] });
        expect(r.picked.get("test/tips.spec.js")).to.equal("says \"papers nothing of\", no longer in src/locale/en-US/weavero.ftl");
        expect(r.picked.get("test/label.spec.js")).to.equal("says \"Suggested\", no longer in src/locale/en-US/weavero.ftl");
    });
    it("a line that wires a window, or gives it a style sheet: the specs that hold the list of it", () => {
        const specs = new Map(SPECS), at = lineOf(FEATURE, "return wvUnused()");
        specs.set("window-wiring.spec.js", "const ALL = [];");
        const of = (line: string) => pickSpecs({ changed: ["src/modules/panel.ts"], diff: parseDiff(hunk("src/modules/panel.ts", at, [], [line])), src: SRC, specs, entries: ["src/index.ts"] }).picked.get("test/window-wiring.spec.js");
        expect(of("        wvWrap(pane, \"render\", \"x\", this._wvWireTag(), f);")).to.equal("what a window is given changed (src/modules/panel.ts)");
        expect(of("        return wvUnused();")).to.equal(undefined);
    });
    it("the message a changed line belongs to: its own, an attribute's, a second line's; no comment", () => {
        const lines = parseDiff(hunk("x.ftl", 3, ["    .label = Old"], ["    .label = Badge"]) + "@@ -5,0 +5,1 @@\n+    twice\n@@ -1,1 +1,1 @@\n-# old\n+# a word\n@@ -7,1 +6,0 @@\n-weavero-gone = x\n").get("x.ftl");
        expect([...changedMessages(FTL, lines)]).to.deep.equal(["weavero-badge-tip", "weavero-run", "weavero-gone"]);
    });
    it("a changed string leads to the specs of what shows it, by the code that names it", () => {
        const f = "src/locale/en-US/weavero.ftl", r = run([f], hunk(f, 3, ["    .label = Old"], ["    .label = Badge"]), withStrings());
        expect([...r.picked.keys()].sort()).to.deep.equal(["test/feature-badge.spec.js", "test/popups.spec.js"]);
        expect(r.full).to.deep.equal([]);
    });
    it("a picture or the manifest: the specs that name it, else the full suite", () => {
        const specs = new Map([...SPECS, ["icon.spec.js", "it('icon', () => uri('content/icons/a.svg'));"]]);
        const of = (f: string) => pickSpecs({ changed: [f], diff: new Map(), src: SRC, specs, entries: ENTRIES });
        expect([of("src/icons/a.svg").picked.get("test/icon.spec.js"), of("src/icons/a.svg").full]).to.deep.equal(["names src/icons/a.svg", []]);
        expect(of("src/icons/b.svg").full).to.deep.equal(["src/icons/b.svg: no spec names it"]);
    });
    it("a helper of every spec, and the packages, ask for the full suite", () => {
        for (const f of ["test/000-helpers.spec.js", "package-lock.json", "scripts/short-rx-build.mjs"]) expect(run([f], "").full, f).to.have.length(1);
    });
    it("the add-on's version and the npm scripts change no run, a package does", () => {
        const pkg = (o: object) => JSON.stringify({ name: "x", version: "1", scripts: { a: "b" }, devDependencies: { c: "1" }, ...o });
        expect(sameRun("package.json", pkg({}), pkg({ version: "2", scripts: {} }))).to.equal(true);
        expect(sameRun("package.json", pkg({}), pkg({ devDependencies: { c: "2" } }))).to.equal(false);
        expect(sameRun("package.json", "", pkg({})), "it was not there").to.equal(false);
    });
});

describe("pick-specs — what was green and has not changed since", () => {
    const rec = { zotero: "11.0.1", at: "t", suites: [{ file: "000-helpers.spec.js", failed: 1 }, { file: "a.spec.js", failed: 0 }, { file: "b.spec.js", failed: 0 }, { file: "b.spec.js", failed: 1 }] };
    const pick = (...l: string[]) => ({ picked: new Map(l.map((x) => ["test/" + x, "changed spec"])), full: [] as string[], reaches: true });
    it("a run: the files with no failure in any suite; a record that does not count failures is refused", () => {
        expect(greenRun(rec, "abc", "")).to.deep.equal({ commit: "abc", zotero: "11.0.1", as: "", at: "t", green: ["a.spec.js"] });
        expect(greenRun({ ...rec, suites: [{ file: "a.spec.js" }] }, "abc", "")).to.equal(null);
        expect(greenRun({ suites: rec.suites }, "abc", "")).to.equal(null);
    });
    it("a file is left out only by a green run of its own after which nothing leads to it; an older run may do", () => {
        const runs = [{ commit: "new", green: ["a.spec.js", "b.spec.js"] }, { commit: "old", green: ["b.spec.js", "c.spec.js"] }];
        const got = notGreen(["a.spec.js", "b.spec.js", "c.spec.js", "d.spec.js"], runs, (c: string) => (c === "new" ? pick("b.spec.js") : pick("b.spec.js", "c.spec.js")));
        expect([...got.keys()]).to.deep.equal(["b.spec.js", "c.spec.js", "d.spec.js"]);
        expect(got.get("d.spec.js")).to.equal("no green run on this Zotero");
        expect([...notGreen(["b.spec.js"], runs, (c: string) => (c === "new" ? pick("b.spec.js") : pick())).keys()], "changed, and put back as it was").to.deep.equal([]);
    });
    it("a change of what shapes every run leaves nothing green; the base set waits for a change of the add-on", () => {
        const runs = [{ commit: "new", green: ["a.spec.js"] }];
        expect(notGreen(["a.spec.js"], runs, () => ({ picked: new Map(), full: ["a helper of every spec changed"], reaches: true })).size).to.equal(1);
        const base = (reaches: boolean) => notGreen(["a.spec.js"], runs, () => ({ picked: new Map([["test/a.spec.js", "base set"]]), full: [], reaches })).size;
        expect([base(true), base(false)]).to.deep.equal([1, 0]);
        expect([run(["test/guarded.spec.js"], "").reaches, run(["docs/x.md"], "").reaches, run(["src/icons/a.svg"], "").reaches]).to.deep.equal([false, false, true]);
    });
});

describe("pick-specs — the source reader", () => {
    it("parses named, multi-line, aliased, type-only, namespace and default imports", () => {
        const imps = parseImports([
            "import { a, b as c } from \"./x\";",
            "import {",
            "    d, // why",
            "    e,",
            "} from \"../y\";",
            "import type { T } from \"./t\";",
            "import * as NS from \"./ns\";",
            "import Def from \"./def\";",
            "import \"./side\";",
        ].join("\n"));
        expect(imps.map((i: any) => [i.spec, i.form, i.names.map((n: any) => n.imported + ">" + n.local).join(",")])).to.deep.equal([
            ["./x", "named", "a>a,b>c"], ["../y", "named", "d>d,e>e"], ["./ns", "namespace", ""], ["./def", "default", ""], ["./side", "side-effect", ""],
        ]);
    });
    it("a line inside a CSS template at column 0 belongs to the function that holds the template", () => {
        const text = ["export function wvCss() {", "    return `", ".wv-x {", "  color: red;", "}", "`;", "}", "export function wvNext() {", "    return 1;", "}"].join("\n");
        const rows = analyzeSource(text);
        expect(enclosingDef(rows, 3)).to.equal("wvCss");
        expect(enclosingDef(rows, 8)).to.equal("wvNext");
    });
    it("a method with its parameters on several lines is still the method", () => {
        const text = ["class _M {", "    async _wvLong(", "        a: number,", "    ) {", "        return a;", "    }", "}"].join("\n");
        expect(enclosingDef(analyzeSource(text), 4)).to.equal("_wvLong");
    });
    it("the files every build runs (scripts/cut-specs.txt) are all in test/, sorted, none twice", () => {
        const root = fileURLToPath(new URL("../..", import.meta.url));
        const names = parseCutList(readFileSync(root + "scripts/cut-specs.txt", "utf8"));
        expect(names).to.have.lengthOf.above(80);
        expect(names.filter((n: string) => !/^[\w.-]+\.spec\.js$/.test(n) || !existsSync(root + "test/" + n))).to.deep.equal([]);
        expect(names).to.deep.equal([...new Set(names)].sort());
        expect(parseCutList("# why\na.spec.js  # b\r\n\n  c.spec.js\n")).to.deep.equal(["a.spec.js", "c.spec.js"]);
    });
});
