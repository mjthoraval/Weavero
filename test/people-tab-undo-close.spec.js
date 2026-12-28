/* global describe, it, before, assert, Zotero, wvT */
// Ctrl+Shift+T reopens a closed Researchers (People) tab (GUI exploration A3, 2026-12-13, linux-a
// station, Zotero 11.0-beta.10 + Weavero 1.3.3): File > Researchers, Ctrl+W, Ctrl+Shift+T -- nothing
// reopened, twice, while a reader tab came back. Zotero keeps every tab closed without
// `skipHistory` for undoClose and reopens it through the hook of its type (tabs.js
// `tabHooks.undoClose`, Zotero 10 and 11); "wvpeople" had none, so `_getHook` answered a no-op and
// the press was used up. Weavero now gives the type a hook (lib/tab-session.ts, the wiring table's
// `tab-session-hooks`): the window's People tab comes back where it was, and Zotero selects it.
describe("Weavero — Ctrl+Shift+T reopens a closed People tab (A3)", function () {
    this.timeout(60000);
    let wv, win;
    const isPp = (t) => /^wvpeople(-|$)/.test(String((t && t.type) || ""));
    const ppTab = () => win.Zotero_Tabs._tabs.find(isPp) || null;

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleOn"]) wvT.method(m);
        if (!wv._wvPeopleOn()) wvT.absent("enablePeople on by default");
        win = wvT.win();
    });

    it("the People tab closed as Ctrl+W closes it comes back, selected, at its place", async function () {
        const Z = win.Zotero_Tabs;
        const libTab = Z._tabs.find(t => String(t.type).startsWith("library"));
        Z.select(libTab.id);
        const t = wv._wvPeopleTabOpen(win);
        assert.ok(t && isPp(t), "fixture: the People tab is open");
        await wvT.waitFor(() => Z.selectedID === t.id, 4000, 30);
        const index = Z._tabs.findIndex(x => x.id === t.id);
        try {
            // What Ctrl+W runs (Zotero's close of the selected tab), history kept.
            Z.close(t.id);
            assert.isOk(await wvT.waitFor(() => !ppTab(), 4000, 30), "fixture: the People tab is closed");
            await Z.undoClose();
            const back = await wvT.waitFor(() => ppTab(), 6000, 50);
            assert.ok(back, "Ctrl+Shift+T (Zotero_Tabs.undoClose) brought the People tab back; tabs now: "
                + JSON.stringify(Z._tabs.map(x => x.type)));
            assert.strictEqual(Z._tabs.findIndex(x => x.id === back.id), index, "at the place it was closed from");
            assert.isOk(await wvT.waitFor(() => Z.selectedID === back.id, 4000, 30), "and selected, as Zotero selects the tab it reopened");
            const box = win.document.getElementById(back.id);
            assert.ok(box && box.getAttribute("data-wv-people") === "true", "a People tab Weavero renders");
        }
        finally {
            try { if (ppTab() && typeof wv._wvPeopleTabClose === "function") wv._wvPeopleTabClose(win); } catch (e) {}
            try { Z.select(libTab.id); } catch (e) {}
        }
    });
});
