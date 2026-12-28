// What the box of a dot says (src/lib/conn-box.ts), whatever draws it: the facts of a paper as rows, one order for all.

import { assert } from "chai";
import { wvBoxB, wvBoxHead, wvBoxLow, wvBoxParts, wvBoxPlain, wvBoxRows } from "../../src/lib/conn-box";
import type { WvBoxPaper } from "../../src/lib/conn-box";

/** A stand-in of the messages: their id and what they were given. */
const say = (id: string, args: Record<string, unknown>): string => id + " " + Object.values(args).map((x) => String(x).replace(/[\uE002\uE003]/g, "*")).join("|");
const paper = (o: Partial<WvBoxPaper> = {}): WvBoxPaper => ({ way: 1, center: "Alkomy 2025", through: 3, near: { n: 32, of: 46, place: "some" }, sizes: [{ size: "cited", n: 191 }], cites: 84, from: "", why: [], ...o });
const rows = (o: Partial<WvBoxPaper> = {}) => wvBoxRows(paper(o), say);
const signs = (o: Partial<WvBoxPaper> = {}): string[] => rows(o).map((r) => r.sign);
const said = (o: Partial<WvBoxPaper>, sign: string): string => rows(o).filter((r) => r.sign === sign).map((r) => r.text).join("\n");

describe("conn-box: the rows of a paper", () => {
    it("the link to the center, what is between, the size, the closeness, and what it cites last", () => {
        assert.deepEqual(signs(), ["references", "through", "size", "near", "works"]);
        assert.deepEqual(rows().map((r) => r.text), ["word cited|*Alkomy 2025*", "box-through them|3|*3*|Alkomy 2025", "box-size cited|191|*191*|", "box-near some|*32*|46", "box-cites pdf|*84*"]);
    });
    it("the coloured arrows are of the link to the center alone, never of what the paper cites", () => {
        assert.deepEqual(signs({ way: 0, center: "Alkomy 2025" }), ["through", "size", "near", "works"]);
        assert.deepEqual(signs({ way: 2 }).slice(0, 2), ["citing", "through"]);
        assert.deepEqual(signs({ way: 3 }).slice(0, 3), ["references", "citing", "through"], "both: a row for each");
    });
    it("a fact that is not there has no row", () => {
        assert.notInclude(signs({ through: 0 }), "through");
        assert.notInclude(signs({ near: null }), "near", "Through Time, the band");
        assert.notInclude(signs({ sizes: [] }), "size", "all dots of one size");
        assert.notInclude(signs({ cites: 0 }), "works", "never \"cites 0\": the list may be one that could not be read");
    });
    it("no direct link: the papers between name the center; none between: only in more steps", () => {
        assert.strictEqual(said({ way: 0, through: 6 }, "through"), "box-through center|6|*6*|Alkomy 2025");
        assert.strictEqual(said({ way: 0, through: 0 }, "through"), "box-far ");
    });
    it("what is said of the links, as how many are in the topic chosen, under their rows and before the size", () => {
        assert.deepEqual(rows({ under: ["5 of its 12 links"] }).slice(0, 4).map((r) => [r.sign, r.text.slice(0, 11)]), [["references", "word cited|"], ["through", "box-through"], ["", "5 of its 12"], ["size", "box-size ci"]]);
        assert.deepEqual(signs({ way: 0, through: 0, under: ["None"] }).slice(0, 2), ["through", ""], "no direct link and none between");
        assert.notInclude(signs({ under: [] }), "");
    });
    it("closer than none of them: said as among the farthest, the bar empty", () => {
        const r = rows({ near: { n: 0, of: 46, place: "some" } }).find((x) => x.sign === "near")!;
        assert.deepEqual([r.text, r.share], ["box-near last|*0*|46", 0]);
    });
    it("the closeness as a share of the bar, whole for the closest and for one closer than all", () => {
        const share = (near: WvBoxPaper["near"]): number | undefined => rows({ near }).find((r) => r.sign === "near")!.share;
        assert.closeTo(share({ n: 32, of: 46, place: "some" })!, 32 / 46, 1e-9);
        assert.strictEqual(share({ n: 45, of: 46, place: "first" }), 1);
        assert.strictEqual(share({ n: 46, of: 46, place: "all" }), 1);
        assert.strictEqual(share({ n: 0, of: 46, place: "some" }), 0, "the farthest has its row too");
        assert.notInclude(signs({ near: { n: 0, of: 1, place: "first" } }), "near", "one paper alone is compared with none");
    });
    it("the sizes: my papers, notes, the papers shown, in all, or why that is not known", () => {
        assert.deepEqual(signs({ sizes: [{ size: "notes", n: 12 }] }).slice(2, 3), ["notes"]);
        assert.strictEqual(said({ sizes: [{ size: "total", n: 1833, date: "Dec 26" }] }, "size"), "box-size total|1833|*" + (1833).toLocaleString() + "*|Dec 26");
        assert.strictEqual(said({ sizes: [{ size: "total", n: -1, why: "Not known." }] }, "size"), "Not known.");
        assert.lengthOf(rows({ sizes: [{ size: "cited", n: 2 }, { size: "total", n: 9, date: "" }] }).filter((r) => r.sign === "size"), 2, "the list ordered by the citations in all");
    });
    it("where the list of what it cites comes from, when it is not its PDF's", () => {
        assert.strictEqual(said({ cites: 58, from: "crossref" }, "works"), "box-cites crossref|*58*");
    });
    it("the reasons are last, each a row", () => {
        assert.deepEqual(rows({ near: null, cites: 0, why: ["No list.", "Not certain."] }).slice(-2), [{ sign: "why", text: "No list." }, { sign: "why", text: "Not certain." }]);
    });
});

