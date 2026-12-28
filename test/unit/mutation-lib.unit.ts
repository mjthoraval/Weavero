// Node-tier tests for tools/mutation/mutation-lib.mjs -- what the mutation testing tool runs, leaves out and reports
// (`npm run test:unit`; Stryker itself is not needed), on fixtures.
import { expect } from "chai";
import judgedPlaces from "../../tools/mutation/judged.json" with { type: "json" };
import { VERDICTS, failedAtStart, holeLine, holesOf, isTimed, moduleReport, newPlaces, placesOf, setAside, specsOf, timedHelpers, zoteroSpecs } from "../../tools/mutation/mutation-lib.mjs";

const SRC = [
    "export function wvSameWork(a, b) {",                        // 1
    "    if (!a) return false;",                                 // 2
    "    if (a.year !== b.year) return false;",                  // 3
    "    if (a.kind === \"book\") {",                            // 4
    "        const n = pages(a);",                               // 5
    "        return n > 40 && wide(n);",                         // 6
    "    }",                                                     // 7
    "    return true;",                                          // 8
    "}",                                                         // 9
    "",
].join("\n");

let ids = 0;
/** A fault on the first `text` of a line. */
function fault(line: number, text: string, mutatorName: string, replacement: string, status = "Survived", coveredBy = ["t1"]) {
    const rows = SRC.split("\n"), from = SRC.indexOf(text, rows.slice(0, line - 1).join("\n").length), to = from + text.length;
    const pos = (i: number) => { const l = SRC.slice(0, i).split("\n"); return { line: l.length, column: l[l.length - 1].length + 1 }; };
    expect(from, text).to.be.above(-1);
    return { id: String(++ids), mutatorName, replacement, status, location: { start: pos(from), end: pos(to) }, coveredBy };
}
const TESTS = new Map([["t1", "test/unit/same-work.unit.ts"], ["t2", "test/unit/other.unit.ts"]]);
const BLOCK = SRC.slice(SRC.indexOf("{\n        const n"), SRC.indexOf("    }\n") + 5);

describe("mutation-lib: the tests that refuse slow code", () => {
    const spec = [
        "const ms = (f) => {",
        "    const t = performance.now();",
        "    f();",
        "    return performance.now() - t;",
        "};",
        "const plain = (x) => x + 1;",
    ].join("\n");

    it("finds a spec's own clock", () => {
        expect(timedHelpers(spec)).to.deep.equal(["ms"]);
    });

    it("a test that refuses slow code is timed, directly or through the helper", () => {
        expect(isTimed("() => { const t = Date.now(); run(); expect(Date.now() - t).to.be.below(50); }", [])).to.equal(true);
        expect(isTimed("() => { expect(ms(() => run())).to.be.lessThan(200); }", ["ms"])).to.equal(true);
    });

    it("a clock without a limit, or a limit without a clock, is an ordinary test", () => {
        expect(isTimed("() => { const t = Date.now(); expect(stamp()).to.be.at.least(t); }", [])).to.equal(false);
        expect(isTimed("() => { expect(items.length).to.be.below(5); }", ["ms"])).to.equal(false);
        expect(isTimed("() => { expect(forms(2)).to.be.below(5); }", ["ms"]), "a name that ends like the helper").to.equal(false);
    });
});

describe("mutation-lib: the tests that fail before any fault", () => {
    const log = (lines: string[]) => ["10:00:01 (2) INFO DryRunExecutor Starting initial test run.", ...lines, "10:00:09 (2) ERROR Stryker There were failed tests in the initial test run.", "ConfigError: There were failed tests in the initial test run.", "    at run (file:///x.js:1:1)"].join("\n");

    it("their titles, without the messages under them", () => {
        expect(failedAtStart(log(["\u001b[31m10:00:08 (2) ERROR DryRunExecutor One or more tests failed in the initial test run:\u001b[39m",
            "\tthe source file has ten lines", "\t\texpected 12 to equal 10", "\tanother suite reads itself", "\t\texpected [ 'x' ] to deeply equal []"])))
            .to.deep.equal(["the source file has ten lines", "another suite reads itself"]);
    });

    it("a spec that does not load is not a test to leave out", () => {
        expect(failedAtStart(log(["10:00:08 (2) ERROR DryRunExecutor One or more tests resulted in an error:", "\tError: ENOENT: no such file or directory", "\t\tat open"]))).to.deep.equal([]);
    });
});

