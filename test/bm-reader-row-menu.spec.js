/* global describe, it, before, after, afterEach, assert, Zotero, Services, Components, wvT */

// The right-click menu of a folder and of a bookmark in the reader's Bookmarks pane: found by hand 2026-12-25 on
// 1.4.0-dev.27, Escape left it open once a row was selected (repaired since: "a menu open over the list has the keys", in
// _wvReaderBmHandleKey), and a folder's had "New Subfolder…" twice. A real right click, real keys.

describe("Weavero — the right-click menu of a row of the reader's Bookmarks", function () {
    this.timeout(90000);
    let wv, win, att, reader, idoc, iwin, folder, bm, sortWas;
    const PREF = "weavero.readerBmSort.local";
    const list = () => idoc.getElementById("wv-bm-reader-ctxmenu");
    const labels = () => Array.from(list().querySelectorAll(":scope > .wv-ctx-item")).map((m) => m.textContent.trim());
    const row = (id) => idoc.querySelector(".wv-bm-reader-row[data-wv-bm-id='" + id + "']");
    const page = () => Components.utils.unwaiveXrays(Components.utils.waiveXrays(reader._internalReader)._primaryView._iframeWindow);
    async function rightClick(el) {
        const b = el.getBoundingClientRect(), x = b.left + Math.min(40, b.width / 2), y = b.top + b.height / 2, u = iwin.windowUtils;
        for (const t of ["mousedown", "mouseup", "contextmenu"]) {
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 2, 1, 0);
            else iwin.synthesizeMouseEvent(t, x, y, { button: 2, clickCount: 1 });
        }
        assert.isOk(await wvT.waitFor(list, 3000, 20), "a right click opens the menu");
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvReaderShowBmContextMenu", "_bmReaderAddFolder", "_bmReaderAdd", "_bmPromptName"]) wvT.method(m);
        win = Zotero.getMainWindow();
        sortWas = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, "manual");
        att = await wvT.createTestPDFItem("wv-row-menu");
        reader = await wvT.openReaderTab(att.id);
        iwin = reader._iframeWindow; idoc = iwin.document;
        assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 0); } catch (e) { return false; } }, 30000, 100), "fixture: the page");
        await wv._bmReaderAddFolder(att.libraryID, att.key, "local", "WV-TEST folder");
        bm = await wv._bmReaderAdd(att.libraryID, att.key, { type: "page", viewType: "pdf", location: { pageIndex: 0 }, position: { pageIndex: 0 }, pageLabel: "1", label: "WV-TEST page" }, { allowDuplicate: true });
        folder = wv._bmReaderDoc(att.libraryID, att.key).local.find((e) => e.type === "folder");
        assert.isOk(folder && bm, "fixture: a folder and a bookmark");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        const tab = await wvT.waitFor(() => idoc.querySelector("#sidebarContainer .sidebar-toolbar .wv-bm-reader-tab"), 20000, 50);
        assert.isOk(tab, "fixture: the Bookmarks tab");
        tab.click();
        wv._wvReaderRenderBmList(reader, idoc);
        assert.isOk(await wvT.waitFor(() => row(folder.id) && row(bm.id) && row(bm.id).getBoundingClientRect().width > 0, 8000, 50), "fixture: the rows in sight");
        await wvT.sleep(1000); // fixed-wait: the pane's own reads, which draw the list again
        win.focus(); iwin.focus();
    });
    afterEach(function () { wv._wvCloseReaderBmContextMenu(idoc); });
    after(async function () {
        try { await wv._bmReaderRemove(att.libraryID, att.key, bm.id); await wv._bmReaderRemove(att.libraryID, att.key, folder.id); } catch (e) {}
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
        wvT.pointerAway(win);   // left where the last press was: a row keeps its hover, or opens under it, in the specs after
        if (sortWas === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, sortWas);
    });

    for (const what of ["folder", "bookmark"]) {
        const id = () => (what === "folder" ? folder.id : bm.id);
        it("a " + what + "'s: Escape closes it, the focus where the right click left it", async function () {
            await rightClick(row(id()));
            wvT.realKey(iwin, "Escape");
            assert.isNull(list(), "closed");
            assert.isOk(row(id()), "the row still there");
        });
        it("a " + what + "'s: Escape closes it, the focus in the page", async function () {
            await rightClick(row(id()));
            page().focus();
            wvT.realKey(page(), "Escape");
            assert.isNull(list(), "closed");
        });
    }

    // What was seen by hand: with a row selected, the list's own Escape (the focus stays in the pane) took the key first.
    for (const what of ["folder", "bookmark"]) {
        it("a " + what + "'s, a bookmark selected by a click: Escape closes it, and the selection stays", async function () {
            wvT.realClick(iwin, row(bm.id));
            const selected = () => { const r = row(bm.id); return r && r.classList.contains("wv-bm-reader-active"); };
            assert.isOk(await wvT.waitFor(selected, 3000, 20), "fixture: selected");
            row(bm.id).focus();
            assert.strictEqual(idoc.activeElement, row(bm.id), "fixture: the focus on it");
            await rightClick(row(what === "folder" ? folder.id : bm.id));
            wvT.realKey(iwin, "Escape");
            assert.isNull(list(), "closed");
            assert.isOk(selected(), "still selected");
        });
    }

    it("a folder's has one New Subfolder…, which makes a folder in it; no line is there twice", async function () {
        await rightClick(row(folder.id));
        const all = labels();
        assert.deepEqual(all.filter((l) => l === "New Subfolder…"), ["New Subfolder…"], all.join(" | "));
        assert.deepEqual(all, [...new Set(all)], all.join(" | "));
        assert.notInclude(all, "New Folder…");
        const own = Object.prototype.hasOwnProperty.call(wv, "_bmPromptName"), was = wv._bmPromptName, asked = [];
        wv._bmPromptName = (_w, title) => { asked.push(title); return "WV-TEST inner"; };
        try {
            wvT.realClick(iwin, Array.from(list().querySelectorAll(":scope > .wv-ctx-item")).find((m) => m.textContent.trim() === "New Subfolder…"));
            assert.isOk(await wvT.waitFor(() => (folder.children || []).some((c) => c.type === "folder" && c.name === "WV-TEST inner"), 5000, 20), "in the folder");
        }
        finally { if (own) wv._bmPromptName = was; else delete wv._bmPromptName; }
        assert.deepEqual(asked, ["New Subfolder"], "the question's title");
    });

    it("a bookmark's has one New Folder… and no New Subfolder…", async function () {
        await rightClick(row(bm.id));
        const all = labels();
        assert.lengthOf(all.filter((l) => l === "New Folder…"), 1, all.join(" | "));
        assert.notInclude(all, "New Subfolder…");
    });

    // Review of 27 Dec 2026, I4: with both lists shown the library's rows had the document's menu, without Open or Delete,
    // and a folder made there went into the document.
    describe("the library's list beside the document's", function () {
        const SCOPE = "weavero.readerBmScope", SHOW = "weavero.showLibraryBookmarksInReader", SORT = "weavero.readerBmSort.library", was = {};
        const LIBF = { id: "wv-TestRmF", type: "folder", name: "WV-TEST lib folder", expanded: true, children: [] };
        const LIBB = { id: "wv-TestRmB", type: "url", url: "https://example.org/wv-test-row-menu", label: "WV-TEST lib link", created: "2026-01-01T10:00:00.000Z" };
        let storeWas;
        const heading = (grp) => idoc.querySelector(".wv-bm-grp-" + grp + " .wv-bm-reader-grouphead .wv-bm-gh-title");
        const names = (nodes) => nodes.map((n) => n.name || n.label);
        const inDocument = () => { const d = wv._bmReaderDoc(att.libraryID, att.key); return [names(d.local), names(d.global)]; };
        async function show(scope) {
            Zotero.Prefs.set(SCOPE, scope);
            wv._wvReaderRenderBmList(reader, idoc);
            assert.isOk(await wvT.waitFor(() => row(LIBB.id) && row(LIBB.id).getBoundingClientRect().width > 0, 5000, 20), "fixture: the library's rows, " + scope);
        }
        async function menuOf(el) { await rightClick(el); const all = labels(); wv._wvCloseReaderBmContextMenu(idoc); return all; }

        before(async function () {
            for (const p of [SCOPE, SHOW, SORT]) was[p] = Services.prefs.prefHasUserValue("extensions.zotero." + p) ? Zotero.Prefs.get(p) : undefined;
            Zotero.Prefs.set(SHOW, true);
            Zotero.Prefs.set(SORT, "manual");
            await wv._bmInit();
            storeWas = wv._bmDoc.bookmarks;
            wv._bmDoc.bookmarks = [LIBF, LIBB];
        });
        after(async function () {
            if (storeWas) { wv._bmDoc.bookmarks = storeWas; await wv._bmPersistSilent(); }
            try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
            for (const p of Object.keys(was)) { if (was[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, was[p]); }
            wv._wvReaderRenderBmList(reader, idoc);
        });

        it("a library folder, a library bookmark and the library's heading: the menus they have with the library alone", async function () {
            const read = async () => ({ folder: await menuOf(row(LIBF.id)), bookmark: await menuOf(row(LIBB.id)), heading: await menuOf(heading("library")) });
            await show("library");
            const alone = await read();
            assert.includeMembers(alone.bookmark, ["Open", "Delete Bookmark"], "fixture");
            await show("both");
            assert.deepEqual(await read(), alone);
        });

        it("New Folder… there makes it in the library, on the document's list in the document", async function () {
            const own = Object.prototype.hasOwnProperty.call(wv, "_bmPromptName"), ask = wv._bmPromptName, before = inDocument();
            const make = async (el, name) => {
                wv._bmPromptName = () => name;
                await rightClick(el);
                wvT.realClick(iwin, Array.from(list().querySelectorAll(":scope > .wv-ctx-item")).find((m) => m.textContent.trim() === "New Folder…"));
                await wvT.waitFor(() => names(wv._bmDoc.bookmarks).concat(...inDocument()).includes(name), 5000, 20);
            };
            await show("both");
            try {
                await make(heading("library"), "WV-TEST made in library");
                assert.deepEqual([names(wv._bmDoc.bookmarks).includes("WV-TEST made in library"), inDocument()], [true, before]);
                await show("both");
                await make(heading("local"), "WV-TEST made in document");
                assert.deepEqual([names(wv._bmDoc.bookmarks).includes("WV-TEST made in document"), inDocument()[0].includes("WV-TEST made in document")], [false, true]);
            }
            finally {
                if (own) wv._bmPromptName = ask; else delete wv._bmPromptName;
                for (const f of wv._bmReaderDoc(att.libraryID, att.key).local.filter((n) => String(n.name).startsWith("WV-TEST made"))) await wv._bmReaderRemove(att.libraryID, att.key, f.id);
            }
        });

        // The same review, 12271831-1 M1 and M2.
        it("a web link has Open and no Show in Library, in the library's list and under Elsewhere", async function () {
            const link = await wv._bmReaderAdd(att.libraryID, att.key, { type: "url", url: "https://example.org/wv-test-row-menu-else", label: "WV-TEST else link" }, { allowDuplicate: true });
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvNavigateReaderBookmark"), go = wv._wvNavigateReaderBookmark, opened = [];
            wv._wvNavigateReaderBookmark = (_r, b) => { opened.push(b.url); };
            try {
                await show("both");
                assert.isOk(await wvT.waitFor(() => row(link.id), 5000, 20), "fixture: the link's row");
                const seen = [await menuOf(row(LIBB.id)), await menuOf(row(link.id))].map((all) => ["Open", "Show in Library"].map((l) => all.filter((x) => x === l).length));
                assert.deepEqual(seen, [[1, 0], [1, 0]]);
                await rightClick(row(link.id));
                wvT.realClick(iwin, Array.from(list().querySelectorAll(":scope > .wv-ctx-item")).find((m) => m.textContent.trim() === "Open"));
                assert.deepEqual(opened, [link.url]);
            }
            finally {
                if (own) wv._wvNavigateReaderBookmark = go; else delete wv._wvNavigateReaderBookmark;
                await wv._bmReaderRemove(att.libraryID, att.key, link.id);
            }
        });

        it("Delete Folder in the document counts what is in its subfolders", async function () {
            const id = await wv._bmReaderAddFolder(att.libraryID, att.key, "local", "WV-TEST outer");
            const outer = wv._bmReaderDoc(att.libraryID, att.key).local.find((n) => n.id === id);
            outer.children = [{ id: "wv-TestRmI", type: "folder", name: "WV-TEST deep", children: ["1", "2", "3"].map((n) => ({ id: "wv-TestRmI" + n, type: "url", url: "https://example.org/" + n, label: n })) }];
            const want = wv._bmCountDescendants(outer), was = Services.prompt, asked = [];
            assert.isAbove(want, 1, "fixture");
            try {
                await show("both");
                await rightClick(row(id));
                Services.prompt = /** @type {any} */ ({ confirm: (_w, _t, text) => { asked.push(text); return false; } });
                wvT.realClick(iwin, Array.from(list().querySelectorAll(":scope > .wv-ctx-item")).find((m) => m.textContent.trim().startsWith("Delete Folder")));
            }
            finally { Services.prompt = was; }
            await wv._bmReaderRemove(att.libraryID, att.key, id);
            assert.lengthOf(asked, 1, "asked");
            assert.match(asked[0], new RegExp("\\b" + want + "\\b"));
        });

        it("the document's own rows keep the document's menu", async function () {
            await show("both");
            const both = [await menuOf(row(folder.id)), await menuOf(row(bm.id))];
            Zotero.Prefs.set(SCOPE, "document");
            wv._wvReaderRenderBmList(reader, idoc);
            assert.deepEqual(both, [await menuOf(row(folder.id)), await menuOf(row(bm.id))]);
        });
    });
});
