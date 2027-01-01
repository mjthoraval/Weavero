// Node-tier unit tests for src/lib/ref-dest.ts: which entry a PDF link lands on in an author-year
// list, and whether its text says so (linkentry144, MJT 2026-12-26). Invented works.
import { expect } from "chai";
import { wvRefsCardResolve, wvRefsLinkNames, wvRefsLinkSure, wvObjRefAt, wvRefEntryPosition, wvRefShown, wvRefsCardEntryFor, wvRefsCardGroupEntries, wvRefsCardNumbers } from "../../src/lib/ref-dest";

describe("lib/ref-dest -- a particle is no name of its own", () => {
    it("\"van Brand (2013)\" does not name van Alder's paper", () => {
        const e = (text: string) => ({ text } as never), a = e("van Alder, K., 2013. Rain on roads. J. Drops 1, 2."), b = e("van Brand, K., 2013. Rain on roads. J. Drops 1, 2.");
        expect([wvRefsLinkNames(a, "van Brand (2013)"), wvRefsLinkNames(b, "van Brand (2013)")]).to.deep.equal([false, true]);
        expect([wvRefsLinkNames(a, "van Brand"), wvRefsLinkNames(b, "van Brand")], "no year").to.deep.equal([false, true]);
        expect(wvRefsLinkNames(a, "van"), "a link cut after it").to.equal(true);
    });
});
import type { WvRefEntry } from "../../src/lib/ref-list";

const E = (text: string, x1: number, y1: number, y2: number): WvRefEntry => ({ text, rects: [[17, x1, y1, x1 + 246, y2]] });
const L1 = E("Alder, K., Brand, T., 2011. Slow drops in a jar. J. Test Mech. 4, 1\u201310.", 40, 440, 470);
const L2 = E("Cormel, D., 2012. Films that drain. J. Test Mech. 5, 11\u201320.", 40, 405, 436);
const R1 = E("\u00d6zvelt, O.\u0308, Oz\u0308 velt, H., Bakel, A., & G\u00fcvel, B. (2013). Drops and words. Test Res. 9, 1.", 306, 436, 468.9);
const R2 = E("Petrel, P., 2014a. Jets that bend. J. Test Mech. 6, 1\u20139.", 306, 400, 432);
const ES = [L1, L2, R1, R2];
const at = (x: number, y: number) => ({ pageIndex: 17, rects: [[x, y, x, y]] });
const land = (x: number, y: number, t: string) => { const r = wvRefsCardResolve(ES, at(x, y), t, { leftEdge: 0 }); return r && r.entry; };

