/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// A row of the library's bookmarks dragged in the reader's Bookmarks pane. Review of 27 Dec 2026, I1: with the list sorted
// by Name or Date every row refused it, and the pane behind the rows took it: the bookmark left its folder for the end of
// the list, unseen, as a sorted list hides its folders. Let go over the open document's own lists, the same in any order.
// The drag's events go through the page as a real drag's do: a drop only where the dragover was taken.

describe("Weavero — a library bookmark dragged in the reader's Bookmarks pane", function () {
    this.timeout(90000);
    const SCOPE = "weavero.readerBmScope", SORT = "weavero.readerBmSort.library", SHOW = "weavero.showLibraryBookmarksInReader";
    const START = "F[B A] C";
    let wv, att, reader, iwin, idoc, storeWas;
    const prefsWas = {};

    const url = (id) => ({ id: "wv-TestLd" + id, type: "url", url: "https://example.org/wv-test-" + id, label: "WV-TEST " + id, created: "2026-01-0" + (id.charCodeAt(0) - 64) + "T10:00:00.000Z" });
    const tree = (nodes) => nodes.map((n) => (n.type === "folder" ? "F[" + tree(n.children || []) + "]" : String(n.label).replace("WV-TEST ", ""))).join(" ");
    const library = () => tree(wv._bmDoc.bookmarks);
    const ofDocument = () => wv._bmReaderDoc(att.libraryID, att.key);
    const row = (id) => idoc.querySelector(".wv-bm-grp-library .wv-bm-reader-row[data-wv-bm-id='wv-TestLd" + id + "']");
    const $ = (sel) => idoc.querySelector(".wv-bm-reader-list " + sel);
    const list = () => idoc.querySelector(".wv-bm-reader-list");
    const button = (scope) => idoc.querySelector(".wv-bm-scope-btn[data-scope='" + scope + "']");

    /** The library's list as at the start, shown in `scope`, sorted by `field`. */
    async function show(scope, field) {
        wv._bmDoc.bookmarks = [{ id: "wv-TestLdF", type: "folder", name: "WV-TEST F", expanded: true, children: [url("B"), url("A")] }, url("C")];
        Zotero.Prefs.set(SCOPE, scope);
        wv._wvReaderSetBmSort("library", field, undefined, reader);
        wv._wvReaderRenderBmList(reader, idoc);
        assert.isOk(await wvT.waitFor(() => row("A") && row("A").getBoundingClientRect().width > 0, 8000, 50), "fixture: the rows in sight");
        assert.strictEqual(library(), START, "fixture");
        assert.strictEqual(!!row("F"), field === "manual", "fixture: a sorted list hides its folders");
    }

    /** Drags library row `id` onto `to`, `part` of the way down it. `always`: let go even where the dragover was refused,
     *  which no real drag does: the drop's own guard. Returns whether the dragover was taken. */
    async function drag(id, to, { part = 0.75, always = false, ctrl = false } = {}) {
        assert.isOk(to, "fixture: something to drop on");
        const from = row(id), b = to.getBoundingClientRect(), dataTransfer = new iwin.DataTransfer();
        const send = (type, el) => {
            const e = new iwin.DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer, ctrlKey: ctrl, clientX: b.left + 30, clientY: b.top + b.height * part });
            el.dispatchEvent(e);
            return e.defaultPrevented;
        };
        send("dragstart", from);
        assert.strictEqual(wv._wvLibRowDrag, "wv-TestLd" + id, "fixture: the drag began");
        let taken;
        try {
            taken = send("dragover", to);
            if (taken || always) send("drop", to);
        }
        finally { send("dragend", from); }
        await wvT.sleep(300); // fixed-wait: a move that must not come has nothing to wait for; one that comes is written well within this.
        return taken;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvReaderWireLibRowDrag", "_wvReaderSetBmSort", "_wvReaderRenderBmList", "_bmMove", "_wvBmTransferLibToDoc"]) wvT.method(m);
        for (const p of [SCOPE, SORT, SHOW]) prefsWas[p] = Services.prefs.prefHasUserValue("extensions.zotero." + p) ? Zotero.Prefs.get(p) : undefined;
        Zotero.Prefs.set(SHOW, true);
        await wv._bmInit();
        storeWas = wv._bmDoc.bookmarks;
        att = await wvT.createTestPDFItem("wv-lib-drag");
        reader = await wvT.openReaderTab(att.id);
        iwin = reader._iframeWindow; idoc = iwin.document;
        await wv._bmReaderAdd(att.libraryID, att.key, { type: "page", viewType: "pdf", location: { pageIndex: 0 }, position: { pageIndex: 0 }, pageLabel: "1", label: "WV-TEST page" }, { allowDuplicate: true });
        await wv._bmReaderAdd(att.libraryID, att.key, { type: "url", url: "https://example.org/wv-test-else", label: "WV-TEST else" }, { allowDuplicate: true });
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        const tab = await wvT.waitFor(() => idoc.querySelector("#sidebarContainer .sidebar-toolbar .wv-bm-reader-tab"), 20000, 50);
        assert.isOk(tab, "fixture: the Bookmarks tab");
        tab.click();
        assert.isOk(await wvT.waitFor(() => list() && list().getBoundingClientRect().width > 0, 8000, 50), "fixture: the pane");
    });
    after(async function () {
        wv._wvLibRowDrag = null;
        try {
            const doc = ofDocument();
            for (const b of [...doc.local, ...doc.global]) await wv._bmReaderRemove(att.libraryID, att.key, b.id);
            if (wv._bmDoc.readerBmSort) delete wv._bmDoc.readerBmSort[att.libraryID + ":" + att.key];
        } catch (e) {}
        if (storeWas) { wv._bmDoc.bookmarks = storeWas; await wv._bmPersistSilent(); }
        for (const k of ["lib", "rb:" + att.libraryID + ":" + att.key]) { try { wv._wvUndoClear(wv._wvBmUndoScope(k)); } catch (e) {} }
        for (const p of Object.keys(prefsWas)) { if (prefsWas[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, prefsWas[p]); }
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
    });

    for (const [field, name] of [["alpha", "Name"], ["date", "Date"]]) {
        const places = { "its own row": () => row("A"), "another row": () => row("C"), "the empty part of the list": list, "the list's heading": () => $(".wv-bm-grp-library .wv-bm-reader-grouphead") };
        for (const where of Object.keys(places)) {
            it("sorted by " + name + ", let go on " + where + ": refused, it stays in its folder", async function () {
                await show("library", field);
                assert.deepEqual([await drag("A", places[where]()), library()], [false, START]);
                await show("library", field);
                await drag("A", places[where](), { always: true });
                assert.strictEqual(library(), START, "the drop refuses it too");
                wv._wvReaderSetBmSort("library", "manual", undefined, reader);
                wv._wvReaderRenderBmList(reader, idoc);
                assert.isOk(row("F"), "back in Manual: its folder");
            });
        }
    }

    for (const field of ["manual", "alpha"]) {
        const places = {
            "This Document's heading": () => $(".wv-bm-grp-local .wv-bm-reader-grouphead"), "a row of This Document": () => $(".wv-bm-grp-local .wv-bm-reader-row"),
            "Elsewhere's heading": () => $(".wv-bm-grp-global .wv-bm-reader-grouphead"), "a row of Elsewhere": () => $(".wv-bm-grp-global .wv-bm-reader-row"),
        };
        it("both lists shown, the library's " + (field === "manual" ? "in Manual order" : "sorted") + ", let go on the document's lists: refused, it stays in its folder", async function () {
            const seen = {}, want = {}, there = () => [ofDocument().local, ofDocument().global].map((l) => l.map((b) => b.id)), before = there();
            for (const where of Object.keys(places)) {
                await show("both", field);
                const taken = await drag("A", places[where]());
                const after = library();
                await show("both", field);
                await drag("A", places[where](), { always: true });
                seen[where] = [taken, after, library()];
                want[where] = [false, START, START];
            }
            assert.deepEqual(seen, want);
            assert.deepEqual(there(), before, "the document's lists as they were");
        });
    }

    it("in Manual order: before or after a row, into the folder, its own row, the end of the list", async function () {
        const seen = {};
        for (const [what, id, to, part] of /** @type {[string, string, () => any, number][]} */ ([
            ["after C", "A", () => row("C"), 0.75], ["before C", "A", () => row("C"), 0.25], ["into F", "C", () => row("F"), 0.5],
            ["on itself", "A", () => row("A"), 0.75], ["the empty part", "A", list, 0.99], ["the empty part, the folder", "F", list, 0.99],
        ])) {
            await show("library", "manual");
            await drag(id, to(), { part });
            seen[what] = library();
        }
        assert.deepEqual(seen, { "after C": "F[B] C A", "before C": "F[B] A C", "into F": "F[B A C]", "on itself": START, "the empty part": "F[B] C A", "the empty part, the folder": "C F[B A]" });
        await show("both", "manual");
        await drag("A", list(), { part: 0.99 });
        assert.strictEqual(library(), "F[B] C A", "both lists shown, the empty part");
    });

    // The same review, 12271824-1 M7: the landing line was shown and the drop did nothing.
    it("one of the document's own let go on a row of the library: moved there, Ctrl: copied; a sorted list takes it at its end", async function () {
        const mine = async (name) => (await wv._bmReaderAdd(att.libraryID, att.key, { type: "url", url: "https://example.org/wv-test-" + name, label: "WV-TEST " + name }, { allowDuplicate: true })).id;
        const drop = async (id, to, ctrl) => {
            const b = to.getBoundingClientRect(), dataTransfer = new iwin.DataTransfer(), from = $(".wv-bm-reader-row[data-wv-bm-id='" + id + "']");
            const send = (type, el) => { const e = new iwin.DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer, ctrlKey: ctrl, clientX: b.left + 30, clientY: b.top + b.height * 0.25 }); el.dispatchEvent(e); return e.defaultPrevented; };
            send("dragstart", from);
            try { if (send("dragover", to)) send("drop", to); }
            finally { send("dragend", from); }
        };
        const seen = {};
        for (const [what, field, ctrl, want] of /** @type {[string, string, boolean, string][]} */ ([["moved", "manual", false, "F[B A] D C"], ["copied", "manual", true, "F[B A] D C"], ["sorted", "alpha", false, "F[B A] C D"]])) {
            const id = await mine("D");
            await show("both", field);
            await drop(id, row("C"), ctrl);
            await wvT.waitFor(() => library() === want, 3000, 20);
            await wvT.waitFor(() => !ofDocument().global.some((b) => b.id === id), ctrl ? 200 : 3000, 20);
            seen[what] = [library(), ofDocument().global.some((b) => b.id === id)];
            if (seen[what][1]) await wv._bmReaderRemove(att.libraryID, att.key, id);
        }
        assert.deepEqual(seen, { moved: ["F[B A] D C", false], copied: ["F[B A] D C", true], sorted: ["F[B A] C D", false] });
    });

    it("a drag whose end never comes, its row drawn again: over at the drop, nothing left for the next one", async function () {
        const seen = {};
        for (const [what, from, to] of /** @type {[string, () => any, () => any][]} */ ([
            ["on a library row", () => $(".wv-bm-grp-global .wv-bm-reader-row"), () => row("C")],
            ["on the Library button", () => $(".wv-bm-grp-global .wv-bm-reader-row"), () => button("library")],
            ["a library row, on the This Document button", () => row("A"), () => button("document")],
        ])) {
            await show("both", "manual");
            const before = ofDocument().global.map((b) => b.id), el = from(), at = to(), b = at.getBoundingClientRect(), dataTransfer = new iwin.DataTransfer();
            const send = (type, on) => on.dispatchEvent(new iwin.DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer, ctrlKey: true, clientX: b.left + 5, clientY: b.top + b.height * 0.25 }));
            const held = () => !!(wv._wvBmRowDrag || wv._wvLibRowDrag);
            send("dragstart", el);
            const during = held();
            send("dragover", at); send("drop", at);
            seen[what] = [during, held()];
            wv._wvBmRowDrag = wv._wvLibRowDrag = null;
            await wvT.waitFor(() => library() !== START || ofDocument().global.length > before.length, 5000, 20);
            for (const n of [...ofDocument().global]) if (!before.includes(n.id)) await wv._bmReaderRemove(att.libraryID, att.key, n.id);
        }
        assert.deepEqual(seen, { "on a library row": [true, false], "on the Library button": [true, false], "a library row, on the This Document button": [true, false] });
    });

    for (const field of ["manual", "alpha"]) {
        it("on the This Document button, the list " + (field === "manual" ? "in Manual order" : "sorted") + ": moved to the document, Ctrl: copied", async function () {
            await show("library", field);
            assert.isTrue(await drag("A", button("document"), { ctrl: true }), "taken");
            assert.isOk(await wvT.waitFor(() => tree(ofDocument().global) === "else A", 5000, 20), "Ctrl: there, " + tree(ofDocument().global));
            assert.strictEqual(library(), START, "Ctrl: and still here");
            const copy = ofDocument().global.find((b) => b.label === "WV-TEST A");
            await wv._bmReaderRemove(att.libraryID, att.key, copy.id);
            await show("library", field);
            assert.isTrue(await drag("A", button("document")), "taken");
            assert.isOk(await wvT.waitFor(() => tree(ofDocument().global) === "else A" && library() === "F[B] C", 5000, 20), "moved: " + tree(ofDocument().global) + " | " + library());
            const moved = ofDocument().global.find((b) => b.label === "WV-TEST A");
            await wv._bmReaderRemove(att.libraryID, att.key, moved.id);
        });
    }

    // The same review's I4: with both lists shown the library's rows had the document's menu, without Open or Delete, and a
    // folder made there went into the document.
    it("both lists shown, a right-click under Library: the library's menu, and a folder made there is the library's", async function () {
        const menu = () => idoc.getElementById("wv-bm-reader-ctxmenu"), items = () => Array.from(menu().querySelectorAll(":scope > .wv-ctx-item"));
        const heading = () => $(".wv-bm-grp-library .wv-bm-reader-grouphead .wv-bm-gh-title");
        /** A press of the mouse as Gecko makes it: Zotero 10 through windowUtils, 11 through the window. */
        const press = (el, button) => {
            const b = el.getBoundingClientRect(), x = b.left + Math.min(40, b.width / 2), y = b.top + b.height / 2, u = iwin.windowUtils;
            for (const t of ["mousedown", "mouseup"].concat(button === 2 ? "contextmenu" : [])) {
                if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, button, 1, 0);
                else iwin.synthesizeMouseEvent(t, x, y, { button, clickCount: 1 });
            }
        };
        const open = async (el) => {
            press(el, 2);
            assert.isOk(await wvT.waitFor(menu, 3000, 20), "a right click opens the menu");
            return items().map((m) => m.textContent.trim());
        };
        const menus = async () => {
            const all = [];
            for (const el of [row("F"), row("A"), heading()]) { all.push(await open(el)); wv._wvCloseReaderBmContextMenu(idoc); }
            return all;
        };
        const inDocument = () => [ofDocument().local, ofDocument().global].map((l) => l.map((b) => b.id));
        await show("library", "manual");
        const alone = await menus();
        assert.includeMembers(alone[1], ["Open", "Delete Bookmark"], "fixture");
        await show("both", "manual");
        assert.deepEqual(await menus(), alone);
        const own = Object.prototype.hasOwnProperty.call(wv, "_bmPromptName"), ask = wv._bmPromptName, before = inDocument();
        wv._bmPromptName = () => "WV-TEST made here";
        try {
            await open(heading());
            press(items().find((m) => m.textContent.trim() === "New Folder…"), 0);
            await wvT.waitFor(() => library() !== START || inDocument().flat().length > before.flat().length, 5000, 20);
            assert.deepEqual([library(), inDocument()], [START + " F[]", before]);
        }
        finally {
            wv._wvCloseReaderBmContextMenu(idoc);
            if (own) wv._bmPromptName = ask; else delete wv._bmPromptName;
        }
    });
});
