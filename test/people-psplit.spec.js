/* global describe, it, before, after, assert, Zotero, wvT, InspectorUtils, Services, PathUtils, IOUtils */

// A researcher's page, psplit140 (MJT 2026-12-20):
//   - 21:47-21:48, "The filtering by clicking is nice, but too far from the Publications", "Fixed split
//     (Recommended)", "The split between the top and bottom part should be resizable": in the view mode the page is
//     two parts, the cards above (their own scroll), the Publications below, always in view, a row handle between them
//     kept in weavero.people.psplit; each part keeps its floor (a double-click, or a drag far past the top's, folds the
//     top: colfold140, MJT 2026-12-22, people-colfold.spec.js);
//   - 21:55, "The Ctrl+click shortcut should also work to select multiple years": the accelerator adds or takes out a
//     part of the overview, on every kind of part;
//   - 21:56, "Show filter reset buttons, similar to the Weavero funnel above the items tree": the filters on as the
//     items list's chips under the Publications' toolbar, each with its x, Clear all, the funnel's dot;
//   - 21:51, "The tooltip is too wide", "The instructions in the tooltip should not get the same format as the
//     information in it"; 21:53, the chart's readout at once: Weavero's tooltip, what it is then one gesture a line.
// The drag is a real-input-like pointer sequence on the handle (down, moves, up); a synthetic pointer cannot be
// captured (the handle catches that), so it proves the arithmetic and the keeping, not the OS pointer.

