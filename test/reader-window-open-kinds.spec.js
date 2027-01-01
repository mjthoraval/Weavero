/* global describe, it, before, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils, Cu */

// What opens in a reader window (Zotero 10; on Zotero 11 such a window is a main window) when the file is not a plain
// PDF on this computer, and which window its commands act on (review of dev.358, 2026-12-27: I1-I3, M1-M4).
// Invented items only; nothing is fetched and no message shows: both are stood in for.
describe("Weavero — a reader window opens what it can show, and only that", function () {
    this.timeout(120000);
    const MERGE = "application/x-weavero-reader-merge";
    /** @type {any} */
    let wv, main;
    /** @type {Record<string, any>} */
    const pdf = {}, paper = {};
    /** @type {any} */
    let word, note;
    /** The Word file and a text for it, removed at the end. */
    let wordPath = "";
    /** @type {Array<() => void>} */
    let undo = [];
    /** What Zotero was asked: files given to its own opening, files fetched. @type {number[]} */
    let viewed = [], fetched = [];
    const Z = /** @type {any} */ (Zotero);
    const readerWins = () => [...Services.wm.getEnumerator("zotero:reader")].filter((w) => !w.closed);
    const noteWins = () => [...Services.wm.getEnumerator("zotero:note")].filter((w) => !w.closed);
    const tabsOf = (w) => ((w._wvWT && w._wvWT.tabs) || []);
    const tabOf = (w, item) => tabsOf(w).find((t) => t.itemID === item.id);
    const names = (w) => tabsOf(w).map((t) => Object.keys(pdf).find((k) => pdf[k].id === t.itemID) || "?").join("");
    const shown = (w) => { const t = tabsOf(w).find((x) => x.id === w._wvWT.activeId); return t && t.browser && !t.browser.collapsed ? t.itemID : null; };
    const loaded = (t) => !!(t && t.reader && t.reader._internalReader);
    const mainTabs = (item) => main.Zotero_Tabs._tabs.filter((t) => t.data && t.data.itemID === item.id);
    const elOf = (w, item) => [...w.document.querySelectorAll(".wv-window-tabs > .wv-window-tab")].find((e) => e.getAttribute("data-wv-tab-id") === String(tabOf(w, item).id));

    /** `o[k]` replaced by `v` until the case ends. */
    function stand(o, k, v) {
        const had = Object.getOwnPropertyDescriptor(o, k);
        Object.defineProperty(o, k, { value: v, configurable: true, writable: true });
        undo.push(() => { if (had) Object.defineProperty(o, k, had); else delete o[k]; });
    }
    /** A reader window with `first` as its own document and `more` as further tabs, every PDF loaded. */
    async function openWin(first, ...more) {
        const known = new Set(readerWins());
        await Zotero.Reader.open(first.id, null, { openInWindow: true, allowDuplicate: true });
        const w = await wvT.waitFor(() => readerWins().find((x) => !known.has(x) && tabOf(x, first)), 30000);
        assert.isOk(w, "fixture: the window opened");
        for (const i of more) assert.isOk(await wv._wvWTMountTab(w, i.id, { allowDuplicate: true, select: false, await: true }), "fixture: a further tab");
        assert.isOk(await wvT.waitFor(() => tabsOf(w).every(loaded), 30000), "fixture: loaded");
        return w;
    }
    /** `item`'s file taken off the disk; gives a way back, which the end of the case takes too. */
    async function away(item) {
        const path = await item.getFilePathAsync();
        assert.isOk(path, "fixture: the file is there");
        const bytes = await IOUtils.read(path);
        await IOUtils.remove(path);
        // Once: written again, it would be cut under whoever reads it by then.
        /** @type {Promise<unknown> | null} */
        let done = null;
        const back = () => done || (done = IOUtils.write(path, bytes));
        cleanup.push(back);
        assert.isFalse(await item.fileExists(), "fixture: the file is away");
        return back;
    }
    /** @type {Array<() => Promise<unknown>>} */
    let cleanup = [];
    /** Files of this library are fetched when asked for (Settings > Sync, "as needed"); `get` stands for the fetch. */
    function fetches(get) {
        stand(Z.Sync.Storage.Local, "getEnabledForLibrary", () => true);
        stand(Z.Sync.Runner, "downloadFile", async (i) => { fetched.push(i.id); return get(i); });
        stand(Z.Sync.Runner, "alert", () => {});
    }
    const press = (w, item) => elOf(w, item).dispatchEvent(new w.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));

    before(async function () {
        if (wvT.nativeWindows()) this.skip();   // version: needs a Zotero with reader windows
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOpenItemsOnReaderStrip", "_wvOpenInTarget", "_wvWTMountTab", "_wvWTHandleCrossWindowDrop", "_wvSyncReaderMoveButton"]) wvT.method(m);
        main = Zotero.getMainWindow();
        for (const k of ["A", "B", "C", "D", "E", "F"]) {
            paper[k] = await wvT.createItem("journalArticle", { title: "WV-TEST open kinds " + k });
            pdf[k] = await wvT.createTestPDFItem("wv-openkinds-" + k, { parentItemID: paper[k].id });
        }
        wordPath = PathUtils.join(PathUtils.tempDir, "wv-openkinds-" + Date.now() + ".doc");
        await IOUtils.writeUTF8(wordPath, "WV-TEST an invented text");
        word = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(wordPath), contentType: "application/msword" });
        assert.isNotOk(word.attachmentReaderType, "fixture: Zotero's reader does not show it");
        note = new Zotero.Item("note");
        note.libraryID = paper.A.libraryID;
        note.setNote("<p>WV-TEST open kinds note</p>");
        await note.saveTx();
    });
    /** Before each case that asks Zotero for something: its own opening of a file, stood in for. */
    function asks() { viewed = []; fetched = []; stand(main.ZoteroPane, "viewAttachment", async (id) => { viewed.push(...[].concat(id)); }); }

    afterEach(async function () {
        if (wvT.nativeWindows()) return;
        for (const f of undo.reverse()) f();
        undo = [];
        for (const f of cleanup) await f();
        cleanup = [];
        wv._wvMergeDragInfo = null;
        for (const w of [...readerWins(), ...noteWins()]) w.close();
        await wvT.waitFor(() => !readerWins().length && !noteWins().length, 10000);
        const ids = [...Object.values(pdf), word, note].filter(Boolean).map((i) => i.id);
        for (const t of [...main.Zotero_Tabs._tabs]) if (t.data && ids.includes(t.data.itemID)) main.Zotero_Tabs.close(t.id);
        // A reader left without a window would answer for its document in the cases after.
        const R = /** @type {any} */ (Zotero.Reader);
        R._readers = R._readers.filter((r) => r && r._window);
        await wvT.collectReaderWindows();
    });
    after(async () => {
        await wvT.sleep(500);   // fixed-wait: the readers' own teardown
        await wvT.erase(...[note, word, ...Object.values(pdf), ...Object.values(paper)].filter(Boolean));
        if (wordPath) await IOUtils.remove(wordPath, { ignoreAbsent: true });
    });

    describe("a file the reader cannot show goes to Zotero, which opens it in its own program (I1)", () => {
        it("dropped on the strip: no tab, the document shown stays", async () => {
            const w = await openWin(pdf.A);
            asks();
            await wv._wvOpenItemsOnReaderStrip(w, [word.id]);
            await wvT.sleep(300);   // fixed-wait: the drop shows its last tab a turn later; here none must come
            assert.deepEqual([names(w), shown(w), viewed], ["A", pdf.A.id, [word.id]]);
        });
        it("among others dropped: they get their tabs", async () => {
            const w = await openWin(pdf.A);
            asks();
            await wv._wvOpenItemsOnReaderStrip(w, [pdf.B.id, word.id, pdf.C.id]);
            assert.isOk(await wvT.waitFor(() => tabOf(w, pdf.C) && loaded(tabOf(w, pdf.C)), 30000), "the last one loads");
            assert.deepEqual([names(w), viewed], ["ABC", [word.id]]);
        });
        it("Open In a reader window: the same", async () => {
            const w = await openWin(pdf.A), src = { ZoteroPane: { getSelectedItems: () => [word] } };
            asks();
            await wv._wvOpenInTarget(src, w, null);
            assert.deepEqual([names(w), shown(w), viewed], ["A", pdf.A.id, [word.id]]);
        });
    });

    it("the + button, on a paper with nothing to open: said in the window where it was pressed, not in the main window behind", async () => {
        const w = await openWin(pdf.A), bare = await wvT.createItem("journalArticle", { title: "WV-TEST open kinds no file" }), ID = "wv-reader-newtab-toast";
        const said = (x) => { const b = x.document.getElementById(ID); return b ? b.textContent.replace(/[\u2068\u2069]/g, "") : null; };
        cleanup.push(async () => { for (const x of [w, main]) { const b = !x.closed && x.document.getElementById(ID); if (b) b.click(); } await wvT.erase(bare); });
        // Zotero's Select Items dialog, stood in for: the paper without a file is chosen.
        stand(w, "openDialog", (_url, _name, _how, io) => { io.dataOut = [bare.id]; io.deferred.resolve(); });
        const plus = w.document.querySelector(".wv-window-newtab-btn");
        assert.isOk(plus, "fixture: the button");
        plus.click();
        assert.isOk(await wvT.waitFor(() => said(w) || said(main), 10000), "it is said");
        assert.deepEqual([(said(w) || "").includes("WV-TEST open kinds no file"), said(main), names(w)], [true, null, "A"]);
        const r = w.document.getElementById(ID).getBoundingClientRect();
        assert.isTrue(r.width > 0 && r.right <= w.innerWidth && r.bottom <= w.innerHeight, "in sight: " + JSON.stringify(r));
    });

    describe("a PDF that is not on this computer (I2)", () => {
        it("dropped on the strip: fetched first, then shown", async () => {
            const w = await openWin(pdf.A), back = await away(pdf.F);
            asks(); fetches(back);
            await wv._wvOpenItemsOnReaderStrip(w, [pdf.F.id]);
            assert.isOk(await wvT.waitFor(() => loaded(tabOf(w, pdf.F)), 30000), "loaded; fetched: " + fetched);
            assert.deepEqual([fetched, viewed, shown(w)], [[pdf.F.id], [], pdf.F.id]);
        });
        it("that cannot be had: Zotero says so, the document before is shown, and a later click tries again", async () => {
            const w = await openWin(pdf.A), back = await away(pdf.F);
            asks();
            await wv._wvOpenItemsOnReaderStrip(w, [pdf.F.id]);
            assert.isOk(await wvT.waitFor(() => viewed.length, 15000), "Zotero's own message is asked for");
            assert.isOk(await wvT.waitFor(() => shown(w) === pdf.A.id, 5000), "the document before is shown again");
            const t = tabOf(w, pdf.F);
            assert.deepEqual([viewed, !!t.reader, !!t.browser, !!t.lazy], [[pdf.F.id], false, false, true], "one message; the tab waits, not loaded");
            await back();
            press(w, pdf.F);
            assert.isOk(await wvT.waitFor(() => loaded(tabOf(w, pdf.F)) && shown(w) === pdf.F.id, 30000), "the click opens it");
        });
        it("Open In a reader window, the fetch failing: Zotero's message is not followed by another", async () => {
            const w = await openWin(pdf.A);
            await away(pdf.F);
            asks(); fetches(async () => { throw new Error("WV-TEST no connection"); });
            let said = 0;
            stand(Z.Sync.Runner, "alert", () => { said++; });
            await wv._wvOpenInTarget({ ZoteroPane: { getSelectedItems: () => [pdf.F] } }, w, null);
            assert.isOk(await wvT.waitFor(() => said && shown(w) === pdf.A.id, 15000), "said, and the document before is shown");
            assert.deepEqual([said, viewed], [1, []]);
        });
        it("a tab that a restart or a move made: nothing is fetched or said, and it waits for a click", async () => {
            const w = await openWin(pdf.A), back = await away(pdf.F);
            asks(); fetches(back);
            await wv._wvWTMountTab(w, pdf.F.id, { select: false, await: true });
            const lazy = () => { const t = tabOf(w, pdf.F); return !!t && !t.reader && !t.browser && !!t.lazy; };
            assert.isOk(await wvT.waitFor(lazy, 15000), "mounted: back to a tab not loaded");
            wv._wvWTSwitch(w, tabOf(w, pdf.F).id);
            assert.isNotOk(lazy(), "fixture: loading");
            assert.isOk(await wvT.waitFor(lazy, 15000), "shown: the same");
            assert.deepEqual([fetched, viewed], [[], []]);
            press(w, pdf.F);
            assert.isOk(await wvT.waitFor(() => loaded(tabOf(w, pdf.F)), 30000), "the click fetches it and opens it");
            assert.deepEqual(fetched, [pdf.F.id]);
        });
    });

    describe("Locate in a reader window's item pane", () => {
        const pane = async (w) => {
            const zp = await wvT.waitFor(() => w.ZoteroPane && w.ZoteroPane.viewItems && w.ZoteroPane, 20000);
            assert.isOk(zp, "fixture: the window's item pane is there");
            return zp;
        };
        const other = { forceAlternateWindowBehavior: true };
        const without = () => /** @type {any} */ (Zotero.Reader)._readers.filter((r) => r && !r._window).length;

        it("Open in New Window once the window's first tab was closed: a new window (I3)", async () => {
            const w = await openWin(pdf.A, pdf.B), zp = await pane(w);
            wv._wvWTCloseTab(w, tabOf(w, pdf.A).id);
            assert.strictEqual(names(w), "B", "fixture: the first tab is closed");
            await zp.viewItems([pdf.B], {}, other);
            const made = await wvT.waitFor(() => readerWins().find((x) => x !== w && tabOf(x, pdf.B)), 20000);
            assert.deepEqual([!!made, without()], [true, 0], "a window with the document, and no reader without a window");
        });
        it("the same while another reader window has its first tab still", async () => {
            const far = await openWin(pdf.C), w = await openWin(pdf.A, pdf.B), zp = await pane(w);
            wv._wvWTCloseTab(w, tabOf(w, pdf.A).id);
            await zp.viewItems([pdf.B], {}, other);
            assert.isOk(await wvT.waitFor(() => readerWins().find((x) => x !== w && x !== far && tabOf(x, pdf.B)), 20000), "a window of its own");
            assert.strictEqual(without(), 0);
        });
        it("with Zotero set to open readers in windows, the entry says New Tab: a tab opens (M1)", async () => {
            const w = await openWin(pdf.A), zp = await pane(w), was = Zotero.Prefs.get("openReaderInNewWindow");
            undo.push(() => Zotero.Prefs.set("openReaderInNewWindow", !!was));
            Zotero.Prefs.set("openReaderInNewWindow", true);
            await zp.viewItems([pdf.A], {}, other);
            assert.isOk(await wvT.waitFor(() => mainTabs(pdf.A).length || readerWins().length > 1, 20000), "something opens");
            assert.deepEqual([mainTabs(pdf.A).length, readerWins().length], [1, 1], "a tab, and no second window");
        });
        it("Move to Tab in the second window of a document closes that one (M4)", async () => {
            const w = await openWin(pdf.A), zp = await pane(w);
            await zp.viewItems([pdf.A], {}, other);
            const w2 = await wvT.waitFor(() => readerWins().find((x) => x !== w && tabOf(x, pdf.A) && loaded(tabOf(x, pdf.A))), 30000);
            assert.isOk(w2, "fixture: the second window");
            stand(wv, "_getCompactTitleBarReader", () => false);   // the button is there with Zotero's own title bar
            const r = tabOf(w2, pdf.A).reader;
            const btn = await wvT.waitFor(() => { wv._wvSyncReaderMoveButton(r); return r._iframeWindow.document.querySelector(".wv-reader-to-tab"); }, 10000);
            assert.isOk(btn, "fixture: the button");
            btn.click();
            assert.isOk(await wvT.waitFor(() => mainTabs(pdf.A).length && readerWins().length === 1, 20000), "one window left, and the tab");
            assert.deepEqual([w.closed, w2.closed], [false, true]);
        });
    });

    it("several items dropped among the pinned tabs come after them, in their order (M3)", async () => {
        const w = await openWin(pdf.A, pdf.B);
        for (const t of tabsOf(w)) t.pinned = true;
        wv._wvWTRenderStrip(w);
        const x = elOf(w, pdf.A).getBoundingClientRect().left + 1;
        await wv._wvOpenItemsOnReaderStrip(w, [pdf.C.id, pdf.D.id, pdf.E.id], x);
        assert.strictEqual(names(w), "ABCDE");
        assert.isOk(await wvT.waitFor(() => loaded(tabOf(w, pdf.E)), 30000), "the last one loads");
    });

    it("a note window's tab dropped on the strip is moved there (M2)", async () => {
        const w = await openWin(pdf.A, pdf.B);
        // Zotero's own window for a note, not a window with tabs (Weavero's default).
        const DECK = "weavero.noteOpenInDeckWindow", deck = Zotero.Prefs.get(DECK);
        undo.push(() => { if (deck === undefined) Zotero.Prefs.clear(DECK); else Zotero.Prefs.set(DECK, deck); });
        Zotero.Prefs.set(DECK, false);
        await main.ZoteroPane.openNote(note.id, { openInWindow: true });
        assert.isOk(await wvT.waitFor(() => noteWins().length === 1, 20000), "fixture: the note's window");
        wv._wvMergeDragInfo = { itemID: note.id, title: "x", readerType: "note" };
        wv._wvMergeDragSourceWin = null;
        const r = elOf(w, pdf.B).getBoundingClientRect(), dt = new w.DataTransfer();
        dt.setData(MERGE, String(note.id));
        elOf(w, pdf.B).dispatchEvent(new w.DragEvent("drop", { bubbles: true, cancelable: true, clientX: r.left + 3, clientY: r.top + r.height / 2, dataTransfer: dt }));
        assert.isOk(await wvT.waitFor(() => tabOf(w, note) && !noteWins().length, 20000), "in the strip, its window closed");
        assert.strictEqual(names(w), "A?B", "where it was dropped");
    });

    // The second half of that review (12271838-1): I1, I2, M1-M4, M8.
    describe("Esc during the drag of a tab (I1)", () => {
        /** B dragged before A, over the strip, and let go nowhere; `esc`: cancelled. Gives what was torn off. */
        async function drag(w, esc) {
            /** @type {string[][]} */
            const torn = [];
            stand(wv, "_wvWTTearOffTabs", (_w, ids) => { torn.push(ids); });
            const el = elOf(w, pdf.B), dt = new w.DataTransfer(), x = elOf(w, pdf.A).getBoundingClientRect().left + 2;
            if (esc) Object.defineProperty(dt, "mozUserCancelled", { value: true });
            const ev = (type) => el.dispatchEvent(new w.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
            ev("dragstart");
            wv._wvWTLiveReorder(w, tabOf(w, pdf.B).id, x);
            assert.strictEqual(names(w), "BAC", "fixture: it follows the pointer");
            dt.dropEffect = "none";
            ev("dragend");
            await wvT.sleep(300);   // fixed-wait: nothing may follow
            return torn;
        }
        it("nothing is torn off, and the order and the pins are as before", async () => {
            const w = await openWin(pdf.A, pdf.B, pdf.C);
            tabOf(w, pdf.A).pinned = true;
            wv._wvWTRenderStrip(w);
            assert.deepEqual(await drag(w, true), []);
            assert.deepEqual([names(w), tabsOf(w).map((t) => !!t.pinned)], ["ABC", [true, false, false]]);
        });
        it("let go without Esc, it is torn off", async () => {
            const w = await openWin(pdf.A, pdf.B, pdf.C);
            assert.deepEqual(await drag(w, false), [[tabOf(w, pdf.B).id]]);
        });
    });

    it("Shift+click on a link in a reader window's own document: a main window's tab follows it (I2)", async () => {
        const w = await openWin(pdf.A), r = tabOf(w, pdf.A).reader, went = [];
        stand(wv, "_wvNavigateReaderPrimary", async (to) => { went.push(to); });
        await wv._wvOpenInDupWindow(r, { position: { pageIndex: 0, rects: [[10, 10, 100, 30]] } });
        const t = mainTabs(pdf.A)[0];
        assert.isOk(t, "a tab in the main window");
        const there = Zotero.Reader.getByTabID(t.id);
        assert.deepEqual([went.length, went[0] === there, r._wvDupReader === there, main.Zotero_Tabs.selectedID === t.id], [1, true, true, true], "followed there, paired, shown");
    });
    it("no second reader to be had: the link is followed where it is (I2)", async () => {
        const w = await openWin(pdf.A), r = tabOf(w, pdf.A).reader, went = [];
        stand(wv, "_wvNavigateReaderPrimary", async (to) => { went.push(to); });
        stand(wv, "_wvOpenDupReader", async () => null);
        await wv._wvOpenInDupWindow(r, { position: { pageIndex: 0, rects: [[10, 10, 100, 30]] } });
        assert.deepEqual([went.length, went[0] === r, r._wvDupReader || null], [1, true, null]);
    });

    // Before the next one: without the repair that one opens a window for B late, which this case would then be given.
    it("all of them with one: the first one's window takes the others (M1)", async () => {
        const w = await openWin(pdf.A);
        await openWin(pdf.B);
        const got = await wv._wvOpenItemsInOneReaderWindow([pdf.A, pdf.B].map((i) => ({ id: i.id, kind: "reader" })));
        assert.deepEqual([got === w, names(w), readerWins().length], [true, "AB", 2]);
    });
    it("several documents in one new window, the first with a window of its own (M1)", async () => {
        const w = await openWin(pdf.A);
        const w2 = await wv._wvOpenItemsInOneReaderWindow([pdf.A, pdf.B].map((i) => ({ id: i.id, kind: "reader" })));
        assert.isOk(w2 && w2 !== w, "a new window");
        assert.deepEqual([[...names(w2)].sort().join(""), names(w), readerWins().length], ["AB", "A", 2]);
    });

    it("the title bar option off and on again leaves the user's own main window tab (M2)", async () => {
        const w = await openWin(pdf.A, pdf.B, pdf.C);
        await Zotero.Reader.open(pdf.B.id, null, { openInWindow: false, allowDuplicate: true });
        assert.lengthOf(mainTabs(pdf.B), 1, "fixture: the user's tab");
        const his = mainTabs(pdf.B)[0].id;
        wv._wvDisableMigrateReaderTabs();
        assert.isOk(await wvT.waitFor(() => names(w) === "A" && mainTabs(pdf.C).length, 20000), "fixture: the others went to the main window");
        await wv._wvEnablePullBackReaderTabs();
        assert.deepEqual([names(w), mainTabs(pdf.B).map((t) => t.id), mainTabs(pdf.C).length], ["ABC", [his], 0], "back; the copy made meanwhile closed, the user's tab not");
    });

    // A second reading of 1.4.0, 2026-12-31 (02-13A n. 2). The window's own document is never moved to the main window.
    it("the same, with the window closed meanwhile and its own document opened in the main window: that tab stays", async () => {
        const w = await openWin(pdf.A, pdf.B);
        wv._wvDisableMigrateReaderTabs();
        assert.isOk(await wvT.waitFor(() => names(w) === "A" && mainTabs(pdf.B).length, 20000), "fixture: the other went to the main window");
        w.close();
        assert.isOk(await wvT.waitFor(() => !readerWins().length, 10000), "fixture: closed");
        await Zotero.Reader.open(pdf.A.id, null, { openInWindow: false, allowDuplicate: true });
        assert.lengthOf(mainTabs(pdf.A), 1, "fixture: the user's tab");
        const his = mainTabs(pdf.A)[0].id;
        await wv._wvEnablePullBackReaderTabs();
        assert.deepEqual([readerWins().map(names), mainTabs(pdf.A).map((t) => t.id), mainTabs(pdf.B).length], [["AB"], [his], 0]);
    });

    it("a tab moved to another reader window and closed there at once stays out of Zotero's list (M3)", async () => {
        const from = await openWin(pdf.A, pdf.B), to = await openWin(pdf.C, pdf.D), r = tabOf(from, pdf.B).reader;
        wv._wvMergeDragInfo = { itemID: pdf.B.id, sourceTabId: tabOf(from, pdf.B).id, title: "x", readerType: "pdf" };
        wv._wvMergeDragSourceWin = from;
        wv._wvWTHandleCrossWindowDrop(to);
        assert.isOk(await wvT.waitFor(() => tabOf(to, pdf.B) && !tabOf(from, pdf.B), 20000, 20), "moved");
        const kept = tabOf(to, pdf.B).reader === r;
        wv._wvWTCloseTab(to, tabOf(to, pdf.B).id);
        await wvT.sleep(900);   // fixed-wait: past the 500 ms after which the move looks at the list again
        assert.isOk(kept, "fixture: moved without a reload");
        assert.isNotOk(/** @type {any} */ (Zotero.Reader)._readers.some((x) => x && x._isUninitialized), "no closed reader in the list");
    });

    it("the + button says which papers have nothing to open, and gives a Word file to Zotero (M4)", async () => {
        const w = await openWin(pdf.A), bare = await wvT.createItem("journalArticle", { title: "WV-TEST open kinds no file" });
        cleanup.push(() => wvT.erase(bare));
        asks();
        /** @type {string[]} */
        const said = [];
        stand(wv, "_wvToast", (_t, lines) => { said.push(...lines); });
        stand(w, "openDialog", (_u, _n, _f, io) => { io.dataOut = [bare.id, word.id, pdf.B.id]; io.deferred.resolve(); });
        w.document.querySelector(".wv-window-newtab-btn").click();
        assert.isOk(await wvT.waitFor(() => said.length, 20000), "said");
        assert.deepEqual([names(w), viewed, said.length], ["AB", [word.id], 1]);
        assert.include(said[0], "WV-TEST open kinds no file");
    });

    // Of the harness: were a closed window not counted, wvT.collectReaderWindows would do nothing, and no case say so.
    it("the suite counts a reader window closed", async () => {
        (await openWin(pdf.A)).close();
        assert.isAtLeast(await wvT.collectReaderWindows(), 1, "counted");
        assert.strictEqual(await wvT.collectReaderWindows(), 0, "nothing left to do");
    });

    it("main window tabs dragged out for which no window comes are back in their places (M8)", async () => {
        const add = (i) => main.Zotero_Tabs.add({ type: "reader-unloaded", title: "WV " + i.id, data: { itemID: i.id }, select: false }).id;
        const ids = [pdf.A, pdf.B, pdf.C].map(add), order = () => main.Zotero_Tabs._tabs.map((t) => t.data && t.data.itemID), was = order();
        stand(wv, "_wvOpenItemsInNewReaderWindow", async () => null);
        wv._wvMainTearOffTabs(main, ids.slice(0, 2));
        await wvT.waitFor(() => mainTabs(pdf.A).length && mainTabs(pdf.B).length, 5000);
        assert.deepEqual([order(), mainTabs(pdf.A).map((t) => t.type)], [was, ["reader-unloaded"]]);
    });
});

