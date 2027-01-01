/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, Components, wvT */

// The end of "Edit Position" (a pinned outline entry, its pin with Done): found by hand 2026-12-25 on 1.4.0-dev.27.
// Escape did nothing; the pin stayed when its entry was deleted, and Done then said "Pin position saved." for an entry
// that was gone. Escape now ends it without saving, one thing at a time as Zotero's own Escape does (what is open above
// it first), and so does the deletion of the entry. Real keys, a real reader, invented headings.

describe("Weavero — the end of an outline entry's Edit Position", function () {
    this.timeout(90000);
    const Cu = Components.utils;
    let wv, win, reader, att, idoc, iwin;
    const LIST = "wv-bm-reader-ctxmenu";
    const key = (w, k) => wvT.realKey(w, k);
    const list = () => idoc.getElementById(LIST);
    const entries = () => { const d = wv._wvOutlineDoc(att.libraryID, att.key); return (d && d.entries) || []; };
    const indexOf = (title) => entries().findIndex((e) => e.title === title);
    const place = (title) => { const e = entries()[indexOf(title)]; return e ? JSON.stringify(e.resolvedPosition || e.position) : null; };
    const notes = () => Array.from(idoc.querySelectorAll(".wv-readingmode-note")).map((n) => n.textContent);
    const scope = () => wv._wvOutlineUndoScope({ libraryID: att.libraryID, itemKey: att.key });
    /** The reader's page: its document and its window. */
    const page = () => {
        const v = Cu.waiveXrays(reader._internalReader)._primaryView;
        return { doc: v._iframeWindow.document, win: Cu.unwaiveXrays(v._iframeWindow) };
    };
    const pins = () => page().doc.querySelectorAll(".wv-reader-pin").length;
    const done = () => page().doc.querySelector(".wv-reader-pin-approve");

    /** A trusted mouse event of the reader's page or pane, at a point of its window. */
    function mouse(w, type, x, y, button, held) {
        const u = w.windowUtils;
        if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, button, 1, 0, false, 0, 1, false, false, held);
        else w.synthesizeMouseEvent(type, x, y, { button, clickCount: 1, buttons: held });
    }
    /** Through the entry's own menu, as by hand. */
    async function choose(title, label) {
        const i = indexOf(title);
        assert.isAtLeast(i, 0, "fixture: " + title);
        wv._wvOutlineShowEntryMenu(reader, idoc, { clientX: 20, clientY: 60 }, entries()[i], i, true);
        const line = Array.from(list().querySelectorAll(".wv-ctx-item")).find((m) => m.textContent.trim() === label);
        assert.isOk(line, "fixture: " + label + " in the menu of " + title);
        wvT.realClick(iwin, line);
        assert.isNull(list(), "fixture: the menu closed by the choice");
    }
    async function pane() {
        idoc.getElementById("viewOutline").click();
        await wv._wvReaderRenderOutline(reader, idoc);
        const row = await wvT.waitFor(() => { const r = idoc.querySelector(".wv-outline-row"); return r && r.getBoundingClientRect().width > 0 ? r : null; }, 8000, 50);
        assert.isOk(row, "fixture: the outline in sight");
    }
    async function open(type, text) {
        att = type === "pdf" ? await wvT.createTestPDFItem("wv-edit-end") : await wvT.createTestSnapshotItem("wv-edit-end");
        reader = await wvT.openReaderTab(att.id);
        iwin = reader._iframeWindow; idoc = iwin.document;
        if (type === "pdf") assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 0); } catch (e) { return false; } }, 30000, 100), "fixture: the page");
        else assert.isOk(await wvT.domViewOf(reader, text), "fixture: the page");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
    }
    async function close() {
        try { wv._wvCloseReaderBmContextMenu(idoc); } catch (e) {}
        try { await wv._wvOutlineRevert(att.libraryID, att.key); wv._wvUndoClear(scope()); } catch (e) {}
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
        wvT.pointerAway(win);   // left where the last press was: a row keeps its hover, or opens under it, in the specs after
    }
    const focusRow = () => { win.focus(); iwin.focus(); const r = idoc.querySelector(".wv-outline-row"); r.setAttribute("tabindex", "-1"); r.focus(); };
    const focusPage = () => { win.focus(); page().win.focus(); };

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOutlineEditPinPosition", "_wvOutlineShowEntryMenu", "_wvOutlineEnsureCurated", "_wvOutlineShowDomEntryPin", "_wvPinRemove"]) wvT.method(m);
        win = Zotero.getMainWindow();
    });

    describe("in a PDF", function () {
        const at = (y) => ({ pageIndex: 0, rects: [[60, y, 60, y]], anchor: "point" });
        before(async function () { await open("pdf"); });
        after(async function () { await close(); });
        beforeEach(async function () {
            await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded",
                [{ title: "Alpha", position: at(150), items: [] }, { title: "Beta", position: at(100), items: [] }, { title: "Gamma", position: at(50), items: [] }],
                { ownStep: true });   // else the first undo takes the whole copy back, not the deletion alone
            wv._wvUndoClear(scope());
            await pane();
        });
        afterEach(async function () {
            try { reader._internalReader.toggleAppearancePopup(false); } catch (e) {}
            wv._wvCloseReaderBmContextMenu(idoc);
            key(iwin, "Escape");
            wv._wvPinRemove(page().doc, { force: true });
            idoc.querySelectorAll(".wv-readingmode-note").forEach((n) => n.remove());
            await wv._wvOutlineRevert(att.libraryID, att.key);
            wv._wvUndoClear(scope());
        });
        async function edit(title) {
            await choose(title, "Edit Position");
            assert.isOk(await wvT.waitFor(done, 8000, 30), "fixture: the pin with Done");
        }
        /** The pin moved by the mouse, right and down; `hold`: the button still down at the end. */
        async function drag(hold) {
            const w = page().win, r = page().doc.querySelector(".wv-reader-pin").getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + 10;
            mouse(w, "mousemove", x, y, 0, 0);
            mouse(w, "mousedown", x, y, 0, 1);
            for (const d of [6, 14, 24]) mouse(w, "mousemove", x + d, y + d, 0, 1);
            if (!hold) mouse(w, "mouseup", x + 24, y + 24, 0, 0);
            return () => mouse(w, "mouseup", x + 24, y + 24, 0, 0);
        }

        it("Done saves the new spot and says so (as before)", async function () {
            const was = place("Beta");
            await edit("Beta");
            await drag();
            assert.isOk(done(), "still there after the move, to be approved");
            assert.equal(place("Beta"), was, "nothing saved by the move");
            wvT.realClick(page().win, done());
            assert.isOk(await wvT.waitFor(() => notes().includes("Pin position saved."), 5000, 20), "said: " + notes());
            assert.notEqual(place("Beta"), was, "saved");
            assert.equal(pins(), 0);
        });

        for (const where of ["the outline", "the page"]) {
            it("Escape ends it without saving, with the focus in " + where, async function () {
                const was = place("Beta");
                await edit("Beta");
                await drag();
                if (where === "the page") focusPage(); else focusRow();
                key(where === "the page" ? page().win : iwin, "Escape");
                // A press in the page may leave Zotero a selection to clear first, as its own Escape does.
                if (pins()) key(where === "the page" ? page().win : iwin, "Escape");
                assert.equal(pins(), 0, "the pin has gone");
                await wvT.sleep(400); // fixed-wait: nothing draws it again
                assert.equal(pins(), 0, "and stays away");
                assert.equal(place("Beta"), was, "the entry has not moved");
                assert.notInclude(notes(), "Pin position saved.");
                assert.isNotOk(wv._wvUndoPeek(scope()).undo, "no undo step");
            });
        }

        it("Escape closes a menu opened over it, and only the next Escape ends it", async function () {
            await edit("Beta");
            focusRow();
            const i = indexOf("Gamma");
            wv._wvOutlineShowEntryMenu(reader, idoc, { clientX: 20, clientY: 60 }, entries()[i], i, true);
            key(iwin, "Escape");
            assert.isNull(list(), "the menu closed");
            assert.isOk(done(), "the pin still there");
            key(iwin, "Escape");
            assert.equal(pins(), 0, "ended");
        });

        it("Escape closes a popup of Zotero's opened over it, and only the next Escape ends it", async function () {
            await edit("Beta");
            focusRow();
            const ir = Cu.waiveXrays(reader._internalReader);
            ir.toggleAppearancePopup(true);
            assert.isTrue(!!ir._state.appearancePopup, "fixture: Zotero's popup");
            key(iwin, "Escape");
            assert.isFalse(!!ir._state.appearancePopup, "Zotero's popup closed");
            assert.isOk(done(), "the pin still there");
            await wvT.sleep(100); // fixed-wait: Zotero gives the focus to the page, by a timeout
            key(page().win, "Escape");
            assert.equal(pins(), 0, "ended");
        });

        it("Escape in the name being typed ends the renaming, not the edit", async function () {
            await edit("Beta");
            focusRow();
            await wv._wvOutlineBeginRename(reader, idoc, entries()[2], 2, true);
            const input = await wvT.waitFor(() => { const a = idoc.activeElement; return a && /^(input|textarea)$/.test(a.localName) ? a : null; }, 3000, 20);
            assert.isOk(input, "fixture: the name's field");
            key(iwin, "Escape");
            assert.isOk(await wvT.waitFor(() => !input.isConnected, 5000, 20), "the renaming ended");   // the list is drawn again
            assert.isOk(done(), "the pin still there");
        });

        it("Escape in the middle of a move: the release saves nothing and draws nothing", async function () {
            const was = place("Beta");
            await edit("Beta");
            const release = await drag(true);
            focusRow();
            key(iwin, "Escape");
            if (pins()) key(iwin, "Escape");
            assert.equal(pins(), 0, "the pin has gone");
            release();
            await wvT.sleep(300); // fixed-wait: nothing draws it again
            assert.equal(pins(), 0, "and stays away");
            assert.equal(place("Beta"), was);
        });

        // 02-10A n. 3 of a second reading of 1.4.0, 2026-12-31: the first move after it put the pin back in the page, for good.
        it("Escape with the button down, before any move: the move after it brings nothing back", async function () {
            const was = place("Beta");
            await edit("Beta");
            const w = page().win, r = page().doc.querySelector(".wv-reader-pin").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 10;
            mouse(w, "mousemove", x, y, 0, 0);
            mouse(w, "mousedown", x, y, 0, 1);
            focusRow();
            key(iwin, "Escape");
            if (pins()) key(iwin, "Escape");
            assert.equal(pins(), 0, "fixture: the pin has gone");
            for (const d of [6, 14, 24]) mouse(w, "mousemove", x + d, y + d, 0, 1);
            const during = pins();
            mouse(w, "mouseup", x + 24, y + 24, 0, 0);
            await wvT.sleep(300); // fixed-wait: nothing draws it again
            assert.deepEqual([during, pins()], [0, 0]);
            assert.equal(place("Beta"), was);
        });

        it("the entry deleted by its menu: the edit ends, nothing saved, nothing said; undone, it is back where it was", async function () {
            const was = place("Beta");
            await edit("Beta");
            await drag();
            await choose("Beta", "Delete");
            assert.isOk(await wvT.waitFor(() => indexOf("Beta") < 0, 5000, 20), "fixture: deleted");
            assert.isOk(await wvT.waitFor(() => pins() === 0, 2000, 20), "the pin has gone with it");
            await wvT.sleep(300); // fixed-wait: no late note
            assert.notInclude(notes(), "Pin position saved.");
            assert.deepEqual(entries().map((e) => e.title), ["Alpha", "Gamma"]);
            await wv._wvUndo(scope());
            assert.equal(place("Beta"), was, "back at its place");
            assert.equal(pins(), 0, "the edit does not come back with it");
        });

        it("the whole edited outline deleted: the edit ends", async function () {
            await edit("Beta");
            await wv._wvOutlineRevert(att.libraryID, att.key);
            assert.equal(pins(), 0);
        });

        it("another entry deleted: the edit goes on, and Done saves on its own entry", async function () {
            const was = place("Beta"), gamma = place("Gamma");
            await edit("Beta");
            await drag();
            await choose("Alpha", "Delete");
            assert.isOk(await wvT.waitFor(() => indexOf("Alpha") < 0, 5000, 20), "fixture: deleted");
            assert.isOk(done(), "the pin still there");
            wvT.realClick(page().win, done());
            assert.isOk(await wvT.waitFor(() => notes().includes("Pin position saved."), 5000, 20), "said");
            assert.notEqual(place("Beta"), was);
            assert.equal(place("Gamma"), gamma);
        });

        it("a second entry's Edit Position takes the place of the first; its Escape leaves none", async function () {
            await edit("Beta");
            await edit("Gamma");
            assert.equal(pins(), 1);
            await wv._wvOutlineDeleteEntry(att.libraryID, att.key, entries()[indexOf("Beta")].id);
            assert.equal(pins(), 1, "the first entry's deletion is not the second's");
            focusRow();
            key(iwin, "Escape");
            assert.equal(pins(), 0);
        });
    });

    // What a disable or an update runs on each open reader (index.ts destroy). The pin and the region editor stayed in the page,
    // still the old instance's: their Done and Save wrote its copy of outlines.json over the next one's (review147c, 2026-12-26).
    describe("the plugin stops, or the reader closes", function () {
        const at = (y) => ({ pageIndex: 0, rects: [[60, y, 60, y]], anchor: "point" });
        const edits = () => (wv._wvOutlinePinEdits ? wv._wvOutlinePinEdits.size : 0);
        beforeEach(async function () {
            await open("pdf");
            await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded", [{ title: "Alpha", position: at(150), items: [] }, { title: "Beta", position: at(100), items: [] }]);
            await pane();
        });
        afterEach(async function () { await close(); });

        it("Edit Position: its pin goes, and a press on the Done it had saves nothing", async function () {
            const was = place("Beta");
            await choose("Beta", "Edit Position");
            const button = await wvT.waitFor(done, 8000, 30);
            assert.isOk(button, "fixture: the pin with Done");
            wv._wvReaderPageTeardown(reader);
            assert.equal(pins(), 0, "no pin in the page");
            button.click();
            await wvT.sleep(400); // fixed-wait: nothing must be saved
            assert.equal(place("Beta"), was);
            assert.equal(edits(), 0);
        });

        it("a pin that a drag would save, and the region editor, go too", async function () {
            wv._wvOutlineShowEntryPin(reader, idoc, att.libraryID, att.key, entries()[1].id, at(100));
            assert.isOk(await wvT.waitFor(() => pins() === 1, 8000, 30), "fixture: the pin");
            let destroyed = 0;
            Cu.waiveXrays(reader._internalReader)._primaryView._wvRegionEditor = Cu.cloneInto({ destroy: () => { destroyed++; } }, iwin, { cloneFunctions: true });
            wv._wvReaderPageTeardown(reader);
            assert.equal(pins(), 0);
            assert.equal(destroyed, 1);
        });

        it("the reader closed during an Edit Position: the edit ends, and holds it no more", async function () {
            await choose("Beta", "Edit Position");
            assert.isOk(await wvT.waitFor(done, 8000, 30), "fixture: the pin with Done");
            assert.equal(edits(), 1, "fixture");
            wvT.closeReaderTab(reader);
            assert.isOk(await wvT.waitFor(() => edits() === 0, 5000, 50), "ended");
        });
    });

    // There the pin has no Done: a move saves at once. The same words in the menu, the same end.
    describe("in a web page's snapshot", function () {
        const at = (sel) => ({ type: "CssSelector", value: sel, anchor: "point" });
        before(async function () { await open("snapshot", "third paragraph"); });
        after(async function () { await close(); });
        beforeEach(async function () {
            await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded",
                [{ title: "Alpha", position: at("#p1"), items: [] }, { title: "Beta", position: at("#p2"), items: [] }]);
            wv._wvUndoClear(scope());
            await pane();
            await choose("Beta", "Edit Position");
            assert.isOk(await wvT.waitFor(() => pins() === 1, 8000, 30), "fixture: the pin");
        });
        afterEach(async function () {
            wv._wvPinRemove(page().doc, { force: true });
            await wv._wvOutlineRevert(att.libraryID, att.key);
            wv._wvUndoClear(scope());
        });
        for (const where of ["the outline", "the page"]) {
            it("Escape takes the pin away, with the focus in " + where, async function () {
                const was = place("Beta");
                if (where === "the page") focusPage(); else focusRow();
                key(where === "the page" ? page().win : iwin, "Escape");
                assert.equal(pins(), 0);
                assert.equal(place("Beta"), was);
            });
        }
        // The zoom and a resize put a pin back on its text: on the text it was first drawn at, not on the one it was
        // moved to (a second reading of 1.4.0, 2026-12-31, 02-10A n. 4).
        it("moved by the mouse, then the page zoomed: it stays at the text it was put down on", async function () {
            const { doc, win: w } = page();
            const pin = () => doc.querySelector(".wv-reader-pin");
            /** The paragraph whose first line begins nearest to `y`. */
            const nearest = (y) => ["p1", "p2", "p3"].map((id) => ({ id, d: Math.abs(doc.getElementById(id).getBoundingClientRect().top - y) })).sort((a, b) => a.d - b.d)[0].id;
            const where = () => { const c = doc.querySelector(".wv-reader-pin-caret"); return { pin: nearest(pin().getBoundingClientRect().bottom), caret: c && nearest(c.getBoundingClientRect().top) }; };
            assert.deepEqual(where(), { pin: "p2", caret: "p2" }, "fixture: at its entry's paragraph");
            const was = place("Beta"), r = pin().getBoundingClientRect(), to = doc.getElementById("p3").getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + 10, dx = to.left + 40 - x, dy = to.top + to.height / 2 - r.bottom;
            mouse(w, "mousemove", x, y, 0, 0);
            mouse(w, "mousedown", x, y, 0, 1);
            for (const k of [0.3, 0.7, 1]) mouse(w, "mousemove", x + k * dx, y + k * dy, 0, 1);
            mouse(w, "mouseup", x + dx, y + dy, 0, 0);
            assert.isOk(await wvT.waitFor(() => place("Beta") !== was, 5000, 20), "fixture: the move is saved");
            await wvT.sleep(400);   // fixed-wait: the pin's own slide to the text, 150 ms
            assert.deepEqual(where(), { pin: "p3", caret: "p3" }, "fixture: at the paragraph it was put down on");
            const ir = Cu.waiveXrays(reader._internalReader), wide = doc.getElementById("p3").getBoundingClientRect().height;
            try {
                ir.zoomIn();
                assert.isOk(await wvT.waitFor(() => doc.getElementById("p3").getBoundingClientRect().height !== wide, 5000, 20), "fixture: zoomed");
                await wvT.sleep(400);   // fixed-wait: the same slide
                assert.deepEqual(where(), { pin: "p3", caret: "p3" });
            }
            finally { ir.zoomReset(); }
        });
        it("the entry deleted by its menu: the pin goes with it", async function () {
            await choose("Beta", "Delete");
            assert.isOk(await wvT.waitFor(() => indexOf("Beta") < 0, 5000, 20), "fixture: deleted");
            assert.isOk(await wvT.waitFor(() => pins() === 0, 2000, 20), "the pin has gone");
        });
    });
});
