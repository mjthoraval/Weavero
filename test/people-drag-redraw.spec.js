/* global describe, it, before, after, assert, Zotero, wvT */

// The Researchers tab drawn again in the middle of a drag (a look-up's answer, the library's index, a sync) never loses
// the drag nor the width being dragged: the redraw waits for the release (lib/split-handle.ts wvSplitHold). Before, the
// handle under the pointer was taken out with the page; its next move was measured on a part of width 0 and the page kept
// another width (full193, 2026-12-23, people-colfold.spec.js: 281 px for 492).
// One case for each thing dragged there. The pointer events are synthetic and go to the node pressed, as a captured
// pointer's do (people-split.spec.js says what that proves).

describe("Weavero — Researchers: a redraw in the middle of a drag", function () {
    this.timeout(120000);
    let wv, win, rec, mentor, size, side0 = null;
    const PREFS = ["split", "split.state", "psplit", "psplit.state", "ipaneW", "sideW", "pane", "ltPane", "ltPaneW"].map((k) => "weavero.people." + k);
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const width = (sel) => () => q(sel).getBoundingClientRect().width;
    const tick = () => wvT.sleep(80);   // fixed-wait: the page's relayout.
    const waitFor = async (f, what) => assert.isOk(await wvT.waitFor(() => (f() ? true : null), 15000, 50), what);
    const page = async () => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "'] .wv-pp-bpane"), "the page");
        wv._wvPeopleSplitFoldSet(win, false);
        wv._wvPeoplePsplitSet(win, "");
        await tick();
    };
    const table = async () => {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        await waitFor(() => q(".wv-pp-table") && q(":scope > .wv-pp-pane"), "the table and its details pane");
        await tick();
    };
    const tab = () => wv._wvPeopleTabRender(win);

    /** A drag of `find()` by `dx`, `dy`, pressed at its middle or at `edge()`; `redraw` called between its two moves. Whether
     *  the pressed node was still the one shown after it. */
    const drag = async (find, dx, dy, redraw, edge) => {
        const h = find(), w = h.ownerDocument.defaultView, r = h.getBoundingClientRect();
        const x = edge ? edge() : r.left + r.width / 2, y = r.top + Math.min(20, r.height / 2);
        const ev = (type, k, buttons) => h.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, button: 0, buttons, clientX: x + dx * k, clientY: y + dy * k, isPrimary: true }));
        ev("pointerdown", 0, 1);
        ev("pointermove", 0.5, 1);
        await tick();
        if (redraw) { redraw(); await tick(); }
        const stays = find() === h;
        ev("pointermove", 1, 1);
        ev("pointerup", 1, 0);
        await tick();
        return { stays, h };
    };
    /** The same drag twice, with nothing drawn during it and then with a redraw: the same end, kept by a further redraw;
     *  the redraw asked for is made, once the drag is over. */
    const same = async (find, dx, dy, redraw, measure, edge) => {
        const m0 = measure();
        await drag(find, dx, dy, null, edge);
        const m1 = measure();
        assert.isAbove(Math.abs(m1 - m0), 20, "the drag alone moves it (" + m0 + " to " + m1 + ")");
        await drag(find, -dx, -dy, null, edge);
        assert.approximately(measure(), m0, 3, "and back");
        const { stays, h } = await drag(find, dx, dy, redraw, edge);
        const m2 = measure(), drawn = find() !== h;
        redraw();
        await tick();
        const said = " (alone " + m1 + ", with a redraw " + m2 + ", kept " + measure() + ", the node " + (stays ? "stays" : "was replaced") + ")";
        assert.approximately(m2, m1, 3, "the same end" + said);
        assert.approximately(measure(), m1, 3, "kept" + said);
        assert.isTrue(stays, "what is dragged stays under the pointer" + said);
        assert.isTrue(drawn, "drawn again at the release");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleViewOf", "_wvPeopleSplitFoldSet",
            "_wvPeoplePsplitSet", "_wvPeoplePtabSet", "_wvPeoplePaneState", "_wvPeopleSideToggle", "_wvLtDraw", "_wvLtDestroy", "_wvPpPopOpen", "_wvPpPopDraw", "_wvPpPopProbe"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) { try { Zotero.Prefs.clear(k); } catch (e) {} }
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1700, 1000);
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        const L = (fact, value) => ({ fact, value, source: "orcid", status: "confirmed" });
        rec = await wv._wvPeopleCreate("Dragmoor", "Signe");
        mentor = await wv._wvPeopleCreate("Heldvar", "Otto");
        rec.check = mentor.check = false;
        rec.lines.push(L("orcid", "0000-0002-1825-0097"), L("institution", "Institut des Gouttes"), L("phd.year", "2012"), L("link.advisor", "Otto Heldvar"));
        await wv._wvPeopleSave([rec, mentor]);
        const work = (i) => ({ id: "W88200" + (100 + i), doi: "10.5555/wv-dragredraw-" + i, title: "WV-TEST drag work " + i, year: 2020 + i, venue: "Journal of Fluid Mechanics",
            authors: ["Signe Dragmoor"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-23T04:00:00.000Z", raw: {}, works: [1, 2, 3, 4].map(work), worksCount: 4 });
        await page();
        side0 = !!wv._wvPeoplePaneState(win).s;
        if (side0) wv._wvPeopleSideToggle(win, false);
        await wvT.sleep(400);   // fixed-wait: the page's last redraws (the library's index).
    });

    after(async function () {
        try { const w = win._wvLtWin; if (w) wv._wvLtDestroy(); } catch (e) {}
        try { wv._wvPpPopClose(win); } catch (e) {}
        try { if (side0) wv._wvPeopleSideToggle(win, true); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, mentor]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        for (const k of PREFS) { try { Zotero.Prefs.clear(k); } catch (e) {} }
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the page's columns", async function () {
        await page();
        await same(() => q(".wv-pp-tracks > .wv-split"), -120, 0, tab, width("[data-wv-pp-track='profile']"));
    });

    const topH = () => q(".wv-pp-main > .wv-pp-ptop").getBoundingClientRect().height;
    it("the line above the Publications", async function () {
        await page();
        await same(() => q(".wv-pp-main > .wv-split"), 0, -90, tab, topH);
    });

    it("the control on that line", async function () {
        await page();
        await same(() => q(".wv-pp-pctl"), 0, -90, tab, topH);
    });

    it("the Publications' item pane", async function () {
        await page();
        await same(() => q("[data-wv-pp-sec='works'] .wv-pp-wgrid > .wv-split"), -90, 0, tab, width("[data-wv-pp-sec='works'] .wv-pp-ip"));
    });

    const TREE = ".wv-pp-treepane ";
    const tree = async () => {
        await page();
        wv._wvPeoplePtabSet(win, "tree");
        await waitFor(() => { const v = q(TREE + ".wv-pp-lt-view"); return v && v.getClientRects().length; }, "the tree");
        await wvT.sleep(200);   // fixed-wait: the tree takes its size.
    };
    it("the family tree's left pane, the tab or the tree alone drawn again", async function () {
        await tree();
        const h = () => q(TREE + ".wv-split[data-wv-split='ltpane']"), w = width(TREE + ".wv-pp-lt-pane");
        await same(h, 80, 0, tab, w);
        await drag(h, -80, 0, null);
        await same(h, 80, 0, () => wv._wvLtDraw(win), w);
    });

    it("the family tree moved by hand", async function () {
        await tree();
        const at = () => q(TREE + ".wv-pp-lt-canvas").getBoundingClientRect().left - q(TREE + ".wv-pp-lt-view").getBoundingClientRect().left;
        await same(() => q(TREE + ".wv-pp-lt-view"), 60, 0, tab, at);
        await drag(() => q(TREE + ".wv-pp-lt-view"), -60, 0, null);
        await same(() => q(TREE + ".wv-pp-lt-view"), 60, 0, () => wv._wvLtDraw(win), at);
        wv._wvPeoplePtabSet(win, "works");
    });

    it("the list's left pane", async function () {
        await table();
        await same(() => q(":scope > .wv-pp-sidesplit"), 90, 0, tab, width(":scope > .wv-pp-side"));
    });

    it("the list's details pane", async function () {
        await table();
        // This handle puts the pane's edge at the pointer: pressed on that edge, or each drag would add half the handle.
        const pane = ":scope > .wv-pp-pane";
        await same(() => q(":scope > .wv-pp-splitter"), -90, 0, tab, width(pane), () => q(pane).getBoundingClientRect().left);
    });

    it("the item pane in the Publications' own window", async function () {
        await page();
        wv._wvPpPopOpen(win);
        await waitFor(() => { const p = wv._wvPpPopProbe(win); return p && p.ready && p.rec === rec.id; }, "the window");
        const w = wv._wvPpPopOf(win);
        await waitFor(() => { if (w.innerWidth > 1100) return true; w.resizeTo(1300, 800); return false; }, "its width");
        const f = (sel) => w.document.querySelector("[data-wv-pp-sec='works'] " + sel);
        await waitFor(() => { const h = f(".wv-pp-wgrid > .wv-split"); return h && h.getClientRects().length; }, "its handle");
        await wvT.sleep(300);   // fixed-wait: the window's first redraws.
        try { await same(() => f(".wv-pp-wgrid > .wv-split"), -90, 0, () => wv._wvPpPopDraw(win), () => f(".wv-pp-ip").getBoundingClientRect().width); }
        finally { wv._wvPpPopClose(win); }
    });

    it("a drag given up by the system: the redraw is made then", async function () {
        await page();
        const h = q(".wv-pp-tracks > .wv-split");
        h.dispatchEvent(new win.PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 7, button: 0, buttons: 1, clientX: 0, clientY: 0, isPrimary: true }));
        tab();
        tab();
        assert.strictEqual(q(".wv-pp-tracks > .wv-split"), h, "held");
        h.dispatchEvent(new win.PointerEvent("pointercancel", { bubbles: true, pointerId: 7 }));
        assert.notStrictEqual(q(".wv-pp-tracks > .wv-split"), h, "drawn");
    });
});
