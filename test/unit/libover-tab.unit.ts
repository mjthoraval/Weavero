// Node-tier tests of the Library Overview tab (src/modules/libover.ts): its record, what it is brought back on, when it waits for the Suggested
// tab, its switch. Zotero's tab list, its libraries and the disk are stand-ins; in Zotero: test/libover.spec.js.
import { expect } from "chai";
import { libOverMethods, WV_LO_TAB_TYPE, wvLoIconBody } from "../../src/modules/libover";
import type { WvLoPage, WvLoSaved, WvLoScope } from "../../src/lib/libover-types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const NAMES = ["Zotero", "Services", "IOUtils", "PathUtils", "Components"], FILE = "/data/weavero/libover-tabs.json";

class El {
    children: El[] = []; dataset: Record<string, string> = {}; style: any = { setProperty: () => {} }; id = ""; className = ""; title = ""; parentNode: El | null = null; attrs = new Map<string, string>();
    private text = "";
    constructor(public ownerDocument: any, public localName: string) {}
    get textContent(): string { return this.text + this.children.map((c) => c.textContent).join(""); }
    set textContent(t: string) { this.text = t; this.children = []; }
    appendChild(e: El): El { e.remove(); this.children.push(e); e.parentNode = this; return e; }
    append(...of: El[]): void { for (const e of of) this.appendChild(e); }
    remove(): void { const p = this.parentNode; if (p) p.children = p.children.filter((x) => x !== this); this.parentNode = null; }
    setAttribute(k: string, v: string): void { this.attrs.set(k, v); }
    addEventListener(): void {}
    querySelector(): null { return null; }
    querySelectorAll(): El[] { return []; }
    contains(): boolean { return false; }
    toggleAttribute(k: string, on: boolean): void { if (on) this.attrs.set(k, ""); else this.attrs.delete(k); }
    insertBefore(e: El): El { return this.appendChild(e); }
    find(id: string): El | null { return this.id === id ? this : this.children.reduce((r: El | null, c) => r || c.find(id), null); }
}
interface Win { document: any; closed: boolean; Zotero_Tabs: any; ZoteroPane: any }
/** A window with `items` open beside its library, by the item's number. */
function windowOf(items: number[], selected = 1): Win {
    const doc: any = {}, root = new El(doc, "window"), w: any = { document: doc, closed: false, ResizeObserver: class { observe(): void {} disconnect(): void {} }, ZoteroPane: { getSelectedLibraryIDs: () => [selected] } };
    Object.assign(doc, { documentElement: root, head: root, defaultView: w, getElementById: (id: string) => root.find(id), createElementNS: (_ns: string, n: string) => new El(doc, n) });
    let made = 0;
    w.Zotero_Tabs = {
        _tabs: [{ id: "zotero-pane", type: "library" }, ...items.map((itemID) => ({ id: "t" + itemID, type: "reader-unloaded", data: { itemID } }))], selectedID: "zotero-pane",
        add(o: any) { const id = "new" + ++made, container = new El(doc, "vbox"); this._tabs.splice(o.index === undefined ? this._tabs.length : o.index, 0, { id, type: o.type, title: o.title }); return { id, container }; },
        close(id: string) { this._tabs = this._tabs.filter((t: any) => t.id !== id); if (this.selectedID === id) this.selectedID = "zotero-pane"; },
        select(id: string) { this.selectedID = id; }, move() {},
    };
    return w;
}
const kinds = (w: Win): string[] => w.Zotero_Tabs._tabs.map((t: any) => String(t.type).split("-")[0]);