// The same command to a main window, on every Zotero.
describe("Weavero — Open In a main window: a file the reader cannot show, a PDF not on this computer", function () {
    this.timeout(60000);
    /** @type {any} */
    let wv, main, word, pdf;
    let wordPath = "";
    /** @type {Array<() => void>} */
    let undo = [];
    const Z = /** @type {any} */ (Zotero);
    const tabs = (item) => main.Zotero_Tabs._tabs.filter((t) => t.data && t.data.itemID === item.id);
    const openIn = (item) => wv._wvOpenInTarget({ ZoteroPane: { getSelectedItems: () => [item] } }, main, null);
    function stand(o, k, v) {
        const had = Object.getOwnPropertyDescriptor(o, k);
        Object.defineProperty(o, k, { value: v, configurable: true, writable: true });
        undo.push(() => { if (had) Object.defineProperty(o, k, had); else delete o[k]; });
    }
    before(async () => {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvOpenInTarget");
        main = Zotero.getMainWindow();
        wordPath = PathUtils.join(PathUtils.tempDir, "wv-openin-" + Date.now() + ".doc");
        await IOUtils.writeUTF8(wordPath, "WV-TEST an invented text");
        word = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(wordPath), contentType: "application/msword" });
        pdf = await wvT.createTestPDFItem("wv-openin");
    });
    afterEach(() => {
        for (const f of undo.reverse()) f();
        undo = [];
        for (const i of [word, pdf]) for (const t of tabs(i)) main.Zotero_Tabs.close(t.id);
    });
    after(async () => {
        await wvT.sleep(500);   // fixed-wait: the reader's own teardown
        await wvT.erase(...[word, pdf].filter(Boolean));
        if (wordPath) await IOUtils.remove(wordPath, { ignoreAbsent: true });
    });

    it("a Word file goes to Zotero's own opening, and no tab opens (I1)", async () => {
        /** @type {number[]} */
        const viewed = [];
        stand(main.ZoteroPane, "viewAttachment", async (id) => { viewed.push(id); });
        await openIn(word);
        assert.deepEqual([viewed, tabs(word).length], [[word.id], 0]);
    });
    it("a PDF not here is fetched before its tab opens (I2)", async () => {
        const path = await pdf.getFilePathAsync(), bytes = await IOUtils.read(path);
        /** @type {string[]} */
        const did = [];
        stand(Z.Sync.Storage.Local, "getEnabledForLibrary", () => true);
        stand(Z.Sync.Runner, "downloadFile", async () => { did.push("fetched, tabs: " + tabs(pdf).length); await IOUtils.write(path, bytes); });
        await IOUtils.remove(path);
        try { await openIn(pdf); }
        // Only where the fetch did not: written again, it would be cut under the reader that has it open by now.
        finally { if (!(await IOUtils.exists(path))) await IOUtils.write(path, bytes); }
        assert.deepEqual([did, tabs(pdf).length], [["fetched, tabs: 0"], 1]);
    });
});

