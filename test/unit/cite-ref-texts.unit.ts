// Zotero's text of a reference that is one entry's but for a space or a sign (lib/cite-ref-texts.ts, lib/cite-find.ts;
// reftexts365, 2026-12-30, written again in tests368: the first tests are on a computer that is off). Before it such a text
// was no entry's own, and one that names another entry's work, or begins as another does, was read as a cut of the list
// that holds both: the right citation of Zotero's went. All texts here are invented.
import { expect } from "chai";
import { cutOfSeveral, labelsOf, zoteroEntries } from "../../src/lib/cite-ref-texts";
import { wvCfMatchPage, wvCfPrepare } from "../../src/lib/cite-find";
import type { WvCfChar, WvCfEntry } from "../../src/lib/cite-find";

const TEXTS = [
    "F. Lostrel, R. Orvan, and V. Tamfinberg, Slow drops: Round modes and vortex states, J. Test Fluids 4, 11 (2001).",
    "F. Lostrel, R. Orvan, and V. Tamfinberg, Fast drops in a tall jar, J. Test Fluids 5, 12 (2002).",
    "C. Ulbry and D. Vessin, Tall jars of glass, J. Test Fluids 6, 13 (2003).",
    // The fourth is a chapter of a book that holds the third.
    "E. Wexel, Wide jars, in Jars, with C. Ulbry and D. Vessin, Tall jars of glass, Rain Press (2004).",
];
const list = (texts: string[], label = (n: number) => "[" + n + "] ", rects: (k: number) => number[][] = (k) => [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]]): WvCfEntry[] =>
    texts.map((t, k) => ({ text: label(k + 1) + t, label: label(k + 1).trim(), rects: rects(k) }));
/** Zotero's text: two words glued. */
const glued = (t: string) => t.replace("modes and", "modesand").replace("in a tall", "ina tall").replace("jars of glass, Rain", "jars ofglass, Rain");
const ES = list(TEXTS), Z = ES.map((e) => glued(e.text));

describe("cite-ref-texts: Zotero's text of an entry, a space or a sign apart", function () {
    it("the entry it is, and no other that begins alike or that it names", function () {
        const doc = wvCfPrepare(ES);
        expect(Z[0]).to.not.equal(ES[0].text);
        expect([...zoteroEntries(doc, [Z[0]])]).to.deep.equal([0]);
        expect([...zoteroEntries(doc, [Z[1], Z[3]])]).to.deep.equal([1, 3]);
        expect([...zoteroEntries(doc, ["", " "])]).to.deep.equal([]);
    });
    it("two entries of the same letters: the same text goes first, then the first of them", function () {
        const doc = wvCfPrepare(list(["G. Yarrow, Notes on jars 1, 23 (2005).", "G. Yarrow, Notes on jars 12, 3 (2005)."], () => ""));
        expect([...zoteroEntries(doc, ["G. Yarrow, Notes on jars 12, 3 (2005)."])]).to.deep.equal([1]);
        expect([...zoteroEntries(doc, ["G. Yarrow, Notes on jars 1 23 (2005)."])]).to.deep.equal([0]);
    });
    it("its label is its entry's, where Zotero's text has none", function () {
        // The list's label stands apart from the text.
        const doc = wvCfPrepare(TEXTS.map((text, k) => ({ text, label: "[" + (k + 1) + "]", rects: [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]] })));
        const n = doc.parsed.map((p) => p.n);
        expect(labelsOf(doc, [glued(TEXTS[0])])).to.deep.equal([n[0]].filter((x) => x !== null));
    });
    it("a number inside an entry's own text (\"Ser. 3. Rain Press\") is no label of it, but in a block of two it is", function () {
        const es = list(["A. Lostrel, Slow drops, Jar Ser. 3. Rain Press (2001).", "B. Orvan, Fast drops, J. Test Fluids 5, 12 (2002).", "C. Tamfin, Tall jars, J. Test Fluids 6, 13 (2003)."], (n) => n + ". ");
        const doc = wvCfPrepare(es);
        expect(labelsOf(doc, [es[0].text]), "the same text").to.deep.equal([1]);
        expect(labelsOf(doc, [es[0].text.replace("Slow drops", "Slowdrops")]), "a space apart").to.deep.equal([1]);
        expect(labelsOf(doc, [es[1].text + " " + es[2].text]), "two entries in one block").to.deep.equal([2, 3]);
        // The list itself has the works 2 and 9 in one entry: no other entry carries the 9.
        const two = list(["A. Lostrel, Slow drops (2001).", "B. Orvan, Fast drops (2002). 9. C. Tamfin, Tall jars (2003)."], (n) => n + ". ");
        expect(labelsOf(wvCfPrepare(two), [two[1].text]), "a label no other entry has").to.deep.equal([2, 9]);
    });
    it("a cut of several: \"own\" for one entry's text, whether it begins as another does or names another's work", function () {
        const doc = wvCfPrepare(ES), cut = ES[1].text.slice(40) + " " + ES[2].text;
        expect(cutOfSeveral(doc, [ES[0].text]), "the same text").to.equal("");
        expect(cutOfSeveral(doc, [Z[0]]), "begins as the second").to.equal("own");
        expect(cutOfSeveral(doc, [Z[3]]), "names the third").to.equal("own");
        expect(cutOfSeveral(doc, [Z[0].slice(0, 70)]), "its beginning only").to.equal("alike");
        expect(cutOfSeveral(doc, [cut])).to.equal("several");
        expect(cutOfSeveral(doc, [Z[3], cut]), "with a cut after it").to.equal("several");
        expect(cutOfSeveral(doc, [Z[3], Z[0].slice(0, 70)]), "with one that may be either").to.equal("alike");
    });
});

