// src/modules/connections-refs.ts in Node, over a few invented elements and items: what "Add DOI to Item" writes when the item changed between the
// look-up and the press, and whose papers a press that waited asks for (review of bandrefs354, 2026-12-27, P2-I1 and P2-M2). Invented works only.
import { expect } from "chai";
import { wvStr } from "../../src/lib/l10n";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};
const FOUND = "10.5555/wv-found", TYPED = "10.5555/wv-typed";

/** As much of an element as the module uses. */
class El {
    children: El[] = []; dataset: Record<string, string> = {}; attrs = new Map<string, string>(); on: Array<(e: any) => void> = []; className = ""; title = ""; parentElement: El | null = null; private own = "";
    constructor(public ownerDocument: any) {}
    get textContent(): string { return this.own + this.children.map((c) => c.textContent).join(""); }
    set textContent(s: string) { this.own = s; this.children = []; }
    get firstChild(): El | null { return this.children[0] || null; }
    appendChild(c: El): El { this.children.push(c); c.parentElement = this; return c; }
    append(...l: El[]): void { for (const c of l) this.appendChild(c); }
    setAttribute(k: string, v: string): void { this.attrs.set(k, v); if (k === "class") this.className = v; }
    removeAttribute(k: string): void { this.attrs.delete(k); }
    toggleAttribute(k: string, on: boolean): void { if (on) this.attrs.set(k, ""); else this.attrs.delete(k); }
    hasAttribute(k: string): boolean { return this.attrs.has(k); }
    getAttribute(k: string): string | null { return this.attrs.get(k) ?? null; }
    addEventListener(_t: string, f: (e: any) => void): void { this.on.push(f); }
    press(): void { for (const f of this.on) f({ detail: 1 }); }
    all(): El[] { return [this, ...this.children.flatMap((c) => c.all())]; }
    querySelector(sel: string): El | null { const act = /data-act="(\w+)"/.exec(sel), cls = sel.replace(/^.*\./, ""); return this.all().find((e) => (act ? e.dataset.act === act[1] : e.className.split(" ").includes(cls))) || null; }
}
const doc: any = { createElementNS: () => new El(doc), createElement: () => new El(doc) };

