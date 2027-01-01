/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// A researcher page's Publications in a window of their own, popwin140 (MJT 2026-12-22 07:52: "move the Publications
// pane to a separate window, still interconnected to the original researcher profile, so that the filters still apply
// there"): "Move to New Window" in the section's tab and in its right-click menu; the window draws the page's own
// list from the tab's view (the overview's filters apply both ways); the page holds a line with Show Window and Bring
// Back; the researcher changes, the window follows; a double-click opens in the main window; Bring Back, the window's
// close and the tab's close leave no window, table state or listener behind.

describe("Weavero — Researchers: the Publications in a window of their own", function () {
    this.timeout(120000);
    let wv, lib, win, rec, bee;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const W = (i) => "W8814000" + i;
    const pop = () => wv._wvPpPopOf(win);
    const pw = () => pop();
    const pq = (sel) => { const w = pw(); return w ? w.document.querySelector(sel) : null; };
    const pids = () => { const w = pw(); const p = w ? wv._wvPeopleWtProbe(w) : null; return p ? p.ids.slice().sort() : null; };
    const ov = (sel) => q("[data-wv-pp-track='main'] [data-wv-pp-libitems] " + sel);
    const bar = (y) => ov(".wv-pp-wkslot[data-wv-pp-year='" + y + "'] .wv-pp-whit");
    const chip = (name) => ov(".wv-pp-cochip[data-wv-pp-coauthor='" + name + "']");
    const venue = (name) => Array.from(root().querySelectorAll("[data-wv-pp-track='main'] [data-wv-pp-wk='venues'] .wv-pp-wkrow")).find((r) => { const n = r.querySelector(".wv-pp-wkname"); return !!n && n.textContent === name; }) || null;
    const click = async (el, o) => {
        // The element's window: winOf(node), not ownerGlobal (undefined on Zotero 11 here: compat.spec.js).
        const ew = el.ownerDocument.defaultView;
        el.dispatchEvent(new ew.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0, view: ew }, o || {})));
        await wvT.sleep(60);   // fixed-wait: React draws the table's rows.
    };
    const clear = () => { const v = wv._wvPeopleViewOf(win); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; v.wk.q = ""; } wv._wvPeopleTabRender(win); };
    const pageReady = async () => {
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-record='" + rec.id + "']") && ov(".wv-pp-cochip") && bar(2022) ? true : null), 15000, 50), "the page drawn");
    };
    const openWin = async () => {
        // The section's head comes with the works, once their cache is read (after the overview): waited for.
        const b = await wvT.waitFor(() => q("[data-wv-pp-sec='works'] > .wv-pp-sectitle .wv-pp-popbtn[data-wv-pp-popof='works']"), 8000, 50);
        assert.isOk(b, "Move to New Window in the Publications' tab");
        // Beside the tab it opens, drawn in its shape (people-ptabs.ts, rhead142).
        const tab = b.previousElementSibling;
        assert.strictEqual(tab && tab.getAttribute("data-wv-pp-ptabof"), "works", "right after its tab");
        assert.strictEqual(tab.getAttribute("aria-selected"), "true", "fixture: the Publications shown");
        b.click();
        assert.isOk(await wvT.waitFor(() => (wv._wvPpPopProbe(win).ready && wv._wvPpPopProbe(win).rec === rec.id ? true : null), 15000, 50), "the window drawn: " + JSON.stringify(wv._wvPpPopProbe(win)));
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 ? true : null), 15000, 50), "the window's table, every publication: " + JSON.stringify(pids()));
        // The rows are known before Zotero's table is mounted (it brings the window's tooltip): waited for too.
        assert.isOk(await wvT.waitFor(() => { const p = wv._wvPeopleWtProbe(pw()); return p && p.tree ? true : null; }, 8000, 20), "the window's table mounted");
        return pw();
    };
    const closed = async (w) => {
        assert.isOk(await wvT.waitFor(() => (w.closed && !pop() ? true : null), 8000, 50), "the window closed");
        // The window's own close is docked one timer turn after its unload (_wvPpPopOpen: the unload also comes for the
        // initial about:blank, so it reads `closed` once the unload is over), and `closed` is true before that turn.
        const ours = () => lib.wvListenKeys(win).some((k) => k.key.startsWith("lazy:ppPop:"));
        await wvT.waitFor(() => (!wv._wvPeopleWtProbe(w) && !ours() ? true : null), 3000, 20);
        // No table state for the window left (people-wtable.ts wtables, keyed by window).
        assert.isNull(wv._wvPeopleWtProbe(w), "the window's table state dropped");
        assert.isFalse(ours(), "no listener of the window's left on the main window: " + JSON.stringify(lib.wvListenKeys(win).map((k) => k.key)));
    };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPpPopOpen", "_wvPpPopClose", "_wvPpPopOf", "_wvPpPopProbe", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender",
            "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe", "_wvPeopleWtActivate", "_wvPeopleLibIndexBuild", "_wvPeopleViewOf",
            "_wvPeoplePsplitMenu"]) wvT.method(m);
        win = Zotero.getMainWindow();
        const L = Zotero.Libraries.userLibraryID;
        const item = async (i, title, year, journal, co) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = L;
            it.setField("title", title);
            it.setField("date", String(year));
            it.setField("publicationTitle", journal);
            it.setField("DOI", "10.5555/wv-pw-" + i);
            it.setCreators([{ creatorType: "author", lastName: "Ondine", firstName: "Lia" }, ...co.map(([l, f]) => ({ creatorType: "author", lastName: l, firstName: f }))]);
            await it.saveTx();
            made.push(it);
        };
        await item(1, "WV-TEST pw bubble rings", 2020, "Journal of Fluid Mechanics", [["Bee", "Ze"]]);
        await item(2, "WV-TEST pw drop splash", 2022, "Physical Review Fluids", [["Cee", "Ola"]]);
        await item(3, "WV-TEST pw jet breakup", 2022, "Journal of Fluid Mechanics", [["Bee", "Ze"]]);
        await item(4, "WV-TEST pw soft drops", 2024, "Soft Matter", []);
        // The publications are matched through the References' index (people-wtable.spec.js says why it is flushed).
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Ondine", "Lia");
        rec.check = false;
        rec.events = [{ id: "e-pw1", date: "2026-05-16", what: "Seminar", where: "Hydrohall" }];   // a card above the split, whose head folds
        bee = await wv._wvPeopleCreate("Bee", "Ze");
        bee.check = false;
        await wv._wvPeopleSave([rec, bee]);
        const work = (i, title, year, v, authors) => ({ id: W(i), doi: "10.5555/wv-pw-" + i, title, year, venue: v, authors, nAuthors: authors.length, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T07:00:00.000Z", raw: {}, worksCount: 6, works: [
            work(1, "WV-TEST pw bubble rings", 2020, "Journal of Fluid Mechanics", ["Lia Ondine", "Ze Bee"]),
            work(2, "WV-TEST pw drop splash", 2022, "Physical Review Fluids", ["Lia Ondine", "Ola Cee"]),
            work(3, "WV-TEST pw jet breakup", 2022, "Journal of Fluid Mechanics", ["Lia Ondine", "Ze Bee"]),
            work(4, "WV-TEST pw soft drops", 2024, "Soft Matter", ["Lia Ondine"]),
            work(5, "WV-TEST pw films", 2023, "Journal of Fluid Mechanics", ["Lia Ondine", "Z. Bee"]),
            work(6, "WV-TEST pw sheets", 2019, "Physical Review Fluids", ["Lia Ondine", "Ola Cee"]),
        ] });
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await pageReady();
    });

    after(async function () {
        try { const w = pop(); if (w) w.close(); } catch (e) {}
        try { Services.prefs.clearUserPref("extensions.zotero.weavero.people.pubsWindow"); } catch (e) {}
        try { clear(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, bee]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("Move to New Window: the list in a window of its own, the page's line with Show Window and Bring Back; the title names the researcher", async function () {
        clear();
        await pageReady();
        const w = await openWin();
        assert.isNull(q("[data-wv-pp-sec='works']"), "no list left in the page");
        const hold = q("[data-wv-pp-sec='works-away'] .wv-pp-pophold");
        assert.isOk(hold, "the page's line where the list was");
        assert.strictEqual(hold.getAttribute("role"), "status");
        assert.isOk(hold.querySelector("[data-wv-pp-pop='show']"), "Show Window");
        assert.isOk(hold.querySelector("[data-wv-pp-pop='back']"), "Bring Back");
        // The list away, the page's bottom pane shows its other tab, the Academic Family Tree, by itself (treetab140); the
        // line is on the Publications' tab.
        const main = q(".wv-pp-main[data-wv-pp-record]");
        assert.isOk(q(".wv-pp-main > .wv-split"), "the split stays");
        const pane = hold.closest(".wv-pp-bpane");
        assert.isOk(pane && pane.parentElement === main, "the line in the bottom pane");
        assert.strictEqual(pane.getAttribute("data-wv-pp-ptab"), "tree", "the Family Tree's tab by itself");
        wv._wvPeoplePtabSet(win, "works");
        assert.isTrue(hold.getClientRects().length > 0, "the Publications' tab says where they are");
        assert.isNull(q("[data-wv-pp-sec='works-away'] [data-wv-pp-cardhead]"), "the line does not fold");
        const card = q(".wv-pp-ptop [data-wv-pp-cardhead]");
        assert.isOk(card, "the cards' heads fold");
        const sec = card.closest(".wv-pp-sec");
        const was = sec.hasAttribute("data-wv-pp-folded");
        await click(card);
        assert.notStrictEqual(sec.hasAttribute("data-wv-pp-folded"), was, "a click on a card's head folds it");
        await click(card);
        assert.strictEqual(sec.hasAttribute("data-wv-pp-folded"), was, "and back");
        assert.isOk(await wvT.waitFor(() => (/Lia Ondine/.test(w.document.title) ? true : null), 3000, 50), "the title names the researcher: " + w.document.title);
        assert.include(w.document.title, "Publications");
        assert.isOk(pq("#wv-pp-pop-root [data-wv-pp-sec='works'] > .wv-pp-sectitle > [data-wv-pp-pop='back']"), "Bring Back on the window's head");
        assert.isOk(pq("#wv-pp-pop-root [data-wv-pp-wsearch]"), "the list's toolbar: the search field");
        assert.isOk(pq("#wv-pp-pop-root [data-wv-pp-wfunnel]"), "the funnel");
        assert.isOk(pq("#wv-pp-pop-root .wv-pp-ip"), "the item pane beside the table");
        assert.isOk(w.document.getElementById("wv-pp-pop-style"), "the Researchers tab's sheet in the window");
        // Open again: the same window, brought to the front.
        assert.strictEqual(wv._wvPpPopOpen(win), w, "one window per main window");
        // The head's right-click menu holds the entry too (Zotero's tab menu's words).
        const menu = wv._wvPeoplePsplitMenu(win, 20, 20);
        try {
            assert.isOk(menu && menu.querySelector("#wv-pp-pmenu-window[data-wv-pp-pmenu='window']"), "Move to New Window in the head's menu");
        }
        finally { try { menu.hidePopup(); menu.remove(); } catch (e) {} }
    });

    it("the page's overview filters the window's list, live; the window's funnel clears them and the page follows", async function () {
        if (!pop()) await openWin();
        clear();
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 && bar(2022) ? true : null), 8000, 50), "every publication");
        await click(bar(2022));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify([W(2), W(3)]) ? true : null), 5000, 50), "2022's publications in the window: " + JSON.stringify(pids()));
        assert.strictEqual(q("[data-wv-pp-track='main'] .wv-pp-wkslot[data-wv-pp-year='2022']").getAttribute("data-wv-pp-fstate"), "in", "the page's bar marked");
        const years = () => Array.from(root().querySelectorAll("[data-wv-pp-track='main'] .wv-pp-wkpick")).map((el) => el.textContent).join(" ");
        assert.strictEqual(years(), "2022", "and its year under it");
        await click(bar(2022));
        assert.isOk(await wvT.waitFor(() => (years() === "" ? true : null), 5000, 50), "let go: " + years());
        await click(chip("Bee, Ze"));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify([W(1), W(3), W(5)]) ? true : null), 5000, 50), "Bee's in the window: " + JSON.stringify(pids()));
        await click(venue("Journal of Fluid Mechanics"));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify([W(1), W(3), W(5)]) ? true : null), 5000, 50), "and the journal (AND)");
        await click(venue("Journal of Fluid Mechanics"));
        // The other way: the window's funnel holds the co-author, its tile clears it, the page's chip follows.
        const w = pw();
        // The journal's click draws the window again and changes none of the ids waited for above: its toolbar comes once
        // the cache is read (absent once on 11.0, run gsqrow141i, 2026-12-23).
        const funnel = await wvT.waitFor(() => pq("#wv-pp-pop-root [data-wv-pp-wfunnel]"), 5000, 20);
        assert.isOk(funnel, "the window's funnel");
        funnel.click();
        const popup = await wvT.waitFor(() => w.document.getElementById("wv-pp-wfilter-popup"), 5000, 50);
        assert.isOk(popup, "the funnel's popup, in the window");
        const tile = popup.querySelector("[data-wv-pp-wfkey='coauthor'][data-wv-pp-wfval='Bee, Ze']");
        assert.isOk(tile, "the co-author's tile");
        tile.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 ? true : null), 5000, 50), "cleared in the window's funnel");
        assert.isOk(await wvT.waitFor(() => (chip("Bee, Ze") && !chip("Bee, Ze").getAttribute("data-wv-pp-fstate") ? true : null), 5000, 50), "the page's chip follows");
        const p2 = w.document.getElementById("wv-pp-wfilter-popup");
        if (p2) p2.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        // The window's search is the page's view's.
        const s = await wvT.waitFor(() => pq("#wv-pp-pop-root [data-wv-pp-wsearch]"), 5000, 20);
        s.value = "splash";
        s.dispatchEvent(new w.Event("input", { bubbles: true }));
        s.dispatchEvent(new w.Event("command", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify([W(2)]) ? true : null), 5000, 50), "the search filters the window: " + JSON.stringify(pids()));
        assert.strictEqual(wv._wvPeopleViewOf(win).wk.q, "splash", "in the tab's view");
        clear();
    });

    // Seen on the window's pictures of run popw4 (2026-12-22): the search field an empty box on Zotero 11 (its element
    // not defined in a basic viewer), the active filters' chips without their look (Weavero's main sheet not there).
    it("the window's search field is a real field: typed words filter the list", async function () {
        if (!pop()) await openWin();
        clear();
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 && chip("Bee, Ze") ? true : null), 8000, 50), "every publication");
        // clear() draws the window again: the field that stays, not the one about to go (the table's ids are read before).
        let last = null;
        const s = await wvT.waitFor(() => {
            const el = pq("#wv-pp-pop-root [data-wv-pp-wsearch]");
            const same = !!el && el === last;
            last = el;
            return same ? el : null;
        }, 8000, 250);
        assert.isOk(s, "the search field");
        // Folded to its magnifier in a narrow window (taboneline150): opened by it.
        const mag = pq("#wv-pp-pop-root [data-wv-pp-tfind]");
        if (mag && mag.getClientRects().length) mag.click();
        // Its own inner field: `value` alone is a plain property on an element nobody defined.
        assert.isOk(s.inputField && s.inputField.getBoundingClientRect().width > 40, "a field in it");
        assert.isOk(s.inputField.placeholder, "its words at rest");
        s.inputField.value = "sheets";
        s.inputField.dispatchEvent(new (pw().Event)("input", { bubbles: true, composed: true }));
        try {
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify([W(6)]) ? true : null), 5000, 50), "typed words filter: " + JSON.stringify(pids()));
        }
        finally { clear(); }
    });

    // safe140, second reading: the tab waited for an input method (people-table.spec.js), its Publications window did not.
    it("the window's search while an input method composes: the field stays, whatever asks for a redraw; drawn once it has done", async function () {
        if (!pop()) await openWin();
        clear();
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 && chip("Bee, Ze") ? true : null), 8000, 50), "every publication");
        const field = () => pq("#wv-pp-pop-root [data-wv-pp-wsearch]");
        let last = null;
        const s = await wvT.waitFor(() => { const el = field(), same = !!el && el === last; last = el; return same ? el : null; }, 8000, 250);
        assert.isOk(s && s.inputField, "fixture: the field");
        const send = (type) => s.inputField.dispatchEvent(new (pw().CompositionEvent)(type, { bubbles: true, composed: true }));
        try {
            send("compositionstart");
            wv._wvPpPopDraw(win);
            assert.strictEqual(field(), s, "the same field after a redraw from elsewhere");
            assert.isTrue(s.isConnected);
        }
        finally { send("compositionend"); }
        assert.isOk(await wvT.waitFor(() => (!s.isConnected && field() ? true : null), 5000, 30), "then drawn");
    });

    it("the window's filter chips and Clear all look as the page's", async function () {
        if (!pop()) await openWin();
        clear();
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 && chip("Bee, Ze") ? true : null), 8000, 50), "every publication");
        await click(chip("Bee, Ze"));
        try {
            const look = (doc) => {
                const of = (sel, ...props) => {
                    const el = doc.querySelector(".wv-pp-sec[data-wv-pp-sec='works'] " + sel);
                    const cs = el && doc.defaultView.getComputedStyle(el);
                    return cs ? Object.fromEntries(props.map((p) => [p, cs[p]])) : null;
                };
                return {
                    chip: of(".wv-filter-chip", "display", "borderTopWidth", "borderTopLeftRadius", "fontSize"),
                    remove: of(".wv-chip-remove", "paddingLeft", "fontSize"),
                    clear: of(".wv-filter-clear", "paddingTop", "paddingLeft", "borderTopWidth", "fontSize"),
                };
            };
            assert.isOk(await wvT.waitFor(() => pq("#wv-pp-pop-root .wv-filter-chip"), 5000, 50), "the co-author's chip");
            const inWindow = look(pw().document);
            const w = pw();
            pq("#wv-pp-pop-root [data-wv-pp-pop='back']").click();
            await closed(w);
            assert.isOk(await wvT.waitFor(() => q("[data-wv-pp-sec='works'] .wv-filter-chip"), 8000, 50), "the chip in the page");
            assert.deepEqual(inWindow, look(win.document), "the window's as the page's");
            // `inline-flex` in the sheet; "flex" as an item of the chips' row. "block" without the sheet.
            assert.strictEqual(inWindow.chip.display, "flex");
        }
        finally { clear(); }
    });

    // The viewer's load handler reads its <browser>, taken away before it ran: an error in the console at each opening
    // (window audit, 2026-12-22).
    // Study r3-keyboard, "could not decide" (2026-12-23), with real keys. Zotero's viewer closes on Ctrl+W, not Escape.
    it("the window from the keyboard: Tab reaches its controls; the funnel's popup takes the focus, Alt+Enter excludes, Escape closes the popup and not the window", async function () {
        clear();
        await pageReady();
        const w = pw() || await openWin();
        const front = await wvT.front(w);
        const at = () => w.document.activeElement, popup = () => w.document.getElementById("wv-pp-wfilter-popup");
        const f = () => pq("[data-wv-pp-wfunnel]");
        for (let i = 0; i < 30 && at() !== f(); i++) wvT.realKey(w, "Tab");
        assert.strictEqual(at(), f(), "Tab reaches the funnel");
        wvT.realKey(w, "Enter");
        assert.isOk(await wvT.waitFor(() => popup(), 3000, 20), "its popup (the window " + front + ", the focus on " + (at() && at().outerHTML || "").slice(0, 120) + ")");
        assert.isTrue(popup() === at() || popup().contains(at()), "the focus in it");
        const tile = () => popup().querySelector("[data-wv-pp-wfkey='year'], [data-wv-pp-wfkey='venue']");
        const k = tile().getAttribute("data-wv-pp-wfkey");
        tile().focus();
        wvT.realKey(w, "Enter", { alt: true });
        const v = wv._wvPeopleViewOf(win);
        assert.isOk(await wvT.waitFor(() => (v.wk.exc && v.wk.exc[k] ? true : null), 3000, 20), "excluded: " + JSON.stringify(v.wk));
        wvT.realKey(w, "Escape");
        assert.isNull(popup(), "the popup closed");
        assert.isFalse(w.closed, "the window stays");
        assert.strictEqual(at(), f(), "back on the funnel");
        clear();
    });

    it("opening the window leaves no error from Zotero's viewer script", async function () {
        const was = pw();
        if (was) { pq("#wv-pp-pop-root [data-wv-pp-pop='back']").click(); await closed(was); }
        const seen = [];
        const on = { observe(m) { try { const t = String(m.message); if (/basicViewer\.js/.test(t)) seen.push(t.slice(0, 200)); } catch (e) {} } };
        Services.console.registerListener(on);
        try {
            const w = await openWin();
            assert.isOk(await wvT.waitFor(() => (!w.document.getElementById("browser") ? true : null), 3000, 20), "the viewer's browser away");
            await wvT.sleep(100); // fixed-wait: the console's messages are handed over in their own turn
            assert.deepEqual(seen, [], "no error of the viewer's");
        }
        finally { Services.console.unregisterListener(on); }
    });

    // Zotero 11's items-toolbar margin (-4 px) moved them out of the list; the window's section cut them there.
    // Its first one was Ask Semantic Scholar until gsqrow141 (now on its line of the identifiers): a source's figures since.
    // On the line of the tabs, at its end, since taboneline150.
    it("the list's tools end at the table's right edge, in the window and in the page; the figures inside its width, the page's in the Overview", async function () {
        const c = await wv._wvPeopleCacheRead(rec.id);
        await wv._wvPeopleCacheWrite(rec.id, { ...c, s2: { id: "88160001", name: "", url: "https://www.semanticscholar.org/author/88160001", h: 3, cites: 9, papers: 6, date: "2026-12-22" } });
        wv._wvPeopleWorksForget(rec.id);
        wv._wvPeopleRenderAll();
        if (!pop()) await openWin();
        clear();
        const lefts = (doc) => {
            const at = (sel) => { const el = doc.querySelector(".wv-pp-sec[data-wv-pp-sec='works'] " + sel); return el && el.getClientRects().length ? el.getBoundingClientRect() : null; };
            const f = at("[data-wv-pp-wfunnel]"), t = at(".wv-pp-wtable"), s2 = at(".wv-pp-stats") || (doc.querySelector("[data-wv-pp-sec='ids'] .wv-pp-idfig") || { getBoundingClientRect: () => null }).getBoundingClientRect(), back = at(".wv-pp-sectitle [data-wv-pp-pop='back']");
            // In the window Bring Back ends the line (taboneline150), the funnel right before it.
            return { gap: back && f ? back.left - f.right : 0, first: back ? back.right : f && f.right, table: t && t.right, figures: s2 && t && s2.left >= t.left - 0.6 && s2.right <= t.right + 0.6 ? 1 : 0 };
        };
        const ready = (get) => wvT.waitFor(() => { const l = lefts(get()); return l.first > 0 && l.table > 0 && l.figures > 0 ? l : null; }, 8000, 50);
        const inWindow = await ready(() => pw().document);
        assert.isOk(inWindow, "the window's figures and table");
        assert.closeTo(inWindow.first, inWindow.table, 0.6, "in the window");
        assert.isTrue(inWindow.gap > 0 && inWindow.gap <= 10, "the funnel beside Bring Back: " + inWindow.gap);
        const w = pw();
        pq("#wv-pp-pop-root [data-wv-pp-pop='back']").click();
        await closed(w);
        const inPage = await ready(() => win.document);
        assert.isOk(inPage, "the page's figures and table");
        assert.closeTo(inPage.first, inPage.table, 0.6, "in the page");
    });

    // pubcircle140 (MJT 2026-12-22 12:40, 12:41): the In Your Libraries circle first, "Title" over the titles' text.
    it("in the window too: the circle first, its ring over it, \"Title\" over the titles' text, wide and narrow", async function () {
        const w = pop() || await openWin();
        clear();
        const size = [w.outerWidth, w.outerHeight];
        const text = (el) => { const rg = w.document.createRange(); rg.selectNodeContents(el); return rg.getBoundingClientRect(); };
        const mid = (el) => { const b = el.getBoundingClientRect(); return b.left + b.width / 2; };
        const H = ".wv-pp-wtable .virtualized-table-header .cell";
        try {
            for (const width of [1100, 560]) {   // 560: the narrowest the window goes (people-popwin.ts minWidth)
                w.resizeTo(width + w.outerWidth - w.innerWidth, 700);
                assert.isOk(await wvT.waitFor(() => (Math.abs(w.innerWidth - width) < 3 ? true : null), 3000, 40), "the window " + width + " px wide inside: " + w.innerWidth + " (outside " + w.outerWidth + ", the screen " + w.screen.availWidth + ")");
                await wvT.sleep(150);   // fixed-wait: the table's own resize.
                const row = await wvT.waitFor(() => pq(".wv-pp-wtable .row[data-wv-pp-work]"), 8000, 40);
                assert.isTrue(pq(H).classList.contains("lib"), "the circle's column first");
                assert.isTrue(row.firstElementChild.classList.contains("lib"), "in the rows too");
                const at = w.innerWidth + " px";
                assert.closeTo(text(pq(H + ".title .label")).left, text(row.querySelector(".wv-pp-wtitle")).left, 0.5, at + ": the word Title over the text");
                assert.closeTo(mid(pq(H + ".lib .wv-pp-wthmark")), mid(row.querySelector(".wv-pp-wmark")), 0.5, at + ": the ring over the circle");
            }
        }
        finally { w.resizeTo(size[0], size[1]); }
    });

    // The basic viewer has no tooltip for HTML titles; Zotero's table brings one (virtualized-table.js _setXulTooltip).
    it("the window's titles have a tooltip to show them", async function () {
        if (!pop()) await openWin();
        const w = pw();
        const b = await wvT.waitFor(() => pq("#wv-pp-pop-root [data-wv-pp-wfunnel]"), 8000, 50);
        const tip = w.document.getElementById(w.document.documentElement.getAttribute("tooltip"));
        assert.strictEqual(tip && tip.localName, "tooltip", "the window's tooltip");
        let ev = null;
        b.addEventListener("mousemove", (e) => { ev = e; }, { once: true });
        b.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true }));
        try {
            tip.openPopup(b, { position: "after_start", triggerEvent: ev });
            assert.isOk(await wvT.waitFor(() => (tip.state === "open" ? true : null), 3000, 20), "it opens on a title: " + tip.state);
            assert.strictEqual(tip.getAttribute("label"), b.getAttribute("title"), "with the title's words");
        }
        finally { tip.hidePopup(); }
    });

    it("a double-click opens in the main window (Zotero's viewItems there); the selection is the tab's", async function () {
        if (!pop()) await openWin();
        clear();
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 ? true : null), 8000, 50), "every publication");
        const w = pw();
        const order = wv._wvPeopleWtProbe(w).ids;
        const at = order.indexOf(W(1));
        assert.isAtLeast(at, 0, "the library's paper in the window's table");
        const zp = win.ZoteroPane;
        const had = Object.prototype.hasOwnProperty.call(zp, "viewItems");
        const old = zp.viewItems;
        const seen = [];
        zp.viewItems = (items) => { seen.push(items.map((i) => i.id)); return Promise.resolve(); };
        try {
            wv._wvPeopleWtActivate(w, at, new w.MouseEvent("dblclick"));
            assert.isOk(await wvT.waitFor(() => (seen.length ? true : null), 3000, 20), "viewItems of the main window called");
            assert.deepEqual(seen[0], [made[0].id], "the row's item");
        }
        finally { if (had) zp.viewItems = old; else delete zp.viewItems; }
    });

    // Alignment study 2026-12-23, finding 1: with two main windows, the paper went into the other one's collection.
    it("Add in this window saves into the collection of its own main window, not of another one", async function () {
        if (!pop()) await openWin();
        const L = Zotero.Libraries.userLibraryID, cols = [];
        for (const name of ["WV-TEST pw own", "WV-TEST pw other"]) {
            const c = /** @type {any} */ (new Zotero.Collection());
            c.libraryID = L; c.name = name;
            await c.saveTx();
            cols.push(c);
        }
        const back = win.Zotero_Tabs.selectedID;
        const B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        try {
            await win.ZoteroPane.collectionsView.selectByID("C" + cols[0].id);
            assert.isOk(await wvT.waitFor(() => (B.ZoteroPane.collectionsView.getRowIndexByID("C" + cols[1].id) !== false ? true : null), 8000, 50), "the second window lists it");
            // Until it holds: a window just opened selects its library late (Zotero 10).
            const cv = B.ZoteroPane.collectionsView, is = () => { const r = cv.selectedTreeRow; return !!(r && r.isCollection() && r.ref.id === cols[1].id); };
            for (let i = 0, ok = false; i < 20 && !ok; i++) {
                await cv.selectByID("C" + cols[1].id);
                await wvT.sleep(250);   // fixed-wait: room for the window's own late selection
                ok = is();
            }
            assert.isTrue(is(), "the second window keeps its collection");
            assert.deepEqual(wv._wvAmTarget(pw()), { libraryID: L, collectionID: cols[0].id }, "its own main window's");
            assert.include(wv._wvAmEntryLabel(pw()), "WV-TEST pw own", "the button's words");
            assert.deepEqual(wv._wvAmTarget(B), { libraryID: L, collectionID: cols[1].id }, "the other window: its own");
        }
        finally {
            B._wvSavedParkClose = true; B.close();
            await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000);
            try { await win.ZoteroPane.collectionsView.selectLibrary(L); } catch (e) {}
            if (win.Zotero_Tabs.selectedID !== back) win.Zotero_Tabs.select(back);
            for (const c of cols) await c.eraseTx();
        }
    });

    it("another researcher in the tab: the window follows; the tab's table: the window says none is open", async function () {
        if (!pop()) await openWin();
        wv._wvPeopleTabOpen(win, { personID: bee.id });
        assert.isOk(await wvT.waitFor(() => (wv._wvPpPopProbe(win).rec === bee.id ? true : null), 8000, 50), "Bee's in the window: " + JSON.stringify(wv._wvPpPopProbe(win)));
        assert.isOk(await wvT.waitFor(() => (/Ze Bee/.test(pw().document.title) ? true : null), 3000, 50), "the title follows: " + pw().document.title);
        const v = wv._wvPeopleViewOf(win);
        v.sel = null;
        try {
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pq("#wv-pp-pop-root > [data-wv-pp-popnone]") ? true : null), 5000, 50), "no researcher open: the window's line");
            assert.isOk(await wvT.waitFor(() => (!/Ze Bee/.test(pw().document.title) ? true : null), 3000, 50), "the title names none: " + pw().document.title);
        }
        finally { wv._wvPeopleTabOpen(win, { personID: rec.id }); }
        assert.isOk(await wvT.waitFor(() => (wv._wvPpPopProbe(win).rec === rec.id && pids() && pids().length === 6 ? true : null), 15000, 50), "back on the first researcher");
    });

    it("Bring Back: the window closed, the list in the page with its filters; nothing of the window left; its size kept", async function () {
        if (!pop()) await openWin();
        clear();
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 && bar(2022) ? true : null), 8000, 50), "every publication, the page's year bars");
        await click(bar(2022));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify([W(2), W(3)]) ? true : null), 5000, 50), "filtered in the window");
        const w = pw();
        pq("#wv-pp-pop-root [data-wv-pp-pop='back']").click();
        await closed(w);
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-sec='works']") && wv._wvPeopleWtProbe(win) ? true : null), 8000, 50), "the list back in the page");
        assert.isNull(q("[data-wv-pp-sec='works-away']"), "the line gone");
        assert.strictEqual(q(".wv-pp-main > .wv-pp-bpane").getAttribute("data-wv-pp-ptab"), "works", "their tab shown");
        assert.isOk(q(".wv-pp-main > .wv-split"), "the split's handle");
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(wv._wvPeopleWtProbe(win).ids.slice().sort()) === JSON.stringify([W(2), W(3)]) ? true : null), 5000, 50), "the filter kept: " + JSON.stringify(wv._wvPeopleWtProbe(win).ids));
        const g = String(Zotero.Prefs.get("weavero.people.pubsWindow") || "");
        assert.isOk(g && JSON.parse(g).w >= 400, "its size and place kept: " + g);
        clear();
    });

    it("the window's own close docks the list back; the tab's close closes the window", async function () {
        clear();
        await pageReady();
        let w = await openWin();
        w.close();
        await closed(w);
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-sec='works']") ? true : null), 8000, 50), "docked back by the window's close");
        w = await openWin();
        // safe140 (review140 area 2, minor): a window only moved sends no event, and its place was not kept here.
        await wvT.sleep(800);   // fixed-wait: what its opening kept, 500 ms after the last resize.
        Zotero.Prefs.clear("weavero.people.pubsWindow");
        const t = wv._wvPeopleTabOf(win);
        win.Zotero_Tabs.close(t.id);
        await closed(w);
        assert.match(String(Zotero.Prefs.get("weavero.people.pubsWindow") || ""), /"x":/, "its place kept, closed with the tab too");
        // The page again for the rest of the file.
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await pageReady();
    });

    // The window beside the page and the page's line, light and dark (design review): only when WV_TEST_OUT names a
    // folder (.claude/rules/tests.md), as <WV_TEST_OUT>/popwin-shots/<what>-<light|dark>-z<major>.png.
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "popwin-shots") : ""; }
        catch (e) { return ""; }
    };
    async function shot(w, el, name) {
        await wvT.sleep(300); // fixed-wait: the theme's repaint
        const r = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: w.innerWidth, height: w.innerHeight };
        const rect = new w.DOMRect(Math.max(0, r.left), Math.max(0, r.top), Math.max(1, r.width), Math.max(1, r.height));
        const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(rect, 1, "white");
        const c = w.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(shotDir(), name + "-z" + major() + ".png"), bytes);
    }

    it("pictures of the window and the page's line, light and dark (only with WV_TEST_OUT)", async function () {
        if (!shotDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        try {
            clear();
            await pageReady();
            const w = await openWin();
            w.resizeTo(1100, 760);
            await click(chip("Bee, Ze"));
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => w.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                await shot(w, null, "window-filtered-" + tone);
                await shot(win, q("[data-wv-pp-track='main']") || root(), "page-" + tone);
                w.resizeTo(520, 700);
                await shot(w, null, "window-narrow-" + tone);
                w.resizeTo(1100, 760);
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} clear(); }
    });
});
