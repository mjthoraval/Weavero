/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// No change of the list shows papers the filter hides, not for one frame, and a burst of saves ends in one filter pass
// (src/modules/filter-fresh.ts). Until 2026-12-27 every add dropped the filter's view and the whole list was drawn for
// 0.3 s and more, each time (Zotero 11.0 and 10). These cases look at every frame drawn meanwhile.
describe("Weavero — the list never shows what the filter hides while papers come, change and go", function () {
    this.timeout(180000);
    let wv, A, B, coll, elsewhere, green, blue, unsort;
    const HID = "wvhid", L = () => Zotero.Libraries.userLibraryID, made = [];
    const rpOf = (w) => { const iv = w.ZoteroPane.itemsView; return iv.rowProvider || iv; };
    const listed = (w) => { const p = rpOf(w), o = []; for (let i = 0; i < p.getRowCount(); i++) o.push(p.getRow(i).ref.id); return o; };
    const selected = (w = A) => w.ZoteroPane.getSelectedItems().map((x) => x.id);
    const drawn = (w) => [...w.document.querySelectorAll("#zotero-items-tree .row, #item-tree-main-default .row")].map((r) => r.textContent);
    const item = (title, more) => {
        const it = new Zotero.Item("book"); it.libraryID = L(); it.setField("title", title);
        for (const [k, v] of Object.entries(more || {})) it.setField(k, v);
        it.addToCollection(coll.id); made.push(it);
        return it;
    };
    const paper = async (title, more, opts) => { const it = item(title, more); await it.saveTx(opts || { skipSelect: true }); return it; };
    const filter = (w, group) => wv._wvWithFilterWin(w, () => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), group)], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true });
    });
    /** Runs `step` and watches every frame of `w` until `ms` after it: the frames that drew a row with `bad` in it, how
     *  often the list was judged, and whether the rows given were ever without the filter's view. */
    const watch = async (w, step, bad, ms) => {
        const wrong = [], own = wv._wvFilterApplyKeep, wins = []; let on = true, frames = 0, bare = 0;
        const look = () => {
            if (!on) return;
            frames++;
            const rows = drawn(w).filter((t) => [].concat(bad || HID).some((b) => t.includes(b)));
            if (rows.length) wrong.push(frames + ": " + rows.length + " rows, " + rows[0]);
            const v = rpOf(w)._wvFilterView;
            if (!v || v.keepRowsLen !== rpOf(w)._rows.length) bare++;
            w.requestAnimationFrame(look);
        };
        wv._wvFilterApplyKeep = function (ctx) { wins.push(ctx.win); return own.apply(this, arguments); };
        try { w.requestAnimationFrame(look); await step(); await wvT.sleep(ms || 1200); }   // fixed-wait: the frames after it are the case
        finally { on = false; delete wv._wvFilterApplyKeep; }
        assert.isAbove(frames, 5, "fixture: frames were drawn");
        assert.deepEqual(wrong, [], "no frame drew a paper the filter hides");
        assert.strictEqual(bare, 0, "at no frame was the list without the filter's view");
        return wins.filter((x) => x === w).length;
    };
    const added = (before) => coll.getChildItems().filter((x) => !before.has(x.id));
    const now = () => new Set(coll.getChildItems(true));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvFilterApplyKeep");
        A = wvT.win();
        coll = new Zotero.Collection(); coll.name = "WV add flash"; coll.libraryID = L(); await coll.saveTx();
        elsewhere = new Zotero.Collection(); elsewhere.name = "WV add flash elsewhere"; elsewhere.libraryID = L(); await elsewhere.saveTx();
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 24; i++) await item("wv " + "bdfhjlnprt"[i % 10] + " " + HID + " " + i).save({ skipSelect: true });
            green = item("wv g match green", { abstractNote: "x" }); await green.save({ skipSelect: true });
            blue = item("wv q match blue", { abstractNote: "x", url: "https://example.com/wv" }); await blue.save({ skipSelect: true });
        });
        await A.ZoteroPane.collectionsView.selectCollection(coll.id);
        await A.ZoteroPane.itemsView.waitForLoad();
        // By title, whatever a spec before left: Z to A, "wv z moves" went to the top (GitHub's Mac, 28 Dec 2026).
        unsort = await wvT.pinTitleSort(A.ZoteroPane.itemsView);
    });
    beforeEach(async function () {
        filter(A, {});
        A.ZoteroPane.itemsView.selection.clearSelection();
        await wvT.sleep(800);   // fixed-wait: the re-applies of the case before are over
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        filter(A, { hasAbstract: true });
        await wvT.sleep(3400);   // fixed-wait: every pass of the ladder is over
        assert.includeMembers(listed(A), [green.id, blue.id], "fixture: the two that match");
        assert.isBelow(listed(A).length, rpOf(A)._rows.length - 20, "fixture: the others are hidden");
        assert.deepEqual(drawn(A).filter((t) => t.includes(HID)), [], "fixture: none of them is drawn");
    });
    after(async function () {
        if (B && !B.closed) { B._wvSavedParkClose = true; B.close(); }
        try { wv._wvWithFilterWin(A, () => wv._clearAllFilters()); } catch (e) { /* ignored: nothing set */ }
        if (unsort) await unsort();
        await A.ZoteroPane.collectionsView.selectLibrary(L());
        await wvT.erase(...made.filter((x) => Zotero.Items.exists(x.id)));
        for (const c of [coll, elsewhere]) if (c) await c.eraseTx();
    });

    const WAYS = {
        "saved by code": () => paper("wv zz code", {}, {}),
        "saved by code, not selected": () => paper("wv zz code", {}, { skipSelect: true }),
        // Sorted by title it lands between hidden papers and the two that match.
        "a title in the middle of the list": () => paper("wv h aaa", {}, {}),
        "New Item": async () => { await A.ZoteroPane.newItem(Zotero.ItemTypes.getID("book"), {}, null, true); },
        "the browser connector": async () => {
            const E = /** @type {any} */ (Zotero.Server.Endpoints["/connector/saveItems"]), id = "wv" + Date.now();
            const res = await new E().init({ headers: { "x-zotero-connector-api-version": "3" }, data: { sessionID: id, uri: "http://example.com/wv", items: [
                { id, itemType: "journalArticle", title: "wv zz connector", creators: [], tags: [], notes: [], seeAlso: [], attachments: [] }] } });
            assert.strictEqual(res[0], 201, "fixture: saved");
        },
        "an import of three": async () => {
            const U = Zotero.Utilities.Internal, get = U.getClipboard;
            U.getClipboard = () => [1, 2, 3].map((i) => "TY  - JOUR\nTI  - wv zz import " + i + "\nER  - \n").join("\n");
            try { await A.Zotero_File_Interface.importFromClipboard(); } finally { U.getClipboard = get; }
        },
        "a sync's download of three": async () => {
            const json = [1, 2, 3].map((i) => {
                const key = /** @type {any} */ (Zotero).DataObjectUtilities.generateKey();
                return { key, version: 5, library: { type: "user", id: 1 }, data: { key, version: 5, itemType: "journalArticle", title: "wv zz synced " + i,
                    creators: [], tags: [], collections: [coll.key], relations: {}, dateAdded: "2026-01-01T00:00:00Z", dateModified: "2026-01-01T00:00:00Z" } };
            });
            const res = await Zotero.Sync.Data.Local.processObjectsFromJSON("item", L(), json, {});
            assert.isTrue(res.length === 3 && res.every((r) => r.processed), "fixture: taken in");
        },
    };
    const SELECTS = ["saved by code", "a title in the middle of the list", "New Item", "the browser connector"];
    for (const way of Object.keys(WAYS)) it("added: " + way, async function () {
        const before = now();
        await watch(A, WAYS[way]);
        const fresh = added(before);
        for (const x of fresh) if (!made.includes(x)) made.push(x);
        assert.lengthOf(fresh, way.includes("three") ? 3 : 1, "fixture: they are in the collection");
        assert.isTrue(wv._wvWithFilterWin(A, () => wv._isFilterActive(wv._filterState)), "the filter is still on");
        assert.includeMembers(listed(A), [green.id, blue.id, ...fresh.map((x) => x.id)], "the matches and the new ones are listed");
        if (SELECTS.includes(way)) assert.deepEqual(selected(), [fresh[0].id], "and it is the one selected");
    });

    it("ten saved one after the other: one pass, once they are all in", async function () {
        // The pass comes 350 ms after the last change: a save slower than that (a busy machine) may let one through.
        let slow = 0;
        const n = await watch(A, async () => {
            for (let i = 0; i < 10; i++) { const t = Date.now(); await paper("wv zz burst " + i, {}, i % 2 ? {} : { skipSelect: true }); if (Date.now() - t > 250) slow++; }
        });
        assert.isBelow(slow, 5, "fixture: the saves follow each other");
        assert.isTrue(n >= 1 && n <= 1 + slow, "the list was judged once (" + n + " times, " + slow + " slow saves)");
        assert.strictEqual(listed(A).filter((id) => made.some((x) => x.id === id && /burst/.test(x.getField("title")))).length, 10, "all ten are listed");
    });

    // The view carried over judges nothing: the pass after a change does.
    it("an edit that changes the answer: the one that matches now comes, the one that no longer does leaves", async function () {
        const comes = await paper("wv m comes"), leaves = await paper("wv n leaves", { abstractNote: "x" });
        await wvT.sleep(3400);   // fixed-wait: their own add is over
        filter(A, {});
        await wvT.sleep(800);   // fixed-wait: the whole list is back
        wv._wvRecentlyAddedItemIDs.clear();
        filter(A, { hasAbstract: true });
        await wvT.sleep(3400);   // fixed-wait: a new row stays up to a second while the selection cannot be told
        assert.deepEqual([comes, leaves].map((x) => listed(A).includes(x.id)), [false, true], "fixture");
        await watch(A, async () => {
            comes.setField("abstractNote", "x"); await comes.saveTx({ skipSelect: true });
            leaves.setField("abstractNote", ""); await leaves.saveTx({ skipSelect: true });
        }, HID, 3400);
        assert.deepEqual([comes, leaves].map((x) => listed(A).includes(x.id)), [true, false]);
    });

    it("one commit that adds a paper and trashes another", async function () {
        const gone = await paper("wv m soon gone", { abstractNote: "x" });
        await wvT.sleep(3400);   // fixed-wait: its own add is over
        let p;
        await watch(A, () => Zotero.DB.executeTransaction(async () => {
            p = item("wv zz new", { abstractNote: "x" }); await p.save({ skipSelect: true });
            await Zotero.Items.trash([gone.id]);
        }));
        assert.include(listed(A), p.id, "the new one is listed");
        assert.notInclude(listed(A), gone.id, "the trashed one is not");
    });

    it("trashed, erased, taken out of the collection: the others stay as they were", async function () {
        const three = [await paper("wv c one", { abstractNote: "x" }), await paper("wv m two", { abstractNote: "x" }), await paper("wv s three", { abstractNote: "x" })];
        await wvT.sleep(3400);   // fixed-wait: their own adds are over
        const l = listed(A);
        await A.ZoteroPane.selectItem(green.id);
        await watch(A, () => Zotero.Items.trashTx([three[0].id]));
        await watch(A, () => three[1].eraseTx());
        await watch(A, () => Zotero.DB.executeTransaction(() => coll.removeItems([three[2].id])));
        assert.sameMembers(listed(A), l.filter((id) => !three.some((x) => x.id === id)), "only they left");
        assert.deepEqual(selected(), [green.id], "the selected paper is still the one selected");
    });

    // Zotero selects a changed paper again when it was the one selected. A paper added in the last 10 s has a rule of its own
    // (filter-fresh.ts), which hid what happens to all the others: the filter was taken off.
    for (const [who, sel, late] of /** @type {[string, boolean, boolean][]} */ ([["the one selected", true, true], ["not selected", false, true], ["selected and just added", true, false]])) {
        it("a title changed, so that the paper moves in the list: " + who, async function () {
            const p = await paper("wv a moves", { abstractNote: "x" });
            await wvT.sleep(3400);   // fixed-wait: its own add is over
            if (late) wv._wvRecentlyAddedItemIDs.clear();
            await A.ZoteroPane.selectItem(sel ? p.id : green.id);
            const l = listed(A), at = rpOf(A)._rowMap[p.id];
            await watch(A, () => { p.setField("title", "wv z moves"); return p.saveTx(); });
            assert.isAbove(rpOf(A)._rowMap[p.id], at + 10, "fixture: it moved past papers the filter hides");
            assert.isTrue(wv._wvWithFilterWin(A, () => wv._isFilterActive(wv._filterState)), "the filter is still on");
            assert.sameMembers(listed(A), l, "the same papers");
            assert.deepEqual(selected(), [sel ? p.id : green.id], "the same one is selected");
        });
    }

    it("a paper put in another collection: this list is not touched", async function () {
        const rp = rpOf(A), view = rp._wvFilterView;
        await watch(A, async () => {
            const it = new Zotero.Item("book"); it.libraryID = L(); it.setField("title", "wv " + HID + " elsewhere"); it.addToCollection(elsewhere.id);
            await it.saveTx({ skipSelect: true }); made.push(it);
        }, null, 200);
        assert.strictEqual(rp._wvFilterView, view, "the same view");
    });

    it("a quick search on, with the filter", async function () {
        const box = /** @type {any} */ (wvT.lib().wvViewEl(A.document, "zotero-tb-search"));
        const search = async (s) => { box.value = s; await A.ZoteroPane.itemsView.setFilter("search", s); await wvT.sleep(4500); };   // fixed-wait: the search's last pass is over
        try {
            await search("wv");
            assert.includeMembers(listed(A), [green.id, blue.id], "fixture: the two that match both");
            const p = [];
            await watch(A, async () => { p.push(await paper("wv zz searched", { abstractNote: "x" })); }, null, 2500);
            assert.include(listed(A), p[0].id, "the new one is listed");
        }
        finally { await search(""); }
    });

    const second = async () => {
        if (B && !B.closed) return;
        B = await wvT.openMainWindow();
        assert.isOk(B, "fixture: a second window");
        assert.isOk(await wvT.waitFor(() => (B.ZoteroPane.itemsView && B.ZoteroPane.collectionsView && B._wvFilterTreeObserver) || null, 20000), "fixture: its filter is wired");
        await B.ZoteroPane.collectionsView.selectCollection(coll.id);
        await B.ZoteroPane.itemsView.waitForLoad();
    };
    /** The frames `w` draws in `ms`. */
    const framesIn = async (w, ms) => {
        let n = 0, on = true;
        const one = () => { if (on) { n++; w.requestAnimationFrame(one); } };
        w.requestAnimationFrame(one);
        await wvT.sleep(ms);   // fixed-wait: the frames in it are counted
        on = false;
        return n;
    };
    /** `fn` with the first window in the upper half of the screen and the second in the lower one: a window that another
     *  covers is given hardly any frame, and it is their frames that are looked at. */
    const oneAboveTheOther = async (fn) => {
        const was = [A, B].map((w) => ({ w, at: [w.screenX, w.screenY], size: [w.outerWidth, w.outerHeight] })), s = A.screen, h = Math.floor(s.availHeight / 2);
        try {
            [A, B].forEach((w, i) => { w.resizeTo(Math.min(w.outerWidth, s.availWidth), Math.min(w.outerHeight, h)); w.moveTo(s.availLeft, s.availTop + i * h); });
            for (const w of [A, B]) {
                const until = wvT.budget(15000);
                let n = await framesIn(w, 300);
                while (n <= 5 && !until.over()) n = await framesIn(w, 300);
                assert.isAbove(n, 5, "fixture: the " + (w === A ? "first" : "second") + " window is drawn, in 300 ms");
            }
            await fn();
        } finally { for (const { w, at, size } of was) { w.resizeTo(size[0], size[1]); w.moveTo(at[0], at[1]); } }
    };
    it("a second main window with another filter: each keeps its own", async function () {
        await second();
        // The window stays from one try to the next, with the paper of the try before selected: a new paper is shown while it is.
        filter(B, {});
        B.ZoteroPane.itemsView.selection.clearSelection();
        await wvT.sleep(800);   // fixed-wait: the re-applies of the try before are over
        wv._wvRecentlyAddedItemIDs.clear();
        filter(B, { hasURL: true });
        await wvT.sleep(3400);   // fixed-wait: every pass of its ladder is over
        const only = listed(B);
        assert.deepEqual(only, [blue.id], "fixture: the one with a URL, alone");
        await oneAboveTheOther(() => watch(A, () => watch(B, () => paper("wv zz both", {}, {}), [HID, "match green"], 1500)));
        const p = made[made.length - 1];
        assert.sameMembers(listed(B), only.concat(p.id), "the second window: its papers and the new one");
        assert.includeMembers(listed(A), [green.id, blue.id, p.id], "the first: its own");
    });

    // The selection put back after a change was read in the window in front, for every window.
    const CHANGES = {
        "a title edited": (p) => { p.setField("title", "wv z both moves"); return p.saveTx(); },
        "a paper added": () => paper("wv h both comes", { abstractNote: "x", url: "https://example.com/wv" }),
        "a paper trashed": (p) => Zotero.Items.trashTx([p.id]),
    };
    for (const [what, step] of Object.entries(CHANGES)) for (const [says, group] of /** @type {[string, any][]} */ ([["shows the other's paper too", { hasAbstract: true }], ["hides the other's paper", { hasURL: true }]])) {
        it("two windows, each with its own paper selected, " + what + ": each keeps it; the second " + says, async function () {
            await second();
            const p = await paper("wv a both", { abstractNote: "x", url: "https://example.com/wv" });
            await wvT.sleep(3400);   // fixed-wait: its own add is over
            wv._wvRecentlyAddedItemIDs.clear();
            filter(B, group);
            await wvT.sleep(3400);   // fixed-wait: every pass of its ladder is over
            await A.ZoteroPane.selectItem(green.id);
            await B.ZoteroPane.selectItem(blue.id);
            const mine = () => ({ first: selected(A), second: selected(B) }), was = { first: [green.id], second: [blue.id] };
            assert.deepEqual(mine(), was, "fixture: each its own");
            const at = rpOf(B)._rowMap[p.id];
            await step(p);
            assert.deepEqual(mine(), was, "right after");
            if (/title/.test(what)) assert.isAbove(rpOf(B)._rowMap[p.id], at + 10, "fixture: it moved past hidden papers");
            await wvT.sleep(3400);   // fixed-wait: every pass of the ladder is over
            assert.deepEqual(mine(), was, "and once the filter has been applied again");
        });
    }
});
