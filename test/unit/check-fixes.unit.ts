// Node-tier tests for scripts/check-fixes-lib.mjs -- a fix that changes code has a test in it or names its guard
// (`npm run check:fixes`; `npm run test:unit`, no Zotero).
import { expect } from "chai";
import { judge, nearTests, parseLog, report } from "../../scripts/check-fixes-lib.mjs";

const M = (path: string, status = "M") => ({ status, path });
const commit = (body: string, files = [M("src/modules/tabs.ts")], subject = "fix(tabs): a tab comes back") =>
    ({ hash: "a".repeat(40), parent: "", subject, body, files });
const WHY = "The list was read before the window had its tabs, so the last one was dropped.";

describe("check-fixes — judge()", () => {
    // [what, commit, ok]
    const cases: Array<[string, ReturnType<typeof commit>, boolean]> = [
        ["code, no test, no guard", commit(WHY), false],
        ["a spec in the commit", commit(WHY, [M("src/index.ts"), M("test/tabs.spec.js")]), true],
        ["a unit test in the commit", commit("", [M("src/lib/a.ts"), M("test/unit/a.unit.ts", "A")]), true],
        ["a deleted spec is no guard", commit(WHY, [M("src/index.ts"), M("test/tabs.spec.js", "D")]), false],
        ["a fixture alone is no guard", commit(WHY, [M("src/index.ts"), M("test/unit/a.fixture.json")]), false],
        ["a guard line", commit(WHY + "\n\nGuard: test/popups.spec.js, red on pre-fix, green after"), true],
        ["a guard in a list, in capitals", commit("- GUARDS (unit): test/unit/a.unit.ts"), true],
        ["a manual guard", commit("Guard: manual-only -- docs/taskbar-overlay-testing.md"), true],
        ["a guard on the next line", commit("Guard:\ntest/popups.spec.js"), true],
        ["an exemption with its reason", commit("Guard: none, a comment only"), true],
        ["an exemption without its reason", commit("Guard: none."), false],
        ["an empty guard line", commit(WHY + "\n\nGuard:"), false],
        ["the word guard in a sentence", commit("The blur guard was installed too late, on one path only."), false],
        ["a spec named in the text", commit("Cases: people-map.unit.ts"), true],
        ["a guard at the end of the subject", commit("", undefined, "fix(tabs): x (Guard: manual-only -- docs/restart-testing.md)"), true],
        ["a guard after a sentence", commit("The list is read late. Guard: live suite greyPairs census"), true],
        ["an exemption in words", commit("Exempt from a guard: no page does yet."), true],
        ["a script is code", commit(WHY, [M("scripts/check-any.mjs")]), false],
        ["a translation is not", commit("", [M("src/locale/de/weavero.ftl")]), true],
        ["a doc is not", commit("", [M("docs/index.md")]), true],
    ];
    for (const [what, c, ok] of cases) it(`${what} -> ${ok ? "ok" : "refused"}`, () => expect(judge(c)!.ok).to.equal(ok));

    it("only fix: commits are read", () => {
        for (const s of ["feat: x", "test: fix the fixture", "chore: fix: x", "fixture: x"]) {
            expect(judge(commit("", undefined, s)), s).to.equal(null);
        }
        for (const s of ["fix: x", "fix(a, b): x", "fix!: x"]) expect(judge(commit("", undefined, s)), s).to.not.equal(null);
    });

    it("a message with its trailers and its guard alone explains nothing", () => {
        const trailers = "Guard: test/unit/a-long-name-for-a-unit-test.unit.ts, red on pre-fix, green after\n\nCo-Authored-By: Someone With A Name <a@example.org>";
        expect(judge(commit(trailers))!.explained).to.equal(false);
        expect(judge(commit(WHY + "\n\n" + trailers))!.explained).to.equal(true);
    });
});

describe("check-fixes — parseLog()", () => {
    it("reads subject, body and files, a rename under its new name", () => {
        const out = "\x01h1\x02h2 h9\x02fix: a\x02Why.\n\nGuard: x\n\x03\0\nM\0src/a.ts\0R090\0test/old.spec.js\0test/new.spec.js\0"
            + "\x01h2\x02h3\x02feat: b\x02\x03\0\nA\0src/b c.ts\0" + "\x01h3\x02\x02fix: empty\x02\x03\0";
        expect(parseLog(out)).to.deep.equal([
            { hash: "h1", parent: "h2", subject: "fix: a", body: "Why.\n\nGuard: x", files: [M("src/a.ts"), M("test/new.spec.js", "R")] },
            { hash: "h2", parent: "h3", subject: "feat: b", body: "", files: [M("src/b c.ts", "A")] },
            { hash: "h3", parent: "", subject: "fix: empty", body: "", files: [] },
        ]);
    });
});

describe("check-fixes — nearTests()", () => {
    // A line of commits, oldest first: c0 <- c1 <- ...
    const line = (...subjects: string[]) => subjects.map((subject, i) => ({ hash: `c${i}`, parent: i ? `c${i - 1}` : "",
        subject, body: "", files: [M(subject.startsWith("test") ? "test/a.spec.js" : "src/a.ts")] }));
    it("a test: commit up to three after or two before", () => {
        const near = nearTests(line("test: far", "test: b", "chore: c", "fix: x", "fix: y", "feat: z", "test: a", "test: too far"));
        expect(near("c3")).to.deep.equal(["c6", "c1"]);
    });
    it("a test: commit that changes no test file does not count", () => {
        const c = line("fix: x", "test: only the baseline");
        c[1].files = [M("scripts/lint-baseline.json")];
        expect(nearTests(c)("c0")).to.deep.equal([]);
    });
    it("a fix where a branch starts: the test: commit of either side", () => {
        const c = line("fix: x", "chore: b", "test: a");
        c[2].parent = "c0";
        expect(nearTests(c)("c0")).to.deep.equal(["c2"]);
        expect(nearTests([c[2], c[1], c[0]])("c0")).to.deep.equal(["c2"]);
    });
    it("a gap (a merge left out) ends the line", () => {
        const c = line("fix: x", "test: a");
        c[1].parent = "merge";
        expect(nearTests(c)("c0")).to.deep.equal([]);
    });
});

describe("check-fixes — report()", () => {
    const bad = judge(commit(WHY))!;
    it("a fix with neither fails; one from before the check is a note", () => {
        const now = report("a..b", [bad], new Set(), () => true);
        expect(now.failed).to.equal(1);
        expect(now.text).to.include("[fixes] ERROR 1 fix(es)").and.include("aaaaaaaaa  fix(tabs)");
        const before = report("a..b", [bad], new Set([bad.hash]), () => true);
        expect(before.failed).to.equal(0);
        expect(before.text).to.include("note: 1 older fix(es)").and.include("[fixes] ok");
    });
    it("a fix with a test: commit close by is a note", () => {
        const r = report("a..b", [bad], new Set(), () => true, () => ["b".repeat(40)]);
        expect(r.failed).to.equal(0);
        expect(r.text).to.include("note: 1 fix(es) name no guard").and.include("<- bbbbbbbbb");
    });
    it("a named test file that is not in the tree is a note", () => {
        const r = report("a..b", [judge(commit("Guard: test/gone.spec.js"))!], new Set(), () => false);
        expect(r.failed).to.equal(0);
        expect(r.text).to.include("aaaaaaaaa  test/gone.spec.js");
    });
    it("no fix at all is ok", () => expect(report("a..b", [], new Set(), () => true)).to.deep.equal({ text: "[fixes] a..b: 0 fix commit(s)\n[fixes] ok", failed: 0 }));
});
