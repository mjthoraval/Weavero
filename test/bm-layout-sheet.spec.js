/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The tools' sheet across a live switch of the bookmarks layout (bm-layouts.ts; review of 1.3.0-bml.1, should-fix 1):
// the layouts without a Bookmarks button (tree, dock) take it out of every toolbar; a switch from one of them to a
// layout with the button and tools (tabs; classic until it was archived, 2026-12-06) sets the button up again, and that setup's teardown removed
// the dropdown's sheet (`wv-bookmarks-style`, bookmarks.ts BM_STYLE_ID) the new layout's tools are drawn with -- they
// showed unstyled until the next render. Since 1.3.0-bml.2 the teardown asks the registry whether a mounted layout
// still draws tools (`_wvBmLayoutNeedsSheet`), and the wiring draws the tools again after the button's setup.
//
// Written UNRUN with 1.3.0-bml.2 (the build agent may not start Zotero): run it with
// `WV_TEST_ENTRIES=test/bm-layout-sheet.spec.js npm test -- --exit-on-finish` before relying on it. Nothing in the
// library or the bookmarks store changes; the layout setting and the window's state are put back as found.

describe("Weavero — the bookmarks tools keep their sheet across a live switch of layout", function () {
    this.timeout(120000);
    const LAYOUT = "weavero.bookmarksLayout";
    const BM_STYLE_ID = "wv-bookmarks-style";
    let wv, win, doc, lib, layoutHad, stateWas = null;
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    /** The new layout's tools, where its registry entry says they go (row 1, the search box). */
    const toolsOf = () => {
        const L = wv._wvBmLayout(), cp = colPane();
        const boxes = [L.toolsBox(wv, cp), L.row2Box(wv, cp), L.searchBox ? L.searchBox(wv, cp) : null].filter(Boolean);
        return boxes.flatMap(b => Array.from(b.querySelectorAll(".wv-bm-iconbtn")));
    };
    /** A tool drawn by the dropdown's sheet: its `.wv-bm-iconbtn` rule (no border, a pointer, 5-px corners), never
     *  a native button's look. */
    const styled = (b) => {
        const cs = win.getComputedStyle(b);
        return cs.cursor === "pointer" && cs.borderTopStyle === "none" && cs.borderTopLeftRadius === "5px";
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmLayout", "_wvBmLayoutWireAll", "_wvBmLayoutNeedsSheet", "_wvBmpOn", "_wvBmpCapture", "_wvBmpRestore",
            "_wvBmpSetTab", "_teardownBookmarksToolbarButton", "_setupBookmarksToolbarButton", "_bmInit"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        stateWas = wv._wvBmpCapture(win) || null;
        await wv._bmInit();
    });

    after(async function () {
        if (!wv || !doc) return;
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
    });

    for (const from of ["tree", "dock"]) {
        for (const to of ["tabs"]) {
            it(from + " -> " + to + ": the sheet stays, the new layout's tools drawn styled", async () => {
                Zotero.Prefs.set(LAYOUT, from);
                await settle(() => colPane().getAttribute("data-wv-bm-layout") === from, "fixture: " + from + " mounted");
                await settle(() => !doc.querySelector(".wv-bm-tb-button"), "fixture: " + from + " has no Bookmarks button");
                // The switch, live: the setting's observer wires every window (bm-layouts.ts _wvBmLayoutWireAll).
                Zotero.Prefs.set(LAYOUT, to);
                await settle(() => colPane().getAttribute("data-wv-bm-layout") === to, to + " mounted");
                // The view that draws its tools only when shown: the tabs' Bookmarks view.
                if (to === "tabs") wv._wvBmpSetTab(win, "bookmarks");
                await settle(() => toolsOf().length > 0, to + ": its tools drawn");
                if (to !== "tabs") await settle(() => !!doc.querySelector(".wv-bm-tb-button"), to + ": its Bookmarks button set up");
                assert.ok(doc.getElementById(BM_STYLE_ID), to + ": the tools' sheet (" + BM_STYLE_ID + ") still in the window");
                assert.isTrue(wv._wvBmLayoutNeedsSheet(doc), to + ": the registry says the sheet is used");
                const bad = toolsOf().filter(b => !styled(b)).map(b => b.className);
                assert.deepEqual(bad, [], to + ": every tool styled by the sheet");
                // The button's teardown alone (its auto-hide, a rebuild) keeps the sheet while the tools are there.
                wv._teardownBookmarksToolbarButton(win);
                assert.ok(doc.getElementById(BM_STYLE_ID), to + ": a teardown of the button keeps the sheet under the tools");
                wv._setupBookmarksToolbarButton(win);
                if (to === "tabs") wv._wvBmpSetTab(win, "collections");
            });
        }
    }

    it("no layout drawing tools: the button's teardown takes the sheet (the dropdown closed)", async () => {
        Zotero.Prefs.set(LAYOUT, "tree");
        await settle(() => colPane().getAttribute("data-wv-bm-layout") === "tree", "fixture: tree mounted");
        assert.isFalse(wv._wvBmLayoutNeedsSheet(doc), "the tree draws no tools in the column");
        wv._teardownBookmarksToolbarButton(win);
        assert.isNull(doc.getElementById(BM_STYLE_ID), "the sheet goes with its last user");
    });
});
