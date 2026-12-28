/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT */

// Library items dropped on the tab bar. Zotero 11 takes them itself (tabs.js _onOpenDrop, tabBar.jsx): an item with nothing
// to open in its library, an annotation at its place, a tab held under the pointer brought to the front. Weavero took every
// such drop first and lost the three (2026-12-26); there it keeps only a drop inside a tab group, which joins the group.
// An older Zotero has no such drop: all of it is Weavero's.
describe("Weavero — items dropped on the tab bar", function () {
    this.timeout(90000);
    const Z = /** @type {any} */ (Zotero);
    const native = wvT.nativeWindows();
    let wv, win, ZT, doc, bare, pdf, other, ann, group, first, before0;

    const strip = () => native ? doc.querySelector("#tab-bar-container .tabs-wrapper .tabs") : doc.getElementById("tab-bar-container");
    const tabEl = (id) => doc.querySelector(`#tab-bar-container .tabs-wrapper .tab[data-id="${id}"]`);
    const fire = (type, el, x, id) => {
        const dataTransfer = new win.DataTransfer();
        dataTransfer.setData("zotero/item", String(id));
        const r = el.getBoundingClientRect();
        el.dispatchEvent(new win.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer, clientX: x, clientY: Math.round(r.top + r.height / 2) }));
    };
    const past = () => Math.round(Math.max(...[...doc.querySelectorAll("#tab-bar-container .tab[data-id]")].map((n) => n.getBoundingClientRect().right)) + 12);
    const fresh = () => ZT._tabs.filter((t) => !before0.includes(t.id));
    const drop = (el, x, id) => { fire("dragover", el, x, id); fire("drop", el, x, id); };
    /** `fn` with Zotero.Reader.open written down instead of run. */
    const opened = async (fn) => {
        const orig = Z.Reader.open, calls = [];
        Z.Reader.open = async (...a) => { calls.push(a); };
        try { await fn(); await wvT.waitFor(() => calls.length || fresh().length, 5000); }
        finally { Z.Reader.open = orig; }
        return calls;
    };
    /** A tab in the back, alone in a tab group. */
    const grouped = async () => {
        await Z.Reader.open(other.id, null, { openInBackground: true });
        const t = await wvT.waitFor(() => ZT._tabs.find((x) => x.data && x.data.itemID === other.id), 10000);
        assert.isOk(t, "a tab to group");
        group = wv._tabGroupCreate("WV drop group", wv._wvTabGroupNextColor());
        wv._wvTabGroupAddTab(win, t.id, group.id);
        wv._wvTabGroupApplyEverywhere();
        assert.ok(await wvT.waitFor(() => { const e = tabEl(t.id); return e && e.getAttribute("data-wv-group") === group.id; }, 8000), "the tab is drawn in the group");
        before0 = ZT._tabs.map((x) => x.id);
        return t.id;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; doc = win.document;
        first = ZT.selectedID;
        bare = await wvT.createItem("book", { title: "WV drop, nothing to open" });
        pdf = await wvT.createTestPDFItem("wv-drop");
        other = await wvT.createTestPDFItem("wv-drop-other");
        ann = await Z.Annotations.saveFromJSON(pdf, { key: Z.DataObjectUtilities.generateKey(), type: "highlight", color: "#ffd400", text: "invented", comment: "", pageLabel: "1",
            sortIndex: "00000|000000|00000", position: { pageIndex: 0, rects: [[50, 50, 100, 60]] } });
    });
    beforeEach(() => { before0 = ZT._tabs.map((t) => t.id); });
    afterEach(async () => {
        const mine = ZT._tabs.filter((t) => t.id !== first && (!before0.includes(t.id) || (t.data && [pdf.id, other.id].includes(t.data.itemID))));
        for (const t of mine) { try { ZT.close(t.id); } catch (e) {} }
        try { ZT.select(first); } catch (e) {}
        if (group) { wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => g.id !== group.id)); group = null; wv._wvTabGroupApplyEverywhere(); }
        await wvT.waitFor(() => ZT.selectedID === first && !mine.some((t) => tabEl(t.id)), 5000);
    });
    after(async () => { await wvT.erase(bare, pdf, other); });

    it("an item with nothing to open: Zotero 11 shows it in a new library tab, an older Zotero opens nothing", async () => {
        drop(strip(), past(), bare.id);
        if (!native) {
            await wvT.sleep(800);   // fixed-wait: a tab that must NOT come has no state to wait for
            assert.lengthOf(fresh(), 0);
            return;
        }
        const t = await wvT.waitFor(() => fresh()[0], 6000);
        assert.isOk(t, "a new tab");
        assert.ok(ZT.isLibraryTab(t.id), "a library tab");
        assert.ok(await wvT.waitFor(() => ZT.selectedID === t.id && win.ZoteroPane.itemsView && win.ZoteroPane.getSelectedItems(true).includes(bare.id), 15000), "with the item selected");
    });

    it("an annotation: Zotero 11 opens its file at the annotation", async function () {
        if (!native) this.skip();
        const calls = await opened(async () => drop(strip(), past(), ann.id));
        assert.lengthOf(calls, 1, "Zotero opens it");
        assert.strictEqual(calls[0][0], pdf.id);
        assert.deepEqual(calls[0][1], { annotationID: ann.key });
    });

    it("held over a tab in the back, the tab comes to the front (Zotero 11), in a tab group too", async function () {
        if (!native) this.skip();
        const id = await grouped();
        const r = tabEl(id).getBoundingClientRect();
        assert.notStrictEqual(ZT.selectedID, id, "it starts in the back");
        fire("dragover", tabEl(id), Math.round(r.left + r.width / 2), bare.id);
        assert.ok(await wvT.waitFor(() => ZT.selectedID === id, 4000), "brought to the front");
        fire("dragleave", tabEl(id), 0, bare.id);
    });

    it("dropped on a tab of a group, the document joins the group, and nothing of the drag is left on the bar", async () => {
        const id = await grouped();
        const r = tabEl(id).getBoundingClientRect(), x = Math.round(r.left + r.width * 0.75);
        drop(tabEl(id), x, pdf.id);
        const t = await wvT.waitFor(() => fresh()[0], 6000);
        assert.isOk(t, "a new tab");
        assert.strictEqual(t.data.itemID, pdf.id);
        assert.strictEqual(wv._wvTabGroupStamp(t), group.id, "in the group");
        assert.ok(await wvT.waitFor(() => ZT.selectedID === t.id, 5000), "and shown");
        const lines = [win._wvTabDropInd, native && doc.querySelector("#tab-bar-container .tab-drop-indicator")].filter(Boolean);
        for (const l of lines) assert.ok(l.hidden || l.style.display === "none", "no drop line left: " + l.className);
        // Zotero's 750 ms hold over the tab, begun by the dragover, must not bring it to the front after the drop.
        await wvT.sleep(1000);   // fixed-wait: longer than Zotero's 750 ms (tabBar.jsx SPRING_LOAD_DELAY)
        assert.strictEqual(ZT.selectedID, t.id, "the dropped document stays in front");
        assert.lengthOf(fresh(), 1, "opened once: Weavero's drop, not Zotero's too");
    });

    it("dropped outside a group, a document opens once", async () => {
        if (native) {
            const calls = await opened(async () => drop(strip(), past(), pdf.id));
            assert.lengthOf(calls, 1, "Zotero opens it");
            assert.strictEqual(calls[0][0], pdf.id);
            assert.lengthOf(fresh(), 0, "and Weavero adds no tab of its own");
            return;
        }
        drop(strip(), past(), pdf.id);
        assert.ok(await wvT.waitFor(() => fresh().length, 5000), "a tab");
        await wvT.sleep(500);   // fixed-wait: a second tab that must NOT come has no state to wait for
        assert.deepEqual(fresh().map((t) => t.data.itemID), [pdf.id]);
    });
});
