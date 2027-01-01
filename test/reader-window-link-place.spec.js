/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Services, Components, PathUtils, IOUtils, wvT */

// A link to a page, to an annotation or to a citation's page, into a document whose tab in a reader window is not loaded
// yet (review 12272053-1, I1): the document came, but not at that place, when it took more than 200 ms. The opening is held
// here at the first thing a reader reads (reader.js _open), as a slow disk holds it. Zotero 10 for the reader window; the
// same links into a main window's tab not loaded yet, Zotero's own way, on both.
describe("Weavero — a link into a document of a reader window that is still opening goes to its place", function () {
    this.timeout(120000);
    const PAGES = 30, SAVED = 3;
    const Z = /** @type {any} */ (Zotero), SS = Z.SyncedSettings;
    /** @type {any} */
    let wv, main, T, A, B, ann, real, realLate;
    let go = () => {};
    /** @type {any[]} */
    const made = [];
    const linkTo = (q) => "zotero://open/library/items/" + B.key + "?" + q;
    const readerWins = () => [...Services.wm.getEnumerator("zotero:reader")].filter((w) => !w.closed);
    const tabOf = (w, item) => ((w._wvWT && w._wvWT.tabs) || []).find((t) => t.itemID === item.id);

    function pagesPDF(n) {
        const objs = ["<< /Type /Catalog /Pages 2 0 R /PageLabels << /Nums [0 << /S /D >>] >> >>", "<< /Type /Pages /Kids [" + Array.from({ length: n }, (_, i) => (3 + i) + " 0 R").join(" ") + "] /Count " + n + " >>"];
        for (let i = 0; i < n; i++) objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>");
        let body = "%PDF-1.4\n";
        const at = objs.map((o, i) => { const p = body.length; body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; return p; }), x = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + at.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + x + "\n%%EOF\n";
    }
    async function paper(name) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-linkplace-" + name + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pagesPDF(PAGES));
        const it = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), libraryID: Zotero.Libraries.userLibraryID });
        await IOUtils.remove(path);
        made.push(it);
        return it;
    }
    /** The place B was last left at: another page than any asked for. In the file and in the synced setting, which wins over
     *  the file (reader.js _getState) and has the page of the case before. */
    async function leave() {
        await IOUtils.writeJSON(PathUtils.join(Zotero.Attachments.getStorageDirectory(B).path, ".zotero-reader-state"), { pageIndex: SAVED, top: 700, left: 0, scale: "page-width", scrollMode: 0, spreadMode: 0 });
        await B.setAttachmentLastPageIndex(SAVED);
        assert.strictEqual(B.getAttachmentLastPageIndex(), SAVED, "fixture: the page it was left at");
    }
    /** The openings from now on wait for `go`. */
    function hold() {
        const gate = new Promise((r) => { go = () => r(undefined); });
        SS.loadAll = async function (...a) { await gate; return real.apply(this, a); };
    }
    /** A reader window on A, with B as a tab restored and not loaded. */
    async function deck() {
        const known = new Set(readerWins());
        await Zotero.Reader.open(A.id, undefined, { openInWindow: true, allowDuplicate: true });
        const w = /** @type {any} */ (await wvT.waitFor(() => readerWins().find((x) => !known.has(x) && tabOf(x, A)), 30000));
        assert.isOk(w, "fixture: the window opened");
        assert.isOk(await wvT.waitFor(() => { const t = tabOf(w, A); return t.reader && t.reader._internalReader; }, 30000), "fixture: its document loaded");
        assert.isOk(wv._wvWTAddLazyReaderTab(w, B.id, "WV link place"), "fixture: the further tab");
        assert.isNotOk(tabOf(w, B).reader, "fixture: not loaded");
        assert.isTrue(tabOf(w, B).lazy, "fixture: never loaded, as the restore of the window leaves it");
        return w;
    }
    const readerOf = () => Z.Reader._readers.find((r) => { try { return r.itemID === B.id && !r._isTabClosed && r._internalReader; } catch (e) { return false; } });
    /** The page in the middle of B's view once it is still: from the scroll, as pdf.js' own number waits for a frame. */
    async function page() {
        const r = await wvT.waitFor(readerOf, 30000, 50);
        assert.isOk(r, "B is open");
        const v = Components.utils.waiveXrays(r._internalReader)._primaryView;
        await v.initializedPromise;
        const pv = v._iframeWindow.PDFViewerApplication.pdfViewer;
        await pv.pagesPromise;
        for (let i = 0, last = -1, same = 0; i < 60 && same < 12; i++) { await wvT.sleep(60); same = pv.container.scrollTop === last ? same + 1 : 0; last = pv.container.scrollTop; }
        const y = pv.container.scrollTop + pv.container.clientHeight / 3;
        let p = 0;
        for (let i = 0; i < pv._pages.length; i++) if (pv._pages[i].div.offsetTop <= y) p = i;
        return p;
    }
    /** Longer than the one try there was. */
    const slow = () => wvT.sleep(900);   // fixed-wait: a document slower to open than 200 ms, the case itself

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["handleZoteroURI", "_wvWTAddLazyReaderTab", "_wvWTFindTabForItem", "_wvHighlightAfterOpen", "_wvWTCloseTab"]) wvT.method(m);
        main = Zotero.getMainWindow(); T = main.Zotero_Tabs;
        A = await paper("A"); B = await paper("B");
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = B.libraryID; ann.parentID = B.id;
        ann.annotationType = "highlight"; ann.annotationText = "WV-TEST link place"; ann.annotationComment = "";
        ann.annotationColor = "#ffd400"; ann.annotationPageLabel = "18"; ann.annotationSortIndex = "00017|000400|00000";
        ann.annotationPosition = JSON.stringify({ pageIndex: 17, rects: [[100, 390, 400, 402]] });
        await ann.saveTx();
        real = SS.loadAll; realLate = wv._wvLandMs;
    });
    beforeEach(leave);
    afterEach(async () => {
        go(); SS.loadAll = real; wv._wvLandMs = realLate;
        for (const w of readerWins()) w.close();
        await wvT.waitFor(() => !readerWins().length, 10000);
        T.select("zotero-pane");
        for (const t of [...T._tabs]) if (t.data && made.some((m) => m.id === t.data.itemID)) T.close(t.id);
        await wvT.waitFor(() => !Z.Reader._readers.some((r) => r._window && made.some((m) => m.id === r.itemID)), 8000);
        Z.Reader._readers = Z.Reader._readers.filter((r) => r && r._window);
        wvT.purgeDeadReaders();
    });
    after(async () => {
        await wvT.sleep(500);   // fixed-wait: the readers' own teardown
        await wvT.erase(...made);
    });

    /** @type {Array<[string, () => Promise<unknown>, number]>} */
    const LINKS = [
        ["a link to a page", () => wv.handleZoteroURI(linkTo("page=12")), 11],
        ["a link to an annotation", () => wv.handleZoteroURI(linkTo("annotation=" + ann.key)), 17],
        // As Zotero's note editor opens a citation's page (editorInstance.js, openCitationPage).
        ["a citation in a note", () => main.ZoteroPane.viewPDF(B.id, { pageLabel: "21" }), 20],
    ];

    describe("in a main window, Zotero's own way (Zotero 10 and 11)", () => {
        for (const [name, open, want] of LINKS) {
            it(name + ": its tab not loaded yet, slow to open", async () => {
                T.add({ type: "reader-unloaded", title: "WV link place", data: { itemID: B.id }, select: false });
                hold();
                const p = open();
                await slow();
                go();
                await p;
                assert.strictEqual(await page(), want);
            });
        }
    });

    describe("in a reader window (Zotero 10)", () => {
        before(function () { if (wvT.nativeWindows()) this.skip(); });   // version: needs a Zotero with reader windows

        for (const [name, open, want] of LINKS) {
            it(name + ": its tab not loaded yet, slow to open", async () => {
                const w = await deck();
                hold();
                await open();
                assert.isFalse(tabOf(w, B).lazy, "loading from the click on: the look for its reader goes on");
                await slow();
                go();
                assert.strictEqual(await page(), want);
                assert.strictEqual(w._wvWT.activeId, tabOf(w, B).id, "in its tab, shown");
                assert.isEmpty(T._tabs.filter((t) => t.data && t.data.itemID === B.id), "and in no other");
            });
        }
        it("quick to open: the same", async () => {
            await deck();
            await LINKS[0][1]();
            assert.strictEqual(await page(), 11);
        });
        it("open already: at once", async () => {
            const w = await deck();
            wv._wvWTSwitch(w, tabOf(w, B).id);
            assert.strictEqual(await page(), SAVED, "fixture: where it was left");
            await LINKS[1][1]();
            assert.strictEqual(await page(), 17);
        });
        it("slower than the look for it (20 s; here 0.3 s)", async () => {
            wv._wvLandMs = 300;
            await deck();
            hold();
            await LINKS[0][1]();
            await slow();
            go();
            assert.strictEqual(await page(), 11);
        });
        // Zotero's own reader of the window: in its list from the start, before it can go anywhere.
        for (const late of [false, true]) {
            it("the window's first document, still opening" + (late ? ", slower than the look" : ""), async () => {
                if (late) wv._wvLandMs = 300;
                const known = new Set(readerWins());
                hold();
                const opened = Zotero.Reader.open(B.id, undefined, { openInWindow: true, allowDuplicate: true });
                const w = /** @type {any} */ (await wvT.waitFor(() => readerWins().find((x) => !known.has(x) && wv._wvWTFindNativeReader(x)), 30000));
                assert.isOk(w, "fixture: the window is there");
                assert.isOk(wv._wvWTAddLazyReaderTab(w, A.id, "WV link place"), "fixture: a further tab, so a strip");
                assert.isTrue(tabOf(w, B).native, "fixture: the first document");
                assert.isNotOk(tabOf(w, B).reader._internalReader, "fixture: still opening");
                await LINKS[0][1]();
                await slow();
                go();
                await opened;
                assert.strictEqual(await page(), 11);
            });
        }
        for (const [first, second] of [[0, 1], [1, 0], [0, 2]]) {
            it("two links one after the other, " + LINKS[first][0] + " then " + LINKS[second][0] + ": the last one wins", async () => {
                await deck();
                hold();
                await LINKS[first][1]();
                await wvT.sleep(130);   // fixed-wait: the first one waits by then
                await LINKS[second][1]();
                await slow();
                go();
                assert.strictEqual(await page(), LINKS[second][2]);
            });
        }
        for (const late of [false, true]) {
            it("its tab closed while it opens" + (late ? ", after the look" : "") + ": nothing opens, and the document opened later is where it was left", async () => {
                if (late) wv._wvLandMs = 300;
                const w = await deck();
                hold();
                await LINKS[0][1]();
                await slow();
                wv._wvWTCloseTab(w, tabOf(w, B).id);
                go();
                await wvT.sleep(600);   // fixed-wait: an opening that went on would show
                assert.isNotOk(readerOf(), "no reader of it");
                SS.loadAll = real;
                await leave();
                await Zotero.Reader.open(B.id);
                assert.strictEqual(await page(), SAVED);
            });
        }
        it("a link with its own mark (wvpos) lands a quarter down, as before", async () => {
            const rect = [60, 289, 300, 294.6], position = { pageIndex: 14, rects: [rect] };
            await deck();
            hold();
            await Zotero.Reader.open(B.id, /** @type {any} */ ({ pageIndex: 14 }));
            wv._wvHighlightAfterOpen(B.id, position, 0, "text");
            await slow();
            go();
            await page();
            const pv = Components.utils.waiveXrays(readerOf()._internalReader)._primaryView._iframeWindow.PDFViewerApplication.pdfViewer, pg = pv._pages[14];
            const want = pg.div.offsetTop + (pg.viewport.viewBox[3] - rect[3]) * pg.viewport.scale - pv.container.clientHeight / 4;
            assert.closeTo(pv.container.scrollTop, want, 3);
        });
    });
});