describe("modules/connections-refs -- the DOI added to an item, and a press that waits", function () {
    this.timeout(60000);
    let M: any, inTx = 0, saves = 0, c: any, moved = 0;
    const item = (o: { DOI?: string; extra?: string; field?: boolean; edit?: boolean; refuse?: boolean } = {}): any => {
        const f: Record<string, string> = { DOI: o.DOI || "", extra: o.extra || "" }, it: any = {
            id: 7, itemTypeID: o.field === false ? 2 : 1, f, isEditable: () => o.edit !== false, isRegularItem: () => true, getAttachments: () => [], getCreators: () => [],
            getField: (k: string) => f[k] || "", setField: (k: string, v: string) => { f[k] = v; }, save: async (how: unknown) => { if (o.refuse) { Object.assign(f, { DOI: o.DOI || "", extra: o.extra || "" }); throw new Error("refused"); } saves++; it.how = how; }, saveTx: async () => { saves++; },
        };
        return it;
    };
    const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 1)); };
    /** The offer of FOUND for `it` drawn; `meanwhile`; then the press on Add DOI to Item. */
    const add = async (it: any, meanwhile: () => void = () => {}): Promise<string> => {
        const box = new El(doc), bar = new El(doc);
        c.found.set(it.id, { text: "", doi: FOUND, said: "Hollis 1981, Rough plates" });   // no author, no year: no text to ask by
        c.panel(round([1]), []).bar(bar);
        c.offer(box, it, c.found.get(it.id));
        meanwhile();
        box.all().filter((e) => e.on.length)[0].press();
        await settle();
        return bar.querySelector(".wv-conn-refs-end")!.textContent;
    };
    const round = (items: number[]): any => ({ whole: true, item: items[0], items, ids: () => [], read: () => false, from: () => "", away: () => false, empty: () => false });
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
        set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop() });
        set("IOUtils", { exists: async () => false, getChildren: async () => [] });
        set("Zotero", {
            locale: "en-US", Prefs: { get: () => undefined }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" }, Items: { get: () => null },
            ItemTypes: { getName: () => "journalArticle" }, ItemFields: { getID: () => 5, isValidForType: (_f: number, t: number) => t === 1 },
            Utilities: { Internal: { combineExtraFields: (x: string, m: Map<string, string>) => ["DOI: " + m.get("DOI"), ...x.split("\n").filter((l) => l && !/^doi:/i.test(l))].join("\n") } },
            DB: { executeTransaction: async (f: () => Promise<unknown>) => { inTx++; try { return await f(); } finally { inTx--; } } },
        });
        set("Services", any); set("Components", any);
        G.Zotero.ItemFields.getLocalizedString = (n: string) => "[" + n + "]";
        M = await import("../../src/modules/connections-refs");
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => {
        saves = moved = 0;
        c = new M.WvConnRefs({ _wvCbEpoch: 0, _wvCbIx: { recs: new Map() }, _wvCbOaAuto: () => true, _wvOaHoldNow: () => null, _wvCbDiskOk: () => false, _wvCbOnlineDoi: () => "" }, () => { moved++; });
    });
    afterEach(() => c.stop());

    it("nothing there: written in the field, or in Extra beside what stands there", async () => {
        const a = item(), b = item({ field: false, extra: "A note of the user's own" });
        await add(a);
        await add(b);
        expect([a.f.DOI, b.f.DOI, b.f.extra, saves]).to.deep.equal([FOUND, "", "DOI: " + FOUND + "\nA note of the user's own", 2]);
        expect(c.found.size).to.equal(0);
    });
    it("a DOI typed between the look-up and the press stays, nothing is saved, and the panel says so", async () => {
        const it = item(), said = await add(it, () => { it.f.DOI = TYPED; });
        expect([it.f.DOI, saves]).to.deep.equal([TYPED, 0]);
        expect(said).to.not.equal("");
        expect([c.found.size, moved]).to.deep.equal([0, 1], "no longer offered, drawn again");
    });
    it("nor is a text that is no DOI written over, nor a DOI line in Extra, in either kind of item", async () => {
        const a = item(), b = item(), d = item({ field: false });
        await add(a, () => { a.f.DOI = "to be looked up"; });
        await add(b, () => { b.f.extra = "Original Date: 1980\ndoi : " + TYPED; });
        await add(d, () => { d.f.extra = "DOI: " + TYPED; });
        expect([a.f.DOI, b.f.DOI, b.f.extra, d.f.extra, saves]).to.deep.equal(["to be looked up", "", "Original Date: 1980\ndoi : " + TYPED, "DOI: " + TYPED, 0]);
    });
    it("an item that can no longer be changed is not, and that is said", async () => {
        const o = { edit: true }, it = item(o), said = await add(it, () => { o.edit = false; });
        expect([it.f.DOI, saves]).to.deep.equal(["", 0]);
        expect(said).to.equal(wvStr("weavero-unsaved-rights")).and.not.equal("");
    });
    it("a save Zotero refuses is said, in its error log too, and the DOI is offered again", async () => {
        const it = item({ refuse: true }), log = G.Zotero.logError, logged: string[] = [];
        G.Zotero.logError = (e: Error) => { logged.push(e.message); };
        try {
            const said = await add(it);
            expect(said).to.equal(wvStr("weavero-unsaved-setting")).and.not.equal("");
            expect(said).to.not.equal(wvStr("weavero-unsaved-rights"));
        }
        finally { G.Zotero.logError = log; }
        expect([it.f.DOI, saves, logged, c.found.size]).to.deep.equal(["", 0, ["refused"], 1]);
    });
    it("Zotero's Undo takes it back, by the name of the field it is in", async () => {
        const a = item(), b = item({ field: false });
        await add(a);
        await add(b);
        expect([a.how, b.how]).to.deep.equal(["[DOI]", "[extra]"].map((field) => ({ undoAction: "undo-action-edit-field", undoActionArgs: { field, count: 1 } })));
    });
    describe("what Crossref answered is for what it was asked", () => {
        let its: Record<number, any>, asked: string[], ids: number[], says: { doi: string; error: boolean; said?: string };
        const paper = (id: number, o = {}): any => Object.assign(item(), { id, getCreators: () => [{ lastName: "Hollis", firstName: "Ann" }] }, o);
        const R = (): any => ({ ...round([1]), ids: () => ids });
        const group = (): string => c.panel(R(), [0]).inserts[0].key.split(",")[0];
        const look = async (): Promise<string> => { group(); await c.lookUp(); return group(); };
        beforeEach(() => {
            asked = [];
            ids = [7];
            its = { 7: paper(7), 8: paper(8) };
            for (const it of Object.values(its)) Object.assign(it.f, { title: "Rough plates at low presure", date: "1981" });
            says = { doi: "", error: false };
            c.Q._wvRefsCrossrefDoi = async (text: string) => { asked.push(text); return says; };
            G.Zotero.Items = { get: (id: number) => its[id] || null };
        });
        after(() => { G.Zotero.Items = { get: () => null }; });

        it("none for a title with a fault: once it is corrected the paper can be looked up again", async () => {
            expect(await look()).to.equal("nofound");
            expect(await look()).to.equal("nofound");
            expect(asked).to.have.length(1, "not twice for the same");
            its[7].f.title = "Rough plates at low pressure";
            expect(group()).to.equal("nodoi");
            says = { doi: FOUND, error: false, said: "Hollis 1981, Rough plates at low pressure" };
            expect(await look()).to.equal("found");
            expect(asked[1]).to.contain("low pressure");
        });
        it("one that may be another paper: said, after the sure ones, Not This Paper first; what is sent stays the title, the first author and the year", async () => {
            const as: string[] = [], P = await import("../../src/lib/band-refs"), at: any = { ...R(), ids: (i: number) => [7 + i] };
            Object.assign(its[7].f, { title: "Rough plates at high pressure", publicationTitle: "Journal of Invented Plates", volume: "12", pages: "345-351" });
            c.Q._wvRefsCrossrefDoi = async (text: string, _not: unknown, how: { as: string }) => { asked.push(text); as.push(how.as); return { doi: FOUND + asked.length, error: false, said: "Hollis 1981, Rough plates", doubt: asked.length === 1 }; };
            c.panel(at, [0, 1]);
            await c.lookUp();
            expect(asked).to.deep.equal([P.wvBrQuery({ who: "Hollis", first: "Ann", year: "1981", title: "Rough plates at high pressure" }), P.wvBrQuery({ who: "Hollis", first: "Ann", year: "1981", title: "Rough plates at low presure" })]);
            expect(as[0]).to.contain("Journal of Invented Plates, 12, 345-351.");
            const band = c.panel(at, [0, 1]), drawn = band.inserts.slice(1).map((x: any) => { const box = new El(doc); x.draw(box); return box; });
            expect(band.order).to.deep.equal([1, 0], "the sure one first");
            const notes = drawn.map((b: El) => b.all().filter((e) => e.className === "wv-conn-doi-maybe").length), buttons = drawn.map((b: El) => b.all().filter((e) => e.on.length).map((e) => e.textContent));
            expect(notes).to.deep.equal([0, 1]);
            expect(buttons[1]).to.deep.equal([...buttons[0]].reverse());
            expect([its[7].f.DOI, its[8].f.DOI, saves]).to.deep.equal(["", "", 0], "nothing written");
            const press = drawn[1].all().filter((e: El) => e.on.length) as El[];
            press[0].press();
            await settle();
            expect([its[7].f.DOI, c.found.get(7).doi]).to.deep.equal(["", ""], "refused: not offered again");
            press[1].press();
            await settle();
            expect([its[7].f.DOI, saves]).to.deep.equal([FOUND + 1, 1], "only by its own press");
        });
        it("a DOI found for another title, or year, is no longer offered", async () => {
            says = { doi: FOUND, error: false, said: "Hollis 1981, Rough plates" };
            expect(await look()).to.equal("found");
            its[7].f.date = "1983";
            expect(group()).to.equal("nodoi");
            its[7].f.date = "1981";
            expect(group()).to.equal("found");
        });
        it("nor is it written by a press on the offer still there: it is another paper's by now", async () => {
            says = { doi: FOUND, error: false, said: "Hollis 1981, Rough plates" };
            expect(await look()).to.equal("found");
            const box = new El(doc);
            c.panel(R(), [0]).inserts[1].draw(box);
            const add = box.all().find((e) => e.on.length && e.textContent === wvStr("weavero-conn-refs-doi-add", null, null))!;
            its[7].f.title = "Smooth plates at high pressure";
            add.press();
            await settle();
            expect([its[7].f.DOI, saves]).to.deep.equal(["", 0]);
            expect([group(), c.late]).to.deep.equal(["nodoi", null], "the offer goes, without a word");
        });
        it("the same DOI found again for a corrected title: a new offer, whose press writes it", async () => {
            says = { doi: FOUND, error: false, said: "Hollis 1981, Rough plates" };
            await look();
            const old = c.panel(R(), [0]).inserts[1].key;
            its[7].f.title = "Rough plates at low pressure";
            expect(await look()).to.equal("found");
            const now = c.panel(R(), [0]).inserts[1], box = new El(doc);
            expect(now.key).to.not.equal(old, "or the list would keep the old one, whose press writes nothing");
            now.draw(box);
            box.all().find((e) => e.on.length && e.textContent === wvStr("weavero-conn-refs-doi-add", null, null))!.press();
            await settle();
            expect([its[7].f.DOI, saves]).to.deep.equal([FOUND, 1]);
        });
        it("one drawing of the list reads the DOI of each item once", async () => {
            let read = 0;
            c.Q._wvCbOnlineDoi = () => { read++; return ""; };
            group();
            expect(read).to.equal(1);
            await null;
            group();
            expect(read).to.equal(2, "and the next one anew");
        });
        it("of two copies, one in the trash: the other is the one looked up and changed", async () => {
            its[7].deleted = true;
            ids = [7, 8];
            says = { doi: FOUND, error: false, said: "Hollis 1981, Rough plates" };
            expect(await look()).to.equal("found");
            expect(Array.from(c.found.keys())).to.deep.equal([8]);
        });
    });
    it("under Not Complete Yet: how many cited works are still to be named; with none, no sentence", () => {
        const { facts, left } = c, lines = (n: number): number => {
            c.left = () => n;
            const into = new El(doc);
            c.panel(round([1]), [0]).inserts[0].draw(into);
            return into.children[0].children.length;
        };
        c.facts = () => ({ doi: FOUND, openalex: { refs: 3 } });
        try { expect([lines(2), lines(1), lines(0)]).to.deep.equal([2, 2, 1]); } finally { Object.assign(c, { facts, left }); }
    });
    it("a press that waits is for the papers in the center it was made at", () => {
        const pressed: number[] = [];
        c.press = (R: any): boolean => { pressed.push(R.item); return false; };
        const open = (R: any): void => { c.panel(R, []).bar(new El(doc)); };
        const wait = (): void => { c.busy = true; open(round([1, 2])); c.get("refs"); c.busy = false; };
        wait();
        open(round([3]));
        open(round([1, 2]));
        expect(pressed).to.deep.equal([], "another one came: dropped");
        wait();
        open(round([1]));
        expect(pressed).to.deep.equal([], "nor for fewer of them");
        wait();
        open(round([1, 2]));
        expect(pressed).to.deep.equal([1]);
    });
    it("a press ends the wait of a library's index that could not be built (its lists are matched with it)", async () => {
        const { wvRefsIndexWait: w } = await import("../../src/modules/refs-index-wait");
        try {
            w.failed(Date.now());
            w.failed(Date.now());
            c.press = (): boolean => true;
            c.panel(round([1]), []).bar(new El(doc));
            expect(w.left(Date.now())).to.be.above(0, "only shown");
            c.get("refs");
            expect(w.left(Date.now())).to.equal(0);
        }
        finally { w.built(); }
    });
});
