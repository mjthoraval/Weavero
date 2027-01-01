// src/lib/cite-find.ts wvCfPrepare: an entry is read once for all the times its list is prepared, and again when it changed. Invented works only.
import { expect } from "chai";
import { wvCfPrepare } from "../../src/lib/cite-find";
import type { WvCfEntry } from "../../src/lib/cite-find";

const LIST = (): WvCfEntry[] => ["Orbel", "Fenwick", "Quill"].map((w, k) => ({ label: "[" + (k + 1) + "]", text: "[" + (k + 1) + "] A. " + w + ", Beads in a tray, J. Trays " + (k + 1) + " (2015) 1.", rects: [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]] }));

describe("lib/cite-find -- the entries' readings kept", () => {
    it("a list prepared again reads no entry again, and says the same as one read anew", () => {
        const es = LIST(), one = wvCfPrepare(es), two = wvCfPrepare(es);
        one.parsed.forEach((p, i) => expect(two.parsed[i], "entry " + i).to.equal(p));
        expect(two.parsed).to.deep.equal(wvCfPrepare(LIST()).parsed);
        expect([...two.byLabel]).to.deep.equal([[1, [0]], [2, [1]], [3, [2]]]);
    });
    for (const [what, change, says] of [
        ["text", (e: WvCfEntry) => { e.text = "[2] B. Tamsin, Wax, J. Trays 9 (2018) 1."; }, (d: ReturnType<typeof wvCfPrepare>) => [d.parsed[1].authors[0], d.parsed[1].year]],
        ["label", (e: WvCfEntry) => { e.label = "[7]"; }, (d: ReturnType<typeof wvCfPrepare>) => [d.parsed[1].n]],
        ["boxes", (e: WvCfEntry) => { e.rects = [[4, 1, 2, 3, 4]]; }, (d: ReturnType<typeof wvCfPrepare>) => [d.parsed[1].pos && d.parsed[1].pos.pageIndex]],
    ] as const) it("an entry whose " + what + " changed is read again, its neighbours are not", () => {
        const es = LIST(), one = wvCfPrepare(es);
        change(es[1]);
        const two = wvCfPrepare(es);
        expect(says(two)).to.deep.equal(what === "text" ? ["tamsin", "2018"] : what === "label" ? [7] : [4]);
        expect([two.parsed[0] === one.parsed[0], two.parsed[1] === one.parsed[1], two.parsed[2] === one.parsed[2]]).to.deep.equal([true, false, true]);
    });
});