describe("ref-dest: a link into an author-year list of two columns", function () {
    it("a point with its left: the entry of that column", function () {
        expect(land(307, 469, "\u00d6zvelt et al. (2013)")).to.equal(R1);
        expect(land(41, 469, "Alder and Brand (2011)")).to.equal(L1);
    });
    it("a height only (/FitH, /XYZ null): the link's own author and year choose between the columns", function () {
        // By height alone the first of the two won: "\u00d6zvelt" went to L1, the other column's.
        expect(land(0, 469, "Alder and Brand (2011)")).to.equal(L1);
        expect(land(0, 469, "\u0308Ozvelt et al. (2013)")).to.equal(R1);
        expect(land(0, 469, "2011")).to.equal(L1);
    });
    it("a height only, and a text that names neither or both: no entry", function () {
        expect(land(0, 469, "see there")).to.equal(null);
        const twin = [L1, E("Alder, K., 2011. Another jar. J. Test Mech. 7, 3.", 306, 436, 468.9)];
        expect(wvRefsCardResolve(twin, at(0, 469), "Alder (2011)", { leftEdge: 0 })).to.equal(null);
    });
    it("a height only in a list of one column: as before, the nearest", function () {
        const r = wvRefsCardResolve([L1, L2], at(0, 437), "", { leftEdge: 0 });
        expect(r && r.entry).to.equal(L2);
    });
    it("the entry below the point, on that page, in that column", function () {
        expect(land(41, 441, ""), "hyperref's anchor, inside the last line of the entry above").to.equal(L2);
        expect(land(41, 480, ""), "ten points above").to.equal(L1);
        expect(wvRefsCardResolve(ES, { pageIndex: 18, rects: [[41, 469, 41, 469]] }, "", { leftEdge: 0 }), "another page").to.equal(null);
        expect(wvRefsCardResolve(ES, { pageIndex: 17 }, "", { leftEdge: 0 }), "a page only").to.equal(null);
        expect(land(307, 469, "see there"), "a point with its left asks no text").to.equal(R1);
        const S1 = E("Alder, K., 2011. A jar.", 40, 458, 470), S2 = E("Cormel, D., 2012. A film.", 40, 444, 456);
        expect(wvRefsCardEntryFor([S1, S2], at(0, 472), "see there", { leftEdge: 0 }), "one column: the nearest").to.equal(S1);
        const A = E("Alder, K., 2011. A jar.", 40, 430, 456), B = E("Brand, T., 2012. A film.", 306, 440, 470);
        expect(wvRefsCardEntryFor([B, A], at(41, 470), "", { leftEdge: 0 }), "the other column's is nearer").to.equal(A);
        expect(wvRefsCardEntryFor([L2, R2], at(41, 415), "", { leftEdge: 0 }), "inside the last entry").to.equal(L2);
        expect(wvRefsCardEntryFor([L2, R2], at(0, 415), "", { leftEdge: 0 }), "inside two").to.equal(null);
    });
    it("a numbered list: by the number only; a group's entries in its order", function () {
        const n: WvRefEntry[] = [{ ...L1, label: "[1]" }, { ...L2, label: "[2]" }, { ...R1, label: "[3]" }];
        expect(wvRefsCardResolve(n, at(41, 471), "*", { leftEdge: 0 }), "a footnote's mark").to.equal(null);
        expect(wvRefsCardResolve(n, at(41, 437), "Fig. 2", { leftEdge: 0 })).to.equal(null);
        expect(wvRefsCardNumbers("[12\u201315]")).to.deep.equal([12, 13, 14, 15]);
        expect(wvRefsCardNumbers("7\u20133")).to.deep.equal([7]);
        expect(wvRefsCardNumbers("1-400")).to.deep.equal([1]);
        expect(wvRefsCardGroupEntries(n, n[1], "[1\u20133]")).to.deep.equal(n);
        expect(wvRefsCardGroupEntries(n, n[1], "[2, 2, 3]")).to.deep.equal([n[1], n[2]]);
        for (const t of ["[2]", "[1, 3]", "Fig. 2, 3"]) expect(wvRefsCardGroupEntries(n, n[1], t), t).to.deep.equal([n[1]]);
    });
    it("a year without its letter; an entry's boxes by page; a spot that holds no number", function () {
        expect(wvRefsLinkSure(ES, { entry: R2, how: "dest" }, "Petrel (2014)")).to.equal(true);
        const e: WvRefEntry = { text: "Alder, K., 2011.", rects: [[17, 306, 60, 552, 90], [18, 40, 700, 286, 730]] };
        expect(wvRefEntryPosition(e)).to.deep.equal({ pageIndex: 17, rects: [[306, 60, 552, 90]], nextPageRects: [[40, 700, 286, 730]] });
        expect(wvRefEntryPosition(L1)).to.deep.equal({ pageIndex: 17, rects: [[40, 440, 286, 470]] });
        expect(wvObjRefAt("see Fig. 3", ")")).to.equal(null);
    });
    it("an entry as the reader's popup reads a reference: its place, its text, a key of its own that stays", function () {
        const shown = wvRefShown(L1)!, keys = ES.map((e) => wvRefShown(e)!.sourceKey);
        expect(shown.position).to.deep.equal(wvRefEntryPosition(L1));
        expect([shown.text, shown.chars.map((c) => c.c).join("")]).to.deep.equal([L1.text, L1.text]);
        expect(new Set(keys).size, "a key each").to.equal(ES.length);
        expect(wvRefShown({ ...L1, rects: L1.rects.map((r) => r.map((v, i) => i ? v + 0.2 : v)) })!.sourceKey, "read again, a hair off").to.equal(shown.sourceKey);
        // Two works of one entry: one place, two keys.
        const second: WvRefEntry = { ...L1, text: "Alder, K., Brand, T., J. Test Mech. 7, 90 (2012).", part: true };
        expect(wvRefShown(second)!.sourceKey).to.not.equal(shown.sourceKey);
        // Zotero's own keys are paths of numbers; the pull request takes 1 to 256 characters.
        const long = wvRefShown({ ...L1, text: "Alder, K. ".repeat(500) })!.sourceKey;
        for (const k of [...keys, long]) { expect(k).to.match(/^wv:/); expect(k.length).to.be.below(200); }
        expect(wvRefShown({ text: "Alder, K., 2011.", rects: [] }), "no place, no card").to.equal(null);
    });
});

