/* global describe, it, before, after, assert, Zotero, wvT, Services */
// Open state (work/open-state-2026-12-05.md, MJT's request of 2026-12-05: "the buttons
// should show when a document is already open, and a click should go to it"). The pure
// part -- which button a place marks, which place a click reaches, the tooltip's words --
// is test/unit/open-state.unit.ts; this spec drives the helper in a real Zotero
// (modules/open-state.ts):
//   - where a document is open: every reader tab of it in every main window, loaded or
//     not, the host window first; on Zotero 10 its reader window too;
//   - a click reaches a place without adding a tab (Zotero's ReaderTab.reveal steps,
//     xpcom/reader.js 2331-2339: the tab selected, its window focused);
//   - Window reaches an unloaded tab in another window, opening no window;
//   - the tab notifier's observer marks a watched button again after an add, a select
//     and a close;
//   - the observer goes with the plugin (no Weavero function left in Zotero's notifier).
describe("Weavero — open state: where a document is open, and a click that goes there", function () {
    this.timeout(180000);
    let wv, win, ZT, pdf1, pdf2;
    const extra = [];
    const tabOf = (w, it) => w.Zotero_Tabs._tabs.find(t => t && t.data && t.data.itemID === it.id && /^reader/.test(String(t.type))) || null;
    const libTab = (w) => w.Zotero_Tabs._tabs.find(t => String(t.type).startsWith("library"));
    async function openIn(w, it) {
        if (tabOf(w, it)) return tabOf(w, it);
        if (w !== win) w.focus();
        await Zotero.Reader.open(it.id, null, { openInWindow: false });
        // Zotero 9/10 put the tab in the most recently activated main window (src-ts-windows.md):
        // take the window the reader opened in.
        const t = await wvT.waitFor(() => Zotero.getMainWindows().map(x => tabOf(x, it)).find(Boolean) || null, 20000, 100);
        assert.ok(t, "fixture: a reader tab of " + it.id);
        return t;
    }
    async function closeAll(it) {
        for (const w of Zotero.getMainWindows()) {
            const t = tabOf(w, it);
            if (t) w.Zotero_Tabs.close(t.id);
        }
        await wvT.waitFor(() => !Zotero.getMainWindows().some(w => tabOf(w, it)), 5000, 50);
    }
    /** A watched span in the main window: what a row's button carries. */
    function watched(doc, act, it) {
        const sp = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
        sp.className = "wv-refs-btn wv-test-openstate";
        sp.setAttribute("title", "own words");
        doc.documentElement.appendChild(sp);
        wv._wvOpenMark(sp, act, it.id, null);
        return sp;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOpenPlaces", "_wvOpenReachFor", "_wvOpenOtherWindow", "_wvOpenReaderWindow", "_wvOpenMark", "_wvOpenMarkEl", "_wvOpenStateRefresh", "_wvOpenStateInit", "_wvOpenStateDestroy", "_wvOpenTargetOf"]) wvT.method(m);
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        pdf1 = await wvT.createTestPDFItem("wv-openstate-1");
        pdf2 = await wvT.createTestPDFItem("wv-openstate-2");
    });

    after(async function () {
        for (const sp of Array.from(win.document.querySelectorAll(".wv-test-openstate"))) sp.remove();
        for (const it of [pdf1, pdf2]) { try { await closeAll(it); } catch (e) {} }
        for (const w of extra) { try { if (!w.closed) w.close(); } catch (e) {} }
        await wvT.waitFor(() => extra.every(w => w.closed), 10000, 100);
        for (const it of [pdf1, pdf2]) { try { await wvT.erase(it); } catch (e) {} }
        try { ZT.select(libTab(win).id); } catch (e) {}
    });

    it("a document not open has no place; open in a tab of this window, one place: here, loaded, its tab", async function () {
        await closeAll(pdf1);
        assert.deepEqual(wv._wvOpenPlaces(win, pdf1.id), [], "not open: nowhere");
        const t = await openIn(win, pdf1);
        await wvT.waitFor(() => !!Zotero.Reader.getByTabID(t.id), 10000, 50);
        // Zotero adds the tab with title '' and names it by a rename() it does not await
        // (tabs.js add: "Not awaited", then rename's `tab.title = title`, no event): a
        // place read in between is named by its document (placeName), not by the tab.
        // Wait for Zotero's name, then the tab's own title is the place's (run os3,
        // Zotero 11: the rename had not landed yet).
        const named = await wvT.waitFor(() => { const x = tabOf(win, pdf1); return (x && x.title) ? x : null; }, 10000, 20);
        assert.ok(named, "fixture: the tab named by Zotero (tabs.js add -> rename, not awaited), title=" + JSON.stringify(t.title));
        assert.strictEqual(named, t, "fixture: the same tab, renamed in place");
        let ps = wv._wvOpenPlaces(win, pdf1.id);
        assert.equal(ps.length, 1, JSON.stringify(ps));
        assert.equal(ps[0].tabID, t.id);
        assert.isTrue(ps[0].here, "here: the host window");
        assert.isTrue(ps[0].loaded, "a loaded reader");
        assert.equal(ps[0].title, t.title, "the tab's own title");
        // Not named yet (the tab's title blanked by hand, as it is before the rename
        // lands): the name Zotero is about to give it, its reader's title as the tab bar
        // draws a reader's (renderItemTitle), never "". The reader's updateTitle and the
        // tab's rename land in either order: wait for the reader's too. Its document's own
        // title when the reader is unnamed too: refs-open-state.spec.js, "the reference
        // menu built before Zotero names the tab".
        const reader = /** @type {any} */ (Zotero.Reader.getByTabID(t.id));
        assert.ok(reader, "fixture: the tab's reader");
        const readerName = await wvT.waitFor(() => reader._title || null, 10000, 20);
        assert.ok(readerName, "fixture: the reader named by Zotero (updateTitle), _title=" + JSON.stringify(reader._title));
        const expected = String(/** @type {any} */ (Zotero.Utilities.Internal).renderItemTitle(String(readerName))).trim();
        assert.ok(expected, "fixture: the reader's title says something");
        const name = String(t.title);
        try {
            t.title = "";
            ps = wv._wvOpenPlaces(win, pdf1.id);
            assert.equal(ps.length, 1, JSON.stringify(ps));
            assert.equal(ps[0].tabID, t.id);
            assert.notEqual(ps[0].title, "", "an unnamed tab's place never reads \"\"");
            assert.equal(ps[0].title, expected, "the tab not named yet: the name Zotero is about to give it, its reader's title");
        }
        finally {
            if (!t.title) t.title = name;
        }
        // A regular item stands for its document (open-where.ts _wvOpenSeveralUsable).
        if (pdf1.parentItemID) assert.equal(wv._wvOpenTargetOf(pdf1.parentItemID), pdf1.id, "the parent stands for its PDF");
        assert.equal(wv._wvOpenTargetOf(pdf1.id), pdf1.id, "an attachment is itself");
    });

    it("a note tab is named as Zotero draws it: its title raw, never rendered; unnamed, Zotero's own \"untitled note\" words", async function () {
        // Zotero renders only READER tabs' titles (tabs.js `renderTitle: tabContentType ===
        // 'reader'`, main and 10.0): a note's title with markup-like text shows as written.
        // A note tab with no title yet is named by Zotero's note getTitle hook
        // (Zotero.getString("item-title-empty-note")), not by the item type's name
        // (modules/open-state.ts placeName; review of b95135a1, nit B).
        // Two notes, never edited while open (tests.md: an editor's save landing on an
        // erased note crashes the run).
        const notes = [];
        async function mkNote(html) {
            const n = new Zotero.Item("note");
            n.libraryID = Zotero.Libraries.userLibraryID;
            n.setNote(html);
            await n.saveTx();
            notes.push(n);
            return n;
        }
        const noteTab = (n) => ZT._tabs.find(t => t && t.data && t.data.itemID === n.id && /^note/.test(String(t.type))) || null;
        async function openNoteTab(n) {
            await win.ZoteroPane.openNote(n.id, { openInWindow: false });
            const t = await wvT.waitFor(() => { const x = noteTab(n); return x && x.title ? x : null; }, 20000, 50);
            assert.ok(t, "fixture: a note tab named by Zotero: " + JSON.stringify(noteTab(n) && noteTab(n).title));
            return t;
        }
        let blanked = null, blankedTitle = "";
        try {
            const marked = await mkNote("<p>&lt;b&gt;Raw&lt;/b&gt; wv-openstate note</p>");
            const t = await openNoteTab(marked);
            const raw = String(t.title);
            assert.notEqual(/** @type {any} */ (Zotero.Utilities.Internal).renderItemTitle(raw), raw, "fixture: the note's title holds markup a render would take out: " + raw);
            let ps = wv._wvOpenPlaces(win, marked.id);
            assert.equal(ps.length, 1, JSON.stringify(ps));
            assert.equal(ps[0].title, raw, "the note tab's title as Zotero draws it, raw");
            // An empty note: Zotero names its tab with its own words (the getTitle hook).
            // Before that name lands (tabs.js add -> rename, not awaited), the same words.
            const empty = String(Zotero.getString("item-title-empty-note"));
            assert.ok(empty && empty !== "item-title-empty-note", "fixture: Zotero's string exists: " + empty);
            const untitled = await mkNote("");
            const u = await openNoteTab(untitled);
            assert.equal(String(u.title), empty, "fixture: Zotero names an empty note's tab with its own words");
            blanked = u; blankedTitle = String(u.title);
            u.title = "";
            ps = wv._wvOpenPlaces(win, untitled.id);
            assert.equal(ps.length, 1, JSON.stringify(ps));
            assert.equal(ps[0].title, empty, "an empty note's tab not named yet: Zotero's own words, not the item type's");
        }
        finally {
            if (blanked && !blanked.title) blanked.title = blankedTitle || "x";
            for (const n of notes) { try { const x = noteTab(n); if (x) ZT.close(x.id); } catch (e) {} }
            await wvT.waitFor(() => notes.every(n => !noteTab(n)), 5000, 50);
            for (const n of notes) { try { await wvT.erase(n); } catch (e) {} }
        }
    });

    it("Tab reaches the open tab: selected, the tab count unchanged", async function () {
        const t = await openIn(win, pdf1);
        ZT.select(libTab(win).id);
        await wvT.waitFor(() => ZT.selectedID === libTab(win).id, 3000, 20);
        const n = ZT._tabs.length;
        const place = await wv._wvOpenReachFor(win, pdf1.id, "tab");
        assert.ok(place, "a place reached");
        assert.equal(place.tabID, t.id);
        await wvT.waitFor(() => ZT.selectedID === t.id, 3000, 20);
        assert.equal(ZT.selectedID, t.id, "the open tab selected");
        assert.equal(ZT._tabs.length, n, "no tab added");
    });

    it("an unloaded tab is a place too (not loaded); Tab reaches it and it loads there", async function () {
        const t = await openIn(win, pdf1);
        ZT.select(libTab(win).id);
        await wvT.waitFor(() => ZT.selectedID === libTab(win).id, 3000, 20);
        if (typeof ZT.canUnload === "function" && !ZT.canUnload(t.id)) assert.fail("fixture: Zotero refuses to unload the tab");
        ZT.unload(t.id);
        const un = await wvT.waitFor(() => { const x = tabOf(win, pdf1); return x && String(x.type).endsWith("-unloaded") ? x : null; }, 5000, 50);
        assert.ok(un, "fixture: the tab unloaded (tabs.js unload)");
        const ps = wv._wvOpenPlaces(win, pdf1.id);
        assert.equal(ps.length, 1);
        assert.isFalse(ps[0].loaded, "unloaded");
        const n = ZT._tabs.length;
        assert.ok(await wv._wvOpenReachFor(win, pdf1.id, "tab"), "reached");
        assert.isOk(await wvT.waitFor(() => ZT.selectedID === un.id, 3000, 20), "the tab reached is the selected one");
        assert.equal(ZT._tabs.length, n, "no tab added");
    });

    it("the observer marks a watched button again after an add, a select and a close", async function () {
        await closeAll(pdf2);
        const tab = watched(win.document, "tab", pdf2);
        const winBtn = watched(win.document, "window", pdf2);
        assert.isFalse(tab.hasAttribute("data-wv-open"), "not open: no mark");
        assert.equal(tab.getAttribute("title"), "own words", "not open: the button's own words");
        await openIn(win, pdf2);
        const on = await wvT.waitFor(() => tab.getAttribute("data-wv-open") === "here" || null, 3000, 20);
        assert.ok(on, "after the add: Tab marked \"here\" (" + tab.getAttribute("data-wv-open") + ")");
        const marked = tab.getAttribute("title");
        assert.notEqual(marked, "own words", "its tooltip names where the click goes");
        assert.equal(tab.getAttribute("aria-label"), tab.getAttribute("title"), "the same words for assistive technology");
        // Open only in this window: New Window opens a window (MJT 2026-12-26), so it has no mark,
        // keeps its own words, and nothing is reached.
        assert.isFalse(winBtn.hasAttribute("data-wv-open"), "Window: no other window holds it");
        assert.equal(winBtn.getAttribute("title"), "own words", "Window: its own words, never \"Go to the open tab\"");
        assert.isFalse(winBtn.hasAttribute("aria-label"), "Window: nor in its accessible name");
        assert.isNull(await wv._wvOpenReachFor(win, pdf2.id, "window"), "Window: nothing to reach in this window");
        ZT.select(libTab(win).id);
        // fixed-wait: the select's pass (50 ms on the sandbox clock) must have run, and nothing changes to wait for.
        await wvT.sleep(150);
        assert.equal(tab.getAttribute("data-wv-open"), "here", "after a select: still marked");
        await closeAll(pdf2);
        const off = await wvT.waitFor(() => !tab.hasAttribute("data-wv-open") || null, 3000, 20);
        assert.ok(off, "after the close: the mark goes");
        // The reference buttons' own message (weavero-refs-act-tab), not the mark's words.
        assert.notEqual(tab.getAttribute("title"), marked, "its own words back");
        assert.isFalse(tab.hasAttribute("data-wv-open-tipped"));
        assert.isFalse(tab.hasAttribute("aria-label"), "an HTML button had no label of its own");
    });

    it("a greyed button keeps its own words and takes no mark; the mark's words leave its accessible name", async function () {
        const t = await openIn(win, pdf2);
        assert.ok(t);
        const b = watched(win.document, "tab", pdf2);
        // Marked first, then greyed (a file found gone, refs.ts refsMarkMissing): the mark had
        // put its words on the accessible name too (review 2026-12-05, should-fix 2).
        assert.equal(b.getAttribute("data-wv-open"), "here", "fixture: marked while enabled");
        assert.ok(b.getAttribute("aria-label"), "fixture: the mark's words on the accessible name");
        b.setAttribute("aria-disabled", "true");
        b.setAttribute("title", "greyed words");
        wv._wvOpenMarkEl(b);
        assert.isFalse(b.hasAttribute("data-wv-open"));
        assert.equal(b.getAttribute("title"), "greyed words");
        assert.isFalse(b.hasAttribute("aria-label"), "an HTML button had no label of its own: the mark's is gone");
        assert.isFalse(b.hasAttribute("data-wv-open-tipped"));
        // A menu entry keeps the label it was built with: the button's own words.
        const XUL = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";
        const mi = win.document.createElementNS(XUL, "menuitem");
        mi.className = "wv-test-openstate";
        mi.setAttribute("tooltiptext", "own words");
        win.document.documentElement.appendChild(mi);
        wv._wvOpenMark(mi, "tab", pdf2.id, null);
        assert.equal(mi.getAttribute("data-wv-open"), "here", "fixture: the entry marked");
        const marked = mi.getAttribute("aria-label");
        mi.setAttribute("disabled", "true");
        mi.setAttribute("tooltiptext", "greyed words");
        wv._wvOpenMarkEl(mi);
        assert.isFalse(mi.hasAttribute("data-wv-open"));
        assert.equal(mi.getAttribute("tooltiptext"), "greyed words");
        assert.notEqual(mi.getAttribute("aria-label"), marked, "the mark's words gone");
        assert.equal(mi.getAttribute("aria-label"), wvT.lib().wvStr("weavero-refs-act-tab", null, "title"), "its own words");
    });

    it("two main windows: the places list the host's first; Window reaches the other window's tab, focuses it, opens no window", async function () {
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "fixture: a second main window");
        extra.push(w2);
        await closeAll(pdf2);
        // pdf2 open in the second window only.
        await wvT.waitFor(() => Services.focus.activeWindow === w2 || (w2.focus(), null), 3000, 100);
        await Zotero.Reader.open(pdf2.id, null, { openInWindow: false });
        const t2 = await wvT.waitFor(() => Zotero.getMainWindows().map(x => tabOf(x, pdf2) && x).find(Boolean) || null, 20000, 100);
        assert.ok(t2, "fixture: pdf2 open");
        const holder = Zotero.getMainWindows().find(x => tabOf(x, pdf2));
        const other = holder === win ? w2 : win;
        const ps = wv._wvOpenPlaces(other, pdf2.id);
        assert.equal(ps.length, 1, JSON.stringify(ps));
        assert.isFalse(ps[0].here, "in the other window");
        assert.ok(ps[0].winName, "the other window has a name for the tooltip");
        // The button's mark from the window without it: Window.
        const b = watched(other.document, "window", pdf2);
        assert.equal(b.getAttribute("data-wv-open"), "window", "Window marked");
        b.remove();
        const nWins = Zotero.getMainWindows().length;
        const nTabs = holder.Zotero_Tabs._tabs.length;
        other.focus();
        const place = await wv._wvOpenReachFor(other, pdf2.id, "window");
        assert.ok(place, "reached");
        assert.equal(place.tabID, tabOf(holder, pdf2).id);
        assert.equal(holder.Zotero_Tabs.selectedID, place.tabID, "its tab selected in its window");
        assert.equal(Zotero.getMainWindows().length, nWins, "no window opened");
        assert.equal(holder.Zotero_Tabs._tabs.length, nTabs, "no tab added");
        // Tab from the other window: open only elsewhere, the click goes there (question 1).
        const tp = await wv._wvOpenReachFor(other, pdf2.id, "tab");
        assert.ok(tp && tp.tabID === place.tabID, "Tab reaches the same tab");
        assert.equal(Zotero.getMainWindows().length, nWins);
        // Open in both: the host's own first for Tab, the other window for Window.
        await wvT.waitFor(() => Services.focus.activeWindow === other || (other.focus(), null), 3000, 100);
        await Zotero.Reader.open(pdf2.id, null, { openInWindow: false, allowDuplicate: true });
        const both = await wvT.waitFor(() => (tabOf(other, pdf2) && tabOf(holder, pdf2)) || null, 10000, 100);
        if (both) {
            const all = wv._wvOpenPlaces(other, pdf2.id);
            assert.isTrue(all[0].here, "the host window's place first");
            const tw = await wv._wvOpenReachFor(other, pdf2.id, "tab");
            assert.equal(tw.tabID, tabOf(other, pdf2).id, "Tab: the host window's tab");
        }
        await closeAll(pdf2);
        // A main window's close asks for a pass of its own, later than a tab event's: the
        // marks lose the closed window's places even when no tab event comes (index.ts
        // _wvMainWindowTeardown; review 2026-12-05, nit 6).
        const asked = [];
        const proto = Object.getPrototypeOf(wv);
        // Every argument forwarded (a rename retry passes `soft`), and a rename retry's
        // request (soft) is not the close's.
        wv._wvOpenStateSchedule = function (ms, soft) { asked.push({ ms, soft: !!soft }); return proto._wvOpenStateSchedule.apply(this, arguments); };
        try {
            w2.close();
            await wvT.waitFor(() => w2.closed || null, 10000, 100);
            const later = await wvT.waitFor(() => asked.some(a => Number(a.ms) > 0 && !a.soft) || null, 5000, 50);
            assert.ok(later, "the close asked for a pass: " + JSON.stringify(asked));
        }
        finally { delete wv._wvOpenStateSchedule; }
        win.focus();
    });

    it("Zotero 10: a document open in a reader window is a place (no tab); Zotero 11: its reader windows are main windows' tabs", async function () {
        await closeAll(pdf1);
        const before = new Set(Zotero.Reader._readers);
        await Zotero.Reader.open(pdf1.id, null, { openInWindow: true });
        const r = await wvT.waitFor(() => Zotero.Reader._readers.find(x => !before.has(x) && x.itemID === pdf1.id) || null, 20000, 100);
        assert.ok(r, "fixture: a reader of pdf1");
        try {
            const ps = wv._wvOpenPlaces(win, pdf1.id);
            if (!wvT.nativeWindows()) {
                const rw = ps.find(p => p.tabID === null);
                assert.ok(rw, "a reader-window place: " + JSON.stringify(ps));
                assert.isFalse(rw.here);
                const n = Zotero.getMainWindows().length;
                const place = await wv._wvOpenReachFor(win, pdf1.id, "window");
                assert.ok(place && place.tabID === null, "Window reaches the reader window");
                assert.equal(Zotero.getMainWindows().length, n, "no window opened");
            }
            else {
                assert.isAbove(ps.length, 0, "Zotero 11: the window's tab is a place: " + JSON.stringify(ps));
                assert.isTrue(ps.every(p => !!p.tabID), "every place a tab");
            }
        }
        finally {
            // Zotero 10: the place is found before reader.xhtml loads, so the window may
            // still be loading here. A script close() fires no `close` event (reader.xhtml's
            // onclose="reader.close()" does not run) and Weavero's own splice is wired at the
            // window's render, so a window closed that early stays in Reader._readers, and
            // Reader.open(..., {openInWindow: true}) then reuses that dead ReaderWindow
            // (reader.js 10.0.8, the `r instanceof ReaderWindow` find): no window for the next
            // test (review 2026-12-05 of 4ca3924e, should-fix 1). Let it load, close it, wait
            // for the close, drop the dead entry. "Loaded" is reader.xhtml complete: the window
            // first holds an about:blank that already reads "complete" (src-ts-core.md,
            // wvWhenWindowLoaded).
            const rwin = r._window && !r._window.Zotero_Tabs ? r._window : null;
            if (rwin) {
                const readerLoaded = () => {
                    try { return rwin.document.documentElement.getAttribute("windowtype") === "zotero:reader" && rwin.document.readyState === "complete"; }
                    catch (e) { return false; }
                };
                await wvT.waitFor(() => rwin.closed || readerLoaded() || null, 20000, 100);
                try { if (!rwin.closed) rwin.close(); } catch (e) {}
                await wvT.waitFor(() => rwin.closed || null, 10000, 100);
                wvT.purgeDeadReaders();
            }
            await closeAll(pdf1);
            for (const w of Zotero.getMainWindows()) if (w !== win && !extra.includes(w)) { try { if (tabOf(w, pdf1) || w.Zotero_Tabs._tabs.length <= 1) w.close(); } catch (e) {} }
            win.focus();
        }
    });

    // Review of 1.4.0-trial369.8 (2026-12-31): the window one reads in was taken for another one, reached, and nothing opened.
    it("Zotero 10: Open in New Window from the document's own reader window opens it elsewhere, that window left where it is; again: the same place", async function () {
        wvT.method("_wvOutlineOpenInWindow");
        await closeAll(pdf1);
        wvT.purgeDeadReaders();
        await Zotero.Reader.open(pdf1.id, null, { openInWindow: true });
        const mine = () => Zotero.Reader._readers.filter((x) => x && x.itemID === pdf1.id && x._window && !x._window.closed);
        const r = await wvT.waitFor(() => mine().find((x) => x.constructor.name === "ReaderWindow") || null, 20000, 100), rw = r && r._window;
        assert.ok(rw, "fixture: a reader window of pdf1");
        const went = [], real = r.navigate;
        try {
            assert.ok(await wvT.waitFor(() => { const v = r._internalReader && r._internalReader._primaryView; return v && v._iframeWindow ? true : null; }, 30000, 100), "fixture: its view");
            r.navigate = function (l) { went.push(l); return real.apply(this, arguments); };
            assert.deepEqual(wv._wvOpenPlaces(rw, pdf1.id).map((p) => [p.tabID, p.here]), [[null, true]], "the one place, in this very window");
            const entry = { title: "A heading", position: { pageIndex: 0, rects: [[72, 600, 200, 612]] } };
            await wv._wvOutlineOpenInWindow(r, entry);
            const two = await wvT.waitFor(() => (mine().length > 1 ? mine() : null), 15000, 100);
            assert.ok(two, "opened somewhere else; readers of it: " + mine().length);
            const o = two.find((x) => x !== r);
            assert.notStrictEqual(o._window, rw, "in another window");
            assert.deepEqual(went, [], "the window one reads in was not moved");
            assert.isTrue(await wvT.waitFor(() => (Services.wm.getMostRecentWindow(null) === o._window ? true : null), 10000, 50), "and it is in front");
            await wv._wvOutlineOpenInWindow(r, entry);
            await wvT.sleep(500);   // fixed-wait: that no third one comes.
            assert.deepEqual(mine().map((x) => x === r || x === o), [true, true], "the second time that one is reached");
        }
        finally {
            wv._wvOutlineOpenGen = (wv._wvOutlineOpenGen || 0) + 1;   // its placing loop ends
            delete r.navigate;
            await wvT.waitFor(() => { try { return rw.closed || rw.document.readyState === "complete" || null; } catch (e) { return null; } }, 20000, 100);
            try { if (!rw.closed) rw.close(); } catch (e) {}
            await wvT.waitFor(() => rw.closed || null, 10000, 100);
            wvT.purgeDeadReaders();
            await closeAll(pdf1);
            win.focus();
        }
    });

    // Zotero 10 sends no tab event when a reader window opens or closes (reader.js 10.0.9:
    // Reader.open pushes the ReaderWindow into _readers, its onClose only splices it out), so
    // with the tab observer alone a Window button stayed as it was until some other tab event
    // (review 2026-12-05, should-fix 1). The tab observer is taken off for the test: only the
    // window watch (open-state.ts _wvOpenStateWatchWindows) can move the mark. Zotero 11:
    // retired (NATIVE_RETIRED), its reader windows are main windows whose tabs send events.
    it("Zotero 10: a reader window's open and close mark and unmark a watched Window button, no tab event needed", async function () {
        const N = /** @type {any} */ (Zotero.Notifier);
        const g = /** @type {any} */ (Zotero);
        await closeAll(pdf1);
        for (const r of Zotero.Reader._readers.slice()) {
            try { if (r && r.itemID === pdf1.id && r._window && !r._window.Zotero_Tabs && !r._window.closed) r._window.close(); } catch (e) {}
        }
        await wvT.waitFor(() => !Zotero.Reader._readers.some(r => r && r.itemID === pdf1.id && r._window && !r._window.closed && !r._window.Zotero_Tabs) || null, 10000, 100);
        // A reader window closed before it rendered leaves its dead ReaderWindow in
        // Reader._readers, and Reader.open would reuse it instead of opening one (see the
        // test above's cleanup).
        wvT.purgeDeadReaders();
        assert.notOk(Zotero.Reader._readers.some(r => r && r.itemID === pdf1.id && r._window && !r._window.Zotero_Tabs), "fixture: no reader window of pdf1 left, live or dead");
        const tabEvents = [];
        const spy = N.registerObserver({ notify: (ev) => { tabEvents.push(ev); } }, ["tab"], "wv-test-openstate-spy");
        const obsID = g._wvOsObsID;
        assert.ok(obsID, "fixture: the tab observer registered");
        N.unregisterObserver(obsID);
        delete g._wvOsObsID;
        const btn = watched(win.document, "window", pdf1);
        let rw = null;
        try {
            assert.isFalse(btn.hasAttribute("data-wv-open"), "not open: no mark");
            const before = new Set(Zotero.Reader._readers);
            await Zotero.Reader.open(pdf1.id, null, { openInWindow: true });
            // Reader.open returns once the ReaderWindow is in _readers, without waiting for
            // reader.xhtml (reader.js 10.0.9): caught before its load, the place is named as a
            // reader window, not as a main window ("Window ?"; review nit 4).
            const r0 = Zotero.Reader._readers.find(x => !before.has(x) && x.itemID === pdf1.id);
            const blank = !!(r0 && r0._window && !r0._window.closed && !r0._window.document.documentElement.getAttribute("windowtype"));
            if (blank) {
                const p0 = wv._wvOpenPlaces(win, pdf1.id).find(x => x.tabID === null);
                assert.ok(p0, "a place before reader.xhtml loads: " + JSON.stringify(wv._wvOpenPlaces(win, pdf1.id)));
                assert.equal(p0.winName, wvT.lib().wvStr("weavero-window-reader-default-name", null, null), "named as a reader window before it loads");
            }
            const r = await wvT.waitFor(() => Zotero.Reader._readers.find(x => !before.has(x) && x.itemID === pdf1.id) || null, 20000, 100);
            assert.ok(r && r._window && !r._window.Zotero_Tabs, "fixture: a reader window of pdf1");
            rw = r._window;
            const on = await wvT.waitFor(() => btn.getAttribute("data-wv-open") === "window" || null, 10000, 50);
            assert.ok(on, "after the open: Window marked (" + btn.getAttribute("data-wv-open") + "; caught before its load: " + blank + "; tab events seen: " + JSON.stringify(tabEvents) + ")");
            // Once loaded, the load's own pass names the window in the tooltip as the window's
            // menus do (tabs.ts _wvWindowDefaultName).
            const name = await wvT.waitFor(() => (rw.document.documentElement.getAttribute("windowtype") === "zotero:reader" && wv._wvWindowDefaultName(rw)) || null, 20000, 100);
            assert.ok(name, "fixture: reader.xhtml loaded");
            // The naming pass runs on the window's `load` (wvWhenWindowLoaded), which waits for
            // the reader iframe: the tooltip's own budget starts once the load has come
            // (review 2026-12-05 of 4ca3924e, nit 3).
            const loaded = await wvT.waitFor(() => rw.document.readyState === "complete" || null, 20000, 100);
            assert.ok(loaded, "fixture: the reader window's load came (" + rw.document.readyState + ")");
            const tip = wvT.lib().wvStr("weavero-open-go-reader-window", { window: name }, null);
            const named = await wvT.waitFor(() => btn.getAttribute("title") === tip || null, 5000, 50);
            assert.ok(named, "the tooltip names the loaded window: " + JSON.stringify(btn.getAttribute("title")) + ", expected " + JSON.stringify(tip));
            rw.close();
            await wvT.waitFor(() => rw.closed || null, 10000, 100);
            const off = await wvT.waitFor(() => !btn.hasAttribute("data-wv-open") || null, 10000, 50);
            assert.ok(off, "after the close: the mark goes (" + btn.getAttribute("data-wv-open") + "; tab events seen: " + JSON.stringify(tabEvents) + ")");
            assert.equal(btn.getAttribute("title"), wvT.lib().wvStr("weavero-refs-act-window", null, "title"), "its own words back");
        }
        finally {
            btn.remove();
            try { N.unregisterObserver(spy); } catch (e) {}
            if (!g._wvOsObsID) wv._wvOpenStateInit();
            if (rw) {
                try { if (!rw.closed) rw.close(); } catch (e) {}
                await wvT.waitFor(() => rw.closed || null, 10000, 100);
            }
            wvT.purgeDeadReaders();
            win.focus();
        }
    });

    // Zotero's notifier keeps its observers in a closure (notifier.js: `var _observers = {}`, no
    // getter), so the spec watches what goes through registerObserver / unregisterObserver, as
    // refs.spec.js's destroy test does, and calls the registered observer itself.
    it("the observer is the plugin's: stamped on Zotero, gone after its destroy, back after its init", async function () {
        const N = /** @type {any} */ (Zotero.Notifier);
        const g = /** @type {any} */ (Zotero);
        const id = g._wvOsObsID;
        assert.ok(id, "registered");
        assert.match(String(id), /^weavero-openstate_/, "the id Zotero gave the observer (\"weavero-openstate\" + its hash)");
        const reg = N.registerObserver, unreg = N.unregisterObserver;
        const regs = [], gone = [];
        N.registerObserver = function (o, types, name) {
            const h = reg.apply(this, /** @type {any} */ (arguments));
            regs.push({ o, types: Array.from(types || []), name, h });
            return h;
        };
        N.unregisterObserver = function (x) { gone.push(x); return unreg.apply(this, /** @type {any} */ (arguments)); };
        try {
            wv._wvOpenStateDestroy();
            try {
                assert.deepEqual(gone, [id], "gone after destroy: its id unregistered");
                assert.notOk(g._wvOsObsID, "its stamp cleared");
                assert.notOk(wv._wvOpenStateTimer, "no pass left on the clock");
                assert.notOk(wv._wvOpenStateWm, "the reader-window watch given back");
            }
            finally {
                wv._wvOpenStateInit();
            }
            assert.ok(g._wvOsObsID, "registered again");
            assert.ok(wv._wvOpenStateWm, "the reader-window watch back");
            assert.equal(regs.length, 1, "one registration: " + JSON.stringify(regs.map(r => r.name)));
            assert.equal(regs[0].name, "weavero-openstate");
            assert.deepEqual(regs[0].types, ["tab"], "for tab events only");
            assert.equal(g._wvOsObsID, regs[0].h, "the stamp is the id Zotero handed back");
            // Initialised twice: one observer, not two -- the second init registers nothing,
            // or swaps its own for a new one.
            gone.length = 0;
            wv._wvOpenStateInit();
            const live = regs.map(r => r.h).filter(h => !gone.includes(h));
            assert.deepEqual(live, [g._wvOsObsID], "one observer: registered " + JSON.stringify(regs.map(r => r.h)) + ", unregistered " + JSON.stringify(gone));
            // The registered observer is live: a tab event asks for a pass, anything else does not.
            const obs = regs.find(r => r.h === g._wvOsObsID).o;
            try { wvT.lib().wvClearTimeout(wv._wvOpenStateTimer); } catch (e) {}
            wv._wvOpenStateTimer = null;
            obs.notify("modify", "tab", []);
            assert.notOk(wv._wvOpenStateTimer, "no pass for a modify");
            obs.notify("select", "tab", []);
            assert.ok(wv._wvOpenStateTimer, "a select asks for a pass");
        }
        finally {
            N.registerObserver = reg;
            N.unregisterObserver = unreg;
        }
    });
});
