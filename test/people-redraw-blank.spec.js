/* global describe, it, before, after, assert, Zotero, wvT */

// A researcher's page drawn again (a paper of theirs saved, 2 s later; a filter of the left pane): the chart came back one
// to three frames later, the list of publications and the item pane 0.2 to 0.4 s later (2026-12-24, 400 publications).
// The page before now stays over the new one, cut to its list and item pane, until the new ones are read; and an item
// that changes nothing on the page has nothing drawn. Made-up names; the items go with the file.

describe("Weavero — Researchers: a page drawn again never stands empty", function () {
    this.timeout(120000);
    let wv, win, doc, rec, theirs, other;
    const N = 400, made = [];
    const W = (i) => "W8817000" + String(i).padStart(3, "0");
    const root = () => wv._wvPeopleRootOf(win);
    const held = () => doc.querySelector(".wv-pp-root[data-wv-pp-held]");
    // In the page whose list is in sight: the one before, while it stays.
    const q = (sel) => { const r = held() || root(); return r ? r.querySelector(sel) : null; };
    const probe = () => wv._wvPeopleWtProbe(win) || { ids: [], sel: -1 };
    const vt = () => q(".wv-pp-wtable .virtualized-table");
    const listBody = () => q(".wv-pp-wtable .virtualized-table-body");
    const field = () => q("[data-wv-pp-wsearch]");
    // As a user goes to the search: by its magnifier when the line of the tabs has no room for the field.
    const toSearch = () => { const m = q(".wv-pp-ptool[data-wv-pp-toolsof='works'] [data-wv-pp-tfind]"); if (m && m.getClientRects().length) m.click(); else q("[data-wv-pp-wsearch]").focus(); };
    const until = (fn, what) => wvT.waitFor(() => (fn() ? true : null), 20000, 20).then((v) => assert.isOk(v, what));
    const quiet = () => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale && !wv._wvPpRenderPending;
    // The new page has its own list: the only one, and in sight.
    const settled = () => { const g = root() ? root().querySelectorAll("[data-wv-pp-sec='works'] > .wv-pp-wgrid") : []; return !held() && g.length === 1 && !!root().querySelector("[data-wv-pp-sec='works'] .wv-pp-ptool [data-wv-pp-wfunnel]") && !!vt(); };
    const has = (el) => !!(el && doc.activeElement && el.contains(doc.activeElement));
    const seen = (el) => { const r = el && el.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0; };
    // On top of all else at its middle, not only laid out: what a click there meets.
    const onTop = (el) => { if (!seen(el)) return false; const r = el.getBoundingClientRect(), e = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && el.contains(e); };
    const state = () => ({ chart: seen(root().querySelector("[data-wv-pp-chart] .wv-pp-wkslot")), list: seen(q(".wv-pp-wtable .row")) && onTop(listBody()), pane: !!q(".wv-pp-ip > *") && onTop(q(".wv-pp-ip")) });

    async function make(fields, last, first) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const [k, v] of Object.entries(fields)) it.setField(k, v);
        if (last) it.setCreators([{ creatorType: "author", lastName: last, firstName: first }]);
        await it.saveTx();
        made.push(it);
        return it;
    }

    /** `act` draws the page again: what each frame showed until 300 ms after the new page's list is there; the ms to it. */
    async function watched(act, y = () => null) {
        const was = root(), frames = [], t0 = win.performance.now();
        let on = true;
        const each = () => { if (!on) return; frames.push(Object.assign({ ms: Math.round(win.performance.now() - t0), y: y() }, state())); win.requestAnimationFrame(each); };
        win.requestAnimationFrame(each);
        await act();
        const call = win.performance.now() - t0;
        await wvT.waitFor(() => (root() !== was && settled() ? true : null), 20000, 1);
        const ready = win.performance.now() - t0;
        await wvT.sleep(300);   // fixed-wait: the frames after it are watched too
        on = false;
        assert.isTrue(root() !== was && settled(), "drawn again");
        const none = (k) => frames.filter((f) => !f[k]).length;
        return { frames, call: Math.round(call), ready: Math.round(ready), none: { chart: none("chart"), list: none("list"), pane: none("pane") } };
    }

    before(async function () {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); doc = win.document;
        for (const m of ["_wvPeopleWtProbe", "_wvPeopleTabRender", "_wvPeopleCacheWrite", "_wvPeopleWtSelect"]) wvT.method(m);
        rec = await wv._wvPeopleCreate("Redrawham", "Rae");
        rec.check = false;
        rec.lines.push({ fact: "grant", value: "Drops that never land", source: "me", status: "chosen", date: "2026-12-20", years: "2021–2025", grant: { by: "Wold Research Council", no: "WRC-2021-0417" } });
        await wv._wvPeopleSave([rec]);
        const works = [];
        for (let i = 1; i <= N; i++) works.push({ id: W(i), doi: "10.5555/wv-rb-" + i, title: "WV-TEST redraw work number " + i, year: 2024 - (i % 30), venue: "Journal of Examples " + (i % 7), authors: ["Rae Redrawham", "Ann Exampler" + (i % 9)], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, works, worksCount: N });
        theirs = await make({ title: "WV-TEST redraw work number 5", DOI: "10.5555/wv-rb-5", date: "2019", abstractNote: "Made-up words about drops. ".repeat(80) }, "Redrawham", "Rae");
        other = await make({ title: "WV-TEST something else altogether" }, "Elsewhere", "Eve");
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => quiet() && settled() && probe().ids.length === N && q("[data-wv-pp-chart] .wv-pp-wkslot"), "their page at rest");
        await wvT.sleep(400);   // fixed-wait: whatever the opening still has to draw
    });

    after(async function () {
        try { wv._wvPpPopClose(win); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        for (const it of made) await wvT.erase(it);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the chart, the list and the item pane are there in every frame; the scroll, the selection and the keys stay", async function () {
        const at = probe().ids.indexOf(W(5));
        assert.isAtLeast(at, 0, "fixture: their paper is in the list");
        wv._wvPeopleWtSelect(win, [at]);
        vt().focus();
        await until(() => q(".wv-pp-ip[data-wv-pp-ip-work='" + W(5) + "'] .wv-pp-ip-body"), "the item pane has it");
        listBody().scrollTop = 2200;
        await wvT.sleep(200);   // fixed-wait: the table follows its scroll
        assert.isAbove(listBody().scrollTop, 1000, "fixture: a scrolled list");
        // What is read stays where it is on the screen: when the list itself moves, its scroll moves as much.
        const edge = listBody().getBoundingClientRect().top;
        const line = Array.from(listBody().querySelectorAll(".row")).find((e) => e.getBoundingClientRect().top > edge + 60).id;
        const y = () => { const e = line && doc.getElementById(line); return e ? Math.round(e.getBoundingClientRect().top) : null; };
        const y0 = y(), x = [], kept = [], where = [];
        assert.isNumber(y0, "fixture: a line in sight");
        for (let i = 0; i < 5; i++) {
            const m = await watched(() => wv._wvPeopleTabRender(win), y);
            x.push(m);
            kept.push({ off: m.frames.filter((f) => f.y === null || Math.abs(f.y - y0) > 1).length, sel: probe().sel === at, keys: has(vt()) });
            where.push(y() + "@" + Math.round(listBody().getBoundingClientRect().top) + "+" + listBody().scrollTop + " " + Array.from(new Set(m.frames.map((f) => f.y))).join("/"));
        }
        this.test.title += " [ms to draw: " + x.map((m) => m.call).join() + "; ms to the new list: " + x.map((m) => m.ready).join() + "; frames without chart/list/pane: " + x.map((m) => m.none.chart + "/" + m.none.list + "/" + m.none.pane + " of " + m.frames.length).join(", ") + "; a line at " + y0 + ", then line@list+scroll and in the frames: " + where.join(", ") + "]";
        assert.deepEqual(x.map((m) => m.none), x.map(() => ({ chart: 0, list: 0, pane: 0 })), this.test.title);
        assert.deepEqual(kept, x.map(() => ({ off: 0, sel: true, keys: true })), "the line read stays in its place in every frame, the row selected, the table's keys" + this.test.title);
    });

    it("the item pane stays where it was read", async function () {
        const b = q(".wv-pp-ip[data-wv-pp-ip-work='" + W(5) + "'] .wv-pp-ip-body");
        const room = b.scrollHeight - b.clientHeight;
        if (room < 20) this.skip();
        b.scrollTop = 20;
        await watched(() => wv._wvPeopleTabRender(win));
        assert.closeTo(q(".wv-pp-ip[data-wv-pp-ip-work='" + W(5) + "'] .wv-pp-ip-body").scrollTop, 20, 1);
    });

    it("words typed in the search field while the page is drawn again are kept, with the caret", async function () {
        toSearch();
        const was = root();
        wv._wvPeopleTabRender(win);
        assert.notStrictEqual(root(), was, "a new page");
        assert.isTrue(!!held() && has(field()), "the field still has the keys");
        field().value = "number 39"; field().dispatchEvent(new win.Event("command", { bubbles: true })); field().setSelectionRange(3, 3);
        await until(settled, "drawn again");
        try {
            assert.strictEqual(field().value, "number 39");
            assert.isTrue(has(field()));
            assert.strictEqual(field().selectionStart, 3, "the caret");
            assert.strictEqual(probe().ids.length, 14, "the list follows them");   // 39, 139, 239, 339, 390 to 399
        }
        finally { field().value = ""; field().dispatchEvent(new win.Event("command", { bubbles: true })); }
        await until(() => probe().ids.length === N, "every publication");
    });

    it("a word being composed in the search field is not cut", async function () {
        toSearch();
        wv._wvPeopleTabRender(win);
        const f = field();
        f.dispatchEvent(new win.CompositionEvent("compositionstart", { bubbles: true }));
        await wvT.sleep(1000);   // fixed-wait: the new list must NOT take its place in that time
        assert.strictEqual(field(), f, "the same field");
        assert.isTrue(f.isConnected && seen(q(".wv-pp-wtable .row")), "and its list, in sight");
        const was = root();
        f.dispatchEvent(new win.CompositionEvent("compositionend", { bubbles: true }));
        await until(() => root() !== was && settled(), "drawn at its end");
        assert.isTrue(has(field()));
    });

    it("three redraws in a row: one list at the end, none missing on the way", async function () {
        const m = await watched(() => { for (let i = 0; i < 3; i++) wv._wvPeopleTabRender(win); });
        assert.strictEqual(m.none.list, 0);
        assert.strictEqual(doc.querySelectorAll(".wv-pp-root").length, 1, "one page");
        assert.strictEqual(root().querySelectorAll(".wv-pp-wtable").length, 1);
    });

    it("a year chosen in the chart keeps its mark in every frame", async function () {
        const slot = () => root().querySelector("[data-wv-pp-chart] .wv-pp-wkslot[data-wv-pp-fstate='in']");
        wv._wvPeopleWfPick(win, "year", ["2010"], { altKey: false, shiftKey: false, ctrlKey: false, metaKey: false });
        try {
            await until(() => slot() && probe().ids.length < N, "2010 alone");
            const m = await watched(() => wv._wvPeopleTabRender(win), () => !!slot());
            assert.strictEqual(m.frames.filter((f) => !f.y).length, 0, "of " + m.frames.length);
        }
        finally { wv._wvPeopleWfClear(win, "year"); }
        await until(() => probe().ids.length === N, "every publication");
    });

    it("the Grants tab pressed while the page is drawn again: the old list is not over it, and its table, which had the keys, is there", async function () {
        const table = () => root().querySelector(".wv-pp-grantpane .virtualized-table");
        const rows = () => root().querySelectorAll(".wv-pp-gtable .row[data-wv-pp-grant]").length;
        try {
            wv._wvPeoplePtabSet(win, "grants");
            await until(() => table() && rows(), "the grants");
            table().focus();
            wv._wvPeoplePtabSet(win, "works");
            wv._wvPeopleTabRender(win);
            wv._wvPeoplePtabSet(win, "grants");
            assert.isNull(held(), "the page before has gone");
            await until(() => table() && rows(), "the grants again");
            await until(settled, "and the list under its tab");
        }
        finally { wv._wvPeoplePtabSet(win, "works"); }
        await until(() => settled() && seen(q(".wv-pp-wtable .row")), "the list again");
    });

    it("a page left by a Weavero reloaded in the middle of a redraw does not stay over this one", async function () {
        const left = root().cloneNode(false);
        left.removeAttribute("id"); left.setAttribute("data-wv-pp-held", "true");
        root().parentNode.append(left);
        try {
            wv._wvPeopleTabRender(win);
            assert.isFalse(left.isConnected);
        }
        finally { left.remove(); }
        await until(settled, "drawn again");
    });

    it("an item that changes nothing on the page: nothing is drawn", async function () {
        const was = root(), ver = wv._wvPpLibIx.ver;
        other.setField("extra", "a note"); await other.saveTx();
        await until(() => wv._wvPpLibIx.ver > ver && quiet(), "the library read again");
        await wvT.sleep(400);   // fixed-wait: the page must NOT be drawn in that time
        assert.strictEqual(root(), was);
    });

    for (const [what, act] of [
        ["one of their papers, its title changed", async () => { theirs.setField("title", "WV-TEST redraw work number 5, second version"); await theirs.saveTx(); }],
        ["a note under one of their papers", async () => { const n = new Zotero.Item("note"); n.libraryID = theirs.libraryID; n.parentID = theirs.id; n.setNote("<p>made-up note</p>"); await n.saveTx(); }],
        ["a publication of theirs you did not have, saved under no author", async () => { await make({ title: "WV-TEST redraw work number 77", DOI: "10.5555/wv-rb-77", date: "2007" }); }],
        ["a paper with their name", async () => { await make({ title: "WV-TEST another paper of hers", date: "2003" }, "Redrawham", "Rae"); }],
    ]) {
        it(what + ": the page is drawn again, no frame without the list", async function () {
            const m = await watched(act);
            assert.deepEqual(m.none, { chart: 0, list: 0, pane: 0 });
        });
    }
    it("the list shows what was saved", function () {
        assert.isTrue(probe().ids.includes(W(77)));
        assert.strictEqual(probe().ids.length, N + 1, "the paper OpenAlex lacks, after its works");
    });
});
