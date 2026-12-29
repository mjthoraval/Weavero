/* global describe, it, before, after, afterEach, assert, Zotero, Services, Components, wvT */

// A text field of the Researchers page closed by its own redraw, then Page Up in the item pane (caretoff1313, 2026-12-27).
// Gecko switches the window's text caret on as a text field takes the focus and off at its blur. A focused field taken out of
// the document gets no blur (nsFocusManager::ContentRemoved: "don't fire any events"): the caret stayed on, and Page Up, Page
// Down, Home and End then moved it, and the focus with it, instead of scrolling (nsGlobalWindowCommands.cpp,
// nsSelectMoveScrollCommand), until a text field was entered and left. src/lib/caret-off.ts. Invented names; no request leaves
// this file.

describe("Weavero — a Researchers field closed by its redraw leaves no text caret on", function () {
    this.timeout(120000);
    let wv, win, doc, ZP, P, Q, det, rec, savedPane;
    const undo = [], BROWSE = "accessibility.browsewithcaret";
    const I = /** @type {any} */ (Components).interfaces;
    const caret = () => win.docShell.QueryInterface(I.nsIInterfaceRequestor).getInterface(I.nsISelectionDisplay).QueryInterface(I.nsISelectionController).getCaretEnabled();
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => win.requestAnimationFrame(() => win.setTimeout(r, 0))); };
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => (root() ? root().querySelector(sel) : null);
    const until = async (f, what) => assert.isOk(await wvT.waitFor(() => (f() ? true : null), 10000, 40), what);
    /** A real key, its default action with it. */
    const press = (key, keyCode, accel = false) => {   // accel: Cmd on a Mac, Ctrl elsewhere
        const C = /** @type {any} */ (Components), t = C.classes["@mozilla.org/text-input-processor;1"].createInstance(I.nsITextInputProcessor);
        assert.isTrue(t.beginInputTransactionForTests(win), "fixture: keys can be sent");
        const c = !accel ? null : new win.KeyboardEvent("", Zotero.isMac ? { key: "Meta", code: "MetaLeft", keyCode: 224 } : { key: "Control", code: "ControlLeft", keyCode: 17 });
        const ev = new win.KeyboardEvent("", { key, code: key.length === 1 ? "Key" + key.toUpperCase() : key, keyCode });
        if (c) t.keydown(c);
        t.keydown(ev); t.keyup(ev);
        if (c) t.keyup(c);
    };
    /** A real click in the middle of `el` (Zotero 11's windowUtils has no sendMouseEvent). */
    const click = (el) => {
        const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, u = win.windowUtils;
        for (const t of ["mousedown", "mouseup"]) {
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, 1, 0);
            else win.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: 1 });
        }
    };
    /** The library tab, the long item shown, its pane at the end and with the keys: how far Page Up scrolls it. */
    const pageUp = async () => {
        const ZT = win.Zotero_Tabs;
        ZT.select(ZT._tabs[0].id);
        await ZP.selectItems([Q.id]);
        await until(() => det.item && det.item.id === Q.id, "fixture: the short item shown");
        await ZP.selectItems([P.id]);
        await until(() => det.item && det.item.id === P.id, "fixture: the long item shown");
        det.pinnedPane = "";
        const pp = det._paneParent;
        // Zotero still drawing the item puts the pane back to its top (item-details render): at its end, and staying there.
        let from = 0, stays = false;
        for (let i = 0; i < 15 && !stays; i++) {
            pp.scrollTop = pp.scrollHeight;
            from = pp.scrollTop;
            await frames(20);
            stays = from > 300 && pp.scrollTop === from;
        }
        assert.isTrue(stays, "fixture: a pane long enough to scroll, staying at its end");
        pp.focus();
        press("PageUp", 33);
        await wvT.waitFor(() => (pp.scrollTop < from - 100 ? true : null), 1500, 30);
        return { moved: from - pp.scrollTop, focus: doc.activeElement === pp };
    };
    const scrolls = async (what) => {
        assert.isFalse(caret(), what + ": the caret is off");
        const r = await pageUp();
        assert.isAbove(r.moved, 100, what + ": Page Up scrolls the item pane");
        assert.isTrue(r.focus, what + ": the focus stays in it");
    };
    /** Their page in edit mode, the field of `act` ("edit", "evidence") with the keys and a letter typed in it. */
    const open = async (act) => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']"), "fixture: their page");
        await wv._wvPeoplePageEdit(win, true);
        await wv._wvPeopleFactAct(win, rec.id, "institution", rec.lines[0].value, act);
        const sel = act === "edit" ? "[data-wv-pp-editing] input" : "[data-wv-pp-evf='quote']";
        await until(() => q(sel), "fixture: the field");
        // The value's field takes the focus itself, a moment later.
        if (act === "edit") await until(() => doc.activeElement === q(sel), "fixture: the value's field has the keys");
        else {
            // In sight first: a click on a field below the window's edge lands on something else.
            q(sel).scrollIntoView({ block: "center" });
            await frames(3);
            const b = q(sel).getBoundingClientRect(), hit = doc.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
            assert.strictEqual(hit, q(sel), "fixture: the evidence's field in sight, at " + [b.left, b.top, b.width, b.height].map(Math.round) + " in " + win.innerWidth + "x" + win.innerHeight);
            click(q(sel));
        }
        await until(() => doc.activeElement === q(sel), "fixture: the field has the keys");
        await until(caret, "typing in the field, its caret on");
        press("x", 88);
        assert.include(q(sel).value, "x", "fixture: a letter typed");
        return q(sel);
    };
    const gone = (f) => until(() => !f.isConnected, "the field is gone");

    before(async function () {
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane; wv = wvT.plugin();
        for (const m of ["_wvPeopleCreate", "_wvPeopleFactAct", "_wvPeoplePageEdit", "_wvPeopleTabRender", "_wvPeoplePaneTagAdd"]) wvT.method(m);
        await wvT.waitFor(() => { if (Services.focus.activeWindow === win) return true; win.focus(); return null; }, 3000, 100);
        // A window without a screen is never the active one, and Gecko then switches no caret on.
        if (Services.env.exists("MOZ_HEADLESS") && Services.focus.activeWindow !== win) this.skip();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleGet"), was = wv._wvPeopleGet;
        wv._wvPeopleGet = async () => ({});
        undo.push(() => { if (own) wv._wvPeopleGet = was; else delete wv._wvPeopleGet; });
        Q = await wvT.createItem("book", { title: "WV-TEST caret short" });
        P = await wvT.createItem("journalArticle", { title: "WV-TEST caret long", abstractNote: "A drop falls on a made-up road and leaves a small round mark. ".repeat(40) });
        P.setCreators(new Array(14).fill(0).map((_, i) => ({ firstName: "Invented", lastName: "Person" + i, creatorType: "author" })));
        await P.saveTx();
        await ZP.selectItems([P.id]);
        det = await wvT.waitFor(() => { const d = doc.querySelector("#zotero-item-pane item-details"); return d && d._paneParent && d._paneParent.clientHeight ? d : null; }, 15000);
        assert.isOk(det, "fixture: the item pane");
        savedPane = det.pinnedPane;
        rec = await wv._wvPeopleCreate("Caretwell", "Ina");
        rec.check = false;
        rec.lines = [{ fact: "institution", value: "Hall 1", source: "me", status: "chosen", date: "2026-12-01" }];
        await wv._wvPeopleSave([rec]);
    });
    afterEach(async function () {
        if (!det) return;
        try { Services.prefs.clearUserPref(BROWSE); } catch (e) {}
        const v = wv._wvPeopleViewOf(win);
        if (v) { v.editing = null; v.evForm = null; v.pageEdit = false; v.pageEditFor = null; }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        // The caret off for the next case, as a user's next field does it.
        const f = doc.createElement("input");
        f.style.cssText = "position:fixed;top:0;left:0;";
        doc.documentElement.appendChild(f);
        f.focus(); await frames(2); f.blur(); f.remove(); await frames(2);
    });
    after(async function () {
        for (const u of undo) { try { u(); } catch (e) {} }
        try { if (det) det.pinnedPane = savedPane; } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...[P, Q].filter(Boolean));
    });

    it("Page Up scrolls the item pane before anything is typed", async function () { await scrolls("at first"); });

    it("a value left with Escape, or saved with Enter", async function () {
        for (const [key, code] of /** @type {[string, number][]} */ ([["Escape", 27], ["Enter", 13]])) {
            const f = await open("edit");
            press(key, code);
            await gone(f);
            assert.isNull(Services.focus.focusedElement, key + ": the focus is nowhere, as before this repair");
            await scrolls(key);
        }
    });

    it("the tab closed with Ctrl+W (Cmd+W on a Mac) while an evidence is typed", async function () {
        // Zotero takes the tab's box, the field in it, out in a timer of its own (tabs.js, close). A frame drawn before that
        // timer takes the focus from the hidden field, with a blur; none drawn, the field goes with the keys in it. Which comes
        // first is luck: the second pass holds the frames back.
        const u = win.windowUtils;
        assert.isFunction(u.advanceTimeAndRefresh, "fixture: the frames can be held");
        for (const hold of [false, true]) {
            const f = await open("evidence"), say = "Ctrl+W" + (hold ? ", no frame before the box goes" : "");
            try {
                if (hold) u.advanceTimeAndRefresh(0);
                press("w", 87, true);
                await until(() => !root(), "the tab is closed");
                await gone(f);
            }
            finally { if (hold) u.restoreNormalRefresh(); }
            await frames(5);
            await scrolls(say);
        }
    });

    it("a new tag's field put away with Escape in the pane beside the list", async function () {
        wv._wvPeopleTabOpen(win, {});
        await until(() => q(".wv-pp-pane"), "fixture: the list and its pane");
        wv._wvPeopleViewOf(win).paneSel = rec.id;
        wv._wvPeoplePaneFill(win);
        wv._wvPeoplePaneTagAdd(win, rec.id, true);
        const f = q(".wv-pp-pane [data-wv-pp-focus='tagadd']");
        await until(() => f && doc.activeElement === f && caret(), "fixture: typing, the caret on");
        press("Escape", 27);
        await gone(f);
        await scrolls("the pane's tag");
    });

    it("Cancel with the mouse, and Tab to the next button: good before and after", async function () {
        const f = await open("edit");
        click(q("[data-wv-pp-editing] [data-wv-pp-do='cancel']"));
        await gone(f);
        await scrolls("Cancel");
        await open("edit");
        press("Tab", 9);
        assert.isFalse(caret(), "Tab: the caret is off");
    });

    it("a field that gets the keys back after a redraw keeps its caret, the evidence's link its words too", async function () {
        for (const [act, sel] of [["edit", "[data-wv-pp-editing] input"], ["evidence", "[data-wv-pp-evf='link']"]]) {
            let f = await open(act);
            if (act === "evidence") {
                // Of the evidence's two fields, 1.3.x gives the keys back to the link alone (data-wv-pp-focus).
                f = q(sel);
                f.scrollIntoView({ block: "center" });
                await frames(3);
                click(f);
                await until(() => doc.activeElement === f && caret(), "fixture: the link's field has the keys, its caret on");
                press("x", 88);
            }
            const said = f.value, at = [f.selectionStart, f.selectionEnd];
            wv._wvPeopleTabRender(win);
            await frames(5);
            const g = q(sel);
            assert.notStrictEqual(g, f, "fixture: a new field (" + act + ")");
            assert.strictEqual(doc.activeElement, g, act + ": the keys");
            // A value's field starts again from the saved value, all of it selected: so it is in 1.3.x (_wvPeopleRenderEditor).
            if (act === "evidence") assert.deepEqual([g.value, g.selectionStart, g.selectionEnd], [said, ...at], act + ": the words and the caret's place");
            assert.isTrue(caret(), act + ": the caret is on");
            const now = g.value, from = g.selectionStart, to = g.selectionEnd;
            press("y", 89);
            assert.strictEqual(g.value, now.slice(0, from) + "y" + now.slice(to), act + ": the next letter goes in");
            const v = wv._wvPeopleViewOf(win);
            v.editing = null; v.evForm = null;
            wv._wvPeopleTabRender(win);
        }
    });

    it("Zotero's own field being typed in as the page behind is drawn again, or its tab goes: caret and letters stay there", async function () {
        const title = () => Array.from(det.querySelectorAll("item-pane-header editable-text, info-box editable-text[fieldname='title']"))
            .map((e) => e.querySelector("textarea, input")).find((i) => i && i.getBoundingClientRect().height > 4 && i.value.includes("WV-TEST caret long"));
        const search = () => { const b = doc.getElementById("zotero-tb-search-textbox"); return b && (b.inputField || (b.shadowRoot && b.shadowRoot.querySelector("input")) || b); };
        for (const [what, field, letter] of /** @type {any[]} */ ([["quick search", search, "q"], ["title", title, "z"]])) {
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            await until(() => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']"), "fixture: their page");
            win.Zotero_Tabs.select(win.Zotero_Tabs._tabs[0].id);
            await ZP.selectItems([P.id]);
            await until(() => det.item && det.item.id === P.id && field(), "fixture: the " + what);
            // Zotero gives the library's list the keys two timers after its tab is selected (tabs.js, refocus): after that.
            await frames(20);
            const f = field(), n = () => f.value.split(letter).length - 1;
            try {
                f.focus();
                await until(() => Services.focus.focusedElement === f && caret(), "fixture: typing in the " + what + ", the caret on");
                await frames(5);
                assert.strictEqual(Services.focus.focusedElement, f, "fixture: the " + what + " keeps the keys while nothing is drawn");
                for (const [how, go] of /** @type {any[]} */ ([["drawn again", () => wv._wvPeopleTabRender(win)], ["its tab closed", () => wv._wvPeopleTabClose(win)]])) {
                    go();
                    await frames(5);
                    assert.strictEqual(Services.focus.focusedElement, f, what + ", " + how + ": the keys");
                    assert.isTrue(caret(), what + ", " + how + ": the caret");
                    const was = n();
                    press(letter, letter.toUpperCase().charCodeAt(0));
                    // The first letter takes the place of what the focus selected.
                    assert.isAbove(n(), how === "drawn again" ? 0 : was, what + ", " + how + ": the next letter");
                }
            }
            finally {
                f.blur();
                if (what === "quick search") { const b = doc.getElementById("zotero-tb-search-textbox"); b.value = ""; await ZP.search(); }
                else { P.setField("title", "WV-TEST caret long"); await P.saveTx(); }
            }
        }
    });

    it("caret browsing on: that caret is the user's own, and stays", async function () {
        const f = await open("edit");
        Services.prefs.setBoolPref(BROWSE, true);
        press("Escape", 27);
        await gone(f);
        assert.isTrue(caret(), "left as it was");
    });
});
