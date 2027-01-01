// Node-tier unit tests for src/lib/tab-session.ts: Weavero's tab types and Zotero's
// session (MJT 2026-12-03, 29 tabs lost at a start on Zotero 11.0-beta.7). The
// in-Zotero guard is test/people-tab-session.spec.js.
import { expect } from "chai";
import { wvTabContentType, wvTabSessionHooksOn, wvTabSessionHooksOff, wvTabSessionHooksAre, WV_ONLY_TAB_TYPES, wvOnlyTabType, wvStoppedRestoreGap, wvMissingSavedTabs, wvTabSessionRestored, wvTabSessionListRan, wvTabSessionListWent, wvOtherPluginRestores, wvBootPaneStates, wvMayBeFirstWindow, wvSessionRestoreDone, wvRestoreBegin, wvRestoreEnd, wvRestoreRunning, WvSavedTab, wvTabSessionErrText, wvZoteroSession } from "../../src/lib/tab-session";

type Hook = (tab: unknown, i: number, ctx: unknown) => Promise<unknown>;
const fakeWin = (hooks: Record<string, Hook> = {}) => ({ Zotero_Tabs: { tabHooks: { restoreState: hooks } } });

describe("lib/tab-session — wvTabContentType()", () => {
    it("the type up to its first hyphen, as Zotero's parseTabType", () => {
        expect(wvTabContentType("reader-unloaded")).to.equal("reader");
        expect(wvTabContentType("library")).to.equal("library");
        expect(wvTabContentType("wvpeople")).to.equal("wvpeople");
        expect(wvTabContentType(undefined)).to.equal("");
    });
});

