/* global describe, it, before, assert, Zotero */

// Survey 2026-10-06, the fixes that need two windows or a drag to exercise
// for real. These are SOURCE contracts (the shape each fix must keep), not
// behavioural tests: the behaviour is in docs/resilience-testing.md under
// "Moves never lose tabs". Each assertion fails on the pre-fix code.

describe("Weavero — stuck-state and tab-loss contracts", () => {
    let wv;
    const count = (s, needle) => s.split(needle).length - 1;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');
    });

    it("the final-apply backstop releases the hold (filter stale-keep repair stays alive)", () => {
        const s = wvT.src("_wvArmFinalApply");
        // The hold is the window's episode's own since 2026-11-11 (`st.hold`;
        // `_wvFAHold` before).
        assert.isAtLeast(count(s.toLowerCase(), "hold = false"), 2, "the done branch AND the backstop clear the hold");
    });

    it("a saved window is forgotten only once a window exists for it", () => {
        const s = wvT.src("_wvSavedWindowReopen");
        const forgetDef = s.indexOf("forget = ");
        const firstCall = s.indexOf("forget()");
        assert.isAbove(forgetDef, -1);
        assert.isAbove(firstCall, s.indexOf("openMainWindow"), "the main entry goes after the window was asked for");
        assert.isBelow(s.indexOf("holds only notes"), s.lastIndexOf("forget()"), "a notes-only reader entry stays parked");
    });

    it("moving tabs to a new main window keeps the source tabs when the window never settles", () => {
        const s = wvT.src("_wvMoveTabsToNewMainWindow");
        const guard = s.indexOf("source tabs kept");
        assert.isAbove(guard, -1);
        assert.isBelow(guard, s.indexOf("Zotero_Tabs.close("), "the guard comes before any close");
    });

    it("moving a tab into a reader window closes the source only after the mount succeeded", () => {
        const s = wvT.src("_wvMoveTabToTarget");
        // The new-group branch and a reader window's group share one helper
        // since issue #91 (2026-12-17).
        assert.include(s, "_wvMoveTabIntoReaderGroup(", "new-group and group branches go through the helper");
        const h = wvT.src("_wvMoveTabIntoReaderGroup");
        const guard = h.indexOf("if (newId == null");
        assert.isAbove(guard, -1, "the helper's guard");
        assert.isBelow(guard, h.indexOf("_wvWTCloseTab("), "the guard comes before any close");
        assert.include(s, "if (newRId == null", "loose-move branch");
    });

    it("the no-reload swap restores the window on every non-success exit", () => {
        const s = wvT.src("_wvWTSwapInReader");
        assert.isAtLeast(count(s, "abort("), 3, "bail paths go through one abort()");
    });

    it("a single-tab main→reader drop awaits the close notify before renaming the moved reader", () => {
        const s = wvT.src("_wvWTHandleMainTabDrop");
        assert.include(s, "_wvCloseMainTabAndAwait(owner, dragTabId)");
    });

    it("window conversions close the source only when the target can take the tabs", () => {
        assert.include(wvT.src("_wvConvertReaderWindowToMain"), "target window gone");
        assert.include(wvT.src("_wvConvertMainWindowToReader"), "source window kept");
    });
});
