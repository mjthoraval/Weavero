/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */
// A double-click on a References or Cited by row opens its item's file, as the items
// list opens one (MJT 2026-12-20 15:36, "A double click on an item in the references
// should open the attachment file when possible, to match the behaviour in Zotero's item
// tree"): Zotero's own ZoteroPane.viewItems([item], event) of the row's window -- what
// zoteroPane.js onItemTreeActivate calls for a left double-click --
// through refs.ts _wvRefsViewItem. The single click keeps its action (the entry in the
// PDF; the citing paper at the citation) and runs once, at the first click; the second
// click of the pair is the double-click's. A double-click on a row's button: the buttons' own
// clicks only. A reference you do not have opens its web page, what its globe opens, and Enter
// does what a double-click does on both panes, each row's tooltip saying which (citehead140 part 2;
// until then "nothing new" on a missing one, and a reader pane's Enter was its click).
// viewItems and the single-click actions are stubbed: what Zotero then opens is its own
// path (docs/real-input-testing.md, the hand test of a real double-click).
describe("Weavero — references: a double-click on a row opens its item, as the items list does", function () {
    this.timeout(60000);
    let wv, win, doc, paper, other;
    const made = [], built = [];
    let calls, singles, webs, origView, realShow, hadOwn = {};

    const readerCtx = () => ({ _window: win, itemID: null, tabID: null });
    const libCtx = () => ({ wvLib: true, itemID: 0, _window: win, tabID: null, type: "pdf" });
    async function article(title) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", "2006");
        await it.saveTx();
        made.push(it);
        return it;
    }
    function host() {
        const h = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        h.className = "wv-test-refs-dblclick";
        doc.documentElement.appendChild(h);
        built.push(h);
        return h;
    }
    /** A real double-click's sequence on `el`: click (detail 1), click (detail 2), dblclick. */
    function doubleClick(el) {
        const at = { bubbles: true, cancelable: true, button: 0, view: win };
        el.dispatchEvent(new win.MouseEvent("click", Object.assign({ detail: 1 }, at)));
        el.dispatchEvent(new win.MouseEvent("click", Object.assign({ detail: 2 }, at)));
        const dbl = new win.MouseEvent("dblclick", Object.assign({ detail: 2 }, at));
        el.dispatchEvent(dbl);
        return dbl;
    }
    const settle = () => wvT.waitFor(() => calls.length || null, 1500, 20);
    /** No fixed wait to prove that nothing opened: a known double-click AFTER the one under
     *  test. The handler's refusals all come before its first await (refs.ts
     *  _wvRefsViewItem), so once the barrier's call is in, the earlier one had its chance. */
    async function barrier() {
        const list = host();
        wv._wvRefsSecRow(list, doc, readerCtx(), { entry: { text: "[9] Barrier", label: "[9]" }, hit: { ids: [other.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
        list.querySelector(".wv-refs-sec-row").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2, view: win }));
        assert.ok(await wvT.waitFor(() => calls.length || null, 3000, 20), "the barrier's call");
        assert.deepEqual(calls.map((c) => c.items[0].id), [other.id], "only the barrier's double-click opened anything");
    }
    const stubOwn = (name, fn) => {
        if (!(name in hadOwn)) hadOwn[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined;
        wv[name] = fn;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsSecRow", "_wvCbSecRow", "_wvRefsViewItem", "_wvRefsShowEntry", "_wvCbOpenAt", "_wvRefsWebOpen", "_wvCbOnlineRow"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        paper = await article("WV-TEST dblclick: the cited paper");
        other = await article("WV-TEST dblclick: the citing paper");
        origView = win.ZoteroPane.viewItems;
        realShow = wv._wvRefsShowEntry;
    });

    beforeEach(function () {
        calls = [];
        singles = [];
        webs = [];
        win.ZoteroPane.viewItems = async function (items, event) { calls.push({ items, event }); };
        stubOwn("_wvRefsShowEntry", (_reader, entry) => { singles.push(["entry", entry && entry.text]); });
        // Never the network: what the globe would open is counted.
        stubOwn("_wvRefsWebOpen", async (_reader, entry) => { webs.push(entry && entry.text); return null; });
        stubOwn("_wvCbOpenAt", async (_ctx, att, cited) => { singles.push(["openAt", att, cited]); return true; });
    });

    afterEach(function () {
        win.ZoteroPane.viewItems = origView;
        for (const k of Object.keys(hadOwn)) { if (hadOwn[k] === undefined) delete wv[k]; else wv[k] = hadOwn[k]; }
        hadOwn = {};
        try { Zotero.Prefs.clear("viewOnDoubleClick"); } catch (e) {}
    });

    after(async function () {
        win.ZoteroPane.viewItems = origView;
        for (const h of built) h.remove();
        for (const it of made) { try { await wvT.erase(it); } catch (e) {} }
    });

    it("a References row of a reference you have: ZoteroPane.viewItems([that item], the dblclick); the entry shown once, at the first click", async function () {
        const list = host();
        wv._wvRefsSecRow(list, doc, readerCtx(), { entry: { text: "[1] Schurig 2006", label: "[1]" }, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
        const row = list.querySelector(".wv-refs-sec-row");
        assert.ok(row, "fixture: the row");
        const dbl = doubleClick(row.querySelector(".wv-refs-sec-text") || row);
        assert.ok(await settle(), "viewItems called");
        assert.equal(calls.length, 1, "once");
        assert.deepEqual(calls[0].items.map((i) => i.id), [paper.id], "the row's item");
        assert.strictEqual(calls[0].event, dbl, "Zotero's own event: the double-click");
        assert.deepEqual(singles, [["entry", "[1] Schurig 2006"]], "the single click's action ran once, first");
    });

    // The library pane's References and Cited by sections (reader.wvLib, the item pane of a main
    // window): a click selects the row and opens nothing, a double-click opens the row's item -- one
    // tab -- and the jump to the citation is the menus' "Go to the Reference in …" (MJT 2026-12-20
    // ~16:59, "Click selects (Recommended)": "As in Zotero's item list: in the library pane a single
    // click only selects the row; double-click opens the reference's file; jumping to the citation
    // moves to the row's ⋯ menu. One tab, no delay. The reader pane keeps the scroll on single
    // click."). Until then the first click's _wvRefsShowEntry opened the citing PDF itself
    // (Zotero.Reader.open), so a double-click opened two tabs (master's review 2026-12-20 16:45).
    /** The dot's card, or the right-click's plain menu ("right-click": row-menu.ts, 2026-12-26), once it is up, and closed again by `close`. */
    async function menuUp(how) {
        const id = how === "right-click" ? "wv-row-menu" : "wv-refs-menu";
        const m = await wvT.waitFor(() => { const p = doc.getElementById(id); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(m, "the menu on screen");
        return m;
    }
    async function close(m) {
        try { m.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => (!m.isConnected || m.state === "closed" || null), 3000, 20);
    }
    const rightClick = (el) => el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: Math.round(win.mozInnerScreenX + 200), screenY: Math.round(win.mozInnerScreenY + 200), view: win }));
    const libRefs = () => Object.assign(libCtx(), { itemID: other.id });

    it("the library pane: a References row's click selects it and opens nothing; its double-click opens the row's item once -- one tab", async function () {
        const opens = [];
        const origOpen = Zotero.Reader.open;
        Zotero.Reader.open = async function (id) { opens.push(id); return null; };
        stubOwn("_wvRefsShowEntry", function (r, entry) { singles.push(["entry", entry && entry.text]); return realShow.call(wv, r, entry); });
        try {
            const list = host();
            wv._wvRefsSecRow(list, doc, libRefs(), { entry: { text: "[1] Schurig 2006", label: "[1]", rects: [[0, 72, 700, 90, 712]] }, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
            const row = list.querySelector(".wv-refs-sec-row");
            assert.ok(row, "fixture: the row");
            const text = row.querySelector(".wv-refs-sec-text") || row;
            text.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1, view: win }));
            assert.equal(row.getAttribute("data-wv-refs-sel"), "true", "the click selects the row");
            assert.deepEqual(singles, [], "the click opens nothing: no entry shown, no landing");
            const dbl = doubleClick(text);
            assert.ok(await settle(), "viewItems called");
            assert.equal(calls.length, 1, "once");
            assert.deepEqual(calls[0].items.map((i) => i.id), [paper.id], "the row's item");
            assert.strictEqual(calls[0].event, dbl, "Zotero's own event: the double-click");
            calls.length = 0;
            await barrier();
            assert.deepEqual(singles, [], "no click of the double-click showed the entry");
            assert.deepEqual(opens, [], "the citing PDF never opened: the double-click's tab is the only one");
            // One row selected in the pane: a second row's click moves the selection.
            wv._wvRefsSecRow(list, doc, libRefs(), { entry: { text: "[2] Nobody 1999", label: "[2]" }, hit: null }, [], new Set(), []);
            const row2 = list.querySelectorAll(".wv-refs-sec-row")[1];
            row2.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1, view: win }));
            assert.equal(row2.getAttribute("data-wv-refs-sel"), "true", "the second row selected");
            assert.isFalse(row.hasAttribute("data-wv-refs-sel"), "the first one no longer");
            assert.deepEqual(singles, [], "still nothing opened");
        }
        finally { Zotero.Reader.open = origOpen; }
    });

    // Enter on a focused row of the LIBRARY's pane opens the row's item, as Enter does in
    // Zotero's items list: its click only selects since "Click selects" (MJT 2026-12-20
    // ~16:59), and Enter used to be that click (list-filter.ts _wvLfListKeys; master's
    // review of ppside140-cd, 2026-12-20 17:38). A reader's pane keeps Enter = its click.
    it("the library pane: Enter on a focused References row selects it and opens its item once; on a reader's pane too, where Space is the row's click", async function () {
        wvT.method("_wvLfListKeys");
        const opens = [];
        const origOpen = Zotero.Reader.open;
        Zotero.Reader.open = async function (id) { opens.push(id); return null; };
        try {
            const list = host();
            wv._wvLfListKeys(list, list);
            wv._wvRefsSecRow(list, doc, libRefs(), { entry: { text: "[1] Schurig 2006", label: "[1]", rects: [[0, 72, 700, 90, 712]] }, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
            const row = list.querySelector(".wv-refs-sec-row");
            assert.ok(row && row.hasAttribute("data-wv-lf-row"), "fixture: a list row");
            row.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.equal(row.getAttribute("data-wv-refs-sel"), "true", "Enter selects the row");
            assert.ok(await settle(), "viewItems called");
            assert.equal(calls.length, 1, "once");
            assert.deepEqual(calls[0].items.map((i) => i.id), [paper.id], "the row's item");
            assert.deepEqual(singles, [], "no entry shown on the library pane");
            assert.deepEqual(opens, [], "no citing PDF opened");
            calls.length = 0;
            // The reader's pane: Enter opens the paper, one rule in every list; Space is the row's click
            // (the entry shown), nothing else opens.
            const rl = host();
            wv._wvLfListKeys(rl, rl);
            wv._wvRefsSecRow(rl, doc, readerCtx(), { entry: { text: "[3] Reader 2001", label: "[3]" }, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
            const rrow = rl.querySelector(".wv-refs-sec-row");
            rrow.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.ok(await settle(), "viewItems called from the reader's pane");
            assert.deepEqual(calls.map((c) => c.items.map((i) => i.id)), [[paper.id]], "the reader's Enter opens the row's item, once");
            assert.deepEqual(singles, [], "and shows no entry");
            calls.length = 0;
            rrow.dispatchEvent(new win.KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
            assert.deepEqual(singles, [["entry", "[3] Reader 2001"]], "Space shows the entry, as a click");
            await barrier();
        }
        finally { Zotero.Reader.open = origOpen; }
    });

    it("the library pane: the References row's menus -- the dot and the right-click -- go to the citation: \"Go to the Reference in “<this paper>”\"; a reader's pane has no such entry", async function () {
        const entry = { text: "[1] Schurig 2006", label: "[1]", rects: [[0, 72, 700, 90, 712]] };
        const list = host();
        wv._wvRefsSecRow(list, doc, libRefs(), { entry, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
        const row = list.querySelector(".wv-refs-sec-row");
        // No ⋯ any more: the dot opens the menu (MJT 2026-12-20 22:33, "the ⋯ goes, a click on the dot
        // opens the reference menu, as on the paper").
        assert.isNull(row.querySelector('.wv-refs-btn[data-wv-refs-act="more"]'), "no ⋯ on the row");
        const dot = row.querySelector(".wv-refs-mark");
        assert.ok(dot, "fixture: the row's dot");
        for (const how of ["dot", "right-click"]) {
            singles.length = 0;
            if (how === "dot") dot.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1, view: win }));
            else rightClick(row);
            const m = await menuUp(how);
            try {
                const go = m.querySelector(':scope > menuitem[data-wv-refs-act="goto"]');
                assert.ok(go, how + ": the entry is there");
                assert.include(go.getAttribute("label"), "WV-TEST dblclick: the citing paper", how + ": it names the paper");
                go.doCommand();
                assert.ok(await wvT.waitFor(() => singles.length || null, 3000, 20), how + ": it ran");
                assert.deepEqual(singles, [["entry", "[1] Schurig 2006"]], how + ": the entry shown in this paper's PDF, the reader's click's action");
            }
            finally { await close(m); }
        }
        assert.deepEqual(calls, [], "nothing opened by viewItems");
        // A reader's pane: the click shows the entry, so its menu has no Go to.
        const list2 = host();
        wv._wvRefsSecRow(list2, doc, readerCtx(), { entry, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
        rightClick(list2.querySelector(".wv-refs-sec-row"));
        const m = await menuUp("right-click");
        try { assert.isNull(m.querySelector('[data-wv-refs-act="goto"]'), "no Go to in a reader's pane"); }
        finally { await close(m); }
    });

    it("the library pane: a reference you do not have -- its click selects it and opens nothing; its right-click menu goes to it in this paper", async function () {
        const list = host();
        wv._wvRefsSecRow(list, doc, libRefs(), { entry: { text: "[2] Nobody 1999", label: "[2]" }, hit: null }, [], new Set(), []);
        const row = list.querySelector(".wv-refs-sec-row");
        doubleClick(row.querySelector(".wv-refs-sec-text") || row);
        assert.equal(row.getAttribute("data-wv-refs-sel"), "true", "selected");
        assert.deepEqual(singles, [], "this paper's PDF not opened");
        assert.deepEqual(webs, ["[2] Nobody 1999"], "the double-click: its web page, once");
        rightClick(row);
        const m = await menuUp("right-click");
        try {
            const go = m.querySelector(':scope > menuitem[data-wv-refs-act="goto"]');
            assert.ok(go, "the web menu has the entry");
            go.doCommand();
            assert.ok(await wvT.waitFor(() => singles.length || null, 3000, 20), "it ran");
            // An entry without a position (a full text's list): the PDF opens at the entry naming it.
            assert.deepEqual(singles, [["openAt", other.id, 0]], "the paper's PDF, at its entry (no position known)");
        }
        finally { await close(m); }
        await barrier();
    });

    it("a Cited by row on a reader's pane: ZoteroPane.viewItems([the citing work], the dblclick); the landing at the citation once, at the first click", async function () {
        const list = host();
        wv._wvCbSecRow(list, { ids: [other.id], att: 4242, src: "", year: 2006, ct: "" }, { doc, item: paper, ctx: readerCtx(), split: false, icons: null });
        const row = list.querySelector(".wv-cb-row");
        assert.ok(row, "fixture: the row");
        const dbl = doubleClick(row.querySelector(".wv-cb-text") || row);
        assert.ok(await settle(), "viewItems called");
        assert.equal(calls.length, 1, "once");
        assert.deepEqual(calls[0].items.map((i) => i.id), [other.id], "the citing work");
        assert.strictEqual(calls[0].event, dbl, "Zotero's own event: the double-click");
        assert.equal(singles.length, 1, "the single click's landing ran once: " + JSON.stringify(singles));
        assert.equal(singles[0][0], "openAt");
        assert.isFalse(row.hasAttribute("data-wv-refs-sel"), "nothing selected on a reader's pane");
    });

    it("a Cited by row on the library pane: its click selects it and opens nothing; its double-click opens the citing work once; its menus go to the citation in the citing paper", async function () {
        const list = host();
        const ctx = Object.assign(libCtx(), { itemID: paper.id });
        wv._wvCbSecRow(list, { ids: [other.id], att: 4242, src: "", year: 2006, ct: "" }, { doc, item: paper, ctx, split: false, icons: null });
        const row = list.querySelector(".wv-cb-row");
        assert.ok(row, "fixture: the row");
        const text = row.querySelector(".wv-cb-text") || row;
        text.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1, view: win }));
        assert.equal(row.getAttribute("data-wv-refs-sel"), "true", "the click selects the row");
        assert.deepEqual(singles, [], "the click opens nothing");
        const dbl = doubleClick(text);
        assert.ok(await settle(), "viewItems called");
        assert.equal(calls.length, 1, "once");
        assert.deepEqual(calls[0].items.map((i) => i.id), [other.id], "the citing work");
        assert.strictEqual(calls[0].event, dbl, "Zotero's own event: the double-click");
        calls.length = 0;
        await barrier();
        assert.deepEqual(singles, [], "no landing: the double-click's tab is the only one");
        calls.length = 0;
        // The dot opens the row's menu, as References' (no ⋯ since MJT 2026-12-20 22:29-22:33).
        const more = row.querySelector(".wv-refs-mark[data-wv-refs-dot]");
        assert.ok(more, "fixture: the row's dot");
        for (const how of ["dot", "right-click"]) {
            singles.length = 0;
            if (how === "dot") more.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1, view: win }));
            else rightClick(row);
            const m = await menuUp(how);
            try {
                const go = m.querySelector(':scope > menuitem[data-wv-refs-act="goto"]');
                assert.ok(go, how + ": the entry is there");
                assert.include(go.getAttribute("label"), "WV-TEST dblclick: the citing paper", how + ": it names the citing paper");
                go.doCommand();
                assert.ok(await wvT.waitFor(() => singles.length || null, 3000, 20), how + ": it ran");
                assert.deepEqual(singles, [["openAt", 4242, paper.id]], how + ": the citing PDF at its entry for this item, the reader's click's landing");
            }
            finally { await close(m); }
        }
    });

    it("a reference you do not have: a double-click opens its web page, once, as its globe; the entry shown once; the row's tooltip says it", async function () {
        const list = host();
        wv._wvRefsSecRow(list, doc, readerCtx(), { entry: { text: "[2] Nobody 1999", label: "[2]" }, hit: null }, [], new Set(), []);
        const row = list.querySelector(".wv-refs-sec-row");
        doubleClick(row.querySelector(".wv-refs-sec-text") || row);
        assert.equal(singles.length, 1, "the first click shows the entry, once: " + JSON.stringify(singles));
        assert.deepEqual(webs, ["[2] Nobody 1999"], "the web page, once");
        assert.equal(row.getAttribute("title"), "[2] Nobody 1999\nDouble-click to look it up online", "no address in the entry: looked up");
        wv._wvRefsSecRow(list, doc, readerCtx(), { entry: { text: "[3] Nobody 2001 A paper. doi:10.5555/wv.dbl.3", label: "[3]" }, hit: null }, [], new Set(), []);
        const row3 = list.querySelectorAll(".wv-refs-sec-row")[1];
        assert.equal(row3.getAttribute("title").split("\n").pop(), "Double-click to open on doi.org", "its own DOI: that page");
        // The globe's and the dot's own double presses are theirs.
        row3.querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2, view: win }));
        row3.querySelector('.wv-refs-btn[data-wv-refs-act="web"]').dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2, view: win }));
        assert.lengthOf(webs, 1, "no double-click of the row's from its globe or its dot");
        await barrier();
    });

    it("Citing Papers' rows only on OpenAlex: a double-click and Enter open the paper's page, one of yours its file; the tooltips say which", async function () {
        const launched = [];
        stubOwn("_launchURL", (u) => { launched.push(u); });
        const work = { id: "W8800001", doi: "10.5555/wv.dbl.cb", title: "WV-TEST dblclick: only on OpenAlex", year: 2025, authors: ["Ann Online"], pub: "", type: "" };
        const list = host();
        wv._wvLfListKeys(list, list);
        const draw = { doc, item: paper, ctx: readerCtx(), split: false, words: [] };
        const lack = wv._wvCbOnlineRow(list, work, draw, null);
        assert.equal(lack.getAttribute("title").split("\n").pop(), "Double-click to open on doi.org");
        doubleClick(lack.querySelector(".wv-cb-text"));
        assert.deepEqual(launched, ["https://doi.org/10.5555/wv.dbl.cb"], "its page, once");
        lack.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.lengthOf(launched, 2, "Enter: the same");
        assert.lengthOf(calls, 0);
        const have = wv._wvCbOnlineRow(list, work, draw, { ids: [other.id], how: "doi", pdf: false, away: null, others: 0 });
        doubleClick(have.querySelector(".wv-cb-text"));
        assert.ok(await settle(), "viewItems called");
        assert.deepEqual(calls.map((c) => c.items[0].id), [other.id], "one of yours: through Zotero, as the other rows");
        assert.lengthOf(launched, 2, "no web page");
    });

    it("a double-click on a row's button: no viewItems (the button's own clicks)", async function () {
        const list = host();
        wv._wvRefsSecRow(list, doc, readerCtx(), { entry: { text: "[3] Schurig 2006", label: "[3]" }, hit: { ids: [paper.id], how: "doi", pdf: false, away: null, others: 0 } }, [], new Set(), []);
        const btn = list.querySelector(".wv-refs-btn");
        assert.ok(btn, "fixture: a button");
        stubOwn("_wvRefsAct", async () => true);
        btn.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2, view: win }));
        await barrier();
    });

    // zoteroPane.js onItemTreeActivate: `if (event.button && ... && viewOnDoubleClick)`; a left
    // double-click has button 0, so the items list takes the keyboard branch and opens whatever
    // the setting says. Weavero's rows do the same.
    it("Zotero's hidden \"viewOnDoubleClick\" off: still viewItems, as the items list (a left double-click does not read it)", async function () {
        Zotero.Prefs.set("viewOnDoubleClick", false);
        const list = host();
        wv._wvRefsSecRow(list, doc, readerCtx(), { entry: { text: "[4] Schurig 2006", label: "[4]" }, hit: { ids: [paper.id], how: "doi", pdf: true, away: null, others: 0 } }, [], new Set(), []);
        const row = list.querySelector(".wv-refs-sec-row");
        doubleClick(row.querySelector(".wv-refs-sec-text") || row);
        assert.ok(await settle(), "viewItems called");
        assert.deepEqual(calls.map((c) => c.items[0].id), [paper.id], "the row's item");
    });
});
