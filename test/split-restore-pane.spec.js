/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// A web page left in a split view (View > Split Vertically) came back from a restart at "Loading..." for good: Zotero's reader makes
// both halves at once, and the second asks the first for a page that is not there yet. Its tab stayed at `reader-loading`, a type
// Zotero's item pane does not know, so the pane kept the paper of the tab shown before: an edit there went to the wrong paper
// (G-20261228-44). A tab unloaded keeps what a restart keeps (its type, its data), and is loaded the same way.
describe("Weavero — a document left in a split view comes back, with its own item pane (G-20261228-44)", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero);
    let win, ZT, other, web, disk, pdf, epub, note;
    const tabOf = (it) => ZT._tabs.find((x) => x.data && x.data.itemID === it.id);
    const readerOf = (it) => Z.Reader._readers.find((r) => { try { return r.itemID === it.id && r.tabID === tabOf(it).id && !r._isTabClosed; } catch (e) { return false; } });
    const waived = (x) => Components.utils.waiveXrays(x);
    /** The item of the pane a person sees beside the tab, null when none is seen. */
    const paneItem = () => {
        const cp = win.document.getElementById("zotero-context-pane-inner"), panel = cp._itemPaneDeck.selectedPanel;
        const seen = panel && panel.getBoundingClientRect().width > 0 && win.getComputedStyle(panel).visibility !== "hidden";
        return seen ? panel.item.id : null;
    };
    /** The halves of `it`'s reader that show something. */
    const halves = (it) => {
        const ir = waived(readerOf(it)._internalReader);
        return [ir._primaryView, ir._secondaryView].filter((v) => { try { return !!v && v._iframeWindow.document.body.childElementCount > 0; } catch (e) { return false; } }).length;
    };
    const loaded = (it, ms = 12000) => wvT.waitFor(() => { const t = tabOf(it), r = readerOf(it); return t && !/-/.test(t.type) && (t.type !== "reader" || (r && r._internalReader)) ? true : null; }, ms, 50);

    before(async function () {
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        other = await wvT.createTestPDFItem("wv-split-other");
        web = await Zotero.Attachments.importFromSnapshotContent({ url: "https://example.com/wv-split-web.html", snapshotContent: wvT.minimalSnapshotHTML("wv-split-web") });
        disk = await wvT.createTestSnapshotItem("wv-split-disk");
        pdf = await wvT.createTestPDFItem("wv-split-pdf");
        epub = await wvT.createTestEPUBItem("wv-split-epub");
        note = new Zotero.Item("note");
        note.setNote("<p>WV-TEST split note</p>");
        await note.saveTx();
        win.ZoteroContextPane.collapsed = false;
    });
    beforeEach(async function () {
        win.ZoteroContextPane.context.mode = "item";
        for (const it of [web, disk, pdf, epub, note]) { const t = tabOf(it); if (t) ZT.close(t.id); }
        if (!tabOf(other)) await Z.Reader.open(other.id, null, { openInWindow: false });
        ZT.select(tabOf(other).id);
        assert.isOk(await loaded(other, 30000), "fixture: the other tab");
        assert.isOk(await wvT.waitFor(() => (paneItem() === other.id ? true : null), 10000, 50), "fixture: its item pane");
    });
    after(async function () {
        win.ZoteroContextPane.context.mode = "item";
        for (const it of [web, disk, pdf, epub, note, other]) { const t = it && tabOf(it); if (t) ZT.close(t.id); }
        await wvT.erase(web, disk, pdf, epub, note, other);
    });

    /** `it` open in a split `how`, its tab then unloaded, the other one in front. */
    async function leftInSplit(it, how) {
        await Z.Reader.open(it.id, null, { openInWindow: false });
        assert.isOk(await loaded(it, 30000), "fixture: open");
        const ir = readerOf(it)._internalReader;
        await ir._primaryView.initializedPromise;
        ir[how === "vertical" ? "toggleVerticalSplit" : "toggleHorizontalSplit"](true);
        assert.isOk(await wvT.waitFor(() => (halves(it) === 2 ? true : null), 15000, 50), "fixture: both halves");
        // The second half reports its split 0.3 s after its view last moved (reader.js onChangeViewState), one never moved perhaps not at all.
        const kept = () => { const s = tabOf(it).data.secondViewState; return s && s.splitType === how ? true : null; };
        if (!(await wvT.waitFor(kept, 3000, 50))) ZT.setTabData(tabOf(it).id, { secondViewState: { splitType: how, splitSize: "50%" } });
        ZT.select(tabOf(other).id);
        ZT.unload(tabOf(it).id);
        const t = tabOf(it);
        assert.strictEqual(t.type, "reader-unloaded", "fixture: unloaded");
        // Zotero takes the old page off a turn later, by the tab's id (tabs.js close): the new page, were it there already.
        assert.isOk(await wvT.waitFor(() => (win.document.querySelectorAll('[id="' + t.id + '"]').length === 1 && !Z.Reader._readers.some((r) => r.itemID === it.id) ? true : null), 5000, 20), "fixture: the old page is gone");
        assert.strictEqual(t.data.secondViewState && t.data.secondViewState.splitType, how, "fixture: its split is kept with the tab");
    }
    /** `it`'s tab is loaded, in its split `how`, and has its own item pane, also after another tab and back. */
    async function whole(it, how, ms) {
        assert.isOk(await loaded(it, ms), "loaded, not " + tabOf(it).type);
        assert.isOk(await wvT.waitFor(() => (halves(it) === 2 ? true : null), 10000, 50), "both halves show the document");
        assert.strictEqual(readerOf(it)._internalReader.splitType, how);
        assert.isOk(await wvT.waitFor(() => (paneItem() === it.id ? true : null), 5000, 50), "its own item pane, not " + paneItem());
        ZT.select(tabOf(other).id);
        assert.isOk(await wvT.waitFor(() => (paneItem() === other.id ? true : null), 5000, 50), "the other tab's");
        ZT.select(tabOf(it).id);
        assert.isOk(await wvT.waitFor(() => (paneItem() === it.id ? true : null), 5000, 50), "its own again, not " + paneItem());
        assert.strictEqual(Z.Reader._readers.filter((r) => r.itemID === it.id).length, 1, "one reader");
    }

    for (const how of ["vertical", "horizontal"]) {
        it("a web page, " + how + " split", async function () {
            await leftInSplit(web, how);
            ZT.select(tabOf(web).id);
            await whole(web, how);
            assert.isOk(await wvT.waitFor(() => { const s = tabOf(web).data.secondViewState; return s && s.splitType === how ? true : null; }, 5000, 50), "and the split is kept for the next time");
        });
    }
    it("an HTML file added from the disk", async function () {
        await leftInSplit(disk, "vertical");
        ZT.select(tabOf(disk).id);
        await whole(disk, "vertical");
    });
    it("a PDF", async function () {
        await leftInSplit(pdf, "vertical");
        ZT.select(tabOf(pdf).id);
        await whole(pdf, "vertical");
    });
    it("an EPUB", async function () {
        await leftInSplit(epub, "vertical");
        ZT.select(tabOf(epub).id);
        await whole(epub, "vertical");
    });

    it("a web page Zotero has failed to open in its split: the tab is loaded again, and works", async function () {
        await leftInSplit(web, "vertical");
        // Zotero's own opening, without Weavero's: the reader is left half made, as after a start where Weavero came late.
        const mine = Z.Reader.open, native = Z.Reader._wvMwOrigOpen;
        assert.isFunction(native, "fixture: Zotero's own open");
        let n = 0;
        const bare = /** @this {any} */ function (...args) { n++; Z.Reader.open = mine; return native.apply(this, args); };
        Z.Reader.open = bare;
        try {
            ZT.select(tabOf(web).id);
            assert.isOk(await wvT.waitFor(() => { const r = readerOf(web); return r && r._iframeWindow && r._iframeWindow.document.querySelector("#primary-view iframe") ? true : null; }, 10000, 50), "fixture: the first half is made");
        }
        finally { if (Z.Reader.open === bare) Z.Reader.open = mine; }
        assert.strictEqual(n, 1, "fixture");
        await whole(web, "vertical", 25000);
    });

    it("the same at a start where Weavero came after the tab was selected", async function () {
        await leftInSplit(web, "vertical");
        const p = Z.Weavero.plugin, mine = Z.Reader.open, native = Z.Reader._wvMwOrigOpen;
        assert.isFunction(native, "fixture: Zotero's own open");
        p._wvUnwireRestoreTracing(win);
        Z.Reader.open = native;
        try {
            ZT.select(tabOf(web).id);
            assert.isOk(await wvT.waitFor(() => { const r = readerOf(web); return r && r._iframeWindow && r._iframeWindow.document.querySelector("#primary-view iframe") ? true : null; }, 10000, 50), "fixture: the first half is made");
        }
        finally {
            Z.Reader.open = mine; p._wvWireRestoreTracing(win);
            // The two layers on Zotero_Tabs.close in their order again (reader-late-page.spec.js says why).
            p._wvUnwireMainEntry(win, "last-view-close-guard"); p._wvWireMainEntry(win, "last-view-close-guard");
        }
        await whole(web, "vertical", 25000);
    });

    /** `host.open` waits for `go()` once. */
    function held(host) {
        const was = host.open; let go = () => {}, asked = false;
        const mine = /** @this {any} */ async function (...args) { if (!asked) { asked = true; await new Promise((r) => { go = () => r(undefined); }); } return was.apply(this, args); };
        host.open = mine;
        return { go: () => go(), asked: () => asked, off: () => { go(); if (host.open === mine) host.open = was; } };
    }
    // Rather no pane than another paper's.
    for (const kind of ["a PDF", "a note"]) {
        it(kind + " still loading: the item pane of the tab shown before is not seen beside it, nor after another tab and back", async function () {
            const it = kind === "a note" ? note : pdf, host = kind === "a note" ? Z.Notes : Z.Reader;
            await host.open(it.id, null, { openInWindow: false });
            assert.isOk(await loaded(it, 30000), "fixture: open");
            ZT.select(tabOf(other).id);
            ZT.unload(tabOf(it).id);
            assert.isOk(await wvT.waitFor(() => (paneItem() === other.id ? true : null), 5000, 50), "fixture: the other tab's pane");
            const h = held(host);
            try {
                ZT.select(tabOf(it).id);
                assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
                await wvT.sleep(300);   // fixed-wait: a pane that must not be there has nothing to wait for.
                assert.isNull(paneItem(), "no other paper's pane");
                ZT.select(tabOf(other).id);
                assert.isOk(await wvT.waitFor(() => (paneItem() === other.id ? true : null), 5000, 50), "the other tab has its own");
                ZT.select(tabOf(it).id);
                await wvT.sleep(300);   // fixed-wait: the same.
                assert.isNull(paneItem(), "no other paper's pane, back on the tab");
                h.go();
                assert.isOk(await loaded(it, 30000), "loaded");
                assert.isOk(await wvT.waitFor(() => (paneItem() === it.id ? true : null), 5000, 50), "its own item pane, not " + paneItem());
            }
            finally { h.off(); }
        });
    }
    it("a PDF still loading, the list of notes shown in the pane: they are not seen beside it, and come back with it", async function () {
        const cp = win.ZoteroContextPane.context;
        const seen = () => { const p = cp._notesPaneDeck.selectedPanel; return !!p && p.getBoundingClientRect().width > 0 && win.getComputedStyle(p).visibility !== "hidden"; };
        await Z.Reader.open(pdf.id, null, { openInWindow: false });
        assert.isOk(await loaded(pdf, 30000), "fixture: open");
        ZT.select(tabOf(other).id);
        ZT.unload(tabOf(pdf).id);
        cp.mode = "notes";
        // A note another file left open is not the list, and is never hidden (note-typing-while-loading.spec.js).
        const list = cp._notesPaneDeck.selectedPanel;
        if (list.mode !== "notesList") list._handleNoteEditorReturn();
        assert.equal(list.mode, "notesList", "fixture");
        assert.isOk(await wvT.waitFor(() => (seen() ? true : null), 5000, 50), "fixture: the notes beside the other tab");
        const h = held(Z.Reader);
        try {
            ZT.select(tabOf(pdf).id);
            assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
            await wvT.sleep(300);   // fixed-wait: a pane that must not be there has nothing to wait for.
            assert.isFalse(seen(), "no other paper's note");
            ZT.select(tabOf(other).id);
            assert.isOk(await wvT.waitFor(() => (seen() ? true : null), 5000, 50), "the other tab has its notes");
            ZT.select(tabOf(pdf).id);
            await wvT.sleep(300);   // fixed-wait: the same.
            assert.isFalse(seen(), "no other paper's note, back on the tab");
            h.go();
            assert.isOk(await loaded(pdf, 30000), "loaded");
            assert.isOk(await wvT.waitFor(() => (seen() ? true : null), 5000, 50), "the notes are back");
        }
        finally { h.off(); }
    });
});
