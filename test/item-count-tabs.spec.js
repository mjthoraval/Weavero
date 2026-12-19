/* global describe, it, before, after, beforeEach, assert, Zotero, wvT */

// The item pane's detailed count ("Top-level / Children / Annotations", filter.ts
// _wvWireItemCountBreakdown) with several library tabs in one window (Zotero 11): each tab's item
// pane carries one box, with the numbers of its own list. Weavero started (or updated) while the
// second tab was selected wired that tab's pane, but put the box into the message box found by its
// plain id -- the FIRST tab's -- so every collection switch in the second tab added one more there:
// 1, 11, 21, 31 boxes over three rounds, none in the second tab (found 2026-12-18; filter.ts is the
// same in 1.3.7).
describe("Weavero — the detailed item count in every library tab (Zotero 11)", function () {
    this.timeout(90000);
    let wv, w, ZP, T, firstID, secondID, C1, C2;
    const made = [];
    const paneOf = (tabID) => ZP.getLibraryView(tabID).itemPane;
    const boxes = (tabID) => Array.from(paneOf(tabID).querySelectorAll(".wv-count-tree"));
    /** The "Top-level" total of a tab's box (two columns without a filter: label, number). */
    const topLevel = (tabID) => {
        const b = boxes(tabID)[0];
        return b ? Number(b.firstElementChild.children[3].textContent.replace(/\D/g, "")) : null;
    };
    const listed = (tabID) => ZP.getLibraryView(tabID).itemsView.rowProvider._rows.filter(r => !r.level).length;
    async function show(tabID) {
        T.select(tabID);
        const v = await wvT.waitFor(() => { const x = ZP.getLibraryView(tabID); return x && x.loaded && x.itemsView && ZP.libraryView === x ? x : null; }, 15000);
        assert.ok(v, "fixture: tab " + tabID + " on screen");
        if (typeof v.waitForLibraryTabState === "function") await v.waitForLibraryTabState();
        return v;
    }
    /** The tab on screen on collection `c`, nothing selected, its message drawn. Zotero focuses the
     *  list of a library tab coming to the front on a timer (tabs.js `refocus`), and a list focused
     *  with nothing selected selects its first row (libraryTree.js `focus`): before or after the
     *  collection switch, by chance. The item pane then shows that item and no message, so no box
     *  either (3 reds on rc.8, 2026-12-18). Take that selection off until it stays off. */
    async function go(c) {
        const v = ZP.libraryView, sel = () => v.itemsView.selection;
        const there = () => { const r = v.itemsView.collectionTreeRows[0]; return !!(r && r.ref && r.ref.id === c.id); };
        await v.collectionsView.selectCollection(c.id);
        for (let i = 0; i < 5; i++) {
            assert.ok(await wvT.waitFor(() => {
                if (!there()) return null;
                if (!sel().count) return true;
                sel().clearSelection();
                return null;
            }, 8000, 50), "fixture: " + c.name + " on screen, nothing selected");
            await ZP.itemSelected();
            await wvT.sleep(300);   // fixed-wait: the refresh's own message comes after the switch
            if (!sel().count) return;
        }
        assert.fail("fixture: an item is selected again and again in " + c.name);
    }
    /** Weavero starting, or updating, with the tab on screen now: the step init runs for a window. */
    function restart() {
        for (let i = 0; i < 3; i++) wv._wvUnwireItemCountBreakdown(w);
        for (const b of w.document.querySelectorAll(".wv-count-tree")) b.remove();
        wv._wvWireItemCountBreakdown(w);
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvWireItemCountBreakdown", "_wvUnwireItemCountBreakdown"]) wvT.method(m);
        if (!wvT.nativeWindows()) this.skip(); // version: library tabs are Zotero 11's
        C1 = new Zotero.Collection({ name: "wv-count-tabs one" }); await C1.saveTx();
        C2 = new Zotero.Collection({ name: "wv-count-tabs two" }); await C2.saveTx();
        for (let i = 0; i < 5; i++) {
            const it = await wvT.createItem("book", { title: "wv-count-tabs " + i });
            made.push(it);
            it.setCollections([i < 2 ? C1.id : C2.id]);
            await it.saveTx();
        }
        w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        ZP = w.ZoteroPane; T = w.Zotero_Tabs;
        firstID = T.selectedID;
        assert.ok(await wvT.waitFor(() => (ZP.libraryView && ZP.libraryView.loaded && paneOf(firstID)._wvCountWired) || null, 15000), "fixture: the first tab, wired");
        const had = new Set(T._tabs.map(t => t.id));
        await ZP.newLibraryTab();
        const t2 = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
        assert.ok(t2, "fixture: a second library tab");
        secondID = t2.id;
        await show(secondID);
        await wvT.sleep(500);   // fixed-wait: its per-view wiring follows the load
    });

    after(async function () {
        this.timeout(30000);
        if (w) {
            try { w.close(); } catch (e) {}
            await wvT.waitFor(() => w.closed, 8000);
        }
        await wvT.erase(...made, ...[C1, C2].filter(Boolean));
    });

    it("started with the second tab selected: switching collections there adds no box to the first tab's item pane", async function () {
        await wvT.withPref("weavero.itemCountBreakdown", true, async () => {
            await show(firstID); await go(C1);
            await show(secondID); await go(C2);
            restart();
            const seen = [];
            for (let i = 0; i < 3; i++) {
                await go(C1); await go(C2);
                seen.push(boxes(firstID).length);
            }
            assert.isAtMost(Math.max(...seen), 1, "boxes in the first tab's pane, round by round: " + seen.join(" -> "));
            assert.strictEqual(boxes(secondID).length, 1, "the second tab's pane has its box, once");
            assert.strictEqual(topLevel(secondID), 3, "with the second tab's numbers");
            await show(firstID); await go(C1);
            assert.strictEqual(boxes(firstID).length, 1, "the first tab's pane has its box too, once");
            assert.strictEqual(topLevel(firstID), 2, "with the first tab's numbers");
        });
    });

    it("the second tab opened after Weavero started has its box", async function () {
        await wvT.withPref("weavero.itemCountBreakdown", true, async () => {
            await show(firstID);
            restart();
            await go(C1);
            await show(secondID);
            wv._wvWireItemCountBreakdown(w);   // the wiring table's per-view step
            await go(C2);
            assert.strictEqual(boxes(secondID).length, 1, "the second tab");
            assert.strictEqual(boxes(firstID).length, 1, "the first tab");
        });
    });

    it("a tab in the back drawn again counts its own list, not the one on screen", async function () {
        await wvT.withPref("weavero.itemCountBreakdown", true, async () => {
            await show(firstID); await go(C1);
            await show(secondID); await go(C2);
            restart();
            paneOf(firstID).render();
            await wvT.waitFor(() => boxes(firstID).length === 1, 3000, 50);
            assert.deepEqual([listed(firstID), listed(secondID)], [2, 3], "fixture: the two lists");
            assert.strictEqual(topLevel(firstID), 2, "the first tab's box");
            assert.strictEqual(paneOf(secondID).querySelectorAll(".wv-count-tree").length <= 1, true, "and the second's is not doubled");
        });
    });

    it("several items selected in the second tab: the box is in that tab's prompt", async function () {
        await wvT.withPref("weavero.itemCountBreakdown", true, async () => {
            await show(firstID); await go(C1);
            await show(secondID); await go(C2);
            restart();
            await ZP.itemsView.selectItems(made.slice(2, 5).map(x => x.id));
            const prompt = (id) => paneOf(id).querySelector("#batch-edit-prompt");
            assert.ok(await wvT.waitFor(() => prompt(secondID).querySelector(".wv-count-tree"), 5000, 50), "in the second tab's prompt");
            assert.isNull(prompt(firstID).querySelector(".wv-count-tree"), "not in the first tab's");
            assert.strictEqual(Number(prompt(secondID).querySelector(".wv-count-tree").firstElementChild.children[3].textContent), 3, "the three selected");
        });
    });

    it("disabled: every tab's pane is Zotero's again", async function () {
        await wvT.withPref("weavero.itemCountBreakdown", true, async () => {
            await show(firstID); await go(C1);
            restart();
            await show(secondID);
            wv._wvWireItemCountBreakdown(w);
            await go(C2);
            try {
                wv._wvUnwireItemCountBreakdown(w);
                for (const id of [firstID, secondID]) {
                    const p = paneOf(id);
                    assert.isFalse(Object.prototype.hasOwnProperty.call(p, "_wvCountWired"), id + ": the mark");
                    assert.isNotOk(p._wvOrigSetItemPaneMessage || p._wvOrigRenderBatchPrompt, id + ": the saved originals");
                    assert.strictEqual(boxes(id).length, 0, id + ": no box left");
                }
            }
            finally { wv._wvWireItemCountBreakdown(w); }
        });
    });
});
