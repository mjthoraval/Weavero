/* global describe, it, before, afterEach, after, assert, Zotero, wvT */
// A tab group closed while one of its tabs is shown leaves no item pane behind. Its tabs were closed one by one, the shown
// one among them: each close showed the next tab of the group, and Zotero made that tab's item pane once it was closed too
// (contextPane.js _handleTabSelect waits, then adds it). The pane, its note editor with it, stayed as long as the window.
describe("Weavero — a tab group closed while it is shown leaves no item pane behind", function () {
    this.timeout(120000);
    const pdfs = [];
    let wv, win, ZT, first, had;
    const mine = () => ZT._tabs.filter((t) => t.data && pdfs.some((p) => p.id === t.data.itemID));
    /** The item panes under a tab id that is gone. */
    const left = () => {
        const ids = new Set(ZT._tabs.map((t) => t.id));
        return [...win.document.querySelectorAll("item-details[data-tab-id]")].map((el) => el.dataset.tabId).filter((id) => !ids.has(id) && !had.has(id));
    };
    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; first = ZT.selectedID;
        for (const n of "ABCD") pdfs.push(await wvT.createTestPDFItem("wv-panes-" + n));
        had = new Set();
        had = new Set(left());   // what an earlier file left is not this one's
    });
    afterEach(async () => {
        const ids = mine().map((t) => t.id);
        if (ids.length) ZT.close(ids);
        for (const g of wv._tabGroupsGet().filter((x) => x.name === "WV panes")) wv._tabGroupDelete(g.id);
        await wvT.waitFor(() => !mine().length, 5000);
    });
    after(async () => { try { ZT.select(first); } catch (e) {} await wvT.erase(...pdfs); });

    for (const [name, how] of [["Close", "_wvTabGroupCloseTabs"], ["Save and Close", "_wvTabGroupSaveAndClose"]]) {
        it(name + ", the second of four tabs shown", async () => {
            const g = wv._tabGroupCreate("WV panes", wv._wvTabGroupNextColor());
            for (const p of pdfs) {
                await Zotero.Reader.open(p.id, null, { openInBackground: true });
                const t = await wvT.waitFor(() => mine().find((x) => x.data.itemID === p.id), 10000);
                wv._wvTabGroupAddTab(win, t.id, g.id);
            }
            wv._wvTabGroupApplyEverywhere();
            const shown = mine().find((t) => t.data.itemID === pdfs[1].id).id;
            ZT.select(shown);
            assert.isOk(await wvT.waitFor(() => win.document.querySelector("item-details[data-tab-id='" + shown + "']"), 10000), "fixture: the shown tab's item pane");
            wv[how](win, g.id);
            assert.isOk(await wvT.waitFor(() => !mine().length, 10000), "the group is closed");
            await wvT.sleep(1000);   // fixed-wait: a pane may still come, there is no event to wait for
            assert.deepEqual(left(), [], "item panes under a tab id that is gone");
        });
    }
});
