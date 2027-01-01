/* global describe, it, before, after, assert, Zotero, wvT */

// The Researchers' table: a scroll and a redraw of the tab in the same frame (found by reading, 31 Dec 2026). Zotero's list
// hears of a scroll at the next frame; the redraw took its box out of the page and wrote the place before the scroll back.
// The publications and the grants: people-works-scroll.spec.js, people-gtable.spec.js. Invented names.
describe("Weavero — Researchers: the table drawn again in the frame of a scroll", function () {
    this.timeout(90000);
    const N = 60;
    let wv, win, recs = [];
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const body = () => q(".wv-pp-table .virtualized-table-body");
    const rowAt = (y) => Array.from(body().querySelectorAll(".row[data-wv-pp-person]")).some((r) => { const b = r.getBoundingClientRect(); return b.top <= y && b.bottom >= y; });

    before(async function () {
        wv = wvT.plugin(); win = Zotero.getMainWindow();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleViewOf", "_wvPeopleCreate", "_wvPeopleSave", "_wvPeopleRemove"]) wvT.method(m);
        for (let i = 0; i < N; i++) { const r = await wv._wvPeopleCreate("Tablescroll" + String(i).padStart(2, "0"), "Ana"); r.check = false; recs.push(r); }
        await wv._wvPeopleSave(recs);
        wv._wvPeopleTabOpen(win, {});
        const v = await wvT.waitFor(() => wv._wvPeopleViewOf(win), 8000, 50);
        assert.isOk(v, "fixture: the tab");
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (body() && body().querySelectorAll(".row[data-wv-pp-person]").length > 5 && body().scrollHeight > body().clientHeight + 320 ? true : null), 15000, 50), "fixture: a table that scrolls");
        await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 15000, 50);
        await wvT.sleep(400);   // fixed-wait: whatever the opening still has to draw.
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of recs) { try { await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("it stays where it was scrolled, its rows drawn there", async function () {
        body().scrollTop = 300;
        assert.closeTo(body().scrollTop, 300, 1, "fixture: it scrolls");
        wv._wvPeopleTabRender(win);
        await wvT.sleep(400);   // fixed-wait: the next frames, and whatever the page still draws.
        assert.closeTo(body().scrollTop, 300, 1, "the scroll of that frame");
        const b = body().getBoundingClientRect();
        assert.isTrue(rowAt(b.top + b.height / 2), "a row in the middle");
    });

    it("and where it was for longer", async function () {
        body().scrollTop = 200;
        await wvT.sleep(200);   // fixed-wait: the list hears of it.
        wv._wvPeopleTabRender(win);
        await wvT.sleep(400);   // fixed-wait: the same.
        assert.closeTo(body().scrollTop, 200, 1);
    });
});
