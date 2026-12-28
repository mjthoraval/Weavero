// Node-tier unit tests for src/lib/windows.ts wvLastMainWindow, wvWindowDocs: a window that waits to be closed (a dialog
// is open on it) is no other main window (review j7-rest 2, 2026-12-24). In Zotero: test/window-save-close-kept.spec.js.
import { expect } from "chai";
import { wvLastMainWindow, wvMainWindowOpened, wvWindowDocs, wvAdvSearchGeometry, wvAdvSearchWindowArgs, wvFirstDocTab, wvFirstMovableIndex, wvGeomToPane, wvIsFixedLibraryTab, wvIsLibraryTabID, wvItemsTreeEl, wvItemsTreeEls, wvLibraryViewHooks, wvLibraryViews, wvOpenLibraryView, wvPaneOpenSettingNames, wvPaneSizesRead, wvPaneSizesWrite, wvPlanWindowTransfer, wvStoredFromSaved, wvTransferItemIDs, wvViewEl, wvViewEls, wvWinType, wvWindowArgs } from "../../src/lib/windows";

describe("lib/windows -- the last main window", () => {
    const g = globalThis as { Zotero?: unknown };
    const was = g.Zotero;
    after(() => { g.Zotero = was; });
    const of = (...wins: object[]) => { g.Zotero = { getMainWindows: () => wins }; return wins; };

    it("one alone is the last; with another it is not", () => {
        const [a] = of({});
        expect(wvLastMainWindow(a)).to.equal(true);
        of(a, {});
        expect(wvLastMainWindow(a)).to.equal(false);
    });
    it("the other one is on its way out, saved, put away or closed: this one is the last", () => {
        for (const o of [{ _wvSavedParkClose: true }, { _wvNoClosedPush: true }, { closed: true }]) {
            const [a] = of({}, o);
            expect(wvLastMainWindow(a), JSON.stringify(o)).to.equal(true);
        }
    });
    it("no main window: one is opened for two callers, and both get it", async () => {
        let w: object | null = null, opened = 0;
        g.Zotero = { getMainWindow: () => w, openMainWindow: () => { opened++; setTimeout(() => { w = { ZoteroPane: { itemsView: {} } }; }, 5); } };
        const got = await Promise.all([wvMainWindowOpened(), wvMainWindowOpened()]);
        expect([opened, got[0] === w, got[1] === w]).to.deep.equal([1, true, true]);
    });
    it("no main window, and the opening throws: null at once, and the next call opens one", async () => {
        let w: object | null = null, opened = 0;
        g.Zotero = { getMainWindow: () => w, logError() {}, openMainWindow: () => { if (++opened === 1) throw new Error("refused"); w = { ZoteroPane: { itemsView: {} } }; } };
        expect(await wvMainWindowOpened()).to.equal(null);
        expect([await wvMainWindowOpened() === w, opened]).to.deep.equal([true, 2]);
    });
    it("a window's documents: a main window's tabs without the library's, a reader window's", () => {
        expect([...wvWindowDocs({ Zotero_Tabs: { _tabs: [{ id: "zotero-pane", type: "library" }, { id: "t1", type: "reader", data: { itemID: 5 } }, { id: "t2", type: "x" }] } })]).to.deep.equal([5, "t2"]);
        expect([...wvWindowDocs({ _wvWT: { tabs: [{ id: "w1", itemID: 7 }] } })]).to.deep.equal([7]);
        expect(wvWindowDocs(null).size).to.equal(0);
    });
    it("windows.json as Zotero's windows: what is open is not opened twice, a gone item is left out, the focused window comes last", () => {
        const doc = { focused: { kind: "reader", itemID: 21 }, windows: [
            { kind: "main-anchor", wvMainState: { collection: "C3" }, tabs: [{ type: "library", data: {} }, { type: "reader", selected: true, data: { itemID: 11 } }, { type: "reader", data: { itemID: 12 } }] },
            { kind: "reader", nativeItemID: 21, nativePinned: true, extras: [{ itemID: 22, grp: "g1" }], order: [22, 21], activeIndex: 1 },
            { kind: "main-dev", wvMainState: { collection: "C7", pinnedPane: "" }, tabs: [{ type: "library", title: "L", selected: true }, { type: "reader-unloaded", title: "B", data: { itemID: 13 } }, { type: "reader", data: { itemID: 99 } }, { type: "reader", title: "A", data: { itemID: 11 } }] },
            { kind: "reader-orphan", tabs: [{ itemID: 99 }] },
        ] };
        expect(wvTransferItemIDs(doc)).to.deep.equal([11, 12, 21, 22, 13, 99]);
        const plan = (spare: number) => wvPlanWindowTransfer(doc, new Map([[11, 1]]), (id) => (id === 99 ? null : id === 22 ? "note" : "reader"), { newId: () => "n1", spare });
        const p = plan(0);
        expect(p.first.tabs, "11 is open: its slot stays, empty").to.deep.equal([doc.windows[0].tabs![0], {}, doc.windows[0].tabs![2]]);
        expect([p.first.selectID, p.first.collection, p.focusFirst, p.pins]).to.deep.equal([11, "C3", false, [21]]);
        const mainTabs = [
            { type: "library", title: "L", data: { state: { collections: ["C7"], focusedCollection: "C7" } }, selected: true },
            { type: "reader", title: "B", data: { itemID: 13 } },
            { type: "reader", title: "A", data: { itemID: 11 } },
        ];
        const readerTabs = [{ type: "note", title: "", data: { itemID: 22, wvGroupId: "g1" }, selected: true }, { type: "reader", title: "", data: { itemID: 21 } }];
        expect(p.windows.map((w) => w.tabs)).to.deep.equal([mainTabs, readerTabs]);
        expect(p.windows[0].settings.prefs, "\"\": no pin, said").to.deep.equal({ pinnedPane: "" });
        const f = plan(1);
        expect([f.windows.length, f.fills.length], "one window Zotero reopened itself is filled").to.deep.equal([1, 1]);
        expect(f.fills[0].tabs).to.deep.equal(mainTabs);
        expect([f.fills[0].selectID, f.fills[0].collection]).to.deep.equal([null, "C7"]);
    });
    it("a window's geometry: its state, a left screen's place kept, a minimized window's left out", () => {
        expect(wvGeomToPane(null)).to.equal(undefined);
        expect(wvGeomToPane({ st: 1, x: -1900, y: 20, w: 1000, h: 700 })).to.deep.equal({ sizemode: "maximized", screenX: -1900, screenY: 20, width: 1000, height: 700 });
        expect(wvGeomToPane({ st: 4 })).to.deep.equal({ sizemode: "fullscreen" });
        expect(wvGeomToPane({ st: 2, x: -32000, y: -32000, w: 160, h: 28 })).to.deep.equal({ sizemode: "normal" });
    });
    it("a saved window: the user's name is its title, its own colour only when its record has none", () => {
        const tabs = [{ type: "library" }];
        expect(wvStoredFromSaved({ kind: "main", tabs, geom: 1, named: true, name: "Reading", glyph: 4, wvMainState: { collection: "C1" } }))
            .to.deep.equal({ kind: "main-dev", tabs, geom: 1, wvMainState: { collection: "C1", title: "Reading", glyph: 4 } });
        expect(wvStoredFromSaved({ kind: "main", name: "Window 2", glyph: 4, wvMainState: { glyph: 2 } }).wvMainState).to.deep.equal({ glyph: 2 });
        expect(wvStoredFromSaved({ kind: "reader", geom: 1, tabs: [{ itemID: 5, title: "P" }, null, {}] }))
            .to.deep.equal({ kind: "reader-orphan", tabs: [{ itemID: 5 }], activeIndex: 0, geom: 1, wvMainState: {} });
    });
    it("an older Zotero: one fixed library tab", () => {
        g.Zotero = { getMainWindows: () => [] };
        expect(["zotero-pane", "t1", null].map(wvIsLibraryTabID)).to.deep.equal([true, false, false]);
        expect([wvIsFixedLibraryTab("zotero-pane"), wvFirstMovableIndex({}), wvFirstDocTab([]), wvLibraryViewHooks()]).to.deep.equal([true, 1, 1, false]);
    });
    it("a Zotero with its own windows: several library tabs, none fixed", () => {
        g.Zotero = { Prefs: { setForWindow() {} }, Plugins: { notifyLibraryViewLoad() {} }, getMainWindows: () => [{ Zotero_Tabs: { isLibraryTab: (id: string) => id === "tab-9" } }] };
        expect(["zotero-pane", "tab-9", "t1", null].map(wvIsLibraryTabID)).to.deep.equal([true, true, false, false]);
        expect([wvIsFixedLibraryTab("zotero-pane"), wvFirstMovableIndex({}), wvFirstMovableIndex({ _getFirstUnpinnedIndex: () => 2 }), wvFirstDocTab([]), wvLibraryViewHooks()])
            .to.deep.equal([false, 0, 2, 0, true]);
    });
    it("a second library tab is no document, also in a window Zotero lists no more", () => {
        of();
        expect([...wvWindowDocs({ Zotero_Tabs: { _tabs: [{ id: "tab-9", type: "library" }, { id: "t1", type: "reader", data: { itemID: 5 } }] } })]).to.deep.equal([5]);
    });
    it("an Advanced Search window by its arguments; a torn-off tab with its search open is none", () => {
        const libraryTabState = { advancedSearch: { state: "open" } };
        const args = wvWindowArgs({ arguments: [{ wrappedJSObject: { libraryTabState } }] });
        expect(args).to.deep.equal({ libraryTabState });
        expect([wvWindowArgs({}), wvWindowArgs({ arguments: ["x"] })]).to.deep.equal([null, null]);
        expect([args, { libraryTabState, geometry: {} }, { libraryTabState: { advancedSearch: { state: "closed" } } }, {}, null].map(wvAdvSearchWindowArgs)).to.deep.equal([true, false, false, false, false]);
    });
    it("its place: the remembered content plus the frame, centred, never larger than the screen", () => {
        expect(wvAdvSearchGeometry("", { w: 16, h: 39 }, { left: 0, top: 0, width: 1920, height: 1040 })).to.deep.equal({ screenX: 402, screenY: 141, width: 1116, height: 759 });
        expect(wvAdvSearchGeometry("800x600", { w: NaN, h: 500 }, { left: 1920, top: 0, width: 1000, height: 500 })).to.deep.equal({ screenX: 2020, screenY: 0, width: 800, height: 500 });
    });
    it("the view on screen, and every view, each by its own suffixed ids", () => {
        const els: Record<string, object> = { "item-tree-main": { n: 1 }, "item-tree-main-tab-2": { n: 2 } };
        const view = (suffix: string) => ({ itemsView: { id: "item-tree-main" + suffix }, getElement: (id: string) => els[id + suffix] || null });
        const views = [view(""), view("-tab-2")];
        const doc = { defaultView: { ZoteroPane: { libraryViews: views, libraryView: views[1], itemsView: views[1].itemsView } }, getElementById: (id: string) => els[id] || null };
        expect([wvItemsTreeEl(doc), wvViewEl(doc, "item-tree-main")]).to.deep.equal([{ n: 2 }, { n: 2 }]);
        expect([wvItemsTreeEls(doc), wvViewEls(doc, "item-tree-main")]).to.deep.equal([[{ n: 1 }, { n: 2 }], [{ n: 1 }, { n: 2 }]]);
    });
    it("an older Zotero: one view, found by its plain id", () => {
        const els: Record<string, object> = { "item-tree-main-default": { n: 3 } };
        const doc = { defaultView: { ZoteroPane: { itemsView: null } }, getElementById: (id: string) => els[id] || null };
        expect(wvLibraryViews(doc.defaultView)).to.deep.equal([]);
        expect([wvItemsTreeEls(doc), wvViewEls(doc, "item-tree-main-default"), wvViewEls(doc, "none")]).to.deep.equal([[{ n: 3 }], [{ n: 3 }], []]);
    });
    it("pane sizes: read rounded, a zero or a missing one left out; written as attribute and style", () => {
        const el = (at: Record<string, string>) => ({ at, style: {} as Record<string, string>, getAttribute: (k: string) => at[k] ?? null, setAttribute(k: string, v: string) { at[k] = v; } });
        const els: Record<string, ReturnType<typeof el>> = { "zotero-collections-pane": el({ width: "300.4" }), "zotero-item-pane": el({ width: "0", height: "250" }) };
        expect(wvPaneSizesRead((id) => els[id])).to.deep.equal({ coll: 300, itemH: 250 });
        expect(wvPaneSizesRead(() => null)).to.equal(null);
        expect(wvPaneSizesWrite((id) => els[id], { coll: 320, item: -1, itemH: NaN })).to.equal(true);
        expect([els["zotero-collections-pane"].at.width, els["zotero-collections-pane"].style.width, els["zotero-item-pane"].at.width]).to.deep.equal(["320", "320px", "0"]);
        expect(wvPaneSizesWrite((id) => els[id], null)).to.equal(false);
    });
    it("the section settings: the window's own sections and the saved ones, each once", () => {
        const s = globalThis as { Services?: unknown };
        const old = s.Services;
        s.Services = { prefs: { getChildList: () => ["extensions.zotero.panes.info.open", "extensions.zotero.panes.tags.open", "extensions.zotero.panes.tags.height"] } };
        try { expect(wvPaneOpenSettingNames({ document: { querySelectorAll: () => [{ dataset: { pane: "info" } }] } })).to.deep.equal(["panes.info.open", "panes.tags.open"]); }
        finally { if (old === undefined) delete s.Services; else s.Services = old; }
    });
    it("the library shown by Zotero's own call where there is one, then its view waited for", async () => {
        const calls: unknown[] = [];
        const ZoteroPane = { waitForLibraryView: async (id: string) => { calls.push(["wait", id]); } };
        await wvOpenLibraryView({ ZoteroPane, Zotero_Tabs: { selectedID: "tab-9", selectLibraryTab() { calls.push("own"); }, select() { calls.push("by id"); } } });
        await wvOpenLibraryView({ ZoteroPane: {}, Zotero_Tabs: { select: (id: string) => { calls.push(id); } } });
        await wvOpenLibraryView(null);
        expect(calls).to.deep.equal(["own", ["wait", "tab-9"], "zotero-pane"]);
    });
    it("a window's type, by the window or its document; \"\" when there is none", () => {
        const document = { documentElement: { getAttribute: () => "zotero:reader" } };
        expect([{ document }, document, { document: { documentElement: { getAttribute: () => null } } }, {}, null].map(wvWinType)).to.deep.equal(["zotero:reader", "zotero:reader", "", "", ""]);
    });
});
