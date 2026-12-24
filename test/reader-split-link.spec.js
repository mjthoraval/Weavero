/* global describe, it, before, after, assert, Zotero, Components, wvT */

// "Copy Link to This Position" chosen in the second pane of a split reader linked to another place: the click was
// measured in the first pane, whichever was clicked (G-20261222-3, GUI campaign S11). The same point of the page is
// asked for in each pane, both ways of splitting, by everything that takes a clicked point of a PDF: the link, the
// bookmark, the outline's entry. Red before the fix: the second pane's.
describe("Weavero — a place is taken in the pane of a split reader that was clicked (G-20261222-3)", function () {
    this.timeout(120000);
    let wv, pdf = null, reader = null, ir = null;
    const AT = [100, 150];

    const appOf = (v) => { const w = v && v._iframeWindow; const a = w && Components.utils.waiveXrays(w).PDFViewerApplication; const p = a && a.pdfViewer && a.pdfViewer._pages && a.pdfViewer._pages[0]; return p && p.div && p.viewport && p.pdfPage ? a : null; };
    /** Where AT of page 1 is in `view`, in the reader's own coordinates, as its context menu gives a click. */
    const clickAt = (view) => {
        const pg = appOf(view).pdfViewer._pages[0], f = view._iframe.getBoundingClientRect();
        const v = pg.viewport.convertToViewportPoint(AT[0], AT[1]);
        const d = pg.div.getBoundingClientRect();
        return { x: f.x + d.left + v[0], y: f.y + d.top + v[1] };
    };
    const near = (x, y, what) => {
        const got = what + ": " + Number(x).toFixed(1) + "," + Number(y).toFixed(1);
        assert.approximately(x, AT[0], 1.5, got);
        assert.approximately(y, AT[1], 1.5, got);
    };
    const panes = () => [["first pane", ir._primaryView], ["second pane", ir._secondaryView]];
    /** What the reader's menu has, opened at `c`, and the positions its links were built from. */
    const menuAt = (c) => {
        const items = [], links = [];
        const build = wv._wvBuildSelectionPosLink;
        wv._wvBuildSelectionPosLink = function (_base, sel) { links.push(sel); return build.apply(this, arguments); };
        try { wv._viewContextHandlerImpl({ reader, params: { x: c.x, y: c.y }, append: (...l) => items.push(...l) }); }
        finally { wv._wvBuildSelectionPosLink = build; }
        return { items, links };
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvClickPointToPdf", "_viewContextHandlerImpl", "_wvCaptureReaderPosition", "_wvBuildSelectionPosLink", "_wvOutlineDoc"]) wvT.method(m);
        pdf = await wvT.createTestPDFItem("wv-split-link");
        reader = await wvT.openReaderTab(pdf.id);
        ir = await wvT.waitFor(() => (reader._internalReader && appOf(reader._internalReader._primaryView) ? reader._internalReader : null), 20000, 100);
        assert.isOk(ir, "the PDF view");
    });
    after(async function () {
        try { ir.disableSplitView(); } catch (e) {}
        try { if (reader) await wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(pdf);
    });

    for (const way of ["toggleHorizontalSplit", "toggleVerticalSplit"]) {
        describe(way, function () {
            before(async function () {
                ir[way](true);
                assert.isOk(await wvT.waitFor(() => (appOf(ir._secondaryView) && ir._secondaryView._iframe.getBoundingClientRect().height > 50 ? true : null), 20000, 100), "the second pane");
                await wvT.sleep(800);   // fixed-wait: both panes laid out again.
                for (const [, view] of panes()) appOf(view).pdfViewer.container.scrollTop = 0;
                await wvT.sleep(200);   // fixed-wait: the scroll.
            });
            after(async function () {
                ir.disableSplitView();
                await wvT.waitFor(() => (!ir._secondaryView ? true : null), 5000, 50);
            });

            it("the link to the position, from the reader's menu", function () {
                for (const [name, view] of panes()) {
                    const pin = menuAt(clickAt(view)).links.find((l) => l.position && l.position.anchor === "point");
                    assert.isOk(pin, name + ": the menu has the link");
                    near(pin.position.rects[0][0], pin.position.rects[0][1], name);
                }
            });

            it("the position a bookmark keeps", function () {
                for (const [name, view] of panes()) {
                    const c = clickAt(view), pos = wv._wvCaptureReaderPosition(reader, { x: c.x, y: c.y, position: null });
                    assert.isOk(pos && pos.rects && pos.rects[0], name + ": a position");
                    near((pos.rects[0][0] + pos.rects[0][2]) / 2, (pos.rects[0][1] + pos.rects[0][3]) / 2, name);
                }
            });

            it("the entry added to the outline", async function () {
                const points = () => { const d = wv._wvOutlineDoc(pdf.libraryID, pdf.key); return ((d && d.entries) || []).filter((e) => e.position && e.position.anchor === "point"); };
                for (const [name, view] of panes()) {
                    const { items } = menuAt(clickAt(view));
                    const add = items.find((i) => i && /^Add This Position to Outline/.test(String(i.label)));
                    assert.isOk(add, name + ": the menu has the entry: " + items.map((i) => i && i.label).join(" | "));
                    const had = points().map((e) => e.id);
                    add.onCommand();
                    const made = await wvT.waitFor(() => points().find((e) => !had.includes(e.id)) || null, 8000, 50);
                    assert.isOk(made, name + ": in the outline");
                    near(made.position.rects[0][0], made.position.rects[0][1], name);
                }
            });
        });
    }
});
