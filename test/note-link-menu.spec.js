/* global describe, it, before, after, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// Weavero's own right-click menu on a link of a note (modules/note-editor.ts _openNoteLinkContextMenu), opened by a real
// right click on the link: the pointer's events, hit-tested by the page. Zotero's menu, which holds the note's Add Citation
// entries, does not open on such a link, so Add Citation After Link was named by the guide and never seen on one (seen by eye
// 2026-12-25; every older case called the note's menu directly). Contracts:
//  - a link to an item: Add Citation After Link on top, then a separator, as in the note's own menu; free or greyed with the
//    reason, as there; none on a web link, not even one that touches a Zotero link, nor with the setting off;
//  - a link whose words are an address, its own (as Zotero makes of a pasted one) or another: this menu too, and a click opens
//    the link's address, never its words';
//  - a note the user only reads: that entry, Edit Link… and Unlink greyed with the reason; Copy Link and Open stay free.
// And the last two entries greyed without a word: Confirm Type and Reject Type of a related item, relations.json unread.
// The group is a local one of the runner's throwaway profile (a random id, never a real group's); the runner never syncs.

describe("Weavero — the right-click menu of a link in a note", function () {
    this.timeout(120000);
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any} */ let doc;
    /** @type {any} */ let g;
    /** @type {any} */ let book;
    /** @type {any} */ let chap;
    /** @type {any} */ let mine;
    /** @type {any} */ let note;
    /** @type {any} */ let other;
    /** @type {any} */ let ed;
    const T = "WV-TEST-LINKMENU", WEB = "https://example.org/wvlm", SELF = WEB + "-self", SHORT = "https://example.org/short";
    const CITE = "Add Citation After Link", RO = "This note is read-only.";
    const PREF = "weavero.noteLinkCitations";
    const SAVE_MS = 45000;   // why so long: note-link-citation.spec.js

    /** After Fluent: its own pass, then one more, awaited. */
    const translated = async (menu) => { await wvT.sleep(100); await doc.l10n.translateFragment(menu); };   // fixed-wait: Fluent's pass has no event.
    const off = (mi) => wvT.lib().wvBoolAttrOn(mi, "disabled");
    /** An entry as the user meets it: its words, greyed or not, and why. */
    const state = (mi) => [mi.getAttribute("label"), off(mi), mi.getAttribute("tooltiptext") || ""];
    const lock = async (on) => { g.editable = !on; await g.saveTx(); };
    const linkMenu = () => doc.getElementById("wv-note-link-menu");
    const link = (text) => { const a = [...ed.d.querySelectorAll(".ProseMirror a")].find((e) => e.textContent === text); assert.isOk(a, "fixture: the link " + text); return a; };

    /** A right click on `a`, `dx` px into it: trusted events on the page, no real pointer moved (000-helpers realClick). */
    function rightClick(a, dx) {
        const w = ed.f.contentWindow, u = w.windowUtils, r = a.getClientRects()[0], x = r.left + dx, y = r.top + r.height / 2;
        assert.isAbove(r.width, dx, "fixture: the link is laid out");
        for (const t of ["mousedown", "mouseup", "contextmenu"]) {
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 2, 1, 0);
            else w.synthesizeMouseEvent(t, x, y, { button: 2, clickCount: 1 });
        }
    }
    /** The menu a right click on the link `text` opens, its entries translated. */
    async function menuOn(text, dx = 4) {
        assert.isOk(await wvT.menuOpen(win, linkMenu, () => rightClick(link(text), dx)), "the link's menu on " + text + ": " + wvT.menuSaid);
        await translated(linkMenu());
        return linkMenu();
    }
    /** Its entries, "|" for a separator. */
    async function on(text, dx) {
        const m = await menuOn(text, dx), got = [...m.children].map((e) => (e.localName === "menuseparator" ? "|" : state(e)));
        m.hidePopup();
        return got;
    }
    /** The note's own menu closed: open, it takes the next clicks. */
    const ownMenuGone = () => { const m = ed.ne.querySelector("#editor-menu"); if (m && m.state && m.state !== "closed") m.hidePopup(); };
    const labels = (list) => list.map((e) => (e === "|" ? e : e[0]));
    const named = (list, label) => list.find((e) => e[0] === label);
    /** Add Citation After Link of the note's OWN menu, asked for the same place: what the rule is. Null: none. */
    async function noteMenuCite(text) {
        const menu = ed.ne.querySelector("#editor-menu"), a = link(text), r = a.getClientRects()[0];
        wv._wvNnOnContext({ target: a, clientX: r.left + 4, clientY: r.top + r.height / 2 }, ed.ne, ed.f);
        menu.dispatchEvent(new win.Event("popupshowing"));
        try { await translated(menu); const mi = menu.querySelector("#wv-note-cite-link"); return mi ? state(mi) : null; }
        finally { menu.dispatchEvent(new win.Event("popuphidden")); }
    }
    /** The note opened in the item pane, `mode` "edit" or "view". `fresh`: another note was there, so its page is a new one. */
    async function open(mode, fresh) {
        const ZP = win.ZoteroPane;
        if (win.Zotero_Tabs.selectedID !== "zotero-pane") win.Zotero_Tabs.select("zotero-pane");
        if ((ZP.getSelectedLibraryIDs ? ZP.getSelectedLibraryIDs()[0] : ZP.getSelectedLibraryID()) !== g.libraryID) await ZP.collectionsView.selectLibrary(g.libraryID);
        await ZP.selectItem(fresh ? other.id : book.id);
        if (fresh) assert.isOk(await wvT.waitFor(() => [...doc.querySelectorAll("note-editor")].some((ne) => {
            const f = ne.querySelector("iframe#editor-view"), d = f && f.contentDocument;
            return ne.item && ne.item.id === other.id && d && d.body && d.body.textContent.includes("Another note");
        }), 45000, 50), "fixture: the other note, its page loaded");
        await ZP.selectItem(note.id);
        ed = await wvT.waitFor(() => {
            try { wv._processNoteEditors(); } catch (e) { Zotero.debug("[wv-test] " + e); }
            for (const ne of doc.querySelectorAll("note-editor")) {
                const f = ne.querySelector("iframe#editor-view"), d = f && f.contentDocument, wj = f && f.contentWindow && f.contentWindow.wrappedJSObject;
                if (d && ne.item && ne.item.id === note.id && ne.mode === mode && f.getBoundingClientRect().width > 50 && d.querySelector(".ProseMirror a") && d.body.textContent.includes(T)
                    && wj && typeof wj.__wvZoteroLinks === "function" && wv._noteEditorObservers && wv._noteEditorObservers.has(ne)) return { ne, f, d };
            }
            return null;
        }, 45000, 200);
        assert.isOk(ed, "fixture: the note open, " + mode);
    }

    before(async () => {
        wv = wvT.plugin();
        win = wvT.win();
        doc = win.document;
        for (const m of ["_openNoteLinkContextMenu", "_wvNnOnContext", "_processNoteEditors", "_openRelatedItemContextMenu", "_wvTrStoreGet", "_wvTrStoreDropForTest"]) wvT.method(m);
        g = /** @type {any} */ (new Zotero.Group());
        g.id = Zotero.Utilities.rand(100000, 900000);
        g.name = T + " " + Zotero.Utilities.randomString(4);
        g.description = "";
        g.editable = true;
        g.filesEditable = true;
        g.version = Zotero.Utilities.rand(1000, 10000);
        await g.saveTx();
        const make = async (libraryID, type, fields) => {
            const it = /** @type {any} */ (new Zotero.Item(type));
            it.libraryID = libraryID;
            for (const k of Object.keys(fields)) it.setField(k, fields[k]);
            await it.saveTx({ skipSelect: true });
            return it;
        };
        book = await make(g.libraryID, "book", { title: T + " book" });
        chap = await make(g.libraryID, "bookSection", { title: T + " chapter", bookTitle: T + " book" });
        mine = await make(Zotero.Libraries.userLibraryID, "book", { title: T + " of My Library" });
        const a = (href, text) => '<a href="' + href + '">' + text + "</a>", sel = (it) => "zotero://select/groups/" + g.id + "/items/" + it.key;
        note = /** @type {any} */ (new Zotero.Item("note"));
        note.libraryID = g.libraryID;
        note.setNote('<div data-schema-version="9"><h1>' + T + "</h1><p>First " + a(sel(book), "the book") + ".</p><p>Then " + a(sel(chap), "the chapter") + a(WEB + "-beside", "beside it") + ".</p>"
            + "<p>From " + a("zotero://select/library/items/" + mine.key, "elsewhere") + ".</p><p>On " + a(WEB, "the web") + ".</p>"
            + "<p>Pasted " + a(SELF, SELF) + ".</p><p>Shown as " + a(WEB + "-target", SHORT) + ".</p><p>Bare " + WEB + "-bare here.</p></div>");
        await note.saveTx({ skipSelect: true });
        other = /** @type {any} */ (new Zotero.Item("note"));
        other.libraryID = g.libraryID;
        other.setNote("<p>Another note</p>");
        await other.saveTx({ skipSelect: true });
    });
    after(async () => {
        try { wvT.pointerAway(win); } catch (e) {}   // left where the last press was: the next spec's rows may open there
        Zotero.Prefs.clear(PREF);
        try { await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) { Zotero.debug("[wv-test] " + e); }
        if (g) { await lock(false); await g.eraseTx(); }
        if (mine) await mine.eraseTx();
    });
    afterEach(() => { for (const id of ["wv-note-link-menu", "wv-related-item-menu"]) { const m = doc.getElementById(id); if (m) m.hidePopup(); } });

    describe("a note the user edits", () => {
        before(async () => { await lock(false); await open("edit"); });

        it("a link to an item: Add Citation After Link on top, then the link's own entries", async () => {
            const got = await on("the book");
            assert.deepEqual(labels(got).slice(0, 2), [CITE, "|"], "on top, a separator after it, as in the note's menu");
            assert.deepEqual(labels(got).slice(-4), ["Copy Link", "|", "Edit Link…", "Unlink"], "the link's entries as before");
            assert.deepEqual(got.filter((e) => e !== "|" && (e[1] || e[2])), [], "nothing greyed");
        });
        it("a link that cannot be cited: greyed, with the reason of the note's menu", async () => {
            const got = await on("elsewhere"), rule = await noteMenuCite("elsewhere");
            assert.deepEqual(got[0], [CITE, true, "A note cites items of its own library only, as Zotero’s Add Citation does."]);
            assert.deepEqual(got[0], rule, "the same in the note's menu");
            assert.deepEqual([named(got, "Edit Link…"), named(got, "Unlink")], [["Edit Link…", false, ""], ["Unlink", false, ""]], "the note can be edited");
        });
        it("a web link: no such entry, as in the note's menu", async () => {
            assert.isNull(await noteMenuCite("the web"), "the rule");
            assert.notInclude(labels(await on("the web")), CITE);
        });
        it("a web link right after a Zotero link: not that link's entry", async () => {
            assert.notInclude(labels(await on("beside it", 1)), CITE, "at its first letter");
            assert.include(labels(await on("the chapter")), CITE, "and the Zotero link has its own");
        });
        // Review of 1.4.0-trial369.8 (2026-12-31): the address in the words was marked as one of plain text, inside the link, and taken for it.
        it("a link whose words are its address, or another one: its own menu, also with that address kept as plain text", async () => {
            const own = ["Copy Link", "|", "Edit Link…", "Unlink"], got = {};
            for (const text of [SELF, SHORT]) {
                const menu = await wvT.menuOpen(win, linkMenu, () => rightClick(link(text), 20));
                if (!menu) { got[text] = "no menu"; ownMenuGone(); continue; }
                await translated(linkMenu());
                got[text] = labels([...linkMenu().children].map((e) => (e.localName === "menuseparator" ? "|" : state(e)))).slice(-4);
                linkMenu().hidePopup();
            }
            assert.deepEqual(got, { [SELF]: own, [SHORT]: own });
            assert.strictEqual(wv._wvPaSet(note, [SELF], true, "menu"), 1, "fixture: kept as plain text");
            try {
                assert.deepEqual(labels(await on(SELF, 20)).slice(-4), own, "the link stays one");
                const r = link(SELF).getClientRects()[0], j = JSON.parse(ed.f.contentWindow.wrappedJSObject.__wvPlainAddrsJSON(JSON.stringify({ mode: "at", x: r.left + 20, y: r.top + r.height / 2 })));
                assert.deepEqual(j.addrs, [], "a link is not offered as plain text to keep");
            }
            finally { wv._wvPaSet(note, [SELF], false, "menu"); }
        });
        it("a click on a link whose words are another address opens the link's; an address in plain text opens itself", async () => {
            const had = Object.prototype.hasOwnProperty.call(wv, "_launchURL"), real = wv._launchURL, got = {};
            let opened = [], presses = 0;
            const press = () => { presses++; };
            wv._launchURL = (u) => { opened.push(String(u)); };
            ed.f.contentWindow.addEventListener("mousedown", press, true);
            try {
                ownMenuGone();
                const w = ed.f.contentWindow, u = w.windowUtils, bare = await wvT.waitFor(() => [...ed.d.querySelectorAll("[data-wv-href]")].find((e) => e.textContent === WEB + "-bare"), 10000, 50);
                assert.isOk(bare, "fixture: the plain address is marked");
                for (const el of [bare, link(SHORT), link(SELF)]) {
                    opened = []; presses = 0;
                    el.scrollIntoView({ block: "center" });
                    const r = el.getClientRects()[0], x = r.left + 20, y = r.top + r.height / 2;
                    for (const t of ["mousedown", "mouseup"]) {
                        if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, 1, 0);
                        else w.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: 1 });
                    }
                    await wvT.waitFor(() => opened.length > 0, 5000, 20);
                    assert.strictEqual(presses, 1, "fixture: the press reached the note, on " + el.textContent);
                    got[el.textContent] = opened;
                }
                assert.deepEqual(got, { [WEB + "-bare"]: [WEB + "-bare"], [SHORT]: [WEB + "-target"], [SELF]: [SELF] });
            }
            finally { ed.f.contentWindow.removeEventListener("mousedown", press, true); if (had) wv._launchURL = real; else delete wv._launchURL; }
        });
        it("the setting off: no such entry", async () => {
            Zotero.Prefs.set(PREF, false);
            try { assert.deepEqual(labels(await on("the book")).slice(-4), ["Copy Link", "|", "Edit Link…", "Unlink"]); assert.notInclude(labels(await on("the book")), CITE); }
            finally { Zotero.Prefs.clear(PREF); }
        });
        it("chosen: Zotero's citation right after that link; then greyed, cited already", async () => {
            const m = await menuOn("the chapter"), mi = [...m.children].find((e) => e.getAttribute("label") === CITE);
            assert.isOk(mi, "the entry");
            m.activateItem(mi);
            const after = await wvT.waitFor(() => {
                const s = new win.DOMParser().parseFromString(note.getNote(), "text/html");
                const l = [...s.querySelectorAll("a")].find((e) => e.textContent === "the chapter"), n = l && l.nextElementSibling;
                return n && n.matches("span.citation") ? JSON.parse(decodeURIComponent(n.getAttribute("data-citation"))) : null;
            }, SAVE_MS);
            assert.isOk(after, "a citation after the link in the saved note: " + note.getNote());
            assert.deepEqual(after.citationItems[0].uris, [Zotero.URI.getItemURI(chap)]);
            assert.deepEqual((await on("the chapter"))[0], [CITE, true, "Already cited right after the link."]);
        });
    });

    // Zotero keeps the page of a note shown again: after its group became read-only, the element says "view" and the page can
    // still be edited (noteEditor.js, `set item`).
    for (const fresh of [false, true]) describe("a note the user only reads, " + (fresh ? "opened so" : "in the editor since before"), () => {
        before(async () => {
            await lock(true);
            await open("view", fresh);
            assert.equal(wvT.pageEval(ed.f.contentWindow, "window._currentEditorInstance._editorCore.view.editable"), !fresh, "fixture: the page");
        });
        after(async () => { await lock(false); });

        it("a link to an item: what would change the note is greyed, and why; the rest is free", async () => {
            const got = await on("the book");
            assert.deepEqual(got[0], [CITE, true, RO]);
            assert.deepEqual(got.slice(-2), [["Edit Link…", true, RO], ["Unlink", true, RO]]);
            assert.deepEqual(named(got, "Copy Link"), ["Copy Link", false, ""]);
            assert.deepEqual(got.slice(1, -2).filter((e) => e !== "|" && e[1]), [], "nothing else is greyed");
        });
        it("a web link: the same, with no citation entry", async () => {
            const got = await on("the web");
            assert.notInclude(labels(got), CITE);
            assert.deepEqual(got.slice(-2), [["Edit Link…", true, RO], ["Unlink", true, RO]]);
            assert.deepEqual(named(got, "Copy Link"), ["Copy Link", false, ""]);
        });
    });

    describe("Confirm Type and Reject Type of a related item", () => {
        const file = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "relations.json");
        const WHY = "Typed relations could not be read from disk; nothing is changed this session.";
        const guessed = async () => {
            wv._openRelatedItemContextMenu(book, 200, 200, { sourceItem: chap, trOwn: chap });
            const m = doc.getElementById("wv-related-item-menu");
            await translated(m);
            const got = ["wv-tr-menu-confirm", "wv-tr-menu-reject"].map((id) => { const mi = m.querySelector("#" + id); assert.isOk(mi, "fixture: a guessed type, " + id); return state(mi); });
            m.hidePopup();
            return got;
        };
        before(async () => { await lock(false); await wv._wvTrStoreGet(); await wv._wvBlAddRelated(chap, book, win); });

        it("free, and greyed with the reason when relations.json could not be read", async () => {
            assert.deepEqual(await guessed(), [["Confirm Type", false, ""], ["Reject Type", false, ""]], "free");
            // A folder stands in the file's place: it cannot be read.
            const kept = file() + ".wv-test-kept", had = await IOUtils.exists(file());
            if (had) await IOUtils.move(file(), kept);
            await IOUtils.makeDirectory(file(), { createAncestors: true });
            try {
                wv._wvTrStoreDropForTest();
                await wv._wvTrStoreGet();
                assert.deepEqual(await guessed(), [["Confirm Type", true, WHY], ["Reject Type", true, WHY]], "greyed, and why");
            }
            finally {
                await IOUtils.remove(file(), { recursive: true });
                if (had) await IOUtils.move(kept, file());
                wv._wvTrStoreDropForTest();
                await wv._wvTrStoreGet();
            }
        });
    });
});
