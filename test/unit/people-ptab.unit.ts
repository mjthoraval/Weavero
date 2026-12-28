// Node-tier unit tests for the two tab rows of a researcher's page (src/lib/people-ptab.ts: which tab shows, where the
// arrows go; pure) -- plain Node via `npm run test:unit`. The drawn tabs: test/people-ptabs.spec.js, people-notetab.spec.js.
import { expect } from "chai";
import { WV_PP_PTABS, WV_PP_UTABS, wvPpNoteFirstLine, wvPpPtabShown, wvPpPtabsOf, wvPpTabKey, wvPpUtabShown, wvPpUtabsOf } from "../../src/lib/people-ptab";

const here = { works: false, tree: false };

describe("lib/people-ptab -- the bottom pane's tab", () => {
    it("Publications first and by default (MJT 2026-12-22 12:44); no Notes there any more (16:07)", () => {
        expect([...WV_PP_PTABS]).to.deep.equal(["works", "tree", "map", "grants"]);
        // Connections is on trial: off, its tab is not there, and one chosen before counts for nothing.
        expect(wvPpPtabsOf(true)).to.deep.equal([...WV_PP_PTABS]);
        expect(wvPpPtabsOf(false)).to.deep.equal(["works", "tree", "grants"]);
        expect(wvPpPtabShown({ tab: "map" }, here)).to.equal("map");
        expect(wvPpPtabShown({ tab: "map" }, here, wvPpPtabsOf(false))).to.equal("works");
        expect(wvPpPtabShown(null, here)).to.equal("works");
        expect(wvPpPtabShown(undefined, here)).to.equal("works");
        expect(wvPpPtabShown({ tab: null }, here)).to.equal("works");
    });
    it("the tab chosen is kept (MJT 2026-12-22 13:05)", () => {
        expect(wvPpPtabShown({ tab: "tree" }, here)).to.equal("tree");
    });
    it("the Publications in their window: the Family Tree by itself, unless it is away too; a tab chosen since still holds", () => {
        expect(wvPpPtabShown(null, { works: true, tree: false })).to.equal("tree");
        expect(wvPpPtabShown(null, { works: true, tree: true })).to.equal("works");
        expect(wvPpPtabShown(null, { works: false, tree: true })).to.equal("works");
        expect(wvPpPtabShown({ tab: "works" }, { works: true, tree: false })).to.equal("works");
    });
});

describe("lib/people-ptab -- the upper right column's tab", () => {
    const two = wvPpUtabsOf(false), three = wvPpUtabsOf(true);
    it("Overview first and by default; the tab chosen is kept from one researcher to the next", () => {
        expect([...WV_PP_UTABS]).to.deep.equal(["overview", "notes", "disagree"]);
        expect(two, "Sources disagree only while it holds something").to.deep.equal(["overview", "notes"]);
        expect(three).to.deep.equal(["overview", "notes", "disagree"]);
        expect(wvPpUtabShown(null, "p1", two)).to.equal("overview");
        expect(wvPpUtabShown({ tab: "notes" }, "p1", two)).to.equal("notes");
        expect(wvPpUtabShown({ tab: "notes" }, "p2", two)).to.equal("notes");
    });
    it("a page opened from a match in the note shows Notes, that page alone, and the tab chosen before comes back after it", () => {
        const once = { rec: "p1", tab: "notes" as const };
        expect(wvPpUtabShown({ tab: "overview", once }, "p1", two)).to.equal("notes");
        expect(wvPpUtabShown({ tab: "overview", once }, "p2", two)).to.equal("overview");
        expect(wvPpUtabShown({ tab: null, once }, "p2", two)).to.equal("overview");
    });
    it("Sources disagree: opened at a fact to check, that page alone; chosen, kept; gone with the last fact, the page shows what it would without it", () => {
        const once = { rec: "p1", tab: "disagree" as const };
        expect(wvPpUtabShown(null, "p1", three), "Overview by default, whatever its number").to.equal("overview");
        expect(wvPpUtabShown({ tab: "notes", once }, "p1", three)).to.equal("disagree");
        expect(wvPpUtabShown({ tab: "notes", once }, "p2", three)).to.equal("notes");
        expect(wvPpUtabShown({ tab: "notes", once }, "p1", two)).to.equal("notes");
        expect(wvPpUtabShown({ tab: "disagree" }, "p1", three)).to.equal("disagree");
        expect(wvPpUtabShown({ tab: "disagree" }, "p2", two)).to.equal("overview");
    });
});

describe("lib/people-ptab -- both rows", () => {
    it("a note's first line with something on it, cut when long, whole characters", () => {
        expect(wvPpNoteFirstLine("\n  \r\n  Met  at the\tworkshop \nsecond line")).to.equal("Met at the workshop");
        expect(wvPpNoteFirstLine(" \n\t")).to.equal("");
        expect(wvPpNoteFirstLine("")).to.equal("");
        expect(wvPpNoteFirstLine("abcdef", 4)).to.equal("abc\u2026");
        expect(wvPpNoteFirstLine("ab\u{1F600}\u{1F600}\u{1F600}", 4)).to.equal("ab\u{1F600}\u2026");
    });
    it("the arrows move one tab, the other way right to left; Home and End to the ends; nothing past them", () => {
        const T = ["a", "b", "c"] as const;
        expect(wvPpTabKey(T, "ArrowRight", "a", false)).to.equal("b");
        expect(wvPpTabKey(T, "ArrowLeft", "b", false)).to.equal("a");
        expect(wvPpTabKey(T, "ArrowLeft", "a", true)).to.equal("b");
        expect(wvPpTabKey(T, "ArrowRight", "b", true)).to.equal("a");
        expect(wvPpTabKey(T, "ArrowRight", "b", false)).to.equal("c");
        expect(wvPpTabKey(T, "ArrowRight", "c", false)).to.equal(null);
        expect(wvPpTabKey(T, "ArrowLeft", "a", false)).to.equal(null);
        expect(wvPpTabKey(T, "Home", "b", false)).to.equal("a");
        expect(wvPpTabKey(T, "End", "a", false)).to.equal("c");
        expect(wvPpTabKey(T, "Enter", "a", false)).to.equal(null);
    });
    it("no other key moves the focus, on the second tab as on the first", () => {
        for (const key of ["Enter", "Tab", " "]) expect(wvPpTabKey(["a", "b", "c"] as const, key, "b", false), key).to.equal(null);
    });
});
