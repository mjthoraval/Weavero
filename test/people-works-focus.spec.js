/* global describe, it, before, after, assert, Zotero, wvT */

// The keyboard in a researcher's Publications across a redraw of the page (2026-12-23). A paper of theirs saved has the
// page drawn again 2 s later; its new list comes once its cache is read. Its table, or its search field, had the keys
// and lost them. Made-up names; the item goes with the file.

describe("Weavero — Researchers: the Publications keep the keyboard across a redraw", function () {
    this.timeout(90000);
    let wv, win, doc, rec, item;
    const N = 40;
    const W = (i) => "W8816000" + String(i).padStart(3, "0");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const probe = () => wv._wvPeopleWtProbe(win) || { ids: [], sel: -1 };
    const vt = () => q(".wv-pp-wtable .virtualized-table");
    const field = () => q("[data-wv-pp-wsearch]");
    const until = (fn, what) => wvT.waitFor(() => (fn() ? true : null), 10000, 20).then((v) => assert.isOk(v, what));
    const quiet = () => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale && !wv._wvPpRenderPending;
    const has = (el) => !!(el && doc.activeElement && el.contains(doc.activeElement));
    const down = () => doc.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    // The page drawn again, and the list back in its new root.
    async function redrawn(act) {
        const was = wv._wvPeopleRootOf(win);
        await act();
        await until(() => wv._wvPeopleRootOf(win) !== was && quiet() && vt() && field(), "drawn again");
        await wvT.sleep(150);   // fixed-wait: a later draw could still take the keys away
    }

    before(async function () {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); doc = win.document;
        for (const m of ["_wvPeopleWtProbe", "_wvPeopleRenderAll", "_wvPeopleCacheWrite"]) wvT.method(m);
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "WV-TEST works focus");
        // Theirs: an item that changes nothing on their page has nothing drawn (people-redraw-blank.spec.js).
        item.setCreators([{ creatorType: "author", lastName: "Keeper", firstName: "Kim" }]);
        await item.saveTx();
        rec = await wv._wvPeopleCreate("Keeper", "Kim");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [];
        for (let i = 1; i <= N; i++) works.push({ id: W(i), doi: "10.5555/wv-wf-" + i, title: "WV-TEST wf work " + i, year: 2020 - i, venue: "Journal of Examples", authors: ["Kim Keeper"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, works, worksCount: N });
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => quiet() && vt() && probe().ids.length === N + 1, "their page at rest");
    });

    after(async function () {
        try { wv._wvPpPopClose(win); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        if (item) await wvT.erase(item);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a paper of theirs saved elsewhere: the table keeps the keys, and the arrow goes on from the row it was on", async function () {
        wv._wvPeopleWtSelect(win, [2]);
        vt().focus();
        assert.isTrue(has(vt()), "the table has the keys");
        await redrawn(async () => { item.setField("extra", "one"); await item.saveTx(); });
        assert.isTrue(has(vt()), "it has them again");
        const at = probe().sel;
        assert.strictEqual(at, 2, "the same row");
        down();
        await until(() => probe().sel === at + 1, "the next row");
    });

    it("the list alone drawn again (an annotation saved): the table keeps the keys", async function () {
        vt().focus();
        const root = wv._wvPeopleRootOf(win);
        wv._wvPaChanged("modify", []);
        await until(() => !wv._wvPaT, "the lists read again");
        await wvT.sleep(400);   // fixed-wait: the page must NOT be drawn again in that time
        assert.strictEqual(wv._wvPeopleRootOf(win), root, "the page itself was not drawn again");
        assert.isTrue(has(vt()));
    });

    it("two redraws, the second before the list is back: the table still has the keys", async function () {
        vt().focus();
        await redrawn(() => { wv._wvPeopleTabRender(win); wv._wvPeopleTabRender(win); });
        assert.isTrue(has(vt()));
    });

    it("the search field: the keys and the caret stay", async function () {
        // Folded to its magnifier in this window: opened by it, as a reader does.
        const mag = field().closest(".wv-pp-ptool").querySelector("[data-wv-pp-tfind]");
        if (mag && mag.getClientRects().length) mag.click(); else field().focus();
        assert.isTrue(has(field()), "the field has the keys");
        field().value = "wf work"; field().dispatchEvent(new win.Event("command", { bubbles: true })); field().setSelectionRange(2, 2);
        await redrawn(() => wv._wvPeopleTabRender(win));
        assert.isTrue(has(field()));
        assert.strictEqual(field().selectionStart, 2, "the caret");
        field().value = ""; field().dispatchEvent(new win.Event("command", { bubbles: true }));
        await until(() => probe().ids.length === N + 1, "every publication");
    });

    it("the keys put elsewhere meanwhile stay there", async function () {
        vt().focus();
        const was = wv._wvPeopleRootOf(win);
        wv._wvPeopleTabRender(win);
        const other = wv._wvPeopleRootOf(win).querySelector(".wv-pp-side button, .wv-pp-side [tabindex='0'], .wv-pp-side input");
        assert.isOk(other, "something else to press");
        other.focus();
        assert.isTrue(has(other), "it has the keys");
        await until(() => wv._wvPeopleRootOf(win) !== was && vt() && field(), "drawn again");
        await wvT.sleep(150);   // fixed-wait: the table must NOT take the keys in that time
        assert.isFalse(has(vt()), "not taken by the table");
        assert.isTrue(has(other));
    });

    it("in a window of their own: the table keeps the keys too", async function () {
        const w = wv._wvPpPopOpen(win);
        const t = () => w.document.querySelector(".wv-pp-wtable .virtualized-table");
        const on = () => !!(t() && w.document.activeElement && t().contains(w.document.activeElement));
        const pr = () => wv._wvPeopleWtProbe(w);
        try {
            await until(() => t() && pr() && pr().ids.length === N + 1 && pr().tree, "its table");
            t().focus();
            assert.isTrue(on(), "it has the keys");
            const sec = w.document.querySelector("[data-wv-pp-sec='works']");
            wv._wvPpPopDraw(win);
            await until(() => t() && w.document.querySelector("[data-wv-pp-sec='works']") !== sec && !w.document.querySelector("[data-wv-pp-held]"), "drawn again");
            await wvT.sleep(150);   // fixed-wait: a later draw could still take the keys away
            assert.isTrue(on());
            // The page's own keys are on something else, and it is drawn twice before the window has its new list.
            const el = wv._wvPeopleRootOf(win).querySelector(".wv-pp-side button, .wv-pp-side [tabindex='0'], .wv-pp-side input");
            el.focus(); t().focus();
            assert.isTrue(on(), "the window's table has its keys");
            wv._wvPeopleTabRender(win);
            const el2 = wv._wvPeopleRootOf(win).querySelector(".wv-pp-side button, .wv-pp-side [tabindex='0'], .wv-pp-side input");
            el2.focus();
            assert.isTrue(on(), "its table still has them");
            wv._wvPeopleTabRender(win);
            await until(() => t() && !w.document.querySelector("[data-wv-pp-held]"), "drawn again, twice");
            await wvT.sleep(150);   // fixed-wait: a later draw could still take the keys away
            assert.isTrue(on(), "after two redraws of the page");
        }
        finally { wv._wvPpPopClose(win); }
    });
});
