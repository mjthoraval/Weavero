/* global describe, it, before, after, assert, Zotero, wvT */

// Review of 26 Dec 2026, G18: the page of a researcher not looked up lists your libraries' items of that name; it stopped
// at 60 and did not say so. Synthetic names, no network.

describe("Weavero \u2014 Researchers: the items of a researcher not looked up", function () {
    this.timeout(120000);
    let wv, win, rec;
    const made = [], N = 63;
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const list = () => q("[data-wv-pp-works='offline'] .wv-pp-wlist");
    const rows = () => (list() ? list().querySelectorAll(".wv-pp-work").length : -1);
    const more = () => q("[data-wv-pp-works='offline'] > .wv-pp-wmore");
    const settled = () => wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 20000, 50);

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleCreate", "_wvPeopleTableOpen", "_wvPeopleTabRender"]) wvT.method(m);
        win = Zotero.getMainWindow();
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < N; i++) {
                const it = new Zotero.Item("journalArticle");
                it.setField("title", "WV-TEST more " + i);
                it.setField("date", "2020");
                it.setCreators([{ firstName: "Ilda", lastName: "Quarnavel", creatorType: "author" }]);
                await it.save();
                made.push(it);
            }
        });
        rec = await wv._wvPeopleCreate("Quarnavel", "Ilda");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        await settled();
        wv._wvPeopleTabOpen(win, {});
        wv._wvPeopleTableOpen(win, rec.id);
    });
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
    });

    it("more than 60: the list says how many more, a press shows them, and a redraw keeps them", async function () {
        assert.isOk(await wvT.waitFor(() => (rows() === 60 ? true : null), 15000, 50), "the first 60: " + rows());
        assert.isOk(more(), "a button under them");
        assert.include(more().textContent, String(N - 60));
        more().focus();
        more().click();
        assert.strictEqual(rows(), N, "all of them");
        assert.isNull(more(), "nothing more to show");
        assert.strictEqual(win.document.activeElement, list().children[60], "the keys are on the first of the new ones");
        const was = list();
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (list() && list() !== was && rows() === N ? true : null), 10000, 50), "drawn again: still all, " + rows());
        assert.isNull(more());
    });

    it("60 or fewer: no button", async function () {
        await wvT.erase(...made.splice(0, 5));
        await settled();
        const was = list();
        wv._wvPeopleViewOf(win).wshown = null;
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (list() && list() !== was && rows() === N - 5 ? true : null), 15000, 50), "58 rows: " + rows());
        assert.isNull(more());
    });
});
