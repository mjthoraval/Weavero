/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils */
// A place of an open PDF, asked for from the library: Weavero scrolls the PDF while its tab is still coming up (its document
// hidden), and pdf.js notes a scroll one painted frame later. With the context pane open beside the PDF the tab comes up
// narrower, the zoom at page width is worked out again, and pdf.js goes back to the place it had noted: the PDF stayed where
// it was. reader-land.ts _wvOutlineScrollToRect has the place noted at once (lib/pdf-place.ts), 2026-12-31.
// Here the library's own References section is used, read from the structure Zotero made of the PDF: a click on a row's dot, then
// its menu's "Go to the Reference in ..." (a click on the row itself only selects it).
describe("Weavero — an entry of the library's References list, its PDF open in a tab", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const PAGES = 12, FROM = 2, LIST = 7;   // pages from 0: the view before the click, the reference list
    const made = [];
    let wv, win, Z, item, att, reader, was, fourBack = null;

    const ENTRIES = [
        ["Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120."],
        ["Davis, M. & Evans, P. 2019 Bubble entrapment beneath falling droplets of viscous oil.", "Phys. Rev. Test 4, 053601."],
        ["Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics.", "Annu. Rev. Test Fluid 53, 33-58."],
        ["Garcia, S., Hill, T. & Irwin, U. 2018 Splashing of ethanol drops on smooth glass surfaces.", "Exp. Test Fluids 59, 77."],
    ];
    const yOf = (i) => 715 - 26 * i;   // the entry's first line on its page, points

    function fixturePDF() {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const text = [];
        for (let p = 0; p < PAGES; p++) {
            if (p === LIST) {
                text.push(line(72, 740, 12, "References") + ENTRIES.map(([a, c], i) => line(72, yOf(i), 9, "[" + (i + 1) + "]") + line(90, yOf(i), 9, a) + line(90, yOf(i) - 11, 9, c)).join(""));
                continue;
            }
            const say = p ? ["Page " + (p + 1) + " of the fixture, with a line of plain text."]
                : ["Drops were studied before [1], and bubbles were trapped [2].", "Thin films drain slowly [3], and ethanol splashes [4].", "All four agree [1, 2, 3, 4]."];
            text.push((p ? "" : line(72, 740, 14, "WV-TEST library references fixture")) + say.map((t, i) => line(72, 700 - 14 * i, 10, t)).join(""));
        }
        const font = 3 + 2 * PAGES;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + text.map((_, p) => (3 + p) + " 0 R").join(" ") + "] /Count " + PAGES + " >>"];
        text.forEach((_, p) => objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 " + font + " 0 R >> >> /Contents " + (3 + PAGES + p) + " 0 R >>"));
        for (const t of text) objs.push("<< /Length " + t.length + " >>\nstream\n" + t + "endstream");
        objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }

    const pv = () => Cu.waiveXrays(reader._internalReader)._primaryView;
    const viewer = () => pv()._iframeWindow.PDFViewerApplication.pdfViewer;
    const box = () => viewer().container;
    /** The page in the middle of the view, from the scroll itself (annotation-link-navigate.spec.js). */
    const pageNow = () => {
        const v = viewer(), y = v.container.scrollTop + v.container.clientHeight / 2;
        let p = 0;
        for (let i = 0; i < v._pages.length; i++) { if (v._pages[i].div.offsetTop <= y) p = i; else break; }
        return p;
    };
    const landed = async (page) => {
        await wvT.waitFor(() => pageNow() === page || null, 2000, 50);
        await wvT.sleep(500);   // fixed-wait: long enough for a late scroll back to show
        return pageNow();
    };
    /** Is the height `y` of page `p` (points) on screen? */
    const onScreen = (p, y) => {
        const c = box().getBoundingClientRect(), d = viewer()._pages[p].div.getBoundingClientRect(), at = d.top + d.height * (792 - y) / 792;
        return at > c.top && at < c.bottom;
    };
    const section = () => {
        const det = Array.from(win.document.querySelectorAll("item-details")).find((d) => (d.tabType === "library" || d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
        const sec = /** @type {any} */ (det && det.querySelector('item-pane-custom-section[data-pane$="weavero-references"]'));
        return sec && !sec.hidden ? sec : null;
    };
    const rows = () => { const sec = section(); return sec ? /** @type {any[]} */ (Array.from(sec.querySelectorAll(".wv-refs-sec-row"))) : []; };
    /** The section scrolled into view, its rows there? Out of view, Zotero draws it when another paper is selected, else at the scroll
     *  that shows it; here the paper was selected since it was made, or not, by what ran before in this Zotero (2026-12-31). Its own
     *  rows: until they are drawn, those of the paper before stand there, and it can have as many (behind 30 files, 2026-12-31). */
    const listed = () => { const sec = section(); if (sec) sec.scrollIntoView({ block: "start", behavior: "instant" }); const r = rows(); return (r.length === ENTRIES.length && ENTRIES.every(([a], i) => r[i].textContent.includes(a.split(",")[0]))) || null; };

    /** The PDF on page FROM at `zoom`, the context pane beside it open or not, then the library in front. */
    const behind = async (pane, zoom) => {
        Z.select(reader.tabID);
        win.ZoteroContextPane.collapsed = !pane;
        viewer().currentScaleValue = zoom;
        await wvT.sleep(600);   // fixed-wait: the pane's opening ends in a rescale
        box().scrollTop = viewer()._pages[FROM].div.offsetTop;
        assert.strictEqual(await landed(FROM), FROM, "the view elsewhere");
        const near = viewer().currentScale;
        Z.select("zotero-pane");
        if (pane && zoom === "page-width") assert.isOk(await wvT.waitFor(() => viewer().currentScale !== near || null, 10000), "fixture: the hidden tab's zoom follows its other width");
        await wvT.sleep(300);   // fixed-wait: the rescale's own scroll
        return viewer().currentScale;
    };
    /** Entry `i` in the library, its dot's menu, Go to the Reference; where the PDF is once its tab is up. */
    const clickEntry = async (pane, zoom, i) => {
        const scale = await behind(pane, zoom);
        await win.ZoteroPane.selectItem(item.id);
        assert.isOk(await wvT.waitFor(listed, 20000, 100), "the library's References section, its rows: " + rows().length);
        const width = box().clientWidth;
        rows()[i].querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        const menu = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.isOk(menu, "the menu of the row's dot");
        const go = menu.querySelector(':scope > menuitem[data-wv-refs-act="goto"]');
        assert.isOk(go, "its Go to the Reference in ...");
        go.doCommand();
        try { menu.hidePopup(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => Z.selectedID === reader.tabID || null, 10000, 50), "the PDF's tab in front");
        assert.isOk(await wvT.waitFor(() => pv()._iframeWindow.document.querySelector(".wv-refs-entryhl"), 10000, 50), "the entry marked in it");
        if (pane) assert.isOk(await wvT.waitFor(() => box().clientWidth < width || null, 4000, 50), "fixture: narrower than behind the library");
        const page = await landed(LIST);
        return { page, seen: onScreen(LIST, yOf(i)), rescaled: viewer().currentScale !== scale };
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvRefsShowEntry", "_wvOutlineScrollToRect", "_wvReaderHighlightTextBookmark"]) wvT.method(m);
        win = Zotero.getMainWindow(); Z = win.Zotero_Tabs;
        fourBack = await wvT.fourSections();
        was = !!win.ZoteroContextPane.collapsed;
        item = new Zotero.Item("journalArticle");
        item.setField("title", "WV-TEST library references fixture");
        await item.saveTx();
        made.push(item);
        const path = PathUtils.join(PathUtils.tempDir, "wv-land-hidden-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        made.push(att);
        await IOUtils.remove(path);
        reader = await wvT.openReaderTab(att.id);
        assert.ok(reader, "the reader opened");
        assert.isOk(await wvT.waitFor(() => viewer().pagesCount === PAGES || null, 30000, 100), "the PDF's pages");
        // Zotero writes the PDF's structure once it has read it; the library's list comes from there.
        const cache = PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-sdt-cache");
        let there = false;
        for (let i = 0; i < 150 && !there; i++) { there = await IOUtils.exists(cache); if (!there) await wvT.sleep(200); }   // fixed-wait: between two looks at the disk
        assert.isTrue(there, "fixture: the PDF's structure");
    });

    after(async function () {
        try { win.ZoteroContextPane.collapsed = was; } catch (e) {}
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        try { Z.select("zotero-pane"); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the tab's end
        await wvT.erase(...made.slice().reverse());
        if (fourBack) await fourBack();
    });

    for (const [pane, zoom, name] of /** @type {[boolean, string, string][]} */ ([
        [true, "page-width", "the pane open beside the PDF, the zoom at page width"],
        [false, "page-width", "the pane closed, the zoom at page width"],
        [true, "1.1", "the pane open beside the PDF, a fixed zoom"],
        [false, "1.1", "the pane closed, a fixed zoom"],
    ])) {
        it("Go to the Reference goes to it: " + name, async function () {
            const got = await clickEntry(pane, zoom, 3);
            if (pane && zoom === "page-width") assert.isTrue(got.rescaled, "the zoom worked out again");
            assert.strictEqual(got.page, LIST, "the PDF on the list's page");
            assert.isTrue(got.seen, "the entry itself on screen");
        });
    }

    it("the place left stays one step back", async function () {
        const scale = await behind(true, "page-width");
        Z.select(reader.tabID, true);
        assert.isTrue(wv._wvReaderHighlightTextBookmark(reader, { pageIndex: LIST, rects: [[90, yOf(0) - 2, 400, yOf(0) + 7]] }));
        assert.isOk(await wvT.waitFor(() => viewer().currentScale !== scale || null, 4000), "the zoom worked out again");
        assert.strictEqual(await landed(LIST), LIST, "the PDF on the page asked for");
        pv().navigateBack();
        assert.strictEqual(await landed(FROM), FROM, "Back: where the view was");
    });

    it("Back after Go to the Reference: the place left", async function () {
        await clickEntry(true, "page-width", 3);
        assert.strictEqual(pageNow(), LIST, "the PDF on the list's page");
        pv().navigateBack();
        assert.strictEqual(await landed(FROM), FROM, "Back: where the view was");
    });

    // A point is placed by its line of text, known a moment after the jump: a second scroll, of some points.
    describe("a point, the tab behind the library", () => {
        const X = 100, Y = yOf(1) + 3, KEY = LIST + ":" + X * 10 + ":" + Y * 10;
        const lines = () => pv()._wvPinLineTop || pv()._wvPinLineBox;
        const known = () => { const m = lines(); return !!m && [...m.keys()].some((k) => String(k).startsWith(KEY)); };
        const jump = async () => {
            await behind(true, "page-width");
            if (lines()) lines().clear();
            assert.isTrue(wv._wvOutlineScrollToRect(pv(), LIST, [X, Y, X, Y]));
            assert.isFalse(known(), "fixture: its line not known yet");
            return box().scrollTop;
        };
        const settled = async () => { assert.isOk(await wvT.waitFor(() => known() || null, 10000, 20), "its line known"); await wvT.sleep(100); };   // fixed-wait: the second scroll is in the same step

        it("the second scroll is noted too", async function () {
            const first = await jump();
            await settled();
            assert.notStrictEqual(box().scrollTop, first, "fixture: moved to its line");
            const at = () => { const l = viewer()._location; return [l.pageNumber, l.top]; }, noted = at();
            viewer().update();
            assert.deepEqual(noted, at(), "the place noted is where the view is");
        });

        it("a scroll of the reader's own in between is left alone", async function () {
            await jump();
            const mine = viewer()._pages[4].div.offsetTop;
            box().scrollTop = mine;
            await settled();
            assert.approximately(box().scrollTop, mine, 1, "where the reader scrolled");
        });
    });
});