// The way a followed link arrives in a reader (12271838-1, M5 and M6), on every Zotero; the views are invented ones.
describe("Weavero — a followed link in a reader: the last click has the view, an accent in an anchor is found", function () {
    this.timeout(30000);
    /** @type {any} */
    let wv;
    before(() => { wv = wvT.plugin(); if (!wv) wvT.absent("plugin"); wvT.method("_wvNavigateView"); });

    it("two clicks close together: the first one's page, slow to draw, does not take the mark back (M5)", async () => {
        const pages = Array.from({ length: 9 }, () => ({ viewport: {}, div: {}, renderingState: 3 }));
        const pdfViewer = { pagesCount: 9, currentPageNumber: 1, _pages: pages };
        /** @type {number[]} */
        const marks = [];
        const view = {
            _iframeWindow: { PDFViewerApplication: { pdfViewer } },
            navigateToPosition(p) { pdfViewer.currentPageNumber = p.pageIndex + 1; },
            _highlightPosition(p) { marks.push(p.pageIndex); },
        };
        const own = Object.getOwnPropertyDescriptor(wv, "_wvEnsureResettableHighlight");
        wv._wvEnsureResettableHighlight = () => {};
        try {
            const to = (pageIndex) => wv._wvNavigateView(view, { position: { pageIndex, rects: [[10, 10, 200, 40]] } });
            pages[5].renderingState = 0;
            const first = to(5);
            await wvT.sleep(400);   // fixed-wait: the first one waits for its page
            await to(2);
            pages[5].renderingState = 3;
            await first;
            assert.deepEqual([marks, pdfViewer.currentPageNumber], [[2], 3]);
        }
        finally { if (own) Object.defineProperty(wv, "_wvEnsureResettableHighlight", own); else delete wv._wvEnsureResettableHighlight; }
    });

    /** A snapshot's view whose page has the ids `ids`; `did`: what was asked of it. */
    const page = (ids) => {
        /** @type {string[]} */
        const did = [];
        const el = { getBoundingClientRect: () => ({ top: 0 }), scrollIntoView() { did.push("scrolled"); } };
        const location = { set hash(h) { did.push(h); } };
        return { did, view: { _iframeWindow: { innerHeight: 600 }, _iframeDocument: { getElementById: (i) => (ids.includes(i) ? el : null), getElementsByName: () => [], location } } };
    };
    it("an anchor with an accent is found at once (M6)", async () => {
        const p = page(["R\u00e9f"]), t0 = Date.now();
        await wv._wvNavigateDomView(p.view, { hash: "#R%C3%A9f" });
        assert.deepEqual(p.did, ["scrolled"]);
        assert.isBelow(Date.now() - t0, 3000, "not after the wait for an element that never comes");
    });
    it("an anchor that is not in the page: its address is set once (M6)", async () => {
        const p = page([]);
        await wv._wvNavigateDomView(p.view, { hash: "#100%" });
        assert.deepEqual(p.did, ["#100%"]);
    });
});
