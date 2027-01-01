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
     *  (`lit`), and the time the drag took between its events until then (`gap`, ms, all of them; the handlers' own time is not in it)?
     *  `pause`: the wait after each of its first five steps. */
    async function drop(a, b, hold, pause = 30) {
        const src = node(a), r0 = src.getBoundingClientRect(), dt = new win.DataTransfer();
        const y = Math.round(r0.top + r0.height / 2), x0 = Math.round(r0.left + r0.width / 2);
        const on = () => { const r = node(b).getBoundingClientRect(); return Math.round(r.left + r.width * 0.7); };
        let gap = 0, last = 0;
        const still = () => { if (last) gap += Date.now() - last; };
        const ev = (type, x, target) => { still(); target.dispatchEvent(new win.DragEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, screenX: Math.round(win.mozInnerScreenX + x), screenY: Math.round(win.mozInnerScreenY + y), dataTransfer: dt })); last = Date.now(); };
        const at = (x) => { const el = doc.elementFromPoint(x, y); return el && cont.contains(el) ? el : cont; };
        let x = x0;
        ev("dragstart", x0, src);
        for (let i = 1; i <= 5; i++) { x = Math.round(x + (on() - x) * i / 5); ev("dragover", x, at(x)); if (pause) await wvT.sleep(pause); }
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
        // A tab lights after 350 ms: a slow window made the drag a slow one, by one wait (558 ms, 2026-12-26) or by the five together
        // (173 ms at most each, GitHub's Mac, 2026-12-28). Once more then, with no wait in it.
        if (d.lit && d.gap > 350) {
            await wvT.waitFor(() => stamp(items[0]) && stamp(items[1]), 5000, 50);
            ungroup(items.slice(0, 2), groups().filter((g) => !had.includes(g)));
            d = await drop(items[0], items[1], 0, 0);
        }
        assert.isFalse(d.lit, "not highlighted (" + d.gap + " ms between the drag's events)");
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
            assert.isAbove(ZT._tabs.indexOf(tabOf(a)), ZT._tabs.indexOf(tabOf(b)), "the dragged one after the other");
            // As before, for the other side.
            ungroup([a, b], made);
        });
    }

    // ChatGPT review 07-01A 8, 2026-12-31. The drop itself, without the pointer: Zotero's own move, at the end of a drag, can hide it.
    for (const [from, to] of [[0, 1], [0, 2], [2, 0], [2, 1]]) it("tab " + (from + 1) + " of three dropped on tab " + (to + 1) + ": right after it, the third where it was", function () {
        const had = groups(), row = items.slice().sort((p, q) => ZT._tabs.indexOf(tabOf(p)) - ZT._tabs.indexOf(tabOf(q)));
        const a = row[from], b = row[to];
        const want = row.filter((it) => it !== a);
        want.splice(want.indexOf(b) + 1, 0, a);
        wv._wvTabGroupCreateFromDrop(win, tabOf(b).id, tabOf(a).id);
        try {
            const now = row.slice().sort((p, q) => ZT._tabs.indexOf(tabOf(p)) - ZT._tabs.indexOf(tabOf(q)));
            assert.deepEqual(now.map((it) => row.indexOf(it) + 1), want.map((it) => row.indexOf(it) + 1), "the tabs' order");
            assert.isOk(stamp(a));
            assert.equal(stamp(a), stamp(b), "one group");
        }
        finally { ungroup([a, b], groups().filter((g) => !had.includes(g))); }
    });
});