describe("mutation-lib: which unit specs", () => {
    const files: Record<string, string> = {
        "src/lib/a.ts": "import { b } from \"./b\";\nexport const a = b;\n",
        "src/lib/b.ts": "export const b = 1;\n",
        "src/lib/c.ts": "export type C = number;\n",
        "test/unit/a.unit.ts": "import { a } from \"../../src/lib/a\";\nimport type { C } from \"../../src/lib/c\";\n",
        "test/unit/b.unit.ts": "import {\n    b,\n} from \"../../src/lib/b\";\n",
        "test/unit/late.unit.ts": "it(\"x\", async () => { const m = await import(\"../../src/lib/b\"); });\n",
    };
    const got = specsOf(["src/lib/a.ts", "src/lib/b.ts", "src/lib/c.ts"], Object.keys(files).filter((f) => f.startsWith("test/")), (p) => files[p] ?? null);

    it("direct: the specs that import the file; all: those that reach it through another", () => {
        expect(got.get("src/lib/a.ts")).to.deep.equal({ direct: ["test/unit/a.unit.ts"], all: ["test/unit/a.unit.ts"] });
        expect(got.get("src/lib/b.ts")?.direct).to.deep.equal(["test/unit/b.unit.ts", "test/unit/late.unit.ts"]);
        expect(got.get("src/lib/b.ts")?.all).to.deep.equal(["test/unit/a.unit.ts", "test/unit/b.unit.ts", "test/unit/late.unit.ts"]);
    });

    it("an import of types runs no code", () => {
        expect(got.get("src/lib/c.ts")).to.deep.equal({ direct: [], all: [] });
    });
});

describe("mutation-lib: what it reports", () => {
    it("a refusal that can go comes first, a test for a missing value last", () => {
        const l = holesOf(SRC, [fault(2, "!a", "ConditionalExpression", "false"), fault(3, "a.year !== b.year", "ConditionalExpression", "false")], TESTS);
        expect(l.map((h) => [h.line, h.score])).to.deep.equal([[3, 5], [2, 0]]);
        expect(l[0]).to.include({ def: "wvSameWork", code: "if (a.year !== b.year) return false;", fault: "a.year !== b.year can always be false" });
        expect(l[0].specs).to.deep.equal(["test/unit/same-work.unit.ts"]);
    });

    it("a fault that a test noticed is not a hole", () => {
        expect(holesOf(SRC, [fault(3, "a.year !== b.year", "ConditionalExpression", "false", "Killed"), fault(3, "a.year !== b.year", "ConditionalExpression", "true", "Timeout")], TESTS)).to.deep.equal([]);
    });

    it("a block that never runs is one place, whatever is inside", () => {
        const l = holesOf(SRC, [fault(4, BLOCK, "BlockStatement", "{}", "NoCoverage", []), fault(6, "n > 40 && wide(n)", "ConditionalExpression", "true", "NoCoverage", []),
            fault(6, "n > 40", "ConditionalExpression", "true", "NoCoverage", [])], TESTS);
        expect(l).to.have.length(1);
        expect(l[0]).to.include({ line: 4, end: 7, neverRun: true, faults: 3 });
        expect(l[0].fault).to.match(/^never run: const n = pages\(a\)/).and.not.contain("also:");
    });

    it("the two sides of one condition are one place, with every spec that ran it", () => {
        const l = holesOf(SRC, [fault(3, "a.year !== b.year", "ConditionalExpression", "true"), fault(3, "a.year !== b.year", "ConditionalExpression", "false", "Survived", ["t2"])], TESTS);
        expect(l).to.have.length(1);
        expect(l[0].fault).to.equal("a.year !== b.year can always be false; also: a.year !== b.year can always be true");
        expect(l[0].specs).to.deep.equal(["test/unit/other.unit.ts", "test/unit/same-work.unit.ts"]);
    });

    it("the report keeps the harmless ones apart", () => {
        const l = holesOf(SRC, [fault(2, "!a", "ConditionalExpression", "false"), fault(3, "a.year !== b.year", "ConditionalExpression", "false")], TESTS);
        const text = moduleReport("src/lib/same-work.ts", l, { tried: 9, caught: 7, sha: "abc", date: "2026-01-02 03:04" });
        expect(text).to.contain("Places to read: 1.");
        expect(text.indexOf("same-work.ts:3")).to.be.below(text.indexOf("Most likely harmless (1)"));
        expect(text.indexOf("same-work.ts:2")).to.be.above(text.indexOf("Most likely harmless (1)"));
    });

    it("the report names the tests that did not run", () => {
        const info = { tried: 1, caught: 1, sha: "abc", date: "2026-01-02 03:04" };
        expect(moduleReport("src/lib/a.ts", [], info, [], [{ title: "counts its own lines", file: "test/unit/a.unit.ts" }])).to.contain("1 unit tests of its specs did not run").and.contain("- test/unit/a.unit.ts: counts its own lines");
        expect(moduleReport("src/lib/a.ts", [], info)).to.not.contain("did not run");
    });

    it("a line says where, what, and who ran it", () => {
        const [h] = holesOf(SRC, [fault(3, "a.year !== b.year", "ConditionalExpression", "false")], TESTS);
        expect(holeLine("src/lib/same-work.ts", { ...h, zotero: { specs: ["cited.spec.js"], through: "_wvShow" } })).to.equal(
            "- **src/lib/same-work.ts:3** in wvSameWork `` if (a.year !== b.year) return false; ``\n" +
            "  a.year !== b.year can always be false. Unit specs that ran it: same-work. In Zotero, perhaps: cited (through _wvShow).");
        expect(holeLine("src/lib/same-work.ts", { ...h, specs: [] })).to.contain("No unit test runs it.");
    });
});

