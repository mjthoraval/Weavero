/* global describe, it, before, after, assert, Zotero, Components, wvT */

// A zoomed PDF in a split view, moved across: another tab shown and back, it was at its left edge (2026-12-31). Behind, the tabs of a split are
// laid out at the full width, where the page fits whole (src/lib/split-across.ts). Up and down never moved.
describe("Weavero — a zoomed PDF in a split keeps its place across", function () {
    this.timeout(120000);
    const X = 200, Y = 150, near = (a, b) => Math.abs(a - b) <= 1;
    let wv, win, ZT, unroom, items = [], tabs = [], prevSplit;
    const sleep = (ms) => wvT.sleep(ms), lib = () => ZT._tabs.find((t) => String(t.type).startsWith("library")).id;
    const viewer = (i) => Components.utils.waiveXrays(Components.utils.waiveXrays(Zotero.Reader.getByTabID(tabs[i])._internalReader)._primaryView._iframeWindow).PDFViewerApplication.pdfViewer;
    const box = (i) => viewer(i).container, at = (i) => [box(i).scrollLeft, box(i).scrollTop];
    const select = async (id) => { ZT.select(id); await sleep(700); };   // fixed-wait: laid out, and nothing moves it after.
    const separate = async () => { wv._wvTabDockSet(win, null); for (const s of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, s.id); await sleep(500); };   // fixed-wait: the marks are off.
    async function split(a, b) { await select(tabs[a]); assert.isOk(wv._wvTabSplitCreate(win, tabs[a], tabs[b], { select: "left" }), "fixture: the split"); await sleep(700); }   // fixed-wait: drawn.
    /** Tab `i`, shown: five times its size (1,333 px: wider than a side, not than the window), moved. */
    async function move(i, x = X, y = Y) {
        viewer(i).currentScaleValue = "5"; await sleep(400);   // fixed-wait: drawn at that size.
        box(i).scrollLeft = x; box(i).scrollTop = y; await sleep(400);   // fixed-wait: seen by pdf.js.
        assert.deepEqual(at(i), [x, y], "fixture: moved, " + box(i).scrollWidth + " px in " + box(i).clientWidth);
        assert.isAbove(box(i).scrollWidth, box(i).clientWidth, "fixture: wider than its side");
    }
    const there = (i, x, y, what) => { const p = at(i); assert.isTrue(near(p[0], x) && near(p[1], y), what + ": across and down " + p + ", wanted " + [x, y]); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabDockSet", "_wvTabSplitCreate", "_wvTabSplitSeparate"]) wvT.method(m);
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        prevSplit = Zotero.Prefs.get("weavero.enableSplitView");
        Zotero.Prefs.set("weavero.enableSplitView", true);
        unroom = await wvT.room(win, 1900, 900);
        for (let i = 0; i < 4; i++) {
            const p = await wvT.createTestPDFItem("wv-across-" + i);
            items.push(p);
            await Zotero.Reader.open(p.id, null, { openInWindow: false });
            const t = await wvT.waitFor(() => ZT._tabs.find((x) => x.data && x.data.itemID === p.id && x.type === "reader"), 20000, 50);
            assert.isOk(t, "fixture: a reader tab");
            tabs.push(t.id);
            assert.isOk(await wvT.waitFor(() => { try { return viewer(i).currentScale > 0 && viewer(i)._pages.length ? true : null; } catch (e) { return null; } }, 20000, 50), "fixture: its page");
            await sleep(700);   // fixed-wait: Zotero's own first place is set.
        }
        win.ZoteroContextPane.collapsed = true;
    });
    after(async function () {
        if (!win) return;
        await separate();
        try { ZT.close(tabs); ZT.select(lib()); } catch (e) { Zotero.debug("split-across.spec: " + e); }
        await sleep(300);   // fixed-wait: closed.
        for (const p of items) await wvT.erase(p);
        if (prevSplit === undefined) Zotero.Prefs.clear("weavero.enableSplitView"); else Zotero.Prefs.set("weavero.enableSplitView", prevSplit);
        Zotero.Prefs.clear("weavero.tabSplits");
        if (unroom) await unroom();
    });

    for (const by of ["another PDF", "the library"]) it("both sides, back from " + by + ", three times", async function () {
        await split(0, 1);
        try {
            await move(0); await move(1, 260, 90);
            for (let n = 1; n <= 3; n++) {
                await select(by === "the library" ? lib() : tabs[2]);
                await select(tabs[n % 2]);
                there(0, X, Y, "the left side, return " + n); there(1, 260, 90, "the right side, return " + n);
            }
        } finally { await separate(); }
    });
    it("left again at once, and by way of another split", async function () {
        await split(2, 3); await split(0, 1);
        try {
            await move(0); await move(1, 260, 90);
            await select(lib());
            ZT.select(tabs[0]); ZT.select(lib()); await select(tabs[0]);
            there(0, X, Y, "left, left again in the same moment"); there(1, 260, 90, "right, the same");
            await select(tabs[2]); await select(lib()); await select(tabs[1]);
            there(0, X, Y, "left, after another split"); there(1, 260, 90, "right, the same");
        } finally { await separate(); }
    });
    it("moved up or down while behind, or not moved across: left where it is", async function () {
        await split(0, 1);
        try {
            await move(0); await move(1, 0, 90);
            await select(lib());
            box(0).scrollTop = 20;
            await select(tabs[0]);
            assert.isTrue(near(at(0)[1], 20), "the new place down: " + at(0)); there(1, 0, 90, "not moved across");
        } finally { await separate(); }
    });
    it("shown alone since, moved there, then in a split again: its place alone, not the older one", async function () {
        await split(0, 1);
        await move(0);
        await select(lib());
        await separate();
        await select(tabs[0]);
        const alone = at(0);
        await split(0, 1);
        try { there(0, alone[0], alone[1], "in a split again"); } finally { await separate(); }
    });
    for (const kind of ["no split", "a locked tab"]) it("the same with " + kind, async function () {
        await select(tabs[0]);
        if (kind !== "no split") { wv._wvTabDockSet(win, lib()); await sleep(700); }   // fixed-wait: drawn.
        try {
            viewer(0).currentScaleValue = "9"; await sleep(400);   // fixed-wait: wider than the window.
            box(0).scrollLeft = X; box(0).scrollTop = Y; await sleep(400);   // fixed-wait: seen by pdf.js.
            await select(tabs[2]); await select(tabs[0]);
            there(0, X, Y, "back");
        } finally { await separate(); }
    });
});
