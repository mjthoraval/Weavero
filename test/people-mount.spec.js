/* global describe, it, before, after, assert, Zotero, wvT */

// wtblank140 (2026-12-22): the Publications of a researcher blank, no column titles and no rows, until another researcher
// was opened (the three reds of people-psplit in runs ct1p, ntp7, ch140d and sc14). Zotero's VirtualizedTable looks for
// its own box in the document when React mounts it, a task after we asked (virtualized-table.jsx componentDidMount,
// document.getElementById(this._jsWindowID)). A redraw of the page takes our box out for a moment; a mount that falls
// there throws, React 18 then takes the whole table away, and we mounted it once only.
// Each case takes the box out at the very moment it is put in the page, before React's task, as such a redraw does.

describe("Weavero — Researchers: a table whose mount falls in a redraw of the page is mounted again", function () {
    this.timeout(60000);
    let wv, win, doc, rec;
    const W = (i) => "W8815000" + i;
    const root = () => wv._wvPeopleRootOf(win);
    const rows = (box) => { const r = root(); return r ? r.querySelectorAll(box + " .virtualized-table-body .row").length : 0; };
    const heads = (box) => { const r = root(); return r ? r.querySelectorAll(box + " .virtualized-table-header .cell").length : 0; };
    /** The next time `box` is put in the document: `then(el)`, in a microtask, so before the task React mounts in. */
    const onPut = (box, then) => new Promise((resolve, reject) => {
        let done = false;
        const mo = new win.MutationObserver(() => {
            const el = done ? null : doc.querySelector(box);
            if (!el) return;
            done = true;
            mo.disconnect();
            const mounted = !!el.querySelector(".virtualized-table");
            try { then(el); resolve({ el, mounted }); } catch (e) { reject(e); }
        });
        mo.observe(doc.documentElement, { childList: true, subtree: true });
        win.setTimeout(() => { if (!done) { mo.disconnect(); reject(new Error(box + " never put in the page")); } }, 8000);
    });
    /** `box` kept out of the page for 300 ms from the first time it is put there, however often a redraw puts it back (the
     *  list of researchers is drawn twice as the tab opens): React's task runs with the box out. Its element. */
    const keptOut = (box) => new Promise((resolve, reject) => {
        let el = null, early = false;
        const mo = new win.MutationObserver(() => {
            const now = doc.querySelector(box);
            if (!now) return;
            if (!el) win.setTimeout(() => { mo.disconnect(); if (early) reject(new Error("mounted before it was taken out")); else resolve(el); }, 300);
            if (now.querySelector(".virtualized-table")) early = true;
            el = now;
            now.remove();
        });
        mo.observe(doc.documentElement, { childList: true, subtree: true });
        win.setTimeout(() => { if (!el) { mo.disconnect(); reject(new Error(box + " never put in the page")); } }, 8000);
    });
    const full = async (box, n, what) => {
        await wvT.waitFor(() => (rows(box) === n ? true : null), 5000, 50);
        assert.strictEqual(rows(box), n, what + ": its rows (titles: " + heads(box) + ")");
        assert.isAbove(heads(box), 0, what + ": its column titles");
    };
    const close = async () => { try { wv._wvPeopleTabClose(win); } catch (e) {} await wvT.waitFor(() => (root() ? null : true), 3000, 50); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        await close();
        rec = await wv._wvPeopleCreate("Blankensee", "Ida");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const work = (i, title, year) => ({ id: W(i), doi: "10.5555/wv-mt-" + i, title, year, venue: "Journal of Imaginary Flows", authors: ["Ida Blankensee"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T20:40:00.000Z", raw: {}, worksCount: 3, works: [work(1, "WV-TEST mt rings", 2020), work(2, "WV-TEST mt drops", 2021), work(3, "WV-TEST mt jets", 2022)] });
    });

    after(async function () {
        delete wv._wvPeopleLibStats;   // the last test's
        await close();
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
    });

    it("the Publications: the box out of the page while Zotero's table mounts, then the page drawn again", async function () {
        await close();
        const out = keptOut(".wv-pp-wtable");
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        const el = await out;
        assert.isFalse(el.isConnected, "still out: nothing to look the table's own box up in");
        wv._wvPeopleTabRender(win);
        await full(".wv-pp-wtable", 3, "after the redraw");
        // And it stays a live table: another redraw keeps it.
        wv._wvPeopleTabRender(win);
        await full(".wv-pp-wtable", 3, "after another redraw");
        // Its cells still say where their text comes from, after what Zotero's own table writes on the same mouseover.
        const cell = root().querySelector(".wv-pp-wtable .row[data-wv-pp-work='" + W(1) + "'] [data-wv-pp-col='title']");
        cell.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, cancelable: true, view: win }));
        assert.include(cell.getAttribute("title") || "", "From: OpenAlex", "the source in the cell's tooltip");
    });

    it("the Publications: the page drawn again at the very moment its list is put in", async function () {
        await close();
        const put = onPut(".wv-pp-wtable", () => { wv._wvPeopleTabRender(win); });
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await put;
        await full(".wv-pp-wtable", 3, "redrawn at once");
    });

    it("the list of researchers: the same", async function () {
        await close();
        // The columns that count papers show while the libraries are not counted yet, with no value of theirs needed.
        wv._wvPeopleLibStats = () => null;
        const out = keptOut(".wv-pp-table");
        wv._wvPeopleTabOpen(win, {});
        const el = await out;
        assert.isFalse(el.isConnected, "still out");
        wv._wvPeopleTabRender(win);
        await wvT.waitFor(() => (rows(".wv-pp-table") > 0 ? true : null), 5000, 50);
        assert.isAbove(rows(".wv-pp-table"), 0, "the researchers' rows (titles: " + heads(".wv-pp-table") + ")");
        assert.isAbove(heads(".wv-pp-table"), 0, "its column titles");
        // They still say what their column counts (wvPpHeadTips): heard on our box, which outlives the failed mount.
        const h = ["papersMine", "papersGroups", "papers"].map((k) => root().querySelector(".wv-pp-table .virtualized-table-header .cell." + k)).find(Boolean);
        assert.isOk(h, "fixture: a column that counts papers");
        h.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, cancelable: true, view: win }));
        assert.match(h.getAttribute("title") || "", /Papers in/, "what the column counts, in its title's tooltip");
    });
});
