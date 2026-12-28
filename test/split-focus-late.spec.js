/* global describe, it, before, beforeEach, after, assert, Zotero, wvT, Services */
// Zotero gives a reader the focus a moment after its tab is selected (reader.js focus()). On a busy computer that focus
// landed in a side of a split left meanwhile and selected it again, the other side's did the same, and the two went on
// changing places by themselves (2026-12-27; the old intermittent of split-pane-keeps-item.spec.js, "fixture: the left
// side selected"). Here each reader takes its focus LATE ms after it is asked to.
describe("Weavero — split view: a late focus does not change the side", function () {
    this.timeout(120000);
    const LATE = 400;
    let wv, win, doc, ZT, pdfs = [], l, r, prevSplit, selects = [], late = [], realSelect;
    const sleep = (ms) => wvT.sleep(ms);
    const tabOf = (it) => ZT._tabs.find((x) => x.data && x.data.itemID === it.id);
    const name = (id) => (id === l ? "left" : id === r ? "right" : id);
    /** Which side holds the keyboard. */
    const focused = () => { const a = doc.activeElement, p = a && [l, r].find((id) => { const el = doc.getElementById(id); return el && el.contains(a); }); return p ? name(p) : a && (a.id || a.localName); };
    /** The paper the live item pane is of. */
    const paneItem = () => { const det = doc.getElementById("zotero-context-pane-inner")._getItemContext(ZT.selectedID); return det && det.item && det.item.id; };
    const inUserKey = (key, mods) => wvT.realKey(win, key, mods);

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        if (typeof wv._wvTabSplitCreate !== "function") wvT.absent("plugin._wvTabSplitCreate");
        pdfs = [];   // a case tried again alone runs this again: the first pass's are erased
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        prevSplit = Zotero.Prefs.get("weavero.enableSplitView");
        Zotero.Prefs.set("weavero.enableSplitView", true);
        for (const n of ["left", "right"]) {
            const it = await wvT.createTestPDFItem("wv-split-late-" + n);
            pdfs.push(it);
            await Zotero.Reader.open(it.id, null, { openInWindow: false });
            assert.isOk(await wvT.waitFor(() => tabOf(it), 20000), "fixture: a reader tab");
        }
        l = tabOf(pdfs[0]).id; r = tabOf(pdfs[1]).id;
        assert.isOk(wv._wvTabSplitCreate(win, l, r, { select: "right" }), "fixture: the split");
        await sleep(2000);   // fixed-wait: both readers' own start takes the focus when it likes
        for (const id of [l, r]) {
            // Defined, not assigned: an assignment goes to the reader inside (reader.js, the Proxy's set).
            const reader = Zotero.Reader.getByTabID(id), own = reader.focus;
            Object.defineProperty(reader, "focus", { configurable: true, writable: true, value: async () => { await sleep(LATE); late.push(name(id)); return own.call(reader); } });
        }
        realSelect = ZT.select;
        ZT.select = function (id, ...a) { if (id !== ZT.selectedID) selects.push(name(id)); return realSelect.call(this, id, ...a); };
    });
    beforeEach(async () => {
        assert.isOk(await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 10000, 100), "fixture: the window active");
        ZT.select(r);
        await sleep(1500);   // fixed-wait: every late focus of the case before has come
        ZT.select(r);
        await sleep(1000);   // fixed-wait: the same
    });
    after(async function () {
        if (!win) return;
        try { wvT.pointerAway(win); } catch (e) {}   // left where the last press was: the next spec's rows may open there
        if (realSelect) ZT.select = realSelect;
        for (const id of [l, r]) { const reader = id && Zotero.Reader.getByTabID(id); if (reader) delete reader.focus; }
        for (const s of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, s.id);
        for (const it of pdfs) { const t = tabOf(it); if (t) ZT.close(t.id); }
        ZT.select("zotero-pane");
        await wvT.erase(...pdfs);
        if (prevSplit === undefined) Zotero.Prefs.clear("weavero.enableSplitView"); else Zotero.Prefs.set("weavero.enableSplitView", prevSplit);
        Zotero.Prefs.clear("weavero.tabSplits");
    });

    for (const [first, last] of [["right", "left"], ["left", "right"]]) {
        it("the " + first + " side, then the " + last + " one at once: it stays selected, its item pane shown, and has the keyboard", async () => {
            const id = (n) => (n === "left" ? l : r), it = last === "left" ? pdfs[0] : pdfs[1];
            ZT.select(id(last)); await sleep(900);   // fixed-wait: its late focus has come
            selects = []; late = [];
            ZT.select(id(first));
            await sleep(LATE / 2);   // fixed-wait: before the first side's focus
            ZT.select(id(last));
            await sleep(3000);   // fixed-wait: where the sides must stay there is nothing to wait for
            assert.deepEqual(late.slice(0, 2), [first, last], "fixture: both late focuses came");
            assert.deepEqual(selects, [first, last], "no side selected by itself");
            assert.strictEqual(name(ZT.selectedID), last);
            assert.strictEqual(paneItem(), it.id, "the item pane is that side's");
            assert.strictEqual(focused(), last, "the keyboard");
        });
    }

    it("a click in the other side's document right after a selection selects it at once, and it stays", async () => {
        ZT.select(l);
        await sleep(50);   // fixed-wait: well before the late focus
        selects = [];
        const b = doc.getElementById(r).getBoundingClientRect(), x = b.left + b.width * 0.3, y = b.top + b.height * 0.6, u = win.windowUtils;
        for (const type of ["mousemove", "mousedown", "mouseup"]) {
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, 0, type === "mousemove" ? 0 : 1, 0);
            else win.synthesizeMouseEvent(type, x, y, { button: 0, clickCount: type === "mousemove" ? 0 : 1 });
        }
        assert.isOk(await wvT.waitFor(() => ZT.selectedID === r, 300, 10), "selected at once");
        await sleep(3000);   // fixed-wait: where the side must stay there is nothing to wait for
        assert.deepEqual(selects, ["right"], "once");
        assert.strictEqual(focused(), "right", "the keyboard");
    });

    it("the Tab key into the other side right after a selection selects it at once, and it stays", async () => {
        const before = doc.createElementNS("http://www.w3.org/1999/xhtml", "button");
        before.textContent = "wv";
        before.style.cssText = "visibility: visible; position: fixed; top: 0; left: 0; z-index: 9";
        doc.getElementById(l).append(before);   // the left side's last: Tab from here goes into the right one
        try {
            ZT.select(l);
            await sleep(50);   // fixed-wait: well before the late focus
            before.focus();
            assert.strictEqual(doc.activeElement, before, "fixture: the button has the keyboard");
            selects = [];
            inUserKey("Tab");
            assert.isOk(await wvT.waitFor(() => ZT.selectedID === r, 300, 10), "selected at once; the keyboard: " + focused());
            await sleep(3000);   // fixed-wait: where the side must stay there is nothing to wait for
            assert.deepEqual(selects, ["right"], "once");
            assert.strictEqual(focused(), "right", "the keyboard");
        }
        finally { before.remove(); }
    });
});
