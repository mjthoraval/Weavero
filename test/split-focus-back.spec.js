/* global describe, it, before, after, afterEach, assert, Zotero, wvT, Services */
// A focus landing in a side of a split selects its tab (tab-split.ts _wvTabSplitWirePanel). A target opened beside
// the library is selected while the focus is still in the items list, until its reader has loaded; leaving Zotero
// for another window and coming back then put the focus back in the list, and that selected the library again
// (2026-12-27: the old intermittent of open-where.spec.js, "Ctrl/Cmd+click on a link in a side of a pair").
describe("Weavero — split view: coming back to the window does not change the side", function () {
    this.timeout(120000);
    let wv, win, doc, ZT, pdf, L, t, prevSplit, hook = null;
    const sleep = (ms) => wvT.sleep(ms);
    const tree = () => doc.getElementById(win.ZoteroPane.itemsView.id);
    const active = () => Services.focus.activeWindow === win;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        if (typeof wv._wvTabSplitCreate !== "function") wvT.absent("plugin._wvTabSplitCreate");
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        prevSplit = Zotero.Prefs.get("weavero.enableSplitView");
        Zotero.Prefs.set("weavero.enableSplitView", true);
        pdf = await wvT.createTestPDFItem("wv-split-focus");
        L = ZT._tabs.find((x) => String(x.type).startsWith("library"));
        await Zotero.Reader.open(pdf.id, null, { openInWindow: false });
        assert.isOk(await wvT.waitFor(() => (t = ZT._tabs.find((x) => x.data && x.data.itemID === pdf.id)), 20000), "fixture: the PDF's tab");
        assert.isOk(wv._wvTabSplitCreate(win, L.id, t.id, { select: "left" }), "fixture: the library beside the PDF");
        await sleep(1500);   // fixed-wait: the reader's own start takes the focus when it likes
    });
    afterEach(() => { if (hook) ZT._getHook = hook; hook = null; });
    after(async function () {
        if (!win) return;
        for (const s of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, s.id);
        if (t) ZT.close(t.id);
        ZT.select(L.id);
        await wvT.erase(pdf);
        if (prevSplit === undefined) Zotero.Prefs.clear("weavero.enableSplitView"); else Zotero.Prefs.set("weavero.enableSplitView", prevSplit);
        Zotero.Prefs.clear("weavero.tabSplits");
    });

    /** The PDF's side selected, the focus still in the items list: its reader has not taken it yet. */
    async function listFocusedPDFSelected() {
        assert.isOk(await wvT.waitFor(() => active() || (win.focus(), null), 10000, 100), "fixture: the window active");
        ZT.select(L.id);
        await sleep(300);   // fixed-wait: Zotero's own focus after a selection
        tree().focus();
        await sleep(200);   // fixed-wait: the same
        assert.strictEqual(ZT.selectedID, L.id, "fixture: the library side selected");
        hook = ZT._getHook;
        ZT._getHook = function (...a) { return a[1] === "refocus" ? () => {} : hook.apply(this, a); };
        ZT.select(t.id);
        await sleep(300);   // fixed-wait: nothing must move the focus
        assert.strictEqual(ZT.selectedID, t.id, "fixture: the PDF selected");
        assert.strictEqual(doc.activeElement, tree(), "fixture: the focus still in the items list");
    }

    it("another window and back, the focus still in the library's list: the PDF stays selected", async () => {
        await listFocusedPDFSelected();
        const other = win.openDialog("about:blank", "", "chrome,width=200,height=100");
        try {
            // Asked again until it holds: a focus asked before the window is on screen can be lost, and with no window
            // manager (GitHub's Ubuntu) nothing else activates it (red there on Zotero 10, 2026-12-28).
            assert.isOk(await wvT.waitFor(() => !active() || (other.focus(), null), 10000, 100), "fixture: another window active");
            await sleep(200);   // fixed-wait: the leaving's own events
        }
        finally { other.close(); }
        assert.isOk(await wvT.waitFor(() => active() || (win.focus(), null), 10000, 100), "fixture: back");
        await sleep(500);   // fixed-wait: where nothing must happen there is nothing to wait for
        assert.strictEqual(doc.activeElement, tree(), "fixture: the focus is back in the list");
        assert.strictEqual(ZT.selectedID, t.id, "the PDF still selected");
    });

    /** The focus moved by the user's own key or press: by itself, so soon after, it selects nothing (split-focus-late.spec.js). */
    function userFocus(el) {
        const input = win.windowUtils.setHandlingUserInput(true);
        try { el.focus(); } finally { input.destruct(); }
    }

    it("a focus that moves into the library's side selects it, the list it was left on included", async () => {
        await listFocusedPDFSelected();
        userFocus(doc.getElementById("zotero-tb-search-textbox"));
        assert.isOk(await wvT.waitFor(() => ZT.selectedID === L.id, 5000), "the search field");
        ZT.select(t.id);
        await sleep(300);   // fixed-wait: Zotero's own focus after a selection
        userFocus(tree());
        assert.isOk(await wvT.waitFor(() => ZT.selectedID === L.id, 5000), "the items list");
    });
});
