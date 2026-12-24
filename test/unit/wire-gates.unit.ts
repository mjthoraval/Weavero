// Switch gating (DEC-42), in Node: the wiring table's `gate` keys against the feature
// registry and the prefs table, then the gate itself -- the real _wvWireMainWindow,
// _wvGateSync, _wvLibraryViewActivated and wvGateNote of modules/window-wiring.ts -- on a
// stand-in window and a stand-in plugin that records the methods the entries call. What a
// gated entry does on a live Zotero (its own wire and unwire): test/window-gate.spec.js.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
let wiring: any = null;
let registry: any = null;
let table: any = null;
const had = { Zotero: "Zotero" in G, Services: "Services" in G };

/** A feature's switch: its master, or the master of the feature it is part of. */
function switchOf(byId: Map<string, any>, f: any, seen = new Set<string>()): string | null {
    if (!f || seen.has(f.id)) return null;
    seen.add(f.id);
    if (f.master) return f.master;
    if (f.partOf) return switchOf(byId, byId.get(f.partOf), seen);
    return null;
}

describe("switch gating (DEC-42): the wiring table's gates", () => {
    before(async () => {
        if (!had.Zotero) G.Zotero = { debug() {} };
        if (!had.Services) G.Services = {};
        table = await import("../../src/modules/prefs-table");
        wiring = await import("../../src/modules/window-wiring");
        registry = await import("../../src/features");
    });

    after(() => {
        if (!had.Zotero) delete G.Zotero;
        if (!had.Services) delete G.Services;
    });

    it("every gate is a prefs-table switch, the registry's switch of a feature that claims the entry", () => {
        const feats: any[] = registry.WV_FEATURES;
        const byId = new Map(feats.map((f) => [f.id, f]));
        const bad: string[] = [];
        for (const e of wiring.WV_MAIN_WIRES) {
            if (e.gate === undefined) continue;
            if (typeof e.gate !== "string" || !table.WV_PREFS[e.gate]) { bad.push(e.id + ": gate " + e.gate + " is no prefs-table key"); continue; }
            if (table.WV_OLD_SECTION_KEYS.includes(e.gate)) bad.push(e.id + ": gate " + e.gate + " is a 1.3.x section switch, read by nothing");
            const owners = feats.filter((f) => (f.wiring || []).includes(e.id));
            const sw = new Set(owners.map((f) => switchOf(byId, f)));
            if (!owners.length) bad.push(e.id + ": gated, but no feature claims it");
            else if (sw.size !== 1 || !sw.has(e.gate)) bad.push(e.id + ": gate " + e.gate + ", the registry says " + [...sw].join(" / "));
        }
        expect(bad).to.deep.equal([]);
    });

    it("every gated entry declares its undo (an unwire): switched off, it must come off", () => {
        const bad = wiring.WV_MAIN_WIRES.filter((e: any) => e.gate && !(e.unwire === "auto" || typeof e.unwire === "function")).map((e: any) => e.id);
        expect(bad).to.deep.equal([]);
    });
});