describe("ref-dest: a group's numbers are those of the list its link lands in", function () {
    // 2026-12-31: a book with a list after each chapter; "[1, 29]" of the second showed the first one's 29.
    const list = (chapter: string, ...ns: number[]): WvRefEntry[] => ns.map((n) => ({ label: "[" + n + "]", text: "[" + n + "] Alder, A. " + chapter + ", work " + n + ".", rects: [] }));
    const one = list("Rivers", 1, 2, 3, 4, 5), two = list("Leaves", 1, 2, 3, 4), three = list("Stones", 1, 2, 3), book = [...one, ...two, ...three];
    const group = (es: WvRefEntry[], e: WvRefEntry, t: string) => wvRefsCardGroupEntries(es, e, t).map((x) => x.text.slice(4));
    const works = (chapter: string, ...ns: number[]) => ns.map((n) => "Alder, A. " + chapter + ", work " + n + ".");
    it("the second chapter's, and the third's", () => {
        expect(group(book, two[0], "[1, 3]")).to.deep.equal(works("Leaves", 1, 3));
        expect(group(book, three[2], "[1\u20133]")).to.deep.equal(works("Stones", 1, 2, 3));
    });
    it("a number that chapter's list does not have: none, not another chapter's", () => expect(group(book, two[0], "[1, 5]")).to.deep.equal(works("Leaves", 1)));
    it("the first chapter's, as before", () => expect(group(book, one[3], "[2, 4, 5]")).to.deep.equal(works("Rivers", 2, 4, 5)));
    it("a list that begins at 2, its first entry not read", () => {
        const late = list("Leaves", 2, 3, 4);
        expect(group([...one, ...late], late[2], "[2, 4]")).to.deep.equal(works("Leaves", 2, 4));
    });
    it("one list with a number misread, printed twice, or left out: whole, as before", () => {
        const misread = list("Rivers", 1, 2, 3, 1, 5, 6), twice = list("Rivers", 1, 2, 3, 3, 4), gap = list("Rivers", 1, 2, 5, 6);
        expect(group(misread, misread[4], "[2, 5]")).to.deep.equal(works("Rivers", 2, 5));
        expect(group(twice, twice[4], "[1, 4]")).to.deep.equal(works("Rivers", 1, 4));
        expect(group(gap, gap[3], "[1, 6]")).to.deep.equal(works("Rivers", 1, 6));
    });
    it("the last number of a long list, the next list after it: its own", () => expect(group(book, one[4], "[1, 5]")).to.deep.equal(works("Rivers", 1, 5)));
});

describe("ref-dest: is the entry a link lands on the one its text names", function () {
    const sure = (t: string, e: WvRefEntry = R1, es: WvRefEntry[] = ES) => wvRefsLinkSure(es, { entry: e, how: "dest" }, t);
    it("a name and a year, one of them, a name cut at the line's end, an accent apart", function () {
        for (const t of ["\u00d6zvelt et al. (2013)", "\u0308Ozvelt et al. (2013", " \u0308 Ozvelt et al.", "2013", "(2013)", "\u00d6zv-", "elt et al., 2013"]) expect(sure(t), t).to.equal(true);
        expect(sure("Alder and Brand", L1)).to.equal(true);
        expect(sure("2014a", R2)).to.equal(true);
        expect(sure("a", R2), "the letter alone of \"2013, 2014a\"").to.equal(true);
    });
    it("not a figure, a table, an equation, a section, a footnote's mark, the list's heading, another work", function () {
        for (const t of ["Figure 3", "Fig. 3", "Table 2", "Eq. (4)", "(4)", "Section 5", "5.2", "Appendix A", "*", "1", "b", "References", "", "Smitte (2013)", "\u00d6zvelt (2009)"]) {
            expect(sure(t), t).to.equal(false);
        }
        expect(sure("2014b", R2)).to.equal(false);
    });
    it("a numbered list: its number was read already", function () {
        const n: WvRefEntry[] = [{ ...L1, label: "[1]" }, { ...L2, label: "[2]" }];
        expect(wvRefsLinkSure(n, { entry: n[0], how: "dest" }, "1")).to.equal(true);
        expect(wvRefsLinkSure(n, { entry: null, how: "label" }, "7")).to.equal(false);
        expect(wvRefsLinkSure(n, null, "7")).to.equal(false);
    });
});

describe("ref-dest: one number, several works (refslearn147)", function () {
    // "[2]" holds two works, a row each; a link to it that lands on neither (the page's foot) is read by its number.
    const n: WvRefEntry[] = [{ ...L1, label: "[1]" }, { ...L2, label: "[2]" }, { ...L2, text: "[2] Cormel, D., J. Test Mech. 6, 3 (2013).", label: "[2]", part: true }, { ...R1, label: "[3]" }];
    const by = (es: WvRefEntry[]) => wvRefsCardResolve(es, { pageIndex: 17, rects: [[41, 700, 41, 700]] }, "2", { cites: () => true });
    it("a link read by its number names the entry's first work", function () {
        const r = by(n);
        expect(r && r.how).to.equal("label");
        expect(r && r.entry).to.equal(n[1]);
    });
    it("two entries with one number by a misprint: none", function () {
        const r = by(n.map((e) => { const x = { ...e }; delete x.part; return x; }));
        expect(r && r.entry).to.equal(null);
    });
});
