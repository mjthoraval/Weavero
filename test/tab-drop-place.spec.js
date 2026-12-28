/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT */

// Where a drop on the tab bar lands when some tabs are not seen: a tab pinned behind its icon, those of a collapsed group
// (rolling review 12270905-1 M1 to M3, 2026-12-27). The place under the pointer is among the tabs SEEN, the place in
// Zotero's list counts them all.
describe("Weavero — the place of a drop on the tab bar", function () {
    this.timeout(90000);
    const native = wvT.nativeWindows();
    let wv, win, ZT, doc, prevGroups, first;
    const notes = new Map(), groups = [];   // name -> note
    const tabOf = (n, w = win) => w.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === notes.get(n).id);
    const el = (n) => doc.querySelector(`#tab-bar-container .tabs-wrapper .tab[data-id="${tabOf(n).id}"]`);
    const shown = (n) => { const e = tabOf(n) && el(n); return !!e && e.getBoundingClientRect().width > 0; };
    /** The names of the tabs of this file, in the order of Zotero's list. */
    const order = (w = win) => w.Zotero_Tabs._tabs.map((t) => [...notes.keys()].find((n) => t.data && t.data.itemID === notes.get(n).id)).filter(Boolean).join(" ");
    const icon = (n) => doc.querySelector(`#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id="${tabOf(n).id}"]`);
    const open = (...names) => { for (const n of names) ZT.add({ type: "note-unloaded", title: "Place " + n, data: { itemID: notes.get(n).id }, select: false }); };
    /** Pinned by Weavero: Zotero 10 alone. */
    const pin = async (...names) => {
        for (const n of names) wv._pinnedTabsAdd(notes.get(n).libraryID, notes.get(n).key);
        wv._applyPinnedTabs(win);
        assert.ok(await wvT.waitFor(() => names.every((n) => icon(n) && !shown(n)), 8000), "drawn as icons: " + names);
    };
    const group = async (collapsed, ...names) => {
        const g = wv._tabGroupCreate("WV place " + names[0], wv._wvTabGroupNextColor());
        groups.push(g.id);
        for (const n of names) wv._wvTabGroupAddTab(win, tabOf(n).id, g.id);
        if (collapsed) wv._tabGroupsSet(wv._tabGroupsGet().map((x) => (x.id === g.id ? { ...x, collapsed: true } : x)));
        wv._wvTabGroupApplyEverywhere();
        assert.ok(await wvT.waitFor(() => names.every((n) => el(n) && el(n).getAttribute("data-wv-group") === g.id && shown(n) !== collapsed), 8000), "drawn as a group: " + names);
        return g.id;
    };
    /** `types` in turn on the bar, at the part `part` of the width of `target`. */
    const fire = (types, target, part, kind, data) => {
        const r = target.getBoundingClientRect(), dataTransfer = new win.DataTransfer();
        dataTransfer.setData(kind, data);
        for (const type of types) target.dispatchEvent(new win.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer, clientX: Math.round(r.left + r.width * part), clientY: Math.round(r.top + r.height / 2) }));
    };
    const seen = (what) => wvT.waitFor(() => ["A", "B", "C", "D"].every(shown), 8000).then((ok) => assert.ok(ok, what || "the tabs are drawn"));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); doc = win.document; ZT = win.Zotero_Tabs;
        first = ZT.selectedID;
        prevGroups = Zotero.Prefs.get("weavero.enableTabGroups");
        Zotero.Prefs.set("weavero.enableTabGroups", true);
        for (const n of ["A", "B", "C", "D", "P1", "P2", "NEW", "NEW2"]) {
            const it = new Zotero.Item("note");
            it.setNote("<p>WV-TEST drop place " + n + "</p>");
            await it.saveTx();
            notes.set(n, it);
        }
    });
    const clear = async () => {
        for (const it of notes.values()) wv._pinnedTabsRemove(it.libraryID, it.key);
        for (const n of notes.keys()) for (let t; (t = tabOf(n));) ZT.close(t.id);
        wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => !groups.includes(g.id)));
        groups.length = 0;
        win._wvSelTabIDs = new Set();
        wv._applyPinnedTabs(win);
        wv._wvTabGroupApplyEverywhere();
        try { ZT.select(first); } catch (e) {}
        await wvT.waitFor(() => !order() && !doc.querySelector("#wv-pinned-mirrors .wv-pinned-mirror"), 5000);
    };
    beforeEach(() => { assert.strictEqual(order(), "", "a bar without tabs of this file"); });
    afterEach(clear);
    after(async () => {
        if (prevGroups === undefined) Zotero.Prefs.clear("weavero.enableTabGroups"); else Zotero.Prefs.set("weavero.enableTabGroups", prevGroups);
        await wvT.erase(...notes.values());
    });

    describe("an item of the library", () => {
        const drop = async (target, part) => {
            fire(["dragover"], target, part, "zotero/item", String(notes.get("NEW").id));
            const line = win._wvTabDropInd, x = line && line.style.display !== "none" ? parseFloat(line.style.left) + 1.5 : null;
            fire(["drop"], target, part, "zotero/item", String(notes.get("NEW").id));
            assert.ok(await wvT.waitFor(() => tabOf("NEW"), 6000), "a tab");
            return x;
        };
        it("between C and D with two pinned tabs: there, where the line stands", async function () {
            if (native) this.skip();   // Zotero 11 takes a drop outside a tab group itself
            open("P1", "P2", "A", "B", "C", "D");
            await pin("P1", "P2");
            await seen();
            const at = el("D").getBoundingClientRect().left;
            const line = await drop(el("D"), 0.2);
            assert.closeTo(line, at, 2, "the line, left of D");
            assert.strictEqual(order(), "P1 P2 A B C NEW D");
        });
        it("on the pinned icons: after them, before the first tab", async function () {
            if (native) this.skip();
            open("P1", "P2", "A", "B", "C", "D");
            await pin("P1", "P2");
            await seen();
            await drop(icon("P1"), 0.8);
            assert.strictEqual(order(), "P1 P2 NEW A B C D");
        });
        it("between C and D after a collapsed group: there; past the last tab: at the end", async function () {
            if (native) this.skip();
            open("P1", "P2", "A", "B", "C", "D");
            await group(true, "P1", "P2");
            await seen();
            await drop(el("D"), 0.2);
            assert.strictEqual(order(), "P1 P2 A B C NEW D");
            ZT.close(tabOf("NEW").id);
            await seen();
            await drop(el("D"), 0.8);
            assert.strictEqual(order(), "P1 P2 A B C D NEW");
        });
        it("inside an open group that stands after a collapsed one: between the two tabs, in the group", async () => {
            open("P1", "P2", "A", "B", "C", "D");
            await group(true, "P1", "P2");
            const g = await group(false, "B", "C");
            await seen();
            await drop(el("B"), 0.8);
            assert.strictEqual(order(), "P1 P2 A B NEW C D");
            assert.strictEqual(wv._wvTabGroupStamp(tabOf("NEW")), g, "in the group");
        });
    });

    // Zotero 10 alone: Zotero 11 has no reader windows, and moves tabs between its windows itself.
    describe("several tabs of a reader window", () => {
        const put = [];
        const instead = (o, k, fn) => { const own = Object.prototype.hasOwnProperty.call(o, k), was = o[k]; o[k] = fn; put.push(() => { if (own) o[k] = was; else delete o[k]; }); };
        /** NEW and NEW2, selected in a reader window (the window alone is not real), dropped at the part `part` of `target`. */
        const drop = async (target, part) => {
            const from = {}, tabs = ["NEW", "NEW2"].map((n) => ({ id: "s-" + n, itemID: notes.get(n).id, type: "note" })), state = wv._wvWTState;
            instead(wv, "_wvWTState", (w) => (w === from ? { tabs } : state.call(wv, w)));
            instead(wv, "_wvWTMultiSelTargets", () => tabs.map((t) => t.id));
            instead(wv, "_wvWTCloseTab", () => {});
            instead(wv, "_wvMergeDragSourceWin", from);
            fire(["drop"], target, part, "application/x-weavero-reader-merge", JSON.stringify({ itemID: tabs[0].itemID, multiTab: true, sourceTabId: tabs[0].id, readerType: "note" }));
            assert.ok(await wvT.waitFor(() => tabOf("NEW") && tabOf("NEW2"), 8000), "both tabs");
            await wvT.sleep(600);   // fixed-wait: past the move's own passes (300 ms); the order must hold
        };
        before(function () { if (native) this.skip(); });
        afterEach(() => { for (const f of put.splice(0).reverse()) f(); });
        it("between B and C: there, side by side, both selected", async () => {
            open("A", "B", "C", "D");
            await seen();
            await drop(el("C"), 0.2);
            assert.strictEqual(order(), "A B NEW NEW2 C D");
            assert.sameMembers([...win._wvSelTabIDs], [tabOf("NEW").id, tabOf("NEW2").id]);
            assert.notOk(icon("NEW") || icon("NEW2"), "not pinned");
        });
        it("past the last tab: at the end", async () => {
            open("A", "B", "C", "D");
            await seen();
            await drop(el("D"), 0.8);
            assert.strictEqual(order(), "A B C D NEW NEW2");
        });
    });

    // Zotero 10 alone: Zotero 11 pins, and moves tabs between its windows, itself.
    describe("a tab of another window, on the pinned icons", () => {
        const put = [], calls = [];
        const instead = (o, k, fn) => { const own = Object.prototype.hasOwnProperty.call(o, k), was = o[k]; o[k] = fn; put.push(() => { if (own) o[k] = was; else delete o[k]; }); };
        const KIND = "application/x-weavero-tab-move";
        const ghost = () => doc.querySelector("#tab-bar-container .wv-merge-ghost");
        /** A drag from another window (not real) in course: what it holds. */
        const dragging = (info) => {
            instead(wv, "_wvMainTabDragSourceWin", {});
            instead(wv, "_wvMergeDragInfo", info);
            instead(wv, "_wvTabMultiSelTargets", () => ["s-1"]);
            instead(wv, "_wvMoveTabBetweenMains", (_from, _to, _what, at, last) => { calls.push([at, last]); });
        };
        const three = async () => { open("P1", "P2", "A", "B", "C", "D"); await pin("P1", "P2"); await seen(); };
        before(function () { if (native) this.skip(); });
        afterEach(() => { for (const f of put.splice(0).reverse()) f(); calls.length = 0; if (ghost()) ghost().remove(); });

        it("between two icons: the preview stands there as a pin, and the drop is among the pins", async () => {
            await three();
            dragging({ itemID: notes.get("NEW").id, readerType: "note", title: "NEW" });
            fire(["dragover"], icon("P2"), 0.2, KIND, "x");
            assert.isOk(ghost(), "the preview");
            assert.strictEqual(ghost().nextElementSibling, icon("P2"), "left of the second icon");
            assert.strictEqual(ghost().previousElementSibling, icon("P1"));
            assert.isTrue(ghost().classList.contains("wv-merge-ghost-pin"), "drawn as a pin");
            fire(["drop"], icon("P2"), 0.2, KIND, JSON.stringify({ itemID: notes.get("NEW").id, sourceTabId: "s-1" }));
            const at = ZT._tabs.indexOf(tabOf("P2"));
            assert.deepEqual(calls, [[at, at]], "the place of P2, the last pin");
            assert.notOk(ghost(), "the preview is gone");
        });
        it("after the last icon: a tab as any other, first of them", async () => {
            await three();
            dragging({ itemID: notes.get("NEW").id, readerType: "note", title: "NEW" });
            fire(["dragover"], el("A"), 0.2, KIND, "x");
            assert.strictEqual(ghost().nextElementSibling, el("A"));
            assert.isFalse(ghost().classList.contains("wv-merge-ghost-pin"));
            fire(["drop"], el("A"), 0.2, KIND, JSON.stringify({ itemID: notes.get("NEW").id, sourceTabId: "s-1" }));
            const last = ZT._tabs.indexOf(tabOf("P2"));
            assert.deepEqual(calls, [[last + 1, last]]);
        });
        it("a page tab, never pinned: its preview stands after the icons", async () => {
            await three();
            dragging({ itemID: null, icon: "wv-connections", title: "Page" });
            fire(["dragover"], icon("P2"), 0.2, KIND, "x");
            assert.strictEqual(ghost().nextElementSibling, el("A"));
            assert.isFalse(ghost().classList.contains("wv-merge-ghost-pin"));
        });
        it("one tab of a reader window: it goes there and is pinned", async () => {
            await three();
            instead(wv, "_moveNoteToTab", (id) => { ZT.add({ type: "note-unloaded", title: "NEW", data: { itemID: id }, select: false }); });
            fire(["drop"], icon("P2"), 0.2, "application/x-weavero-reader-merge", JSON.stringify({ itemID: notes.get("NEW").id, readerType: "note" }));
            assert.ok(await wvT.waitFor(() => tabOf("NEW") && icon("NEW"), 6000), "an icon");
            assert.strictEqual(order(), "P1 NEW P2 A B C D");
        });
        it("two selected tabs of another main window: both go there, both are pinned", async () => {
            await three();
            const from = await wvT.openMainWindow(), last = ZT._tabs.indexOf(tabOf("P2"));
            assert.isOk(from, "a second main window");
            try {
                const ids = ["NEW", "NEW2"].map((n) => from.Zotero_Tabs.add({ type: "note-unloaded", title: "Place " + n, data: { itemID: notes.get(n).id }, select: false }).id);
                await wv._wvMoveSelectionBetweenMains(from, win, ids, last, last, ids[0]);
                await wvT.waitFor(() => tabOf("NEW") && tabOf("NEW2") && icon("NEW") && icon("NEW2"), 12000);
                assert.strictEqual(order(), "P1 NEW NEW2 P2 A B C D");
                assert.ok(icon("NEW") && icon("NEW2"), "both are icons");
                const prev = ZT._prevSelectedID;   // where Zotero goes when the selected tab closes
                assert.ok(!prev || ZT._tabs.some((t) => t.id === prev), "the tab selected before is one of the bar: " + prev);
            }
            finally { await wvT.closeMainWindowsBut([win]); }
        });
    });
});
