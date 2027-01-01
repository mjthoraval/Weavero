// modules/refs-lib-pdf.ts: which of an item's PDFs gives the library pane its References.
import { expect } from "chai";
import * as M from "../../src/modules/refs-lib-pdf";

const { wvRefsCachedPdf } = M;

type L = string[] & { signs?: boolean };
const signs = (): L => Object.assign([] as string[], { signs: true });

describe("refs-lib-pdf: a PDF whose text cannot be read does not hide another's list (twopdf360)", function () {
    const g = globalThis as unknown as Record<string, unknown>;
    const had = { Zotero: g.Zotero, PathUtils: g.PathUtils, IOUtils: g.IOUtils };
    /** Per PDF: its cache's date (none: never opened), and its list. */
    let stamps: Record<number, number>, lists: Record<number, L | null>, texts: Record<number, L>, asked: number[];
    let base = 0;
    before(function () {
        g.Zotero = { Attachments: { getStorageDirectory: (a: { id: number }) => ({ path: String(a.id) }) } };
        g.PathUtils = { join: (a: string) => a };
        g.IOUtils = { stat: async (p: string) => { const t = stamps[Number(p) - base]; if (t === undefined) throw new Error("NotFoundError"); return { size: 10, lastModified: t }; } };
    });
    after(function () { Object.assign(g, had); });
    // Ids of their own for each case: what a PDF gave is remembered.
    beforeEach(function () { base += 100; stamps = {}; lists = {}; texts = {}; asked = []; });
    const look = async (...ids: number[]) => {
        const r = await wvRefsCachedPdf<L>(ids.map((i) => ({ id: base + i })), async (id) => { asked.push(id - base); return lists[id - base]; }, async (id) => texts[id - base] || null, (l) => !!l.signs);
        // What is shown when no other PDF has a list with entries (twopdf361), only where there is one.
        const broken = (r as { broken?: number }).broken;
        return [r.found && r.found - base, r.passed.map((i) => i - base), ...(broken ? [broken - base] : [])];
    };

    it("one PDF: taken as it is, never read here", async function () {
        stamps = { 1: 5 }; lists = { 1: signs() };
        expect(await look(1)).to.deep.equal([1, []]);
        expect(asked).to.deep.equal([]);
    });
    it("the first opened PDF of several, when it can be read, with a list or without", async function () {
        stamps = { 2: 5, 3: 5 }; lists = { 2: ["a"], 3: ["b"] };
        expect(await look(1, 2, 3)).to.deep.equal([2, []]);
        lists = { 2: [] as L, 3: ["b"] }; stamps[2] = 6;
        expect(await look(1, 2, 3)).to.deep.equal([2, []]);
    });
    it("one of signs is passed over for the next opened one", async function () {
        stamps = { 1: 5, 2: 5 }; lists = { 1: signs(), 2: ["b"] };
        expect(await look(1, 2)).to.deep.equal([2, [1]]);
    });
    it("none that can be read: those passed over are named, for the line that says so", async function () {
        stamps = { 1: 5, 2: 5 }; lists = { 1: signs(), 2: signs() };
        expect(await look(1, 2, 3)).to.deep.equal([0, [1, 2]]);
        expect(await look(3, 4)).to.deep.equal([0, []]);
    });
    it("asked once for each writing of a cache", async function () {
        stamps = { 1: 5 }; lists = { 1: signs() };
        await look(1, 2); await look(1, 2);
        expect(asked).to.deep.equal([1]);
        stamps[1] = 6; lists[1] = ["now it reads"];
        expect(await look(1, 2)).to.deep.equal([1, []]);
        expect(asked).to.deep.equal([1, 1]);
    });
    it("once one is passed over, one without a list is no answer; a list after it is", async function () {
        stamps = { 1: 5, 2: 5, 3: 5 }; lists = { 1: signs(), 2: [] as L, 3: null };
        expect(await look(1, 2)).to.deep.equal([0, [1]]);
        expect(await look(1, 3)).to.deep.equal([0, [1]]);
        lists[4] = ["d"]; stamps[4] = 5;
        expect(await look(1, 2, 3, 4)).to.deep.equal([4, [1]]);
    });
    it("the cache not usable: its full text says whether it can be read; nothing known, it is what is left", async function () {
        stamps = { 1: 5 }; lists = { 1: null };
        expect(await look(1, 2)).to.deep.equal([0, [], 1]);
        texts[1] = signs();
        expect(await look(1, 2)).to.deep.equal([0, [1]]);
        texts[1] = ["from the full text"];
        expect(await look(1, 2)).to.deep.equal([1, []]);
    });
    // twopdf361 (2026-12-30): a page rotated or deleted since Zotero read the PDF.
    it("a cache not usable does not hide another PDF's list, in either order", async function () {
        stamps = { 1: 5, 2: 5 }; lists = { 1: null, 2: ["b"] };
        expect((await look(1, 2)).slice(0, 2)).to.deep.equal([2, []]);
        expect(await look(2, 1)).to.deep.equal([2, []]);
    });
    it("a cache not usable, the other PDF never opened: none found here, its full text is asked next", async function () {
        stamps = { 1: 5 }; lists = { 1: null }; texts = { 2: ["b, from its full text"] };
        expect(await look(1, 2)).to.deep.equal([0, [], 1]);
        expect(await look(2, 1)).to.deep.equal([0, [], 1]);
    });
    it("a cache not usable, then a supplement without references: the first is what is left, as before; a list after them is found", async function () {
        stamps = { 1: 5, 2: 5 }; lists = { 1: null, 2: [] as L };
        expect(await look(1, 2)).to.deep.equal([0, [], 1]);
        lists[3] = ["c"]; stamps[3] = 5;
        expect((await look(1, 2, 3)).slice(0, 2)).to.deep.equal([3, []]);
    });
    it("two caches not usable: the first is what is left; alone, a PDF is taken as it is", async function () {
        stamps = { 1: 5, 2: 5 }; lists = { 1: null, 2: null };
        expect(await look(1, 2)).to.deep.equal([0, [], 1]);
        expect(await look(2, 1)).to.deep.equal([0, [], 2]);
        expect(await look(1)).to.deep.equal([1, []]);
    });
    it("a cache not usable beside a PDF of signs: what is left is what was shown before, the first of the two", async function () {
        stamps = { 1: 5, 2: 5 }; lists = { 1: null, 2: signs() };
        expect(await look(1, 2)).to.deep.equal([0, [2], 1]);
        expect(await look(2, 1)).to.deep.equal([0, [2]]);
    });
    it("the PDF itself changed, not its cache: once what was read of it is forgotten, it is judged again", async function () {
        stamps = { 1: 5, 2: 5 }; lists = { 1: ["a"], 2: ["b"] };
        expect((await look(1, 2)).slice(0, 2)).to.deep.equal([1, []]);
        lists[1] = null;
        (M as unknown as { wvRefsPdfForget?: (id: number) => void }).wvRefsPdfForget?.(base + 1);
        expect((await look(1, 2)).slice(0, 2)).to.deep.equal([2, []]);
        expect(asked).to.deep.equal([1, 1, 2]);
    });
    it("a cache not usable is tried again after 30 s, or once it is written again", async function () {
        const now = Date.now;
        let t = now();
        Date.now = () => t;
        try {
            stamps = { 1: 5 }; lists = { 1: null };
            await look(1, 2); t += 29000; await look(1, 2);
            expect(asked).to.deep.equal([1]);
            t += 1000; await look(1, 2);
            expect(asked).to.deep.equal([1, 1]);
            stamps[1] = 6; lists[1] = signs();
            expect(await look(1, 2)).to.deep.equal([0, [1]]);
        }
        finally { Date.now = now; }
    });
});
