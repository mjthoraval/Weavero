/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// A researcher page's Publications as a table, ppcols140 part 7 (MJT 2026-12-20 15:33: "I would probably make columns
// so that the papers can be sorted more easily"; 15:34 "Zotero-style table (Recommended)"): Zotero's VirtualizedTable,
// one line per paper, columns mark / Year / Title (+ icon) / Authors / Journal / Cited; a click on a title sorts,
// again reverses; the column menu shows and hides columns; all kept in weavero.people.workColumns; the Sort chip and
// "N more" gone (every work a row, the table scrolls inside past 20 rows); the search and the funnel still filter;
// a click selects and fills the item pane, the keys move, Escape clears, a double-click / Enter / middle-click opens,
// a right-click opens the References menu; a Latest works row selects its row even past the rows in view.

describe("Weavero — Researchers: the Publications are a Zotero-style table", function () {
    this.timeout(120000);
    let wv, win, rec, opens, menus;
    const made = [];
    const N = 25;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "").trim();
    const host = () => q("[data-wv-pp-works='openalex'] .wv-pp-wtable");
    const vt = () => { const h = host(); return h ? h.querySelector(".virtualized-table") : null; };
    const probe = () => wv._wvPeopleWtProbe(win);
    const ids = () => (probe() || { ids: [] }).ids;
    const pref = () => { try { return JSON.parse(String(Zotero.Prefs.get("weavero.people.workColumns") || "{}")); } catch (e) { return {}; } };
    const headCell = (k) => { const h = host(); const l = h && h.querySelector(".virtualized-table-header .label." + k); return l ? l.closest(".cell") : null; };
    const rowOf = (id) => { const h = host(); return h ? h.querySelector(".row[data-wv-pp-work='" + id + "']") : null; };
    const mouse = (el, type, o) => el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {})));
    /** A click on a column's title, as VirtualizedTable hears it: a press (its Draggable) then a release, on the title's
     *  words -- the cell's first child is the border's resize handle, a Draggable of its own. */
    const clickHead = async (k) => {
        const c = headCell(k);
        assert.isOk(c, "the column " + k + "'s title");
        const label = c.querySelector(".label." + k) || c;
        mouse(label, "mousedown");
        mouse(label, "mouseup");
        mouse(label, "click");
        await wvT.sleep(60);   // fixed-wait: React draws the sorted rows.
    };
    const key = async (k, o) => { await wvT.waitFor(() => vt(), 8000, 20); vt().focus(); vt().dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o || {}))); await wvT.sleep(40); };   // fixed-wait: React.
    const ipText = () => txt(q("[data-wv-pp-sec='works'] .wv-pp-ip"));
    const Wid = (i) => "W8812" + String(1000 + i);
    // Titles in an order of their own (not the years'); years from 2026 down.
    const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXY";
    const titleOf = (i) => "WV-TEST " + LETTERS[(i * 7) % N] + " paper " + i;

    const plainTip = (el) => (el ? String(el.getAttribute("title") || "").replace(/[\u2068\u2069]/g, "") : null);

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe",
            "_wvPeopleWtSortSet", "_wvPeopleWtColMenu", "_wvPeopleWorkOpen", "_wvPeopleWorkMenu", "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { Zotero.Prefs.clear("weavero.people.workColumns"); } catch (e) {}
        // psplit140: the page's Publications pinned below the cards; this spec is about the table, so it gets most of
        // the test window's height (1000 x 600): 80 % (the default is half).
        Zotero.Prefs.set("weavero.people.psplit", 800);
        // Two of the works in My Library (the runner's own), by their DOI: works 3 and 23 (row 23 is past the 20 in view).
        for (const i of [3, 23]) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", titleOf(i));
            it.setField("DOI", "10.5555/wv-wt-" + i);
            it.setField("date", String(2027 - i));
            it.setCreators([{ creatorType: "author", lastName: "Tabula", firstName: "Rosa" }]);
            await it.saveTx();
            made.push(it);
        }
        // The publications are matched through the References' index (people.ts _wvPeopleWorksInLib): built by an
        // earlier spec, it takes the two new items in through its notifier's queue (refs.ts _wvRefsFlushSoon), flushed
        // here so the first draw already has them; alone the spec built it with them in.
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Tabula", "Rosa");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [];
        for (let i = 1; i <= N; i++) {
            works.push({ id: Wid(i), doi: "10.5555/wv-wt-" + i, title: titleOf(i), year: 2027 - i, venue: i % 5 === 0 ? "" : "Journal " + LETTERS[N - i],
                authors: ["Rosa Tabula", i % 2 ? "Ana Bee" : "Zed Cee"], nAuthors: i % 3 === 0 ? 5 : 2, type: "journalArticle", volume: String(i), issue: "", pages: "A" + i,
                cited: i === 7 ? undefined : (i * 37) % 101 });
        }
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:00:00.000Z", raw: {}, works, worksCount: N });
        wv._wvPeopleWorkOpen = (_w, r, e) => { opens.push([r.w.id, e && e.type, e && e.button]); };
        wv._wvPeopleWorkMenu = (_w, row) => { menus.push(row.getAttribute("data-wv-pp-work")); };
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (probe() && probe().tree && ids().length === N && qa("[data-wv-pp-works='openalex'] .row[data-wv-pp-work]").length ? true : null), 20000, 50),
            "the page with its table of " + N + " publications");
        // The library index the two new items schedule draws the page again when it ends: settled first, and work 3
        // matched (after other specs the index's rebuild came after the first draw).
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 20000, 50), "the library index settled");
        assert.isOk(await wvT.waitFor(() => (rowOf(Wid(3)) && rowOf(Wid(3)).getAttribute("data-in") === "true" && ids().length === N ? true : null), 20000, 50), "work 3 matched in My Library");
    });

    after(async function () {
        try { delete wv._wvPeopleWorkOpen; delete wv._wvPeopleWorkMenu; } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { Zotero.Prefs.clear("weavero.people.workColumns"); } catch (e) {}
        try { Zotero.Prefs.clear("weavero.people.psplit"); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("Zotero's table: the columns mark, Year, Title, Authors, Journal, Cited; one line per paper; every work a row, the table scrolling inside past 20", async function () {
        const h = host();
        assert.isOk(h.querySelector(".virtualized-table-header"), "Zotero's column titles");
        // The mark first (pubcircle140, MJT 2026-12-22 12:40: "I am use to seeing the circle on the left"), then
        // ptable140 cut 3 (MJT 2026-12-20 22:54): the items list's columns, names and order (itemTreeColumns.jsx), Cited
        // at the end where Zotero puts its Attachments and Notes; Volume, Pages, Issue hidden.
        const KEYS = ["lib", "title", "authors", "year", "venue", "volume", "pages", "issue", "attach", "annots", "cited"];
        const order = Array.from(h.querySelectorAll(".virtualized-table-header .label")).map((l) => KEYS.find((k) => l.classList.contains(k)));
        assert.deepEqual(order, ["lib", "title", "authors", "year", "venue", "attach", "annots", "cited"], "the mark, then Zotero's order");
        assert.deepEqual(["title", "authors", "year", "venue", "cited"].map((k) => txt(h.querySelector(".virtualized-table-header .label." + k))),
            ["Title", "Creator", "Year", "Publication", "Cited"]);
        assert.strictEqual(plainTip(h.querySelector(".virtualized-table-header .label.cited > [title]")), "Cited\nFrom: OpenAlex", "whose count: in the tooltip");
        const stop = h.querySelector(".virtualized-table-header .label.cited > [title]");
        stop.focus();
        assert.strictEqual(stop.ownerDocument.activeElement, stop, "the keyboard reaches it");
        stop.blur();
        const libHead = h.querySelector(".virtualized-table-header .label.lib");
        assert.strictEqual(libHead.getAttribute("title"), "In Your Libraries", "the mark's column: a ring for its title, its name on hover");
        assert.isOk(libHead.querySelector(".wv-pp-wthmark"), "the ring");
        assert.isNull(q("[data-wv-pp-wsort]"), "no Sort chip: the titles sort");
        assert.isNull(q("[data-wv-pp-wmore]"), "no N more: every work is a row");
        assert.strictEqual(ids().length, N, "every work in the table's rows");
        const drawn = qa("[data-wv-pp-works='openalex'] .row[data-wv-pp-work]");
        assert.isBelow(drawn.length, N, "the virtual list draws the rows in view only");
        const rh = drawn[0].getBoundingClientRect().height;
        const tb = h.getBoundingClientRect().height;
        // psplit140 (MJT 2026-12-20 21:48): in the view mode the table fills the Publications' part of the page (the
        // split below the cards), at least its column titles and 3 rows; then it scrolls inside.
        const sec = h.closest("[data-wv-pp-sec='works']");
        if (sec && sec.closest(".wv-pp-main[data-wv-pp-psplit]")) {
            const pad = parseFloat(win.getComputedStyle(sec).paddingBottom) || 0;
            const grid = h.closest(".wv-pp-wgrid");
            assert.approximately(grid.getBoundingClientRect().bottom, sec.getBoundingClientRect().bottom - pad, 1.5, "the list down to its part's end");
            assert.isAtMost(h.getBoundingClientRect().bottom, sec.getBoundingClientRect().bottom - pad + 1.5, "the table in its part");
            assert.isAtLeast(tb, 3 * rh + 24, "its titles and 3 rows at least: " + tb);
        }
        else {
            assert.isAtMost(tb, 22 * rh + 40, "at most 20 rows tall, then it scrolls inside: " + tb + " px for rows of " + rh);
            assert.isAtLeast(tb, 18 * rh, "20 rows tall: " + tb);
        }
        const body = h.querySelector(".virtualized-table-body");
        assert.isAbove(body.scrollHeight, body.clientHeight + rh, "the rest scrolls inside the table");
        // One line: the title cell is one line high, cut with "…".
        const first = rowOf(Wid(1));
        const t = first.querySelector(".wv-pp-wtitle");
        assert.strictEqual(win.getComputedStyle(t).whiteSpace, "nowrap");
        assert.isAtMost(first.getBoundingClientRect().height, rh + 0.5, "one line per paper");
        // Each cell where it belongs.
        const cell = (row, k) => row.querySelector(".cell[data-wv-pp-col='" + k + "']");
        assert.isOk(cell(first, "lib").querySelector(".wv-pp-wmark svg"), "the References' mark");
        assert.strictEqual(txt(cell(first, "year")), "2026");
        assert.strictEqual(txt(cell(first, "title")), titleOf(1));
        assert.isOk(cell(first, "title").querySelector(".icon-item-type[data-item-type]"), "the item type's icon in the title's cell");
        // The Creator column in Zotero's firstCreator format: two authors "A and B"; three or more "A et al."; a work in
        // your libraries, its item's own (work 3's item has one author: "Tabula", where OpenAlex counts five).
        assert.strictEqual(txt(cell(first, "authors")), "Tabula and Bee");
        assert.strictEqual(txt(cell(rowOf(Wid(6)), "authors")), "Tabula et al.");
        assert.strictEqual(txt(cell(rowOf(Wid(3)), "authors")), "Tabula", "its item's firstCreator");
        assert.strictEqual(txt(cell(first, "venue")), "Journal Y", "the publication alone, as the items list's");
        assert.strictEqual(cell(first, "venue").querySelector(".wv-pp-wvenue").getAttribute("data-wv-pp-cite"), "Journal Y 1, A1");
        assert.isNull(cell(first, "volume"), "Volume hidden at first");
        // Every cell in the row's ink, as the items list's.
        for (const k of ["authors", "venue", "year"]) assert.strictEqual(win.getComputedStyle(cell(first, k).firstElementChild).color, win.getComputedStyle(first).color, k + " in the row's ink");
        assert.strictEqual(txt(cell(first, "cited")), String(37));
        // The counts on the row's line, as the year (the old list's count sat at the row's top, smaller).
        const mid = (el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2; };
        const yr = cell(first, "year").querySelector(".wv-pp-wyear"), ct = cell(first, "cited").querySelector(".wv-pp-wcited");
        assert.approximately(mid(ct), mid(yr), 1.5, "Cited centred on the row as Year");
        assert.strictEqual(win.getComputedStyle(ct).fontSize, win.getComputedStyle(yr).fontSize, "the same size as Year");
        assert.strictEqual(rowOf(Wid(3)).getAttribute("data-in"), "true", "work 3 is in My Library");
        assert.strictEqual(rowOf(Wid(1)).getAttribute("data-in"), "false", "work 1 is not: a row all the same");
    });

    it("a click on a title sorts, again reverses, kept in weavero.people.workColumns; Year and Cited start with the newest / the most", async function () {
        const years = () => ids().map((id) => 2027 - Number(id.slice(-3)));
        assert.deepEqual(ids().slice(0, 3), [Wid(1), Wid(2), Wid(3)], "newest first by default");
        await clickHead("title");
        const want = Array.from({ length: N }, (_, k) => k + 1).sort((a, b) => titleOf(a).localeCompare(titleOf(b))).map(Wid);
        assert.deepEqual(ids(), want, "A to Z");
        assert.strictEqual(pref().title && pref().title.sortDirection, 1, "kept");
        const arrow = headCell("title").querySelector(".sort-indicator");
        assert.isOk(arrow && arrow.classList.contains("ascending"), "the arrow shows it");
        await clickHead("title");
        assert.deepEqual(ids(), want.slice().reverse(), "again: Z to A");
        assert.strictEqual(pref().title.sortDirection, -1);
        await clickHead("year");
        assert.deepEqual(years().slice(0, 3), [2026, 2025, 2024], "Year's first click: the newest first");
        await clickHead("cited");
        const cites = ids().map((id) => { const i = Number(id.slice(-3)); return i === 7 ? null : (i * 37) % 101; });
        assert.isAtLeast(cites[0], cites[1], "Cited's first click: the most first");
        assert.strictEqual(cites[N - 1], null, "a work with no count last");
        // Kept for the next page drawn.
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (host() && host().isConnected && ids().length === N ? true : null), 8000, 50));
        assert.strictEqual(pref().cited && pref().cited.sortDirection, -1, "the sort kept");
        assert.deepEqual(ids().map((id) => { const i = Number(id.slice(-3)); return i === 7 ? null : (i * 37) % 101; }), cites, "the same order after a redraw");
        wv._wvPeopleWtSortSet(win, "year", -1);
        assert.deepEqual(ids().slice(0, 2), [Wid(1), Wid(2)], "back to newest first");
    });

    it("the column menu: a checkmark per column, Title always; a column hidden is kept; Restore Default Columns", async function () {
        const pop = wv._wvPeopleWtColMenu(win, null, 20, 20);
        assert.isOk(pop, "the menu");
        const items = Array.from(pop.querySelectorAll("menuitem[data-wv-pp-wcolmenu]"));
        const MENU = ["lib", "title", "authors", "year", "venue", "volume", "pages", "issue", "attach", "annots", "cited"];
        assert.deepEqual(items.map((m) => m.getAttribute("data-wv-pp-wcolmenu")), MENU.concat("reset"));
        const shown = (k) => items[MENU.indexOf(k)].getAttribute("checked") === "true";
        assert.isTrue(["lib", "title", "authors", "year", "venue", "attach", "annots", "cited"].every(shown), "the default columns shown");
        assert.isTrue(["volume", "pages", "issue"].every((k) => !shown(k)), "Volume, Pages, Issue hidden at first, as in the items list");
        assert.strictEqual(items[MENU.indexOf("title")].getAttribute("disabled"), "true", "Title always shows");
        // A menu's words are its .label (Fluent sets the attribute; a plain value leaves the entries empty: review
        // 2026-12-20 17:43, test/menus-l10n.spec.js's rule).
        assert.isOk(await wvT.waitFor(() => (items[9].getAttribute("label") ? true : null), 4000, 40), "the entries labelled");
        assert.deepEqual(items.slice(0, 11).map((m) => m.getAttribute("label")), ["In Your Libraries", "Title", "Creator", "Year", "Publication", "Volume", "Pages", "Issue", "Attachments", "Annotations", "Cited"]);
        assert.strictEqual(items[0].getAttribute("data-l10n-id"), "weavero-people-wcol-menu");
        // Volume shown from the menu: its cells drawn, kept as the user's choice.
        items[MENU.indexOf("volume")].doCommand();
        assert.isOk(await wvT.waitFor(() => (host().querySelector(".virtualized-table-header .label.volume") ? true : null), 4000, 40), "Volume shown");
        assert.strictEqual(txt(rowOf(Wid(1)).querySelector(".cell[data-wv-pp-col='volume']")), "1");
        assert.strictEqual(pref().volume && pref().volume.shown, true, "kept");
        assert.strictEqual(pref().v, 3, "the pref's form");
        try { pop.hidePopup(); } catch (e) {}
        const popA = wv._wvPeopleWtColMenu(win, null, 20, 20);
        popA.querySelector("menuitem[data-wv-pp-wcolmenu='authors']").doCommand();
        try { popA.hidePopup(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => (host().querySelector(".virtualized-table-header .label.authors") ? null : true), 4000, 40), "Creator hidden");
        assert.isNull(rowOf(Wid(1)).querySelector(".cell[data-wv-pp-col='authors']"), "its cells gone");
        assert.strictEqual(pref().authors && pref().authors.shown, false, "kept");
        const pop2 = wv._wvPeopleWtColMenu(win, null, 20, 20);
        pop2.querySelector("menuitem[data-wv-pp-wcolmenu='reset']").doCommand();
        try { pop2.hidePopup(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => (host().querySelector(".virtualized-table-header .label.authors") ? true : null), 4000, 40), "Restore Default Columns: Creator back");
        assert.isOk(await wvT.waitFor(() => (host().querySelector(".virtualized-table-header .label.volume") ? null : true), 4000, 40), "and Volume hidden again");
    });

    it("an order stored before this version gives way once to the default (the mark first); widths, sort and columns shown stay", async function () {
        // ptable140 cut 3's order (the mark before Cited) as VirtualizedTable stored it, form 2.
        Zotero.Prefs.set("weavero.people.workColumns", JSON.stringify({ v: 2, title: { ordinal: 0, width: 333 }, authors: { ordinal: 1, shown: false },
            year: { ordinal: 2, sortDirection: -1 }, venue: { ordinal: 3 }, lib: { ordinal: 7 }, cited: { ordinal: 8 } }));
        wv._wvPeopleTabRender(win);
        const KEYS = ["lib", "title", "authors", "year", "venue", "volume", "pages", "issue", "attach", "annots", "cited"];
        const order = () => { const h = host(); return h ? Array.from(h.querySelectorAll(".virtualized-table-header .label")).map((l) => KEYS.find((k) => l.classList.contains(k))) : []; };
        try {
            assert.isOk(await wvT.waitFor(() => (order().join() === "lib,title,year,venue,attach,annots,cited" ? true : null), 8000, 50), "the default order, Creator still hidden: " + order().join());
            assert.strictEqual(pref().title.width, 333, "the width kept");
            assert.strictEqual(pref().year.sortDirection, -1, "the sort kept");
        }
        finally {
            Zotero.Prefs.clear("weavero.people.workColumns");
            wv._wvPeopleTabRender(win);
            await wvT.waitFor(() => (order().join() === "lib,title,authors,year,venue,attach,annots,cited" ? true : null), 8000, 50);
        }
    });

    it("pubcircle140: \"Title\" starts over the titles' text and the ring over the circles, at a normal and a narrow width, wherever the column stands, right to left, and on the You record's page", async function () {
        // MJT 2026-12-22 12:41: "Improve the title column header alignement, same as in the library tab" (the word sat
        // 20 px to the left, over the type icon). Measured on the text itself, 0.5 px at most.
        const doc = win.document;
        const T = "weavero.people.workColumns";
        const text = (el) => { const rg = doc.createRange(); rg.selectNodeContents(el); return rg.getBoundingClientRect(); };
        const mid = (el) => { const b = el.getBoundingClientRect(); return b.left + b.width / 2; };
        const frame = () => new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(() => r(undefined))));
        const px = (n) => Math.round(n * 100) / 100;
        const check = (what, rtl) => {
            const row = rowOf(Wid(1));
            const h = headCell("title").querySelector(".label.title"), t = row.querySelector(".wv-pp-wtitle");
            const e = rtl ? "right" : "left";
            // The header's words end where they are cut: the start edge alone is compared.
            const th = text(h)[e], tt = text(t)[e];
            assert.closeTo(th, tt, 0.5, what + ": the word Title over the titles' text (" + px(th) + " vs " + px(tt) + ")");
            const ring = mid(headCell("lib").querySelector(".wv-pp-wthmark")), dot = mid(row.querySelector(".wv-pp-wmark"));
            assert.closeTo(ring, dot, 0.5, what + ": the ring over the circles (" + px(ring) + " vs " + px(dot) + ")");
            for (const k of ["title", "authors", "year", "cited"]) {
                const c = row.querySelector(".cell[data-wv-pp-col='" + k + "']"), hc = headCell(k);
                if (!c || !hc) continue;
                assert.closeTo(c.getBoundingClientRect()[e], hc.getBoundingClientRect()[e], 0.5, what + ": the " + k + " cell under its title");
            }
        };
        assert.isOk(await wvT.peopleRest(wv), "the page at rest");
        const box = await wvT.waitFor(() => (vt() ? host() : null), 8000, 30);
        assert.isOk(box, "the table");
        try {
            check("normal width");
            // The row's start: the circle, then the type icon, no wide gap (12 px each: people-wtable.ts, .cell.lib).
            const row = rowOf(Wid(1));
            const r0 = row.getBoundingClientRect(), c0 = row.querySelector(".wv-pp-wmark").getBoundingClientRect(), i0 = row.querySelector(".wv-pp-wicon").getBoundingClientRect();
            assert.closeTo(c0.left - r0.left, 4, 0.5, "the circle 4 px into the row");
            assert.closeTo(i0.left - c0.right, 12, 0.5, "12 px from the circle to the type icon");
            // Narrow: the box at 320 px, as in a narrow page.
            box.style.width = "320px";
            await frame();
            check("320 px");
            box.style.width = "";
            await frame();
            // Right to left: the same, from the right.
            // (Zotero's table carries its own dir, the locale's -- virtualized-table.jsx -- so it is set there, as in a
            // right-to-left Zotero; the box around it by its style: the attribute alone does nothing in this document.)
            const table = box.querySelector(".virtualized-table[dir]");
            assert.isOk(table, "fixture: Zotero's table and its own dir");
            table.setAttribute("dir", "rtl");
            box.style.direction = "rtl";
            await frame();
            assert.equal(win.getComputedStyle(headCell("title")).direction, "rtl", "fixture: the table right to left");
            assert.isAbove(mid(headCell("lib")), mid(headCell("title")), "fixture: the circle's column on the right");
            check("right to left", true);
            table.setAttribute("dir", "ltr");
            box.style.direction = "";
            await frame();
            // The title dragged before the circle, then further right: the room follows the title's column.
            for (const order of [["title", "lib", "authors", "year", "venue", "cited"], ["year", "lib", "title", "authors", "venue", "cited"], ["authors", "title", "year", "lib", "venue", "cited"]]) {
                const o = { v: 3 };
                order.forEach((k, i) => { o[k] = { ordinal: i }; });
                ["volume", "pages", "issue"].forEach((k, i) => { o[k] = { ordinal: 6 + i }; });
                Zotero.Prefs.set(T, JSON.stringify(o));
                wv._wvPeopleWtRebuild(win);
                const now = () => Array.from(host().querySelectorAll(".virtualized-table-header .label")).map((l) => order.find((k) => l.classList.contains(k))).filter(Boolean).join();
                assert.isOk(await wvT.waitFor(() => (now() === order.join() ? true : null), 4000, 30), "the order " + order.join() + ": " + now());
                await frame();
                check(order.join());
            }
            // The You record's page: the same rows, nothing before the type icon.
            Zotero.Prefs.clear(T);
            wv._wvPeopleWtRebuild(win);
            rec.self = true;
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-counted]") && rowOf(Wid(1)) ? true : null), 8000, 40), "the page of the You record");
            await frame();
            assert.isNull(host().querySelector("input"), "no box on its rows");
            check("the You record");
            // A paper of your libraries: the entry at the end of its own menu, one separator before it.
            Object.getPrototypeOf(wv)._wvPeopleWorkMenu.call(wv, win, rowOf(Wid(3)), [10, 10]);
            const mi = await wvT.waitFor(() => doc.querySelector("menupopup [data-wv-citing-own]"), 5000, 30);
            assert.isOk(mi, "the entry in the menu of a paper you have");
            const pop = mi.closest("menupopup");
            try {
                assert.strictEqual(mi.getAttribute("label"), "Not My Paper");
                assert.isAbove(pop.querySelectorAll("menuitem").length, 1, "with the menu's own");
                const l = Array.from(pop.children).filter((x) => !x.hidden).map((x) => x.localName);
                assert.notMatch(l.join(), /menuseparator,menuseparator|^menuseparator|menuseparator$/, "no separator doubled or at an end");
            }
            finally { pop.hidePopup(); }
        }
        finally {
            delete rec.self;
            box.style.width = "";
            box.style.direction = "";
            const table = box.querySelector(".virtualized-table[dir='rtl']");
            if (table) table.setAttribute("dir", "ltr");
            Zotero.Prefs.clear(T);
            wv._wvPeopleTabRender(win);
            wv._wvPeopleWtRebuild(win);
            await wvT.waitFor(() => (rowOf(Wid(1)) && !q("[data-wv-pp-counted]") ? true : null), 8000, 40);
        }
    });

    // Pictures for the design review: only when WV_TEST_OUT names a folder (.claude/rules/tests.md), at twice the size, as
    // <WV_TEST_OUT>/wtable-shots/<what>-<light|dark>.png.
    it("pictures of the page's Publications, light and dark, normal and narrow (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "wtable-shots"); } catch (e) {}
        if (!dir) return;
        const DARK = "ui.systemUsesDarkTheme";
        const size = [win.outerWidth, win.outerHeight];
        const shot = async (el, name) => {
            await wvT.sleep(300);   // fixed-wait: the theme's repaint.
            const r = el.getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(Math.max(0, r.left), Math.max(0, r.top), r.width, r.height), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            await IOUtils.makeDirectory(dir, { ignoreExisting: true });
            await IOUtils.write(PathUtils.join(dir, name + ".png"), bytes);
        };
        try {
            for (const [what, width] of [["normal", 1300], ["narrow", 760]]) {
                win.resizeTo(width, 760);
                await wvT.sleep(500);   // fixed-wait: the layout and the table's own resize.
                { const r2 = rowOf(Wid(2)); mouse(r2, "mousedown"); mouse(r2, "mouseup"); }
                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref(DARK, dark);
                    assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50));
                    await shot(root(), what + "-" + (dark ? "dark" : "light"));
                }
            }
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            win.resizeTo(size[0], size[1]);
            await wvT.sleep(300);   // fixed-wait: the window's size back.
        }
    });

    it("a click selects and fills the item pane; Down moves; Escape clears; the selection comes back after a redraw", async function () {
        const r2 = rowOf(Wid(2));
        mouse(r2, "mousedown");
        mouse(r2, "mouseup");
        await wvT.sleep(60);   // fixed-wait: React.
        assert.strictEqual(probe().sel, 1, "row 2 selected");
        assert.strictEqual(r2.getAttribute("aria-selected"), "true");
        assert.include(ipText(), titleOf(2), "the item pane shows it");
        await key("ArrowDown");
        assert.strictEqual(probe().sel, 2, "Down: the next row");
        assert.include(ipText(), titleOf(3), "the pane follows");
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (host() && host().isConnected && probe().sel === 2 ? true : null), 8000, 50), "still selected after a redraw");
        await key("Escape");
        assert.strictEqual(probe().sel, -1, "Escape clears");
        assert.notInclude(ipText(), titleOf(3), "the pane emptied");
    });

    it("Space toggles the focused row, as the library's items tree: unselected, the pane empties; again, selected (Ctrl+Space too)", async function () {
        // MJT 2026-12-20 22:21: VirtualizedTable's `case " "` toggles; it drops toggles when multiSelect is false.
        const r2 = rowOf(Wid(2));
        mouse(r2, "mousedown");
        mouse(r2, "mouseup");
        await wvT.sleep(60);   // fixed-wait: React.
        assert.strictEqual(probe().sel, 1, "row 2 selected");
        const sc = vt().scrollTop;
        await key(" ");
        assert.strictEqual(probe().sel, -1, "Space unselects");
        assert.notInclude(ipText(), titleOf(2), "the pane back to its empty state");
        assert.strictEqual(vt().scrollTop, sc, "Space does not scroll the list");
        await key(" ");
        assert.strictEqual(probe().sel, 1, "again: the focused row selected");
        assert.include(ipText(), titleOf(2), "the pane shows it");
        await key(" ", { ctrlKey: true, metaKey: true });
        assert.strictEqual(probe().sel, -1, "Ctrl/Cmd+Space toggles too (Zotero's case \" \" ignores those modifiers)");
        await key(" ", { altKey: true });
        assert.strictEqual(probe().sel, -1, "Alt+Space does nothing (Zotero returns before its keys on Alt)");
    });

    it("a search that hides the selected publication keeps it remembered: cleared, it is selected again and in the item pane", async function () {
        // Review 2026-12-20 17:43: the restore's own selection change (VirtualizedTable fires onSelectionChange when
        // selectEventsSuppressed goes back to false) cleared the remembered work.
        const r2 = rowOf(Wid(2));
        mouse(r2, "mousedown");
        mouse(r2, "mouseup");
        await wvT.sleep(60);   // fixed-wait: React.
        assert.strictEqual(probe().sel, 1, "row 2 selected");
        const s = q("[data-wv-pp-wsearch]");
        s.value = "paper 23";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.deepEqual(ids(), [Wid(23)], "the search hides it");
        assert.notInclude(ipText(), titleOf(2), "the pane empty while it is hidden");
        assert.deepEqual(wv._wvPeopleViewOf(win).wsel, { rec: rec.id, id: Wid(2) }, "still remembered");
        s.value = "";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.strictEqual(ids().length, N);
        assert.isOk(await wvT.waitFor(() => (probe().sel === 1 ? true : null), 4000, 40), "selected again");
        assert.include(ipText(), titleOf(2), "and in the item pane");
    });

    it("a double-click, Enter and a middle-click open the work; a right-click opens the References menu", async function () {
        opens = []; menus = [];
        const r3 = rowOf(Wid(3));
        mouse(r3, "mousedown");
        mouse(r3, "mouseup");
        mouse(r3, "dblclick", { detail: 2 });
        await wvT.sleep(40);   // fixed-wait: React.
        await key("Enter");
        mouse(r3, "auxclick", { button: 1 });
        mouse(r3, "contextmenu", { button: 2 });
        await wvT.sleep(40);   // fixed-wait: React.
        assert.deepEqual(opens.map((o) => o[0]), [Wid(3), Wid(3), Wid(3)], "three opens: " + JSON.stringify(opens));
        assert.deepEqual(opens.map((o) => o[1]), ["dblclick", "keydown", "auxclick"]);
        assert.deepEqual(menus, [Wid(3)], "the References menu of the work");
    });

    it("ptable140 cut 1: a title is no link (a click selects); each row's tooltip says what a double-click opens, the cells with words of their own keep theirs", async function () {
        // MJT 2026-12-20 22:55: "Items are clickable, but it is not clear what the click will do, and there is no tooltip
        // to say it" (the pointer on a blue underlined title).
        const r1 = rowOf(Wid(1)), r3 = rowOf(Wid(3));
        const t1 = r1.querySelector(".wv-pp-wtitle");
        const cs = win.getComputedStyle(t1);
        assert.strictEqual(cs.color, win.getComputedStyle(r1).color, "the title in the row's ink, as the items list's");
        assert.strictEqual(cs.cursor, "default", "no pointer: a click selects");
        const IU = globalThis.InspectorUtils || win.InspectorUtils;
        IU.addPseudoClassLock(t1, ":hover");
        try { assert.notInclude(win.getComputedStyle(t1).textDecorationLine, "underline", "no underline under the pointer"); }
        finally { IU.removePseudoClassLock(t1, ":hover"); }
        // Work 1, not in your libraries, has a DOI: its doi.org page; work 3, in My Library with a DOI and no file:
        // Zotero's View Online.
        assert.strictEqual(r1.getAttribute("title"), "Double-click to open on doi.org");
        assert.strictEqual(r3.getAttribute("data-wv-pp-wopen"), "online");
        assert.strictEqual(r3.getAttribute("title"), "Double-click to view online");
        // The cells with words of their own: those, nearer than the row's.
        assert.strictEqual(r1.querySelector(".wv-pp-wmark").getAttribute("title"), "Not found in your libraries");
        assert.include(r1.querySelector(".wv-pp-wcited").getAttribute("title"), "Cited 37 times (OpenAlex, 2026-12-20)");
        assert.isOk(r1.querySelector(".wv-pp-wicon").getAttribute("title"), "the type icon's name");
        // Work 23 given a PDF (a stored file's record; the file itself is not needed to name it): "Open PDF".
        const att = new Zotero.Item("attachment");
        att.libraryID = Zotero.Libraries.userLibraryID;
        att.parentID = made[1].id;
        att.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
        att.attachmentContentType = "application/pdf";
        att.attachmentPath = "storage:wv-ptable.pdf";
        await att.saveTx();   // erased with its parent in after()
        const s = q("[data-wv-pp-wsearch]");
        s.value = "paper 23";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        try {
            assert.isOk(await wvT.waitFor(() => (rowOf(Wid(23)) && rowOf(Wid(23)).getAttribute("data-wv-pp-wopen") === "pdf" ? true : null), 8000, 40),
                "work 23: " + (rowOf(Wid(23)) && rowOf(Wid(23)).getAttribute("data-wv-pp-wopen")));
            assert.strictEqual(rowOf(Wid(23)).getAttribute("title"), "Double-click to open the PDF");
        }
        finally {
            s.value = "";
            s.dispatchEvent(new win.Event("input", { bubbles: true }));
        }
    });

    it("ptable140 cut 2: the rows alternate as the items list's, light and dark; no hover tint; a selected row keeps its fill", async function () {
        // MJT 2026-12-20 22:54: "Also do the alternating background color of the rows, same as the items tree of the
        // library". The reference: Zotero's own rule (scss/components/_item-tree.scss, #zotero-items-tree
        // .virtualized-table .row.odd / .even), read off stand-in rows put in the library's items tree for the check.
        const doc = win.document;
        const ref = () => {
            const tree = doc.getElementById("zotero-items-tree");
            assert.isOk(tree, "the library's items tree");
            const vt0 = doc.createElement("div");
            vt0.className = "virtualized-table";
            vt0.style.position = "absolute";
            vt0.style.visibility = "hidden";
            const o = doc.createElement("div"), e = doc.createElement("div");
            o.className = "row odd"; e.className = "row even";
            vt0.append(o, e);
            tree.appendChild(vt0);
            try { return { odd: win.getComputedStyle(o).backgroundColor, even: win.getComputedStyle(e).backgroundColor }; }
            finally { vt0.remove(); }
        };
        const bg = (id) => win.getComputedStyle(rowOf(id)).backgroundColor;
        const check = (theme) => {
            const z = ref();
            assert.notStrictEqual(z.odd, z.even, theme + ": Zotero's odd and even rows differ");
            assert.isTrue(rowOf(Wid(2)).classList.contains("odd") && rowOf(Wid(1)).classList.contains("even"), "VirtualizedTable's classes");
            assert.strictEqual(bg(Wid(2)), z.odd, theme + ": an odd row as the items list's");
            assert.strictEqual(bg(Wid(1)), z.even, theme + ": an even row as the items list's");
            return z;
        };
        const P = "ui.systemUsesDarkTheme";
        const had = Services.prefs.prefHasUserValue(P) ? Services.prefs.getIntPref(P) : null;
        try {
            Services.prefs.setIntPref(P, 0);
            await wvT.sleep(150);   // fixed-wait: the theme's tokens recomputed.
            const light = check("light");
            Services.prefs.setIntPref(P, 1);
            await wvT.sleep(150);   // fixed-wait: the theme's tokens recomputed.
            const dark = check("dark");
            assert.notStrictEqual(light.odd, dark.odd, "the stripe follows the theme");
        }
        finally {
            if (had === null) Services.prefs.clearUserPref(P); else Services.prefs.setIntPref(P, had);
            await wvT.sleep(100);   // fixed-wait: back to the runner's theme.
        }
        // No hover tint (the items list has none): an odd row keeps its stripe under the pointer.
        const z = ref();
        const IU = globalThis.InspectorUtils || win.InspectorUtils;
        IU.addPseudoClassLock(rowOf(Wid(2)), ":hover");
        try { assert.strictEqual(bg(Wid(2)), z.odd, "hovered: the stripe"); }
        finally { IU.removePseudoClassLock(rowOf(Wid(2)), ":hover"); }
        // A selected row: the selection's fill, not a stripe.
        const r2 = rowOf(Wid(2));
        mouse(r2, "mousedown");
        mouse(r2, "mouseup");
        await wvT.sleep(60);   // fixed-wait: React.
        assert.strictEqual(probe().sel, 1);
        assert.notStrictEqual(bg(Wid(2)), z.odd, "selected: its own fill");
        assert.notStrictEqual(bg(Wid(2)), z.even);
        await key("Escape");
    });

    // c6c352295 (MJT 2026-11-23: "The blue you are using in Researchers is difficult to read"): Zotero's --accent-blue is a
    // fill colour, 3.78:1 on the dark page.
    it("the page's links are Weavero's link blue, readable on the page (4.5:1), light and dark", async function () {
        const doc = win.document, P = "ui.systemUsesDarkTheme";
        const had = Services.prefs.prefHasUserValue(P) ? Services.prefs.getIntPref(P) : null;
        const box = doc.createElement("div");
        const made = [["wv-pp-vtext", ["role", "link"]], ["wv-pp-src", ["data-status", "chosen"]], ["wv-pp-wtitle"]].map(([c, a]) => {
            const el = doc.createElement("span"); el.className = /** @type {string} */ (c); if (a) el.setAttribute(a[0], a[1]); el.textContent = "link"; box.append(el); return el;
        });
        const want = doc.createElement("span"); want.style.color = "var(--wv-link-http, rgb(1, 2, 3))"; box.append(want);
        const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
        const lum = (c) => { const [r, g, b] = rgb(c).slice(0, 3).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const seen = [];
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(P, dark);
                root().append(box);
                await wvT.sleep(150);   // fixed-wait: the theme's tokens recomputed.
                // The page drawn again in that wait (the library index built) is a new element, without the box; from
                // here to the last colour nothing waits.
                const page = root();
                if (box.parentNode !== page) { page.append(box); (/** @type {any} */ (globalThis).debug || Zotero.debug)("[wv-test] the page was drawn again: the links put in the new one"); }
                const bg = win.getComputedStyle(page).backgroundColor, link = win.getComputedStyle(want).color;
                assert.lengthOf(rgb(bg), 3, "fixture: an opaque page (" + bg + ")");
                assert.notStrictEqual(link, "rgb(1, 2, 3)", "fixture: the link colour is there");
                for (const el of made) assert.strictEqual(win.getComputedStyle(el).color, link, el.className + (dark ? ", dark" : ", light"));
                const [a, b] = [lum(link), lum(bg)].sort((x, y) => y - x), ratio = (a + 0.05) / (b + 0.05);
                assert.isAtLeast(ratio, 4.5, link + " on " + bg);
                seen.push(link);
            }
            assert.notStrictEqual(seen[0], seen[1], "it follows the theme");
        }
        finally {
            box.remove();
            if (had === null) Services.prefs.clearUserPref(P); else Services.prefs.setIntPref(P, had);
            await wvT.sleep(100);   // fixed-wait: back to the runner's theme.
        }
    });

    // 7953492ac: the titles stop shrinking at 30 px (_virtualized-table.scss .cell), the cells did not.
    it("in a table too narrow for its columns each cell stays under its title", async function () {
        let box = null;
        const frame = () => new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(() => r(undefined))));
        try {
            // The page drawn again meanwhile (the library index built) is another table, of its own width: that one then.
            for (let i = 0; i < 5; i++) {
                assert.isOk(await wvT.waitFor(() => (host() && rowOf(Wid(1)) ? true : null), 8000, 20), "the table and its first row");
                box = host();
                box.style.width = "180px";
                await frame();
                if (host() === box && rowOf(Wid(1))) break;
            }
            const row = rowOf(Wid(1)), off = [];
            let n = 0;
            for (const c of row.querySelectorAll(".cell[data-wv-pp-col]")) {
                const h = headCell(c.getAttribute("data-wv-pp-col"));
                if (!h) continue;
                n++;
                const d = c.getBoundingClientRect().left - h.getBoundingClientRect().left;
                if (Math.abs(d) > 0.5) off.push(c.getAttribute("data-wv-pp-col") + " " + d.toFixed(1) + " px");
            }
            assert.isAbove(n, 3, "fixture: the cells and their titles");
            assert.deepEqual(off, [], "cells away from their titles, in " + box.getBoundingClientRect().width + " px");
        }
        finally { if (box) box.style.width = ""; await frame(); }
    });

    it("the search and the funnel still filter the rows; the full page has no Latest works, the table lists them", async function () {
        const s = q("[data-wv-pp-wsearch]");
        s.value = "paper 23";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.deepEqual(ids(), [Wid(23)], "the words found (in its title and its DOI only)");
        s.value = "no such paper";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.strictEqual(ids().length, 0);
        assert.isFalse(q(".wv-pp-wnone").hidden, "no match: said");
        s.value = "";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.strictEqual(ids().length, N);
        assert.isTrue(q(".wv-pp-wnone").hidden);
        // ppage140 (MJT 2026-12-20 21:37): no "Latest works" on the full page (the side pane keeps them,
        // people-pane.spec.js); the library block is there, so its absence is not a page still loading.
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-track='main'] [data-wv-pp-libitems] [data-wv-pp-wkhead]") ? true : null), 8000, 50), "the library block drawn");
        assert.lengthOf(qa(".wv-pp-wklatest"), 0, "no Latest works row on the full page");
    });

    it("the side pane's Latest works: OpenAlex's newest, each with the Publications table's mark; a work you lack links to its page (+ Add); no works cached: your libraries' rows", async function () {
        // ppage140 cut 3 (MJT 2026-12-20 22:24: "I need to see in the latest works if the papers are in my library or
        // not", answer "OpenAlex latest + mark (Recommended)").
        // 1. The table's mark for works 1 to 5 (the five newest; 3 is in My Library), each found alone by its title.
        const s = q("[data-wv-pp-wsearch]");
        const table = {};
        for (const i of [1, 2, 3, 4, 5]) {
            s.value = titleOf(i);
            s.dispatchEvent(new win.Event("input", { bubbles: true }));
            assert.isOk(await wvT.waitFor(() => rowOf(Wid(i)), 4000, 30), "work " + i + " in the table");
            const mk = rowOf(Wid(i)).querySelector("[data-wv-pp-col='lib'] .wv-pp-wmark");
            table[Wid(i)] = { art: mk.innerHTML, words: mk.getAttribute("title"), in: rowOf(Wid(i)).getAttribute("data-in") };
        }
        s.value = "";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.strictEqual(table[Wid(3)].in, "true", "work 3 in My Library in the table");
        assert.strictEqual(table[Wid(1)].in, "false", "work 1 not");
        // 2. The researchers' list with this researcher's side pane.
        const launched = [];
        const realLaunch = wv._launchURL;
        const realRead = wv._wvPeopleCacheRead;
        const own = (k) => Object.prototype.hasOwnProperty.call(wv, k);
        const ownLaunch = own("_launchURL"), ownRead = own("_wvPeopleCacheRead");
        const pane = () => q(".wv-pp-pane");
        const lat = () => (pane() ? pane().querySelector("[data-wv-pp-sec='latest']") : null);
        const src = () => { const l = lat(); const b = l && l.querySelector("[data-wv-pp-wk='latest']"); return b ? b.getAttribute("data-wv-pp-latest-src") : null; };
        const showPane = () => {
            const v = wv._wvPeopleViewOf(win);
            v.sel = null; v.view = "table"; v.checked = new Set(); v.paneSel = rec.id; v.pageEdit = false;
            wv._wvPeopleTabRender(win);
        };
        try {
            wv._launchURL = (u) => { launched.push(u); };
            showPane();
            assert.isOk(await wvT.waitFor(() => { const p = pane(); if (!(p && p.getAttribute("data-wv-pp-person") === rec.id)) { wv._wvPeoplePaneFill(win); return null; } return src() === "openalex" ? true : null; }, 15000, 50), "the pane's Latest works from OpenAlex");
            const front = await wvT.front(win);
            const rows = Array.from(lat().querySelectorAll(".wv-pp-wklatest"));
            assert.deepEqual(rows.map((r) => r.getAttribute("data-wv-pp-work")), [1, 2, 3, 4, 5].map(Wid), "the five newest, newest first");
            assert.deepEqual(rows.map((r) => txt(r.querySelector(".wv-ref-who")).slice(-4)), ["2026", "2025", "2024", "2023", "2022"]);
            assert.strictEqual(txt(lat().querySelector(".wv-pp-sectitle")), "Latest publications", "not \"in your libraries\"");
            const head = lat().querySelector(".wv-pp-sectitle");
            assert.strictEqual(plainTip(head), "From: OpenAlex, read on 2026-12-20", "its tooltip: whose list it is and of which day");
            assert.deepEqual([head.tabIndex, head.getAttribute("role"), head.getAttribute("aria-label")], [0, "heading", "Latest publications"], "reached by the keyboard, read with its tooltip");
            assert.strictEqual(lat().querySelector(".wv-pp-sectitle").getAttribute("data-wv-pp-latest-src"), "openalex");
            assert.lengthOf(pane().querySelectorAll("[data-wv-pp-libitems] .wv-pp-wklatest"), 0, "not under \"In your libraries, by author name\"");
            // The marks: the table's, same artwork and words, at the row's end as in the table.
            for (const r of rows) {
                const id = r.getAttribute("data-wv-pp-work");
                const mk = r.querySelector(".wv-pp-wmark");
                assert.strictEqual(mk.innerHTML, table[id].art, id + ": the table's mark");
                assert.strictEqual(mk.getAttribute("title"), table[id].words, id + ": its words");
                assert.strictEqual(r.getAttribute("data-in"), table[id].in, id + ": in your libraries as in the table");
                assert.strictEqual(r.lastElementChild, mk, id + ": at the row's end, as the table's own column (ptable140 cut 3)");
            }
            // The rows act as the Publications' (citehead140, one double-click everywhere): a click selects and opens
            // nothing, a double-click or Enter opens, a middle-click opens behind, a right-click has the menu.
            const have = rows[2];
            opens = []; menus = [];
            mouse(have, "mousedown"); mouse(have, "mouseup"); mouse(have, "click", { detail: 1 });
            assert.strictEqual(have.getAttribute("aria-selected"), "true", "a click selects");
            assert.deepEqual([opens, launched], [[], []], "and opens nothing");
            mouse(have, "dblclick", { detail: 2 });
            have.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            mouse(have, "auxclick", { button: 1 });
            assert.deepEqual(opens, [[Wid(3), "dblclick", 0], [Wid(3), "keydown", undefined], [Wid(3), "auxclick", 1]], "a double-click, Enter, a middle-click");
            mouse(have, "contextmenu", { button: 2 });
            assert.deepEqual(menus, [Wid(3)], "the Publications' menu");
            have.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
            assert.deepEqual(rows.map((r) => r.getAttribute("aria-selected")), ["false", "false", "false", "true", "false"], "Down: the next row, alone (the window " + front + ")");
            // A work you lack: its title a link to its DOI page; the References' Add button when add-missing has it.
            const lack = rows[0];
            assert.strictEqual(lack.getAttribute("data-wv-url"), "https://doi.org/10.5555/wv-wt-1");
            // What the click does, as the Publications table's rows say it, then the address (ppage140, master 23:12).
            assert.strictEqual(lack.getAttribute("title").split("\n")[0], "Double-click to open on doi.org — https://doi.org/10.5555/wv-wt-1", "what a double-click does and where it goes, on hover (then where it comes from: srctip140)");
            assert.strictEqual(lack.getAttribute("data-wv-pp-open"), "doi");
            opens = [];
            mouse(lack, "dblclick", { detail: 2 });
            assert.deepEqual(opens, [[Wid(1), "dblclick", 0]], "work 1: the same double-click, its page");
            assert.include(txt(lack.querySelector(".wv-ref-who")), "Tabula", "OpenAlex's authors");
            // The References rows' Add button (add-missing.ts _wvAmRowButton): its icon, its words, hidden at rest and
            // shown under the pointer, never moving the row; its press adds the work, not the row's link.
            const add = lack.querySelector(".wv-pp-wkadd[data-wv-am='add']");
            assert.isOk(add, "the Add button on a work you lack");
            assert.isOk(add.classList.contains("wv-refs-btn") && add.getAttribute("role") === "button", "the References' button");
            assert.isOk(add.querySelector("svg"), "its icon");
            assert.include(add.getAttribute("title"), "Add to", "its words: the References' entry");
            assert.strictEqual(add.getAttribute("aria-label"), add.getAttribute("title"), "named for a screen reader");
            assert.strictEqual(win.getComputedStyle(add).visibility, "hidden", "hidden at rest");
            const h0 = lack.getBoundingClientRect().height, t0 = lack.querySelector(".wv-ref-what").getBoundingClientRect().width;
            const IU = globalThis.InspectorUtils || win.InspectorUtils;
            IU.addPseudoClassLock(lack, ":hover");
            try {
                assert.strictEqual(win.getComputedStyle(add).visibility, "visible", "shown under the pointer");
                assert.strictEqual(lack.getBoundingClientRect().height, h0, "the row keeps its height");
                assert.strictEqual(lack.querySelector(".wv-ref-what").getBoundingClientRect().width, t0, "the words keep their width");
            }
            finally { IU.removePseudoClassLock(lack, ":hover"); }
            const adds = [];
            const realAdd = wv._wvAmAdd, ownAdd = own("_wvAmAdd");
            wv._wvAmAdd = async (_w, idsA, hint) => { adds.push([idsA && idsA.doi, hint]); return null; };
            try { add.click(); }
            finally { if (ownAdd) wv._wvAmAdd = realAdd; else delete wv._wvAmAdd; }
            assert.deepEqual(adds, [["10.5555/wv-wt-1", titleOf(1)]], "its press adds the work by its DOI");
            mouse(add, "dblclick", { detail: 2 });
            assert.deepEqual([launched, opens.length], [[], 1], "and does not open its page");
            assert.isNull(have.querySelector(".wv-pp-wkadd"), "none on a work you have");
            // 3. No OpenAlex works cached (no OpenAlex id, or not read yet): your libraries' rows, each with its mark.
            wv._wvPeopleCacheRead = async (id) => (id === rec.id ? null : realRead.call(wv, id));
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (src() === "library" && lat().querySelector(".wv-pp-wklatest") ? true : null), 8000, 50), "your libraries' latest");
            await wvT.sleep(200);   // fixed-wait: the cache read that answers nothing has run.
            assert.strictEqual(src(), "library", "kept: no OpenAlex works");
            assert.strictEqual(txt(lat().querySelector(".wv-pp-sectitle")), "Latest publications in your libraries", "another list, another title");
            const lib = Array.from(lat().querySelectorAll(".wv-pp-wklatest"));
            assert.deepEqual(lib.map((r) => txt(r.querySelector(".wv-ref-title"))), [titleOf(3), titleOf(23)], "the two items by this name, newest first");
            for (const r of lib) {
                assert.strictEqual(r.getAttribute("data-in"), "true");
                assert.isOk(r.querySelector(".wv-pp-wmark"), "a mark");
                assert.isNull(r.querySelector(".wv-pp-wkadd"), "nothing to add");
            }
        }
        finally {
            if (ownLaunch) wv._launchURL = realLaunch; else delete wv._launchURL;
            if (ownRead) wv._wvPeopleCacheRead = realRead; else delete wv._wvPeopleCacheRead;
        }
    });
});
