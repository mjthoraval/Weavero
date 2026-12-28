/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */
// Open state on the references' surfaces (work/open-state-2026-12-05.md section 5;
// modules/open-state.ts): a Tab, Split or Window button whose document is open already
// takes Zotero's "selected" background (`data-wv-open`, the shared button CSS
// refs.ts wvRefsBtnCSS) and a tooltip naming where the click goes; the click goes there
// and adds no tab (question 1: open only in another window, the click goes there).
//   - the reference menu's button row and a document's row (the row's buttons stay shown
//     while one is marked, without the pointer on the row);
//   - a citation popup row (_wvRefsRowSet);
//   - a References section row (_wvRefsSecRow) and a Cited by row (_wvCbSecRow): marked,
//     then unmarked after their tab closes (the tab notifier's pass);
//   - a click on a marked button selects the open tab, the tab count unchanged;
//   - a tab Zotero has not named yet: the words name the document, never “”, and
//     follow Zotero's rename, which sends no event.
// The surfaces are built with the stand-ins the references specs use (the library pane's
// ctx, cited-by.ts _wvCbSecCtx); the real hover and highlight are hands-on checks
// (docs/real-input-testing.md, "Open state").
describe("Weavero — references: a button whose document is open says so, and goes there", function () {
    this.timeout(180000);
    let wv, win, doc, ZT, paper, pdf, pdf2, citing;
    const made = [], dirs = [], built = [];

    const libCtx = () => ({ wvLib: true, itemID: 0, _window: win, tabID: null, type: "pdf" });
    const readerCtx = () => ({ _window: win, itemID: null, tabID: null });
    const tabOf = (it) => ZT._tabs.find(t => t && t.data && t.data.itemID === it.id && /^reader/.test(String(t.type))) || null;
    const libTab = () => ZT._tabs.find(t => String(t.type).startsWith("library"));
    /** The document's reader tab, open and NAMED. Zotero adds a reader tab with an
     *  empty title and names it later, not awaited and with no event: tabs.js add()
     *  ends with `this.rename(tab.id)` ("Not awaited"), and rename() sets `tab.title`
     *  only after the reader's getTitle hook has awaited the item and
     *  getTabTitle()'s getBestAttachment() (a DB query). A menu built between the
     *  two names an empty tab (run os2, both legs: 'Go to the open tab “”'). */
    async function openTab(it) {
        if (!tabOf(it)) await Zotero.Reader.open(it.id, null, { openInWindow: false });
        const t = await wvT.waitFor(() => tabOf(it), 20000, 100);
        assert.ok(t, "fixture: a reader tab");
        const named = await wvT.waitFor(() => { const x = tabOf(it); return (x && x.title) ? x : null; }, 10000, 20);
        assert.ok(named, "fixture: the tab named by Zotero (tabs.js add -> rename, not awaited), title=" + JSON.stringify(t.title));
        return named;
    }
    async function closeTab(it) {
        const t = tabOf(it);
        if (t) ZT.close(t.id);
        await wvT.waitFor(() => !tabOf(it), 5000, 50);
    }
    async function article(title) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", "2006");
        it.setCreators([{ creatorType: "author", lastName: "Schurig", firstName: "W." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(parent, name) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-refs-openstate-" + Date.now() + "-" + Math.floor(Math.random() * 1e6));
        await IOUtils.makeDirectory(dir);
        dirs.push(dir);
        const path = PathUtils.join(dir, name);
        // minimalPDFBytes() is a string (000-helpers.spec.js), written as the helper writes it:
        // IOUtils.write takes a Uint8Array ("Argument 2 is not an object", run os1).
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = "application/pdf";
        await att.saveTx();
        made.unshift(att);
        return att;
    }
    async function openMenu(item) {
        const old = doc.getElementById("wv-refs-menu");
        if (old) await closeMenu(old);
        wv._wvRefsMenu(libCtx(), [item.id], "none", doc.getElementById("tab-bar-container") || doc.documentElement);
        const m = await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(m, "the menu on screen");
        return m;
    }
    async function closeMenu(m) {
        try { m.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 20);
    }
    const btnOf = (root, sel, act) => root.querySelector(sel + '[data-wv-refs-act="' + act + '"], ' + sel + '[data-wv-cb-act="' + act + '"]');
    /** A host in the main window for a surface built here, removed in `after`. */
    function host() {
        const h = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        h.className = "wv-test-refs-openstate";
        doc.documentElement.appendChild(h);
        built.push(h);
        return h;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsMenu", "_wvRefsAct", "_wvRefsRowSet", "_wvRefsSecRow", "_wvCbSecRow", "_wvRefsSecInit", "_wvCbSecInit", "_wvOpenMark", "_wvOpenStateRefresh"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        paper = await article("WV-TEST open state: the cited paper");
        pdf = await pdfOf(paper, "Schurig 2006.pdf");
        // The card's file is Zotero's best, the older PDF; its row has no buttons (small140, 2026-12-22): a
        // second PDF, whose row has them.
        pdf.setField("dateAdded", "2020-01-01 10:00:00");
        await pdf.saveTx();
        pdf2 = await pdfOf(paper, "Schurig 2006 supplement.pdf");
        citing = await article("WV-TEST open state: a paper citing it");
    });

    after(async function () {
        const m = doc.getElementById("wv-refs-menu");
        if (m) await closeMenu(m);
        for (const h of built) h.remove();
        try { await closeTab(pdf); await closeTab(pdf2); } catch (e) {}
        try { ZT.select(libTab().id); } catch (e) {}
        for (const it of made) { try { await wvT.erase(it); } catch (e) {} }
        for (const d of dirs) { try { await IOUtils.remove(d, { recursive: true }); } catch (e) {} }
    });

    it("the reference menu, the document not open: no mark, the buttons' own words", async function () {
        await closeTab(pdf);
        const m = await openMenu(paper);
        try {
            for (const b of Array.from(m.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > menuitem"))) {
                assert.isFalse(b.hasAttribute("data-wv-open"), b.getAttribute("data-wv-refs-act") + ": not marked");
            }
            const rowTab = m.querySelector('menugroup.wv-refs-att-row > menuitem.wv-refs-att-btn[data-wv-refs-act="tab"]');
            assert.ok(rowTab, "the second PDF's row has its Tab button");
            assert.equal(win.getComputedStyle(rowTab).visibility, "hidden", "a row's buttons wait for the pointer");
        }
        finally { await closeMenu(m); }
    });

    /** The PDF's disk check held until the spec says (refs.ts refsMarkMissing asks
     *  `fileExists()` when the menu is built and acts when it lands -- after the mark):
     *  `answer(ok)` lands it; `asked()` counts the checks asked. Undone by `restore()`.
     *  It also pins "no file syncing": refsMarkMissing returns before any disk check
     *  for a file Zotero would fetch (refs.ts refsFetchable), and an earlier spec of
     *  the run sets a sync user for good (cited-by.spec.js `setCurrentUserID(1)`), so
     *  storageLocal.js getEnabledForLibrary answers the pref sync.storage.enabled
     *  (true by default) instead of false (run os2: the check was never asked, the
     *  file "gone" changed nothing). The pin as refs-menu-children.spec.js setSyncing. */
    function holdFileCheck() {
        const live = /** @type {any} */ (Zotero.Items.get(pdf.id));
        assert.ok(live, "fixture: the PDF's item");
        let answer = null, n = 0;
        const gate = new Promise((res) => { answer = res; });
        live.fileExists = () => { n++; return gate; };
        const L = /** @type {any} */ (Zotero.Sync.Storage.Local);
        const ownSync = Object.prototype.hasOwnProperty.call(L, "getEnabledForLibrary");
        const origSync = L.getEnabledForLibrary;
        L.getEnabledForLibrary = () => false;
        return {
            answer: (ok) => answer(ok),
            asked: () => n,
            restore: () => {
                delete live.fileExists;
                if (ownSync) L.getEnabledForLibrary = origSync;
                else delete L.getEnabledForLibrary;
            },
        };
    }
    /** A reference button's own words (weavero.ftl weavero-refs-act-<act>, its title). */
    const ownWords = (act) => wvT.lib().wvStr("weavero-refs-act-" + act, null, "title");

    it("the reference menu, the document open in a tab here: Tab marked with the tab's name, Window not; another PDF's row, open too: its Tab shown without the pointer", async function () {
        const t = await openTab(pdf), t2 = await openTab(pdf2);
        ZT.select(libTab().id);
        const hold = holdFileCheck();
        let m = null;
        try {
            m = await openMenu(paper);
            const tab = btnOf(m, "menugroup.wv-refs-btn-row > menuitem", "tab");
            const rowTab = m.querySelector('menugroup.wv-refs-att-row > menuitem.wv-refs-att-btn[data-wv-refs-act="tab"]');
            assert.ok(tab, "Tab in the button row");
            assert.ok(rowTab, "the second PDF row's Tab");
            assert.equal(rowTab.getAttribute("data-wv-refs-child"), String(pdf2.id), "fixture: that row's");
            const check = (when) => {
                for (const [name, b] of [["the card's Tab", tab], ["the row's Tab", rowTab]]) {
                    assert.equal(b.getAttribute("data-wv-open"), "here", name + " marked, " + when);
                    assert.include(String(b.getAttribute("tooltiptext")), (b === tab ? t : t2).title.slice(0, 20), name + ": its tooltip names the tab, " + when);
                    assert.equal(b.getAttribute("aria-label"), b.getAttribute("tooltiptext"), name + ": the same words for its accessible name, " + when);
                }
            };
            check("before the disk check lands");
            assert.isAbove(hold.asked(), 0, "fixture: the menu asked the disk check that is held (else the next half proves nothing)");
            // The stat lands after the mark (the order of a real menu: the mark is synchronous,
            // the stat is not). Its "the file is there" used to write "New Tab" back over the
            // mark's words while the accessible name kept them (review 2026-12-05, blocker 1).
            hold.answer(true);
            // fixed-wait: a task turn, so every promise continuation of the landed check has run; nothing to poll for (the fix changes nothing).
            await wvT.sleep(30);
            check("after the disk check found the file");
            assert.isFalse(tab.hasAttribute("disabled"), "not greyed");
            const w = btnOf(m, "menugroup.wv-refs-btn-row > menuitem", "window");
            assert.isFalse(w.hasAttribute("data-wv-open"), "Window: no other window holds it");
            // The selected look: Zotero's --fill-quarternary (_toolbarbutton.scss), not transparent.
            const bg = win.getComputedStyle(tab).backgroundColor;
            assert.notInclude(["transparent", "rgba(0, 0, 0, 0)"], bg, "the mark is drawn: " + bg);
            assert.equal(win.getComputedStyle(rowTab).visibility, "visible", "the marked button stays shown, the pointer elsewhere");
            // Its 1-px ring (--fill-tertiary): the background alone was faint in the dark theme (MJT 2026-12-06).
            for (const [name, b] of [["the card's Tab", tab], ["the row's Tab", rowTab]]) {
                const ring = win.getComputedStyle(b).boxShadow;
                assert.match(ring, /inset/, name + ": the mark's ring is inset: " + ring);
                assert.match(ring, /0px 0px 0px 1px/, name + ": the mark's ring is 1 px: " + ring);
            }
        }
        finally {
            hold.restore();
            if (m) await closeMenu(m);
            await closeTab(pdf2);
        }
    });

    it("the reference menu built before Zotero names the tab: the words name the document, never “”, and follow the rename with no tab event", async function () {
        // Zotero adds a reader tab with title '' and names it by a rename() it does not
        // await, which sends no event (tabs.js add / rename); the reader's `_title` is ''
        // until its updateTitle() lands (xpcom/reader.js). Both are set to '' here, as
        // they are in between: deterministic, no race (modules/open-state.ts placeName).
        const t = await openTab(pdf);
        const name = String(t.title);
        ZT.select(libTab().id);
        const reader = /** @type {any} */ (Zotero.Reader.getByTabID(t.id));
        assert.ok(reader, "fixture: the tab's reader");
        // The tab's rename (tabs.js rename) and the reader's updateTitle (xpcom/reader.js)
        // are separate async calls that land in either order: openTab() waited for the
        // tab's title only, so on a fresh open `_title` could still be '' here (seen with
        // this test run alone). Wait for the reader's title too, and check it is the name
        // the rename gave the tab, before anything is blanked.
        const readerName = await wvT.waitFor(() => reader._title || null, 10000, 20);
        assert.ok(readerName, "fixture: the reader named by Zotero (updateTitle), _title=" + JSON.stringify(reader._title));
        assert.include(String(reader._title), name.slice(0, 20), "fixture: the reader's title is the tab's name");
        const att = /** @type {any} */ (Zotero.Items.get(pdf.id));
        const docName = String((att.getDisplayTitle && att.getDisplayTitle()) || att.attachmentFilename || "").trim();
        assert.ok(docName, "fixture: the PDF has a title of its own");
        let m = null;
        try {
            t.title = "";
            m = await openMenu(paper);
            let tab = btnOf(m, "menugroup.wv-refs-btn-row > menuitem", "tab");
            assert.equal(tab.getAttribute("data-wv-open"), "here", "marked, the tab unnamed");
            let words = String(tab.getAttribute("tooltiptext"));
            assert.notInclude(words, "“”", "no empty quotes: " + words);
            assert.include(words, name.slice(0, 20), "the name Zotero is about to give the tab (its reader's title): " + words);
            assert.equal(tab.getAttribute("aria-label"), words, "the same words for its accessible name");
            await closeMenu(m);
            m = null;
            reader._title = "";
            m = await openMenu(paper);
            tab = btnOf(m, "menugroup.wv-refs-btn-row > menuitem", "tab");
            words = String(tab.getAttribute("tooltiptext"));
            assert.notInclude(words, "“”", "no empty quotes, the reader unnamed too: " + words);
            assert.include(words, docName.slice(0, 20), "the document's own title: " + words);
            // Zotero's rename lands, with no tab event: the open menu's words follow.
            t.title = name;
            reader._title = readerName;
            const followed = await wvT.waitFor(() => String(tab.getAttribute("tooltiptext")).includes(name.slice(0, 20)) || null, 3000, 20);
            assert.ok(followed, "the words follow the rename: " + tab.getAttribute("tooltiptext"));
            assert.equal(tab.getAttribute("aria-label"), tab.getAttribute("tooltiptext"));
        }
        finally {
            if (!t.title) t.title = name;
            if (!reader._title) reader._title = readerName;
            if (m) await closeMenu(m);
        }
    });

    it("the reference menu, the file found gone after the mark: greyed, unmarked, its accessible name its own again", async function () {
        await openTab(pdf);
        ZT.select(libTab().id);
        const hold = holdFileCheck();
        let m = null;
        try {
            m = await openMenu(paper);
            const tab = btnOf(m, "menugroup.wv-refs-btn-row > menuitem", "tab");
            assert.equal(tab.getAttribute("data-wv-open"), "here", "fixture: marked while the check is out");
            assert.isAbove(hold.asked(), 0, "fixture: the menu asked the disk check that is held");
            const marked = tab.getAttribute("aria-label");
            hold.answer(false);
            const off = await wvT.waitFor(() => (tab.hasAttribute("disabled") && !tab.hasAttribute("data-wv-open")) || null, 3000, 20);
            assert.ok(off, "greyed and unmarked (disabled=" + tab.getAttribute("disabled") + ", mark=" + tab.getAttribute("data-wv-open") + ")");
            assert.notEqual(tab.getAttribute("aria-label"), marked, "the mark's words gone from its accessible name");
            assert.equal(tab.getAttribute("aria-label"), ownWords("tab"), "the button's own words, as it was built");
            assert.notInclude(String(tab.getAttribute("tooltiptext")), String(marked), "the tooltip is the greying's, not the mark's");
            assert.isFalse(tab.hasAttribute("data-wv-open-tipped"));
        }
        finally {
            hold.restore();
            if (m) await closeMenu(m);
        }
    });

    it("the mark follows the tab while the menu is open: closed, the mark and its words go", async function () {
        await openTab(pdf);
        const m = await openMenu(paper);
        try {
            const tab = btnOf(m, "menugroup.wv-refs-btn-row > menuitem", "tab");
            assert.equal(tab.getAttribute("data-wv-open"), "here");
            const marked = tab.getAttribute("tooltiptext");
            await closeTab(pdf);
            const off = await wvT.waitFor(() => !tab.hasAttribute("data-wv-open") || null, 3000, 20);
            assert.ok(off, "the mark gone after the close");
            assert.notEqual(tab.getAttribute("tooltiptext"), marked, "the button's own words back");
            assert.equal(tab.getAttribute("aria-label"), tab.getAttribute("tooltiptext"));
        }
        finally { await closeMenu(m); }
    });

    it("a click on a marked Tab selects the open tab: the tab count unchanged", async function () {
        const t = await openTab(pdf);
        ZT.select(libTab().id);
        await wvT.waitFor(() => ZT.selectedID === libTab().id, 3000, 20);
        const n = ZT._tabs.length;
        const ok = await wv._wvRefsAct(libCtx(), "tab", [paper.id], "none", null);
        assert.isTrue(!!ok, "acted");
        await wvT.waitFor(() => ZT.selectedID === t.id, 3000, 20);
        assert.equal(ZT.selectedID, t.id, "the open tab selected");
        assert.equal(ZT._tabs.length, n, "no tab added");
    });

    const SPOT = () => ({ pageIndex: 0, rects: [[72, 600, 200, 614]] });
    // MJT 2026-12-26, at New Window of a References row whose paper was open in a tab: "This
    // should open in a new window. Why is it opening in a tab?" On Zotero 11 a reader window is
    // a main window with the reader's tab; on Zotero 10 a ReaderWindow.
    for (const { name, act } of [
        { name: "a References row", act: () => wv._wvRefsAct(libCtx(), "window", [paper.id], "none", null) },
        { name: "a Citing Papers row", act: () => wv._wvCbAct(libCtx(), "window", paper.id, pdf.id, null, [paper.id]) },
        // The master, 2026-12-26: "New Window" means one thing everywhere in Weavero.
        { name: "a link or a Shift+click", act: () => wv._wvOpenSpecWhere(win, { kind: "reader", item: pdf, location: { pageIndex: 0 } }, "window") },
        { name: "a Backlinks or Links row", act: () => wv._wvOpenItemInNewWindow(pdf) },
        { name: "a bookmark", act: () => wv._bmOpenInReader({ type: "position", srcLibraryID: pdf.libraryID, srcItemKey: pdf.key, position: SPOT() }, true).then(() => true) },
        { name: "an outline entry", act: () => wv._wvOutlineOpenInWindow(Zotero.Reader.getByTabID(tabOf(pdf).id), { title: "Drops", position: SPOT() }).then(() => true) },
    ]) {
        it("New Window of " + name + ", the document open in a tab here: a new window with it, the tab stays; again, that window is reached", async function () {
            const t = await openTab(pdf);
            ZT.select(libTab().id);
            const mains = new Set(Zotero.getMainWindows());
            const tabs = ZT._tabs.map(x => x.id).join();
            /** The windows other than this one showing the PDF. A Zotero 10 reader window is known by not being
             *  a main one: Weavero gives it a Zotero_Tabs of its own once loaded (reader.ts). */
            const others = () => {
                const main = Zotero.getMainWindows(), out = main.filter(w => w !== win && w.Zotero_Tabs && w.Zotero_Tabs._tabs.some(x => x.data && x.data.itemID === pdf.id));
                for (const r of /** @type {any[]} */ (Zotero.Reader._readers)) if (r.itemID === pdf.id && r._window && !r._window.closed && !main.includes(r._window)) out.push(r._window);
                return out;
            };
            assert.equal(others().length, 0, "fixture: open in this window only");
            try {
                assert.isTrue(!!(await act()), "acted");
                const w = await wvT.waitFor(() => others()[0] || null, 20000, 100);
                assert.ok(w, "a new window holds the document");
                assert.isFalse(mains.has(w), "a window that was not there");
                assert.equal(ZT._tabs.map(x => x.id).join(), tabs, "this window's tabs as they were");
                assert.ok(tabOf(pdf) && tabOf(pdf).id === t.id, "the open tab stays where it is");
                assert.equal(ZT.selectedID, libTab().id, "and is not selected");
                // Its reader up, so that the window can be closed cleanly.
                await wvT.waitFor(() => /** @type {any[]} */ (Zotero.Reader._readers).some(r => r.itemID === pdf.id && r._window === w && r._internalReader) || null, 30000, 100);
                const b = host();
                b.className = "wv-refs-btn wv-test-refs-openstate";
                wv._wvOpenMark(b, "window", pdf.id, null);
                assert.equal(b.getAttribute("data-wv-open"), "window", "open in another window: New Window marked");
                assert.notEqual(b.getAttribute("title"), ownWords("window"), "its words name that window");
                assert.isTrue(!!(await act()), "acted again");
                // fixed-wait: a second window would open now; there is nothing to wait for when none does.
                await wvT.sleep(1000);
                assert.equal(others().length, 1, "again: that window reached, none added");
            }
            finally {
                for (const w of others()) { try { w.close(); } catch (e) {} await wvT.waitFor(() => w.closed || null, 10000, 100); }
                wvT.purgeDeadReaders();
                win.focus();
            }
        });
    }

    it("a citation popup row: its Tab marked while the document is open", async function () {
        await openTab(pdf);
        const row = host();
        const hit = { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 };
        wv._wvRefsRowSet(readerCtx(), row, hit, { view: "test", smart: false });
        const tab = row.querySelector('.wv-refs-btn[data-wv-refs-act="tab"]');
        assert.ok(tab, "the row's Tab");
        assert.equal(tab.getAttribute("data-wv-open"), "here");
        assert.ok(tab.getAttribute("title"), "a tooltip");
        // Drawn again with nothing changed (the same signature): the mark kept up.
        await closeTab(pdf);
        wv._wvRefsRowSet(readerCtx(), row, hit, { view: "test", smart: false });
        assert.isFalse(tab.hasAttribute("data-wv-open"), "the kept row's mark refreshed");
    });

    it("a References section row and a Cited by row: marked while the tab is open, unmarked after it closes", async function () {
        await openTab(pdf);
        const secList = host();
        wv._wvRefsSecRow(secList, doc, readerCtx(), { entry: { text: "[1] Schurig 2006", label: "[1]" }, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
        const secTab = secList.querySelector('.wv-refs-btn[data-wv-refs-act="tab"]');
        assert.ok(secTab, "the section row's Tab");
        assert.equal(secTab.getAttribute("data-wv-open"), "here");
        const cbList = host();
        // `citing` cites `paper`... here the other way round: the row stands for a citing
        // paper whose PDF is open (its `att`), which is all the mark reads.
        wv._wvCbSecRow(cbList, { ids: [paper.id], att: pdf.id, src: "", year: 2006, ct: "" }, { doc, item: citing, ctx: libCtx(), split: false, icons: null });
        const cbTab = cbList.querySelector('.wv-refs-btn[data-wv-cb-act="tab"]');
        assert.ok(cbTab, "the Cited by row's Tab");
        assert.equal(cbTab.getAttribute("data-wv-open"), "here");
        await closeTab(pdf);
        const off = await wvT.waitFor(() => (!secTab.hasAttribute("data-wv-open") && !cbTab.hasAttribute("data-wv-open")) || null, 3000, 20);
        assert.ok(off, "both unmarked after the close (the tab notifier's pass)");
    });

    // MJT 2026-12-06: a mark shown only under the pointer, and faint in the dark theme, was
    // never seen. A row whose document is open keeps its marked button at rest, alone (refs.ts
    // SEC_CSS, cited-by.ts SEC_CSS: `:not(:hover, :focus-within):has(.wv-refs-btn[data-wv-open])`),
    // and every mark has a 1-px ring (wvRefsBtnCSS, the menu's rule). Read in COMPUTED style with
    // no pointer on the rows: the runner's window is never hovered.
    it("at rest, a row whose document is open shows its marked button alone, with a ring; a row without shows no button", async function () {
        // The sections' sheets, as Zotero's section init puts them in the window (_wvRefsSecInit,
        // _wvCbSecInit); each section's body here is a host of the spec's.
        wv._wvRefsSecInit({ body: host(), doc, refresh: () => {} });
        wv._wvCbSecInit({ body: host(), doc, refresh: () => {} });
        await openTab(pdf);
        const secList = host();
        wv._wvRefsSecRow(secList, doc, readerCtx(), { entry: { text: "[1] Schurig 2006", label: "[1]" }, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
        // A reference in the library without a PDF: its buttons (Library, More) never marked.
        wv._wvRefsSecRow(secList, doc, readerCtx(), { entry: { text: "[2] Another 2007", label: "[2]" }, hit: { ids: [citing.id], how: "doi", pdf: false, away: null, others: 0 } }, [], new Set(), []);
        const cbList = host();
        wv._wvCbSecRow(cbList, { ids: [paper.id], att: pdf.id, src: "", year: 2006, ct: "" }, { doc, item: citing, ctx: libCtx(), split: false, icons: null });
        const [secRow, plainRow] = Array.from(secList.querySelectorAll(".wv-refs-sec-row"));
        const cbRow = cbList.querySelector(".wv-cb-row");
        assert.ok(secRow && plainRow && cbRow, "fixture: two References rows and a Cited by row");
        // They lie over the text and take no room (MJT 2026-12-20 22:29), so nothing moves under the
        // pointer (MJT 20:13, "avoid layout jump").
        const shown = (el) => !!el && win.getComputedStyle(el).display !== "none" && win.getComputedStyle(el).visibility === "visible" && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
        const look = (el) => el ? win.getComputedStyle(el).display + "/" + win.getComputedStyle(el).visibility + " " + JSON.stringify(el.getBoundingClientRect().toJSON()) : "none";
        const atRest = (row, btnsSel, actAttr, name) => {
            assert.isFalse(row.matches(":hover") || row.matches(":focus-within"), "fixture: " + name + " not under the pointer, no focus inside");
            const btns = row.querySelector(btnsSel);
            const marked = row.querySelector(".wv-refs-btn[" + actAttr + '="tab"]');
            assert.equal(marked && marked.getAttribute("data-wv-open"), "here", "fixture: " + name + "'s Tab marked");
            assert.notEqual(win.getComputedStyle(btns).display, "none", name + ": its buttons' box shown at rest");
            assert.isTrue(shown(marked), name + ": the marked Tab drawn at rest (" + look(marked) + ")");
            // Its ring whole: all four edges inside the row (cardbtn140 review, 2026-12-20 20:48), over the
            // text's first line since MJT 2026-12-20 22:29 ("The buttons should appear on top of the text,
            // not reserve space for them"), on a cover of its own so the words under it do not show.
            {
                const m = marked.getBoundingClientRect(), t = row.getBoundingClientRect();
                assert.isTrue(m.top >= t.top - 0.5 && m.bottom <= t.bottom + 0.5 && m.left >= t.left - 0.5 && m.right <= t.right + 0.5,
                    name + ": the ring inside the row (" + JSON.stringify(m.toJSON()) + " in " + JSON.stringify(t.toJSON()) + ")");
                assert.include(win.getComputedStyle(marked).backgroundImage, "linear-gradient", name + ": the marked button on a cover at rest");
            }
            const others = Array.from(btns.querySelectorAll(".wv-refs-btn")).filter(b => b !== marked);
            assert.isAbove(others.length, 0, "fixture: " + name + " has other buttons");
            for (const b of others) assert.equal(win.getComputedStyle(b).visibility, "hidden", name + ": " + b.getAttribute(actAttr) + " waits for the pointer");
            // The ring: a 1-px inset box-shadow (--fill-tertiary), drawn in either theme.
            const ring = win.getComputedStyle(marked).boxShadow;
            assert.match(ring, /inset/, name + ": the mark's ring is inset: " + ring);
            assert.match(ring, /0px 0px 0px 1px/, name + ": the mark's ring is 1 px: " + ring);
        };
        atRest(secRow, ".wv-refs-sec-btns", "data-wv-refs-act", "the References row");
        atRest(cbRow, ".wv-cb-btns", "data-wv-cb-act", "the Cited by row");
        assert.isFalse(Array.from(plainRow.querySelectorAll(".wv-refs-sec-btns .wv-refs-btn")).some(shown), "a row with no open document: no button at rest");
        // ...and not laid out either: 100 rows of buttons nobody sees made a page of Citing Papers
        // slower (citespeed141, 2026-12-23). Laid out as soon as the row is selected, the row's size and
        // its text the same.
        {
            const box = plainRow.querySelector(".wv-refs-sec-btns"), tx = plainRow.querySelector(".wv-refs-sec-text");
            const size = () => [plainRow, tx].map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((x) => x.toFixed(2)).join(","); });
            assert.isAbove(box.children.length, 0, "fixture: the row has buttons");
            assert.equal(win.getComputedStyle(box).display, "none", "a row with no open document: its buttons not laid out at rest");
            const rest = size();
            plainRow.setAttribute("data-wv-refs-sel", "");
            try {
                assert.isTrue(Array.from(box.children).every(shown), "selected: every button drawn");
                assert.deepEqual(size(), rest, "nothing moves when they come");
            }
            finally { plainRow.removeAttribute("data-wv-refs-sel"); }
        }
        // The document closed: no mark, so no button at rest in either row.
        await closeTab(pdf);
        const off = await wvT.waitFor(() => (!secRow.querySelector(".wv-refs-btn[data-wv-open]") && !cbRow.querySelector(".wv-refs-btn[data-wv-open]")) || null, 3000, 20);
        assert.ok(off, "fixture: both unmarked after the close");
        assert.isFalse(Array.from(secRow.querySelectorAll(".wv-refs-sec-btns .wv-refs-btn")).some(shown), "the References row: no button at rest once the document is closed");
        assert.isFalse(Array.from(cbRow.querySelectorAll(".wv-cb-btns .wv-refs-btn")).some(shown), "the Cited by row: no button at rest once the document is closed");
        for (const row of [secRow, cbRow]) assert.equal(win.getComputedStyle(row.querySelector(".wv-refs-sec-btns")).display, "none", "nor laid out");
    });
});
