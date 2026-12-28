/* global describe, it, before, assert, Zotero, wvT */

// Zotero tells its listeners of a tab one after the other, and waits for what each returns (notifier.js). Weavero's own looked for
// the tab's reader during 5 s and was waited for: whoever came after it heard of the tab that much later, and of a tab closed
// meanwhile that it had opened after it had closed (2026-12-27).
describe("Weavero — a tab opened or loaded is told to every listener at once", function () {
    this.timeout(60000);
    let ZT, note;
    before(function () { wvT.plugin(); ZT = Zotero.getMainWindow().Zotero_Tabs; });

    it("a listener after Weavero's hears of a tab as soon as it opens, and in the order things happened", async function () {
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST told</p>");
        await note.saveTx();
        const heard = [], t0 = Date.now();
        const obs = Zotero.Notifier.registerObserver({ notify: (event, _type, ids) => { heard.push({ event, id: ids[0], ms: Date.now() - t0 }); } }, ["tab"], "wvT-told", 1000);
        let id = null;
        try {
            id = ZT.add({ type: "note-unloaded", title: "WV-TEST told", data: { itemID: note.id }, select: false }).id;
            const mine = () => heard.filter((h) => h.id === id || (Array.isArray(h.id) && h.id.includes(id)));
            await wvT.waitFor(() => mine().length, 1500, 10);
            assert.deepEqual(mine().map((h) => h.event), ["add"], "heard within 1.5 s");
            globalThis.debug("[wv-test] tab-told: heard after " + mine()[0].ms + " ms");
            ZT.close([id]);
            assert.ok(await wvT.waitFor(() => mine().length > 1, 1500, 10), "the close is heard too");
            assert.deepEqual(mine().map((h) => h.event), ["add", "close"]);
            id = null;
        }
        finally {
            Zotero.Notifier.unregisterObserver(obs);
            if (id) ZT.close([id]);
            await wvT.erase(note);
        }
    });

    it("a reader is wired from its own toolbar, with the search and the slow look silent", async function () {
        const wv = wvT.plugin(), search = wv._wvReaderSearch, pdf = await wvT.createTestPDFItem("wv-told-reader");
        const readerOf = () => /** @type {any} */ (Zotero.Reader)._readers.find((r) => r.itemID === pdf.id);
        search.ask = () => {};
        clearInterval(wv._pollInterval);
        try {
            await Zotero.Reader.open(pdf.id, null, { openInWindow: false });
            assert.ok(await wvT.waitFor(() => { const o = readerOf() && wv._readerObservers.get(readerOf()); return o && !o.pending; }, 20000, 50), "wired");
        }
        finally {
            delete search.ask;
            wv._wvInitReaderPolling();
            const t = ZT._tabs.find((x) => x.data && x.data.itemID === pdf.id);
            if (t) ZT.close([t.id]);
            await wvT.erase(pdf);
        }
    });

    it("the session is not recorded while windows or tabs are on their way back, and is once they are there", async function () {
        const wv = wvT.plugin(), had = {};
        let records = 0, coming = true, allowed = true;
        const put = { _wvTabSessionTrackingAllowed: () => allowed, _wvTabSessionComing: () => coming, _wvTabSessionTrackingFlush: async () => { records++; } };
        for (const n of Object.keys(put)) { had[n] = Object.prototype.hasOwnProperty.call(wv, n) ? wv[n] : undefined; wv[n] = put[n]; }
        try {
            wv._wvTabSessionTrackingUpdate();
            await wvT.sleep(2000);   // fixed-wait: more than two turns of its 700 ms, in which nothing may be written
            assert.equal(records, 0, "a half of the session is not written");
            coming = false;
            assert.ok(await wvT.waitFor(() => records, 3000, 20), "written once all is there");
            // Refused in the middle of a wait: the next wait has its own 40 s.
            coming = true;
            wv._wvTabSessionTrackHeld = Date.now() - 60000;
            allowed = false;
            wv._wvTabSessionTrackingUpdate();
            allowed = true;
            records = 0;
            wv._wvTabSessionTrackingUpdate();
            await wvT.sleep(1500);   // fixed-wait: two turns, in which nothing may be written
            assert.equal(records, 0, "an older wait does not end this one");
        }
        finally {
            wv._wvTabSessionTrackingCancel();
            for (const n of Object.keys(put)) if (had[n] === undefined) delete wv[n]; else wv[n] = had[n];
        }
    });
});
