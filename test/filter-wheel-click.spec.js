/* global describe, it, before, after, assert, Zotero, wvT */

// A double click is one gesture: with a filter on, its second press means the paper of the first one, though the list was made anew between the two. But a turn
// of the wheel between them brings another paper under the pointer, and that one is then meant: the first one, out of sight, was opened (2027-01-01).
describe("Weavero — a filter on, a turn of the wheel between two quick presses: the paper under the pointer opens", function () {
    this.timeout(120000);
    const J = "journalArticle";
    let wv, win, ZP, coll, opensBack, sortBack = null;
    const made = [], opened = [];
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv();
    const title = (x) => x.getField("title").slice(0, 9);
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        if (!patch) { wv._clearAllFilters(); return; }
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    const rows = () => Array.from(win.document.getElementById("zotero-items-tree").querySelectorAll('.row[id*="-row-"]'));
    const under = (y) => rows().find((r) => { const b = r.getBoundingClientRect(); return b.top <= y && y < b.bottom; });
    const shows = (row) => rp().getRow(Number(row.id.replace(/^.*-row-/, ""))).ref;
    /** What a hand does at one place of the screen: each event goes to the row that is there by then. */
    const press = (x, y, /** @type {[string, number][]} */ events) => {
        for (const [what, detail] of events) under(y).dispatchEvent(new win.MouseEvent(what, { bubbles: true, cancelable: true, button: 0, detail, clientX: x, clientY: y, view: win }));
    };
    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        opensBack = Object.getOwnPropertyDescriptor(ZP, "onItemTreeActivate");
        coll = new Zotero.Collection({ name: "WV wheel click", libraryID: Zotero.Libraries.userLibraryID }); await coll.saveTx();
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 120; i++) {
                const p = new Zotero.Item(i % 4 === 3 ? "book" : J);
                p.libraryID = coll.libraryID; p.setField("title", "Wheel " + String(i).padStart(3, "0") + " invented"); p.addToCollection(coll.id);
                await p.save({ skipSelect: true }); made.push(p);
            }
        });
        await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
        sortBack = await wvT.pinTitleSort(iv());
        ZP.onItemTreeActivate = (_e, items) => { opened.push(items.map(title).join(" + ")); };   // nothing is really opened
    });
    after(async function () {
        try { if (opensBack) Object.defineProperty(ZP, "onItemTreeActivate", opensBack); else delete ZP.onItemTreeActivate; filter(null); if (sortBack) await sortBack(); await ZP.collectionsView.selectLibrary(coll.libraryID); }
        catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await wvT.erase(...made); await coll.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the last redraws
    });
    for (const filtered of [true, false]) for (const wheel of [true, false]) it((filtered ? "a filter, " : "no filter, ") + (wheel ? "the wheel turned in between: the paper that is there now" : "nothing in between: the paper pressed"), async function () {
        filter(filtered ? { itemType: [J] } : null);
        await wvT.sleep(2500);   // fixed-wait: its passes are over
        assert.equal(!!rp()._wvFilterView, filtered, "fixture: the filter is on or off");
        const sizes = []; let box = null;
        for (let e = /** @type {any} */ (rows()[0]); e && e.id !== "zotero-items-tree" && !box; e = e.parentElement) { sizes.push((e.className || e.id) + " " + e.scrollHeight + "/" + e.clientHeight); if (e.clientHeight > 80 && e.scrollHeight > e.clientHeight + 200) box = e; }
        assert.isOk(box, "fixture: the list is longer than the screen; " + sizes.join(", "));
        box.scrollTop = 0; await wvT.sleep(400);   // fixed-wait: the rows are drawn there
        const b = under(box.getBoundingClientRect().top + box.clientHeight / 2).getBoundingClientRect(), x = b.left + 60, y = b.top + b.height / 2;
        const pressed = shows(under(y));
        opened.length = 0;
        press(x, y, [["mousedown", 1], ["mouseup", 1], ["click", 1]]);
        if (wheel) {
            under(y).dispatchEvent(new win.WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: b.height * 5, deltaMode: 0, clientX: x, clientY: y, view: win }));
            box.scrollTop += b.height * 5;   // what the list does of a true wheel
            await wvT.waitFor(() => (under(y) && shows(under(y)) !== pressed) || null, 3000, 20);
            assert.notEqual(title(shows(under(y))), title(pressed), "fixture: another paper is there");
        }
        const there = shows(under(y));
        assert.include(under(y).textContent, title(there), "fixture: and the screen shows it");
        press(x, y, [["mousedown", 2], ["mouseup", 2], ["click", 2], ["dblclick", 2]]);
        await wvT.sleep(300);   // fixed-wait: whatever it opens is asked for
        const said = JSON.stringify({ "pressed first": title(pressed), "there at the second press": title(there), opened, selected: ZP.getSelectedItems().map(title) });
        /** @type {any} */ (globalThis).debug("[wv-test] WHEEL CLICK " + (filtered ? "a filter" : "no filter") + (wheel ? ", wheel" : "") + ": " + said);
        assert.deepEqual(opened, [title(there)], "opened; " + said);
        assert.deepEqual(ZP.getSelectedItems().map(title), [title(there)], "selected; " + said);
    });
});
