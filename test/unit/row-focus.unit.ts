// The keys through a redraw of a list of papers (lib/row-stop.ts wvRowFocusKeep), and a paper on its way into the collection
// (lib/set-lists.ts wvSlComing) -- on an invented list, without a document.
import { expect } from "chai";
import { wvRowFocusKeep } from "../../src/lib/row-stop";
import { wvSlComing } from "../../src/lib/set-lists";

interface Row { key?: string; parentElement: unknown; focus: () => void; hasAttribute: (a: string) => boolean; setAttribute: (a: string, v: string) => void }
function made(keys: Array<string | undefined>, on: number) {
    const doc: { activeElement: unknown } = { activeElement: null };
    const list = { ownerDocument: doc, children: [] as Row[] };
    let calls = 0;
    // As in Gecko: a row without a tabindex cannot take the focus, and a new row has none (lib/row-stop.ts wvRowStop).
    const row = (key?: string): Row => {
        const attrs = new Map<string, string>(key && key.startsWith("#") ? [] : [["data-wv-lf-row", ""]]);   // "#…": a heading or a line, no paper's row
        const r: Row = { key, parentElement: list, focus: () => { calls++; if (attrs.has("tabindex")) doc.activeElement = r; }, hasAttribute: (a) => attrs.has(a), setAttribute: (a, v) => { attrs.set(a, v); } };
        return r;
    };
    list.children = keys.map((k) => row(k));
    doc.activeElement = on < 0 ? { parentElement: null } : list.children[on];
    const keep = wvRowFocusKeep(list as unknown as Element, (x) => (x as unknown as Row).key);
    /** Drawn again with `now`: a name with "!" is a new element, else the old one stays. */
    const draw = (now: string[]) => {
        const old = list.children;
        list.children = now.map((k) => (k.endsWith("!") ? undefined : old.find((x) => x.key === k)) || row(k.replace("!", "")));
        if (!list.children.includes(doc.activeElement as Row)) doc.activeElement = null;
        keep();
        const at = list.children.indexOf(doc.activeElement as Row);
        return [at < 0 ? null : list.children[at].key, calls];
    };
    return { draw };
}

describe("lib/row-stop -- the keys through a redraw", () => {
    it("the row stays the same element: nothing is focused again", () => {
        expect(made(["a", "b", "c"], 1).draw(["a", "b", "c"])).to.deep.equal(["b", 0]);
        expect(made(["a", "b", "c"], 1).draw(["b", "c", "a"])).to.deep.equal(["b", 0]);
    });
    it("drawn anew: on the row of the same key, wherever it is now", () => {
        expect(made(["a", "b", "c"], 1).draw(["a", "b!", "c"])).to.deep.equal(["b", 1]);
        expect(made(["a", "b", "c"], 1).draw(["b!", "a!", "c!"])).to.deep.equal(["b", 1]);
    });
    it("it left the list: on the one in its place, the last one when it was the last", () => {
        expect(made(["a", "b", "c"], 1).draw(["a", "c"])).to.deep.equal(["c", 1]);
        expect(made(["a", "b", "c"], 2).draw(["a", "b"])).to.deep.equal(["b", 1]);
        expect(made(["a"], 0).draw([])).to.deep.equal([null, 0]);
    });
    it("only on a paper's row: the nearest one before that place, else the first", () => {
        expect(made(["a", "b", "#more"], 1).draw(["a", "#more"]), "a line has its place").to.deep.equal(["a", 1]);
        expect(made(["a", "#h", "b", "c"], 2).draw(["a", "#h", "#more"]), "two of them").to.deep.equal(["a", 1]);
        expect(made(["#h", "a", "b"], 1).draw(["#h", "b"])).to.deep.equal(["b", 1]);
        expect(made(["a", "b"], 0).draw(["#h", "b"]), "none before").to.deep.equal(["b", 1]);
        expect(made(["#h", "a"], 1).draw(["#h"]), "no paper left").to.deep.equal([null, 0]);
    });
    it("the keys elsewhere, or on what is no paper: left alone", () => {
        expect(made(["a", "b"], -1).draw(["a!", "b!"])).to.deep.equal([null, 0]);
        expect(made(["a", undefined], 1).draw(["a!"])).to.deep.equal([null, 0]);
    });
});

describe("lib/set-lists -- a paper on its way into the collection", () => {
    it("only once it is in, and only the one filed, in that collection", () => {
        const filing = new Set(["7:101"]), r = (ids: number[], inSet: boolean) => ({ ids, inSet });
        expect(wvSlComing(filing, { id: 7 }, r([101], true))).to.equal(true);
        expect(wvSlComing(filing, { id: 7 }, r([55, 101], true)), "a copy of it").to.equal(true);
        expect(wvSlComing(filing, { id: 7 }, r([101], false)), "not in yet: still missing").to.equal(false);
        expect(wvSlComing(filing, { id: 7 }, r([102], true)), "another").to.equal(false);
        expect(wvSlComing(filing, { id: 71 }, r([101], true)), "another collection").to.equal(false);
        expect(wvSlComing(filing, null, r([101], true))).to.equal(false);
        expect(wvSlComing(new Set(), { id: 7 }, r([101], true)), "over").to.equal(false);
    });
});
