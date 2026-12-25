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
        "_wvWindowStoreQueued", "_wvWTRestoreActive", "_wvWTRestoreMap", "_wvBootWindowStoreDoc", "_wvDevSpawnQueue", "_wvClosedInSeries", "_wvWindowStoreCaptureAnchor",
        "_wvWindowStoreCaptureDevWindows", "_wvWindowStoreCaptureReaderWindows", "_wvWindowStoreBuildDoc", "_wvPinAnchorLastViewed", "_wvRcQuitDrop"];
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
        Object.assign(wv, { _wvWindowStorePath: () => path, _wvWindowStoreLast: doc, _wvWindowStoreUnread: false, _wvWindowStoreReading: 0, _wvWindowStoreOwed: false, _wvWindowStoreFrozen: false, _wvQuitting: false,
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
        await given(all(), [anchor], { _wvWTRestoreActive: true, _wvWTRestoreMap: { 900003: {} }, _wvDevSpawnQueue: [dev(900002)] });
        wv._wvWindowStoreSaveSync();
        assert.sameMembers(await kinds(), ALL);
    });

    it("Zotero 10: the last main window closed, Zotero running on (a Mac): its part stays, a closed window's goes", async () => {
        await given(all(), [reader(900003)]);
        noMain();
        wv._wvWindowStoreSaveSync();
        const d = await disk();
        assert.deepEqual(await kinds(), ["main-anchor 900001", "reader 900003"]);
        assert.deepEqual([d.anchorHidden, d.anchorTitle], [{ hidden: { 1: ["C1"] } }, "wv-t name"], "its hidden collections and its name");
    });

    it("Zotero 10: a window noted as closed 5 s before the quit comes back, one closed 25 s before does not", async () => {
        const now = Date.now(), rec = (id, ago) => ({ t: now - ago, entry: dev(id), parkedGroupIds: [] });
        await given(all(), [anchor], { _wvClosedInSeries: [rec(900002, 25000), rec(900004, 5000)] });
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900001", "main-dev 900004"]);
    });

    it("Zotero 10: windows closed one after another until none is left all come back", async () => {
        const now = Date.now();
        await given(all(), [], { _wvClosedInSeries: [{ t: now - 3000, entry: dev(900002), parkedGroupIds: [] }] });
        noMain();
        wv._wvWindowStoreQuitFlush();
        assert.deepEqual(await kinds(), ["main-anchor 900001", "main-dev 900002"]);
    });
});
