/* global describe, it, before, assert, Zotero, wvT */

// A page tab of Weavero's -- the Library Overview, Suggested, Researchers -- that is the only tab of its window, closed by Weavero (its switch, a stop,
// an update): the window stays, on a library tab. Zotero 11 closes a window whose last tab goes (tabs.js close); on Zotero 10 the library tab
// is always there. src/lib/windows.ts wvClosePageTab.
describe("Weavero \u2014 a page tab alone in its window is closed without the window", function () {
    this.timeout(90000);
    let wv;
    const user = () => Zotero.Libraries.userLibraryID;
    const PAGES = [
        ["the Library Overview", (w) => wv._wvLoOpen(w, { scope: { lib: user() } }), (w) => wv._wvLoClose(w), "wvlibover"],
        ["Suggested", (w) => wv._wvSgOpen(w, { base: { kind: "library", lib: user() } }), (w) => wv._wvSgClose(w), "wvsuggested"],
        ["Researchers", (w) => wv._wvPeopleTabOpen(w, {}), (w) => wv._wvPeopleTabClose(w), "wvpeople"],
    ];

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLoOpen", "_wvLoClose", "_wvSgOpen", "_wvSgClose", "_wvPeopleTabOpen", "_wvPeopleTabClose"]) wvT.method(m);
    });

    for (const [what, open, close, type] of PAGES) it(what + ": the window is there, with a library to work in", async function () {
        const w = await wvT.openMainWindow();
        assert.isOk(w, "a second window");
        try {
            const T = w.Zotero_Tabs, libs = () => T._tabs.filter((t) => String(t.type).startsWith("library")), page = () => T._tabs.filter((t) => String(t.type).startsWith(String(type)));
            /** @type {any} */ (open)(w);
            assert.lengthOf(page(), 1, "fixture: its tab");
            if (wvT.nativeWindows()) { for (const t of libs()) T.close(t.id); assert.lengthOf(T._tabs, 1, "fixture: alone"); }
            /** @type {any} */ (close)(w);
            assert.isFalse(w.closed, "the window is open");
            assert.deepEqual([page().length, libs().length, T.selectedID === libs()[0].id], [0, 1, true], "a library tab in front");
            assert.isOk(await wvT.waitFor(() => wvT.paneViewsReady(w), 25000, 50), "its lists are there");
            assert.isFalse(w.document.documentElement.hasAttribute("wv-people-paneoff"), "the item pane too");
        }
        finally { if (!w.closed) w.close(); await wvT.waitFor(() => w.closed, 8000); await wvT.closedMainWindowsGone(); }
    });
});
