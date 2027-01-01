/* global describe, it, before, after, assert, Zotero, wvT */

// A researcher's publications (Researchers tab), the list's redraws (review of 1.4.0, 2026-12-18): the list is
// drawn again by its search field, the star and Look Up Online Again, and the selected publication is selected
// again. That second selection scrolled the page to it: with the 3rd publication selected, a redraw at the end of
// the list threw the page back to its top.
// ppcols140 part 7 (MJT 2026-12-20 15:34 "Zotero-style table"): the list is Zotero's VirtualizedTable, every work a
// row (no "N more"), scrolling inside past 20 rows; the same promises hold for the page AND the table's own scroll.

describe("Weavero — Researchers: the publications list drawn again leaves the page where it is", function () {
    this.timeout(90000);
    const N = 130;
    const ABS = "An invented abstract about splashes. " + Array.from({ length: 150 }, (_, i) => "word" + i).join(" ") + ".";
    let wv, win, rec;
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const host = () => q("[data-wv-pp-works='openalex'] .wv-pp-wtable");
    const vt = () => { const h = host(); return h ? h.querySelector(".virtualized-table") : null; };
    const body = () => { const h = host(); return h ? h.querySelector(".virtualized-table-body") : null; };
    const probe = () => wv._wvPeopleWtProbe(win);
    const ids = () => (probe() || { ids: [] }).ids;
    const rowOf = (id) => { const h = host(); return h ? h.querySelector(".row[data-wv-pp-work='" + id + "']") : null; };
    const mouse = (el, type, o) => el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {})));
    /** A click on a row, as VirtualizedTable selects: on the release. */
    const press = async (el) => { mouse(el, "mousedown"); mouse(el, "mouseup"); await wvT.sleep(60); };   // fixed-wait: React.
    const key = async (k, o) => { vt().dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o || {}))); await wvT.sleep(60); };   // fixed-wait: one animation frame (onSelection) and React.
    const selected = () => { const p = probe(); return p && p.sel >= 0 ? p.ids[p.sel] : null; };
    /** The page opened, its table holding every publication, nothing selected, at the top. */
    const open = async () => {
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (probe() && probe().tree && ids().length === N && rowOf(ids()[0]) ? true : null), 15000, 50), "the table of " + N + " (" + ids().length + ")");
        // A library index under way draws the page again when it ends: settled first.
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 15000, 50), "the library index settled");
        assert.isOk(await wvT.waitFor(() => (host() && host().isConnected && ids().length === N ? true : null), 15000, 50), "still " + N);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { Zotero.Prefs.clear("weavero.people.workColumns"); } catch (e) {}
        // psplit140: the page's Publications pinned below the cards; this spec is about the table, so it gets most of
        // the test window's height (1000 x 600): 80 % (the default is half).
        Zotero.Prefs.set("weavero.people.psplit", 800);
        rec = await wv._wvPeopleCreate("Workscroll", "Ana");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = Array.from({ length: N }, (_, i) => ({ id: "W89000" + String(1000 + i), doi: "10.5555/wv-workscroll-" + i, title: "Drop impact number " + (i + 1) + (i % 2 ? " with a very long title".repeat(12) : ""), year: 2025 - Math.floor(i / 10),
            venue: "Journal of Fluid Mechanics", authors: ["Ana Workscroll"], nAuthors: 1, type: "journalArticle", abstract: ABS, volume: String(100 + i), issue: "", pages: "A" + i, cited: i }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-17T21:00:00.000Z", raw: {}, works, worksCount: N });
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { Zotero.Prefs.clear("weavero.people.workColumns"); } catch (e) {}
        try { Zotero.Prefs.clear("weavero.people.psplit"); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    // The list's own redraws (the search, the funnel, a sort). A whole page drawn again (_wvPeopleTabRender) puts the
    // page back at its top before part 7 too (cut A, 2026-12-20 16:36: 2280 -> 0, the new page 563 px tall when its
    // scroll is restored): not this list's, said in the report.
    it("a redraw with the 3rd publication selected: the page and the table stay where they are", async function () {
        await open();
        assert.isNull(q("[data-wv-pp-wmore]"), "no \"N more\": every work is a row");
        await press(rowOf(ids()[2]));
        const sel = selected();
        assert.equal(sel, ids()[2], "the 3rd selected");
        const b = body();
        b.scrollTop = b.scrollHeight;
        assert.isAbove(b.scrollTop, 0, "fixture: the table scrolled inside");
        await wvT.sleep(60);   // fixed-wait: the virtual list draws the rows now in view.
        // psplit140: in the view mode the Publications are pinned under the cards, the page itself does not scroll;
        // the part that does is the cards', a column of it. Scrolled to its end, it must stay there too.
        const top = q(".wv-pp-main > .wv-pp-ptop .wv-pp-track-profile");
        const outer = top || page();
        if (top) top.scrollTop = top.scrollHeight;
        else host().scrollIntoView({ block: "end" });
        const at = outer.scrollTop, inner = b.scrollTop;
        if (!top || top.scrollHeight > top.clientHeight + 1) assert.isAbove(at, 0, "fixture: the cards / the page scrolled (" + at + ")");
        if (top) assert.equal(page().scrollTop, 0, "the page itself not scrolled");
        assert.isNull(rowOf(sel), "fixture: the 3rd publication out of the table's view");
        // A search every title matches, then a sort that keeps the order: each draws the list again.
        const field = q("[data-wv-pp-wsearch]");
        field.value = "impact";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        await wvT.sleep(60);   // fixed-wait: React.
        assert.equal(ids().length, N, "every title has the word");
        assert.equal(outer.scrollTop, at, "the page's scroll position after the search");
        assert.equal(body().scrollTop, inner, "the table's own scroll position after the search");
        assert.equal(selected(), sel, "still selected");
        wv._wvPeopleWtSortSet(win, "year", -1);
        await wvT.sleep(60);   // fixed-wait: React.
        assert.equal(outer.scrollTop, at, "the page's scroll position after a sort");
        assert.equal(body().scrollTop, inner, "the table's own scroll position after a sort");
        assert.equal(selected(), sel, "still selected after a sort");
        field.value = "";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
    });

    // Found by reading (31 Dec 2026): Zotero's list hears of a scroll at the next frame, and a redraw in that same frame wrote
    // the place before it back: a wheel notch just after a word typed was lost.
    it("a scroll and a redraw in the same frame: the list stays where it was scrolled, its rows drawn there", async function () {
        const there = async (why, act) => {
            body().scrollTop = 0;
            await wvT.sleep(100);   // fixed-wait: the list hears of it.
            body().scrollTop = 400;
            assert.closeTo(body().scrollTop, 400, 1, "fixture: it scrolls");
            act();
            await wvT.sleep(100);   // fixed-wait: the next frames.
            assert.isOk(await wvT.waitFor(() => (host() && host().isConnected && ids().length === N && body().clientHeight > 0 ? true : null), 15000, 50), "fixture: the list, " + why);
            await wvT.sleep(300);   // fixed-wait: whatever the page still draws.
            assert.closeTo(body().scrollTop, 400, 1, why);
            const v = body().getBoundingClientRect(), y = v.top + v.height / 2;
            assert.isTrue(Array.from(host().querySelectorAll(".row")).some((r) => { const b = r.getBoundingClientRect(); return b.top <= y && b.bottom >= y; }), why + ": a row in the middle");
        };
        await open();
        await there("the list drawn again", () => wv._wvPeopleWtSortSet(win, "year", -1));
        await there("the page drawn again", () => wv._wvPeopleTabRender(win));
        // The other way round: a list hidden for a while, or taken out and put in again, can come back at 0; the redraw gives it
        // its place. What it read before the redraw is in this case's name.
        const read = [];
        for (const [why, lose] of /** @type {[string, (h: any) => Promise<void> | void][]} */ ([
            ["hidden and shown again", async (h) => { h.style.display = "none"; await wvT.sleep(100); h.style.display = ""; }],   // fixed-wait: frames without it.
            ["taken out and put in again", (h) => { const p = h.parentNode, next = h.nextSibling; h.remove(); p.insertBefore(h, next); }],
        ])) {
            body().scrollTop = 400;
            await wvT.sleep(100);   // fixed-wait: the list hears of it.
            assert.closeTo(body().scrollTop, 400, 1, "fixture: scrolled");
            await lose(host());
            read.push(why + ": " + Math.round(body().scrollTop));
            wv._wvPeopleWtSortSet(win, "year", -1);
            await wvT.sleep(100);   // fixed-wait: the next frames.
            assert.closeTo(body().scrollTop, 400, 1, why);
        }
        this.test.title += " [read before the redraw: " + read.join("; ") + "]";
    });

    it("the search field with a publication far down selected: the page does not leave the field", async function () {
        await open();
        vt().focus();
        await key("End");
        const far = selected();
        assert.equal(far, ids()[N - 1], "fixture: the last one selected");
        page().scrollTop = 0;
        const field = q("[data-wv-pp-wsearch]");
        field.focus();
        field.value = "drop";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        await wvT.sleep(60);   // fixed-wait: React.
        assert.equal(ids().length, N, "every title has the word");
        assert.equal(page().scrollTop, 0, "the scroll position after a letter typed");
        assert.equal(selected(), far, "still selected");
        field.value = "";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
    });

    // Review of 1.4.0, 2026-12-18: the list's keys stopped at any Ctrl / Cmd, so only Shift+Enter had a modifier.
    // In the table (part 7) Enter is VirtualizedTable's onActivate with or without Ctrl; Ctrl+Down only moves the
    // focus in a multi-select table -- the table is one since popwin140 cut 2 (issue #86), as the items list: the
    // selection stays on its row, the focus moves (Zotero's items tree does the same).
    it("Enter and Ctrl+Enter (Cmd on macOS) open the selected publication; Ctrl with another key does nothing", async function () {
        await open();
        await press(rowOf(ids()[1]));
        const own = Object.prototype.hasOwnProperty.call(wv, "_launchURL"), orig = wv._launchURL, seen = [];
        wv._launchURL = (u) => { seen.push(u); };
        const accel = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };
        try {
            vt().focus();
            await key("Enter");
            assert.lengthOf(seen, 1, "Enter: a work not in the libraries opens on the web");
            await key("Enter", accel);
            assert.lengthOf(seen, 2, "Ctrl+Enter opens it too");
            assert.equal(seen[1], seen[0]);
            const sel = selected();
            await key("ArrowDown", accel);
            assert.deepEqual(probe().picked, [sel], "Ctrl+Down leaves the selection as it was (the focus moves, the items list's way)");
        }
        finally { if (own) wv._launchURL = orig; else delete wv._launchURL; }
    });

    it("the arrow keys still bring the publication they select into view", async function () {
        await open();
        await press(rowOf(ids()[0]));
        vt().focus();
        await key("End");
        assert.equal(selected(), ids()[N - 1], "End: the last one");
        const row = await wvT.waitFor(() => rowOf(ids()[N - 1]), 4000, 40);
        assert.isOk(row, "the last row drawn");
        const last = row.getBoundingClientRect(), view = body().getBoundingClientRect();
        // Zotero's WindowedList.scrollToRow ends the row at the view's height + 1 px (its "- 1"), the items list's too;
        // the scroll then snaps to a device pixel, 2/3 px at a scale of 1.5: 1.67 px at most there.
        assert.isAtMost(last.bottom, view.bottom + 2, "in the table's view (" + last.bottom + " in " + view.top + "-" + view.bottom + ")");
        assert.isAtLeast(last.top, view.top - 1, "in the table's view");
        await key("Home");
        assert.equal(selected(), ids()[0], "Home: the first one");
        assert.isOk(await wvT.waitFor(() => rowOf(ids()[0]), 4000, 40), "back in view");
    });

    // final301 (2026-12-23): under 760 px the item pane is under the table, and was as high as what it held. With an item
    // in the library a publication's score came 45-150 ms after the selection, and took the row's room; at the page's
    // default split 8 px of the table were left.
    it("the item pane under the table: three whole rows at least, and the row selected stays in view whatever comes late", async function () {
        const item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "WV-TEST drop impact on a pool");
        item.setField("abstractNote", "An invented abstract about drops and pools.");
        await item.saveTx();
        const ip = () => q("[data-wv-pp-sec='works'] .wv-pp-ip");
        const main = () => ip().querySelector(".wv-pp-ip-main");
        /** Two seconds after the selection: the score, and whatever else is late, are there. */
        const settled = async () => { await wvT.waitFor(() => { const w = ip().querySelector("[data-wv-ip-sec='why'], [data-pane*='why']"); return w && w.textContent.length > 60 ? true : null; }, 1500, 40); await wvT.sleep(300); };   // fixed-wait: the pane's last layout.
        const whole = () => { const v = body().getBoundingClientRect(); return Array.from(host().querySelectorAll(".row")).filter((r) => { const b = r.getBoundingClientRect(); return b.top >= v.top - 1 && b.bottom <= v.bottom + 2; }); };
        const seen = (why) => {
            const row = rowOf(selected()), v = body().getBoundingClientRect(), b = row && row.getBoundingClientRect();
            assert.isOk(row, why + ": the row selected is drawn");
            assert.isAtMost(b.bottom, v.bottom + 2, why + ": the row selected not under the table's edge");
            assert.isAtLeast(b.top, v.top - 1, why + ": nor over it");
        };
        /** The pane: its first title line and its buttons whole; a longer title scrolls over them. */
        const fits = (why) => {
            const p = ip().getBoundingClientRect();
            const words = main().querySelector(".wv-pp-ip-words").getBoundingClientRect(), t = main().querySelector(".wv-pp-ip-title");
            assert.isAtMost(t.getBoundingClientRect().top + parseFloat(win.getComputedStyle(t).lineHeight), words.bottom + 1, why + ": the title's first line");
            for (const c of [".wv-pp-ip-words", ".wv-pp-ip-acts > button"]) for (const el of main().querySelectorAll(c)) {
                const b = el.getBoundingClientRect();
                assert.isAbove(b.height, 10, why + ": " + c);
                assert.isAtMost(b.bottom, p.bottom + 0.5, why + ": " + c + " whole in the pane of " + p.height);
            }
        };
        try {
            for (const split of [0, 800, 60]) {
                if (split) Zotero.Prefs.set("weavero.people.psplit", split); else Zotero.Prefs.clear("weavero.people.psplit");
                const at = split ? "split " + split : "default split";
                await open();
                await wvT.sleep(300);   // fixed-wait: the split's floor, measured a few frames after the page.
                assert.isAtLeast(ip().getBoundingClientRect().top, host().getBoundingClientRect().bottom, "fixture: one column, " + win.innerWidth + " px");
                const height = host().getBoundingClientRect().height;
                assert.isAtLeast(whole().length, 3, at + ": rows before a selection");
                await press(whole().pop());
                await settled();
                seen(at + ", a click on the lowest row");
                assert.isAtLeast(whole().length, 3, at + ": rows with a selection");
                assert.closeTo(host().getBoundingClientRect().height, height, 0.5, at + ": the table's height does not follow the pane's content");
                vt().focus();
                for (const k of ["ArrowDown", "End", "ArrowUp"]) { await key(k); await settled(); seen(at + ", " + k); fits(at + ", " + k); }
                assert.closeTo(host().getBoundingClientRect().height, height, 0.5, at + ": nor from paper to paper");
                // More: the pane scrolls inside, the table keeps its rows.
                const more = main().querySelector("[data-wv-pp-ip='abstract'] .wv-refs-card-more"), sections = main().querySelector(".wv-pp-ip-body");
                assert.isFalse(more.hidden, at + ": More");
                const before = sections.scrollHeight;
                for (const w of ["More", "Less"]) {
                    mouse(more, "click");
                    await wvT.sleep(100);   // fixed-wait: the pane's observer.
                    if (w === "More") assert.isAbove(sections.scrollHeight, before, at + ": the whole abstract scrolls in the pane");
                    assert.closeTo(host().getBoundingClientRect().height, height, 0.5, at + ", " + w + ": the table's height");
                    assert.isAtLeast(whole().length, 3, at + ", " + w + ": the table's rows");
                    seen(at + ", " + w);
                }
            }
        }
        finally { Zotero.Prefs.set("weavero.people.psplit", 800); await wvT.erase(item); }
    });
});