describe("mutation-lib: places known and places judged", () => {
    const place = (line: number, def: string, code: string, fault = "x can always be false") => ({ line, def, code, fault, end: line, neverRun: false, score: 5, faults: 1, specs: [] });
    const year = place(3, "sameWork", "if (a.year !== b.year) return false;");

    it("a place that only moved is known; another function or another text is new", () => {
        const before = placesOf([year]);
        const l = [{ ...year, line: 80, code: "if (a.year  !== b.year) return false;" }, { ...year, def: "otherWork" }, { ...year, code: "if (a.year < b.year) return false;" }];
        expect(newPlaces(l, before)).to.deep.equal([l[1], l[2]]);
        expect(newPlaces(l, null), "no result before: all are new").to.deep.equal(l);
    });

    it("the same line a second time in a function: both are given", () => {
        const twice = [year, { ...year, line: 9 }];
        expect(newPlaces(twice, placesOf([year]))).to.deep.equal(twice);
        expect(newPlaces(twice, placesOf(twice))).to.deep.equal([]);
    });

    const said = { file: "src/lib/a.ts", in: "sameWork", code: year.code, fault: "x can always be false; also: x can always be true", verdict: "no difference", why: "line 8 refuses it too", date: "2026-01-02 03:04" };

    it("a judged place is set aside with its reason, wherever its line went", () => {
        const got = setAside("src/lib/a.ts", [{ ...year, line: 70 }], [said]);
        expect(got.open).to.deep.equal([]);
        expect(got.aside.map((x) => x.j.why)).to.deep.equal(["line 8 refuses it too"]);
        const text = moduleReport("src/lib/a.ts", got.open, { tried: 1, caught: 0, sha: "abc", date: "2026-01-02 03:04" }, got.aside);
        expect(text).to.contain("Places to read: 0.").and.contain("## Judged already (1)").and.contain("a.ts:70").and.contain("no difference. line 8 refuses it too");
    });

    it("it comes back when its line changes, its fault is another one, or it stands there twice; the entry left over is named", () => {
        const changed = setAside("src/lib/a.ts", [{ ...year, code: "if (a.year !== b.year && a.year) return false;" }], [said]);
        expect(changed.open).to.have.length(1);
        expect(changed.gone).to.deep.equal([said]);
        expect(setAside("src/lib/a.ts", [{ ...year, fault: "can be removed: return false" }], [said]).open).to.have.length(1);
        expect(setAside("src/lib/a.ts", [year, { ...year, line: 9 }], [said]).open).to.have.length(1);
        expect(setAside("src/lib/b.ts", [year], [said])).to.deep.equal({ open: [year], aside: [], gone: [] });
    });

    it("judged.json: every entry has its place, a verdict and a reason", () => {
        for (const j of judgedPlaces as Array<Record<string, string>>) {
            expect(j.file, JSON.stringify(j)).to.match(/^src\/lib\/[\w-]+\.ts$/);
            expect(j.code && j.fault && j.why && j.date, JSON.stringify(j)).to.be.a("string").and.not.equal("");
            expect(VERDICTS, JSON.stringify(j)).to.include(j.verdict);
        }
    });
});

describe("mutation-lib: the specs inside Zotero", () => {
    const src = new Map([
        ["src/lib/same-work.ts", SRC],
        ["src/modules/cited.ts", "import { wvSameWork } from \"../lib/same-work\";\n\nconst _citedMethods = {\n    _wvCitedShow(a) {\n        return wvSameWork(a, a);\n    },\n};\n"],
    ]);

    it("a spec that names the function, else one that names its caller", () => {
        const direct = zoteroSpecs(src, new Map([["x.spec.js", "wvSameWork(1, 2);"], ["y.spec.js", "W._wvCitedShow(1);"]]));
        expect(direct("src/lib/same-work.ts", "wvSameWork")).to.deep.equal({ specs: ["x.spec.js"], through: "" });
        const through = zoteroSpecs(src, new Map([["y.spec.js", "W._wvCitedShow(1);"]]));
        expect(through("src/lib/same-work.ts", "wvSameWork")).to.deep.equal({ specs: ["y.spec.js"], through: "_wvCitedShow" });
    });

    it("a name that many specs use says nothing about one line", () => {
        const many = new Map(Array.from({ length: 13 }, (_, i): [string, string] => [`s${i}.spec.js`, "wvSameWork();"]));
        expect(zoteroSpecs(src, many)("src/lib/same-work.ts", "wvSameWork").specs).to.deep.equal([]);
    });
});