describe("lib/tab-session — the restoreState hooks", () => {
    it("one per Weavero tab type, answering an object Zotero can destructure", async () => {
        const w = fakeWin();
        expect(wvTabSessionHooksOn(w, "t1")).to.deep.equal([...WV_ONLY_TAB_TYPES]);
        for (const t of WV_ONLY_TAB_TYPES) {
            const h = w.Zotero_Tabs.tabHooks.restoreState[t];
            expect(h).to.be.a("function");
            // tabs.js restoreState: `let { itemID, id } = await restoreStateHook(tab, i, context)`
            const { itemID, id } = (await h({ type: t }, 1, {})) as { itemID: unknown; id?: unknown };
            expect(itemID).to.equal(null);
            expect(id).to.equal(undefined);
        }
        expect(wvTabSessionHooksAre(w)).to.equal(true);
    });
    it("idempotent for one instance, replaced for another", () => {
        const w = fakeWin();
        wvTabSessionHooksOn(w, "t1");
        const h1 = w.Zotero_Tabs.tabHooks.restoreState.wvpeople;
        wvTabSessionHooksOn(w, "t1");
        expect(w.Zotero_Tabs.tabHooks.restoreState.wvpeople).to.equal(h1);
        wvTabSessionHooksOn(w, "t2");
        expect(w.Zotero_Tabs.tabHooks.restoreState.wvpeople).to.not.equal(h1);
    });
    it("a hook that is not Weavero's is left alone, on and off", () => {
        const theirs: Hook = async () => ({ itemID: 1, id: "x" });
        const w = fakeWin({ wvpeople: theirs });
        expect(wvTabSessionHooksOn(w, "t1")).to.deep.equal(WV_ONLY_TAB_TYPES.filter((t) => t !== "wvpeople"));
        wvTabSessionHooksOff(w);
        expect(w.Zotero_Tabs.tabHooks.restoreState.wvpeople).to.equal(theirs);
    });
    it("given back: nothing of Weavero's left, Zotero's own hooks kept", () => {
        const lib: Hook = async () => ({ itemID: null, id: "a" });
        const w = fakeWin({ library: lib });
        wvTabSessionHooksOn(w, "t1");
        wvTabSessionHooksOff(w);
        expect(Object.keys(w.Zotero_Tabs.tabHooks.restoreState)).to.deep.equal(["library"]);
        expect(wvTabSessionHooksAre(w)).to.equal(false);
    });
    it("a called hook marks its window: Zotero's loop reached the record and goes on", async () => {
        const w = fakeWin(), other = fakeWin();
        wvTabSessionHooksOn(w, "t1");
        wvTabSessionHooksOn(other, "t1");
        expect(wvTabSessionRestored(w)).to.equal(false);
        await w.Zotero_Tabs.tabHooks.restoreState.wvpeople(pp, 1, {});
        expect(wvTabSessionRestored(w)).to.equal(true);
        expect(wvTabSessionRestored(other)).to.equal(false);
        expect(wvTabSessionRestored(null)).to.equal(false);
    });
    it("a type another plugin restores itself: its hook is there, and not Weavero's", () => {
        const w = fakeWin({ library: async () => ({}), theirtab: async () => ({ itemID: null }) });
        wvTabSessionHooksOn(w, "t1");
        expect(wvOtherPluginRestores(w, "theirtab")).to.equal(true);
        expect(wvOtherPluginRestores(w, "theirtab-unloaded")).to.equal(true, "read as Zotero's content type");
        expect(wvOtherPluginRestores(w, "nohook")).to.equal(false);
        expect(wvOtherPluginRestores(w, "wvpeople")).to.equal(false, "Weavero's own hook");
        expect(wvOtherPluginRestores(w, "library")).to.equal(false, "Zotero's own type");
        expect(wvOtherPluginRestores({}, "theirtab")).to.equal(false);
    });
    it("a saved list Weavero's own loop went through is remembered by the list itself", () => {
        const a = { type: "pane", tabs: [lib(), pp, rd(11)] }, b = { type: "pane", tabs: [lib(), pp, rd(11)] };
        expect(wvTabSessionListWent(a)).to.equal(false);
        wvTabSessionListRan(a.tabs);
        expect(wvTabSessionListWent(a)).to.equal(true);
        expect(wvTabSessionListWent(b)).to.equal(false, "another window's list, though equal");
        wvTabSessionListRan(undefined);
        for (const x of [null, undefined, {}, { tabs: 1 }]) expect(wvTabSessionListWent(x)).to.equal(false);
    });
    it("a window without the hook table is a no-op", () => {
        expect(wvTabSessionHooksOn({}, "t1")).to.deep.equal([]);
        expect(wvTabSessionHooksOn(null, "t1")).to.deep.equal([]);
        expect(() => wvTabSessionHooksOff({ Zotero_Tabs: {} })).to.not.throw();
    });
    it("undoClose: a hook per Weavero type opens the tab again; taken off, another plugin's left", async () => {
        const theirs = async () => true;
        const undo: Record<string, any> = { theirtab: theirs };
        const w = { Zotero_Tabs: { tabHooks: { restoreState: {}, undoClose: undo } } };
        const calls: unknown[] = [];
        wvTabSessionHooksOn(w, "t1");
        expect(Object.keys(undo), "nothing to reopen with: none").to.deep.equal(["theirtab"]);
        wvTabSessionHooksOn(w, "t1", async (win, index, type) => { calls.push([win === w, index, type]); return true; });
        expect(Object.keys(undo)).to.deep.equal(["theirtab", ...WV_ONLY_TAB_TYPES]);
        expect(await undo.wvpeople({}, 3)).to.equal(true);
        expect(calls).to.deep.equal([[true, 3, "wvpeople"]]);
        wvTabSessionHooksOn(w, "t2", async () => { throw new Error("x"); });
        expect(await undo.wvpeople({}, 3), "a reopen that throws").to.equal(false);
        wvTabSessionHooksOff(w);
        expect(undo).to.deep.equal({ theirtab: theirs });
    });
});

const lib = (extra: Partial<WvSavedTab> = {}): WvSavedTab => ({ type: "library", title: "My Library", ...extra });
const rd = (id: number, extra: Partial<WvSavedTab> = {}): WvSavedTab => ({ type: "reader", title: "R" + id, data: { itemID: id }, ...extra });
const nt = (id: number): WvSavedTab => ({ type: "note", title: "N" + id, data: { itemID: id } });
const pp: WvSavedTab = { type: "wvpeople", title: "People", data: { icon: "wvpeople" } };

