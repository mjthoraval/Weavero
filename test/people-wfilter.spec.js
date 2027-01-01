/* global describe, it, before, after, assert, Zotero, wvT */

// The researcher page's overview as filters of its Publications, ppcols140 part 10 (MJT 2026-12-20 15:37: "All the
// top buttons here should work as filters for the list of publications below"): the works chart (a click on a year,
// Shift+click a range), the co-author chips, Published in and In collections filter the table in the funnel's own
// state (two-way: the funnel shows and clears them); a click shows only these, again all; Alt+click hides them; the
// old clicks are in right-click menus (Open Researcher Page, Show in Library); the dimensions add up (AND).

describe("Weavero — Researchers: the page's overview filters its Publications", function () {
    this.timeout(120000);
    let wv, win, doc, rec, bee, coll, opened, shown;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const probe = () => wv._wvPeopleWtProbe(win);
    const ids = () => ((probe() || { ids: [] }).ids).slice().sort();
    const W = (i) => "W8813000" + i;
    const ov = (sel) => q("[data-wv-pp-track='main'] [data-wv-pp-libitems] " + sel);
    const mouse = (el, type, o) => el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {})));
    const click = async (el, o) => { mouse(el, "click", o); await wvT.sleep(60); };   // fixed-wait: React draws the table's rows.
    const bar = (y) => ov(".wv-pp-wkslot[data-wv-pp-year='" + y + "'] .wv-pp-whit");
    /** The page may be drawn again between two clicks (the libraries read): its bar once it is there. */
    const seen = async (f) => { const el = await wvT.waitFor(f, 5000, 30); assert.isOk(el, "the bar"); return el; };
    const slot = (y) => ov(".wv-pp-wkslot[data-wv-pp-year='" + y + "']");
    const chip = (name) => ov(".wv-pp-cochip[data-wv-pp-coauthor='" + name + "']");
    // By its name's text: its tooltip ends with the gesture's line once marked.
    const venue = (name) => Array.from(root().querySelectorAll("[data-wv-pp-track='main'] [data-wv-pp-wk='venues'] .wv-pp-wkrow")).find((r) => { const n = r.querySelector(".wv-pp-wkname"); return !!n && n.textContent === name; }) || null;
    const collRow = () => ov("[data-wv-pp-coll='" + coll.id + "']");
    const ALL = [1, 2, 3, 4, 5, 6].map(W).sort();
    const clear = () => { const v = wv._wvPeopleViewOf(win); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; } wv._wvPeopleTabRender(win); };
    const fresh = async () => {
        clear();
        assert.isOk(await wvT.waitFor(() => (probe() && ids().length === 6 && ov(".wv-pp-cochip") && slot(2022) ? true : null), 15000, 50), "the page drawn, every publication");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe",
            "_wvPeopleWfPick", "_wvPeopleWfMark", "_wvPeopleWfTip", "_wvPeopleLibIndexBuild", "_wvPeoplePaneCollection", "_wvPeopleTableOpen", "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        const lib = Zotero.Libraries.userLibraryID;
        coll = new Zotero.Collection();
        coll.libraryID = lib;
        coll.name = "WV-TEST wfilter collection";
        await coll.saveTx();
        const item = async (i, title, year, journal, co, inColl) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = lib;
            it.setField("title", title);
            it.setField("date", String(year));
            it.setField("publicationTitle", journal);
            it.setField("DOI", "10.5555/wv-wf-" + i);
            it.setCreators([{ creatorType: "author", lastName: "Fluvia", firstName: "Ana" }, ...co.map(([l, f]) => ({ creatorType: "author", lastName: l, firstName: f }))]);
            if (inColl) it.setCollections([coll.id]);
            await it.saveTx();
            made.push(it);
        };
        await item(1, "WV-TEST wf bubble rings", 2020, "Journal of Fluid Mechanics", [["Bee", "Ze"]], true);
        await item(2, "WV-TEST wf drop splash", 2022, "Physical Review Fluids", [["Cee", "Ola"]], false);
        await item(3, "WV-TEST wf jet breakup", 2022, "Journal of Fluid Mechanics", [["Bee", "Ze"]], true);
        await item(4, "WV-TEST wf soft drops", 2024, "Soft Matter", [], false);
        // The publications are matched through the References' index (people-wtable.spec.js says why it is flushed).
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Fluvia", "Ana");
        rec.check = false;
        // A co-author with a page of their own: their chip's right-click opens it.
        bee = await wv._wvPeopleCreate("Bee", "Ze");
        bee.check = false;
        await wv._wvPeopleSave([rec, bee]);
        const work = (i, title, year, venue, authors) => ({ id: W(i), doi: "10.5555/wv-wf-" + i, title, year, venue, authors, nAuthors: authors.length, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        const works = [
            work(1, "WV-TEST wf bubble rings", 2020, "Journal of Fluid Mechanics", ["Ana Fluvia", "Ze Bee"]),
            work(2, "WV-TEST wf drop splash", 2022, "Physical Review Fluids", ["Ana Fluvia", "Ola Cee"]),
            work(3, "WV-TEST wf jet breakup", 2022, "Journal of Fluid Mechanics", ["Ana Fluvia", "Ze Bee"]),
            work(4, "WV-TEST wf soft drops", 2024, "Soft Matter", ["Ana Fluvia"]),
            // Two you lack: Bee's by OpenAlex's names only; one in a journal of the overview.
            work(5, "WV-TEST wf films", 2023, "Journal of Fluid Mechanics", ["Ana Fluvia", "Z. Bee"]),
            work(6, "WV-TEST wf sheets", 2019, "Physical Review Fluids", ["Ana Fluvia", "Ola Cee"]),
        ];
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, works, worksCount: 6 });
        await wv._wvPeopleLibIndexBuild();
        opened = []; shown = [];
        wv._wvPeopleTableOpen = (_w, id) => { opened.push(id); };
        wv._wvPeoplePaneCollection = (_w, id) => { shown.push(id); return null; };
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        // The items saved above have the library index read again 2 s later, and the page drawn again with it: the chart's
        // bars are away for that moment (a click's next line found none, 2026-12-24). At rest first, as people-annrows.
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale && !wv._wvPpRenderPending ? true : null), 20000, 50), "the library index settled");
        await fresh();
    });

    after(async function () {
        try { delete wv._wvPeopleTableOpen; delete wv._wvPeoplePaneCollection; } catch (e) {}
        try { clear(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, bee]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        await wvT.erase(...made);
        try { if (coll) await coll.eraseTx(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the chart: a year's bar shows its publications only, again all; Shift+click a range; Alt+click hides a year", async function () {
        await fresh();
        await click(await seen(() => bar(2022)));
        assert.deepEqual(ids(), [W(2), W(3)], "2022's publications");
        assert.strictEqual(slot(2022).getAttribute("data-wv-pp-fstate"), "in", "its bar marked");
        assert.strictEqual(ov("[data-wv-pp-chart]").getAttribute("data-wv-pp-fon"), "true", "the others faded");
        assert.isTrue(q("[data-wv-pp-wfunnel]").classList.contains("wv-pp-funnel-active"), "the funnel's dot: the same filters");
        await click(await seen(() => bar(2022)));
        assert.deepEqual(ids(), ALL, "again: every publication");
        assert.isNull(slot(2022).getAttribute("data-wv-pp-fstate"));
        await click(await seen(() => bar(2020)));
        await click(await seen(() => bar(2022)), { shiftKey: true });
        assert.deepEqual(ids(), [W(1), W(2), W(3)], "Shift+click: 2020 to 2022");
        await click(await seen(() => bar(2022)));
        await click(await seen(() => bar(2022)));
        await click(await seen(() => bar(2024)), { altKey: true });
        assert.deepEqual(ids(), ALL.filter((x) => x !== W(4)), "Alt+click: every year but 2024");
        assert.strictEqual(slot(2024).getAttribute("data-wv-pp-fstate"), "out");
        await click(await seen(() => bar(2024)), { altKey: true });
        assert.deepEqual(ids(), ALL, "Alt+click again: shown");
        await click(await seen(() => bar(2024)), { altKey: true });
        await click(await seen(() => bar(2024)));
        assert.deepEqual(ids(), ALL, "a plain click on a hidden year: shown again, not alone");
        assert.isNull(slot(2024).getAttribute("data-wv-pp-fstate"));
    });

    it("a co-author chip: their publications only (your copies' authors and OpenAlex's, initials too); Alt+click hides them; the funnel shows and clears the filter", async function () {
        await fresh();
        await click(chip("Bee, Ze"));
        assert.deepEqual(ids(), [W(1), W(3), W(5)], "Bee's: two in the library, one by OpenAlex's \"Z. Bee\"");
        // The overview is drawn after the list: a slow machine shows the list first.
        await wvT.waitFor(() => (chip("Bee, Ze") && chip("Bee, Ze").getAttribute("data-wv-pp-fstate") === "in" ? true : null), 5000, 20);
        assert.strictEqual(chip("Bee, Ze").getAttribute("data-wv-pp-fstate"), "in");
        assert.strictEqual(chip("Bee, Ze").getAttribute("aria-pressed"), "true");
        // psplit140: the tooltip is Weavero's (lib/rich-tip.ts), Gecko's `title` set aside; the same lines for a screen reader.
        assert.isNull(chip("Bee, Ze").getAttribute("title"), "no Gecko tooltip to double it");
        assert.include(chip("Bee, Ze").getAttribute("aria-description"), "Only these are shown", "the tooltip says the state");
        // Two-way: the funnel's popup holds the filter, its tile clears it, the chip follows.
        // The page may be drawn again just then (the libraries read): the funnel once it is there, as the bars (`seen`).
        (await wvT.waitFor(() => q("[data-wv-pp-wfunnel]"), 5000, 30)).click();
        const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-wfilter-popup"), 5000, 50);
        assert.isOk(pop, "the funnel's popup");
        assert.notEqual(win.getComputedStyle(pop).scrollbarColor, "auto", "its scrollbar follows the theme (popup-scrollbars.spec.js)");
        const tile = pop.querySelector("[data-wv-pp-wfkey='coauthor'][data-wv-pp-wfval='Bee, Ze']");
        assert.isOk(tile, "the co-author's tile in the funnel");
        assert.strictEqual(tile.dataset.selected, "true");
        assert.strictEqual(tile.querySelector(".wv-pp-flab").textContent, "Ze Bee");
        tile.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
        await wvT.sleep(60);   // fixed-wait: React.
        assert.deepEqual(ids(), ALL, "cleared in the funnel");
        assert.isNull(chip("Bee, Ze").getAttribute("data-wv-pp-fstate"), "the chip follows");
        pop.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        await wvT.waitFor(() => !doc.getElementById("wv-pp-wfilter-popup"), 3000, 50);
        await click(chip("Bee, Ze"), { altKey: true });
        assert.deepEqual(ids(), [W(2), W(4), W(6)], "Alt+click: every publication without Bee");
        assert.strictEqual(chip("Bee, Ze").getAttribute("data-wv-pp-fstate"), "out");
        // Enter is the click, as on a button.
        chip("Cee, Ola").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await wvT.sleep(60);   // fixed-wait: React.
        assert.deepEqual(ids(), [W(2), W(6)], "Cee's, still without Bee (AND)");
    });

    // keyrev141 (r3-keyboard 3), real keys (people-srcfilter.spec.js says why).
    it("the funnel from the keyboard: Enter, the focus in the popup; a tile and Clear keep it there; Escape closes it, back on the funnel", async function () {
        await fresh();
        win.focus();
        const f = () => q("[data-wv-pp-wfunnel]"), popup = () => doc.getElementById("wv-pp-wfilter-popup");
        const inside = () => popup() && (doc.activeElement === popup() || popup().contains(doc.activeElement));
        f().focus();
        wvT.realKey(win, "Enter");
        await wvT.waitFor(() => popup(), 5000, 20);
        assert.isTrue(!!inside(), "the focus in the popup");
        const tile = () => popup().querySelector("[data-wv-pp-wfkey='venue'][data-wv-pp-wfval='Soft Matter']");
        tile().focus();
        wvT.realKey(win, "Enter");
        assert.isOk(await wvT.waitFor(() => (ids().length === 1 ? true : null), 5000, 20), "Soft Matter's");
        assert.strictEqual(doc.activeElement, tile());
        popup().querySelector("[data-wv-pp-wfclear]").focus();
        wvT.realKey(win, "Enter");
        assert.isOk(await wvT.waitFor(() => (ids().length === 6 ? true : null), 5000, 20), "cleared");
        assert.isTrue(!!inside(), "Clear is gone, the focus still in the popup");
        wvT.realKey(win, "Escape");
        assert.isNull(popup());
        assert.strictEqual(doc.activeElement, f());
    });

    it("a co-author with a page: the click filters, Open Researcher Page is in the chip's right-click menu", async function () {
        await fresh();
        const c = chip("Bee, Ze");
        assert.strictEqual(c.getAttribute("data-wv-pp-person"), bee.id, "Bee has a page");
        await click(c);
        assert.deepEqual(opened, [], "the click filters, no page opened");
        mouse(c, "contextmenu", { button: 2, screenX: 20, screenY: 20 });
        const menu = await wvT.waitFor(() => doc.getElementById("wv-pp-wfmenu"), 4000, 40);
        assert.isOk(menu, "the chip's menu");
        const mi = menu.querySelector("menuitem[data-wv-pp-wfmenu='open-page']");
        assert.isOk(mi, "Open Researcher Page");
        mi.doCommand();
        assert.isOk(await wvT.waitFor(() => (opened.length ? true : null), 3000, 20), "the command ran");
        try { menu.hidePopup(); } catch (e) {}
        assert.deepEqual(opened, [bee.id], "their page");
    });

    it("Published in: a journal's publications, as your items and OpenAlex name it", async function () {
        await fresh();
        const jfm = venue("Journal of Fluid Mechanics");
        assert.isOk(jfm, "the journal in Published in");
        await click(jfm);
        assert.deepEqual(ids(), [W(1), W(3), W(5)], "the journal's, with the one you lack");
        assert.strictEqual(jfm.getAttribute("data-wv-pp-fstate"), "in");
        await click(await seen(() => bar(2022)));
        assert.deepEqual(ids(), [W(3)], "with a year: both (AND)");
        await click(venue("Journal of Fluid Mechanics"));
        assert.deepEqual(ids(), [W(2), W(3)], "the journal cleared, the year kept");
    });

    it("In collections: the publications whose copy is in it; Show in Library is in its right-click menu", async function () {
        await fresh();
        const row = collRow();
        assert.isOk(row, "the collection in the overview");
        await click(row);
        assert.deepEqual(ids(), [W(1), W(3)], "the copies in the collection");
        assert.deepEqual(shown, [], "the click filters, the library tab not shown");
        mouse(row, "contextmenu", { button: 2, screenX: 20, screenY: 20 });
        const menu = await wvT.waitFor(() => doc.getElementById("wv-pp-wfmenu"), 4000, 40);
        const mi = menu && menu.querySelector("menuitem[data-wv-pp-wfmenu='show-lib']");
        assert.isOk(mi, "Show in Library");
        mi.doCommand();
        assert.isOk(await wvT.waitFor(() => (shown.length ? true : null), 3000, 20), "the command ran");
        try { menu.hidePopup(); } catch (e) {}
        assert.deepEqual(shown, [coll.id], "the collection shown in the library");
        await click(collRow(), { altKey: true });
        assert.deepEqual(ids(), [W(2), W(4), W(5), W(6)], "Alt+click: the others");
        await click(collRow());
        assert.deepEqual(ids(), ALL, "a plain click on the hidden collection: every publication again");
    });

    it("another researcher's page opens with the filters that name the first one's things cleared; In your library, Type and Decade stay", async function () {
        // Review 2026-12-20 17:43: a co-author / collection / year filter from one researcher emptied the next one's list.
        await fresh();
        const ch = ov("[data-wv-pp-chart]");
        assert.strictEqual(ch.getAttribute("data-wv-pp-wfok"), "true", "the bars filter here: the pointer");
        // psplit140: the bars' readout is Weavero's, at once (people-wfilter.ts _wvPeopleWfChartWire): no SVG <title>.
        assert.isNull(ch.querySelector(".wv-pp-wkslot title"), "no Gecko tooltip on the bars");
        // The gestures are in the Overview tab's tooltip, said once (MJT 2026-12-20 22:44): the bar's readout has its facts only.
        assert.deepEqual(wv._wvPeopleWfTip(win, slot(2022)).hints, [], "no gesture line on the bar");
        assert.include(q(".wv-pp-ptab[data-wv-pp-ptabof='overview']").getAttribute("aria-description"), "Shift+click", "the tab has it");
        await click(await seen(() => bar(2022)));
        await click(chip("Bee, Ze"));
        assert.deepEqual(ids(), [W(3)], "2022 and Bee");
        await click(chip("Cee, Ola"), { altKey: true });
        assert.strictEqual(chip("Cee, Ola").getAttribute("aria-pressed"), "false", "hidden: not pressed (no \"mixed\")");
        assert.include(chip("Cee, Ola").getAttribute("aria-description"), "hidden", "the tooltip says it");
        const v = wv._wvPeopleViewOf(win);
        v.wk.inc.type = ["journalArticle"];
        v.wk.inc.venue = ["Journal of Fluid Mechanics"];
        wv._wvPeopleTabOpen(win, { personID: bee.id });
        assert.isOk(await wvT.waitFor(() => (root() && root().querySelector("[data-wv-pp-record='" + bee.id + "']") ? true : null), 8000, 50), "Bee's page");
        assert.deepEqual(Object.keys(v.wk.inc).sort(), ["type"], "year, co-author, journal cleared; Type stays: " + JSON.stringify(v.wk.inc));
        assert.deepEqual(Object.keys(v.wk.exc), [], "the hidden co-author cleared");
        assert.isNotOk(v.wfAnchor, "the year chart's range start cleared");
        // Bee's publications are not looked up: their chart (if any) does not filter, says nothing of its gestures.
        const bch = ov("[data-wv-pp-chart]");
        if (bch) {
            assert.isNull(bch.getAttribute("data-wv-pp-wfok"), "no pointer before the publications are looked up");
            assert.isNull(bch.querySelector(".wv-pp-wkslot title"), "one tooltip there too: Weavero's");
        }
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (probe() && ids().length === 6 ? true : null), 15000, 50), "back on the first page: its list whole (the filters cleared, not kept for it)");
        delete v.wk.inc.type;
    });
});