describe("cite-ref-texts: Zotero's citation with such a text, on the page", function () {
    const Y = 700, H = 14, W = 5;
    /** One line per text; those of `aside` are captions. */
    const page = (lines: string[], aside: number[] = []): WvCfChar[] => {
        const out: WvCfChar[] = [];
        lines.forEach((line, k) => {
            [...line].forEach((c, i) => {
                if (c === " ") { out[out.length - 1].spaceAfter = true; return; }
                out.push({ c, rect: [50 + W * i, Y - H * k, 50 + W * (i + 1), Y - H * k + 10], fontName: "ABCDEF+CMR10", fontSize: 10, spaceAfter: false, lineBreakAfter: false,
                    ...(aside.includes(k) ? { flowClass: "auxiliary" } : {}) });
            });
            out[out.length - 1].lineBreakAfter = true;
        });
        return out;
    };
    /** Is Zotero's citation on `part` of line `k`, sent to `ref`, taken away; and what Weavero adds. */
    const judged = (es: WvCfEntry[], lines: string[], k: number, part: string, ref: string, aside: number[] = []) => {
        const x = 50 + W * lines[k].indexOf(part), rects = [[x, Y - H * k, x + W * part.length, Y - H * k + 10]];
        const r = wvCfMatchPage({ pageIndex: 1, chars: page(lines, aside) }, wvCfPrepare(es), [{ type: "citation", source: "sdt", rects, refTexts: [ref] }]);
        return [r.hide, r.add.map((a) => [a.text, a.entryIndexes])];
    };
    const DOTS = list(TEXTS, (n) => n + ". "), ZD = DOTS.map((e) => glued(e.text));
    const BODY = "The drops fall slowly in a jar of glass.";

    it("in a caption: the work stays linked, by Zotero's citation or by Weavero's in its place, in square brackets and after \"Ref.\"", function () {
        /** The works linked on it: Zotero's own, where it is not taken away, and what Weavero adds. */
        const linked = (es: WvCfEntry[], line: string, part: string, refs: string[], k: number) => {
            const [hide, add] = judged(es, [BODY, line], 1, part, refs[k], [1]) as [number[], Array<[string, number[]]>];
            return (hide.length ? [] : [k]).concat(...add.map((a) => a[1]));
        };
        for (const k of [0, 3]) {
            const n = String(k + 1);
            expect(linked(ES, "Figure 1. The jar, from work [" + n + "].", "[" + n + "]", Z, k), "[" + n + "]").to.deep.equal([k]);
            expect(linked(DOTS, "Figure 1. The jar, from Ref. " + n + ".", n + ".", ZD, k), "Ref. " + n).to.deep.equal([k]);
        }
    });
    it("a text that may be either of two that begin alike: hidden after \"Ref.\"", function () {
        expect(judged(DOTS, [BODY, "Figure 1. The jar, from Ref. 1."], 1, "1.", ZD[0].slice(0, 70), [1])[0]).to.deep.equal([0]);
    });
    it("a number in round brackets, an equation's: hidden", function () {
        expect(judged(DOTS, [BODY, "Figure 1. The speed of equation (4) here."], 1, "(4)", ZD[3], [1])[0]).to.deep.equal([0]);
    });
    it("values in a square bracket, not all of them in the list: hidden", function () {
        expect(judged(ES, [BODY, "Figure 1. The jars [4, 50, 200] here."], 1, "4", Z[3], [1])[0]).to.deep.equal([0]);
    });
    it("in the text: Weavero's own to the same work in its place", function () {
        expect(judged(ES, ["The drops were seen before [4] in a jar."], 0, "[4]", Z[3])).to.deep.equal([[0], [["[4]", [3]]]]);
    });
    it("a page of the list and a caption, no other text: it stays there too; a wrong one goes", function () {
        const lines = ["Figure 1. The jar, from work [4].", ...ES.map((e) => e.text)];
        const at = list(TEXTS, undefined, (k) => [[1, 0, Y - H * (k + 1) - 2, 900, Y - H * (k + 1) + 11]]);
        expect(judged(at, lines, 0, "[4]", Z[3], [0])[0], "its own work").to.deep.equal([]);
        expect(judged(at, lines, 0, "[4]", ES[1].text, [0])[0], "another work").to.deep.equal([0]);
    });
});
