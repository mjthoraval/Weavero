/* global describe, it, before, after, assert, Zotero, wvT */

// Two findings of the GUI campaign S04 (2026-12-20, Zotero 10.0.11, dev.27), on a bookmark's right-click menu
// (_bmRowContextMenu: the ▾ dropdown, the Bookmarks section, a pin on the collections pane's row 1):
// - G-20261220-17: "New Folder…" chosen on a bookmark of the Bookmarks Toolbar made the folder at the root of
//   the bookmarks, not beside the bookmark (Firefox makes it where the right-clicked bookmark is). Rule: the new
//   folder goes into the right-clicked bookmark's own folder, right after it.
// - G-20261220-18: the entries without an icon (Go to / Show Only / Show All Sections, Pin to Toolbar, Remove from
//   Toolbar) started ~23 px left of the entries with one. Rule: in a menu where an entry has an icon, every
//   label starts in one column.
// Fixtures: a collection in My Library and three bookmarks of it in the store, which holds only this spec's
// entries while it runs and is put back after.

describe("Weavero — a bookmark's right-click menu: New Folder beside it, labels in one column", function () {
    this.timeout(120000);
    const P = "WVGF ";
    let wv, win, doc, A = null, savedTree = null;
    const L = () => Zotero.Libraries.userLibraryID;
    const menuEl = () => doc.getElementById("wv-bm-row-menu");
    const closeMenu = () => { try { const m = menuEl(); if (m && m.state !== "closed") m.hidePopup(); } catch (e) {} };
    const openRowMenu = async (bm) => {
        closeMenu();
        await wv._bmRowContextMenu(win, bm, 40, 40);
        const m = await wvT.waitFor(() => { const x = menuEl(); return x && x.state === "open" ? x : null; }, 8000, 50);
        assert.ok(m, "the bookmark's menu opens");
        return m;
    };
    const command = (mi) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, false, false, false, 0, null, 0);
        mi.dispatchEvent(ev);
    };
    const node = (id) => ({ id, type: "collection", libraryID: L(), collectionKey: A.key, label: P + id, created: new Date().toISOString() });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_bmInit", "_bmRowContextMenu", "_bmPersistSilent", "_bmPromptName", "_bmFlatten", "_bmLocate"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        A = new Zotero.Collection({ libraryID: L(), name: P + "Alpha" });
        await A.saveTx();
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length,
            { id: "wvgf-tb", type: "folder", name: P + "Toolbar", expanded: true, created: new Date().toISOString(), toolbar: true,
                children: [node("wvgf-pin")] },
            { id: "wvgf-f", type: "folder", name: P + "Folder", expanded: true, created: new Date().toISOString(),
                children: [node("wvgf-in"), node("wvgf-in2")] },
            node("wvgf-root"),
            // A section's entry outside the toolbar: Go to / Show Only / Show All Sections and Pin to Toolbar.
            { id: "wvgf-sec", type: "library", libraryID: L(), jump: "lib", label: P + "Section", created: new Date().toISOString() });
        await wv._bmPersistSilent();
    });

    after(async function () {
        closeMenu();
        try { delete wv._bmPromptName; } catch (e) {}
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { if (A) await A.eraseTx(); } catch (e) {}
    });

    /** "New Folder…" on `bm`'s menu, named `name` (the prompt answered here). */
    const newFolderFrom = async (bmId, name) => {
        const bm = wv._bmFlatten().find((b) => b.id === bmId);
        assert.ok(bm, "fixture: bookmark " + bmId);
        const m = await openRowMenu(bm);
        const label = wvT.lib().wvStr("weavero-menu-bm-new-folder");
        const mi = [...m.querySelectorAll(":scope > menuitem")].find((x) => x.getAttribute("label") === label);
        assert.ok(mi, "New Folder… on the menu");
        wv._bmPromptName = () => name;
        try { command(mi); }
        finally { closeMenu(); }
        const made = await wvT.waitFor(() => { const loc = findFolder(name); return loc || null; }, 5000, 50);
        delete wv._bmPromptName;
        assert.ok(made, "the folder is made: " + name);
        return made;
    };
    /** The folder named `name`: its parent's id ("" at the root) and its place there. */
    const findFolder = (name) => {
        const walk = (arr, parent) => {
            for (let i = 0; i < arr.length; i++) {
                const n = arr[i];
                if (n && n.type === "folder" && n.name === name) return { parent, siblings: arr.map((x) => x.id), index: i };
                if (n && n.type === "folder" && Array.isArray(n.children)) { const r = walk(n.children, n.id); if (r) return r; }
            }
            return null;
        };
        return walk(wv._bmDoc.bookmarks, "");
    };

    it("New Folder… on a bookmark of the Bookmarks Toolbar: the folder in the toolbar, right after it", async function () {
        const r = await newFolderFrom("wvgf-pin", P + "made on the toolbar");
        assert.equal(r.parent, "wvgf-tb", "in the Bookmarks Toolbar folder: " + JSON.stringify(r));
        assert.equal(r.siblings[r.index - 1], "wvgf-pin", "right after the bookmark: " + JSON.stringify(r));
    });

    it("New Folder… on a bookmark inside a folder: the folder there, right after it", async function () {
        const r = await newFolderFrom("wvgf-in", P + "made in a folder");
        assert.equal(r.parent, "wvgf-f", "in the bookmark's folder: " + JSON.stringify(r));
        assert.equal(r.siblings[r.index - 1], "wvgf-in", "right after the bookmark: " + JSON.stringify(r));
    });

    it("Delete, a bookmark put before it while its menu is open: the one of the menu goes, the others stay", async function () {
        const list = wv._bmDoc.bookmarks.find((b) => b.id === "wvgf-f").children, ids = () => wv._bmDoc.bookmarks.find((b) => b.id === "wvgf-f").children.map((b) => b.id);
        const was = ids(), kept = list.slice();
        list.splice(1, 0, node("wvgf-doomed"));
        try {
            const m = await openRowMenu(wv._bmFlatten().find((b) => b.id === "wvgf-doomed"));
            list.splice(0, 0, node("wvgf-first"));
            const label = wvT.lib().wvStr("weavero-menu-bm-delete");
            const mi = [...m.querySelectorAll(":scope > menuitem")].find((x) => x.getAttribute("label") === label);
            assert.ok(mi, "Delete on the menu");
            command(mi);
            closeMenu();
            assert.ok(await wvT.waitFor(() => !ids().includes("wvgf-doomed"), 5000, 50), "the one of the menu is gone");
            assert.deepEqual(ids(), ["wvgf-first", ...was], "and no other");
        }
        finally {
            closeMenu();
            wv._bmDoc.bookmarks.find((b) => b.id === "wvgf-f").children = kept;
            await wv._bmPersistSilent();
        }
    });

    it("in a menu with icons, every entry's label starts in one column (a pin's menu, a bookmark's, a section's)", async function () {
        if (Zotero.isMac) this.skip();   // platform: macOS draws no menu icons (Zotero's macOS-hide-menu-icons)
        for (const id of ["wvgf-pin", "wvgf-root", "wvgf-sec"]) {
            const m = await openRowMenu(wv._bmFlatten().find((b) => b.id === id));
            try {
                const rows = [...m.children].filter((x) => (x.localName === "menuitem" || x.localName === "menu") && !x.hidden)
                    .map((x) => {
                        const lab = x.querySelector(".menu-iconic-text, .menu-text, label");
                        return { label: x.getAttribute("label"), left: lab ? Math.round(lab.getBoundingClientRect().left) : null, iconic: x.classList.contains("menuitem-iconic") || x.classList.contains("menu-iconic") };
                    });
                assert.isAbove(rows.length, 2, "fixture: the menu has entries: " + JSON.stringify(rows));
                assert.isTrue(rows.some((r) => r.iconic), "fixture: some entry has an icon");
                const lefts = new Set(rows.map((r) => r.left));
                assert.equal(lefts.size, 1, id + ": the labels' left edges " + JSON.stringify(rows));
            }
            finally { closeMenu(); }
        }
    });

    // The first fix of G-20261220-18 gave those entries the iconic class: Zotero 11 then drew the empty <img>'s
    // border, a square like an unticked checkbox (seen by the review of the shots, 2026-12-22).
    it("an entry without an icon draws nothing in the icon's room (a pin's menu, a bookmark's, a section's)", async function () {
        if (Zotero.isMac) this.skip();   // platform: macOS menus are native
        for (const id of ["wvgf-pin", "wvgf-root", "wvgf-sec"]) {
            const m = await openRowMenu(wv._bmFlatten().find((b) => b.id === id));
            try {
                const rows = [...m.children].filter((x) => (x.localName === "menuitem" || x.localName === "menu") && !x.hidden).map((x) => {
                    const im = x.querySelector(":scope > .menu-icon"), cs = im && win.getComputedStyle(im);
                    return {
                        label: x.getAttribute("label"), image: x.hasAttribute("image"), tag: im && im.localName,
                        width: im ? Math.round(im.getBoundingClientRect().width) : 0,
                        painted: !!cs && cs.display !== "none" && cs.visibility === "visible",
                        source: !!im && (im.hasAttribute("srcset") || im.hasAttribute("src") || cs.content !== "normal"),
                    };
                });
                const bare = rows.filter((r) => !r.image);
                assert.isAtLeast(bare.length, id === "wvgf-sec" ? 4 : 1, id + ", fixture: entries without an icon " + JSON.stringify(rows));
                assert.isTrue(rows.filter((r) => r.image).every((r) => r.painted && r.source), id + ": the icons are drawn " + JSON.stringify(rows));
                assert.isTrue(bare.every((r) => r.width === 16), id + ": the icon's room is kept " + JSON.stringify(bare));
                // An HTML img without a source draws a border; a XUL image (Zotero 10) without one draws nothing.
                assert.deepEqual(bare.filter((r) => r.tag === "img" && r.painted && !r.source), [], id + ": an empty square");
            }
            finally { closeMenu(); }
        }
    });

    // A section's own entries end with a separator, and the menu added its own right after it: two lines with
    // nothing between them (seen on the shots of the first cut, 2026-12-22).
    it("no separator at either end of the menu, nor two in a row (a pin's menu, a bookmark's, a section's)", async function () {
        for (const id of ["wvgf-pin", "wvgf-root", "wvgf-sec"]) {
            const m = await openRowMenu(wv._bmFlatten().find((b) => b.id === id));
            try {
                const kinds = [...m.children].filter((x) => !x.hidden).map((x) => (x.localName === "menuseparator" ? "--" : x.getAttribute("label")));
                assert.include(kinds, "--", id + ", fixture: the menu has a separator " + JSON.stringify(kinds));
                const bad = kinds.filter((k, i) => k === "--" && (i === 0 || i === kinds.length - 1 || kinds[i - 1] === "--"));
                assert.deepEqual(bad, [], id + ": " + JSON.stringify(kinds));
            }
            finally { closeMenu(); }
        }
    });
});
