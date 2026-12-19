/* global describe, it, before, after, assert, Zotero, wvT */
// The reference card keeps its place when its abstract opens ("More") and closes ("Less").
// MJT 2026-12-18, a reference mark in the lower half of the screen: "The window is jumping
// place when expanding the abstract". The card's menu is placed by Gecko at a screen point;
// grown past the screen's end, it is flipped to the point's other side, over the lines above
// the mark (nsMenuPopupFrame.cpp FlipOrResize). The abstract now opens into the room the menu
// has on its side and scrolls inside (refs.ts refsCardOpenInPlace).
// The menu is opened under a stand-in mark put at a chosen height of the SCREEN, whatever the
// window's own size; every expectation is derived from what the run measures.
describe("Weavero — references: the card keeps its place when its abstract opens and closes", function () {
    this.timeout(120000);
    let wv, win, doc, item, mark;
    const made = [];
    const LONG = ("We study drops falling on a plate heated above the Leidenfrost point inside a vacuum chamber. "
        + "High-speed imaging resolves the first microseconds of the impact, and simulations reproduce the shapes measured. "
        + "The maximal spreading follows a scaling law derived from an energy balance that includes the vapour layer. "
        + "Three regimes are separated by critical impact velocities, and a model explains the transitions between them. ").repeat(5);

    const screenEnd = () => win.screen.availTop + win.screen.availHeight;
    const absOf = (m) => m.querySelector(".wv-refs-card-abs");
    const moreOf = (m) => m.querySelector(".wv-refs-card-more");
    /** The menu on the screen: its frame's place (layout) and its window's (the widget). */
    function place(m) {
        const r = m.getBoundingClientRect(), o = m.getOuterScreenRect();
        return { top: win.mozInnerScreenY + r.top, bottom: win.mozInnerScreenY + r.bottom, wTop: o.top, wBottom: o.bottom, abs: absOf(m).getBoundingClientRect().height };
    }
    /** The card's menu under a mark whose lower edge is at the screen's `y` (`at`: at that point, a right-click). */
    async function openAt(y, at) {
        mark.style.top = (y - 10 - win.mozInnerScreenY) + "px";
        const x = win.mozInnerScreenX + 40;
        wv._wvRefsMenu({ _window: win, itemID: null, tabID: null }, [item.id], "none", mark, at ? { at: [x, y] } : undefined);
        const m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(m, "the menu on screen");
        await wvT.sleep(300);   // fixed-wait: the menu's window settles at its first place
        assert.isFalse(moreOf(m).hidden, "fixture: a cut abstract, More there");
        return m;
    }
    async function closeMenu(m) {
        try { m.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 20);
    }
    /** A click on More / Less: the menu's place in the same task, and once settled. */
    async function press(m) {
        moreOf(m).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, view: win, button: 0 }));
        const now = place(m);
        await wvT.sleep(300);   // fixed-wait: a move of the menu's window would show by then
        return { now, then: place(m) };
    }
    function kept(p0, p, edge, what) {
        const w = edge === "top" ? "wTop" : "wBottom";
        const say = what + ": " + JSON.stringify({ before: p0, after: p, screen: [win.screen.availTop, screenEnd()] });
        assert.approximately(p.now[edge], p0[edge], 1, "the menu's " + edge + " at once, " + say);
        assert.approximately(p.then[edge], p0[edge], 1, "the menu's " + edge + " after, " + say);
        assert.approximately(p.then[w], p0[w], 1, "its window's " + edge + ", " + say);
    }
    /** The collapsed menu's height and how far its top is from the point it opens at. */
    async function measure(at) {
        const y = win.screen.availTop + 60;
        const m = await openAt(y, at);
        try { const p = place(m); return { h: p.bottom - p.top, off: p.top - y }; }
        finally { await closeMenu(m); }
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvRefsMenu");
        win = Zotero.getMainWindow(); doc = win.document;
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "WV-TEST the card keeps its place");
        item.setField("date", "2016");
        item.setField("abstractNote", LONG);
        item.setCreators([{ creatorType: "author", lastName: "Adams", firstName: "J." }]);
        await item.saveTx();
        made.push(item);
        mark = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        mark.id = "wv-test-jump-mark";
        mark.style.cssText = "position: fixed; left: 40px; top: 0; width: 10px; height: 10px; visibility: hidden; pointer-events: none;";
        doc.documentElement.appendChild(mark);
    });
    after(async function () {
        const p = doc && doc.getElementById("wv-refs-menu");
        if (p) await closeMenu(p);
        if (mark) mark.remove();
        await wvT.erase(...made);
    });

    for (const at of [false, true]) {
        const how = at ? "a right-click's menu" : "a mark's menu";
        for (const room of [60, 4]) {
            it(how + " with " + room + " px left under it: More and Less keep its top where it is, the abstract scrolls inside", async function () {
                const { h, off } = await measure(at);
                const m = await openAt(Math.floor(screenEnd() - h - off - room), at);
                try {
                    const p0 = place(m);
                    const left = screenEnd() - p0.bottom;
                    assert.ok(left >= room - 2 && left <= room + 2, "fixture: the room under the menu (" + left + ", " + JSON.stringify(p0) + ")");
                    const open = await press(m);
                    kept(p0, open, "top", "More");
                    assert.isAtMost(open.then.bottom, screenEnd() + 1, "on the screen whole: " + JSON.stringify(open.then));
                    assert.approximately(open.then.abs, p0.abs + left, 3, "the abstract takes the room there is");
                    const a = absOf(m);
                    assert.equal(win.getComputedStyle(a).overflowY, "auto");
                    a.scrollTop = 1e6;
                    assert.isAbove(a.scrollTop, 0, "its end is a scroll away");
                    assert.approximately(a.scrollTop + a.clientHeight, a.scrollHeight, 2);
                    const less = await press(m);
                    kept(p0, less, "top", "Less");
                    assert.approximately(less.then.bottom, p0.bottom, 1, "back to its size");
                    assert.equal(absOf(m).scrollTop, 0, "the abstract's first lines again");
                    const again = await press(m);
                    kept(p0, again, "top", "More again");
                    assert.approximately(again.then.abs, open.then.abs, 1, "the same room again");
                }
                finally { await closeMenu(m); }
            });
        }
    }

    it("room enough under it: the abstract opens to its whole 18 lines' height, the top in place", async function () {
        const m = await openAt(win.screen.availTop + 60, false);
        try {
            const p0 = place(m);
            const open = await press(m);
            kept(p0, open, "top", "More");
            const a = absOf(m);
            assert.approximately(open.then.abs, 18 * parseFloat(win.getComputedStyle(a).fontSize), 1, "18em");
            kept(p0, await press(m), "top", "Less");
        }
        finally { await closeMenu(m); }
    });

    it("opened above its mark (no room under it): it grows up from the mark, its bottom in place", async function () {
        const y = screenEnd() - 30;
        const m = await openAt(y, false);
        try {
            const p0 = place(m);
            // Off macOS Gecko flips the menu over the lines above the mark. On macOS it never flips a
            // menu opened at a screen point vertically (nsMenuPopupFrame.cpp, XP_MACOSX: tooltips
            // only) and slides it up, its bottom on the screen's end (FlipOrResize, no flip): the
            // 1.3.8 CI's macOS runner, {"top":558,"bottom":708} with the screen's end at 708. Either
            // way the menu's top is above the point and it has no room under it.
            if (Zotero.isMac) {
                assert.isBelow(p0.top, y - 20, "fixture: the menu slid up from its point (" + JSON.stringify(p0) + ")");
                assert.approximately(p0.bottom, screenEnd(), 1, "fixture: the menu at the screen's end (" + JSON.stringify(p0) + ")");
            }
            else assert.isAtMost(p0.bottom, screenEnd() - 20, "fixture: the menu above its mark (" + JSON.stringify(p0) + ")");
            const open = await press(m);
            kept(p0, open, "bottom", "More");
            assert.isAbove(open.then.abs, p0.abs + 20, "the abstract opened");
            kept(p0, await press(m), "bottom", "Less");
        }
        finally { await closeMenu(m); }
    });
});
