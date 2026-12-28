/* global describe, it, before, after, assert, Zotero, wvT */

// A tab dropped ON another makes a group of the two, as docs/features/tabs-and-windows.md says (addsure149, 2026-12-26). The
// events go through the tab bar's real listeners, Zotero's and Weavero's, at the places a pointer would be (pinned-drag.spec.js).
describe("Weavero — a tab dropped on another tab makes a group", function () {
    this.timeout(90000);
    let wv, win, doc, ZT, cont, prevGroups, items = [];
    const tabOf = (it) => ZT._tabs.find((t) => t && t.data && t.data.itemID === it.id) || null;
    const node = (it) => doc.querySelector('#tab-bar-container .tab[data-id="' + tabOf(it).id + '"]');
    const groups = () => wv._tabGroupsGet().map((g) => g.id);
    const stamp = (it) => wv._wvTabGroupStamp(tabOf(it));

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvTabGroupStamp", "_tabGroupsGet", "_tabGroupsSet", "_wvTabGroupSetStamp", "_applyTabGroups"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        cont = doc.getElementById("tab-bar-container");
        prevGroups = Zotero.Prefs.get("weavero.enableTabGroups");
        Zotero.Prefs.set("weavero.enableTabGroups", true);
        for (const name of ["X", "Y", "Z"]) {
            const it = /** @type {any} */ (new Zotero.Item("note"));
            it.setNote("<p>WV-TEST onto " + name + "</p>");
            await it.saveTx();
            items.push(it);
            await win.ZoteroPane.openNote(it.id, { openInWindow: false });
            assert.ok(await wvT.waitFor(() => tabOf(it) && node(it), 15000, 50), "tab " + name);
        }
        ZT.select("zotero-pane");
        wv._applyTabGroups(win);
        assert.ok(await wvT.waitFor(() => items.every((it) => node(it).getBoundingClientRect().width > 20), 5000, 50), "the tabs drawn");
    });
    after(async function () {
        const mine = items.map((it) => tabOf(it) && stamp(it)).filter(Boolean);
        for (const it of items) { const t = tabOf(it); if (t) { wv._wvTabGroupSetStamp(t, null); ZT.close(t.id); } }
        wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => !mine.includes(g.id)));
        await wvT.erase(...items);
        if (prevGroups === undefined) Zotero.Prefs.clear("weavero.enableTabGroups"); else Zotero.Prefs.set("weavero.enableTabGroups", prevGroups);
    });

    /** `a` dragged onto `b` and held on it for `hold` ms, then dropped. The other tabs slide to make room while one is dragged:
     *  the pointer follows `b`, as a hand does, on its right half (its left half means "before it"). Was `b` highlighted
     *  (`lit`), and the longest time the window stood still between two events until then (`gap`, ms; the handlers' own time is not in it)? */
    async function drop(a, b, hold) {
        const src = node(a), r0 = src.getBoundingClientRect(), dt = new win.DataTransfer();
        const y = Math.round(r0.top + r0.height / 2), x0 = Math.round(r0.left + r0.width / 2);
        const on = () => { const r = node(b).getBoundingClientRect(); return Math.round(r.left + r.width * 0.7); };
        let gap = 0, last = 0;
        const still = () => { if (last) gap = Math.max(gap, Date.now() - last); };
        const ev = (type, x, target) => { still(); target.dispatchEvent(new win.DragEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, screenX: Math.round(win.mozInnerScreenX + x), screenY: Math.round(win.mozInnerScreenY + y), dataTransfer: dt })); last = Date.now(); };
        const at = (x) => { const el = doc.elementFromPoint(x, y); return el && cont.contains(el) ? el : cont; };
        let x = x0;
        ev("dragstart", x0, src);
        for (let i = 1; i <= 5; i++) { x = Math.round(x + (on() - x) * i / 5); ev("dragover", x, at(x)); await wvT.sleep(30); }
        for (const t0 = Date.now(); Date.now() - t0 < hold;) { x = on(); ev("dragover", x, at(x)); await wvT.sleep(50); }
        const lit = !!node(b).classList.contains("wv-group-create-target");
        still();
        const seen = { lit, gap };
        dt.dropEffect = "move";
        ev("drop", x, at(x));
        ev("dragend", x, src);
        return seen;
    }

    function ungroup(its, made) {
        for (const it of its) wv._wvTabGroupSetStamp(tabOf(it), null);
        wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => !made.includes(g.id)));
        wv._applyTabGroups(win);
    }

    it("dropped at once: no group", async function () {
        const had = groups();
        let d = await drop(items[0], items[1], 0);
        // A tab lights after 350 ms: a window that stood still for longer (558 ms seen, 2026-12-26) made the drag a slow one. Once more then.
        if (d.lit && d.gap > 350) {
            await wvT.waitFor(() => stamp(items[0]) && stamp(items[1]), 5000, 50);
            ungroup(items.slice(0, 2), groups().filter((g) => !had.includes(g)));
            d = await drop(items[0], items[1], 0);
        }
        assert.isFalse(d.lit, "not highlighted (the window stood still for " + d.gap + " ms at most)");
        assert.notOk(await wvT.waitFor(() => groups().length !== had.length, 800, 50), "no group made");
    });

    for (const side of ["left", "right"]) {
        it("held on it until it is highlighted, then dropped, from its " + side + ": a new group of the two, the third tab left out", async function () {
            const had = groups();
            const [l, r] = [items[0], items[1]].sort((p, q) => node(p).getBoundingClientRect().left - node(q).getBoundingClientRect().left);
            const [a, b] = side === "left" ? [l, r] : [r, l];
            assert.isTrue((await drop(a, b, 900)).lit, "highlighted");
            assert.ok(await wvT.waitFor(() => stamp(a) && stamp(b), 5000, 50), "grouped");
            const made = groups().filter((g) => !had.includes(g));
            assert.lengthOf(made, 1, "one new group");
            assert.equal(stamp(a), stamp(b));
            assert.notOk(stamp(items[2]));
            // As before, for the other side.
            ungroup([a, b], made);
        });
    }
});
