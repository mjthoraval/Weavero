/* global describe, it, before, after, beforeEach, afterEach, assert, wvT */
// File > Citing My Work without a "You" record opens the Researchers tab on its table with a line
// saying how to choose one (citing.ts _wvCitingNotice). GUI exploration A1 (2026-12-13, linux-a station,
// Zotero 11.0-beta.10 + Weavero 1.3.3): the line was put before the table's toolbar, whose negative
// margins (people-table.ts `.wv-pp-tabletb`, -12px -18px 8px) drew the toolbar over it -- the help
// was unreadable, twice. It now goes right after the toolbar, where the table's own hints go.
describe("Weavero — Citing My Work's help line is readable (A1)", function () {
    this.timeout(60000);
    let wv, win;

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvCitingOpenFromMenu", "_wvCitingSelf", "_wvPeopleRootOf", "_wvPeopleOn"]) wvT.method(m);
        if (!wv._wvPeopleOn()) wvT.absent("enablePeople on by default");
        win = wvT.win();
    });

    it("the line sits below the table's toolbar, not under it", async function () {
        const Z = win.Zotero_Tabs;
        const libTab = Z._tabs.find(t => String(t.type).startsWith("library"));
        // No You record, whatever an earlier spec chose (an own property, deleted after).
        wv._wvCitingSelf = () => null;
        try {
            await wv._wvCitingOpenFromMenu(win);
            const root = () => wv._wvPeopleRootOf(win);
            const n = await wvT.waitFor(() => { const r = root(); return r && r.querySelector("[data-wv-ct-notice]"); }, 4000, 30);
            assert.ok(n, "the help line is shown");
            const main = n.parentNode;
            const tb = main.querySelector(":scope > .wv-pp-tabletb");
            assert.ok(tb, "fixture: the table's toolbar");
            const nr = n.getBoundingClientRect(), tr = tb.getBoundingClientRect();
            assert.isAbove(nr.height, 0, "the line is laid out");
            assert.isAtLeast(nr.top, tr.bottom - 0.5, "the line starts below the toolbar (line top "
                + nr.top + ", toolbar bottom " + tr.bottom + ")");
            const doc = win.document;
            const hit = doc.elementFromPoint(nr.left + Math.min(20, nr.width / 2), nr.top + nr.height / 2);
            assert.ok(hit && (hit === n || n.contains(hit)), "nothing is drawn over the line: the point at its middle is "
                + (hit ? (hit.className || hit.localName) : "nothing"));
        }
        finally {
            delete wv._wvCitingSelf;
            try { if (typeof wv._wvPeopleTabClose === "function") wv._wvPeopleTabClose(win); } catch (e) {}
            try { Z.select(libTab.id); } catch (e) {}
        }
    });
});

