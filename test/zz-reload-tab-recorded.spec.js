/* global describe, it, before, after, assert, Zotero, ChromeUtils, wvT */

// In the first seconds of a start the session is not recorded: its tabs are still coming back. A tab the user opened then was
// recorded only because Weavero's listeners heard of it 5 s late (2026-12-27). They hear it at once now: the session is
// recorded when the start is over. Real reloads.
describe("Weavero — a tab opened while Weavero starts is in the session's record", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero), wv = () => /** @type {any} */ (wvT.plugin()), ID = "wv-test-start";
    let addon, ZT, note, doc0, tab = null;

    const store = async (doc) => { wv()._wvTabSessionTrackingCancel(); wv()._wvTabSessionDoc = doc; await wv()._wvTabSessionPersist(); };
    before(async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        ZT = Zotero.getMainWindow().Zotero_Tabs;
        await wv()._wvTabSessionInit();
        doc0 = JSON.stringify(wv()._wvTabSessionDoc);
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST recorded</p>");
        await note.saveTx();
    });
    after(async function () {
        if (tab) ZT.close([tab]);
        await store(JSON.parse(doc0));
        await wvT.erase(note);
    });

    it("opened as soon as Weavero is back, in the background, and nothing else done", async function () {
        await store({ version: 1, zpin: 1, activeSessionId: ID, sessions: [{ id: ID, name: ID, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [] }] }] });
        const one = wv();
        one._wvReaderSearch?.ask();   // a search runs when Weavero stops
        Z._weaveroReady = false;
        await addon.reload();
        assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wv() ? true : null), 60000, 20), "Weavero again");
        assert.isTrue(!!wv()._wvTabGroupRestoreGuard, "fixture: the start is not over");
        tab = ZT.add({ type: "note-unloaded", title: "WV-TEST recorded", data: { itemID: note.id }, select: false }).id;
        await wv()._wvTabSessionInit();
        const keys = () => (wv()._wvTabSessionDoc.sessions.find((s) => s.id === ID).windows || []).flatMap((w) => (w.tabs || []).map((t) => t.itemKey));
        const t0 = Date.now();
        assert.isOk(await wvT.waitFor(() => (keys().includes(note.key) ? true : null), 60000, 50), "in the session's record");
        globalThis.debug("[wv-test] recorded " + (Date.now() - t0) + " ms after it opened");
        assert.isTrue(one._wvReaderSearch.running === false, "the instance that ended looks for no reader any more");
        one._wvReaderSearch.ask();
        assert.isTrue(one._wvReaderSearch.running === false, "nor when it is asked late");
    });
});