describe("conn-box: several papers in the center", () => {
    const seeds = (cited: string[], cites: string[], linked: string[] = [...cited, ...cites]): Partial<WvBoxPaper> => ({ way: 0, center: "", seeds: { all: 5, cited, cites, linked } });
    it("one row for each direction, how many of them, and their names", () => {
        const l = rows(seeds(["A 1", "B 2"], ["C 3"]));
        assert.deepEqual(l.slice(0, 2).map((r) => [r.sign, r.text]), [["references", "box-seeds cited|*2*|5|A 1, B 2"], ["citing", "word cites|*C 3*"]]);
    });
    it("three names at most, then how many more", () => {
        assert.include(rows(seeds(["A", "B", "C", "D", "E"], []))[0].text, "|A, B, C +2");
    });
    it("no direct link: the only one it is linked to is named, of several none", () => {
        assert.strictEqual(said({ ...seeds([], [], ["A 1"]), through: 4 }, "through"), "box-through center|4|*4*|A 1");
        assert.strictEqual(said({ ...seeds([], [], ["A 1", "B 2"]), through: 4 }, "through"), "box-through many|4|*4*|");
    });
});

describe("conn-box: its words", () => {
    it("the strong parts, without their marks", () => {
        assert.deepEqual(wvBoxParts("cited by " + wvBoxB("2") + " of the 3"), [{ text: "cited by ", strong: false }, { text: "2", strong: true }, { text: " of the 3", strong: false }]);
        assert.deepEqual(wvBoxParts("Item Links"), [{ text: "Item Links", strong: false }]);
        assert.deepEqual(wvBoxParts(""), []);
    });
    it("a sentence's words as a row's: small first letter, but a name's", () => {
        assert.strictEqual(wvBoxLow("Ähnlich wie X"), "ähnlich wie X");
        assert.strictEqual(wvBoxLow("Cited by X"), "cited by X");
        assert.strictEqual(wvBoxLow("\u2068Ostrander\u2069 的导师"), "\u2068Ostrander\u2069 的导师");
        assert.strictEqual(wvBoxLow(wvBoxB("Ostrander") + " x"), wvBoxB("Ostrander") + " x");
        assert.strictEqual(wvBoxLow(""), "");
    });
    it("words with no box of their own: the first line its head, the others plain rows", () => {
        assert.deepEqual(wvBoxPlain([{ text: "Drops" }, { text: "11 papers", pub: "" }]), { dot: "", who: "Drops", lib: "", title: "", where: null, rows: [{ sign: "", text: "11 papers" }] });
    });
});

describe("conn-box: its head", () => {
    const NOWHERE = { pub: "", journal: false, nums: "" }, AT = { pub: "J. Test", journal: true, nums: " 1, 3" };
    it("who and when, the title, then where, in a library or not", () => {
        assert.deepEqual(wvBoxHead({ cite: "Lee 2008", title: "Drops", tip: "[49] T.M. Lee, Drops, J. Test 1 (2008) 3.", where: AT }), { who: "Lee 2008", title: "Drops", where: AT });
    });
    it("no title read: who and when, then the printed text, after its authors where these are all said, without its number", () => {
        assert.deepEqual(wvBoxHead({ cite: "Lee and Kang 2008", title: "", tip: "[49] T.M. Lee, T.G. Kang. Drops. In Rain, 2008.", where: NOWHERE, rest: "Drops. In Rain, 2008." }), { who: "Lee and Kang 2008", title: "Drops. In Rain, 2008.", where: null });
        for (const where of [NOWHERE, AT]) assert.deepEqual(wvBoxHead({ cite: "Lee 2008", title: "", tip: "[49] T.M. Lee, T.G. Kang, J. Test 1, 3 (2008).", where }), { who: "Lee 2008", title: "T.M. Lee, T.G. Kang, J. Test 1, 3 (2008).", where: null });
        assert.deepEqual(wvBoxHead({ cite: "Lee", title: "", tip: "[8] T.M. Lee, private communication.", where: NOWHERE }), { who: "Lee", title: "T.M. Lee, private communication.", where: null }, "no year is invented");
    });
    it("nobody named, but a year: the year, then the printed text; a title says it itself", () => {
        assert.deepEqual(wvBoxHead({ cite: "", year: 1981, title: "", tip: "[2] See Test Lett. 18, 75 (1981).", where: NOWHERE }), { who: "1981", title: "See Test Lett. 18, 75 (1981).", where: null });
        assert.deepEqual(wvBoxHead({ cite: "", year: 1981, title: "Drops", tip: "1981. Drops", where: NOWHERE }), { who: "Drops", title: "", where: NOWHERE });
        assert.deepEqual(wvBoxHead({ cite: "", year: 1981, title: "", tip: "1981", where: NOWHERE }), { who: "1981", title: "", where: null }, "nothing twice");
    });
    it("nobody named: the title, or the printed text, is the head", () => {
        assert.deepEqual(wvBoxHead({ cite: "", title: "Drops", tip: "Drops", where: NOWHERE }), { who: "Drops", title: "", where: NOWHERE });
        assert.deepEqual(wvBoxHead({ cite: "", title: "", tip: "[2] 1981, 12.", where: AT }), { who: "", title: "1981, 12.", where: null });
        assert.deepEqual(wvBoxHead({ cite: "Lee 2008", title: "", tip: "Lee 2008", where: NOWHERE }), { who: "Lee 2008", title: "", where: null }, "nothing twice");
    });
});