describe("switch gating (DEC-42): the gate on a stand-in window", () => {
    const prefs = new Map<string, boolean>();
    let calls: string[] = [];
    let p: any = null;
    let win: any = null;
    const methods = () => Object.assign({}, ...[wiring.windowWiringMethods, table.prefsTableMethods].map((d: any) =>
        Object.fromEntries(Object.entries(d).map(([k, v]: [string, any]) => [k, v.value]))));
    // Called by name, with the window when the first argument is one.
    const called = (name: string) => calls.filter((c) => c === name).length;

    before(async () => {
        if (!had.Zotero) G.Zotero = { debug() {} };
        if (!had.Services) G.Services = {};
        table = table || await import("../../src/modules/prefs-table");
        wiring = wiring || await import("../../src/modules/window-wiring");
    });

    after(() => {
        if (!had.Zotero) delete G.Zotero;
        if (!had.Services) delete G.Services;
    });

    beforeEach(() => {
        calls = [];
        prefs.clear();
        const real = methods();
        const target: any = {
            _wvDestroyed: false,
            _wvInitTimes: null,
            _wvWireTag: () => "tag-1",
            _wvPref: (k: string) => (prefs.has(k) ? prefs.get(k) : true),
            _wvPrefGateKeys: real._wvPrefGateKeys,
            _wvWireMainWindow: real._wvWireMainWindow,
            _wvGateSync: real._wvGateSync,
            _wvGateOff: real._wvGateOff,
            _wvGateOpen: real._wvGateOpen,
            _wvLibraryViewActivated: real._wvLibraryViewActivated,
            _wvCollectionTreeShown: () => true,
            _wvWhenPaneViewsReady: () => { calls.push("_wvWhenPaneViewsReady"); },
        };
        p = new Proxy(target, {
            get(t, name) {
                if (name in t) return t[name];
                if (typeof name === "string" && name.startsWith("_")) return () => { calls.push(name); return undefined; };
                return undefined;
            },
        });
        const view = { loaded: true, _wvViewWireTag: "" };
        win = { closed: false, document: {}, ZoteroPane: { itemsView: {}, collectionsView: {}, libraryView: view }, setTimeout };
        G.Zotero = { debug() {}, getMainWindows: () => [win], Weavero: { plugin: p } };
    });

    it("a switch off: its entry is not wired, and is listed as off", () => {
        prefs.set("mergeNewestFirst", false);
        prefs.set("enablePeople", false);
        p._wvWireMainWindow(win, "init");
        expect(called("_wvMergeOrderWire"), "merge-newest wired").to.equal(0);
        expect(called("_wvPpTbWire"), "people-toolbar-button wired").to.equal(0);
        expect(called("_wvCfWire"), "coll-funnel (on) wired").to.equal(1);
        expect(called("_wvPpCmarkWire"), "people-cmark (the same switch) wired").to.equal(0);
        expect(p._wvGateOff(win)).to.deep.equal(["merge-newest", "people-cmark", "people-toolbar-button"]);
    });

    it("gateRedraw: run after a live switch-on wired the entry, never at a window's load", () => {
        p._wvWireMainWindow(win, "init");
        expect(called("_wvWireItemCountBreakdown"), "wired at load").to.equal(1);
        expect(called("_wvCountMessageRedraw"), "no redraw at load").to.equal(0);
        prefs.set("itemCountBreakdown", false);
        calls = [];
        p._wvGateSync(new Set(["itemCountBreakdown"]));
        expect(calls).to.deep.equal(["_wvUnwireItemCountBreakdown"]);
        prefs.set("itemCountBreakdown", true);
        calls = [];
        p._wvGateSync(new Set(["itemCountBreakdown"]));
        expect(calls).to.deep.equal(["_wvWireItemCountBreakdown", "_wvCountMessageRedraw"]);
    });

    it("every switch on: the table wires as it did before gating", () => {
        p._wvWireMainWindow(win, "init");
        expect(called("_wvMergeOrderWire")).to.equal(1);
        expect(called("_wvPpTbWire")).to.equal(1);
        expect(called("_wvCfWire")).to.equal(1);
        expect(p._wvGateOff(win)).to.deep.equal([]);
    });

    it("switched on later: wired at once; off again: its undo runs; another pref: nothing", () => {
        prefs.set("mergeNewestFirst", false);
        p._wvWireMainWindow(win, "init");
        calls = [];
        prefs.set("mergeNewestFirst", true);
        p._wvGateSync(new Set(["mergeNewestFirst"]));
        expect(calls).to.deep.equal(["_wvMergeOrderWire"]);
        expect(p._wvGateOff(win)).to.deep.equal([]);
        calls = [];
        prefs.set("mergeNewestFirst", false);
        p._wvGateSync(new Set(["mergeNewestFirst"]));
        expect(calls).to.deep.equal(["_wvMergeOrderUnwire"]);
        expect(p._wvGateOff(win)).to.deep.equal(["merge-newest"]);
        calls = [];
        p._wvGateSync(new Set(["mergeNewestFirst", "titleLines"]));
        p._wvGateSync(new Set(["titleLines"]));
        expect(calls, "no change of state, nothing done").to.deep.equal([]);
    });

    it("a window this instance never wired is left to its own wiring", () => {
        prefs.set("mergeNewestFirst", false);
        p._wvGateSync(new Set(["mergeNewestFirst"]));
        expect(calls).to.deep.equal([]);
        expect(p._wvGateOff(win)).to.equal(null);
    });

    it("a view behind another when the switch came on gets the entry when it is shown", () => {
        prefs.set("enablePeople", false);
        p._wvWireMainWindow(win, "init");
        calls = [];
        prefs.set("enablePeople", true);
        p._wvGateSync(new Set(["enablePeople"]));
        expect(calls).to.deep.equal(["_wvPpCmarkWire", "_wvPpTbWire"]);
        calls = [];
        const other = { loaded: true, _wvViewWireTag: "tag-1" };   // wired before, under this instance
        p._wvLibraryViewActivated(win, other);
        expect(called("_wvPpTbWire"), "the other view, once").to.equal(1);
        calls = [];
        p._wvLibraryViewActivated(win, other);
        expect(called("_wvPpTbWire"), "shown again: nothing owed").to.equal(0);
    });

    it("wvGateNote: one pass a task, with every key changed in it; other branches ignored", async () => {
        const seen: any[] = [];
        G.Zotero.Weavero.plugin = { _wvGateSync: (k: Set<string>) => seen.push([...k].sort()) };
        wiring.wvGateNote("extensions.zotero.weavero.mergeNewestFirst");
        wiring.wvGateNote("extensions.zotero.weavero.enablePeople");
        wiring.wvGateNote("extensions.zotero.other.thing");
        expect(seen, "nothing yet: a task later").to.deep.equal([]);
        await new Promise((r) => setTimeout(r, 5));
        expect(seen).to.deep.equal([["enablePeople", "mergeNewestFirst"]]);
        G.Zotero.Weavero.plugin = p;
    });

    it("_wvGateOpen reads the switch and its row's gates", () => {
        expect(p._wvGateOpen("merge-newest")).to.equal(true);
        prefs.set("mergeNewestFirst", false);
        expect(p._wvGateOpen("merge-newest")).to.equal(false);
        expect(p._wvGateOpen("styles"), "an ungated entry").to.equal(false);
    });
});
