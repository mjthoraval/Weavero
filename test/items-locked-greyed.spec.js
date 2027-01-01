/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// What Zotero would refuse is greyed before it is tried, never hidden, and its tooltip says why: Zotero's Item.isEditable is
// false for an annotation another member made in a group, and for everything in a group the user only reads. Each place of
// Weavero's: Add Related… (the items list's menu, a related item's menu, the reader's annotation menu, the popup's "+"),
// its opposite ("−", Remove Relation), Add as Related from a reference, and the comment in a bookmark's edit window, which
// can still be selected and copied. The notices for what still gets through: test/item-saves-not-silent.spec.js.
// The groups are local ones of the runner's throwaway profile (a random id, never a real group's); the runner never syncs.

describe("Weavero — a command on an item the user cannot edit is greyed, and says why", function () {
    this.timeout(60000);
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any} */ let doc;
    /** The group the user edits, with another member's annotation, and the one they only read. */
    /** @type {any} */ let G;
    /** @type {any} */ let R;
    /** @type {Array<() => unknown>} */ const undo = [];
    const WHY = "You do not have the right to edit this item in its group.";
    const put = (o, k, v) => {
        const had = Object.getOwnPropertyDescriptor(o, k);
        Object.defineProperty(o, k, { value: v, configurable: true, writable: true });
        undo.push(() => { if (had) Object.defineProperty(o, k, had); else delete o[k]; });
    };
    const toast = (store) => doc.getElementById("wv-" + store + "-unsaved-toast");
    /** Greyed or not, and why, of a menu's entry. An entry that is hidden or not there is neither. */
    const state = (mi) => {
        assert.isOk(mi, "the entry is there");
        assert.isFalse(mi.hidden, "and never hidden");
        return [mi.getAttribute("disabled") === "true", mi.getAttribute("tooltiptext") || ""];
    };
    const GREY = [true, WHY], FREE = [false, ""];
    /** Fluent translates a menu after it is built, and takes away a tooltip the entry's message does not have: read after it. */
    const translated = async (menu) => { await wvT.sleep(100); await doc.l10n.translateFragment(menu); };   // fixed-wait: its own pass, then one more.
    const entryOf = (menu, id) => menu.querySelector("[data-l10n-id='" + id + "'], [data-wv-l10n-id='" + id + "']");

    async function annot(att, n, comment) {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "WV-TEST-LOCK text " + n;
        a.annotationComment = comment;
        a.annotationColor = "#ffd400";
        a.annotationSortIndex = "00000|00040" + n + "|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390 - 20 * n, 400, 402 - 20 * n]] });
        await a.saveTx();
        return a;
    }

    /** A group with two papers, a note, a file and its annotations: `theirs` and `bare` by another member, `mine` by the user. */
    async function group(name) {
        const g = /** @type {any} */ (new Zotero.Group());
        g.id = Zotero.Utilities.rand(100000, 900000);
        g.name = "WV-TEST " + name + " " + Zotero.Utilities.randomString(4);
        g.description = "";
        g.editable = true;
        g.filesEditable = true;
        g.version = Zotero.Utilities.rand(1000, 10000);
        await g.saveTx();
        const make = async (type, title) => {
            const it = /** @type {any} */ (new Zotero.Item(type));
            it.libraryID = g.libraryID;
            if (type === "note") it.setNote("<p>" + title + "</p>"); else it.setField("title", title);
            await it.saveTx();
            return it;
        };
        const P = await make("journalArticle", "WV-TEST-LOCK shared paper"), C = await make("book", "WV-TEST-LOCK related book"), N = await make("note", "WV-TEST-LOCK note");
        const path = PathUtils.join(PathUtils.tempDir, "wv-lock-" + P.id + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = /** @type {any} */ (await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: P.id }));
        await IOUtils.remove(path, { ignoreAbsent: true });
        const mine = await annot(att, 1, "a comment of mine"), theirs = await annot(att, 2, "a comment of Wvada's"), bare = await annot(att, 3, "");
        for (const [a, b] of [[theirs, C], [mine, theirs], [mine, C]]) await wv._wvBlAddRelated(a, b, win);
        assert.isTrue(mine.relatedItems.includes(theirs.key) && theirs.relatedItems.includes(C.key), "fixture: related before the other member's name is on it");
        const other = 880000 + Zotero.Utilities.rand(1, 90000);
        await Zotero.Users.setName(other, "Wvada Marginalia");
        for (const a of [theirs, bare]) await a.updateCreatedByUser(other, null);
        return { g, P, C, N, att, mine, theirs, bare };
    }

    before(async () => {
        wv = wvT.plugin();
        win = wvT.win();
        doc = win.document;
        for (const m of ["_openRelatedItemContextMenu", "_contextHandlerImpl", "openRelationsPopup", "_wvBlOpenMenu", "_wvLkOpenMenu", "_bmShowBookmarkEditor"]) wvT.method(m);
        let uid = Zotero.Users.getCurrentUserID();
        if (!uid) { await Zotero.Users.setCurrentUserID(1); uid = 1; }
        if (!Zotero.Users.getName(uid)) await Zotero.Users.setName(uid, "WV Test User");
        G = await group("shared");
        R = await group("read only");
        R.g.editable = false;
        await R.g.saveTx();
        assert.deepEqual([G.P, G.C, G.mine, G.theirs, G.bare, R.P, R.mine].map((it) => it.isEditable()), [true, true, true, false, false, false, false], "fixture: Zotero's own answer");
    });

    after(async () => {
        try { await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) { Zotero.debug("[wv-test] " + e); }
        for (const x of [G, R]) if (x) { x.g.editable = true; await x.g.saveTx(); await x.g.eraseTx(); }
    });

    const closeAll = () => {
        for (const id of ["zotero-itemmenu", "wv-related-item-menu", "wv-backlinks-menu", "wv-links-menu"]) { const m = doc.getElementById(id); if (m) m.hidePopup(); }
        doc.getElementById("wv-bm-editdlg-panel")?.remove();
        // Left open, it lay over the page of a later file (letter-ink.spec.js, 2026-12-30).
        /** @type {any} */ (doc.querySelector(".wv-relations-popup")?.closest(".wv-popup-overlay"))?.hidePopup?.();
        for (const s of ["related", "comment"]) toast(s)?.click();
    };
    beforeEach(closeAll);
    afterEach(() => { while (undo.length) /** @type {() => unknown} */ (undo.pop())(); closeAll(); });

    describe("the items list's Add Related…", () => {
        const menu = () => doc.getElementById("zotero-itemmenu");
        const on = async (items) => {
            const ZP = win.ZoteroPane;
            if (win.Zotero_Tabs.selectedID !== "zotero-pane") win.Zotero_Tabs.select("zotero-pane");
            if ((ZP.getSelectedLibraryIDs ? ZP.getSelectedLibraryIDs()[0] : ZP.getSelectedLibraryID()) !== items[0].libraryID) await ZP.collectionsView.selectLibrary(items[0].libraryID);
            await ZP.selectItems(items.map((it) => it.id));
            const want = items.map((it) => it.id).sort().join();
            assert.isOk(await wvT.waitFor(() => (ZP.getSelectedItems(true).slice().sort().join() === want ? true : null), 10000, 30), "fixture: selected");
            assert.isOk(await wvT.menuOpen(win, menu, () => menu().openPopupAtScreen(200, 200, true)), "the menu: " + wvT.menuSaid);
            await translated(menu());
            const got = state(doc.getElementById("wv-itemmenu-add-related"));
            menu().hidePopup();
            return got;
        };
        it("another member's annotation", async () => { assert.deepEqual(await on([G.theirs]), GREY); });
        it("one of theirs among the user's own greys it, as Zotero does", async () => { assert.deepEqual(await on([G.mine, G.theirs]), GREY); });
        it("the user's own annotation, and a paper of the group: free", async () => { assert.deepEqual([await on([G.mine]), await on([G.P])], [FREE, FREE]); });
        it("a paper of a group the user only reads", async () => { assert.deepEqual(await on([R.P]), GREY); });
    });

    describe("a related item's menu", () => {
        const on = async (item, sourceItem) => {
            wv._openRelatedItemContextMenu(item, 200, 200, sourceItem ? { sourceItem } : {});
            const m = doc.getElementById("wv-related-item-menu"), of = (id) => entryOf(m, id);
            await translated(m);
            const got = [state(of("weavero-menu-related-add-related"))];
            if (sourceItem) got.push(state(of("weavero-menu-related-remove-relation")));
            m.hidePopup();
            return got;
        };
        it("Add Related…: greyed on another member's annotation, free on the user's own", async () => {
            assert.deepEqual([await on(G.theirs), await on(G.mine)], [[GREY], [FREE]]);
        });
        it("Remove Relation: greyed when either side is another member's annotation", async () => {
            assert.deepEqual(await on(G.C, G.theirs), [FREE, GREY], "seen from their annotation");
            assert.deepEqual(await on(G.theirs, G.mine), [GREY, GREY], "seen from the user's own");
            assert.deepEqual(await on(G.C, G.mine), [FREE, FREE]);
        });
        it("both, in a group the user only reads", async () => { assert.deepEqual(await on(R.C, R.mine), [GREY, GREY]); });
        it("an item of a feed: its own words, for it is in no group", async () => {
            put(G.C, "isEditable", () => false);
            put(G.C, "library", { libraryType: "feed" });
            assert.deepEqual(await on(G.C), [[true, "The items of a feed cannot be edited."]]);
        });
    });

    it("the reader's annotation menu: Add Related… greyed, alone or among the user's own (Zotero takes no tooltip there)", () => {
        const on = (x, ...anns) => {
            const got = [];
            const reader = { type: "pdf", itemID: x.att.id, tabID: "wv-lock-fake-tab", _item: x.att, _window: null, _popupset: null, _internalReader: { _state: {} } };
            wv._contextHandlerImpl({ reader, params: { ids: anns.map((a) => a.key) }, append: (...xs) => { for (const i of xs) if (/^\W*Add Related/.test(i.label) && (!i.disabled || i.persistent)) got.push(!!i.disabled); } });   // the reader leaves out the others
            assert.lengthOf(got, 1, "the entry is there");
            return got[0];
        };
        assert.deepEqual([on(G, G.theirs), on(G, G.mine, G.theirs), on(G, G.mine), on(R, R.mine)], [true, true, false, true]);
    });

    it("the same menu as the reader draws it: Add Related… is there, greyed on another member's annotation", async () => {
        const reader = await wvT.openReaderTab(G.att.id);
        try {
            const w = reader._iframeWindow, idoc = w.document;
            try { reader._internalReader.toggleSidebar(true); } catch (e) {}
            try { reader._internalReader.setSidebarView("annotations"); } catch (e) {}
            const on = async (ann) => {
                const card = await wvT.waitFor(() => idoc.querySelector('[data-sidebar-annotation-id="' + ann.key + '"] .preview'), 15000, 50);
                assert.isOk(card, "fixture: its card in the sidebar, where the reader listens");
                const b = card.getBoundingClientRect();
                card.dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: b.left + 40, clientY: b.top + 30 }));
                const rows = await wvT.waitFor(() => { const r = [...idoc.querySelectorAll(".context-menu .row.basic")]; return r.length ? r : null; }, 5000, 30);
                assert.isOk(rows, "fixture: the reader's menu");
                const got = rows.filter((r) => /Add Related/.test(r.textContent)).map((r) => r.disabled);
                idoc.querySelector(".context-menu-overlay").dispatchEvent(new w.PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
                assert.isOk(await wvT.waitFor(() => !idoc.querySelector(".context-menu"), 5000, 30), "fixture: closed");
                return got;
            };
            assert.deepEqual([await on(G.theirs), await on(G.mine)], [[true], [false]]);
        }
        finally { wvT.closeReaderTab(reader); await wvT.sleep(300); wvT.purgeDeadReaders(); }   // fixed-wait: the tab's teardown.
    });

    describe("the related-items popup", () => {
        const open = (ann) => {
            wv.openRelationsPopup(ann, { win, anchorScreen: { x: win.screenX + 60, y: win.screenY + 60 } });
            const box = doc.querySelector(".wv-relations-popup");
            const of = (b) => { assert.isOk(b, "there"); return [b.getAttribute("aria-disabled") === "true", b.getAttribute("aria-disabled") ? b.title : ""]; };
            const minus = [...box.querySelectorAll(".wv-rel-row")].map((r) => /** @type {[string, any]} */ ([r.textContent, r.querySelector(".wv-rel-remove")]));
            return { plus: box.querySelector(".wv-relations-add"), minus, of };
        };
        const row = (p, name) => { const r = p.minus.find(([t]) => t.includes(name)); assert.isOk(r, "the row of " + name); return r[1]; };

        it("of another member's annotation: + and − greyed, and a click or Enter does nothing", async () => {
            let asked = 0;
            put(win, "openDialog", (_url, _name, _features, io) => { asked++; io.deferred.resolve(); });
            const p = open(G.theirs), minus = row(p, "related book");
            assert.deepEqual([p.of(p.plus), p.of(minus)], [GREY, GREY]);
            assert.equal(win.getComputedStyle(p.plus).opacity, "0.5", "Zotero's grey of a button");
            for (const b of [p.plus, minus]) {
                b.click();
                b.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            }
            await wvT.sleep(300);   // fixed-wait: nothing may come of it.
            assert.equal(asked, 0, "nothing to choose for");
            assert.isNull(toast("related"), "nothing tried, nothing to say");
            assert.isTrue(G.theirs.relatedItems.includes(G.C.key), "still related");
            assert.isOk(doc.querySelector(".wv-relations-popup .wv-rel-row"), "the popup stays");
        });
        it("of the user's own: + free, − greyed only on the row of another member's annotation", () => {
            const p = open(G.mine);
            assert.deepEqual([p.of(p.plus), p.of(row(p, "related book")), p.of(row(p, "Wvada"))], [FREE, FREE, GREY]);
        });
        it("in a group the user only reads", () => {
            const p = open(R.mine);
            assert.deepEqual([p.of(p.plus), p.of(row(p, "related book"))], [GREY, GREY]);
        });
    });

    it("Add as Related, from Backlinks and from Links", async () => {
        const at = doc.getElementById("zotero-item-pane"), ev = { target: at, screenX: 200, screenY: 200 };
        const entry = async (id) => {
            const m = doc.getElementById(id);
            await translated(m);
            const got = state(entryOf(m, "weavero-menu-ref-add-related"));
            m.hidePopup();
            return got;
        };
        const on = async (x, target) => {
            wv._wvBlOpenMenu(ev, x.N, x.N, target);
            const bl = await entry("wv-backlinks-menu");
            wv._wvLkOpenMenu(ev, { src: x.N, target, entry: { ref: "link", url: "" } });
            return [bl, await entry("wv-links-menu")];
        };
        assert.deepEqual([await on(G, G.theirs), await on(G, G.mine), await on(R, R.C)], [[GREY, GREY], [FREE, FREE], [GREY, GREY]]);
    });

    describe("the comment in a bookmark's edit window", () => {
        const panel = () => doc.getElementById("wv-bm-editdlg-panel");
        const field = () => panel().querySelector("textarea");
        /** @type {string[]} */ let calls = [];
        const open = async (ann) => {
            calls = [];
            const entry = { id: "wv-lock", type: "item", libraryID: ann.libraryID, itemKey: ann.key, label: "a name" };
            await wv._bmShowBookmarkEditor(win, entry, {
                rename: async (t) => { calls.push("rename " + t); entry.label = t; }, resetName: async () => {}, setUrl: async () => {}, setComment: async () => { calls.push("comment"); }, reRender: () => {},
            });
            assert.isOk(await wvT.waitFor(() => panel() && panel().state === "open", 5000, 20), "fixture: the window");
            const f = field();
            return [f.readOnly, f.disabled, f.value, f.placeholder, f.title];
        };

        it("another member's: read, selected and copied, not typed in; the bookmark's own name can still be changed", async () => {
            assert.deepEqual(await open(G.theirs), [true, false, "a comment of Wvada's", "Read-only", WHY]);
            const f = field();
            f.focus();
            f.select();
            assert.deepEqual([f.selectionStart, f.selectionEnd], [0, f.value.length], "selected");
            const name = panel().querySelector("input");
            assert.isFalse(name.readOnly);
            assert.notEqual(win.getComputedStyle(f).color, win.getComputedStyle(name).color, "greyed");
            name.value = "a new name";
            panel().querySelector(".wv-bm-editdlg-btn-primary").click();
            assert.isOk(await wvT.waitFor(() => !panel(), 5000, 20), "saved and closed");
            assert.deepEqual([calls, toast("comment"), G.theirs.annotationComment], [["rename a new name"], null, "a comment of Wvada's"]);
        });
        it("another member's without a comment: Zotero's own word", async () => { assert.deepEqual(await open(G.bare), [true, false, "", "Read-only", WHY]); });
        it("the user's own: as before", async () => { assert.deepEqual(await open(G.mine), [false, false, "a comment of mine", "", ""]); });
        it("in a group the user only reads", async () => { assert.deepEqual(await open(R.mine), [true, false, "a comment of mine", "Read-only", WHY]); });
    });
});
