/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// Esc during the drag of a tab: nothing moves (rolling review 12270905-1 I1, 2026-12-27). Gecko sends dragend for a cancel
// too, with `mozUserCancelled`; on Zotero 10, where Weavero tears tabs off, a cancel with the pointer over the page tore the
// tab off into a window of its own, and took it out of its tab group. Zotero 11 tears off itself and looks at the mark.
describe("Weavero — Esc cancels the drag of a tab", function () {
    this.timeout(60000);
    const native = wvT.nativeWindows();
    let wv, win, ZT, doc, cont, group, prevGroups, order0, torn;
    const notes = [], put = [];
    const tabOf = (it) => ZT._tabs.find((t) => t.data && t.data.itemID === it.id);
    const el = (id) => doc.querySelector(`#tab-bar-container .tabs-wrapper .tab[data-id="${id}"]`);
    const order = () => ZT._tabs.map((t) => t.id);
    const instead = (o, k, fn) => { const own = Object.prototype.hasOwnProperty.call(o, k), was = o[k]; o[k] = fn; put.push(() => { if (own) o[k] = was; else delete o[k]; }); };

    /** The tab `id` dragged out of the bar over the page, and let go there; `esc`: cancelled. */
    const dragOut = async (id, esc) => {
        const src = el(id), r = src.getBoundingClientRect(), dt = new win.DataTransfer();
        if (esc) Object.defineProperty(dt, "mozUserCancelled", { value: true });
        const ev = (type, target, x, y) => target.dispatchEvent(new win.DragEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y,
            screenX: Math.round(win.mozInnerScreenX + x), screenY: Math.round(win.mozInnerScreenY + y), dataTransfer: dt }));
        const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2), page = Math.round(win.innerHeight / 2);
        ev("dragstart", src, x, y);
        ev("dragover", src, x + 3, y);
        ev("dragleave", cont, x, page);
        dt.dropEffect = "none";
        ev("dragend", src, x, page);
        await wvT.sleep(500);   // fixed-wait: past the commit (80 ms) and the settling (150 ms) of a drag; nothing may follow
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); doc = win.document; ZT = win.Zotero_Tabs;
        cont = doc.getElementById("tab-bar-container");
        prevGroups = Zotero.Prefs.get("weavero.enableTabGroups");
        Zotero.Prefs.set("weavero.enableTabGroups", true);
        for (const n of ["A", "B", "C"]) {
            const it = new Zotero.Item("note");
            it.setNote("<p>WV-TEST drag cancel " + n + "</p>");
            await it.saveTx();
            notes.push(it);
            ZT.add({ type: "note-unloaded", title: "Cancel " + n, data: { itemID: it.id }, select: false });
        }
        group = wv._tabGroupCreate("WV cancel", wv._wvTabGroupNextColor());
        for (const it of notes.slice(0, 2)) wv._wvTabGroupAddTab(win, tabOf(it).id, group.id);
        wv._wvTabGroupApplyEverywhere();
        assert.ok(await wvT.waitFor(() => { const e = el(tabOf(notes[0]).id); return e && e.getAttribute("data-wv-group") === group.id && el(tabOf(notes[2]).id); }, 8000), "fixture: drawn, two in a group");
        await wvT.sleep(300);   // fixed-wait: the bar's own passes after the group
        order0 = order();
        // Each way a tab is torn off, written down instead of done.
        torn = [];
        instead(wv, "_wvMainTearOffTabs", (_w, ids) => { torn.push(ids.slice()); });
        instead(wv, "_wvSwapTearOffToWindow", async () => { torn.push("swap"); return true; });
        if (ZT._getHook) { const hook = ZT._getHook; instead(ZT, "_getHook", (type, name) => (name === "moveToNewWindow" ? async (t) => { torn.push(t.id); } : hook.call(ZT, type, name))); }
    });
    afterEach(() => { torn.length = 0; win._wvSelTabIDs = new Set(); wv._wvTabMultiSelSync(win); });
    after(async function () {
        for (const f of put.reverse()) f();
        for (const it of notes) { const t = tabOf(it); if (t) ZT.close(t.id); }
        if (group) wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => g.id !== group.id));
        wv._wvTabGroupApplyEverywhere();
        if (prevGroups === undefined) Zotero.Prefs.clear("weavero.enableTabGroups"); else Zotero.Prefs.set("weavero.enableTabGroups", prevGroups);
        await wvT.erase(...notes);
    });

    it("let go over the page, the tab is torn off (Zotero 10): what the next cases must not do", async function () {
        if (native) this.skip();
        await dragOut(tabOf(notes[0]).id, false);
        assert.deepEqual(torn, [tabOf(notes[0]).id]);
    });
    it("Esc over the page: no tab torn off, the order and the group as they were", async () => {
        const t = tabOf(notes[0]);
        await dragOut(t.id, true);
        assert.deepEqual(torn, []);
        assert.deepEqual(order(), order0);
        assert.strictEqual(wv._wvTabGroupStamp(t), group.id);
    });
    it("nor several tabs selected together", async () => {
        const ids = notes.slice(1).map((it) => tabOf(it).id);
        win._wvSelTabIDs = new Set(ids); wv._wvTabMultiSelSync(win);
        await dragOut(ids[0], true);
        assert.deepEqual(torn, []);
        assert.deepEqual(order(), order0);
        assert.strictEqual(wv._wvTabGroupStamp(tabOf(notes[1])), group.id);
    });
});
