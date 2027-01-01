/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, Services, PathUtils, IOUtils, atob */
// Several References / Cited by rows selected at once on the LIBRARY's item pane (refmulti140; MJT
// 2026-12-20 21:31, "Allow multi-selection in the References to allow opening multiple at once";
// 21:33, "The multi-selection should also allow adding multiple papers at once"; 21:32 / 21:34, the
// Add icon with Zotero's "+" and the Add button on a row's hover). Zotero's items list is the model
// (components/virtualized-table.jsx): click selects one, Ctrl+click toggles, Shift+click selects the
// range from the pivot, Shift+Down extends, Ctrl+A selects all; Enter opens the selection through ONE
// ZoteroPane.viewItems (onItemTreeActivate, under 20 items); a double-click opens its own row only.
// The right-click on a selection of several: Zotero's "Open PDFs in New Tab / Window", "Show in
// Library", Copy As, and "Add N to “<target>”" for the references in none of your libraries that
// write an identifier.
// viewItems, the lookups (a fake Zotero.Translate.Search, as add-missing.spec.js) and the attachment
// reads are STUBBED: no network, nothing opened. Items are made in the runner's My Library only and
// erased at the end.
describe("Weavero — References / Cited by: several rows selected at once on the library pane", function () {
    this.timeout(60000);
    let wv, win, doc, MY, A, B, C, origSearch, origFind, origView, origSelect, recentsBefore;
    const RECENTS = "weavero.addMissing.recentTargets";
    const made = [], built = [], hadOwn = {};
    let views, selects, lookups, crossref;

    const libCtx = (itemID) => ({ wvLib: true, itemID: itemID || 0, _window: win, tabID: null, type: "pdf" });
    const readerCtx = () => ({ _window: win, itemID: null, tabID: null });
    const stubOwn = (name, fn) => {
        if (!(name in hadOwn)) hadOwn[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined;
        wv[name] = fn;
    };
    async function article(title, doi) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = MY;
        it.setField("title", title);
        if (doi) it.setField("DOI", doi);
        await it.saveTx();
        made.push(it);
        return it;
    }
    /** A section's host (as `.wv-refs-sec`, which outlives its list) and its list. */
    function section(multi, scope) {
        const h = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        h.className = "wv-test-refs-multi";
        doc.documentElement.appendChild(h);
        built.push(h);
        const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        list.className = "wv-refs-sec-list";
        h.appendChild(list);
        wv._wvLfListKeys(list, list);
        if (multi) wv._wvRmListInit(list, scope || "r1");
        return list;
    }
    const hit = (it) => ({ ids: [it.id], how: "doi", pdf: true, away: null, others: 0 });
    function refRow(list, ctx, i, text, it) {
        wv._wvRefsSecRow(list, doc, ctx, { i, entry: { text, label: "[" + i + "]" }, hit: it ? hit(it) : null }, [], new Set(), []);
        return list.querySelectorAll(".wv-refs-sec-row")[list.querySelectorAll(".wv-refs-sec-row").length - 1];
    }
    const click = (el, mods) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0, detail: 1, view: win }, mods || {})));
    const key = (el, k, mods) => el.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, mods || {})));
    const rightClick = (el) => el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: Math.round(win.mozInnerScreenX + 200), screenY: Math.round(win.mozInnerScreenY + 200), view: win }));
    const selOf = (list) => Array.from(list.querySelectorAll("[data-wv-lf-row]")).map((r, i) => (r.hasAttribute("data-wv-refs-sel") ? i : -1)).filter((i) => i >= 0);
    const ctrl = () => (Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
    async function menuUp(id) {
        const m = await wvT.waitFor(() => { const p = doc.getElementById(id); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(m, "the menu " + id + " on screen");
        return m;
    }
    async function close(m, id) {
        try { m.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => { const p = doc.getElementById(id); return !p || p.state === "closed" || null; }, 3000, 20);
    }

    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST fake translator" }]; }
        setTranslator(t) { this.t = t; }
        async translate(opts) {
            lookups.push(Object.assign({}, this.id));
            if (/wv-rm-fail/.test(this.id.DOI || "")) throw new Error("WV-TEST lookup failed");
            // Asked for the record alone, which Weavero then saves (a printed DOI, compared with its reference first).
            if (!opts.libraryID) return [{ itemType: "journalArticle", title: "WV-TEST multi added " + (this.id.DOI || this.id.arXiv || ""), DOI: this.id.DOI, creators: [], tags: [], notes: [], attachments: [] }];
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.libraryID = opts.libraryID;
            it.setField("title", "WV-TEST multi added " + (this.id.DOI || this.id.arXiv || ""));
            if (this.id.DOI) it.setField("DOI", this.id.DOI);
            if (opts.collections) it.setCollections(opts.collections);
            await it.saveTx();
            return [it];
        }
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRmListInit", "_wvRmRowInit", "_wvRmClick", "_wvRmKey", "_wvRmContext", "_wvRmOpen", "_wvRmMenu",
            "_wvRefsSecRow", "_wvCbSecRow", "_wvLfListKeys", "_wvAmAddMany", "_wvAmRowButton", "_wvAmEntryImage"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        MY = Zotero.Libraries.userLibraryID;
        recentsBefore = Zotero.Prefs.get(RECENTS);
        A = await article("WV-TEST multi A");
        B = await article("WV-TEST multi B");
        C = await article("WV-TEST multi C");
        origSearch = Zotero.Translate.Search;
        Zotero.Translate.Search = FakeSearch;
        wv._wvAmLookup = async function (...a) { const r = await Object.getPrototypeOf(wv)._wvAmLookup.apply(this, a); made.push(...r); return r; };
        // Since addpdf140 an Add without a PDF runs Zotero's Find Full Text on the item (the DOI's page): never the
        // network here -- a stand-in that finds nothing (test/add-pdf.spec.js covers the PDF step).
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        origView = win.ZoteroPane.viewItems;
        origSelect = win.ZoteroPane.selectItems;
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
    });

    beforeEach(function () {
        views = [];
        selects = [];
        lookups = [];
        crossref = [];
        win.ZoteroPane.viewItems = async function (items, event, opts) { views.push({ items, event, opts }); };
        // A reference without an identifier asks Crossref for its DOI when added (cut 4): never the
        // network here -- no paper found, unless a case answers otherwise.
        stubOwn("_wvRefsCrossrefDoi", async (text) => { crossref.push(text); return { doi: "", error: false }; });
    });

    afterEach(function () {
        for (const h of built.splice(0)) { try { h.remove(); } catch (e) {} }
        for (const name of Object.keys(hadOwn)) { if (hadOwn[name] === undefined) delete wv[name]; else wv[name] = hadOwn[name]; delete hadOwn[name]; }
        win.ZoteroPane.viewItems = origView;
        win.ZoteroPane.selectItems = origSelect;
        for (const id of ["wv-rm-menu", "wv-refs-menu", "wv-row-menu", "wv-am-panel"]) { const p = doc.getElementById(id); if (p) { try { p.hidePopup(); } catch (e) {} try { p.remove(); } catch (e) {} } }
    });

    // safe140 (review140 area 3, minor, 2026-12-22): the changed items were forgotten before they were read.
    it("the changed items could not be read: they stay to be read, and the next pass takes them", async function () {
        const pending = wv._wvRefsPending, ix = wv._wvRefsIx;
        let fail = true;
        const asked = [];
        stubOwn("_wvRefsRead", async (ids) => { asked.push(...ids); if (fail) throw new Error("WV-TEST the database is busy"); return new Map(); });
        try {
            wv._wvRefsIx = ix || { items: new Map() };
            wv._wvRefsPending = new Set([A.id, B.id]);
            let err = null;
            try { await wv._wvRefsFlush(); } catch (e) { err = e; }
            assert.isOk(err, "the failure is said to the caller, as before");
            assert.sameMembers([...wv._wvRefsPending], [A.id, B.id], "still to be read");
        }
        finally { fail = false; wv._wvRefsPending = pending; wv._wvRefsIx = ix; }
        assert.sameMembers(asked, [A.id, B.id]);
    });

    // safe140 (review140 3.1, 2026-12-22): what told the section that nothing had changed was row numbers and matches only. A
    // second paper with as many references, none in your libraries, showed the first one's -- and Add on such a row
    // saves a paper the selected one does not cite.
    it("another paper with as many references, none in your libraries: its own list; the same paper again: its rows stay", function () {
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        body.className = "wv-test-refs-multi";
        doc.documentElement.appendChild(body);
        built.push(body);
        stubOwn("_wvRefsFoundSoon", () => {});
        const data = (who) => ({ total: 3, rows: [1, 2, 3].map((i) => ({ i, shown: true, hit: null, entry: { text: who + " A. 20" + (10 + i) + ". WV-TEST paper " + i + " of " + who + ". J. Test " + i, label: "", rects: [] } })) });
        const texts = () => Array.from(body.querySelectorAll(".wv-refs-sec-list .wv-refs-sec-text")).map((e) => e.textContent);
        wv._wvRefsSecBuild(body, doc, libCtx(A.id), data("Aldous"));
        assert.lengthOf(texts(), 3, "the first paper's");
        assert.match(texts()[0], /Aldous/);
        const row = body.querySelector(".wv-refs-sec-row");
        wv._wvRefsSecBuild(body, doc, libCtx(A.id), data("Aldous"));
        assert.strictEqual(body.querySelector(".wv-refs-sec-row"), row, "nothing changed: not drawn again");
        wv._wvRefsSecBuild(body, doc, libCtx(B.id), data("Brandt"));
        assert.lengthOf(texts(), 3);
        for (const t of texts()) assert.match(t, /Brandt/, "the second paper's own");
        // The same paper, its list read again from a better source.
        wv._wvRefsSecBuild(body, doc, libCtx(B.id), data("Brandtner"));
        for (const t of texts()) assert.match(t, /Brandtner/, "read again");
    });

    after(async function () {
        Zotero.Translate.Search = origSearch;
        delete wv._wvAmLookup;
        Zotero.Attachments.addAvailableFile = origFind;
        try { wv._wvAmFoldReset(); } catch (e) {}
        win.ZoteroPane.viewItems = origView;
        win.ZoteroPane.selectItems = origSelect;
        if (recentsBefore === undefined) Zotero.Prefs.clear(RECENTS);
        else Zotero.Prefs.set(RECENTS, recentsBefore);
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "WV-TEST multi");
        const ids = await s.search();
        const all = new Set(made.map((x) => x.id).concat(ids));
        for (const id of all) { const it = Zotero.Items.get(id); if (it && it.libraryID === MY) { try { await it.eraseTx(); } catch (e) {} } }
    });

    it("the list says it is multi-selectable; click, Ctrl+click, Shift+click as the items list (pivot kept, range replaced)", function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B), refRow(list, ctx, 3, "[3] C", C), refRow(list, ctx, 4, "[4] Nobody, a book, 1999", null)];
        assert.equal(list.getAttribute("role"), "listbox");
        assert.equal(list.getAttribute("aria-multiselectable"), "true");
        assert.equal(rows[0].getAttribute("role"), "option");
        click(rows[0]);
        assert.deepEqual(selOf(list), [0], "a click selects one");
        assert.equal(rows[0].getAttribute("aria-selected"), "true");
        click(rows[2], ctrl());
        assert.deepEqual(selOf(list), [0, 2], "Ctrl+click adds");
        click(rows[0], ctrl());
        assert.deepEqual(selOf(list), [2], "Ctrl+click on a selected row removes it");
        assert.equal(rows[0].getAttribute("aria-selected"), "false");
        // The pivot is the last Ctrl+click's row, even one it unselected (virtualized-table.jsx
        // TreeSelection.toggleSelect: `this.pivot = index` either way): row 0 here.
        click(rows[3], { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1, 2, 3], "Shift+click: the range from the pivot (the last Ctrl+click, row 0)");
        click(rows[1]);
        click(rows[3], { shiftKey: true });
        assert.deepEqual(selOf(list), [1, 2, 3], "Shift+click from the new pivot; the range replaces the selection");
        click(rows[0], Object.assign({ shiftKey: true }, ctrl()));
        assert.deepEqual(selOf(list), [0, 1, 2, 3], "Ctrl+Shift+click adds the range");
        click(rows[2]);
        assert.deepEqual(selOf(list), [2], "a plain click on a selected row: that row alone");
        assert.strictEqual(doc.activeElement, rows[2], "the focus on the clicked row");
    });

    // keyrev141 (r3-keyboard 1): the rows were out of the Tab order, so a list was passed over whole. Zotero's own tables
    // (virtualized-table.jsx) are one stop, on the selected row.
    for (const multi of [true, false]) {
        it("Tab stops once in the list, on the first row, then on the row last used; " + (multi ? "the library's pane" : "a reader's pane"), async function () {
            const list = section(multi), host = list.parentElement;
            const btn = () => { const b = doc.createElementNS("http://www.w3.org/1999/xhtml", "button"); b.textContent = "WV-TEST"; return b; };
            const before = btn(), after = btn();
            host.insertBefore(before, list);
            host.appendChild(after);
            const ctx = multi ? libCtx(A.id) : readerCtx();
            const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B), refRow(list, ctx, 3, "[3] Nobody 1999", null)];
            const stops = () => rows.map((r) => r.getAttribute("tabindex") === "0");
            assert.deepEqual(stops(), [true, false, false], "one stop, the first row");
            win.focus();
            before.focus();
            assert.strictEqual(doc.activeElement, before);
            wvT.realKey(win, "Tab");
            assert.strictEqual(doc.activeElement, rows[0], "Tab: the first row");
            assert.deepEqual(selOf(list), [], "reaching the list selects nothing");
            wvT.realKey(win, "Tab");
            assert.strictEqual(doc.activeElement, after, "Tab again: past the list, not its other rows nor their buttons");
            wvT.realKey(win, "Tab", { shift: true });
            assert.strictEqual(doc.activeElement, rows[0], "and back");
            wvT.realKey(win, "ArrowDown");
            assert.strictEqual(doc.activeElement, rows[1], "Down: the next row");
            assert.deepEqual(stops(), [false, true, false]);
            wvT.realKey(win, "Tab");
            assert.strictEqual(doc.activeElement, after);
            wvT.realKey(win, "Tab", { shift: true });
            assert.strictEqual(doc.activeElement, rows[1], "back on the row last used");
        });
    }

    // The stop is set once for each batch of rows drawn (the first 120, then 150 at a time), never for each selected row: it reads
    // the whole list, so 2,000 rows kept selected cost 2,000 readings of it (keyrev141b, 2026-12-23).
    it("a long list drawn again: its Tab stop is on the selected row, also one drawn later; set once a batch, however many are selected", async function () {
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        body.className = "wv-test-refs-multi";
        doc.documentElement.appendChild(body);
        built.push(body);
        stubOwn("_wvRefsFoundSoon", () => {});
        const N = 300;
        const draw = async (who) => {
            wv._wvRefsSecBuild(body, doc, libCtx(A.id), { total: N, rows: Array.from({ length: N }, (_x, i) => ({ i: i + 1, shown: true, hit: null, entry: { text: who + " A. 2001. WV-TEST paper " + (i + 1), label: "", rects: [] } })) });
            assert.ok(await wvT.waitFor(() => rowsOf().length === N, 8000, 20), "all drawn: " + rowsOf().length);
            await wvT.sleep(50); // fixed-wait: the last batch's own end
            return rowsOf();
        };
        const rowsOf = () => Array.from(body.querySelectorAll(".wv-refs-sec-list > [data-wv-lf-row]"));
        const stops = () => rowsOf().map((r, i) => (r.getAttribute("tabindex") === "0" ? i : -1)).filter((i) => i >= 0);
        click((await draw("Aldous"))[200]);
        await draw("Brandt");
        assert.deepEqual(selOf(body), [200], "the selection kept");
        assert.deepEqual(stops(), [200], "the selected row, not the first");
        key(rowsOf()[200], "a", ctrl());
        assert.lengthOf(selOf(body), N, "all selected");
        const proto = win.Element.prototype, orig = proto.querySelectorAll;
        let readings = 0;
        proto.querySelectorAll = function (sel) { if (String(sel).includes("[tabindex='0']")) readings++; return orig.call(this, sel); };
        try { await draw("Corliss"); }
        finally { proto.querySelectorAll = orig; }
        assert.lengthOf(selOf(body), N, "all still selected");
        assert.deepEqual(stops(), [0], "one stop, the first selected row");
        assert.isAtLeast(readings, 1, "fixture: the readings are counted");
        assert.isAtMost(readings, 6, "the list read once a batch, not once a selected row");
    });

    it("Citing Papers: a row removed, or put before the others, leaves one Tab stop", function () {
        const list = section(true, "c1");
        const draw = { doc, item: A, ctx: libCtx(A.id), split: false, icons: null };
        const w = (it, i) => ({ r: { ids: [it.id], att: 990100 + i, src: "", year: 2000 + i, ct: "" }, sig: "s" + it.id, src: ["pdf"] });
        const stops = () => Array.from(list.querySelectorAll("[data-wv-lf-row]")).map((r) => r.getAttribute("tabindex") === "0");
        wv._wvCbRowsSync(list, [w(A, 1), w(B, 2)], draw);
        assert.deepEqual(stops(), [true, false]);
        wv._wvCbRowsSync(list, [w(B, 2)], draw);
        assert.deepEqual(stops(), [true], "the row that was the stop is gone: the next one is");
        wv._wvCbRowsSync(list, [w(C, 3), w(B, 2)], draw);
        assert.deepEqual(stops(), [true, false], "nothing used yet: the first row");
    });

    it("the keys: Shift+Down extends, Down moves the selection, Ctrl+Down moves the focus only, Space toggles, Ctrl+A selects all", function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B), refRow(list, ctx, 3, "[3] C", C), refRow(list, ctx, 4, "[4] Nobody 1999", null)];
        click(rows[0]);
        key(rows[0], "ArrowDown", { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1], "Shift+Down extends");
        key(doc.activeElement, "ArrowDown", { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1, 2]);
        key(doc.activeElement, "ArrowUp", { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1], "Shift+Up shrinks back toward the pivot");
        key(doc.activeElement, "ArrowDown");
        assert.deepEqual(selOf(list), [2], "Down: the next row alone");
        key(doc.activeElement, "ArrowDown", ctrl());
        assert.deepEqual(selOf(list), [2], "Ctrl+Down moves the focus only");
        assert.strictEqual(doc.activeElement, rows[3]);
        key(doc.activeElement, " ");
        assert.deepEqual(selOf(list), [2, 3], "Space toggles the focused row");
        key(doc.activeElement, "a", ctrl());
        assert.deepEqual(selOf(list), [0, 1, 2, 3], "Ctrl+A selects all");
    });

    it("Enter opens the selection: ONE viewItems with every item you have; a double-click opens its own row only", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B), refRow(list, ctx, 3, "[3] Nobody 1999", null), refRow(list, ctx, 4, "[4] C", C)];
        click(rows[0]);
        click(rows[3], { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1, 2, 3]);
        key(doc.activeElement, "Enter");
        assert.ok(await wvT.waitFor(() => views.length || null, 3000, 20), "viewItems called");
        assert.equal(views.length, 1, "once, for the whole selection");
        assert.deepEqual(views[0].items.map((i) => i.id), [A.id, B.id, C.id], "every selected item you have, in order; the reference you do not have left out");
        assert.deepEqual(selOf(list), [0, 1, 2, 3], "the selection kept");
        views.length = 0;
        // A double-click: its first click makes the row the selection, the dblclick opens that row.
        const t = rows[1].querySelector(".wv-refs-sec-text") || rows[1];
        click(t);
        t.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2, view: win }));
        assert.ok(await wvT.waitFor(() => views.length || null, 3000, 20), "viewItems called");
        assert.deepEqual(views[0].items.map((i) => i.id), [B.id], "the double-clicked row only");
        assert.deepEqual(selOf(list), [1]);
        // One reference you do not have, alone: Enter opens its web page, as its double-click (citehead140 part 2).
        const webs = [];
        stubOwn("_wvRefsWebOpen", async (_r, entry) => { webs.push(entry.text); return null; });
        views.length = 0;
        click(rows[2]);
        key(doc.activeElement, "Enter");
        assert.deepEqual(webs, ["[3] Nobody 1999"], "its web page, once");
        assert.lengthOf(views, 0);
    });

    it("Enter opens nothing past 19 items, as the items list (onItemTreeActivate: items.length < 20)", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const its = [];
        for (let i = 0; i < 20; i++) its.push(await article("WV-TEST multi many " + i));
        const rows = its.map((it, i) => refRow(list, ctx, i + 1, "[" + (i + 1) + "] many " + i, it));
        click(rows[0]);
        key(rows[0], "a", ctrl());
        assert.equal(selOf(list).length, 20);
        const n = await wv._wvRmOpen(list, new win.KeyboardEvent("keydown", { key: "Enter" }));
        assert.equal(n, 0, "nothing handed to Zotero");
        assert.equal(views.length, 0);
    });

    it("the right-click on a selection of several: Zotero's Open entries, Show in Library, Copy As; outside it, the row alone and its own menu", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B), refRow(list, ctx, 3, "[3] C", C)];
        // Their attachments, as Zotero's ViewItem reads them (locateMenu.js _getFirstUsableItem): stubbed.
        stubOwn("_wvRmUsable", async (it) => ({ id: it.id, attachmentReaderType: "pdf" }));
        win.ZoteroPane.selectItems = async function (ids) { selects.push(ids); return true; };
        click(rows[0]);
        click(rows[1], { shiftKey: true });
        rightClick(rows[1]);
        const m = await menuUp("wv-rm-menu");
        try {
            const acts = Array.from(m.children).map((x) => x.localName === "menuseparator" ? "|" : x.getAttribute("data-wv-rm-act"));
            const inWin = !!Zotero.Prefs.get("openReaderInNewWindow");
            assert.deepEqual(acts, [inWin ? "window" : "tab", inWin ? "tab" : "window", "|", "library", "|", "copy-as"], "the entries, in Zotero's order; no Add (every row is in your library)");
            const [msg] = /** @type {any} */ (Zotero).ftl.formatMessagesSync([{ id: "item-menu-viewAttachment", args: { attachmentType: "pdf", numAttachments: 2, openIn: "tab" } }]);
            const want = msg.attributes.find((a) => a.name === "label").value;
            const tab = m.querySelector('[data-wv-rm-act="tab"]');
            assert.equal(tab.getAttribute("label"), want, "Zotero's own words: " + want);
            assert.ok(tab.classList.contains("zotero-menuitem-attachments-pdf"), "Zotero's PDF icon");
            tab.doCommand();
            assert.ok(await wvT.waitFor(() => views.length || null, 3000, 20), "viewItems called");
            assert.deepEqual(views[0].items.map((i) => i.id), [A.id, B.id], "the two selected");
            assert.equal(views[0].opts.forceAlternateWindowBehavior, inWin, "New Tab: the alternate place only when the default is a window");
        }
        finally { await close(m, "wv-rm-menu"); }
        // The menu again (a command closes it): Show in Library.
        rightClick(rows[1]);
        const m2 = await menuUp("wv-rm-menu");
        try {
            const lib = m2.querySelector('[data-wv-rm-act="library"]');
            assert.equal(lib.getAttribute("label"), /** @type {any} */ (Zotero).ftl.formatValueSync("general-show-in-library"), "Zotero's words");
            assert.equal(lib.getAttribute("data-wv-rm-lib"), String(MY), "one library: the one the pane shows");
            let fired = 0;
            lib.addEventListener("command", () => { fired++; });
            const stub = win.ZoteroPane.selectItems;
            lib.doCommand();
            await wvT.waitFor(() => selects.length || null, 3000, 20);
            assert.equal(selects.length, 1, "selectItems called once -- command fired " + fired + "x, stub still in place: "
                + (win.ZoteroPane.selectItems === stub) + ", entries: " + Array.from(m2.children).map((x) => x.getAttribute("data-wv-rm-act")).join(" "));
            assert.deepEqual(selects, [[A.id, B.id]], "Show in Library: both selected in the items list");
        }
        finally { await close(m2, "wv-rm-menu"); }
        // Outside the selection: the row alone, its own reference menu.
        rightClick(rows[2]);
        const one = await menuUp("wv-row-menu");
        try { assert.deepEqual(selOf(list), [2], "the right-clicked row alone"); }
        finally { await close(one, "wv-row-menu"); }
    });

    // Zotero 10 and 11's getSelectedLibraryID() throws with several collections selected: the menu then knew no current
    // library and showed the copies of another one (small140, 2026-12-22).
    it("two collections selected in the left pane: Show in Library still goes to the library the pane shows", async function () {
        const zp = win.ZoteroPane, cv = zp.collectionsView, cols = [];
        const g = /** @type {any} */ (new Zotero.Group());
        try {
            let id = Zotero.Utilities.rand(10000, 1000000);
            while (Zotero.Groups.get(id)) id = Zotero.Utilities.rand(10000, 1000000);
            Object.assign(g, { id, name: "WV-TEST multi group", description: "", editable: true, filesEditable: true, version: 1234, archived: false });
            await g.saveTx();
            const away = [];
            for (const n of ["A", "B"]) {
                const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
                it.libraryID = g.libraryID;
                it.setField("title", "WV-TEST multi away " + n);
                await it.saveTx({ skipSelect: true });
                away.push(it);
            }
            for (const name of ["WV-TEST multi col 1", "WV-TEST multi col 2"]) {
                const c = /** @type {any} */ (new Zotero.Collection({ name, libraryID: MY }));
                await c.saveTx({ skipSelect: true });
                cols.push(c);
            }
            await cv.selectByID("C" + cols[0].id);
            cv.selection.toggleSelect(cv.getRowIndexByID("C" + cols[1].id));
            assert.ok(await wvT.waitFor(() => (zp.getCollectionTreeRows().length === 2 || null), 10000, 50), "fixture: two collections selected");
            assert.throws(() => zp.getSelectedLibraryID());
            const list = section(true), ctx = libCtx(A.id);
            // Each reference has a copy in the group, its best, and one in My Library, the pane's.
            for (const [i, ids] of [[1, [away[0].id, A.id]], [2, [away[1].id, B.id]]]) {
                wv._wvRefsSecRow(list, doc, ctx, { i, entry: { text: "[" + i + "]", label: "[" + i + "]" }, hit: { ids, how: "doi", pdf: true, away: null, others: 1 } }, [], new Set(), []);
            }
            const rows = list.querySelectorAll(".wv-refs-sec-row");
            click(rows[0]);
            click(rows[1], { shiftKey: true });
            rightClick(rows[1]);
            const m = await menuUp("wv-rm-menu");
            try { assert.equal(m.querySelector('[data-wv-rm-act="library"]').getAttribute("data-wv-rm-lib"), String(MY), "My Library, which the pane shows"); }
            finally { await close(m, "wv-rm-menu"); }
        }
        finally {
            await cv.selectLibrary(MY);
            for (const c of cols) await c.eraseTx();
            if (g.id) await g.eraseTx();
        }
    });

    // refmulti140 cut 4 (MJT 2026-12-20 23:05 "Where is the button to add to my library?"; the master 23:06: "The
    // click shows progress on the button"): a row without a DOI has its Add, and the button pulses while the
    // add runs -- Crossref's lookup, then Zotero's -- a second press meanwhile adding nothing more.
    it("a reference without a DOI: the row's Add, busy while it runs, once", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const row = refRow(list, ctx, 1, "[1] Rivera NK, Zhang Y, Okafor A. 2011. Effect of chamber pressure on the breakup of a liquid sheet. Exp. Fluids 51:483–91", null);
        const acts = Array.from(row.querySelectorAll(".wv-refs-btn")).map((b) => b.getAttribute("data-wv-refs-act"));
        assert.deepEqual(acts, ["add", "web"], "Add before the globe, without a DOI");
        const btn = row.querySelector('.wv-refs-btn[data-wv-refs-act="add"]');
        assert.ok(btn.getAttribute("title"), "its words");
        let release;
        const gate = new Promise((r) => { release = r; });
        const adds = [];
        stubOwn("_wvAmAdd", async (_w, ids, hint) => { adds.push({ ids, hint }); await gate; return null; });
        click(btn);
        assert.equal(adds.length, 1, "one add");
        assert.equal(adds[0].ids.ref, "[1] Rivera NK, Zhang Y, Okafor A. 2011. Effect of chamber pressure on the breakup of a liquid sheet. Exp. Fluids 51:483–91", "the reference's text, for Crossref");
        assert.equal(adds[0].ids.doi, "", "no DOI of its own");
        assert.isTrue(btn.hasAttribute("data-wv-refs-busy"), "the button shows the work");
        click(btn);
        assert.equal(adds.length, 1, "a second press meanwhile: nothing more");
        release();
        assert.ok(await wvT.waitFor(() => !btn.hasAttribute("data-wv-refs-busy"), 3000, 20), "done: the mark goes");
    });

    // Since cut 4 (MJT 2026-12-20 23:05) a reference without an identifier is added through Crossref, so only
    // a text too short to name a paper (under three words: wvAtLookupText) leaves nothing to apply.
    it("nothing applies to the selection (no copy, nothing to add by): the right-click is not swallowed -- the row alone and its own menu", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [refRow(list, ctx, 1, "[1] Z. Nobody, A book, 1999", null), refRow(list, ctx, 2, "[2] Y. Nobody, 2001", null)];
        click(rows[0]);
        click(rows[1], { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1]);
        assert.isFalse(wv._wvRmApplies(wv._wvRmSelected(list)), "no entry would apply");
        rightClick(rows[1]);
        const one = await menuUp("wv-row-menu");
        try {
            assert.isNull(doc.getElementById("wv-rm-menu"), "no empty menu for several");
            assert.deepEqual(selOf(list), [1], "the right-clicked row alone");
        }
        finally { await close(one, "wv-row-menu"); }
    });

    // MJT 2026-12-20 22:33: "the ⋯ goes, a click on the dot opens the reference menu, as on the paper ...
    // Right-click still opens the menu too".
    it("the dot opens the reference's menu, the ⋯'s, without touching the selection; a second click closes it; Enter opens it; Shift+click on it is the row's", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B), refRow(list, ctx, 3, "[3] Z. Nobody, A book, 1999", null)];
        assert.isNull(list.querySelector('.wv-refs-btn[data-wv-refs-act="more"]'), "no ⋯ on any row");
        click(rows[0]);
        assert.deepEqual(selOf(list), [0]);
        const dot = rows[1].querySelector(".wv-refs-mark");
        assert.deepEqual([dot.getAttribute("role"), dot.getAttribute("aria-haspopup")], ["button", "menu"]);
        click(dot);
        const m = await menuUp("wv-refs-menu");
        try {
            assert.ok(m.querySelector(".wv-refs-card"), "the reference's card, as the ⋯'s menu");
            assert.isNull(m.querySelector("menuitem[data-wv-refs-act='report']"), "no Report a Problem: the right-click's alone (DEC-43 Q2)");
            assert.deepEqual(selOf(list), [0], "the selection as it was");
            // The second click on the dot: the menu goes, no new one.
            click(dot);
            assert.ok(await wvT.waitFor(() => { const p = doc.getElementById("wv-refs-menu"); return !p || p.state === "closed" || null; }, 3000, 20), "a second click closes it");
        }
        finally { await close(m, "wv-refs-menu"); }
        // The keys: Enter on the focused dot (the list's own Enter is the row's, not the dot's).
        dot.focus();
        key(dot, "Enter");
        const k = await menuUp("wv-refs-menu");
        await close(k, "wv-refs-menu");
        assert.deepEqual(selOf(list), [0], "Enter on the dot: the selection as it was");
        // A reference you do not have: its dot opens the grey ring's card.
        click(rows[2].querySelector(".wv-refs-mark"));
        const g = await menuUp("wv-refs-menu");
        try { assert.ok(g.querySelector(".wv-refs-card"), "the grey ring's card"); }
        finally { await close(g, "wv-refs-menu"); }
        // Shift+click on a dot: a step of the selection, as anywhere on the row.
        click(rows[2].querySelector(".wv-refs-mark"), { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1, 2], "Shift+click on the dot extends the selection");
        assert.equal(dot.getAttribute("tabindex"), "-1", "not a Tab stop: one per list, as Zotero's tables");
    });

    // Master 2026-12-20 22:48: the dots out of the Tab order; "the focused row opens the same menu with the
    // ContextMenu key / Shift+F10".
    it("the keys' context menu on the focused row: the ContextMenu key and Shift+F10 open the right-click's menu; on several, the menu for several", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B)];
        for (const [k, mods] of [["ContextMenu", {}], ["F10", { shiftKey: true }]]) {
            click(rows[0]);
            rows[1].setAttribute("tabindex", "-1");
            rows[1].focus();
            key(rows[1], k, mods);
            const m = await menuUp("wv-row-menu");
            try {
                assert.ok(m.querySelector("menuitem[data-wv-refs-act='report']"), k + ": the right-click's menu, Report a Problem included");
                assert.deepEqual(selOf(list), [1], k + ": the row alone, as a right-click");
                // The native contextmenu the key may send right after: no second menu.
                rightClick(rows[1]);
                await wvT.sleep(150); // fixed-wait: a second opening would replace the menu now
                assert.strictEqual(doc.getElementById("wv-row-menu"), m, k + ": the same menu, not opened again");
            }
            finally { await close(m, "wv-row-menu"); }
            await wvT.sleep(650); // fixed-wait: past the key's guard against its own contextmenu
        }
        click(rows[0]);
        click(rows[1], { shiftKey: true });
        assert.deepEqual(selOf(list), [0, 1]);
        rows[1].focus();
        key(rows[1], "ContextMenu");
        const several = await menuUp("wv-rm-menu");
        await close(several, "wv-rm-menu");
        assert.deepEqual(selOf(list), [0, 1], "the menu for several; the selection kept");
    });

    it("Zotero's external viewer setting: PDFs set to open in another program give one Open entry, Zotero's words, no New Window", async function () {
        const PREF = "fileHandler.pdf";
        const had = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, "/usr/bin/wv-test-viewer");
        try {
            const list = section(true);
            const ctx = libCtx(A.id);
            const rows = [refRow(list, ctx, 1, "[1] A", A), refRow(list, ctx, 2, "[2] B", B)];
            stubOwn("_wvRmUsable", async (it) => ({ id: it.id, attachmentReaderType: "pdf" }));
            click(rows[0]);
            click(rows[1], { shiftKey: true });
            rightClick(rows[1]);
            const m = await menuUp("wv-rm-menu");
            try {
                const acts = Array.from(m.children).map((x) => x.localName === "menuseparator" ? "|" : x.getAttribute("data-wv-rm-act"));
                assert.deepEqual(acts.slice(0, 2), ["external", "|"], "one Open entry: " + acts.join(" "));
                const [msg] = /** @type {any} */ (Zotero).ftl.formatMessagesSync([{ id: "item-menu-viewAttachment", args: { attachmentType: "pdf", numAttachments: 2, openIn: "external" } }]);
                const want = msg.attributes.find((a) => a.name === "label").value;
                const ext = m.querySelector('[data-wv-rm-act="external"]');
                assert.equal(ext.getAttribute("label"), want, "Zotero's words: " + want);
                ext.doCommand();
                assert.ok(await wvT.waitFor(() => views.length || null, 3000, 20), "viewItems called");
                assert.equal(views[0].opts.forceAlternateWindowBehavior, false, "the default behaviour: Zotero opens them in the external viewer");
            }
            finally { await close(m, "wv-rm-menu"); }
        }
        finally {
            if (had === undefined || had === "") Zotero.Prefs.clear(PREF);
            else Zotero.Prefs.set(PREF, had);
        }
    });

    // CHANGED ON PURPOSE (refmulti140 cut 4, MJT 2026-12-20 23:05 "Where is the button to add to my library?"):
    // the reference that writes no identifier is no longer skipped -- it is counted in the Add and looked up on
    // Crossref (stubbed: no paper found, so "1 not found on Crossref" and nothing added for it).
    it("a mixed selection: \"Add 3 to “My Library”\" adds the two references that write a DOI, looks the one without up on Crossref, leaves the one you have", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [
            refRow(list, ctx, 1, "[1] X. Doe, Jets, J. Fluid Mech. 900 (2020) A1. https://doi.org/10.5555/wv-rm-1", null),
            refRow(list, ctx, 2, "[2] A", A),
            refRow(list, ctx, 3, "[3] Y. Roe, Drops, Phys. Rev. Fluids 5 (2020) 1. https://doi.org/10.5555/wv-rm-2", null),
            refRow(list, ctx, 4, "[4] Z. Nobody, A book without any identifier, 1999", null),
        ];
        click(rows[0]);
        key(rows[0], "a", ctrl());
        rightClick(rows[2]);
        const m = await menuUp("wv-rm-menu");
        let add;
        try {
            add = m.querySelector('[data-wv-rm-act="add"]');
            assert.ok(add, "the Add entry");
            const lib = /** @type {any} */ (Zotero.Libraries.get(MY));
            assert.include(add.getAttribute("label"), "3", "it counts the three: " + add.getAttribute("label"));
            assert.include(add.getAttribute("label"), lib.name, "it names the target");
            assert.ok(add.getAttribute("image"), "it has the Add icon");
            add.doCommand();
        }
        finally { await close(m, "wv-rm-menu"); }
        // added, already, failed, skipped, saving, not found on Crossref
        const panel = await wvT.waitFor(() => { const p = doc.getElementById("wv-am-panel"); const r = p && p.querySelector(".wv-am-report"); return r && /^2,0,0,0,0,1$/.test(r.getAttribute("data-wv-am-counts") || "") ? p : null; }, 10000, 50);
        assert.ok(panel, "the report: 2 added, 1 not found on Crossref -- " + (doc.querySelector("#wv-am-panel .wv-am-report") || {}).textContent);
        assert.deepEqual(crossref, ["[4] Z. Nobody, A book without any identifier, 1999"], "the one without an identifier asked of Crossref, it alone");
        assert.equal(lookups.length, 2, "two lookups");
        assert.deepEqual(lookups.map((x) => x.DOI).sort(), ["10.5555/wv-rm-1", "10.5555/wv-rm-2"]);
        assert.equal(panel.querySelectorAll(".wv-am-items > .wv-am-item").length, 3, "a line per paper");
        assert.equal(panel.querySelectorAll('.wv-am-items > .wv-am-item[data-state="nomatch"]').length, 1, "its line says so");
    });

    it("a batch meets a DOI already in the target: counted as already there, not looked up", async function () {
        await article("WV-TEST multi have", "10.5555/wv-rm-3");
        const list = section(true);
        const ctx = libCtx(A.id);
        const rows = [
            refRow(list, ctx, 1, "[1] Have, J. 1 (2020) 1. https://doi.org/10.5555/wv-rm-3", null),
            refRow(list, ctx, 2, "[2] New, J. 1 (2020) 2. https://doi.org/10.5555/wv-rm-4", null),
        ];
        click(rows[0]);
        click(rows[1], { shiftKey: true });
        const job = await wv._wvAmAddMany(win, [wv._wvRmInfo(rows[0]).add, wv._wvRmInfo(rows[1]).add]);
        assert.ok(job && job.parts && job.parts.length === 2);
        const c = wv._wvAmBatchCounts(job);
        assert.deepEqual([c.added, c.already, c.failed, c.skipped], [1, 1, 0, 0]);
        assert.deepEqual(lookups.map((x) => x.DOI), ["10.5555/wv-rm-4"], "only the new one looked up");
    });

    it("a batch with one already there and one failed: the headline is not \"Already in\"; each counted", async function () {
        await article("WV-TEST multi have 2", "10.5555/wv-rm-6");
        const job = await wv._wvAmAddMany(win, [
            { ids: { doi: "10.5555/wv-rm-6" }, hint: "Have" },
            { ids: { doi: "10.5555/wv-rm-fail" }, hint: "Fails" },
        ]);
        assert.ok(job && job.parts && job.parts.length === 2);
        const c = wv._wvAmBatchCounts(job);
        assert.deepEqual([c.added, c.already, c.failed, c.skipped], [0, 1, 1, 0]);
        assert.equal(job.state, "failed", "not \"duplicate\" (the headline \"Already in\")");
        const head = doc.querySelector("#wv-am-panel .wv-am-headtext");
        assert.ok(head, "the popup's headline");
        assert.ok(head.textContent.trim(), "drawn: " + head.textContent);
        assert.equal(doc.getElementById("wv-am-panel").getAttribute("data-wv-am-state"), "failed");
    });

    it("the reader pane's grey rows get the Add button too (the same row buttons on every pane); it adds that row", function () {
        const list = section(false);
        const withId = refRow(list, readerCtx(), 1, "[1] X. Doe, Jets (2020). https://doi.org/10.5555/wv-rm-7", null);
        const btn = withId.querySelector(".wv-refs-sec-btns > .wv-refs-btn");
        assert.equal(btn && btn.getAttribute("data-wv-refs-act"), "add", "Add first, as on the library pane");
        const adds = [];
        stubOwn("_wvAmAdd", async (_w, ids) => { adds.push(ids && ids.doi); return null; });
        click(btn);
        assert.deepEqual(adds, ["10.5555/wv-rm-7"]);
    });

    it("the row's Add button: on a reference you do not have that writes an identifier, first, with the entry's words; it adds that row only", async function () {
        const list = section(true);
        const ctx = libCtx(A.id);
        const withId = refRow(list, ctx, 1, "[1] X. Doe, Jets (2020). https://doi.org/10.5555/wv-rm-5", null);
        const noId = refRow(list, ctx, 2, "[2] Z. Nobody, A book, 1999", null);
        const mine = refRow(list, ctx, 3, "[3] A", A);
        const btn = withId.querySelector(".wv-refs-sec-btns > .wv-refs-btn");
        assert.equal(btn && btn.getAttribute("data-wv-refs-act"), "add", "Add is the first button");
        assert.deepEqual(Array.from(withId.querySelectorAll(".wv-refs-btn")).map((b) => b.getAttribute("data-wv-refs-act")), ["add", "web"]);
        assert.include(btn.getAttribute("title"), /** @type {any} */ (Zotero.Libraries.get(MY)).name, "the tooltip names the target: " + btn.getAttribute("title"));
        assert.ok(btn.querySelector("svg clipPath"), "the library icon cut for the +");
        assert.isNull(noId.querySelector('[data-wv-refs-act="add"]'), "no identifier: no Add button");
        assert.isNull(mine.querySelector('[data-wv-refs-act="add"]'), "a reference you have: no Add button");
        // With a selection of several, the button acts on its own row.
        click(withId);
        click(mine, { shiftKey: true });
        const adds = [];
        stubOwn("_wvAmAdd", async (_w, ids, hint) => { adds.push([ids && ids.doi, hint]); return null; });
        click(btn);
        assert.deepEqual(adds.map((a) => a[0]), ["10.5555/wv-rm-5"], "this row's paper only");
        assert.deepEqual(selOf(list), [0, 1, 2], "the selection untouched");
    });

    it("the Add icon: the library's drawn with Zotero's + (a data: SVG that loads), new-collection.svg for a collection", async function () {
        const url = wv._wvAmEntryImage(win);
        assert.match(url, /^data:image\/svg\+xml,/, "My Library selected: the library + icon");
        const svg = decodeURIComponent(url.slice("data:image/svg+xml,".length));
        assert.include(svg, "context-fill", "one colour, the menu's");
        assert.notMatch(svg, /href=|url\((?!#)/, "no external reference");
        const img = doc.createElementNS("http://www.w3.org/1999/xhtml", "img");
        img.src = url;
        doc.documentElement.appendChild(img);
        built.push(img);
        assert.ok(await wvT.waitFor(() => img.complete && img.naturalWidth > 0 || null, 3000, 20), "it loads: " + img.naturalWidth);
        assert.equal(img.naturalWidth, 16);
        const coll = /** @type {any} */ (new Zotero.Collection());
        coll.libraryID = MY;
        coll.name = "WV-TEST multi target";
        await coll.saveTx();
        try {
            await win.ZoteroPane.collectionsView.selectCollection(coll.id);
            await wvT.waitFor(() => (wv._wvAmEntryImage(win) === "chrome://zotero/skin/16/universal/new-collection.svg") || null, 3000, 20);
            assert.equal(wv._wvAmEntryImage(win), "chrome://zotero/skin/16/universal/new-collection.svg", "a collection: Zotero's own new-collection.svg");
        }
        finally {
            await win.ZoteroPane.collectionsView.selectLibrary(MY);
            await coll.eraseTx();
        }
    });

    it("Cited by on the library pane: the same gestures; Enter opens the selected citing works through one viewItems", async function () {
        const list = section(true, "c" + A.id);
        list.className = "wv-cb-list";
        const ctx = libCtx(A.id);
        const draw = { doc, item: A, ctx, split: false, icons: null };
        const rows = [B, C].map((it, i) => wv._wvCbSecRow(list, { ids: [it.id], att: 4000 + i, src: "", year: 2006, ct: "" }, draw));
        assert.ok(rows[0] && rows[1], "fixture: the rows");
        click(rows[0]);
        click(rows[1], ctrl());
        assert.deepEqual(selOf(list), [0, 1]);
        key(doc.activeElement, "Enter");
        assert.ok(await wvT.waitFor(() => views.length || null, 3000, 20), "viewItems called");
        assert.deepEqual(views[0].items.map((i) => i.id), [B.id, C.id]);
    });

    it("one section holds the selection: a click in Cited by clears the References'", function () {
        const refs = section(true, "r1");
        const cb = section(true, "c1");
        const ctx = libCtx(A.id);
        const r0 = refRow(refs, ctx, 1, "[1] A", A);
        const r1 = refRow(refs, ctx, 2, "[2] B", B);
        click(r0);
        click(r1, ctrl());
        const row = wv._wvCbSecRow(cb, { ids: [C.id], att: 4100, src: "", year: 2006, ct: "" }, { doc, item: A, ctx, split: false, icons: null });
        click(row);
        assert.deepEqual(selOf(refs), [], "the References' selection cleared");
        assert.deepEqual(selOf(cb), [0]);
    });

    it("kept across a redraw of the same item's list; dropped for another item", function () {
        const list = section(true, "r7");
        const ctx = libCtx(A.id);
        const r0 = refRow(list, ctx, 1, "[1] A", A);
        refRow(list, ctx, 2, "[2] B", B);
        click(r0);
        key(r0, "a", ctrl());
        const host = list.parentElement;
        list.remove();
        const again = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        host.appendChild(again);
        wv._wvRmListInit(again, "r7");
        refRow(again, ctx, 1, "[1] A", A);
        refRow(again, ctx, 2, "[2] B", B);
        assert.deepEqual(selOf(again), [0, 1], "the same item: kept");
        again.remove();
        const other = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        host.appendChild(other);
        wv._wvRmListInit(other, "r8");
        refRow(other, ctx, 1, "[1] A", A);
        assert.deepEqual(selOf(other), [], "another item: dropped");
    });

    it("a reader's pane keeps its click: Ctrl / Shift+click select nothing there", function () {
        const list = section(false);
        stubOwn("_wvRefsShowEntry", () => true);
        const r0 = refRow(list, readerCtx(), 1, "[1] A", A);
        const r1 = refRow(list, readerCtx(), 2, "[2] B", B);
        click(r0);
        click(r1, { shiftKey: true });
        click(r0, ctrl());
        assert.deepEqual(selOf(list), [], "nothing selected on a reader's pane");
        assert.notEqual(list.getAttribute("aria-multiselectable"), "true");
    });

    // Pictures for the hand-over (design skill §5.1), only with WV_TEST_OUT, as
    // <WV_TEST_OUT>/refmulti-shots/<what>-<light|dark>-z<major>.png: a multi-selection of the References rows
    // (the section's own CSS, 380 px wide), the batch Add popup (its box copied onto a panel-coloured block, as
    // add-missing.spec.js: a popup is its own widget, out of the window's drawSnapshot), and the Add icon at 16 px
    // enlarged 8x without smoothing. The multi menu cannot be drawn: its entries are measured into
    // menu-<tone>-z<major>.json (label, icon, box) instead.
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "refmulti-shots") : ""; }
        catch (e) { return ""; }
    };
    async function savePng(canvas, name) {
        const bin = atob(canvas.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(shotDir(), name + "-z" + major() + ".png"), bytes);
    }
    async function shotEl(el, name, margin) {
        await wvT.sleep(250); // fixed-wait: layout and the theme's repaint
        const r = el.getBoundingClientRect();
        const m = margin || 12;
        const rect = new win.DOMRect(Math.max(0, r.left - m), Math.max(0, r.top - m), r.width + 2 * m, r.height + 2 * m);
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(rect, 1, "white");
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        await savePng(c, name);
    }

    it("pictures: the selection, the batch popup, the Add icon; the multi menu measured (only with WV_TEST_OUT)", async function () {
        if (!shotDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                // The rows.
                const pane = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                pane.setAttribute("style", "position: fixed; top: 60px; left: 40px; width: 380px; z-index: 2147483647; padding: 8px; background: var(--material-sidepane, Field); color: var(--fill-primary, FieldText); font: message-box;");
                doc.documentElement.appendChild(pane);
                built.push(pane);
                wv._wvRefsSecInit({ body: pane, doc, refresh: () => {} });
                const sec = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                sec.className = "wv-refs-sec";
                pane.appendChild(sec);
                const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                list.className = "wv-refs-sec-list";
                sec.appendChild(list);
                wv._wvLfListKeys(list, list);
                wv._wvRmListInit(list, "shot-" + tone);
                const ctx = libCtx(A.id);
                const rows = [
                    refRow(list, ctx, 1, "[1] M. Schurig, Bubble entrapment by an impacting drop, J. Fluid Mech. 600 (2006) 1-20.", A),
                    refRow(list, ctx, 2, "[2] S. T. Thoroddsen, The making of a splash, J. Fluid Mech. 690 (2012) 1-4.", B),
                    refRow(list, ctx, 3, "[3] X. Doe, Jets from collapsing cavities, J. Fluid Mech. 900 (2020) A1. https://doi.org/10.5555/wv-rm-shot", null),
                    refRow(list, ctx, 4, "[4] Z. Nobody, A book without any identifier, Springer, 1999.", null),
                    refRow(list, ctx, 5, "[5] C. Josserand, Drop impact on a solid surface, Annu. Rev. Fluid Mech. 48 (2016) 365-391.", C),
                ];
                click(rows[0]);
                click(rows[2], { shiftKey: true });
                click(rows[4], ctrl());
                assert.deepEqual(selOf(list), [0, 1, 2, 4]);
                await shotEl(pane, "selection-" + tone);
                // The menu, measured.
                rightClick(rows[1]);
                const m = await menuUp("wv-rm-menu");
                try {
                    await wvT.sleep(150); // fixed-wait: the entries' icons load
                    const entries = Array.from(m.children).map((x) => {
                        const r = x.getBoundingClientRect();
                        const img = x.querySelector("img, .menu-icon");
                        return { tag: x.localName, act: x.getAttribute("data-wv-rm-act"), label: x.getAttribute("label"), image: (x.getAttribute("image") || "").slice(0, 60),
                            cls: x.className, box: [Math.round(r.width), Math.round(r.height)], icon: img ? [img.naturalWidth || 0, Math.round(img.getBoundingClientRect().width)] : null };
                    });
                    await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
                    await IOUtils.writeUTF8(PathUtils.join(shotDir(), "menu-" + tone + "-z" + major() + ".json"), JSON.stringify(entries, null, 1));
                }
                finally { await close(m, "wv-rm-menu"); }
                pane.remove();
                // The batch popup.
                const job = await wv._wvAmAddMany(win, [
                    { ids: { doi: "10.5555/wv-rm-shot-a-" + tone }, hint: "Jets from collapsing cavities" },
                    { ids: { doi: "10.5555/wv-rm-shot-b-" + tone }, hint: "Drops on a pool" },
                    { ids: null, hint: "A book without any identifier" },
                ]);
                assert.ok(job && job.parts.length === 2);
                const p = doc.getElementById("wv-am-panel");
                const box = p.querySelector(".wv-am-box").cloneNode(true);
                p.hidePopup();
                if (doc.getElementById("wv-am-panel")) doc.getElementById("wv-am-panel").remove();
                const host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                host.id = "wv-am-panel";
                host.setAttribute("style", "position: fixed; top: 60px; right: 24px; z-index: 2147483647; background: var(--arrowpanel-background, Field); color: var(--arrowpanel-color, FieldText); border: 1px solid var(--arrowpanel-border-color, ThreeDShadow); border-radius: 8px;");
                host.appendChild(box);
                doc.documentElement.appendChild(host);
                built.push(host);
                await shotEl(host, "batch-" + tone, 16);
                host.remove();
                // The Add icon at 16 px, enlarged 8x (the library's; then a collection's, Zotero's own file).
                const strip = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                strip.setAttribute("style", "position: fixed; top: 60px; left: 40px; z-index: 2147483647; padding: 8px; display: flex; gap: 8px; background: var(--material-sidepane, Field); color: var(--fill-primary, FieldText);");
                for (const u of [wv._wvAmEntryImage(win), "chrome://zotero/skin/16/universal/new-collection.svg", "chrome://zotero/skin/16/universal/library.svg"]) {
                    const im = doc.createElementNS("http://www.w3.org/1999/xhtml", "img");
                    im.setAttribute("src", u);
                    im.setAttribute("style", "width: 16px; height: 16px; -moz-context-properties: fill; fill: currentColor;");
                    strip.appendChild(im);
                }
                doc.documentElement.appendChild(strip);
                built.push(strip);
                await wvT.sleep(250); // fixed-wait: the icons load
                const r = strip.getBoundingClientRect();
                const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 1, "white");
                const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width * 8;
                c.height = bmp.height * 8;
                const g = c.getContext("2d");
                g.imageSmoothingEnabled = false;
                g.drawImage(bmp, 0, 0, c.width, c.height);
                await savePng(c, "addicon-x8-" + tone);
                strip.remove();
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
    });

    // What the cover hides at the narrowest pane (master 2026-12-20 22:48: "as long as the cover never hides
    // the row's title start; say in the report what it hides at the narrowest width"): rows 320 px wide
    // (Zotero's $min-width-item-pane), the buttons shown, their cover and its fade measured against the
    // text's first line. The start of the line -- the number and the first words -- stays in view: the
    // cover takes at most the last 40 % of the first line. With WV_TEST_OUT the numbers go to
    // refmulti-shots/cover-z<major>.json for the report.
    it("at the narrowest pane the cover leaves the first line's start in view (at most its last 40 %)", async function () {
        const pane = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        pane.setAttribute("style", "position: fixed; top: 60px; left: 40px; width: 320px; box-sizing: border-box; z-index: 2147483647; padding: 8px; background: var(--material-sidepane, Field); color: var(--fill-primary, FieldText); font: message-box;");
        doc.documentElement.appendChild(pane);
        built.push(pane);
        wv._wvRefsSecInit({ body: pane, doc, refresh: () => {} });
        const sec = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        sec.className = "wv-refs-sec";
        pane.appendChild(sec);
        const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        list.className = "wv-refs-sec-list";
        sec.appendChild(list);
        const ctx = libCtx(A.id);
        const rows = [
            refRow(list, ctx, 1, "[1] M. Schurig, Bubble entrapment by an impacting drop, J. Fluid Mech. 600 (2006) 1-20.", A),
            refRow(list, ctx, 2, "[2] X. Doe, Jets from collapsing cavities, J. Fluid Mech. 900 (2020) A1. https://doi.org/10.5555/wv-rm-cover", null),
            refRow(list, ctx, 3, "[3] Z. Nobody, A book without any identifier, Springer, 1999.", null),
        ];
        const out = [];
        for (const row of rows) {
            row.setAttribute("data-wv-refs-sel", "");
            try {
                const btns = row.querySelector(".wv-refs-sec-btns"), tx = row.querySelector(".wv-refs-sec-text");
                const acts = Array.from(btns.querySelectorAll(".wv-refs-btn")).map((b) => b.getAttribute("data-wv-refs-act"));
                const b = btns.getBoundingClientRect();
                const fade = parseFloat(win.getComputedStyle(btns, "::before").width) || 0;
                // The first line's box: the text's rects on its first line.
                const rg = doc.createRange();
                rg.selectNodeContents(tx);
                const rects = Array.from(rg.getClientRects()).filter((r) => r.width > 0.5);
                const top = Math.min(...rects.map((r) => r.top));
                const first = rects.filter((r) => Math.abs(r.top - top) < 3);
                const left = Math.min(...first.map((r) => r.left)), right = Math.max(...first.map((r) => r.right));
                const coverFrom = b.left - fade;
                const hidden = Math.max(0, right - coverFrom);
                const m = { acts, line: Math.round(right - left), buttons: Math.round(b.width), fade: Math.round(fade), hidden: Math.round(hidden), share: Math.round((hidden / (right - left)) * 100) };
                out.push(m);
                assert.isAtMost(hidden, 0.4 * (right - left), "row " + JSON.stringify(m) + ": the cover takes at most the last 40 % of the first line");
                const lab = tx.querySelector(".wv-refs-sec-label");
                if (lab) assert.isBelow(lab.getBoundingClientRect().right, coverFrom, "the number in view");
            }
            finally { row.removeAttribute("data-wv-refs-sel"); }
        }
        if (shotDir()) {
            await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
            await IOUtils.writeUTF8(PathUtils.join(shotDir(), "cover-z" + major() + ".json"), JSON.stringify(out, null, 1));
        }
        pane.remove();
    });

    // Cut 3's pictures (MJT 2026-12-20 22:29-22:33): the rows at the item pane's narrowest width (Zotero's
    // $min-width-item-pane, 320 px, scss/abstracts/_variables.scss), the buttons OVER the text on their cover --
    // a selected row, one under the pointer, one whose dot holds the keyboard focus -- then the same rows with
    // the buttons gone, to compare the lines (over-<tone> / over-nobtns-<tone>).
    it("pictures: the buttons over the text and the dot as a button, at the narrowest pane (only with WV_TEST_OUT)", async function () {
        if (!shotDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                const pane = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                pane.setAttribute("style", "position: fixed; top: 60px; left: 40px; width: 320px; box-sizing: border-box; z-index: 2147483647; padding: 8px; background: var(--material-sidepane, Field); color: var(--fill-primary, FieldText); font: message-box;");
                doc.documentElement.appendChild(pane);
                built.push(pane);
                wv._wvRefsSecInit({ body: pane, doc, refresh: () => {} });
                const sec = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                sec.className = "wv-refs-sec";
                pane.appendChild(sec);
                const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                list.className = "wv-refs-sec-list";
                sec.appendChild(list);
                wv._wvLfListKeys(list, list);
                wv._wvRmListInit(list, "over-" + tone);
                const ctx = libCtx(A.id);
                const rows = [
                    refRow(list, ctx, 1, "[1] M. Schurig, Bubble entrapment by an impacting drop, J. Fluid Mech. 600 (2006) 1-20.", A),
                    refRow(list, ctx, 2, "[2] X. Doe, Jets from collapsing cavities, J. Fluid Mech. 900 (2020) A1. https://doi.org/10.5555/wv-rm-over", null),
                    refRow(list, ctx, 3, "[3] C. Josserand, Drop impact on a solid surface, Annu. Rev. Fluid Mech. 48 (2016) 365-391.", C),
                    refRow(list, ctx, 4, "[4] Z. Nobody, A book without any identifier, Springer, 1999.", null),
                ];
                click(rows[0]);
                InspectorUtils.addPseudoClassLock(rows[1], ":hover");
                const dot = rows[2].querySelector(".wv-refs-mark");
                dot.focus({ focusVisible: true });
                try {
                    await shotEl(pane, "over-" + tone);
                    for (const b of pane.querySelectorAll(".wv-refs-sec-btns")) b.style.display = "none";
                    await shotEl(pane, "over-nobtns-" + tone);
                }
                finally {
                    InspectorUtils.removePseudoClassLock(rows[1], ":hover");
                    try { dot.blur(); } catch (e) {}
                }
                pane.remove();
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
    });
});
