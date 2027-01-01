/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// Zotero's own Abstract section in the item pane: four lines, then More on a line of its own under them, Less under the
// whole text (src/modules/abstract-lines.ts, src/lib/abs-lines.ts; abstract4, MJT 2026-12-25 19:07 and 19:15). What must
// hold before the looks: the text is an edit field, and no letter, caret or save is lost or changed by it.
//
// All papers are invented.

describe("Weavero — the Abstract section's first four lines, then More", function () {
    this.timeout(180000);
    const PREF = "weavero.abstractFourLines", ATTR = "data-wv-abs4";
    const LONG = Array.from({ length: 14 }, (_, i) => "Sentence " + (i + 1) + " of an invented abstract about droplets on a moving film.").join(" ");
    const OTHER = LONG.replace(/droplets/g, "bubbles"), FOUR = "One\nTwo\nThree\nFour", FIVE = FOUR + "\nFive";
    /** @type {any} */ let wv, win, zp, A, B, pdf, reader, hadUser, was, beside0;
    /** @type {any[]} */ const made = [];

    const det = () => /** @type {any} */ (zp.itemPane.querySelector("item-details"));
    const box = () => /** @type {any} */ (det().querySelector("abstract-box"));
    const field = (b) => b.querySelector(".body > editable-text");
    const input = (b) => b.querySelector(".body > editable-text > textarea");
    const more = (b) => b.querySelector(".wv-refs-card-more");
    const fold = (b) => b.getAttribute(ATTR);
    const press = (el) => el.dispatchEvent(new (el.ownerGlobal || win).MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const until = (f, what, ms = 15000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 30).then((r) => { assert.isOk(r, what); return r; });
    /** The lines of the text seen: the field's height over a line's. */
    const seen = (b) => {
        const cs = win.getComputedStyle(input(b));
        return (field(b).getBoundingClientRect().height - parseFloat(cs.paddingTop) - 1) / parseFloat(cs.lineHeight);
    };
    const paper = async (abstractNote, title) => { const it = await wvT.createItem("journalArticle", { title: title || "WVABS4 paper", abstractNote }); made.push(it); return it; };
    const show = async (it) => {
        await zp.selectItems([it.id]);
        const b = await until(() => { const x = box(); return x && !x.hidden && x.item && x.item.id === it.id && input(x) && input(x).value === it.getField("abstractNote") && x; }, "the Abstract section shows the paper");
        b.querySelector("collapsible-section").open = true;
        await until(() => input(b).clientHeight > 0, "laid out");
        b.scrollIntoView({ block: "start" });
        return b;
    };
    const cut = (b, what) => { assert.equal(fold(b), "cut", what); assert.closeTo(seen(b), 4, 0.1, what + ": four lines seen"); assert.isFalse(more(b).hidden); assert.equal(more(b).textContent, "More"); assert.equal(more(b).getAttribute("aria-expanded"), "false"); };
    const whole = (b, what) => { assert.equal(fold(b), "whole", what); assert.isAbove(seen(b), 5, what + ": all lines seen"); assert.equal(more(b).textContent, "Less"); assert.equal(more(b).getAttribute("aria-expanded"), "true"); };
    const native = (b, what) => { assert.isFalse(b.hasAttribute(ATTR), what + ": no mark"); assert.isNull(more(b), what + ": no More"); };
    /** Letters typed for good (wvT.realKey has the named keys only). */
    const type = (text) => {
        const C = /** @type {any} */ (Components), t = C.classes["@mozilla.org/text-input-processor;1"].createInstance(C.interfaces.nsITextInputProcessor);
        assert.isTrue(t.beginInputTransactionForTests(win), "the keyboard is free");
        for (const c of text) { const e = new win.KeyboardEvent("", { key: c, code: "Key" + c.toUpperCase(), keyCode: c.toUpperCase().charCodeAt(0) }); t.keydown(e); t.keyup(e); }
    };
    const leave = async (b) => { if (win.document.activeElement === input(b)) { input(b).blur(); await wvT.sleep(200); } };   // fixed-wait: Zotero's own save after a blur

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvAbs4Wire", "_wvAbs4Unwire", "_wvAbs4Sync", "_wvAbs4PrefChanged"]) wvT.method(m);
        const branch = Services.prefs.getBranch("extensions.zotero.");
        hadUser = branch.prefHasUserValue(PREF); was = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, true);
        win = Zotero.getMainWindow(); zp = win.ZoteroPane;
        await wvT.front(win);
        beside0 = !!win.ZoteroContextPane.collapsed;
        A = await paper(LONG); B = await paper(OTHER, "WVABS4 other");
        pdf = await wvT.createTestPDFItem("wv-abs4", { parentItemID: A.id });
    });
    afterEach(async function () {
        if (reader) { wvT.closeReaderTab(reader); reader = null; }
        win.Zotero_Tabs.select("zotero-pane");
        const b = box(); if (b && input(b)) await leave(b);
    });
    after(async function () {
        // The presses above leave Gecko's pointer in the item pane, for every spec after (cite-preview, main's run, 2026-12-28).
        wvT.pointerAway(Zotero.getMainWindow());
        // Left open, the pane beside a PDF made every PDF after this file narrower (outline-sections, 2026-12-31).
        win.ZoteroContextPane.collapsed = beside0;
        if (hadUser) Zotero.Prefs.set(PREF, was); else Zotero.Prefs.clear(PREF);
        await wvT.erase(...made);
    });

    it("a long abstract: four whole lines, then More under them, a button Tab reaches", async () => {
        const b = await show(A);
        cut(b, "at first");
        const m = more(b), f = field(b).getBoundingClientRect(), r = m.getBoundingClientRect();
        assert.isAtLeast(r.top, f.bottom - 0.5, "under the text, not over it");
        assert.isAtMost(r.bottom, b.querySelector(".body").getBoundingClientRect().bottom + 0.5, "inside the section");
        assert.equal(m.getAttribute("role"), "button");
        assert.equal(m.tabIndex, 0);
        assert.equal(input(b).scrollTop, 0);
        assert.equal(input(b).value, LONG, "the field holds the whole text");
    });

    it("More, then Less: by the mouse and by the keyboard, the focus stays on the button", async () => {
        const b = await show(A);
        press(more(b)); whole(b, "More");
        press(more(b)); cut(b, "Less");
        more(b).focus();
        wvT.realKey(win, "Enter"); whole(b, "Enter");
        wvT.realKey(win, " "); cut(b, "Space");
        assert.equal(win.document.activeElement, more(b));
    });

    it("four lines or fewer: Zotero as it is; five: cut; measured again when typed", async () => {
        native(await show(await paper("A short one.")), "one line");
        native(await show(await paper(FOUR)), "four lines");
        const five = await paper(FIVE), b = await show(five);
        cut(b, "five lines");
        five.setField("abstractNote", FOUR); await five.saveTx();
        await until(() => !b.hasAttribute(ATTR), "a line fewer: nothing of ours");
        native(b, "back to four lines");
    });

    it("another width, another text size: measured again", async () => {
        const it = await paper(LONG.slice(0, 190)), b = await show(it), part = b.querySelector(".body");
        try {
            part.style.width = "900px";
            await until(() => !b.hasAttribute(ATTR), "wide: it fits");
            part.style.width = "200px";
            await until(() => fold(b) === "cut", "narrow: cut");
            cut(b, "narrow");
            part.style.width = "900px";
            await until(() => !b.hasAttribute(ATTR), "wide again");
            part.style.fontSize = "60px";
            await until(() => fold(b) === "cut", "larger text: cut");
            cut(b, "larger text");
        } finally { part.style.width = ""; part.style.fontSize = ""; }
    });

    it("a press in the text opens it with the caret where Zotero puts it; what is typed is saved, and it stays open", async () => {
        const C = await paper(LONG);
        const at = (b) => {
            const r = input(b).getBoundingClientRect(), x = r.left + 90, y = r.top + 50, u = win.windowUtils;
            for (const t of ["mousedown", "mouseup"]) {
                if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, 1, 0);
                else win.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: 1 });
            }
            return input(b).selectionStart;
        };
        let b = await show(C), want = -1;
        try { await wvT.withPref(PREF, false, async () => { await until(() => !b.hasAttribute(ATTR), "off"); want = at(b); await leave(b); }); }
        finally { Zotero.Prefs.set(PREF, true); }
        await show(B); b = await show(C);
        await until(() => fold(b) === "cut", "cut before the press");
        const top = input(b).getBoundingClientRect().top;
        const got = at(b);
        assert.isTrue(want > 0 && want < LONG.length, "fixture: Zotero's caret is inside the text, at " + want);
        assert.equal(got, want, "the caret");
        assert.equal(win.document.activeElement, input(b), "the field has the focus");
        assert.closeTo(input(b).getBoundingClientRect().top, top, 1, "the lines did not move");
        whole(b, "pressed");
        type("xyz");
        const typed = LONG.slice(0, got) + "xyz" + LONG.slice(got);
        assert.equal(input(b).value, typed);
        input(b).blur();
        await until(() => C.getField("abstractNote") === typed, "saved as typed");
        await until(() => input(b).value === typed && fold(b), "drawn again");
        whole(b, "after the save");
    });

    it("the focus by Tab opens it; Less leaves the field, saves it and cuts", async () => {
        const C = await paper(LONG), b = await show(C);
        cut(b, "before");
        b.querySelector("collapsible-section > .head").focus();
        for (let i = 0; i < 6 && win.document.activeElement !== input(b); i++) wvT.realKey(win, "Tab");
        assert.equal(win.document.activeElement, input(b), "Tab reaches the text");
        whole(b, "focused");
        input(b).setSelectionRange(0, 0);
        type("q");
        press(more(b));
        cut(b, "Less");
        assert.notEqual(win.document.activeElement, input(b));
        await until(() => C.getField("abstractNote") === "q" + LONG, "saved");
        await until(() => input(b).value === "q" + LONG, "drawn");
        cut(b, "after the save");
    });

    it("the state is the paper's, until Zotero closes; drawn again by Zotero, it holds in the same turn", async () => {
        let b = await show(A);
        press(more(b)); whole(b, "A opened");
        b = await show(B); cut(b, "B is new");
        b = await show(A); whole(b, "A again");
        b._forceRenderAll(); whole(b, "drawn again");
        press(more(b));
        b._forceRenderAll(); cut(b, "drawn again, cut");
        // Another text, longer, while it is cut: at once, not one frame later.
        b.item = B; b.render(); cut(b, "another paper in the same turn");
        b.item = A; b.render(); cut(b, "and back");
    });

    // MJT 2026-12-30: "It is still way too slow": a size read as Zotero draws the pane had the window laid out, 53 ms at each switch of tab.
    it("as Zotero draws it nothing is measured; the observer does it, also for another text of the same height", async () => {
        const some = (w) => ("Words of " + w + " in an invented abstract, enough for a narrow pane and few for a wide one. ").repeat(3).trim(), P = await paper(some("alpha")), Q = await paper(some("gamma"));
        const b = await show(P), part = b.querySelector(".body"), P0 = Object.getPrototypeOf(wv), own = Object.prototype.hasOwnProperty.call(wv, "_wvAbs4Sync"), real = wv._wvAbs4Sync;
        let n = 0;
        try {
            part.style.width = "220px";
            await until(() => fold(b) === "cut", "narrow: cut");
            const tall = input(b).clientHeight;
            wv._wvAbs4Sync = function (...a) { n++; return P0._wvAbs4Sync.apply(this, a); };
            b.item = Q; b._forceRenderAll();
            assert.equal(n, 0, "not measured in Zotero's drawing");
            assert.equal(input(b).value, some("gamma"));
            await until(() => n > 0 && fold(b) === "cut", "measured by the observer");
            assert.equal(input(b).clientHeight, tall, "fixture: as high as the one before");
            cut(b, "the other text");
        } finally { if (own) wv._wvAbs4Sync = real; else delete wv._wvAbs4Sync; part.style.width = ""; }
    });

    it("a pinned section, the abstract or one under it, stands where it does without the four lines: a long text and a middling one", async () => {
        const mid = await paper(LONG.slice(0, 600), "WVABS4 middling"), was = det().pinnedPane;
        const places = async () => {
            const got = [];
            for (const pane of ["abstract", "tags"]) for (const it of [B, mid]) {
                await zp.selectItems([A.id]);
                await until(() => box().item && box().item.id === A.id, "another paper first");
                await wvT.sleep(700);   // fixed-wait: Zotero's own scroll for that one.
                det().pinnedPane = pane;
                await zp.selectItems([it.id]);
                await until(() => box().item && box().item.id === it.id && input(box()).value === it.getField("abstractNote"), "drawn");
                await wvT.sleep(700);   // fixed-wait: Zotero's own scroll to the pinned section.
                const s = det().getEnabledPane(pane), sc = box().closest(".zotero-view-item");
                got.push([pane + (it === B ? " long" : " middling"), Math.round(s.getBoundingClientRect().top - sc.getBoundingClientRect().top)]);
            }
            return got;
        };
        try {
            let off = [];
            try { await wvT.withPref(PREF, false, async () => { off = await places(); }); }
            finally { Zotero.Prefs.set(PREF, true); }
            const on = await places(), said = "without " + JSON.stringify(off) + ", with " + JSON.stringify(on);
            assert.lengthOf(off, 4);
            on.forEach(([, y], i) => assert.closeTo(y, off[i][1], 2, said));
        } finally { det().pinnedPane = was || ""; await show(A); }
    });

    it("its text changed while its tab is away: right on return", async () => {
        const C = await paper(LONG, "WVABS4 away"), own = await wvT.createTestPDFItem("wv-abs4-away", { parentItemID: C.id });
        reader = await wvT.openReaderTab(own.id);
        assert.isOk(reader, "the PDF is open");
        win.ZoteroContextPane.collapsed = false;
        const beside = () => /** @type {any} */ (Array.from(win.document.querySelectorAll("#zotero-context-pane abstract-box")).find((x) => x.item && x.item.id === C.id));
        const p = await until(() => { const x = beside(); if (x) x.querySelector("collapsible-section").open = true; return x && input(x).clientHeight && fold(x) === "cut" && x; }, "cut beside the PDF");
        for (const [text, want] of [["A short one.", ""], [OTHER, "cut"], [FOUR, ""], [FIVE, "cut"]]) {
            win.Zotero_Tabs.select("zotero-pane");
            C.setField("abstractNote", text); await C.saveTx();
            await wvT.sleep(200);   // fixed-wait: the notice has reached the panes.
            win.Zotero_Tabs.select(reader.tabID);
            await until(() => input(p).value === text && (fold(p) || "") === want, JSON.stringify(text.slice(0, 20)) + ": " + (want || "Zotero as it is"));
            await wvT.sleep(200);   // fixed-wait: it stays so.
            if (want) cut(p, "beside the PDF"); else native(p, "beside the PDF");
        }
    });

    it("Less under a long text goes back to the section's top", async () => {
        const C = await paper(Array.from({ length: 12 }, () => LONG).join("\n")), b = await show(C), sc = b.closest(".zotero-view-item");
        press(more(b)); whole(b, "opened");
        more(b).scrollIntoView({ block: "center" });
        assert.isBelow(b.getBoundingClientRect().top, sc.getBoundingClientRect().top, "fixture: the section starts above");
        press(more(b)); cut(b, "Less");
        assert.isAtLeast(b.getBoundingClientRect().top, sc.getBoundingClientRect().top - 1, "its first lines are on the screen");
    });

    it("the section locked in the pane scrolls by itself: More and Less move its text, not the pane", async () => {
        const C = await paper(Array.from({ length: 12 }, () => LONG).join("\n")), b = await show(C), sc = b.closest(".zotero-view-item"), body = b.querySelector(".body");
        wv._wvPaneLockSet(det(), "abstract", "bottom");
        try {
            await until(() => win.getComputedStyle(body).overflowY === "auto", "fixture: the locked section scrolls by itself");
            cut(b, "locked");
            sc.scrollTop = 40;
            const at = sc.scrollTop;
            press(more(b)); whole(b, "More");
            body.scrollTop = body.scrollHeight;
            assert.isAbove(body.scrollTop, 100, "fixture: at its end");
            press(more(b)); cut(b, "Less");
            assert.isAtLeast(field(b).getBoundingClientRect().top, body.getBoundingClientRect().top - 1, "its first lines are there");
            assert.closeTo(sc.scrollTop, at, 1, "the pane did not move");
        } finally { wv._wvPaneLockSet(det(), "abstract", ""); }
    });

    it("a field that cannot be edited: a press opens nothing, More does", async () => {
        const C = await paper(LONG), b = await show(C);
        try {
            b.editable = false; b._forceRenderAll();
            assert.isTrue(input(b).readOnly, "fixture: read-only");
            cut(b, "read-only");
            input(b).focus(); wvT.realClick(win, more(b).previousElementSibling);
            cut(b, "pressed");
            press(more(b)); whole(b, "More");
        } finally { b.editable = true; b._forceRenderAll(); }
        // The Trash, as the section draws a paper in it.
        const T = await paper(LONG);
        T.deleted = true; await T.saveTx();
        b.item = T; b._forceRenderAll(); cut(b, "in the Trash");
    });

    it("an empty abstract, several papers, a box outside an item pane: Zotero as it is", async () => {
        let b = await show(A); cut(b, "a paper first");
        b = await show(await paper("")); native(b, "empty");
        await show(A);
        const ip = /** @type {any} */ (zp.itemPane);
        await zp.selectItems([A.id, B.id]);
        await until(() => ip.mode === "batch-edit-prompt", "several papers: Zotero's prompt, not a paper's sections");
        ip.querySelector("#batch-edit-prompt-enable").doCommand();
        try {
            await until(() => ip.mode === "item", "editing several");
            await wvT.sleep(300);   // fixed-wait: whatever would still be drawn
            assert.isFalse(!!more(box()) && more(box()).getClientRects().length > 0, "editing several: no More");
        } finally { ip._setBatchEditCollapsible(false); ip._isBatchEditEnabled = false; ip.render(); }
        const alone = /** @type {any} */ (win.document.createXULElement("abstract-box"));
        win.document.documentElement.appendChild(alone);
        try {
            alone.mode = "merge"; alone.item = A; alone._forceRenderAll();
            assert.equal(input(alone).value, LONG);
            native(alone, "the merge pane's");
        } finally { alone.remove(); }
    });

    it("beside a PDF: the same four lines, the same state as in the library", async () => {
        let b = await show(A); cut(b, "library");
        reader = await wvT.openReaderTab(pdf.id);
        assert.isOk(reader, "the PDF is open");
        const beside = () => /** @type {any} */ (Array.from(win.document.querySelectorAll("context-pane abstract-box, #zotero-context-pane abstract-box")).find((x) => x.item && x.item.id === A.id));
        win.ZoteroContextPane.collapsed = false;
        const p = await until(() => { const x = beside(); if (x) x.querySelector("collapsible-section").open = true; return x && input(x).clientHeight && fold(x) && x; }, "the Abstract section beside the PDF");
        cut(p, "beside the PDF");
        press(more(p)); whole(p, "More");
        win.Zotero_Tabs.select("zotero-pane");
        b = await show(A); whole(b, "in the library too");
        press(more(b)); cut(b, "Less in the library");
        win.Zotero_Tabs.select(reader.tabID);
        await until(() => input(p).clientHeight && fold(p) === "cut", "and beside the PDF");
    });

    it("a separate reader window: its item pane too, and the setting there at once", async () => {
        const own = await wvT.createTestPDFItem("wv-abs4-window", { parentItemID: B.id });
        await wvT.withPref("weavero.readerItemPane", true, async () => {
            // Zotero 10: a reader window, with Weavero's item pane in it. Zotero 11: one more main window of its own.
            const rwins = () => { const out = [], en = Services.wm.getEnumerator(wvT.nativeWindows() ? "navigator:browser" : "zotero:reader"); while (en.hasMoreElements()) out.push(/** @type {any} */ (en.getNext())); return out; };
            const known = rwins();
            await Zotero.Reader.open(own.id, null, { openInWindow: true });
            const w = /** @type {any} */ (await until(() => rwins().find((x) => !known.includes(x)), "a reader window opened", 20000));
            try {
                const p = await until(() => {
                    const x = Array.from(w.document.querySelectorAll("abstract-box")).find((y) => /** @type {any} */ (y).item && /** @type {any} */ (y).item.id === B.id && y.closest("item-details").getClientRects().length);
                    if (w.ZoteroContextPane) w.ZoteroContextPane.collapsed = false;
                    if (x) /** @type {any} */ (x.querySelector("collapsible-section")).open = true;
                    return x && input(x).clientHeight && fold(x) && x;
                }, "the Abstract section in the reader window", 30000);
                cut(p, "the reader window");
                press(more(p)); whole(p, "More");
                press(more(p)); cut(p, "Less");
                Zotero.Prefs.set(PREF, false);
                await until(() => !p.hasAttribute(ATTR), "off");
                native(p, "off, the reader window");
                assert.isNull(w.document.getElementById("wv-abs4-style"));
                Zotero.Prefs.set(PREF, true);
                await until(() => fold(p) === "cut", "on again");
            } finally {
                Zotero.Prefs.set(PREF, true);
                w.close();
                await wvT.waitFor(() => w.closed || null, 5000);
                await wvT.settleSecondaryWindows();
            }
        });
    });

    it("the setting off: Zotero as it is, at once; on again; the entry's undo leaves no trace", async () => {
        const b = await show(B); cut(b, "on");
        const proto = win.customElements.get("abstract-box").prototype, lib = wvT.lib();
        const gone = (what) => {
            native(b, what);
            assert.isAbove(seen(b), 5, what + ": the whole text");
            assert.isNull(win.document.getElementById("wv-abs4-style"), what + ": no sheet");
            assert.notInclude(lib.wvWrapLayers(proto, "render").map((l) => l.layer), "absLines", what + ": no layer");
            assert.deepEqual(lib.wvListenKeys(win.document).filter((k) => k.key.startsWith("abs4:")), [], what + ": no listener");
        };
        Zotero.Prefs.set(PREF, false);
        await until(() => !b.hasAttribute(ATTR), "off");
        gone("off");
        Zotero.Prefs.set(PREF, true);
        await until(() => fold(b) === "cut", "on again");
        cut(b, "on again");
        wv._wvAbs4Teardown();
        gone("Weavero removed");
        wv._wvWireMainEntry(win, "abstract-lines");
        cut(b, "wired again");
    });
});
