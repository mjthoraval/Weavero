/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// Zotero's item pane beside Weavero's page tabs, with Researchers switched off since the start: put away while the Library Overview or the Suggested
// tab is in front, there again in a PDF's tab, never in the way from one page tab to the other. With Researchers on, its own listeners do it too
// (people-pane-sync.spec.js): here they are taken away, as a start without Researchers leaves the window.
describe("Weavero — the item pane beside the page tabs, Researchers off", function () {
    this.timeout(90000);
    const MARK = "wv-people-paneoff", KEY = "lazy:people-selchange";
    let wv, win, Z, reader, on;
    const user = () => Zotero.Libraries.userLibraryID, off = () => win.document.documentElement.hasAttribute(MARK);
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 10000, 30).then((r) => assert.isOk(r, what));
    const shown = () => { const p = win.document.getElementById("zotero-context-pane"); return !!p && win.getComputedStyle(p).display !== "none"; };
    const PAGES = {
        "the Library Overview": { open: () => wv._wvLoOpen(win, { scope: { lib: user() } }), id: () => wv._wvLoTabID(win) },
        "the Suggested tab": { open: () => wv._wvSgOpen(win, { base: { kind: "library", lib: user() } }), id: () => wv._wvSgTabID(win) },
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvLoOpen", "_wvLoTabID", "_wvLoClose", "_wvSgOpen", "_wvSgTabID", "_wvSgClose", "_wvPeopleApply", "_wvPeopleTabClose"]) wvT.method(m);
        win = Zotero.getMainWindow();
        Z = win.Zotero_Tabs;
        on = Zotero.Prefs.get("weavero.enablePeople");
        const att = await wvT.createTestPDFItem("wv-page-pane");
        reader = await wvT.openReaderTab(att.id);
        wv._wvPeopleTabClose(win);
        Zotero.Prefs.set("weavero.enablePeople", false);
        await wvT.sleep(300);   // fixed-wait: the setting is applied.
        if (wv._wvPpObserverID) { Zotero.Notifier.unregisterObserver(wv._wvPpObserverID); wv._wvPpObserverID = null; }
        wvT.lib().wvUnlisten(win.document.getElementById("tabs-deck"), KEY);
    });
    afterEach(() => { wv._wvLoClose(win); wv._wvSgClose(win); });
    after(function () {
        if (on === undefined) Zotero.Prefs.clear("weavero.enablePeople"); else Zotero.Prefs.set("weavero.enablePeople", on);
        wv._wvPeopleApply();
        win.document.documentElement.removeAttribute(MARK);
        try { wvT.closeReaderTab(reader); } catch (e) { Zotero.debug("page-tabs-pane.spec: " + e); }
    });

    for (const [name, page] of Object.entries(PAGES)) it(name + " in front, then the PDF's tab: its item pane is there", async function () {
        Z.select(reader.tabID);
        await until(() => !off() && shown(), "fixture: the pane beside the PDF");
        page.open();
        await until(() => Z.selectedID === page.id() && off() && !shown(), "put away beside the page");
        Z.select(reader.tabID);
        await until(() => Z.selectedID === reader.tabID && !off() && shown(), "there again beside the PDF");
        Z.select(page.id());
        await until(() => off() && !shown(), "and away again");
    });

    it("from one page tab to the other it stays away, at every moment", async function () {
        const [lo, sg] = Object.values(PAGES), root = win.document.documentElement, seen = [];
        lo.open();
        sg.open();
        await until(() => Z.selectedID === sg.id() && off(), "both open");
        const mo = new win.MutationObserver(() => seen.push(off()));
        mo.observe(root, { attributes: true, attributeFilter: [MARK] });
        try {
            for (const x of [lo, sg, lo]) { Z.select(x.id()); await wvT.sleep(200); assert.isTrue(off(), "away"); }   // fixed-wait: every listener was told of the tab.
            assert.notInclude(seen, false);
        }
        finally { mo.disconnect(); }
    });
});
