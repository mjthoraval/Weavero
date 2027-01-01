// src/lib/cite-ref-texts.ts: which entry a reference text of Zotero's is, worked out once a list. Invented works only.
import { expect } from "chai";
import { wvCfPrepare } from "../../src/lib/cite-find";
import type { WvCfEntry } from "../../src/lib/cite-find";
import { cutOfSeveral, labelsOf, zoteroEntries } from "../../src/lib/cite-ref-texts";

const TEXTS = ["[1] A. Orbel, Beads in a warm tray, J. Trays 1 (2015) 1.", "[2] B. Fenwick, Wax on a wet tray, J. Trays 2 (2016) 1.", "[3] C. Quill, Trays that roll away, J. Trays 3 (2017) 1."];
const doc = () => wvCfPrepare(TEXTS.map((text, k): WvCfEntry => ({ label: "[" + (k + 1) + "]", text, rects: [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]] })));
/** An entry's own text, one but for a space, a cut that starts inside one and holds two more, a table's row, nothing. */
const ASKED = [TEXTS[1], TEXTS[2].replace("Trays that", "Trays  that"), "warm tray, J. Trays 1 (2015) 1. B. Fenwick, Wax on a wet tray, J. Trays 2 (2016) 1. C. Quill, Trays that roll away, J. Trays 3", "0.45 0.53 0.37", ""];

describe("lib/cite-ref-texts -- a reference text's entry, kept", () => {
    /** How many texts are folded to letters and digits while `f` runs. */
    const folded = (f: () => void): number => {
        const own = String.prototype.normalize;
        let n = 0;
        String.prototype.normalize = function (this: string, form?: string) { n++; return own.call(this, form as "NFD"); } as typeof own;
        try { f(); } finally { String.prototype.normalize = own; }
        return n;
    };
    it("the same answers when asked again, and nothing worked out again", () => {
        const d = doc(), say = () => ASKED.map((t) => [Array.from(zoteroEntries(d, [t])), labelsOf(d, [t]), cutOfSeveral(d, [t])]);
        let one: unknown, two: unknown;
        expect(folded(() => { one = say(); })).to.be.above(3);
        const again = folded(() => { two = ASKED.map((t) => Array.from(zoteroEntries(d, [t]))); });
        expect(again, "texts folded the second time").to.equal(0);
        expect(two).to.deep.equal([[1], [2], [0, 1, 2], [], []]);
        expect(say()).to.deep.equal(one);
    });
    it("another list has its own answers", () => {
        const d = doc(), other = wvCfPrepare([{ label: "[1]", text: TEXTS[2], rects: [] }]);
        expect(Array.from(zoteroEntries(d, [TEXTS[2]]))).to.deep.equal([2]);
        expect(Array.from(zoteroEntries(other, [TEXTS[2]]))).to.deep.equal([0]);
        expect(Array.from(zoteroEntries(other, [TEXTS[1]]))).to.deep.equal([]);
    });
});
