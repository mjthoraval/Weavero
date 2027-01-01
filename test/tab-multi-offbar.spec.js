/* global describe, it, before, afterEach, after, assert, Zotero, wvT */
// Several tabs selected and one of them dragged out of the window (scan of 31 Dec 2026, finding C1). A Zotero with its own
// windows moves that one alone, a loaded reader only once the new window is open; until then it is still in the bar, and the
// others were given its place and its group: loose, it took them out of theirs. Here the drag has ended off the bar and the
// tab is still there.
describe("Weavero — several tabs, the drag ended off the bar: the others keep their group", function () {
    this.timeout(60000);
    const NAME = "WV off bar";
    const pdfs = [];
    let wv, win, ZT, first;
    const mine = () => ZT._tabs.filter((t) => t.data && pdfs.some((p) => p.id === t.data.itemID));
    const tabOf = (p) => mine().find((t) => t.data.itemID === p.id);
    const drawn = (id) => win.document.querySelector("#tab-bar-container .tab[data-id='" + id + "']");
    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; first = ZT.selectedID;
        for (const m of ["_wvTabGroupDnDDragEnd", "_wvTabGroupStamp"]) wvT.method(m);
        for (const n of "ABC") pdfs.push(await wvT.createTestPDFItem("wv-offbar-" + n));
    });
    afterEach(async () => {
        win._wvTabGroupDragTabID = null; win._wvMultiDragIDs = null; win._wvTabDragLastX = null; win._wvGapResult = null;
        const ids = mine().map((t) => t.id);
        if (ids.length) ZT.close(ids);
        for (const g of wv._tabGroupsGet().filter((x) => x.name === NAME)) wv._tabGroupDelete(g.id);
        await wvT.waitFor(() => !mine().length, 5000);
    });
    after(async () => { try { ZT.select(first); } catch (e) {} await wvT.erase(...pdfs); });

    // The last two: the last place in the bar is still kept, and the gap shown there would put the tab in the group, as a
    // quick drag over the window's top edge may leave them. The page's own point is then above the page, or (0,0).
    const WAYS = [["", false, false], [", up and out from inside the bar", true, false], [", the same with no point in the page", true, true]];
    for (const [how, kept, zero] of WAYS) it("a loose tab dragged off, two of a group selected with it" + how, async () => {
        const g = wv._tabGroupCreate(NAME, wv._wvTabGroupNextColor());
        for (const p of pdfs) {
            await Zotero.Reader.open(p.id, null, { openInBackground: true });
            assert.isOk(await wvT.waitFor(() => tabOf(p), 10000), "fixture: the tab");
        }
        const [a, b, loose] = pdfs.map((p) => tabOf(p).id);
        for (const id of [a, b]) wv._wvTabGroupAddTab(win, id, g.id);
        wv._wvTabGroupApplyEverywhere();
        const groupOf = (id) => wv._wvTabGroupStamp(ZT._tabs.find((t) => t.id === id)) || null;
        const order = () => ZT._tabs.map((t) => t.id);
        assert.deepEqual([a, b, loose].map(groupOf), [g.id, g.id, null], "fixture: two in the group, one loose");
        // The bar draws a new tab a moment after it is in the list.
        assert.isOk(await wvT.waitFor(() => [a, b, loose].every((id) => { const el = drawn(id); return el && el.getBoundingClientRect().width > 0; }), 10000), "fixture: the three tabs are drawn");
        const was = order();
        for (const id of [a, b]) drawn(id).classList.add("wv-drag-stowed");
        win._wvTabGroupDragTabID = loose;
        win._wvMultiDragIDs = [a, b];
        const box = drawn(loose).getBoundingClientRect(), x = Math.round(box.left + box.width / 2);
        win._wvTabDragLastX = kept ? x : null;   // null: the pointer has left the bar
        const at = ZT._tabs.findIndex((t) => t.id === b);
        win._wvGapResult = kept ? { slot: at, joinGroupId: g.id, firstNonPinnedZIdx: ZT._tabs.filter((t) => t.pinned).length, draggedPinned: false } : null;
        wv._wvTabGroupDnDDragEnd(win, { clientX: zero ? 0 : kept ? x : -500, clientY: zero ? 0 : -500, screenX: kept ? Math.round(win.mozInnerScreenX + x) : win.screenX - 500,
            screenY: win.screenY - 40, dataTransfer: { dropEffect: "none", mozUserCancelled: false } });
        assert.isOk(await wvT.waitFor(() => !win.document.querySelector("#tab-bar-container .tab.wv-drag-stowed"), 5000), "the others are shown again");
        await wvT.sleep(400);   // fixed-wait: what the drag leaves is written 150 ms after it, there is no event to wait for
        assert.isOk(ZT._tabs.find((t) => t.id === loose), "fixture: the dragged tab is still in the bar");
        assert.deepEqual([a, b, loose].map(groupOf), [g.id, g.id, null], "the others are in their group");
        assert.deepEqual(order(), was, "and in their places");
    });
});