describe("lib/tab-session — wvStoppedRestoreGap()", () => {
    // MJT's session of 2026-12-03 in short: [library, wvpeople, reader x25, library, note].
    it("Zotero's loop stopped at the People record: everything after it is put back, in order", () => {
        const saved = [lib({ pinned: true }), pp, rd(11), rd(12), rd(13), lib(), nt(20)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }]);
        expect(gap).to.not.equal(null);
        expect(gap!.at).to.equal(1);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([2, 3, 4, 5, 6]);
        expect(gap!.missing.map((m) => m.tab.type)).to.deep.equal(["reader", "reader", "reader", "library", "note"]);
    });
    it("live types are read as Zotero's content types (reader-unloaded is a reader)", () => {
        const saved = [lib(), rd(11), pp, rd(12)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader-unloaded", data: { itemID: 11 } }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([3]);
    });
    it("a tab before the stop that is not there was closed since: only those after it are missing", () => {
        const saved = [lib(), rd(11), rd(12), pp, rd(13), nt(20)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader-unloaded", data: { itemID: 12 } }]);
        expect(gap!.at).to.equal(3);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([4, 5]);
    });
    it("nothing to repair: no record Zotero could stop at", () => {
        expect(wvStoppedRestoreGap([lib(), rd(11)], [{ type: "library" }])).to.equal(null);
    });
    it("nothing to repair: the stopping record is the last one", () => {
        expect(wvStoppedRestoreGap([lib(), rd(11), pp], [{ type: "library" }, { type: "reader", data: { itemID: 11 } }])).to.equal(null);
    });
    // Zotero's loop past the record, and tabs closed since: the hook of Weavero's type was
    // called for the window (`reached`), or a reader after it is there as the restore makes
    // it ("reader-unloaded"; a reader the user opens is "reader", reader.js).
    it("left alone: the loop went past it, and the user closed the others", () => {
        const saved = [lib(), pp, rd(11), rd(12), nt(20)];
        expect(wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader", data: { itemID: 12 } }], true)).to.equal(null);
        expect(wvStoppedRestoreGap(saved, [{ type: "library" }], true)).to.equal(null, "all of them closed");
        expect(wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader-unloaded", data: { itemID: 12 } }])).to.equal(null, "no hook of ours: the restored tab says it");
    });
    it("the user opened one or two of the lost documents meanwhile: the others are put back", () => {
        const saved = [lib(), pp, rd(11), rd(12), rd(13), nt(20)];
        const one = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader", data: { itemID: 12 } }]);
        expect(one!.missing.map((m) => m.index)).to.deep.equal([2, 4, 5]);
        const two = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader-loading", data: { itemID: 13 } }, { type: "note", data: { itemID: 20 } }]);
        expect(two!.missing.map((m) => m.index)).to.deep.equal([2, 3]);
        const bg = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "note-unloaded", data: { itemID: 20 } }]);
        expect(bg!.missing.map((m) => m.index)).to.deep.equal([2, 3, 4], "a note opened in the background is note-unloaded (notes.js)");
        const short = wvStoppedRestoreGap([lib(), pp, rd(11), rd(12)], [{ type: "library" }, { type: "reader", data: { itemID: 12 } }]);
        expect(short!.missing.map((m) => m.index)).to.deep.equal([2], "one of only two");
    });
    it("a library tab the user opened meanwhile stands for a saved one: never a second", () => {
        const saved = [lib(), pp, rd(11), lib(), rd(12)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "library" }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([2, 4]);
    });
    it("an unrelated document opened meanwhile changes nothing", () => {
        const saved = [lib(), pp, rd(11), rd(12)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader", data: { itemID: 99 } }, { type: "note-unloaded", data: { itemID: 98 } }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([2, 3]);
    });
    it("nothing to repair: every record is there", () => {
        const saved = [lib(), pp, rd(11), nt(20)];
        const live = [{ type: "library" }, { type: "reader", data: { itemID: 11 } }, { type: "note", data: { itemID: 20 } }];
        expect(wvStoppedRestoreGap(saved, live)).to.equal(null);
        expect(wvStoppedRestoreGap(saved, [...live].reverse())).to.equal(null, "in any order");
    });
    it("a document saved before and after the stop: the restored copy before it is no sign", () => {
        const saved = [lib(), rd(11), pp, rd(11), rd(12)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader", data: { itemID: 11 } }, { type: "reader-unloaded", data: { itemID: 11 } }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([4], "the user opened the second copy: only the other is missing");
    });
    it("what is missing now, the repair's own tabs counted (no tab put back twice)", () => {
        const saved = [lib(), pp, rd(11), rd(11), rd(12)];
        expect(wvMissingSavedTabs(saved, [{ type: "library" }, { type: "reader-unloaded", data: { itemID: 11 } }], 1).map((m) => m.index)).to.deep.equal([3, 4]);
        expect(wvMissingSavedTabs(saved, [{ type: "library" }], 1).map((m) => m.index)).to.deep.equal([2, 3, 4]);
    });
    it("a document open twice counts twice: the copy before the stop takes the live tab", () => {
        const saved = [lib(), rd(11), pp, rd(11)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader", data: { itemID: 11 } }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([3]);
    });
    it("Weavero's records after the stop are never put back by Zotero's hooks", () => {
        const saved = [lib(), pp, rd(11), { ...pp }, nt(20)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([2, 4]);
    });
    // Another plugin's tab with a restoreState hook: Zotero's loop goes past it, and Weavero's
    // hook is never called (its People tab is not in the list). A loaded note is there as the
    // restore left it.
    it("left alone: another plugin restores its own tab type, and a document after it is there", () => {
        const other: WvSavedTab = { type: "theirtab", title: "T" };
        const theirs = (t: unknown) => t === "theirtab";
        const saved = [lib(), other, nt(20), nt(21)];
        const live = [{ type: "library" }, { type: "note", data: { itemID: 20 } }];
        expect(wvStoppedRestoreGap(saved, live, false, theirs)).to.equal(null, "the user closed the other note");
        expect(wvStoppedRestoreGap(saved, live, false, () => false)!.missing.map((m) => m.index)).to.deep.equal([3], "no hook for it: Zotero's loop stopped there");
    });
    it("another plugin's hook came too late (nothing after its tab is there): put back", () => {
        const other: WvSavedTab = { type: "theirtab", title: "T" };
        const gap = wvStoppedRestoreGap([lib(), other, nt(20), lib(), rd(11)], [{ type: "library" }, { type: "library" }], false, () => true);
        expect(gap!.at).to.equal(1);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([2, 4], "a library tab is no sign");
    });
    it("past another plugin's tab, stopped at the People tab further on", () => {
        const other: WvSavedTab = { type: "theirtab", title: "T" };
        const saved = [lib(), other, rd(11), pp, rd(12)];
        const gap = wvStoppedRestoreGap(saved, [{ type: "library" }, { type: "reader", data: { itemID: 11 } }], false, (t) => t === "theirtab");
        expect(gap!.at).to.equal(3);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([4]);
    });
    it("empty or odd input", () => {
        expect(wvStoppedRestoreGap([], [])).to.equal(null);
        expect(wvStoppedRestoreGap([pp], [])).to.equal(null);
    });
    it("another plugin's tab about the same item is not the document's own tab", () => {
        const gap = wvStoppedRestoreGap([lib(), pp, rd(11)], [{ type: "library" }, { type: "theirtab", data: { itemID: 11 } }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([2]);
    });
    it("a saved reader record without data stops nothing", () => {
        const gap = wvStoppedRestoreGap([lib(), pp, { type: "reader", title: "R" }, rd(12)], [{ type: "library" }]);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([2, 3]);
    });
    it("a document BEFORE another plugin's tab is no sign that the loop went past it", () => {
        const other: WvSavedTab = { type: "theirtab", title: "T" };
        const gap = wvStoppedRestoreGap([lib(), rd(11), other, rd(12)], [{ type: "library" }, { type: "reader", data: { itemID: 11 } }], false, () => true);
        expect(gap!.at).to.equal(2);
        expect(gap!.missing.map((m) => m.index)).to.deep.equal([3]);
    });
});

describe("lib/tab-session — wvBootPaneStates()", () => {
    it("the main-window states, each with its object and a copy of its tabs", () => {
        const a = { type: "pane", tabs: [lib(), pp, rd(11)] };
        const r = { type: "reader", itemID: 5 };
        const b = { type: "pane", tabs: [lib()] };
        const out = wvBootPaneStates([a, r, b, null]);
        expect(out.map((s) => s.ref)).to.deep.equal([a, b]);
        expect(out[0].tabs).to.deep.equal(a.tabs);
        expect(out[0].tabs).to.not.equal(a.tabs);
        a.tabs.length = 1;
        expect(out[0].tabs.length).to.equal(3, "a later change to Zotero's state leaves the copy");
    });
    it("no list, no states", () => {
        expect(wvBootPaneStates(undefined)).to.deep.equal([]);
        expect(wvBootPaneStates({})).to.deep.equal([]);
    });
});

describe("lib/tab-session — wvMayBeFirstWindow()", () => {
    it("no arguments, or the command line's: the start's first window may be it", () => {
        expect(wvMayBeFirstWindow(null)).to.equal(true);
        expect(wvMayBeFirstWindow({})).to.equal(true);
        expect(wvMayBeFirstWindow({ length: 0 })).to.equal(true);
    });
    it("a window Zotero opened for something else is not", () => {
        for (const k of ["sessionState", "libraryTabState", "readerTabState", "noteTabState", "movedTab", "windowSettings"]) {
            expect(wvMayBeFirstWindow({ [k]: {} }), k).to.equal(false);
        }
    });
});

// The Researchers tab comes back once Zotero has put every saved tab back (people.ts
// _wvPeopleStartReady; MJT 2026-12-03, "The Researcher tab took a long time to appear").
describe("lib/tab-session — wvSessionRestoreDone()", () => {
    const cases: Array<[string, unknown, boolean]> = [
        ["no Zotero.Session (Zotero 9/10)", null, false],
        ["a Session without the list", {}, false],
        ["the list is not a function", { getPendingPaneStates: [] }, false],
        ["a window still to restore", { getPendingPaneStates: () => [{ type: "pane" }] }, false],
        ["none left", { getPendingPaneStates: () => [] }, true],
        ["not a list", { getPendingPaneStates: () => undefined }, false],
        ["it throws", { getPendingPaneStates: () => { throw new Error("x"); } }, false],
    ];
    for (const [name, S, want] of cases) {
        it(name, () => { expect(wvSessionRestoreDone(S as Parameters<typeof wvSessionRestoreDone>[0])).to.equal(want); });
    }
});

describe("lib/tab-session — the restoreState calls that run in a window", () => {
    it("none, one, two at once: over with the last one's end", () => {
        const w = {}, other = {};
        expect(wvRestoreRunning(w)).to.equal(false);
        wvRestoreBegin(w);
        wvRestoreBegin(w);
        expect(wvRestoreRunning(w)).to.equal(true);
        expect(wvRestoreRunning(other)).to.equal(false);
        wvRestoreEnd(w);
        expect(wvRestoreRunning(w)).to.equal(true);
        wvRestoreEnd(w);
        expect(wvRestoreRunning(w)).to.equal(false);
    });
    it("a call that throws ends too; an End too many is nothing", async () => {
        const w = {};
        const call = async () => { wvRestoreBegin(w); try { throw new Error("x"); } finally { wvRestoreEnd(w); } };
        await call().catch(() => {});
        expect(wvRestoreRunning(w)).to.equal(false);
        wvRestoreEnd(w);
        wvRestoreBegin(w);
        expect(wvRestoreRunning(w)).to.equal(true);
        wvRestoreEnd(w);
    });
    it("no window: nothing", () => {
        wvRestoreBegin(null);
        wvRestoreEnd(undefined);
        expect(wvRestoreRunning(null)).to.equal(false);
    });
});

describe("lib/tab-session — Weavero's own tab types", () => {
    it("known loaded or not; Zotero's are none of them", () => {
        for (const t of ["wvpeople", "wvsuggested", "wvlibover"]) for (const x of [t, t + "-unloaded", t + "-loading"]) expect(wvOnlyTabType(x), x).to.equal(true);
        for (const x of ["library", "reader", "reader-unloaded", "note", "", null, undefined]) expect(wvOnlyTabType(x), String(x)).to.equal(false);
    });
});

describe("lib/tab-session — small values", () => {
    it("an error's text for the trace", () => {
        expect(["x", new Error("full"), { message: 5 }, null].map(wvTabSessionErrText)).to.deep.equal(["x", "full", "error", "error"]);
    });
    it("Zotero.Session, or null", () => {
        const g = globalThis as { Zotero?: unknown }, was = g.Zotero, S = {};
        try {
            g.Zotero = { Session: S };
            expect(wvZoteroSession()).to.equal(S);
            g.Zotero = {};
            expect(wvZoteroSession()).to.equal(null);
        }
        finally { if (was === undefined) delete g.Zotero; else g.Zotero = was; }
    });
});