// The line was put into the drawn table once, by a timer: the next redraw took it away (the full suite on dev.257,
// 2026-12-23, Zotero 11: the library index was read 10 and 40 ms later, and the menu seemed to do nothing). The tab's
// view wants it now (people.ts WvPpView.choose): every draw of the table draws it, until the user does something there.
describe("Weavero — Citing My Work's help line stays until the user does something", function () {
    this.timeout(60000);
    let wv, win, Z, libTab, rec;
    const root = () => wv._wvPeopleRootOf(win);
    const lines = () => { const r = root(); return r ? Array.from(r.querySelectorAll("[data-wv-ct-notice]")) : []; };
    const table = () => { const r = root(); return r && r.querySelector("[data-wv-pp-table]"); };
    const ask = async () => {
        await wv._wvCitingOpenFromMenu(win);
        assert.ok(await wvT.waitFor(() => lines().length === 1, 4000, 30), "the help line is shown");
    };
    const redrawn = async (was, what) => assert.ok(await wvT.waitFor(() => root() && root() !== was, 15000, 20), "fixture: " + what + " draws the tab again");

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvCitingOpenFromMenu", "_wvCitingSelf", "_wvPeopleRootOf", "_wvPeopleTabRender", "_wvPeopleLibIndexBuild", "_wvPeopleTableOpen", "_wvPeopleSetFlag"]) wvT.method(m);
        if (!wv._wvPeopleOn()) wvT.absent("enablePeople on by default");
        win = wvT.win();
        Z = win.Zotero_Tabs;
        libTab = Z._tabs.find(t => String(t.type).startsWith("library"));
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Noticetest", "Wv");
    });

    after(async function () { if (rec) await wv._wvPeopleRemove(rec.id); });

    beforeEach(function () { wv._wvCitingSelf = () => null; });

    afterEach(function () {
        delete wv._wvCitingSelf;
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { Z.select(libTab.id); } catch (e) {}
    });

    it("a redraw of the tab keeps it, once, under the toolbar", async function () {
        await ask();
        for (let i = 0; i < 3; i++) {
            const was = root();
            wv._wvPeopleTabRender(win);
            assert.notStrictEqual(root(), was, "fixture: the tab is drawn again");
            assert.lengthOf(lines(), 1, "the line after redraw " + (i + 1));
            assert.ok(lines()[0].previousElementSibling.classList.contains("wv-pp-tabletb"), "right after the toolbar");
        }
    });

    it("the library count read again keeps it", async function () {
        await ask();
        const was = root();
        await wv._wvPeopleLibIndexBuild();
        await redrawn(was, "the count");
        assert.lengthOf(lines(), 1, "the line after the count's redraw");
    });

    it("with a researcher's page open, the table comes with the line", async function () {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.notOk(table(), "fixture: a page is open, not the table");
        await ask();
        assert.ok(table(), "the table is shown");
    });

    it("a researcher opened: gone, also back on the table", async function () {
        await ask();
        wv._wvPeopleTableOpen(win, rec.id, false);
        assert.notOk(table(), "fixture: the page is open");
        wv._wvPeopleViewOf(win).sel = null;
        wv._wvPeopleTabRender(win);
        assert.ok(table(), "fixture: back on the table");
        assert.lengthOf(lines(), 0);
    });

    it("a search: gone, also once the search is empty again", async function () {
        await ask();
        for (const text of ["Noticetest", ""]) {
            const q = root().querySelector(".wv-pp-search"), was = root();
            q.value = text;
            q.dispatchEvent(new win.Event("input", { bubbles: true }));
            await redrawn(was, "the search");
            assert.lengthOf(lines(), 0, "searched: " + JSON.stringify(text));
        }
    });

    it("the tab left: gone when the user comes back", async function () {
        await ask();
        const id = wv._wvPeopleTabOf(win).id;
        Z.select(libTab.id);
        assert.ok(await wvT.waitFor(() => Z.selectedID === libTab.id && lines().length === 0, 4000, 30), "gone with the tab");
        Z.select(id);
        assert.ok(await wvT.waitFor(() => Z.selectedID === id, 4000, 30), "fixture: back on the tab");
        wv._wvPeopleTabRender(win);
        assert.lengthOf(lines(), 0);
    });

    it("themselves chosen (This Is Me): gone, also when that is taken back", async function () {
        if (wv._wvPeopleAllSync().some(r => r.self)) wvT.absent("a store without a You record");
        delete wv._wvCitingSelf;
        await ask();
        try {
            await wv._wvPeopleSetFlag(rec.id, "self", true);
            assert.ok(await wvT.waitFor(() => lines().length === 0, 4000, 30), "gone once chosen");
        }
        finally { await wv._wvPeopleSetFlag(rec.id, "self", false); }
        wv._wvPeopleTabRender(win);
        assert.lengthOf(lines(), 0, "taken back");
    });

    it("a screen reader is told once, not at each redraw", async function () {
        wv._wvPeopleTabOpen(win, {});
        const box = win.document.getElementById(wv._wvPeopleTabOf(win).id);
        const LIVE = "[role='status'], [role='alert'], [aria-live='polite'], [aria-live='assertive']";
        let text = null;
        const said = [];
        // What a live region gains is what is read: a text set in one, or one that comes with its text.
        const seen = new win.MutationObserver((ms) => {
            for (const m of ms) for (const n of m.addedNodes) {
                const el = n.nodeType === 1 ? n : n.parentElement;
                if (!el) continue;
                const live = el.closest(LIVE) ? [el] : Array.from(el.querySelectorAll(LIVE));
                for (const r of live) if (r.textContent.trim()) said.push(r.textContent.trim());
            }
        });
        seen.observe(box, { childList: true, subtree: true });
        try {
            await ask();
            text = lines()[0].textContent.trim();
            wv._wvPeopleTabRender(win);
            assert.ok(await wvT.waitFor(() => said.some(t => t.includes(text)), 4000, 30), "said, though the tab was drawn again before");
            for (let i = 0; i < 3; i++) { wv._wvPeopleTabRender(win); await Promise.resolve(); }
        }
        finally { seen.disconnect(); }
        assert.deepEqual(said.filter(t => t.includes(text)), [text]);
    });
});