describe("libover — the tab, its record and its return", function () {
    this.timeout(20000);
    const had: Record<string, unknown> = {};
    let P: any, wins: Win[], disk: Map<string, string>, colls: Set<string>, libs: Set<number>, on: boolean, suggested: { reading: boolean; pending: unknown[] };
    const view = (w: Win): WvLoPage => P._wvLoViewOf(w), at = (w: Win): number => kinds(w).indexOf(WV_LO_TAB_TYPE);
    const later = async (f: () => boolean, ms = 3000): Promise<boolean> => { for (let i = 0; i < ms / 10 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); return f(); };
    const recorded = (): any => JSON.parse(disk.get(FILE) || "null");
    /** The plugin stopped, then started, its record on the disk between the two. */
    const restart = async (): Promise<void> => { P._wvLoDestroy(); await later(() => disk.has(FILE)); P._wvLoInit(); };

    before(() => { for (const k of NAMES) had[k] = G[k]; });
    after(() => { for (const k of NAMES) if (had[k] === undefined) delete G[k]; else G[k] = had[k]; });
    beforeEach(() => {
        disk = new Map(); colls = new Set(["1/AAAA1111", "2/BBBB2222"]); libs = new Set([1, 2]); on = true; wins = [windowOf([11, 12, 13])]; suggested = { reading: false, pending: [] };
        P = Object.create({}, libOverMethods as any);
        Object.assign(P, {
            _wvPref: () => on, _wvWireTag: () => "t", _wvPeopleIpMenuBtn() {}, _wvBlEnsureFtl() {}, _wvPeopleOn: () => true, _wvPeoplePaneOff() {}, _wvPeoplePaneMark() {}, _wvPeopleStartReady: () => true, _wvPeopleTabsPending: () => [],
            _wvPeopleTabFiltered: () => true, _wvPeopleSplitBack() {}, _wvSgOn: () => true, _wvSgReading: () => suggested.reading, _wvSgPending: () => suggested.pending,
            // The page in front waits for its libraries: what it counts is libover-count.unit.ts's.
            _wvPeopleLoad: () => new Promise(() => {}),
        });
        G.Services = { startup: { shuttingDown: false } };
        G.Components = { utils: { isDeadWrapper: () => false } };
        G.PathUtils = { join: (...x: string[]) => x.join("/"), parent: (p: string) => p.slice(0, p.lastIndexOf("/")), filename: (p: string) => p.slice(p.lastIndexOf("/") + 1) };
        G.IOUtils = { makeDirectory: () => Promise.resolve(), exists: (p: string) => Promise.resolve(disk.has(p)), writeUTF8: (p: string, s: string) => { disk.set(p, s); return Promise.resolve(s.length); }, readUTF8: (p: string) => Promise.resolve(disk.get(p)) };
        const lib = (id: number): any => (libs.has(id) ? { libraryID: id, name: "Library " + id, libraryType: id === 1 ? "user" : "group" } : false);
        G.Zotero = {
            Weavero: { plugin: P }, DataDirectory: { dir: "/data" }, debug() {}, logError(e: unknown) { throw e; }, uiReadyPromise: Promise.resolve(), getMainWindows: () => wins, getMainWindow: () => wins[0],
            File: { getContentsAsync: (p: string) => Promise.resolve(disk.get(p)) },
            Prefs: { registerObserver: () => ({}), unregisterObserver() {}, get: () => true }, Notifier: { registerObserver: () => "o", unregisterObserver() {} },
            Libraries: { userLibraryID: 1, get: lib, getAll: () => Array.from(libs, lib) }, Collections: { getByLibraryAndKey: (l: number, k: string) => (colls.has(l + "/" + k) ? { id: 5, key: k, name: "Drops" } : false) },
            Items: { getLibraryAndKeyFromID: (id: number) => ({ libraryID: 1, key: "K" + id }) },
        };
        P._wvLoInit();
    });
    afterEach(() => { P._wvLoDestroy(); });

    const drops: WvLoScope = { lib: 1, coll: "AAAA1111", sub: true };
    const chosen = (): WvLoSaved => { const s = view(wins[0]).saved(); return { ...s, st: { ...s.st, q: "splash" } }; };

    it("one per window: opened again, it goes to the new scope; the next one looks as the last did", () => {
        P._wvLoOpen(wins[0], { scope: drops });
        P._wvLoOpen(wins[0], { scope: { lib: 2 } });
        expect(kinds(wins[0]).filter((t) => t === WV_LO_TAB_TYPE)).to.have.length(1);
        expect(view(wins[0]).scope).to.deep.equal({ lib: 2 });
        view(wins[0]).relook({ layout: "above" });
        P._wvLoClose(wins[0]);
        expect(view(wins[0])).to.equal(null);
        P._wvLoOpen(wins[0], { scope: drops });
        expect(view(wins[0]).look.layout).to.equal("above");
    });

    it("the only tab of its window: closed, the window stays, on a library tab opened as Zotero opens one", () => {
        const Z = wins[0].Zotero_Tabs, first = Z.close;
        G.Zotero.Prefs.setForWindow = () => {};
        // Zotero 11's: a window whose last tab goes is closed (tabs.js close).
        Z.close = function (id: string, o: any = {}) { first.call(this, id); if (!this._tabs.length) this.selectedID = ""; if (!o.skipWindowClose && !this._tabs.length) wins[0].closed = true; };
        Z.selectLibraryTab = function () { let t = this._tabs.find((x: any) => x.type.startsWith("library")); if (!t) this._tabs.push(t = { id: "lib2", type: "library-unloaded" }); this.selectedID = t.id; };
        P._wvLoOpen(wins[0], { scope: drops });
        for (const t of Z._tabs.slice()) if (t.type !== WV_LO_TAB_TYPE) Z.close(t.id);
        expect(kinds(wins[0])).to.deep.equal([WV_LO_TAB_TYPE]);
        P._wvLoClose(wins[0]);
        expect([wins[0].closed, kinds(wins[0]), Z.selectedID, view(wins[0])]).to.deep.equal([false, ["library"], "lib2", null]);
        // Beside another tab none is opened.
        Z._tabs = [{ id: "t11", type: "reader-unloaded", data: { itemID: 11 } }];
        P._wvLoOpen(wins[0], { scope: drops });
        P._wvLoClose(wins[0]);
        expect(kinds(wins[0])).to.deep.equal(["reader"]);
    });

    it("stopped and started: back at its place, in front, on what it showed", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: drops, index: 2 });
        const st = chosen();
        P._wvLoClose(wins[0]);
        P._wvLoOpen(wins[0], { st, index: 2 });
        await restart();
        expect(recorded().tabs.map((t: any) => [t.i, t.sel, t.st.scope])).to.deep.equal([[2, true, drops]]);
        expect(await later(() => !!view(wins[0])), "back").to.equal(true);
        expect([at(wins[0]), wins[0].Zotero_Tabs.selectedID.startsWith("new"), view(wins[0]).scope, view(wins[0]).saved().st.q]).to.deep.equal([2, true, drops, "splash"]);
    });

    it("its record held by another program for a moment at the start: read at a second try, and back", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: drops });
        P._wvLoDestroy();
        await later(() => disk.has(FILE));
        const read = G.Zotero.File.getContentsAsync;
        let tries = 0;
        G.Zotero.File.getContentsAsync = (p: string) => (++tries === 1 ? Promise.reject(new Error("held")) : read(p));
        P._wvLoInit();
        expect(await later(() => !!view(wins[0])), "back").to.equal(true);
        expect([tries, view(wins[0]).scope]).to.deep.equal([2, drops]);
    });

    it("to the window that holds what its window held, and to no other", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: drops });
        P._wvLoDestroy();
        await later(() => disk.has(FILE));
        const [first] = wins, other = windowOf([21, 22, 23]);
        wins = [other];
        P._wvLoInit();
        await later(() => false, 100);
        expect(view(other)).to.equal(null);
        wins = [other, first];
        P._wvLoRestoreSoon(0);
        expect(await later(() => !!view(first))).to.equal(true);
        expect(view(other)).to.equal(null);
    });

    it("after the Suggested tab: while its file is read, and while it is to come to the same window", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: drops });
        suggested.reading = true;
        await restart();
        await later(() => false, 150);
        expect(view(wins[0]), "its file is being read").to.equal(null);
        suggested = { reading: false, pending: [{ w: ["lib", "reader:1/K11", "reader:1/K12", "reader:1/K13"] }] };
        await later(() => false, 700);
        expect(view(wins[0]), "it is still to come").to.equal(null);
        suggested.pending = [{ w: ["lib", "reader:1/K98", "reader:1/K99"] }];
        expect(await later(() => !!view(wins[0])), "one of another window is not waited for").to.equal(true);
    });

    it("opened before Zotero has told that the last one was closed: the page there was is stopped", () => {
        P._wvLoOpen(wins[0], { scope: drops });
        const was = view(wins[0]), tabs = wins[0].Zotero_Tabs;
        let stops = 0;
        const stop = was.stop.bind(was);
        was.stop = () => { stops++; stop(); };
        tabs.close(tabs._tabs[at(wins[0])].id);
        P._wvLoOpen(wins[0], { scope: { lib: 2 } });
        expect(stops).to.equal(1);
        expect(view(wins[0])).to.not.equal(was);
        expect(view(wins[0]).scope).to.deep.equal({ lib: 2 });
    });
    it("a collection gone since: its library; a library gone: nothing comes back, and nothing is kept of it", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: { lib: 2, coll: "BBBB2222", sub: false } });
        colls.delete("2/BBBB2222");
        await restart();
        expect(await later(() => !!view(wins[0]))).to.equal(true);
        expect(view(wins[0]).scope).to.deep.equal({ lib: 2 });
        libs.delete(2);
        disk.delete(FILE);
        await restart();
        await later(() => false, 200);
        expect(view(wins[0])).to.equal(null);
        expect(P._wvLoPending()).to.deep.equal([]);
    });

    it("from File: the library selected; a tab on it, on a collection of it or on all of them stays", () => {
        P._wvLoOpenFile(wins[0]);
        expect(view(wins[0]).scope).to.deep.equal({ lib: 1 });
        for (const scope of [drops, { lib: 0 }]) {
            view(wins[0]).rebase(scope);
            P._wvLoOpenFile(wins[0]);
            expect(view(wins[0]).scope).to.deep.equal(scope);
        }
        view(wins[0]).rebase({ lib: 2 });
        P._wvLoOpenFile(wins[0]);
        expect(view(wins[0]).scope, "another library").to.deep.equal({ lib: 1 });
    });

    it("switched off: closed, none recorded, not opened", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: drops });
        on = false;
        P._wvLoApply();
        expect(at(wins[0])).to.equal(-1);
        expect(P._wvLoOpen(wins[0], { scope: drops })).to.equal(null);
        expect(await later(() => disk.has(FILE))).to.equal(true);
        expect(recorded().tabs).to.deep.equal([]);
        on = true;
        await restart();
        await later(() => false, 100);
        expect(view(wins[0])).to.equal(null);
    });

    it("one of two windows closed: its page is stopped at once, and the record has the other's alone", async () => {
        await later(() => false, 50);
        const other = windowOf([21, 22, 23]);
        wins.push(other);
        P._wvLoOpen(wins[0], { scope: drops });
        P._wvLoOpen(other, { scope: { lib: 2 } });
        const was = view(other), stop = was.stop.bind(was);
        let stops = 0;
        was.stop = () => { stops++; stop(); };
        // As Zotero 11 tells it: neither closed yet, nor out of the list.
        P._wvLoWindowClosed(other);
        expect([stops, view(other), view(wins[0]).scope]).to.deep.equal([1, null, drops]);
        P._wvLoRestoreSoon(0);
        expect(await later(() => recorded()?.tabs.length === 1)).to.equal(true);
        expect(recorded().tabs[0].st.scope).to.deep.equal(drops);
        expect(view(other), "not back in it").to.equal(null);
    });

    it("the last window closed: its tab stays in the record, however long Zotero goes on, and comes back in the next window that holds the same", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: drops, index: 2 });
        const now = Date.now;
        try {
            P._wvLoWindowClosed(wins[0]);
            expect(view(wins[0])).to.equal(null);
            P._wvLoRestoreSoon(0);
            wins[0].closed = true;
            wins = [];
            expect(await later(() => disk.has(FILE))).to.equal(true);
            Date.now = () => now() + 3600000;
            P._wvLoPersist();
            await later(() => false, 50);
            expect(recorded().tabs.map((t: any) => [t.i, t.sel, t.st.scope])).to.deep.equal([[2, true, drops]]);
            const next = windowOf([11, 12, 13]);
            wins = [next];
            P._wvLoRestoreSoon(0);
            expect(await later(() => !!view(next)), "back").to.equal(true);
            expect([at(next), view(next).scope, P._wvLoPending()]).to.deep.equal([2, drops, []]);
        }
        finally { Date.now = now; }
    });

    it("the last window closed before a tab recorded at the last quit was back: still recorded", async () => {
        await later(() => false, 50);
        P._wvLoOpen(wins[0], { scope: drops });
        P._wvLoDestroy();
        await later(() => disk.has(FILE));
        const other = windowOf([21, 22, 23]), now = Date.now;
        wins = [other];
        P._wvLoInit();
        await later(() => false, 100);
        try {
            P._wvLoWindowClosed(other);
            wins = [];
            Date.now = () => now() + 3600000;
            expect(P._wvLoPending().map((r: any) => r.st.scope)).to.deep.equal([drops]);
        }
        finally { Date.now = now; }
    });

    it("the icon stands on whole pixels", () => {
        const n = (wvLoIconBody("x").match(/ d="([^"]+)"/) as RegExpMatchArray)[1].match(/[\d.]+/g) as string[];
        expect(n.every((x) => Number.isInteger(Number(x)) && Number(x) >= 0 && Number(x) <= 16)).to.equal(true);
    });
});
