// src/modules/suggested-keys.ts and the gestures of suggested-view.ts in Node, over as much of an element as they use. Invented works only.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

/** As much of an element as they use; `is`: the selectors it answers to. */
class El {
    children: El[] = []; attrs = new Set<string>(); on: Array<(e: any) => void> = []; parent: El | null = null;
    constructor(public is: string[] = []) {}
    add(c: El): El { this.children.push(c); c.parent = this; return c; }
    hasAttribute(k: string): boolean { return this.attrs.has(k); }
    addEventListener(_t: string, f: (e: any) => void): void { this.on.push(f); }
    closest(s: string): El | null { return this.is.includes(s) ? this : this.parent ? this.parent.closest(s) : null; }
    /** A key pressed on it, up to the root; was it taken? */
    press(key: string): boolean { const e = { key, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } }; for (let el: El | null = this; el; el = el.parent) for (const f of el.on) f(e); return e.defaultPrevented; }
}

describe("modules/suggested-keys -- what a gesture chooses, lets go and opens in Suggested", function () {
    this.timeout(60000);
    let Keys: any, View: any;
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        for (const k of STUBS) Object.defineProperty(G, k, { value: any, configurable: true, writable: true });
        Keys = await import("../../src/modules/suggested-keys");
        View = (await import("../../src/modules/suggested-view")).WvSgTabView;
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    /** The list's rows a and b, the row c under the map alone. */
    const made = (more: any = {}): any => {
        const t: any = { root: new El(), sel: "", picks: [], aways: [] }, row = (k: string, at: El): El => { const r = at.add(new El([".wv-sg-row"])); (r as any).k = k; return r; };
        t.rows = t.root.add(new El()); t.one = t.root.add(new El());
        [t.a, t.b, t.c] = [row("a", t.rows), row("b", t.rows), row("c", t.one)];
        const win = { MutationObserver: class { constructor(f: () => void) { t.changed = f; } observe(): void {} } };
        const acts = { key: (r: any) => r.k || "", sel: () => t.sel, pick: (k: string, show: boolean) => { t.sel = k; t.picks.push([k, show]); }, away: (k: string) => { t.aways.push(k); }, alone: () => false, ...more };
        Keys.wvSgKeys(win, t, acts);
        return t;
    };
    /** The rows selected, and the list's change told. */
    const chosen = (t: any, ...on: El[]): void => { for (const r of [t.a, t.b]) { if (on.includes(r)) r.attrs.add("data-wv-refs-sel"); else r.attrs.delete("data-wv-refs-sel"); } t.changed(); };

    it("the map follows the row chosen; several rows: no dot; Delete sets the row aside", () => {
        const t = made();
        chosen(t, t.b);
        expect(t.picks).to.deep.equal([["b", false]]);
        chosen(t, t.a, t.b);
        expect(t.picks.pop()).to.deep.equal(["", false]);
        expect(t.a.press("Delete")).to.equal(true);
        expect(t.b.press("x")).to.equal(false);
        expect(t.aways).to.deep.equal(["a"]);
    });
    it("a double-click on a dot does what it does on its row: the paper itself when it is in a library by now, its page when not", () => {
        const did: any[] = [], had = Object.getOwnPropertyDescriptor(G, "Zotero")!;
        const plugin = { _wvRefsViewItem: async (_r: any, ids: number[]) => { did.push(["item", ...ids]); return true; }, _launchURL: (u: string) => { did.push(["page", u]); }, _wvRefsWebOpen: async (_c: any, e: any) => { did.push(["entry", e.text, e.url]); } };
        Object.defineProperty(G, "Zotero", { value: { Weavero: { plugin }, debug() {} }, configurable: true, writable: true });
        try {
            const rows: any = { mine: { key: "mine", doi: "10.5555/a", work: null }, work: { key: "work", doi: "", work: { id: "W1", doi: "10.5555/b", title: "Drops", year: "2001", authors: [], pub: "" } }, entry: { key: "entry", doi: "10.5555/c", work: null }, bare: { key: "bare", doi: "", work: null } };
            const v = Object.create(View.prototype);
            Object.assign(v, { calc: { rows: Object.values(rows), texts: new Map([["entry", "Adlerby 1998 Rims"], ["bare", "Brisketh 2003 Plates"]]) }, parts: { map: {} }, win: {}, hitOf: (_P: any, r: any) => (r.key === "mine" ? { ids: [7, 8] } : null) });
            for (const k of ["mine", "work", "entry", "bare"]) v.openKey(k, {});
        }
        finally { Object.defineProperty(G, "Zotero", had); }
        expect(did).to.deep.equal([["item", 7, 8], ["page", "https://doi.org/10.5555/b"], ["entry", "Adlerby 1998 Rims", "https://doi.org/10.5555/c"], ["entry", "Brisketh 2003 Plates", ""]]);
    });
    it("Escape lets go of what is chosen, from the map and from a row; a field keeps its own", () => {
        const t = made(), field = t.root.add(new El(["input:not([type='range'])"]));
        expect(t.root.press("Escape"), "nothing is chosen").to.equal(false);
        t.sel = "b";
        expect(field.press("Escape")).to.equal(false);
        expect(t.sel).to.equal("b");
        expect(t.root.press("Escape")).to.equal(true);
        expect(t.picks).to.deep.equal([["", true]]);
        t.sel = "a";
        t.a.press("Escape");
        expect(t.sel).to.equal("");
    });
    it("the only row chosen let go of in the list: its dot too; not a paper at the edge, nor what the map alone shows", () => {
        const t = made();
        chosen(t, t.b);
        chosen(t);
        expect(t.sel).to.equal("");
        t.sel = "p:3";
        chosen(t);
        expect(t.sel, "at the edge: the list has no row of it").to.equal("p:3");
        const m = made({ alone: () => true });
        m.sel = "b";
        chosen(m);
        expect(m.sel, "the map alone").to.equal("b");
    });
    it("the map alone: Delete sets the row under it aside", () => {
        const t = made();
        expect(t.c.press("Delete")).to.equal(true);
        expect(t.aways).to.deep.equal(["c"]);
    });
    it("chosen with the map alone: the list shows it when it comes back, and nothing it does not have; chosen in the list: the map has it", async () => {
        const had = Object.getOwnPropertyDescriptor(G, "Zotero")!, rows = ["a", "b"].map((key) => ({ key, cited: [], citing: [], near: [] })), els = rows.map((r) => ({ key: r.key, scrollIntoView() {} })), dots: string[] = [], focused: string[] = [];
        let on = ["a"];
        const plugin = { _wvRmRows: () => els, _wvRmApply: (_l: any, _r: any, st: any) => { on = els.filter((_x, i) => st.sel.has(i)).map((x) => x.key); }, _wvRefsRowSelect: (r: any) => { on = [r.key]; focused.push(r.key); }, _wvSlIdle: async () => {}, _wvRefsCanSplit: () => false };
        Object.defineProperty(G, "Zotero", { value: { Weavero: { plugin }, debug() {} }, configurable: true, writable: true });
        try {
            const box = (): any => ({ toggleAttribute() {}, children: els }), v = Object.create(View.prototype), nothing = async (): Promise<void> => {};
            Object.assign(v, { calc: { rows, texts: new Map([["a", "A"], ["b", "B"]]) }, win: {}, view: "best", mode: "both", sel: "a", max: 50, drawing: 0, drew: 0, els: new Map(els.map((x) => [x, x])), map: { select: (k: string) => { dots.push(k); } }, placed: null,
                parts: { col: box(), mapbox: box(), line: box(), picked: box(), rows: box(), more: box(), legend: box() }, rows: () => rows, words: () => [], emptyDraw() {}, hiddenDraw() {}, rowsInto: () => true, pickedDraw: nothing, mapDraw: nothing, draw() {} });
            Object.defineProperty(v, "modeNow", { get() { return this.mode; } });
            const to = async (mode: string): Promise<void> => { v.mode = mode; await v.drawn(); };
            await to("map");
            v.pick("b", true);
            expect(on, "the row chosen before is let go").to.deep.equal([]);
            await to("both");
            expect([v.sel, ...on]).to.deep.equal(["b", "b"]);
            await to("map");
            on = []; // the row under the map pressed: the list's is let go (refs-multi.ts)
            await to("list");
            expect([v.sel, ...on]).to.deep.equal(["b", "b"]);
            await to("map");
            v.pick("", true);
            await to("both");
            expect([v.sel, ...on]).to.deep.equal([""]);
            expect(focused, "the keyboard stays on the button of the views").to.deep.equal([]);
            v.pick("a", true);
            expect(focused).to.deep.equal(["a"]);
            on = ["a", "b"];
            await to("list");
            expect(on, "the list not away: its rows stay as they are").to.deep.equal(["a", "b"]);
            expect(dots.pop()).to.equal("a");
        }
        finally { Object.defineProperty(G, "Zotero", had); }
    });
});
