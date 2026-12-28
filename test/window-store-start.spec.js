/* global describe, it, before, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// Weavero keeps Zotero 10's windows in windows.json. Zotero closed while Weavero still started left it with no window in it
// (2026-12-25). The real thing, with a real quit: test/quit/run.mjs. Here the rule's parts, on a file of its own.
describe("Weavero — windows.json keeps the windows nobody closed", () => {
    if (wvT.nativeWindows()) {
        it("Zotero 11: the file is not written, whatever is saved", async () => {
            const wv = wvT.plugin(), write = wv._wvWindowStoreWrite; let n = 0;
            wv._wvWindowStoreWrite = () => { n++; };
            try { wv._wvWindowStoreSaveSync(); } finally { wv._wvWindowStoreWrite = write; }
            assert.strictEqual(n, 0);
        });
        return;
    }
    const wv = wvT.plugin(), Z = /** @type {any} */ (Zotero);
    const FIELDS = ["_wvWindowStorePath", "_wvWindowStoreLast", "_wvWindowStoreUnread", "_wvWindowStoreReading", "_wvWindowStoreOwed", "_wvWindowStoreFrozen", "_wvQuitting", "_wvAnchorTabsRestored",
        "_wvWindowStoreQueued", "_wvWTRestoreActive", "_wvWTRestoreMap", "_wvWTBootOf", "_wvBootWindowStoreDoc", "_wvDevSpawnQueue", "_wvClosedInSeries", "_wvWindowStoreCaptureAnchor",
        "_wvWindowStoreCaptureDevWindows", "_wvWindowStoreCaptureReaderWindows", "_wvWindowStoreBuildDoc", "_wvPinAnchorLastViewed", "_wvRcQuitDrop",
        "_wvWindowStoreGone", "_wvWindowStoreMainEntry"];
    const dev = (id) => ({ kind: "main-dev", tabs: [{ type: "library", data: {} }, { type: "reader", data: { itemID: id } }], wvWinId: "wv-t" + id });
    const reader = (id) => ({ kind: "reader", nativeItemID: id, tabs: [{ itemID: id }] });
    const anchor = { kind: "main-anchor", tabs: [{ type: "library", data: {} }, { type: "reader", data: { itemID: 900001 } }] };
    let path, kept, mains, ns;

    before(() => { for (const m of ["_wvWindowStoreWrite", "_wvWindowStoreSaveSync", "_wvWindowStoreQuitFlush", "_wvWindowStoreTaken", "_wvWindowStoreAddUnrestored"]) wvT.method(m); });

    /** An instance whose file holds `windows`, and whose open windows are `live`. */
    async function given(windows, live, more) {
        kept = FIELDS.map((k) => [k, Object.prototype.hasOwnProperty.call(wv, k), wv[k]]);
        mains = Object.getOwnPropertyDescriptor(Z, "getMainWindows"); ns = { q: Z.Weavero._quitting, f: Z.Weavero._storeFrozen };
        path = PathUtils.join(PathUtils.tempDir, "wv-win-start-" + Date.now() + ".json");
        const doc = { version: 4, windows, focused: null, anchorHidden: { hidden: { 1: ["C1"] } }, anchorTitle: "wv-t name" };
        await IOUtils.writeUTF8(path, JSON.stringify(doc));
        Object.assign(wv, { _wvWindowStorePath: () => path, _wvWindowStoreLast: doc, _wvWindowStoreGone: null, _wvWindowStoreUnread: false, _wvWindowStoreReading: 0, _wvWindowStoreOwed: false, _wvWindowStoreFrozen: false, _wvQuitting: false,
            _wvAnchorTabsRestored: true, _wvWindowStoreQueued: true, _wvWTRestoreActive: false, _wvWTRestoreMap: {}, _wvBootWindowStoreDoc: doc, _wvDevSpawnQueue: [], _wvClosedInSeries: [],
            _wvWindowStoreCaptureAnchor: () => live.find((g) => g.kind === "main-anchor") || null, _wvWindowStoreCaptureDevWindows: () => live.filter((g) => g.kind === "main-dev"),
            _wvWindowStoreCaptureReaderWindows: () => live.filter((g) => g.kind === "reader"), _wvWindowStoreBuildDoc: (w) => ({ version: 4, windows: w, focused: null }), _wvPinAnchorLastViewed: () => {}, _wvRcQuitDrop: () => {} }, more);
    }
    const noMain = () => { Z.getMainWindows = () => []; };
    afterEach(async () => {
        for (const [k, had, v] of kept) { if (had) wv[k] = v; else delete wv[k]; }
        if (mains) Object.defineProperty(Z, "getMainWindows", mains); else delete Z.getMainWindows;
        Z.Weavero._quitting = ns.q; Z.Weavero._storeFrozen = ns.f;
        await IOUtils.remove(path, { ignoreAbsent: true });
    });
    const disk = async () => { await wvT.lib().wvStoreChain(path); return JSON.parse(await IOUtils.readUTF8(path)); };
    const kinds = async () => (await disk()).windows.map((g) => g.kind + " " + (g.nativeItemID || (g.tabs[1] ? g.tabs[1].data.itemID : "")));
    const ALL = ["main-anchor 900001", "main-dev 900002", "reader 900003"], all = () => [anchor, dev(900002), reader(900003)];

    for (const [part, what] of [["_wvAnchorTabsRestored", "the main window's part"], ["_wvWindowStoreQueued", "the other windows"]]) {
        it("Zotero 10: an instance that has not taken up " + what + " writes nothing, neither at its end nor at the quit", async () => {
            await given(all(), [], { [part]: false });
            noMain();
            wv._wvWindowStoreSaveSync();
            assert.isTrue(wv._wvWindowStoreOwed, "asked again once the start has read the file");
            wv._wvWindowStoreQuitFlush();
            assert.deepEqual(await kinds(), ALL);
        });
    }

    it("Zotero 10: the windows the start has still to open are saved with the open ones", async () => {
        const waits = {};   // the reader window's entry, and what the file had for it (reader.ts _wvWTRestoreMapFill)
        await given(all(), [anchor], { _wvWTRestoreActive: true, _wvWTRestoreMap: { 900003: waits }, _wvWTBootOf: new Map([[waits, [reader(900003)]]]), _wvDevSpawnQueue: [dev(900002)] });
        wv._wvWindowStoreSaveSync();
        assert.sameMembers(await kinds(), ALL);
    });

    it("Zotero 10: a window still to open is saved though an open one has one of its documents", async () => {
        const two = (id, other, wvWinId) => { const g = dev(id); g.tabs.push({ type: "reader", data: { itemID: other } }); return { ...g, wvWinId }; };
        const open = two(900002, 900005, "wv-t2"), waits = two(900002, 900006, "wv-t3");
        await given([anchor, open, waits], [anchor, open], { _wvDevSpawnQueue: [waits] });
        wv._wvWindowStoreSaveSync();
        assert.deepEqual((await disk()).windows.map((g) => g.wvWinId || g.kind), ["main-anchor", "wv-t2", "wv-t3"]);
    });

    it("Zotero 10: a window still to open that is open already is saved once: by its id, or its documents when it has none", async () => {
        const open = dev(900002), again = { ...dev(900002), wvWinId: null };
        await given([anchor, open], [anchor, open], { _wvDevSpawnQueue: [dev(900002), again] });
        wv._wvWindowStoreSaveSync();
        assert.deepEqual(await kinds(), ["main-anchor 900001", "main-dev 900002"]);
    });

    it("Zotero 10: the last main window closed, Zotero running on (a Mac): its part stays, a closed window's goes", async () => {
        await given(all(), [reader(900003)]);
        noMain();
        wv._wvWindowStoreSaveSync();
        const d = await disk();
        assert.deepEqual(await kinds(), ["main-anchor 900001", "reader 900003"]);
        assert.deepEqual([d.anchorHidden, d.anchorTitle], [{ hidden: { 1: ["C1"] } }, "wv-t name"], "its hidden collections and its name");
    });

    it("Zotero 10: a reader window noted as closed 5 s before the quit comes back, one closed 25 s before does not, nor a main window with another still open", async () => {
        const now = Date.now(), rec = (entry, ago) => ({ t: now - ago, entry, parkedGroupIds: [] });
        await given(all(), [anchor], { _wvClosedInSeries: [rec(reader(900002), 25000), rec(reader(900004), 5000), rec(dev(900005), 5000)] });
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900001", "reader 900004"]);
    });

    for (const [what, first] of /** @type {[string, boolean][]} */ ([["just before the last main window", true], ["just after it", false]])) {
        it("Zotero 10: a reader window with a document that the main window has too, closed " + what + ": it comes back", async () => {
            await given(all(), []);
            const three = { ...reader(900009), extras: [{ itemID: 900010 }, { itemID: 900011 }] };
            const main = () => { noMain(); closing(900009); }, own = () => wv._wvWindowStoreNoteClosingWindow(three, []);
            if (first) { Z.getMainWindows = () => [{ Zotero_Tabs: { _tabs: [{ id: "zotero-pane", type: "library" }, { id: "t", type: "reader", data: { itemID: 900009 } }] } }]; own(); main(); }
            else { main(); own(); }
            wv._wvWindowStoreQuitFlush();
            assert.deepEqual(await kinds(), ["main-anchor 900009", "reader 900009"]);
        });
    }

    // Ended by the last window's X, the file got its last document: tabs closed since came back (28 Dec 2026).
    /** A main window that closes, holding `ids` (null: only its library tab). */
    const closing = (id, more) => {
        wv._wvWindowStoreMainEntry = (_w, kind) => ({ kind, tabs: [{ type: "library", data: {} }, ...(id ? [{ type: "reader", data: { itemID: id } }] : [])] });
        wv._wvWindowClosing(more || {});
    };
    it("Zotero 10: the last window's tabs are saved as they were when it closed, not as the file had them", async () => {
        wvT.method("_wvWindowClosing");
        await given(all(), []);
        noMain();
        closing(900009);
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900009"]);
    });
    it("Zotero 10: a closing window is noted once, by the teardown or its unload, the first to come", async () => {
        await given(all(), []);
        noMain();
        const w = {};
        closing(900009, w);
        const first = wv._wvWindowStoreGone;
        closing(null, w);   // its tabs are closed by now
        assert.strictEqual(wv._wvWindowStoreGone, first);
    });
    it("Zotero 10: the last window closed with its library tab only: none of the file's comes back", async () => {
        await given(all(), []);
        noMain();
        closing(null);
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), []);
    });
    it("Zotero 10: the last window closed before its tabs were back: the file's stay", async () => {
        await given(all(), [], { _wvAnchorTabsRestored: false });
        noMain();
        closing(900009);
        assert.isNotOk(wv._wvWindowStoreGone, "not noted");
        wv._wvAnchorTabsRestored = true;
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900001"]);
    });
    const LOADING = { ZoteroPane: { progressWindow: false } };   // Zotero 10 has not begun to put its tabs back (zoteroPane.js _loadPane)
    const goneMain = (id) => ({ version: 4, windows: [{ ...anchor, tabs: [anchor.tabs[0], { type: "reader", data: { itemID: id } }] }], anchorTitle: "wv-t gone" });
    it("Zotero 10: the main window opened again, saved or closed before its tabs are back: those it had stay", async () => {
        await given(all(), [], { _wvWindowStoreGone: goneMain(900009) });
        Z.getMainWindows = () => [LOADING];
        wv._wvWindowStoreSaveSync();
        assert.deepEqual(await kinds(), ["main-anchor 900009"], "a save meanwhile");
        noMain();
        closing(null, { ...LOADING });
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900009"], "closed");
        assert.strictEqual((await disk()).anchorTitle, "wv-t gone");
    });
    it("Zotero 10: the first main window, noted as another's neighbour, gets an id: the start took its tabs for another window's", async () => {
        await given(all(), []);
        const w = wvT.win(), had = Zotero.Prefs.get("weavero.nextWindowId");
        assert.isNotOk(w._wvWindowId, "fixture: opened by Zotero");
        try {
            const ids = [1, 2].map(() => wv._wvWindowStoreMainEntry(w, "main-dev").wvWinId);
            assert.isTrue(ids.every((i) => i > 0) && ids[0] !== ids[1], "its own: " + ids);
        }
        finally { if (had === undefined) Zotero.Prefs.clear("weavero.nextWindowId"); else Zotero.Prefs.set("weavero.nextWindowId", had); }
    });
    it("Zotero 10: a window closed while a session's tabs are put into it is saved with that session's", async () => {
        await given(all(), []);
        noMain();
        closing(null, { ...LOADING, _wvDevComing: { ...dev(900008), wvWinId: null } });
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900008"]);
    });
    it("Zotero 10: a reader window closed, its document opened as a tab, then the last window's X: the reader window stays closed", async () => {
        await given(all(), [], { _wvClosedInSeries: [900009, 900004].map((id) => ({ t: Date.now() - 3000, entry: reader(id), parkedGroupIds: [] })) });
        noMain();
        closing(900009);
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900009", "reader 900004"]);
    });
    it("Zotero 10: a second window that became the main one is saved once, the first beside it", async () => {
        await given(all(), []);
        Z.getMainWindows = () => [{ closed: true }];   // the second, closed too, its unload still to come
        closing(900001);
        noMain();
        closing(900002);
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900002", "main-dev 900001"]);
    });
    for (const [what, others, want] of [["another still open", [{}], "main-dev 2"], ["none left", [], "main-anchor 2"]]) {
        it("Zotero 10: a second window closed while it still fills is saved as it was opened, " + what, async () => {
            const two = { kind: "main-dev", wvWinId: "wv-t7", tabs: [{ type: "library", data: {} }, { type: "reader", data: { itemID: 900007 } }, { type: "reader", data: { itemID: 900008 } }] };
            await given([anchor], []);
            Z.getMainWindows = () => others;
            closing(900007, { _wvSpawned: true, _wvDevComing: two });
            const got = others.length ? wv._wvClosedInSeries[0].entry : wv._wvWindowStoreGone.windows[0];
            assert.strictEqual(got.kind + " " + (got.tabs.length - 1), want);
        });
    }
    it("Zotero 10: a window put away by a session switch is not noted, and the switch forgets those closed before", async () => {
        await given(all(), [], { _wvClosedInSeries: [{ t: Date.now(), entry: dev(900002), parkedGroupIds: [] }] });
        noMain();
        for (const mark of ["_wvNoClosedPush", "_wvSavedParkClose"]) closing(900009, { [mark]: true });
        assert.isNotOk(wv._wvWindowStoreGone);
        wv._wvWindowClosingForget();
        assert.lengthOf(wv._wvClosedInSeries, 0);
    });

    it("Zotero 10: windows closed one after another until none is left all come back", async () => {
        const now = Date.now();
        await given(all(), [], { _wvClosedInSeries: [{ t: now - 3000, entry: dev(900002), parkedGroupIds: [] }] });
        noMain();
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900001", "main-dev 900002"]);
    });
});
