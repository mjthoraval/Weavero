/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// A web page left in a split view (View > Split Vertically) comes back from a restart at "Loading..." for good: Zotero's reader fails
// while it makes both halves at once. Its tab stays at `reader-loading`, a type Zotero's item pane does not know, so the pane kept the
// paper of the tab shown before: an edit there went to the wrong paper (G-20261228-44). In 1.3 that pane is hidden; the page itself
// opens again in 1.4. A tab unloaded keeps what a restart keeps (its type, its data), and is loaded the same way.
describe("Weavero — no other paper's item pane beside a document left in a split view (G-20261228-44)", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero);
    let win, ZT, other, web, pdf, paper, first, second;
    const paperOf = (it) => it.parentItemID || it.id;
    const tabOf = (it) => ZT._tabs.find((x) => x.data && x.data.itemID === it.id);
    const readersOf = (it) => Z.Reader._readers.filter((r) => { try { return r.itemID === it.id && !r._isTabClosed; } catch (e) { return false; } });
    const inner = (w = win) => w.document.getElementById("zotero-context-pane-inner");
    /** What Weavero has set on the two decks of `w`'s pane: "" for nothing. */
    const set = (w = win) => { const cp = inner(w); return cp ? [cp._itemPaneDeck, cp._notesPaneDeck].map((d) => (d ? d.style.visibility : "")).join("") : ""; };
    const seenIn = (deck) => { const p = deck.selectedPanel; return !!p && p.getBoundingClientRect().width > 0 && win.getComputedStyle(p).visibility !== "hidden"; };
    /** The item of the pane a person sees beside the tab, null when none is seen. */
    const paneItem = () => (seenIn(inner()._itemPaneDeck) ? inner()._itemPaneDeck.selectedPanel.item.id : null);
    const loaded = (it, ms = 30000) => wvT.waitFor(() => { const t = tabOf(it), r = readersOf(it)[0]; return t && t.type === "reader" && r && r._internalReader ? true : null; }, ms, 50);
    const paneIs = (it) => wvT.waitFor(() => (paneItem() === paperOf(it) ? true : null), 10000, 50);

    before(async function () {
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        other = await wvT.createTestPDFItem("wv-split-other");
        web = await Zotero.Attachments.importFromSnapshotContent({ url: "https://example.com/wv-split-web.html", snapshotContent: wvT.minimalSnapshotHTML("wv-split-web") });
        pdf = await wvT.createTestPDFItem("wv-split-pdf");
        paper = new Zotero.Item("journalArticle");
        paper.setField("title", "WV-TEST a paper with two files");
        await paper.saveTx();
        [first, second] = [await wvT.createTestPDFItem("wv-split-first", { parentItemID: paper.id }), await wvT.createTestPDFItem("wv-split-second", { parentItemID: paper.id })];
        win.ZoteroContextPane.collapsed = false;
    });
    beforeEach(async function () {
        win.ZoteroContextPane.context.mode = "item";
        for (const it of [web, pdf, first, second]) { const t = tabOf(it); if (t) ZT.close(t.id); }
        if (!tabOf(other)) await Z.Reader.open(other.id, null, { openInWindow: false });
        ZT.select(tabOf(other).id);
        assert.isOk(await loaded(other), "fixture: the other tab");
        assert.isOk(await paneIs(other), "fixture: its item pane");
        assert.strictEqual(set(), "", "fixture: nothing hidden");
    });
    after(async function () {
        win.ZoteroContextPane.context.mode = "item";
        for (const it of [web, pdf, first, second, other]) { const t = it && tabOf(it); if (t) ZT.close(t.id); }
        await wvT.erase(web, pdf, first, second, paper, other);
    });

    /** `it` open, in a split `how` unless null, its tab then unloaded, the other one in front, or `front`. */
    async function left(it, how, front = other) {
        await Z.Reader.open(it.id, null, { openInWindow: false });
        assert.isOk(await loaded(it), "fixture: open");
        if (how) {
            const ir = readersOf(it)[0]._internalReader;
            await ir._primaryView.initializedPromise;
            ir[how === "vertical" ? "toggleVerticalSplit" : "toggleHorizontalSplit"](true);
            assert.isOk(await wvT.waitFor(() => (ir.splitType === how ? true : null), 15000, 50), "fixture: split");
            // The second half reports its split 0.3 s after its view last moved (reader.js onChangeViewState), one never moved perhaps not at all.
            const kept = () => { const s = tabOf(it).data.secondViewState; return s && s.splitType === how ? true : null; };
            if (!(await wvT.waitFor(kept, 3000, 50))) ZT.setTabData(tabOf(it).id, { secondViewState: { splitType: how, splitSize: "50%" } });
        }
        if (!tabOf(front)) await Z.Reader.open(front.id, null, { openInWindow: false });
        assert.isOk(await loaded(front), "fixture: the tab in front");
        ZT.select(tabOf(front).id);
        ZT.unload(tabOf(it).id);
        const t = tabOf(it);
        assert.strictEqual(t.type, "reader-unloaded", "fixture: unloaded");
        assert.isOk(await wvT.waitFor(() => (win.document.querySelectorAll('[id="' + t.id + '"]').length === 1 && !readersOf(it).length ? true : null), 5000, 20), "fixture: the old page is gone");
        assert.strictEqual((t.data.secondViewState && t.data.secondViewState.splitType) || null, how, "fixture: its split, as it was left");
        assert.isOk(await paneIs(front), "fixture: the pane of the tab in front");
    }
    /** `host.open` waits for `go()` once. */
    function held(host) {
        const was = host.open; let go = () => {}, asked = false;
        const mine = /** @this {any} */ async function (...args) { if (!asked) { asked = true; await new Promise((r) => { go = () => r(undefined); }); } return was.apply(this, args); };
        host.open = mine;
        return { go: () => go(), asked: () => asked, off: () => { go(); if (host.open === mine) host.open = was; } };
    }

    for (const how of ["vertical", "horizontal"]) {
        it("a web page left in a " + how + " split, which Zotero does not open: the other tab's paper is not seen beside it, nor after that tab and back", async function () {
            await left(web, how);
            ZT.select(tabOf(web).id);
            await wvT.sleep(300);   // fixed-wait: a pane that must not be there has nothing to wait for.
            assert.isNull(paneItem(), "no other paper's pane");
            assert.isOk(await wvT.waitFor(() => { const r = readersOf(web)[0]; return r && r._iframeWindow && r._iframeWindow.document.querySelector("#primary-view iframe") ? true : null; }, 10000, 50), "fixture: its first half is made");
            await wvT.sleep(1000);   // fixed-wait: the end of a start that fails tells nobody.
            assert.strictEqual(tabOf(web).type, "reader-loading", "fixture: Zotero has not opened it");
            assert.isNull(paneItem(), "still none");
            ZT.select(tabOf(other).id);
            assert.isOk(await paneIs(other), "the other tab has its own");
            assert.strictEqual(set(), "", "and nothing hidden");
            ZT.select(tabOf(web).id);
            await wvT.sleep(300);   // fixed-wait: the same.
            assert.isNull(paneItem(), "none, back on the page");
            ZT.close(tabOf(web).id);
            await wvT.waitFor(() => (set() === "" ? true : null), 5000, 50);
            assert.strictEqual(set(), "", "the page closed: nothing hidden");
        });
    }

    it("a PDF left in a split, still loading: no other paper's pane, nor its notes; its own pane once it is there, and nothing hidden from then on", async function () {
        await left(pdf, "vertical");
        const h = held(Z.Reader), cp = win.ZoteroContextPane.context;
        try {
            ZT.select(tabOf(pdf).id);
            assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
            await wvT.sleep(300);   // fixed-wait: a pane that must not be there has nothing to wait for.
            assert.isNull(paneItem(), "no other paper's pane");
            cp.mode = "notes";
            await wvT.sleep(300);   // fixed-wait: the same.
            assert.isFalse(seenIn(inner()._notesPaneDeck), "nor its notes");
            cp.mode = "item";
            h.go();
            assert.isOk(await loaded(pdf), "loaded");
            assert.isOk(await paneIs(pdf), "its own item pane, not " + paneItem());
            assert.strictEqual(set(), "", "the pane is right: nothing hidden");
            for (const it of [other, pdf]) {
                ZT.select(tabOf(it).id);
                assert.isOk(await paneIs(it), "each tab its own");
                assert.strictEqual(set(), "", "nothing hidden");
            }
        }
        finally { h.off(); }
    });

    it("a document left in a split whose item Zotero has not loaded yet: no other paper's pane beside it either", async function () {
        await left(pdf, "vertical");
        const h = held(Z.Reader), items = /** @type {any} */ (Zotero.Items), get = items.get, deck = inner()._itemPaneDeck;
        try {
            ZT.select(tabOf(pdf).id);
            assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
            await wvT.sleep(300);   // fixed-wait: Zotero's own answer to the select.
            deck.style.visibility = "";
            // As dataObjects.js answers for an item that is there and not loaded.
            items.get = function (id) { if (id === pdf.id) throw new Error("wv-test: item not yet loaded"); return get.call(this, id); };
            inner()._selectItemContext(ZT.selectedID);
            assert.strictEqual(deck.style.visibility, "hidden");
        }
        finally { items.get = get; h.off(); }
        assert.isOk(await loaded(pdf), "loaded");
        assert.isOk(await paneIs(pdf), "its own item pane, not " + paneItem());
        assert.strictEqual(set(), "", "nothing hidden");
    });

    it("two files of one paper, the second left in a split: the pane is the right one from the start, and is not hidden", async function () {
        await left(second, "vertical", first);
        const h = held(Z.Reader);
        try {
            ZT.select(tabOf(second).id);
            assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
            await wvT.sleep(300);   // fixed-wait: nothing must happen.
            assert.deepEqual([paneItem(), set()], [paper.id, ""], "their paper, seen");
            h.go();
            assert.isOk(await loaded(second), "loaded");
            assert.isOk(await paneIs(second), "still their paper, not " + paneItem());
            assert.strictEqual(set(), "", "nothing hidden");
        }
        finally { h.off(); }
    });

    it("a note of its own open in the pane: it stays beside a PDF left in a split, still loading, as Zotero keeps it from tab to tab", async function () {
        const note = new Zotero.Item("note");
        note.setNote("<p>WV-TEST a note of its own</p>");
        await note.saveTx();
        await left(pdf, "vertical", first);
        const h = held(Z.Reader), cp = win.ZoteroContextPane.context;
        let ctx = null;
        try {
            cp.mode = "notes";
            ctx = await wvT.waitFor(() => inner()._notesPaneDeck.selectedPanel, 5000, 20);
            ctx._setPinnedNote(note);
            assert.strictEqual(ctx.mode, "standaloneNote", "fixture: a note of no paper");
            ZT.select(tabOf(pdf).id);
            assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
            await wvT.sleep(300);   // fixed-wait: nothing must happen.
            assert.deepEqual([ctx.mode, seenIn(inner()._notesPaneDeck)], ["standaloneNote", true], "the note is seen");
            assert.strictEqual(inner()._itemPaneDeck.style.visibility, "hidden", "the other paper's pane is not there to come back to");
            h.go();
            assert.isOk(await loaded(pdf), "loaded");
            assert.isOk(await wvT.waitFor(() => (set() === "" ? true : null), 5000, 50), "nothing hidden");
        }
        finally {
            h.off();
            if (ctx) { if (ctx.standaloneEditor) ctx.standaloneEditor.remove(); ctx.standaloneEditor = undefined; ctx.mode = "notesList"; }
            await wvT.erase(note);
        }
    });

    it("a PDF without a split, still loading: nothing is hidden, the pane is as Zotero leaves it", async function () {
        await left(pdf, null);
        const h = held(Z.Reader);
        try {
            ZT.select(tabOf(pdf).id);
            assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
            await wvT.sleep(300);   // fixed-wait: nothing must happen.
            assert.strictEqual(set(), "", "nothing hidden");
            h.go();
            assert.isOk(await loaded(pdf), "loaded");
            assert.isOk(await paneIs(pdf), "its own item pane, not " + paneItem());
            assert.strictEqual(set(), "", "nothing hidden");
        }
        finally { h.off(); }
    });

    it("a split PDF in a window of its own: nothing is hidden there, nor in the main window", async function () {
        let r = null;
        try {
            r = await Z.Reader.open(pdf.id, null, { openInWindow: true });
            r = r || (await wvT.waitFor(() => readersOf(pdf)[0], 15000, 50));
            assert.isOk(await wvT.waitFor(() => (r._internalReader && r._window ? true : null), 30000, 50), "fixture: open");
            const w = r._window;
            assert.notStrictEqual(w, win, "fixture: a window of its own");
            await r._internalReader._primaryView.initializedPromise;
            r._internalReader.toggleVerticalSplit(true);
            assert.isOk(await wvT.waitFor(() => (r._internalReader.splitType === "vertical" ? true : null), 15000, 50), "fixture: split");
            await wvT.sleep(1000);   // fixed-wait: nothing must happen.
            assert.deepEqual([set(w), set()], ["", ""], "nothing hidden");
        }
        finally {
            const w = r && r._window;
            if (w && w !== win) { w.close(); await wvT.waitFor(() => (w.closed ? true : null), 10000, 50); }
            win.focus();
        }
    });

    it("Weavero switched off while the pane is hidden: it is there again", async function () {
        await left(pdf, "vertical");
        const h = held(Z.Reader), p = Z.Weavero.plugin;
        try {
            ZT.select(tabOf(pdf).id);
            assert.isOk(await wvT.waitFor(() => (h.asked() ? true : null), 5000, 20), "fixture: its load is held");
            assert.isOk(await wvT.waitFor(() => (set() ? true : null), 5000, 20), "hidden");
            // The pane's part alone: the layers of Zotero_Tabs, taken off and put back, came back in another order, which
            // window-unwire.spec.js then found.
            p._wvUnwireRestoreTracing({ document: win.document, Zotero_Tabs: {} });
            assert.strictEqual(set(), "", "nothing left hidden");
        }
        finally { p._wvWireRestoreTracing(win); h.off(); }
        assert.isOk(await loaded(pdf), "loaded");
    });
});