describe("Weavero — Researchers: the page's fixed split, its filters' chips, Ctrl+click and tooltips", function () {
    this.timeout(150000);
    let wv, win, doc, rec, size;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const probe = () => wv._wvPeopleWtProbe(win);
    const ids = () => ((probe() || { ids: [] }).ids).slice().sort();
    const W = (i) => "W8814000" + i;
    const ALL = [1, 2, 3, 4, 5, 6].map(W).sort();
    const page = () => q(".wv-pp-main[data-wv-pp-record]");
    const top = () => q(".wv-pp-main > .wv-pp-ptop");
    const pubs = () => q(".wv-pp-main > [data-wv-pp-sec='works']");
    const handle = () => q(".wv-pp-main > .wv-split[data-wv-split='psplit']");
    const ov = (sel) => q("[data-wv-pp-track='main'] [data-wv-pp-libitems] " + sel);
    const slot = (y) => ov(".wv-pp-wkslot[data-wv-pp-year='" + y + "']");
    const bar = (y) => ov(".wv-pp-wkslot[data-wv-pp-year='" + y + "'] .wv-pp-whit");
    const chip = (name) => ov(".wv-pp-cochip[data-wv-pp-coauthor='" + name + "']");
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const H = (el) => el.getBoundingClientRect().height;
    const accel = () => (Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
    const mouse = (el, type, o) => el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {})));
    /** A part of the page, waited for: the year chart is drawn a task AFTER the tab (people.ts _wvPeopleTabRender,
     *  "a timer, not a frame"), so right after any redraw of the tab -- the spec's own, or one a store change sends
     *  (_wvPeopleRenderAll: the file before this one can leave one due) -- its bars are not there yet. Read at once, a
     *  bar was null ("el is null", "slot(...) is null": Z10 pfix1, ptc1; Z11 cf2a, dev81g, 2026-12-17..22). */
    const got = async (get, what) => {
        const el = await wvT.waitFor(() => get() || null, 5000, 20);
        assert.isOk(el, what + ": drawn");
        return el;
    };
    /** A year's bar state ("in", "out" or ""), its bar waited for. */
    const fstate = async (y) => (await got(() => slot(y), "the bar of " + y)).getAttribute("data-wv-pp-fstate") || "";
    /** A click as the hand makes it: down, up, click, with the modifiers; `el` an element, or a getter waited for. */
    const click = async (el, o) => {
        if (typeof el === "function") el = await got(el, "the part clicked");
        const r = el.getBoundingClientRect();
        const at = Object.assign({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, o || {});
        mouse(el, "mousedown", at); mouse(el, "mouseup", at); mouse(el, "click", at);
        await wvT.sleep(60);   // fixed-wait: React draws the table's rows.
    };
    const pref = () => { try { return Zotero.Prefs.get("weavero.people.psplit"); } catch (e) { return undefined; } };
    const clear = () => { const v = wv._wvPeopleViewOf(win); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; v.wfAnchor = null; } wv._wvPeopleTabRender(win); };
    const fresh = async () => {
        clear();
        assert.isOk(await wvT.waitFor(() => (probe() && ids().length === 6 && ov(".wv-pp-cochip") && slot(2022) && handle() ? true : null), 15000, 50), "the page drawn, every publication: " + state());
    };
    /** What the page holds, for a failure's message. */
    const state = () => { try { return JSON.stringify({ ids: ids(), secs: Array.from(root().querySelectorAll(".wv-pp-main > [data-wv-pp-sec]")).map((e) => e.getAttribute("data-wv-pp-sec")), handle: !!handle(), pop: !!(wv._wvPpPopOf && wv._wvPpPopOf(win)) }); } catch (e) { return String(e); } };
    const resize = async (w, h) => {
        win.resizeTo(w, h);
        await wvT.waitFor(() => (Math.abs(win.outerWidth - w) < 30 && Math.abs(win.outerHeight - h) < 30 ? true : null), 4000, 50);
        await wvT.sleep(200);   // fixed-wait: the grid and the container queries settle after the window's resize.
    };
    /** A drag of the handle from its middle to clientY `y`: pointer down, two moves, up. */
    const drag = async (y) => {
        const h = handle();
        const r = h.getBoundingClientRect();
        const x = r.left + r.width / 2, y0 = r.top + r.height / 2;
        const ev = (type, cy, buttons) => h.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, button: 0, buttons, clientX: x, clientY: cy, isPrimary: true, pointerType: "mouse" }));
        ev("pointerdown", y0, 1);
        ev("pointermove", (y0 + y) / 2, 1);
        ev("pointermove", y, 1);
        ev("pointerup", y, 0);
        await wvT.sleep(80);   // fixed-wait: the grid lays out the new fractions.
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe",
            "_wvPeopleWfTip", "_wvPeopleLibIndexBuild", "_wvPeopleViewOf", "_wvPeoplePsplitPlace", "_wvPeoplePsplitSet",
            "_wvPeoplePsplitState", "_wvPeoplePsplitMenu"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        try { Zotero.Prefs.clear("weavero.people.psplit"); } catch (e) {}
        try { wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        const lib = Zotero.Libraries.userLibraryID;
        const item = async (i, title, year, journal, co) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = lib;
            it.setField("title", title);
            it.setField("date", String(year));
            it.setField("publicationTitle", journal);
            it.setField("DOI", "10.5555/wv-ps-" + i);
            it.setCreators([{ creatorType: "author", lastName: "Splita", firstName: "Ana" }, ...co.map(([l, f]) => ({ creatorType: "author", lastName: l, firstName: f }))]);
            await it.saveTx();
            made.push(it);
        };
        await item(1, "WV-TEST ps bubble rings", 2020, "Journal of Fluid Mechanics", [["Bee", "Ze"]]);
        await item(2, "WV-TEST ps drop splash", 2022, "Physical Review Fluids", [["Cee", "Ola"]]);
        await item(3, "WV-TEST ps jet breakup", 2022, "Journal of Fluid Mechanics", [["Bee", "Ze"]]);
        await item(4, "WV-TEST ps soft drops", 2024, "Soft Matter", []);
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Splita", "Ana");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const work = (i, title, year, venue, authors) => ({ id: W(i), doi: "10.5555/wv-ps-" + i, title, year, venue, authors, nAuthors: authors.length, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T21:40:00.000Z", raw: {}, worksCount: 6, works: [
            work(1, "WV-TEST ps bubble rings", 2020, "Journal of Fluid Mechanics", ["Ana Splita", "Ze Bee"]),
            work(2, "WV-TEST ps drop splash", 2022, "Physical Review Fluids", ["Ana Splita", "Ola Cee"]),
            work(3, "WV-TEST ps jet breakup", 2022, "Journal of Fluid Mechanics", ["Ana Splita", "Ze Bee"]),
            work(4, "WV-TEST ps soft drops", 2024, "Soft Matter", ["Ana Splita"]),
            work(5, "WV-TEST ps films", 2023, "Journal of Fluid Mechanics", ["Ana Splita", "Z. Bee"]),
            work(6, "WV-TEST ps sheets", 2019, "Physical Review Fluids", ["Ana Splita", "Ola Cee"]),
        ] });
        await wv._wvPeopleLibIndexBuild();
        await resize(1600, 1000);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await fresh();
    });

    after(async function () {
        try { clear(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { Zotero.Prefs.clear("weavero.people.psplit"); } catch (e) {}
        try { wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the view mode is two parts: the cards above in their own scroll, the Publications below, a row handle between; half and half by default", async function () {
        await fresh();
        assert.isOk(page().hasAttribute("data-wv-pp-psplit"), "the split");
        assert.isOk(top() && top().querySelector(".wv-pp-tracks"), "the cards above");
        assert.isOk(pubs() && pubs().querySelector(".wv-pp-wtable"), "the Publications below, their table in");
        assert.isNull(top().querySelector("[data-wv-pp-sec='works']"), "not in the part above");
        const h = handle();
        assert.strictEqual(h.getAttribute("role"), "separator");
        assert.strictEqual(h.getAttribute("aria-orientation"), "horizontal");
        // Zotero's own splitter (MJT 2026-12-20 22:17): a transparent band of --draggable-size, its 1-px line the
        // border, ns-resize, no band drawn under the pointer; it takes the line's 1 px, the band over the part below.
        const hs = win.getComputedStyle(h);
        assert.strictEqual(hs.cursor, "ns-resize", "Gecko's splitter cursor");
        // The density's attribute sits on the root Zotero's uiProperties.js gives it (the tab's own box here).
        const dn = h.closest("[zoteroUIDensity]");
        const comfy = !!dn && dn.getAttribute("zoteroUIDensity") === "comfortable";
        assert.approximately(H(h), comfy ? 8 : 5, 0.5, "the --draggable-size band");
        assert.strictEqual(hs.backgroundColor, "rgba(0, 0, 0, 0)", "transparent");
        assert.strictEqual(hs.borderTopWidth, "1px", "the 1-px line");
        assert.strictEqual(win.getComputedStyle(h, "::before").backgroundColor, "rgba(0, 0, 0, 0)", "no band at rest (the accent line only under the pointer)");
        assert.approximately(pubs().getBoundingClientRect().top - top().getBoundingClientRect().bottom, 1, 0.5, "the line's 1 px between the parts");
        const a = H(top()), b = H(pubs());
        assert.approximately(a / (a + b), 0.5, 0.03, "half and half: " + a.toFixed(1) + " / " + b.toFixed(1));
        assert.strictEqual(getComputedStyle(top()).overflowY, "auto", "the cards scroll on their own");
        const pr = pubs().getBoundingClientRect(), mr = page().getBoundingClientRect();
        assert.isAtMost(pr.bottom, mr.bottom + 0.5, "the Publications end in the tab");
        assert.strictEqual(page().scrollTop, 0, "the page itself does not scroll");
    });

    it("every splitter of the tab says it moves: a grip centred on its line at rest, the line 2 px of Zotero's accent while dragged, one tooltip (MJT 22:53)", async function () {
        await fresh();
        // Zotero's accent, resolved here.
        const probeEl = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        probeEl.style.color = "var(--color-accent)";
        root().appendChild(probeEl);
        const accent = win.getComputedStyle(probeEl).color;
        probeEl.remove();
        const found = [];
        const check = (el, name, line, row) => {
            if (!el || !el.getClientRects().length) return;
            found.push(name);
            const r = el.getBoundingClientRect(), cs = win.getComputedStyle(el), g = win.getComputedStyle(el, "::after");
            // The line between the two parts: its grip is the pill of its control (pillarrow140), the splitter's own gone.
            const pill = el === handle() ? q(".wv-pp-main > .wv-pp-pctl > .wv-pp-phandle") : null;
            if (pill) {
                const p = pill.getBoundingClientRect();
                assert.strictEqual(g.content, "none", name + ": one grip");
                assert.approximately(p.top + p.height / 2, line, 0.5, name + ": the pill on the line");
                assert.approximately(p.left + p.width / 2, r.left + r.width / 2, 0.5, name + ": at its middle");
            }
            else assert.notStrictEqual(g.content, "none", name + ": a grip");
            const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
            const gx = r.left + bl + parseFloat(g.left) + parseFloat(g.width) / 2;
            const gy = r.top + bt + parseFloat(g.top) + parseFloat(g.height) / 2;
            if (pill) { /* measured above */ }
            else if (row) {
                assert.approximately(parseFloat(g.width), 16, 0.5, name + ": 16 px");
                assert.approximately(gy, line, 0.5, name + ": on the line (" + gy.toFixed(2) + " / " + line.toFixed(2) + ")");
                assert.approximately(gx, r.left + r.width / 2, 0.5, name + ": at its middle");
            }
            else {
                assert.approximately(parseFloat(g.height), 16, 0.5, name + ": 16 px");
                assert.approximately(gx, line, 0.5, name + ": on the line (" + gx.toFixed(2) + " / " + line.toFixed(2) + ")");
                assert.approximately(gy, r.top + r.height / 2, 0.5, name + ": at its middle");
            }
            assert.include(el.getAttribute("title") || "", "Drag to resize", name + ": its tooltip");
            // Dragged (the same rule as under the pointer): the line in the accent, 2 px.
            const attr = el.classList.contains("wv-split") ? "data-wv-split-drag" : "data-wv-pp-drag";
            const had = el.hasAttribute(attr);
            el.setAttribute(attr, "true");
            try {
                const b = win.getComputedStyle(el, "::before");
                assert.strictEqual(b.backgroundColor, accent, name + ": Zotero's accent");
                assert.approximately(parseFloat(row ? b.height : b.width), 2, 0.1, name + ": 2 px");
            }
            finally { if (!had) el.removeAttribute(attr); }
        };
        const h = handle();
        check(h, "cards | Publications", h.getBoundingClientRect().top + 0.5, true);
        assert.include(h.getAttribute("title"), "double-click to collapse");
        const side = q(".wv-pp-sidesplit");
        if (side) check(side, "left pane", side.getBoundingClientRect().left + 0.5, false);
        for (const k of ["tracks", "ipane"]) {
            const c = q("[data-wv-split='" + k + "']");
            if (c && c.getClientRects().length) {
                const bf = win.getComputedStyle(c, "::before");
                assert.approximately(parseFloat(bf.width), 1, 0.1, k + ": its 1-px line at rest");
                check(c, k, c.getBoundingClientRect().left + parseFloat(bf.left) + 0.5, false);
            }
        }
        assert.include(found, "cards | Publications");
        this.test.title += " [" + found.join(", ") + "]";
    });

    it("a filter clicked above changes the list below, in view, nothing scrolled", async function () {
        await fresh();
        top().scrollTop = 40;
        const keep = top().scrollTop;
        await click(() => bar(2022));
        assert.deepEqual(ids(), [W(2), W(3)], "2022's publications");
        assert.strictEqual(top().scrollTop, keep, "the cards where they were");
        assert.strictEqual(page().scrollTop, 0, "the page not scrolled");
        const pr = pubs().getBoundingClientRect(), mr = page().getBoundingClientRect();
        assert.isAtLeast(pr.top, mr.top - 0.5);
        assert.isAtMost(pr.bottom, mr.bottom + 0.5, "the Publications in view");
        top().scrollTop = 0;
    });

    it("a drag of the handle moves the split and keeps it; reopened, the page has it", async function () {
        await fresh();
        const a0 = H(top()), b0 = H(pubs());
        // The Publications to about 70 % of the two parts' height (the page's header above them stays).
        const tr = top().getBoundingClientRect();
        await drag(tr.top + (a0 + b0) * 0.3);
        const a1 = H(top()), b1 = H(pubs());
        assert.isBelow(a1, a0 - 40, "the cards' part smaller: " + a0.toFixed(0) + " -> " + a1.toFixed(0));
        assert.isAbove(b1, b0 + 40, "the Publications' larger: " + b0.toFixed(0) + " -> " + b1.toFixed(0));
        const kept = pref();
        assert.isNumber(kept, "kept in weavero.people.psplit");
        assert.approximately(Number(kept), 700, 30, "about 700 per mille: " + kept);
        assert.strictEqual(page().getAttribute("data-wv-pp-psplit"), String(kept));
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (handle() && probe() && ids().length === 6 ? true : null), 15000, 50), "reopened");
        assert.strictEqual(page().getAttribute("data-wv-pp-psplit"), String(kept), "the split kept");
        assert.approximately(H(pubs()), b1, 3, "the same height");
        Zotero.Prefs.clear("weavero.people.psplit");
        wv._wvPeopleTabRender(win);
        await fresh();
        assert.strictEqual(page().getAttribute("data-wv-pp-psplit"), "500", "the pref at its default: the halves");
    });

    it("the floors hold: dragged to either end, and in a small window (1100 x 700) both parts stay usable", async function () {
        await fresh();
        const em = parseFloat(win.getComputedStyle(page()).fontSize);
        const mr = page().getBoundingClientRect();
        /** The table's column titles and 3 rows in view (the Publications' floor, MJT's brief). */
        const rows3 = async (what) => {
            const row = await got(() => pubs().querySelector(".wv-pp-wtable .row"), what + ": the table's rows");
            const body = pubs().querySelector(".virtualized-table-body");
            assert.isAtLeast(H(body) + 1.5, 3 * H(row), what + ": 3 rows (body " + H(body).toFixed(0) + ", row " + H(row).toFixed(0) + ")");
        };
        await drag(mr.bottom - 2);
        assert.isAtLeast(H(top()) + 0.5, 8 * em, "the cards over their floor (8 em)");
        const tr = top().getBoundingClientRect();
        await drag(tr.top + 6 * em);
        assert.isFalse(page().hasAttribute("data-wv-pp-pstate"), "over half the top's floor: not folded");
        await rows3("dragged up");
        Zotero.Prefs.clear("weavero.people.psplit");
        await fresh();
        await resize(1100, 700);
        const a = H(top()), b = H(pubs());
        assert.isAtLeast(a + 0.5, 8 * em, "small window: the cards " + a.toFixed(0));
        assert.isAbove(b, 0, "small window: the Publications " + b.toFixed(0));
        await rows3("small window");
        await resize(1600, 1000);
    });

    it("Ctrl+click (Cmd+click on macOS) adds a year, a co-author to the ones shown, and takes it out again", async function () {
        await fresh();
        await click(() => bar(2020), accel());
        await click(() => bar(2024), accel());
        assert.deepEqual(ids(), [W(1), W(4)], "2020 and 2024");
        // A redraw of the tab under the clicks, as a store change sends one (_wvPeopleRenderAll): the filters kept,
        // the chart back a task later. Read at once, its bars were null (the red above).
        wv._wvPeopleTabRender(win);
        assert.strictEqual(await fstate(2020), "in");
        assert.strictEqual(await fstate(2024), "in");
        assert.deepEqual(ids(), [W(1), W(4)], "the filters kept across the redraw");
        wv._wvPeopleTabRender(win);
        await click(() => bar(2020), accel());
        assert.deepEqual(ids(), [W(4)], "2020 taken out");
        await click(() => bar(2024), accel());
        assert.deepEqual(ids(), ALL, "none left: every publication");
        // A plain click still shows only its year; Shift+click a range from it.
        await click(() => bar(2022));
        await click(() => bar(2024), { shiftKey: true });
        assert.deepEqual(ids(), [W(2), W(3), W(4), W(5)], "2022 to 2024");
        await click(() => bar(2020), accel());
        assert.deepEqual(ids(), [W(1), W(2), W(3), W(4), W(5)], "and 2020 added");
        clear();
        await fresh();
        await click(() => chip("Bee, Ze"), accel());
        await click(() => chip("Cee, Ola"), accel());
        assert.deepEqual(ids(), [W(1), W(2), W(3), W(5), W(6)].sort(), "Bee's and Cee's");
        await click(() => chip("Bee, Ze"), accel());
        assert.deepEqual(ids(), [W(2), W(6)], "Bee taken out");
    });

    it("the filters on show as the items list's chips under the toolbar: each with its x, Clear all; the funnel's dot", async function () {
        await fresh();
        const fbar = () => pubs().querySelector(".wv-filter-bar.wv-pp-wfbar");
        assert.isTrue(fbar().hidden, "no filter: no chip bar");
        await click(() => bar(2022));
        await click(() => chip("Cee, Ola"), { altKey: true });
        const chips = () => Array.from(fbar().querySelectorAll(".wv-filter-chip"));
        assert.isFalse(fbar().hidden);
        assert.deepEqual(chips().map((c) => c.getAttribute("data-wv-pp-wfkey") + ":" + c.getAttribute("data-state")), ["year:in", "coauthor:out"], "a chip per filter");
        const yc = chips()[0];
        assert.deepEqual(Array.from(yc.querySelectorAll(".wv-chip-seg")).map((s) => s.textContent), ["Year", "is", "2022", "×"], "Field | is | value | x");
        assert.include(chips()[1].textContent, "is not");
        assert.include(chips()[1].textContent, "Ola Cee");
        assert.isTrue(q("[data-wv-pp-wfunnel]").classList.contains("wv-pp-funnel-active"), "the funnel's dot");
        // The toolbar above the chips, the chips above the table (the items list's order).
        const tb = pubs().querySelector(".wv-pp-wtools"), tbl = pubs().querySelector(".wv-pp-wtable");
        assert.isAtMost(tb.getBoundingClientRect().bottom, fbar().getBoundingClientRect().top + 0.5);
        assert.isAtMost(fbar().getBoundingClientRect().bottom, tbl.getBoundingClientRect().top + 0.5);
        mouse(yc.querySelector(".wv-chip-remove"), "click");
        await wvT.sleep(60);   // fixed-wait: React.
        assert.deepEqual(chips().map((c) => c.getAttribute("data-wv-pp-wfkey")), ["coauthor"], "x: the year's chip gone");
        assert.deepEqual(ids(), [W(1), W(3), W(4), W(5)], "every year again, still without Cee");
        await click(() => bar(2022));
        const clr = fbar().querySelector(".wv-filter-clear");
        assert.strictEqual(clr.textContent, "Clear all", "the items list's words");
        mouse(clr, "click");
        await wvT.sleep(60);   // fixed-wait: React.
        assert.deepEqual(ids(), ALL, "Clear all: every publication");
        assert.isTrue(fbar().hidden, "the chip bar gone");
        assert.isFalse(q("[data-wv-pp-wfunnel]").classList.contains("wv-pp-funnel-active"), "the dot off");
    });

    // Study r3-keyboard, finding 9 (2026-12-23), with real keys.
    it("the chips from the keyboard: Enter on one opens the funnel, on its x takes it off, the focus going to the next, then to the funnel", async function () {
        win.focus(); // a real key needs the active window (tabs-menu-funnel-focus.spec.js)
        await fresh();
        const fbar = () => pubs().querySelector(".wv-filter-bar.wv-pp-wfbar");
        const xs = () => Array.from(fbar().querySelectorAll(".wv-chip-remove"));
        const at = () => win.document.activeElement;
        await click(() => bar(2022));
        await click(() => chip("Cee, Ola"), { altKey: true });
        assert.lengthOf(xs(), 2, "fixture: two chips");
        assert.include(xs()[0].getAttribute("aria-label"), "2022", "the x says of which filter");
        fbar().querySelector(".wv-chip-field").focus();
        wvT.realKey(win, "Enter");
        assert.isOk(await wvT.waitFor(() => win.document.getElementById("wv-pp-wfilter-popup"), 3000), "the funnel's popup");
        wvT.realKey(win, "Escape");
        assert.isOk(await wvT.waitFor(() => !win.document.getElementById("wv-pp-wfilter-popup"), 3000), "closed");
        xs()[0].focus();
        wvT.realKey(win, "Enter");
        assert.isOk(await wvT.waitFor(() => xs().length === 1, 3000), "one left");
        assert.strictEqual(at(), xs()[0], "the next one's x");
        wvT.realKey(win, " ");
        assert.isOk(await wvT.waitFor(() => xs().length === 0, 3000), "none left");
        assert.strictEqual(at(), q("[data-wv-pp-wfunnel]"), "the funnel");
    });

    // The overview's parts read Alt from the click; Zotero's own key handler (zoteroPane.js handleKeyDown) presses a button
    // without it (keyrev141).
    it("Alt+Enter on a co-author of the overview hides their papers, as Alt+click", async function () {
        await fresh();
        chip("Cee, Ola").focus();
        assert.strictEqual(win.document.activeElement, chip("Cee, Ola"), "fixture: the chip has the focus");
        wvT.realKey(win, "Enter", { alt: true });
        assert.isOk(await wvT.waitFor(() => chip("Cee, Ola").getAttribute("data-wv-pp-fstate") === "out", 3000), "hidden");
    });

    it("the toolbar: the counts and figures at the start, Zotero's search field and the funnel together at the end", async function () {
        await fresh();
        const row = pubs().querySelector(".wv-pp-wtools > .wv-pp-tbrow");
        const s = row.querySelector("search-textbox[data-wv-pp-wsearch]");
        const f = row.querySelector("[data-wv-pp-wfunnel]");
        assert.isOk(s, "Zotero's search-textbox");
        assert.strictEqual(s.nextElementSibling, f, "the funnel right after the field");
        const rr = row.getBoundingClientRect(), fr = f.getBoundingClientRect(), sr = s.getBoundingClientRect();
        assert.approximately(fr.right, rr.right, 1, "the funnel at the row's end");
        assert.approximately(sr.top + sr.height / 2, fr.top + fr.height / 2, 1, "on one line");
        // The library's search box (MJT 2026-12-20 22:22): Zotero's quick-search-textbox grows to 300 px, 28 px high.
        assert.approximately(sr.width, 300, 1, "the library's field, grown to its 300 px: " + sr.width.toFixed(1));
        assert.approximately(sr.height, 28, 0.5, "28 px high");
        // Narrow, the field gives way too, never under its 60 px; under that it takes a line of its own (ptablook140).
        // From 900 px of page down the line goes over the item pane too, so only a page of 620 px is narrow for it.
        const page = row.closest(".wv-pp-main");
        try {
            page.style.flex = "none"; page.style.minWidth = "0"; page.style.width = page.style.maxWidth = "620px";
            await wvT.sleep(60);   // fixed-wait: layout.
            const s2 = s.getBoundingClientRect();
            const own = s2.top >= row.querySelector(".wv-pp-stats").getBoundingClientRect().bottom - 0.5;
            assert.isTrue(own || s2.width < 300, "narrower: the field gives way, or has its own line: " + s2.width.toFixed(1));
            assert.isAtLeast(s2.width, 59.5, "never under its 60 px");
        }
        finally { for (const k of ["flex", "minWidth", "width", "maxWidth"]) page.style[k] = ""; }
    });

    it("the lower pane's row of tabs folds nothing: no twisty, a click on its empty part or its figures leaves the page as it is", async function () {
        await fresh();
        wv._wvPeoplePsplitSet(win, "");
        const head = pubs().querySelector(".wv-pp-sectitle");
        assert.isNull(head.querySelector(".wv-pp-ptwisty"), "no twisty");
        assert.isTrue(head.firstElementChild.classList.contains("wv-pp-ptabs"), "the tabs first");
        await click(head);
        assert.isFalse(page().hasAttribute("data-wv-pp-pstate"), "its empty part");
        const tile = pubs().querySelector(".wv-pp-wtools .wv-pp-stats .wv-pp-stat");
        assert.isOk(tile, "the figures as tiles on the toolbar");
        await click(tile);
        assert.isFalse(page().hasAttribute("data-wv-pp-pstate"), "a tile");
        // Folded, from the state: kept for the window, a redraw keeps it.
        wv._wvPeoplePsplitSet(win, "fold");
        assert.isBelow(H(pubs()), H(head) + 24, "folded, the pane is its row of tabs: " + H(pubs()).toFixed(0));
        assert.isNull(pubs().querySelector(".wv-pp-wtable").getClientRects()[0] || null, "the table hidden");
        assert.isAbove(handle().getClientRects().length, 0, "the line stays, to drag or double-click the pane back");
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (handle() && page() && page().getAttribute("data-wv-pp-pstate") === "fold" ? true : null), 8000, 50), "a redraw keeps the fold");
        assert.strictEqual(Zotero.Prefs.get("weavero.people.psplit.state"), "fold", "the last one chosen");
        wv._wvPeoplePsplitSet(win, "");
        assert.isFalse(Services.prefs.prefHasUserValue("extensions.zotero.weavero.people.psplit.state"), "the split: the pref cleared");
    });

    it("the head's menu: Zotero's Collapse Other Sections gives the Publications the page, Expand All Sections the split back", async function () {
        await fresh();
        wv._wvPeoplePsplitSet(win, "");
        const b0 = H(pubs());
        const kept = page().getAttribute("data-wv-pp-psplit");
        let pop = wv._wvPeoplePsplitMenu(win, 100, 100);
        assert.isOk(pop, "the menu");
        const item = (k) => pop.querySelector("menuitem[data-wv-pp-pmenu='" + k + "']");
        assert.isOk(await wvT.waitFor(() => (item("max").getAttribute("label") ? true : null), 4000, 40), "labelled");
        assert.strictEqual(item("max").getAttribute("label"), "Collapse Other Sections", "Zotero's words");
        assert.strictEqual(item("split").getAttribute("label"), "Expand All Sections");
        assert.strictEqual(item("split").getAttribute("disabled"), "true", "the split already");
        item("max").doCommand();
        try { pop.hidePopup(); } catch (e) {}
        await wvT.sleep(60);   // fixed-wait: layout.
        assert.strictEqual(page().getAttribute("data-wv-pp-pstate"), "max");
        assert.isFalse(Array.from(top().querySelectorAll(".wv-pp-sec")).some((c) => c.getClientRects().length), "the cards folded away");
        assert.isAbove(q(".wv-pp-main > .wv-pp-head").getBoundingClientRect().height, 0, "the page's header still shows");
        assert.isAbove(H(pubs()), b0 + 100, "the Publications take the page: " + b0.toFixed(0) + " -> " + H(pubs()).toFixed(0));
        assert.isAbove(handle().getClientRects().length, 0, "the handle stays, to bring them back (colfold140)");
        pop = wv._wvPeoplePsplitMenu(win, 100, 100);
        assert.strictEqual(pop.querySelector("menuitem[data-wv-pp-pmenu='max']").getAttribute("disabled"), "true");
        pop.querySelector("menuitem[data-wv-pp-pmenu='split']").doCommand();
        try { pop.hidePopup(); } catch (e) {}
        await wvT.sleep(60);   // fixed-wait: layout.
        assert.isFalse(page().hasAttribute("data-wv-pp-pstate"), "the split back");
        assert.strictEqual(page().getAttribute("data-wv-pp-psplit"), kept, "the split it had");
        assert.approximately(H(pubs()), b0, 3);
    });

    it("the item pane is a pane beside the table: from the line to the end of the page, Zotero's empty message and the count", async function () {
        await fresh();
        const ip = pubs().querySelector(".wv-pp-ip");
        const tbl = pubs().querySelector(".wv-pp-wtable");
        const ir = ip.getBoundingClientRect(), tr = tbl.getBoundingClientRect();
        const sr = pubs().getBoundingClientRect();
        assert.approximately(ir.top, sr.top, 1, "its top the line over the Publications");
        assert.approximately(ir.bottom, sr.bottom, 1, "its bottom the page's");
        assert.isAtLeast(ir.left, tr.right, "beside the table");
        assert.isAtMost(ir.right, win.innerWidth, "in the window");
        assert.strictEqual(win.getComputedStyle(ip).borderTopLeftRadius, "0px", "no card of its own");
        const msg = ip.querySelector(".wv-pp-ip-empty");
        assert.strictEqual(msg.getAttribute("data-wv-pp-ip-count"), "6");
        assert.strictEqual(msg.textContent, "6 publications in this view", "as Zotero's \"N items in this view\"");
    });

    it("a filter part's tooltip: its facts only, no gesture line; the gestures once, on the Overview tab (muted lines), the online guide in the page's menu; the chart's at once", async function () {
        await fresh();
        const tipOn = async (el) => {
            const r = el.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            mouse(el, "mousemove", { clientX: x, clientY: y, screenX: x + 1, screenY: y + 1 });
            return wvT.waitFor(() => { const t = doc.getElementById("wv-rich-tip"); return t && t.style.display !== "none" ? t : null; }, 3000, 50);
        };
        const said = (t) => Array.from(t.children).map((e) => plain(e.textContent));
        const parts = (t, name) => {
            const n = t.querySelector(".wv-tip-head > .wv-tip-name");
            assert.isOk(n, "the name apart from its number");
            assert.strictEqual(plain(n.textContent), name, "the name and its colon");
            assert.isAtLeast(Number(win.getComputedStyle(n).fontWeight), 600, "bold");
            assert.isBelow(Number(win.getComputedStyle(n.parentElement).fontWeight), 600, "its number regular");
        };
        const GESTURE = /click|clic|Klick|单击|right-click/i;
        const c = await got(() => chip("Bee, Ze"), "Bee's chip");
        let tip = await tipOn(c);
        assert.isOk(tip, "Weavero's tip after the rest");
        const info = said(tip);
        assert.strictEqual(info[0], "Ze Bee: 3 publications together", "what it is: as many as the click shows");
        parts(tip, "Ze Bee:");
        assert.lengthOf(tip.querySelectorAll(".wv-tip-hint"), 0, "no gesture line (MJT 22:44)");
        for (const l of info) assert.notMatch(l, GESTURE, "no gesture in its facts");
        mouse(c, "mouseleave");
        // Every part of the block: facts only.
        for (const el of Array.from(ov("[data-wv-pp-wfok]").closest("[data-wv-pp-libitems]").querySelectorAll("[data-wv-pp-wf][data-wv-pp-wfv]"))) {
            const t = wv._wvPeopleWfTip(win, el);
            assert.deepEqual(t.hints, [], el.getAttribute("data-wv-pp-wf") + ": no gesture line");
            for (const l of [t.head, t.count].concat(t.info || [], t.notes || [])) assert.notMatch(l, GESTURE, el.getAttribute("data-wv-pp-wf") + ": " + l);
        }
        // The gestures: in the Overview tab's tooltip, under its own words. No ⓘ beside the tabs: the header's Data
        // Sources is the page's only one (the master, 2026-12-22 16:39).
        const help = q(".wv-pp-upane > .wv-pp-uhead .wv-pp-ptab[data-wv-pp-ptabof='overview']");
        assert.lengthOf(Array.from(q(".wv-pp-main[data-wv-pp-record]").querySelectorAll("img[src$='/info.svg']")), 1, "one info drawing on the page");
        assert.isFalse(help.hasAttribute("title"), "one tooltip, not two");
        tip = await tipOn(help);
        const lines = Array.from(tip.querySelectorAll(".wv-tip-hint")).map((e) => e.textContent);
        assert.deepEqual(lines.slice(0, 2), ["Click: show only these publications (again: show all)", "Alt+click: hide these publications (again: show them)"], "one gesture a line");
        assert.include(lines[2], Zotero.isMac ? "⌘-click" : "Ctrl+click");
        assert.isOk(lines.some((l) => l.startsWith("Shift+click")) && lines.some((l) => l.startsWith("Right-click")), "Shift+click, Right-click");
        for (const h of lines) assert.notInclude(h, " · ", "no joins");
        const donor = doc.getElementById("wv-exttip-style-donor");
        const max = parseFloat(win.getComputedStyle(donor).maxWidth) || parseFloat(win.getComputedStyle(tip).maxWidth);
        assert.isAtMost(tip.getBoundingClientRect().width, max + 0.5, "no wider than Gecko's tooltip (" + max + " px)");
        const hint = tip.querySelector(".wv-tip-hint"), line = tip.querySelector(".wv-tip-info");
        assert.isBelow(parseFloat(win.getComputedStyle(hint).fontSize), parseFloat(win.getComputedStyle(line).fontSize), "the gestures smaller");
        assert.isBelow(Number(win.getComputedStyle(hint).opacity), 1, "and muted");
        assert.deepEqual(Array.from(tip.querySelectorAll(".wv-tip-info")).map((e) => e.textContent).slice(0, 2), ["Overview", "The publications listed, each counted once"], "the tab's own words first");
        mouse(help, "mouseleave");
        // The online guide's section: in the page's ⋮ menu.
        const lp = wv, launched = [], was = lp._launchURL;
        lp._launchURL = (u) => launched.push(u);
        try {
            q("[data-wv-pp-act='more']").click();
            const it = await wvT.waitFor(() => doc.querySelector("#wv-pp-pagemenu [data-wv-pp-rmenu='guide']"), 3000, 50);
            assert.isOk(it, "the entry");
            const menu = it.closest("menupopup");
            it.doCommand();
            await wvT.waitFor(() => (launched.length ? true : null), 3000, 30);
            if (menu.isConnected) menu.hidePopup();   // the entry's own command may have closed it, and it goes when closed.
        }
        finally { lp._launchURL = was; }
        assert.deepEqual(launched, ["https://mjthoraval.github.io/Weavero/features/researchers#page-filters"], "the guide's section");
        // The chart's readout: at once, above the chart, following the pointer from bar to bar.
        const h22 = await got(() => bar(2022), "2022's bar");
        const br = h22.getBoundingClientRect();
        mouse(h22, "mousemove", { clientX: br.left + br.width / 2, clientY: br.top + br.height / 2 });
        assert.notStrictEqual(tip.style.display, "none", "at once");
        assert.strictEqual(said(tip)[0], "2022: 2 publications", "the bar's year and its works, on one line");
        parts(tip, "2022:");
        const svg = h22.closest("svg").getBoundingClientRect();
        const t1 = tip.getBoundingClientRect();
        // charttip140 (MJT 2026-12-22, the year chart of an OpenAlex author page): under the bar, centred on it.
        assert.isAtLeast(t1.top, svg.bottom - 0.5, "under the chart, never over it");
        assert.approximately(t1.left + t1.width / 2, br.left + br.width / 2, 1, "centred on its bar");
        const pr = page().getBoundingClientRect();
        assert.isTrue(t1.left >= pr.left - 0.5 && t1.right <= pr.right + 0.5, "inside the page");
        const h20 = await got(() => bar(2020), "2020's bar");
        const b20 = h20.getBoundingClientRect();
        mouse(h20, "mousemove", { clientX: b20.left + b20.width / 2, clientY: b20.top + b20.height / 2 });
        assert.strictEqual(said(tip)[0], "2020: 1 publication", "from bar to bar");
        const t2 = tip.getBoundingClientRect();
        mouse(h20, "mousemove", { clientX: b20.left + 1, clientY: b20.top + 2 });
        assert.strictEqual(tip.getBoundingClientRect().left, t2.left, "it stays with its bar, not with the pointer");
        mouse(ov("[data-wv-pp-chart]"), "mouseleave");
        assert.strictEqual(tip.style.display, "none", "gone off the chart");
    });

    it("the name in bold, its number after it: every such tooltip of the page, and no second one from Gecko", async function () {
        await fresh();
        const block = ov("[data-wv-pp-chart]").closest("[data-wv-pp-libitems]");
        for (const el of block.querySelectorAll(".wv-pp-cochip, .wv-pp-wkrow, .wv-pp-wkslot")) {
            const t = wv._wvPeopleWfTip(win, el), what = String(el.getAttribute("class"));
            assert.match(plain(t.head), /[^:]:$/, what + ": its name");
            assert.match(plain(t.count), /^\d+ publications?( together)?$/, what + ": its number");
            assert.isFalse(el.hasAttribute("title") || !!el.querySelector("title"), what + ": no Gecko tooltip");
        }
        const venue = Array.from(block.querySelectorAll("[data-wv-pp-wk='venues'] .wv-pp-wkrow")).find((r) => r.textContent.startsWith("Journal of Fluid"));
        assert.strictEqual(plain(venue.getAttribute("aria-description")), "Journal of Fluid Mechanics: 3 publications", "the same words for a screen reader");
        assert.include(plain(ov("[data-wv-pp-chart] svg").getAttribute("aria-label")), "2022: 2 publications", "the bars' in the chart's label");
        for (const [k, name] of [["h", "h-index:"], ["i10", "i10-index:"], ["cites", "Citations:"]]) {
            const tile = q("[data-wv-pp-stat='" + k + "']");
            if (!tile) continue;
            assert.isFalse(tile.hasAttribute("title"), k + ": no Gecko tooltip");
            assert.isTrue(plain(tile.getAttribute("aria-description")).startsWith(name + " " + tile.querySelector(".wv-pp-stat-v").textContent), k + ": " + tile.getAttribute("aria-description"));
        }
        // A filter on: its state under them, as before.
        await click(() => bar(2022));
        const on = await got(() => slot(2022), "2022's bar");
        assert.deepEqual(wv._wvPeopleWfTip(win, on).notes, ["Only these are shown"], "the filter's words, a line of their own");
        await click(() => bar(2022));
    });

    it("the readout goes on Escape, a turn of the wheel, a scroll of the page and a press; a bar of several years says them", async function () {
        await fresh();
        const host = await got(() => ov("[data-wv-pp-chart]"), "the chart");
        const up = async () => {
            mouse(host, "mouseleave");
            const b = await got(() => bar(2022), "2022's bar"), r = b.getBoundingClientRect();
            mouse(b, "mousemove", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
            const t = doc.getElementById("wv-rich-tip");
            assert.notStrictEqual(t.style.display, "none", "shown");
            return t;
        };
        const gone = (t, why) => assert.strictEqual(t.style.display, "none", "gone: " + why);
        let t = await up();
        root().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        gone(t, "Escape");
        t = await up();
        pubs().dispatchEvent(new win.WheelEvent("wheel", { deltaY: 10, bubbles: true, cancelable: true }));
        gone(t, "the wheel");
        t = await up();
        pubs().querySelector(".wv-pp-wtable").dispatchEvent(new win.Event("scroll"));
        assert.notStrictEqual(t.style.display, "none", "the list below scrolls: the readout stays");
        top().dispatchEvent(new win.Event("scroll"));
        gone(t, "the page's scroll");
        t = await up();
        mouse(pubs(), "mousedown");
        gone(t, "a press");
        // Sixty years in 180 px: two or more a bar.
        const box = top().appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "div")), v = {};
        try {
            box.style.width = "180px";
            wv._wvPeoplePaneChart(win, box, { years: Array.from({ length: 120 }, (_, i) => ({ year: 1901 + i, n: 1 })) }, v, false);
            v.paneDraw();
            const s = box.querySelector(".wv-pp-wkslot"), to = Number(s.getAttribute("data-wv-pp-year-to"));
            assert.isAbove(to, 1901, "several years a bar");
            const tip = wv._wvPeopleWfTip(win, s);
            assert.strictEqual(plain(tip.head + " " + tip.count), "1901–" + to + ": " + (to - 1900) + " publications");
        }
        finally { if (v.paneRO) v.paneRO.disconnect(); box.remove(); }
    });

    it("the bar under the pointer stands out", async function () {
        await fresh();
        const s = await got(() => slot(2022), "2022's bar"), b = s.querySelector(".wv-pp-wbar");
        const rest = win.getComputedStyle(b).fill;
        InspectorUtils.addPseudoClassLock(s, ":hover");
        try { assert.notStrictEqual(win.getComputedStyle(b).fill, rest, "another colour, not a fainter one"); }
        finally { InspectorUtils.removePseudoClassLock(s, ":hover"); }
    });

    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "charttip") : ""; } catch (e) { return ""; } };
    if (outDir()) it("pictures of the tooltips, light and dark", async function () {
        const DARK = "ui.systemUsesDarkTheme";
        const png = async (name) => {
            const r = page().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 700)), 2, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]), bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
            await IOUtils.write(PathUtils.join(outDir(), name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
        };
        const over = async (el, wait) => {
            const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            mouse(el, "mousemove", { clientX: x, clientY: y, screenX: x + 1, screenY: y + 1 });
            if (wait) await wvT.waitFor(() => { const t = doc.getElementById("wv-rich-tip"); return t && t.style.display !== "none" ? t : null; }, 3000, 50);
        };
        try {
            for (const dark of [false, true]) {
                Services.prefs.setIntPref(DARK, dark ? 1 : 0);
                await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
                await fresh();
                const n = dark ? "-dark" : "-light";
                for (const y of [2020, 2022, 2024]) {
                    const s = await got(() => slot(y), y + "'s bar");
                    InspectorUtils.addPseudoClassLock(s, ":hover");
                    await over(bar(y));
                    await png("year" + y + n);
                    InspectorUtils.removePseudoClassLock(s, ":hover");
                    mouse(ov("[data-wv-pp-chart]"), "mouseleave");
                }
                await click(() => bar(2022));
                await over(await got(() => bar(2022), "2022's bar"));
                await png("filter" + n);
                await click(() => bar(2022));
                mouse(ov("[data-wv-pp-chart]"), "mouseleave");
                for (const [k, get] of [["coauthor", () => chip("Bee, Ze")], ["journal", () => ov("[data-wv-pp-wk='venues'] .wv-pp-wkrow")], ["hindex", () => q("[data-wv-pp-stat='h']")]]) {
                    const el = await got(get, k);
                    await over(el, true);
                    await png(k + n);
                    mouse(el, "mouseleave");
                }
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
        await wvT.sleep(300);   // fixed-wait: the theme's repaint.
    });
});
