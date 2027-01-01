// Node-tier unit tests for src/modules/connections-fill.ts: which rows a locked section shows after its height changed, on a stand-in for the page.
import { expect } from "chai";
import { wvConnFillTo, type WvConnFillOf } from "../../src/modules/connections-fill";

/** Rows one under the other, as tall as they say; what is hidden has no height. */
class El {
    kids: El[] = []; parent: El | null = null; hidden = false; style: Record<string, string> = {}; clientWidth = 200;
    constructor(readonly key: string, readonly tall = 0) {}
    get h(): number { return this.hidden ? 0 : this.tall + this.kids.reduce((a, k) => a + k.h, 0); }
    get nextElementSibling(): El | null { const k = this.parent!.kids; return k[k.indexOf(this) + 1] || null; }
    remove() { const k = this.parent!.kids; k.splice(k.indexOf(this), 1); this.parent = null; }
    contains() { return false; }
    getClientRects() { return this.hidden ? [] : [1]; }
    getBoundingClientRect() { const k = this.parent ? this.parent.kids : [], top = k.slice(0, k.indexOf(this)).reduce((a, e) => a + e.h, 0); return { top, bottom: top + this.h }; }
    add(e: El) { e.parent = this; this.kids.push(e); }
    insertBefore(e: El, b: El) { if (e.parent) e.remove(); e.parent = this; this.kids.splice(this.kids.indexOf(b), 0, e); }
}

describe("modules/connections-fill -- the rows of a locked section as its height changes (rolling review 2026-12-28)", () => {
    const N = 40, BASE = 5;
    /** A section of one list; `go`: the keys of its rows at a height, and whether "Show All" is after them. */
    const section = (withAll: boolean, tall: (i: number) => number) => {
        const list = new El("list"), draw = (i: number) => { if (i >= N) return null; const e = new El(String(i), tall(i)); list.add(e); return e; };
        const els = Array.from({ length: BASE }, (_x, i) => draw(i)!), all = withAll ? new El("all", 20) : null;
        if (all) list.add(all);
        const l = { kind: "references", list, els, base: BASE, total: N, draw, all, stays: (n: number) => n < N };
        const body = { clientHeight: 0, clientTop: 0, scrollTop: 0, style: { overflowY: "" }, closest: () => true, getBoundingClientRect: () => ({ top: 0 }), ownerDocument: { activeElement: null, defaultView: { getComputedStyle: () => ({ paddingBottom: "0" }) } } };
        return { go: (h: number) => { body.clientHeight = h; wvConnFillTo(body as unknown as HTMLElement, { lastElementChild: list } as unknown as Element, [l as unknown as WvConnFillOf]); return list.kids.filter((e) => !e.hidden).map((e) => e.key).join(" "); } };
    };
    const TALL: Array<[string, (i: number) => number]> = [["rows of one height", () => 20], ["rows of one to three lines", (i) => [18, 36, 54][(i * 7) % 3]]];
    for (const withAll of [true, false]) for (const [what, tall] of TALL) {
        const fresh = (h: number) => section(withAll, tall).go(h);
        it(what + (withAll ? ", “Show All”" : "") + ": higher by a little each time, the rows are those of a list drawn anew", () => {
            const s = section(withAll, tall);
            for (let h = 205; h <= 900; h += 20) expect(s.go(h), String(h)).to.equal(fresh(h));
        });
        it(what + (withAll ? ", “Show All”" : "") + ": lower, then higher than before", () => {
            const s = section(withAll, tall);
            for (const h of [285, 165, 325, 60, 345, 900, 205, 225]) expect(s.go(h), String(h)).to.equal(fresh(h));
        });
    }
});
