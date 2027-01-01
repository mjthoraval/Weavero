/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// The tabs of a reader window (Zotero 10; on Zotero 11 such a window is a main window): what its menus act on, and
// where a tab goes when it leaves (review of dev.349, 2026-12-26: G47-G49, G51, G52, G54). Invented items only.
describe("Weavero — a reader window's tabs: the menus act on the tab shown, a moved tab is not a closed one", function () {
    this.timeout(120000);
    const MERGE = "application/x-weavero-reader-merge";
    /** @type {any} */
    let wv, main;
    /** @type {Record<string, any>} */
    const pdf = {}, paper = {};
    /** @type {any} */
    let note, loose;
    const readerWins = () => [...Services.wm.getEnumerator("zotero:reader")].filter((w) => !w.closed);
    const tabsOf = (w) => ((w._wvWT && w._wvWT.tabs) || []);
    const tabOf = (w, item) => tabsOf(w).find((t) => t.itemID === item.id);
    const names = (w) => tabsOf(w).map((t) => Object.keys(pdf).find((k) => pdf[k].id === t.itemID) || "?").join("");
    const mainTabs = (item) => main.Zotero_Tabs._tabs.filter((t) => t.data && t.data.itemID === item.id);
    /** The closed windows Weavero would reopen that hold `item`. */
    const closedWith = (item) => (wv._wvClosedStack || []).filter((e) => e.kind === "readerWindow" && (e.tabs || []).some((t) => t.itemID === item.id));

    /** A reader window with `first` as its own document and `more` as further tabs, every PDF loaded. */
    async function openWin(first, ...more) {
        const known = new Set(readerWins());
        await Zotero.Reader.open(first.id, null, { openInWindow: true, allowDuplicate: true });
        const w = await wvT.waitFor(() => readerWins().find((x) => !known.has(x) && tabOf(x, first)), 30000);
        assert.isOk(w, "fixture: the window opened");
        for (const i of more) assert.isOk(await wv._wvWTMountTab(w, i.id, { allowDuplicate: true, select: false, await: true }), "fixture: a further tab");
        assert.isOk(await wvT.waitFor(() => tabsOf(w).every((t) => t.type === "note" || (t.reader && t.reader._internalReader)), 30000), "fixture: loaded");
        return w;
    }
    /** The reader window's tab menu, opened for `item`'s tab; `fn` gets the menu. */
    function onMenu(w, item, fn) {
        w._wvWTCtxTabId = String(tabOf(w, item).id);
        const menu = w.document.getElementById("wv-window-tab-context-menu");
        assert.isOk(menu, "the tab menu is there");
        menu.dispatchEvent(new w.Event("popupshowing"));
        return fn(menu);
    }
    const entry = (menu, l10nID) => [...menu.children].find((e) => e.getAttribute("data-l10n-id") === l10nID);
    const argsOf = (el) => JSON.parse(el.getAttribute("data-l10n-args") || "{}");
    /** Zotero closes the menu first and sends the command again a turn later (customElements.js). */
    const choose = async (el) => { el.doCommand(); await wvT.sleep(100); };   // fixed-wait: that turn; a case where nothing must happen has nothing to wait for

    before(async function () {
        if (wvT.nativeWindows()) this.skip();   // version: needs a Zotero with reader windows
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvWTMountTab", "_wvReaderMenubarActiveItem", "_moveReaderToTab", "_wvWTHandleCrossWindowDrop", "_wvConvertReaderWindowToMain"]) wvT.method(m);
        main = Zotero.getMainWindow();
        for (const k of ["A", "B", "C", "D", "E"]) {
            paper[k] = await wvT.createItem("journalArticle", { title: "WV-TEST tab moves " + k });
            pdf[k] = await wvT.createTestPDFItem("wv-tabmoves-" + k, { parentItemID: paper[k].id });
        }
        const mkNote = async (parent) => {
            const n = new Zotero.Item("note");
            n.libraryID = paper.A.libraryID;
            if (parent) n.parentID = parent.id;
            n.setNote("<p>WV-TEST tab moves note</p>");
            await n.saveTx();
            return n;
        };
        note = await mkNote(paper.B);
        loose = await mkNote(null);
    });
    afterEach(async function () {
        if (wvT.nativeWindows()) return;
        for (const w of readerWins()) w.close();
        await wvT.waitFor(() => !readerWins().length, 10000);
        const ids = [...Object.values(pdf), note, loose].filter(Boolean).map((i) => i.id);
        for (const t of [...main.Zotero_Tabs._tabs]) if (t.data && ids.includes(t.data.itemID)) main.Zotero_Tabs.close(t.id);
        await wvT.closeMainWindowsBut([main]);
        await wvT.collectReaderWindows();
    });
    after(async () => {
        await wvT.sleep(500);   // fixed-wait: the readers' own teardown
        await wvT.erase(...[note, loose, ...Object.values(pdf), ...Object.values(paper)].filter(Boolean));
    });

    it("Close Other Tabs leaves the pinned tabs; with nothing else to close there is no such entry", async () => {
        const w = await openWin(pdf.A, pdf.B, pdf.C, pdf.D);
        tabOf(w, pdf.B).pinned = true;
        wv._wvWTRenderStrip(w);
        const label = Zotero.getString("tabs.closeOther");
        const other = (menu) => [...menu.children].find((e) => e.getAttribute("label") === label);
        await onMenu(w, pdf.C, (menu) => { assert.isOk(other(menu) && !other(menu).hidden, "fixture: the entry"); return choose(other(menu)); });
        assert.isOk(await wvT.waitFor(() => tabsOf(w).length <= 2 || null, 10000), "the others closed: " + tabsOf(w).length);
        assert.sameMembers(tabsOf(w).map((t) => t.itemID), [pdf.B.id, pdf.C.id], "the pinned one and the one of the menu stay");
        onMenu(w, pdf.C, (menu) => assert.isTrue(!other(menu) || !!other(menu).hidden, "nothing more to close: no entry"));
    });

    it("with a note shown, Copy Citation and Copy Bibliography take the note's paper, and Find opens in no other document (G52)", async () => {
        const w = await openWin(pdf.A);
        assert.strictEqual(wv._wvReaderMenubarActiveItem(w).id, paper.A.id, "the PDF shown: its paper");
        const find = await wvT.waitFor(() => w.document.getElementById("wv-reader-find-item"), 10000);
        assert.isOk(find, "the Find entry is there");
        const reader = tabOf(w, pdf.A).reader || Zotero.Reader._readers.find((r) => r._window === w);
        let asked = 0;
        reader.toggleFindPopup = () => { asked++; };
        await choose(find);
        assert.strictEqual(asked, 1, "the PDF shown: Find opens in it");
        await wv._wvWTMountTab(w, note.id, { select: true, await: true });
        assert.strictEqual(w._wvWT.activeId, tabOf(w, note).id, "fixture: the note is shown");
        const got = wv._wvReaderMenubarActiveItem(w);
        await choose(find);
        await wv._wvWTMountTab(w, loose.id, { select: true, await: true });
        const none = wv._wvReaderMenubarActiveItem(w);
        assert.deepEqual([got && got.id, asked, none && none.id], [paper.B.id, 1, null], "the note's paper; no Find in the hidden PDF; a note of no paper: nothing to cite");
    });

    it("the last tab moved to the main window: the window it leaves is not a closed one (G49)", async () => {
        // Those the other cases closed are in the list by right.
        const had = [pdf.A, pdf.B, pdf.C].map((i) => closedWith(i).length);
        const w = await openWin(pdf.A);
        wv._wvWTMoveTabToMain(w, tabOf(w, pdf.A).id, main, { noFocus: true });
        assert.isOk(await wvT.waitFor(() => w.closed && mainTabs(pdf.A).length, 20000), "moved");
        const w2 = await openWin(pdf.B, pdf.C);
        wv._wvWTMoveSelectionToMain(w2, tabsOf(w2).map((t) => t.id), main, tabOf(w2, pdf.B).id);
        assert.isOk(await wvT.waitFor(() => w2.closed && mainTabs(pdf.B).length && mainTabs(pdf.C).length, 20000), "both moved");
        assert.deepEqual([pdf.A, pdf.B, pdf.C].map((i) => closedWith(i).length), had, "nothing to reopen: they are open in the main window");
    });

    it("nor is a tab moved out of a window that stays one closed in it (G49)", async () => {
        const w = await openWin(pdf.A, pdf.B);
        wv._wvWTMoveTabToMain(w, tabOf(w, pdf.B).id, main, { noFocus: true });
        assert.isOk(await wvT.waitFor(() => !tabOf(w, pdf.B) && mainTabs(pdf.B).length, 20000), "moved");
        assert.deepEqual((w._wvWTClosed || []).map((t) => t.itemID), [], "Reopen Closed Tab has nothing");
    });

    it("a reader window made a main window is not a closed one (G49)", async () => {
        const had = closedWith(pdf.A).length, w = await openWin(pdf.A);
        await wv._wvConvertReaderWindowToMain(w);
        const made = Zotero.getMainWindows().find((x) => x !== main && x.Zotero_Tabs._tabs.some((t) => t.data && t.data.itemID === pdf.A.id));
        assert.isOk(made && w.closed, "converted");
        assert.lengthOf(closedWith(pdf.A), had, "nothing to reopen: it is open in the new window");
    });

    // The way that closes here and opens there: the opening is made to fail, once the source is closed.
    describe("a move whose opening fails: the document is where a closed one is", () => {
        const Reader = /** @type {any} */ (Zotero.Reader), realOpen = Reader.open;
        /** @type {(() => void) | null} */
        let undo = null;
        afterEach(() => { if (undo) undo(); undo = null; });
        /** Neither Zotero.Reader.open, the main window's add nor its openNote opens anything. */
        function failing() {
            const T = main.Zotero_Tabs, P = main.ZoteroPane, add = Object.getOwnPropertyDescriptor(T, "add"), note = Object.getOwnPropertyDescriptor(P, "openNote");
            const back = (o, k, d) => { if (d) Object.defineProperty(o, k, d); else delete o[k]; };
            Reader.open = async () => { throw new Error("WV-TEST the opening fails"); };
            T.add = () => { throw new Error("WV-TEST no tab"); };
            P.openNote = async () => { throw new Error("WV-TEST no note"); };
            undo = () => { Reader.open = realOpen; back(T, "add", add); back(P, "openNote", note); };
        }
        const listed = (w) => (w._wvWTClosed || []).map((t) => t.itemID);

        for (const [what, item, go] of /** @type {Array<[string, () => any, (w: any, id: any) => void]>} */ ([
            ["Move Tab to Main Window", () => pdf.B, (w, id) => wv._wvWTMoveTabToMain(w, id, main)],
            ["the same in the background", () => pdf.B, (w, id) => wv._wvWTMoveTabToMain(w, id, main, { noFocus: true })],
            ["the same for a note", () => note, (w, id) => wv._wvWTMoveTabToMain(w, id, main)],
            ["Move Tab to New Window", () => pdf.B, (w, id) => wv._wvWTTearOffTab(w, id)],
        ])) it(what + ": in the window it left, Reopen Closed Tab has it", async () => {
            const w = await openWin(pdf.A, item());
            failing();
            go(w, tabOf(w, item()).id);
            assert.isOk(await wvT.waitFor(() => !tabOf(w, item()), 20000), "fixture: closed here");
            await wvT.waitFor(() => listed(w).length, 6000);
            assert.deepEqual(listed(w), [item().id]);
        });

        it("a note whose opening never ends: in the window it left all the same", async () => {
            const w = await openWin(pdf.A, note);
            failing();
            main.ZoteroPane.openNote = () => new Promise(() => {});
            wv._wvWTMoveTabToMain(w, tabOf(w, note).id, main);
            assert.isOk(await wvT.waitFor(() => !tabOf(w, note), 20000), "fixture: closed here");
            await wvT.waitFor(() => listed(w).length, 45000);
            assert.deepEqual(listed(w), [note.id]);
        });

        it("a note's move that fails before its opening says that it is over", async () => {
            const real = Object.getOwnPropertyDescriptor(Zotero, "getMainWindow");
            let over = 0;
            Zotero.getMainWindow = () => { throw new Error("WV-TEST no main window"); };
            try { wv._moveNoteToTab(note.id, null, () => { over++; }); }
            finally { Object.defineProperty(Zotero, "getMainWindow", real); }
            await wvT.waitFor(() => over, 3000);
            assert.strictEqual(over, 1);
        });

        it("Move Tabs to Main Window, two of three", async () => {
            const w = await openWin(pdf.A, pdf.B, pdf.C);
            failing();
            wv._wvWTMoveSelectionToMain(w, [pdf.B, pdf.C].map((i) => tabOf(w, i).id), main);
            assert.isOk(await wvT.waitFor(() => tabsOf(w).length === 1, 20000), "fixture: closed here");
            await wvT.waitFor(() => listed(w).length === 2, 6000);
            assert.deepEqual(listed(w), [pdf.B.id, pdf.C.id]);
        });

        it("the last tab, or all of them: the window has gone too, and is a closed one with them", async () => {
            const newest = () => { const e = (wv._wvClosedStack || []).at(-1); return ((e && e.kind === "readerWindow" && e.tabs) || []).map((t) => t.itemID); };
            const last = () => (wv._wvClosedStack || []).at(-1);   // the entry, not the length: the list has a maximum
            let was = last();
            const w = await openWin(pdf.D);
            failing();
            wv._wvWTMoveTabToMain(w, tabOf(w, pdf.D).id, main, { noFocus: true });
            await wvT.waitFor(() => last() !== was, 10000);
            assert.deepEqual(newest(), [pdf.D.id], "the last tab");
            if (undo) undo();
            was = last();
            const w2 = await openWin(pdf.D, pdf.E);
            failing();
            wv._wvWTMoveSelectionToMain(w2, tabsOf(w2).map((t) => t.id), main);
            await wvT.waitFor(() => last() !== was, 10000);
            assert.deepEqual(newest(), [pdf.D.id, pdf.E.id], "all of them, in one window");
        });

        it("Move Tabs to New Window, no window for them: in the window they left, Reopen Closed Tab has them", async () => {
            const w = await openWin(pdf.A, pdf.B, pdf.C), swap = Object.getOwnPropertyDescriptor(wv, "_wvSwapTearOffToWindow");
            failing();
            const back = undo;
            wv._wvSwapTearOffToWindow = async () => null;   // the way without a reload finds no window either
            undo = () => { back(); if (swap) Object.defineProperty(wv, "_wvSwapTearOffToWindow", swap); else delete wv._wvSwapTearOffToWindow; };
            wv._wvWTTearOffTabs(w, [pdf.B, pdf.C].map((i) => tabOf(w, i).id));
            assert.isOk(await wvT.waitFor(() => tabsOf(w).length === 1, 20000), "fixture: closed here");
            await wvT.waitFor(() => listed(w).length === 2, 10000);
            assert.deepEqual(listed(w), [pdf.B.id, pdf.C.id]);
        });

        it("Move Tabs to New Window, the window there and one of them not taken: that one is in the window it left", async () => {
            const w = await openWin(pdf.A, pdf.B, note), known = new Set(readerWins()), mount = Object.getOwnPropertyDescriptor(wv, "_wvWTMountTab"), real = wv._wvWTMountTab;
            wv._wvWTMountTab = function (to, id, ...more) { return id === note.id ? Promise.reject(new Error("WV-TEST not taken")) : real.call(this, to, id, ...more); };
            undo = () => { if (mount) Object.defineProperty(wv, "_wvWTMountTab", mount); else delete wv._wvWTMountTab; };
            wv._wvWTTearOffTabs(w, [pdf.B, note].map((i) => tabOf(w, i).id));
            assert.isOk(await wvT.waitFor(() => readerWins().some((x) => !known.has(x) && tabOf(x, pdf.B)), 30000), "fixture: the PDF in its new window");
            assert.isOk(await wvT.waitFor(() => !tabOf(w, note), 20000), "fixture: the note closed here");
            await wvT.waitFor(() => listed(w).length, 6000);
            assert.deepEqual(listed(w), [note.id]);
        });

        it("Move Tabs to New Window with a new group: a tab whose document opened nowhere stays open", async () => {
            const w = await openWin(pdf.A, pdf.B, pdf.C);
            failing();
            await wv._wvMoveTabsToNewReaderWindow(w, [pdf.B, pdf.C].map((i) => tabOf(w, i).id), true);
            await wvT.sleep(500);   // fixed-wait: where nothing must close there is nothing to wait for
            assert.strictEqual(names(w), "ABC", "both still there");
            assert.deepEqual(listed(w), [], "and in no list of closed ones");
        });

        it("the same for one tab that does open: it is moved, not copied", async () => {
            const w = await openWin(pdf.A, pdf.B), known = new Set(readerWins());
            await wv._wvMoveTabsToNewReaderWindow(w, [tabOf(w, pdf.B).id], true);
            assert.isOk(await wvT.waitFor(() => readerWins().some((x) => !known.has(x) && tabOf(x, pdf.B)), 30000), "in a window of its own");
            assert.isOk(await wvT.waitFor(() => names(w) === "A", 10000), "and no longer here");
        });
    });

    // Zotero 10 gives a document's own window back when a new one is asked for: nothing new came, and the tab closed.
    describe("Move to New Window with a new group, the document the window was opened with", () => {
        /** The open reader windows that have `item`, each with how many of its tabs are in one group with `item`'s. */
        const where = (item) => readerWins().filter((x) => tabOf(x, item)).map((x) => { const g = tabOf(x, item).wvGroupId; return g ? tabsOf(x).filter((t) => t.wvGroupId === g).length : 0; });

        it("beside another tab: in a window of its own, grouped; the other tab stays", async () => {
            const w = await openWin(pdf.A, pdf.B), known = new Set(readerWins());
            await wv._wvMoveTabsToNewReaderWindow(w, [tabOf(w, pdf.A).id], true);
            await wvT.waitFor(() => readerWins().some((x) => !known.has(x) && tabOf(x, pdf.A) && tabOf(x, pdf.A).wvGroupId), 20000);
            assert.isFalse(w.closed, "the window it left stays");
            assert.strictEqual(names(w), "B", "with the other tab");
            assert.deepEqual(where(pdf.A), [1], "open once, in a group of its own");
            assert.isTrue(readerWins().some((x) => !known.has(x) && tabOf(x, pdf.A)), "in a new window");
        });

        it("with the note beside it: both in one new window, in one group", async () => {
            const w = await openWin(pdf.A, pdf.B, note), known = new Set(readerWins());
            await wv._wvMoveTabsToNewReaderWindow(w, [pdf.A, note].map((i) => tabOf(w, i).id), true);
            await wvT.waitFor(() => readerWins().some((x) => !known.has(x) && tabOf(x, pdf.A) && tabOf(x, pdf.A).wvGroupId), 20000);
            assert.strictEqual(names(w), "B");
            assert.deepEqual([where(pdf.A), where(note)], [[2], [2]]);
        });

        it("alone in its window: it has a window already, and is grouped there", async () => {
            const w = await openWin(pdf.A);
            await wv._wvMoveTabsToNewReaderWindow(w, [tabOf(w, pdf.A).id], true);
            await wvT.waitFor(() => w.closed || tabOf(w, pdf.A).wvGroupId, 10000);
            await wvT.sleep(500);   // fixed-wait: where nothing must close there is nothing to wait for
            assert.isFalse(w.closed, "the window stays");
            assert.deepEqual(where(pdf.A), [1]);
        });
    });

    /** `items` of `from` dropped on `to`'s strip, just inside the left edge of `before`'s tab. */
    function dropBefore(from, items, to, before) {
        const drag = tabOf(from, items[0]);
        from._wvSelWTabIDs = new Set(items.length > 1 ? items.map((i) => tabOf(from, i).id) : []);
        wv._wvMergeDragInfo = { itemID: drag.itemID, sourceTabId: drag.id, title: "x", readerType: drag.type };
        wv._wvMergeDragSourceWin = from;
        const el = to.document.querySelectorAll(".wv-window-tabs > .wv-window-tab")[tabsOf(to).indexOf(tabOf(to, before))];
        const r = el.getBoundingClientRect();
        const dt = new to.DataTransfer();
        dt.setData(MERGE, String(drag.itemID));
        el.dispatchEvent(new to.DragEvent("drop", { bubbles: true, cancelable: true, clientX: r.left + 3, clientY: r.top + r.height / 2, dataTransfer: dt }));
    }

    it("a tab dropped on another reader window's strip lands where the ghost showed it (G48)", async () => {
        const from = await openWin(pdf.A, pdf.B), to = await openWin(pdf.C, pdf.D);
        dropBefore(from, [pdf.B], to, pdf.D);
        assert.isOk(await wvT.waitFor(() => tabOf(to, pdf.B) && !tabOf(from, pdf.B), 30000), "moved");
        await wvT.waitFor(() => names(to) === "CBD", 3000);
        assert.strictEqual(names(to), "CBD");
    });

    it("several dropped together stay together there, and they are the ones selected (G48)", async () => {
        const from = await openWin(pdf.A, pdf.B, pdf.C), to = await openWin(pdf.D, pdf.E);
        assert.strictEqual(tabOf(from, pdf.B).id, tabOf(to, pdf.E).id, "fixture: the first further tab of each window has the same id");
        dropBefore(from, [pdf.B, pdf.C], to, pdf.E);
        assert.isOk(await wvT.waitFor(() => tabOf(to, pdf.B) && tabOf(to, pdf.C) && (to._wvSelWTabIDs || new Set()).size, 40000), "moved");
        await wvT.waitFor(() => names(to) === "DBCE", 3000);
        const sel = tabsOf(to).filter((t) => to._wvSelWTabIDs.has(t.id)).map((t) => t.itemID);
        assert.deepEqual([names(to), sel], ["DBCE", [pdf.B.id, pdf.C.id]], "the order, and the tabs selected");
    });

    it("a move ends though the window's own timer stops with the swap (Zotero 10 does it at times)", async () => {
        const from = await openWin(pdf.A, pdf.B), to = await openWin(pdf.C, pdf.D);
        const real = to.setTimeout;
        let lost = 0;
        to.setTimeout = (fn, ms, ...a) => { if (ms === 60) { lost++; return 0; } return real.call(to, fn, ms, ...a); };
        try {
            dropBefore(from, [pdf.B], to, pdf.D);
            assert.isOk(await wvT.waitFor(() => tabOf(to, pdf.B) && !tabOf(from, pdf.B), 15000), "moved; timers of the window that stopped: " + lost);
        }
        finally { to.setTimeout = real; }
    });

    it("the item pane follows the document's paper: one given, another given, taken away (G51)", async () => {
        const w = await openWin(pdf.D);
        const pane = await wvT.waitFor(() => w.document.getElementById("wv-reader-item-details"), 20000);
        assert.isOk(pane, "fixture: the window's item pane");
        const shows = (id) => wvT.waitFor(() => pane.item && pane.item.id === id, 5000);
        assert.isOk(await shows(paper.D.id), "fixture: the document's paper");
        /** @type {Array<[string, any]>} */
        const steps = [["another paper", paper.E], ["no paper", null], ["a paper again", paper.D]];
        try {
            for (const [what, to] of steps) {
                pdf.D.parentID = to ? to.id : false;
                await pdf.D.saveTx();
                assert.isOk(await shows((to || pdf.D).id), what + ": the pane shows item " + (pane.item && pane.item.id) + ", not " + (to || pdf.D).id + "; a tag typed there goes to the wrong one");
            }
        }
        finally { if (pdf.D.parentID !== paper.D.id) { pdf.D.parentID = paper.D.id; await pdf.D.saveTx(); } }
    });

    it("Pin Tab and Close on one of several selected tabs act on them all, and say how many (G54)", async () => {
        const w = await openWin(pdf.A, pdf.B, pdf.C);
        w._wvSelWTabIDs = new Set([tabOf(w, pdf.B).id, tabOf(w, pdf.C).id]);
        const said = await onMenu(w, pdf.B, async (m) => { const e = entry(m, "weavero-menu-tab-pin"); const a = argsOf(e); await choose(e); return a; });
        const pinned = tabsOf(w).filter((t) => t.pinned).map((t) => t.itemID);
        assert.deepEqual([Number(said.count), said.action, pinned], [2, "pin", [pdf.B.id, pdf.C.id]], "Pin 2 Tabs");
        const undo = await onMenu(w, pdf.C, async (m) => { const e = entry(m, "weavero-menu-tab-pin"); const a = argsOf(e); await choose(e); return a; });
        assert.deepEqual([undo.action, tabsOf(w).filter((t) => t.pinned).length], ["unpin", 0], "Unpin 2 Tabs");
        await onMenu(w, pdf.B, async (m) => {
            const e = entry(m, "weavero-menu-tab-close");
            assert.isOk(e, "Close 2 Tabs, as the main window says it");
            assert.strictEqual(Number(argsOf(e).count), 2);
            await choose(e);
        });
        assert.isOk(await wvT.waitFor(() => tabsOf(w).length === 1, 10000), "both closed");
        assert.isOk(tabOf(w, pdf.A), "the third stays");
        onMenu(w, pdf.A, (m) => assert.isNotOk(entry(m, "weavero-menu-tab-close"), "one tab: Zotero's own Close"));
    });

    // macOS keeps Zotero open without a main window: getMainWindow gives null until one is asked for.
    for (const [what, item, go] of /** @type {Array<[string, () => any, (w: any) => void]>} */ ([
        ["Move to Tab", () => pdf.A, () => wv._moveReaderToTab(pdf.A.id)],
        ["Move Tab to Main Window", () => pdf.A, (w) => wv._wvWTMoveTabToMain(w, tabOf(w, pdf.A).id)],
        ["Move Tabs to Main Window", () => pdf.A, (w) => wv._wvWTMoveSelectionToMain(w, [tabOf(w, pdf.A).id], null)],
    ])) it(what + " with no main window open: one opens first, and the document is in it (G47)", async () => {
        const w = await openWin(item());
        const own = Object.getOwnPropertyDescriptor(Zotero, "getMainWindow"), ownOpen = Object.getOwnPropertyDescriptor(Zotero, "openMainWindow");
        const real = Zotero.getMainWindow;
        /** @type {boolean | null} */
        let hereWhenAsked = null;
        const Z = /** @type {any} */ (Zotero);
        try {
            Z.getMainWindow = () => (hereWhenAsked === null ? null : real.call(Zotero));
            Z.openMainWindow = () => { hereWhenAsked = !w.closed; };
            go(w);
            await wvT.waitFor(() => hereWhenAsked !== null, 3000);
        }
        finally {
            if (own) Object.defineProperty(Zotero, "getMainWindow", own); else delete Z.getMainWindow;
            if (ownOpen) Object.defineProperty(Zotero, "openMainWindow", ownOpen); else delete Z.openMainWindow;
        }
        assert.strictEqual(hereWhenAsked, true, "a main window was asked for while the document was still open");
        assert.isOk(await wvT.waitFor(() => mainTabs(item()).length && w.closed, 20000), "the document is in the main window, its own window closed");
    });

    // A second reading of 1.4.0, 2026-12-31 (02-12A n. 3).
    it("a note's tab moved to the main window leaves the note's own window open", async () => {
        const noteWin = () => [...Services.wm.getEnumerator("zotero:note")].find((w) => !w.closed && w.name === "zotero-note-" + note.id);
        await wv._wvNotesOpenStock()(note.id, undefined, { openInWindow: true });
        const own = await wvT.waitFor(noteWin, 20000);
        assert.isOk(own, "fixture: the note in a window of its own");
        try {
            const w = await openWin(pdf.A, note);
            wv._wvWTMoveTabToMain(w, tabOf(w, note).id, main);
            assert.isOk(await wvT.waitFor(() => !tabOf(w, note) && mainTabs(note).length, 20000), "fixture: moved");
            assert.isFalse(own.closed);
        }
        finally { const o = noteWin(); if (o) o.close(); await wvT.waitFor(() => !noteWin(), 10000); }
    });
});
