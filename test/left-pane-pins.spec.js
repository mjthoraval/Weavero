/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The left pane's row 1, layout D: the Bookmarks Toolbar (MJT 2026-12-07; plan work/left-pane-toolbar-D-plan-2026-12-07.md
// §6 "Pins" and §12, DEC-21). Firefox's model (Q2 "Toolbar folder (Recommended)"), then the design of ~14:50-15:00:
// - the pins are the bookmarks of ONE folder of the bookmarks store, "Bookmarks Toolbar", marked `toolbar: true`, at the
//   top of the list; every user write through `_bmPersist` (undoable); shown in every bookmarks surface;
// - Q1 "A: default pins": the three jumps (My Library, Group Libraries, Feeds) are DEFAULT ENTRIES of that folder, seeded
//   ONCE per profile (a silent write, no undo step, never again after the user removes one); same look, click and
//   right-click menu as the user's pins, plus Remove from Toolbar, reordered among them;
// - Q2: "Restore Default Bookmarks" on row 1's menu puts back only the MISSING defaults (the other pins untouched), one
//   undo step; Ctrl+Z right after a removal restores it;
// - Q3 W1 + "Folds only (Recommended)" (~15:00): Alt+click on a COLLECTION pin = Zotero's own folds only -- every other
//   library and section collapsed, the pin's parents opened, its sibling collections (and its parents' siblings)
//   collapsed, still rows; Alt+click again puts the folds back as they were; nothing hidden. The defaults keep their
//   section Show Only (test/left-pane-toolbar.spec.js);
// - "Pin to Toolbar" on a bookmark's menu and a drop onto row 1 pin; a drop of a pin onto a pin moves it before that one;
// - each pin an icon-only 28-px button, its title in the tooltip, in the folder's order; at the narrowest pane the pins
//   that do not fit leave row 1 from the END and head the ▾ dropdown.
// FAILS before the defaults are pins (no `_wvTbPinSeed`, no `jump` entries, no Restore Default Bookmarks).
//
// Fixtures: collections Alpha (child Alpha kid) and Beta (child Beta kid) in My Library, a feed, a group with a made-up
// id; the runner's bookmarks.json holds only this spec's entries while it runs and is put back after, with the seeding
// mark; prefs, folds and the pane's width as found.

describe("Weavero — the left pane's row 1 (layout D): the Bookmarks Toolbar, its default and user pins", function () {
    this.timeout(180000);
    const FT_PREF = "weavero.leftTabFeeds";
    const LAYOUT = "weavero.bookmarksLayout";
    const SEEDED = "weavero.bmToolbar.seeded";
    const GF_PREF = "weavero.groupLibrariesCollapsed";
    const B = Services.prefs.getBranch("extensions.zotero.");
    const LIB = () => Zotero.Libraries.userLibraryID;
    const NAMES = { lib: "pane.collections.library", groups: "pane.collections.groupLibraries", feeds: "pane.collections.feedLibraries" };
    let wv, win, doc, lib, cv, scopeL, feed = null, group = null;
    let ftHad, layoutHad, seededHad, gfHad, savedTree = null, stateFound = null, foldsFound = null, widthFound = null;
    const colls = {};
    const bms = [];

    const prefRead = (name) => B.prefHasUserValue(name) ? Zotero.Prefs.get(name) : undefined;
    const prefPut = (name, v) => { try { if (v === undefined) Zotero.Prefs.clear(name); else Zotero.Prefs.set(name, v); } catch (e) {} };
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const lbar = () => colPane().querySelector(":scope > .wv-lt-bar");
    const pinBox = () => lbar().querySelector(":scope > .wv-lt-pins");
    const pins = () => Array.from(lbar().querySelectorAll(".wv-lt-pins > .wv-lt-pin"));
    const pinOf = (id) => pins().find(p => p.getAttribute("data-wv-bm-id") === id) || null;
    const defPin = (s) => pins().find(p => p.getAttribute("data-wv-lt-jump") === s) || null;
    const bmBtn = () => lbar().querySelector(":scope > .wv-bm-tb-button");
    const R = (el) => el.getBoundingClientRect();
    const shown = (el) => !!el && win.getComputedStyle(el).display !== "none" && R(el).width > 0;
    const frame = () => new Promise(res => win.requestAnimationFrame(res)).then(() => wvT.sleep(60));
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const folder = () => wv._wvTbPinFolder(false);
    const pinnedIDs = () => { const f = folder(); return f ? f.children.map(c => c.id) : []; };
    const jumpsIn = () => { const f = folder(); return f ? f.children.filter(c => c.jump).map(c => c.jump) : []; };
    const defOf = (s) => wv._bmFlatten().find(b => b.jump === s) || null;
    const idx = (id) => { const i = cv._rowMap ? cv._rowMap[id] : undefined; return typeof i === "number" ? i : -1; };
    const isOpen = (id) => { const i = idx(id); return i >= 0 && !!cv.isContainerOpen(i); };
    const openSet = () => { const out = []; for (let i = 0; i < cv.rowCount; i++) { if (cv.isContainer(i) && cv.isContainerOpen(i)) out.push(cv.getRow(i).id); } return out.sort(); };
    const gFolded = () => { const h = wv._wvGfHeaderIndex(cv); return h >= 0 && wv._wvGfBlockEnd(cv, h) === h + 1; };
    const focusedID = () => { try { const r = cv.getRow(cv.selection.focused); return r ? r.id : null; } catch (e) { return null; } };
    const command = (b, alt) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, !!alt, false, false, 0, null, 0);
        b.dispatchEvent(ev);
    };
    const toMyLibrary = async () => {
        // fixed-wait: a cap on Zotero's selectWait (it can wait for a select event that never comes), not a wait.
        if (focusedID() !== "L" + LIB()) await Promise.race([cv.selectLibrary(LIB()), wvT.sleep(4000)]);
        await settle(() => focusedID() === "L" + LIB(), "fixture: My Library selected");
    };
    /** Row `id` opened (it is visible). */
    const openRow = async (id) => {
        const i = idx(id);
        assert.isAtLeast(i, 0, "fixture: row " + id + " in the tree");
        if (!cv.isContainerOpen(i)) await cv.toggleOpenState(i);
        await settle(() => isOpen(id), "fixture: " + id + " open");
    };
    /** A drop on `target` carrying `data` ({ type: value }), as a drag from the ▾ dropdown, the section or Zotero's tree. */
    const drop = (target, data) => {
        const dt = new win.DataTransfer();
        for (const [k, v] of Object.entries(data)) dt.setData(k, v);
        const r = R(target);
        const at = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 4, clientY: r.top + r.height / 2 };
        target.dispatchEvent(new win.DragEvent("dragover", at));
        target.dispatchEvent(new win.DragEvent("drop", at));
    };
    /** A bookmark of collection `c`, made in the store without an undo step. */
    const bmOf = (c, label) => ({ id: "wv-pins-" + Zotero.Utilities.randomString(6), type: "collection", libraryID: c.libraryID,
        collectionKey: c.key, label: label || c.name, created: new Date().toISOString() });
    const openMenu = async (id, open) => {
        let menu = null;
        await open();
        await settle(() => (menu = doc.getElementById(id)) && menu.state === "open" && menu, id + " open");
        return menu;
    };
    const labels = (menu) => [...menu.querySelectorAll("menuitem")].map(mi => mi.getAttribute("label"));
    const showInLib = () => /** @type {any} */ (Zotero).ftl.formatValueSync("general-show-in-library");
    const closeMenus = () => {
        for (const id of ["wv-bm-row-menu", "wv-lt-menu"]) { try { const m = doc.getElementById(id); if (m && m.state !== "closed") m.hidePopup(); } catch (e) {} }
    };

    before(async function () {
        bms.length = 0;   // a rerun alone runs this again: the first pass's are erased
        this.timeout(180000);
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTbPinFolder", "_wvTbPinSeed", "_wvTbPinAdd", "_wvTbPinRemove", "_wvTbPinIsPinned", "_wvTbPinRestoreDefaults", "_wvTbPinFolds",
            "_bmRowContextMenu", "_bmActivateBookmark", "_bmNormalize", "_bmPersistSilent", "_bmInit", "_bmFlatten", "_bmRemove",
            "_openBookmarksPopup", "_bmHidePopup", "_wvBmUndoScope", "_wvUndo", "_wvUndoClear", "_wvUndoPeek", "_wvBmpCapture",
            "_wvBmpRestore", "_wvBmSecToggle", "_wvLtMenuOpen", "_wvGfHeaderIndex", "_wvGfBlockEnd", "_wvGfSetFolded", "_wvLjShowAll"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        lib = wvT.lib();
        ftHad = prefRead(FT_PREF); layoutHad = prefRead(LAYOUT); seededHad = prefRead(SEEDED); gfHad = prefRead(GF_PREF);
        Zotero.Prefs.set(LAYOUT, "button");
        Zotero.Prefs.set(FT_PREF, false);
        await settle(() => colPane().getAttribute("data-wv-bm-layout") === "button" && lbar() && lbar().hasAttribute("data-wv-lt-jumps"),
            "fixture: the layout \"Button and Section\", the Feeds tab off: row 1 in layout D");
        cv = win.ZoteroPane.collectionsView;
        const mk = async (name, parentKey) => {
            const c = /** @type {any} */ (new Zotero.Collection());
            c.name = name;
            c.libraryID = LIB();
            if (parentKey) c.parentKey = parentKey;
            await c.saveTx({ skipSelect: true });
            return c;
        };
        colls.alpha = await mk("wv-pins Alpha");
        colls.alphaKid = await mk("wv-pins Alpha kid", colls.alpha.key);
        colls.beta = await mk("wv-pins Beta");
        colls.betaKid = await mk("wv-pins Beta kid", colls.beta.key);
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "wv-left-pane-pins"; feed.description = "";
        feed.url = "https://wv-left-pane-pins.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60; feed.cleanupReadAfter = 60; feed.cleanupUnreadAfter = 90;
        // Checked just now: the scheduler leaves it alone (feed-erase-refresh.spec.js).
        feed._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await feed.saveTx({ skipSelect: true });
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        group.id = Zotero.Utilities.rand(100000, 1000000); group.name = "wv-pins-group"; group.description = "";
        group.editable = true; group.filesEditable = true; group.version = Zotero.Utilities.rand(1000, 10000); group.archived = false;
        await group.saveTx();
        await settle(() => idx("F1") >= 0 && idx("HG") >= 0, "fixture: the Feeds and Group Libraries sections in the tree");
        // The folds and the pane's width as found, put back in after(): the next spec's fixture reads the tree.
        foldsFound = { feeds: isOpen("F1"), groupsFolded: gFolded() };
        widthFound = colPane().style.width;
        // Room for the three defaults and one user pin on row 1 (the runner's pane is narrower by default;
        // the pane clamps the asked width at its own maximum).
        colPane().style.width = "400px";
        await frame();
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        // An empty store that was never seeded: the state of a profile before this version.
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length);
        for (const c of [colls.alpha, colls.beta]) {
            const bm = bmOf(c);
            wv._bmDoc.bookmarks.push(bm);
            bms.push(bm);
        }
        prefPut(SEEDED, undefined);
        await wv._bmPersistSilent();
        scopeL = wv._wvBmUndoScope("lib");
        wv._wvUndoClear(scopeL);
        stateFound = wv._wvBmpCapture(win) || null;
        wv._wvBmpRestore(win, null);
        await toMyLibrary();
    });

    after(async function () {
        this.timeout(60000);
        if (!wv || !win) return;
        try { wv._bmHidePopup(win); } catch (e) {}
        closeMenus();
        try { wv._wvBmpRestore(win, stateFound); } catch (e) {}
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(scopeL); } catch (e) {}
        try { if (widthFound !== null) colPane().style.width = widthFound; } catch (e) {}
        try {
            if (foldsFound) {
                if (gFolded() !== foldsFound.groupsFolded) await wv._wvGfSetFolded(cv, foldsFound.groupsFolded, false);
                if (idx("F1") >= 0 && isOpen("F1") !== foldsFound.feeds) await cv.toggleOpenState(idx("F1"));
                if (idx("L" + LIB()) >= 0 && !isOpen("L" + LIB())) await cv.toggleOpenState(idx("L" + LIB()));
            }
        }
        catch (e) {}
        try { await toMyLibrary(); } catch (e) {}
        for (const k of ["alphaKid", "betaKid", "alpha", "beta"]) { try { if (colls[k]) await colls[k].eraseTx(); } catch (e) {} }
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        try { if (group) await group.eraseTx(); } catch (e) {}
        prefPut(FT_PREF, ftHad); prefPut(LAYOUT, layoutHad); prefPut(SEEDED, seededHad); prefPut(GF_PREF, gfHad);
        try { wv._wvTbPinRefreshAll(); } catch (e) {}
    });

    it("the three defaults seeded once: a \"Bookmarks Toolbar\" folder at the top with My Library, Group Libraries, Feeds; a silent write; marked done", async () => {
        await wv._wvTbPinSeed();
        const f = folder();
        assert.ok(f, "the folder");
        assert.strictEqual(wv._bmDoc.bookmarks[0], f, "at the top of the list");
        assert.isTrue(f.toolbar === true, "marked toolbar");
        assert.equal(f.name, lib.wvStr("weavero-bm-toolbar-folder"), "named Bookmarks Toolbar");
        assert.deepEqual(jumpsIn(), ["lib", "groups", "feeds"], "the three defaults, in row 1's order");
        const [l, g, fd] = f.children;
        assert.equal(l.type, "library"); assert.equal(l.libraryID, LIB(), "My Library: the user library");
        assert.equal(g.type, "treerow"); assert.equal(g.rowID, "HG", "Group Libraries: its head row");
        assert.equal(fd.type, "treerow"); assert.equal(fd.rowID, "F1", "Feeds: its head row");
        for (const s of ["lib", "groups", "feeds"]) assert.equal(defOf(s).label, Zotero.getString(NAMES[s]), s + ": Zotero's own name");
        assert.isNull(wv._wvUndoPeek(scopeL).undo, "no undo step: the seeding is not the user's");
        assert.isTrue(Zotero.Prefs.get(SEEDED) === true, "the profile marked seeded");
        assert.equal(wv._bmFlatten().filter(b => bms.some(x => x.id === b.id)).length, 2, "the user's bookmarks kept, outside the folder");
        // Once: a second pass adds nothing.
        await wv._wvTbPinSeed();
        assert.lengthOf(folder().children, 3, "not seeded twice");
    });

    it("row 1 draws the folder: the defaults are pins with their section's icon, their title in the tooltip, after the divider and before ▾", async () => {
        await settle(() => pins().length === 3, "three pins on row 1 (" + pins().length + ")");
        assert.deepEqual(pins().map(p => p.getAttribute("data-wv-lt-jump")), ["lib", "groups", "feeds"], "in the folder's order");
        assert.ok(pinBox().classList.contains("wv-lt-jumps"), "the pins' box is the jumps' place on row 1");
        for (const s of ["lib", "groups", "feeds"]) {
            const p = defPin(s);
            assert.equal(p.getAttribute("data-wv-bm-id"), defOf(s).id, s + ": the pin is its bookmark");
            assert.isTrue(p.classList.contains("wv-lt-jump-" + s), s + ": the section's icon class");
            assert.equal(p.getAttribute("tooltiptext"), Zotero.getString(NAMES[s]), s + ": its title in the tooltip, as every pin");
            assert.isTrue(shown(p), s + ": shown");
            assert.approximately(R(p).width, 28, 0.5, s + ": 28 px");
            assert.isBelow(R(p).right, R(bmBtn()).left + 0.5, s + ": before ▾");
        }
        const div = lbar().querySelector(":scope > .wv-lt-div");
        assert.isAbove(R(defPin("lib")).left, R(div).right - 0.5, "after the divider");
    });

    it("a default pin's right-click: the bookmark's menu, with Show Only its section, Show All Sections and Remove from Toolbar", async () => {
        const p = defPin("feeds");
        const r = R(p);
        const menu = await openMenu("wv-bm-row-menu", async () => {
            p.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r.left + 4, clientY: r.top + 4, screenX: 10, screenY: 10 }));
        });
        try {
            assert.ok(menu.querySelector("#wv-lt-mi-jump-only"), "Show Only");
            assert.equal(menu.querySelector("#wv-lt-mi-jump-only").getAttribute("label"), lib.wvStr("weavero-lt-jump-menu-only", { section: Zotero.getString(NAMES.feeds) }));
            assert.ok(menu.querySelector("#wv-lt-mi-jump-all"), "Show All Sections");
            assert.ok(menu.querySelector("#wv-bm-mi-unpin"), "Remove from Toolbar");
            assert.isNull(menu.querySelector("#wv-bm-mi-pin"), "no Pin to Toolbar on a pin");
            // No Zotero "Show in Library" on a default: it repeats Go to <section> (with My Library's icon). MJT
            // 2026-12-07, citetab.9, "Drop Show in Library (Recommended)"; a user pin keeps it (next test).
            assert.notInclude(labels(menu), showInLib(), "no Show in Library on a default pin");
            assert.ok(menu.querySelector("#wv-lt-mi-jump-goto"), "Go to its section kept");
        }
        finally { closeMenus(); }
    });

    it("a user pin: Pin to Toolbar on the bookmark's menu adds it after the defaults; icon-only, 28 px, centred, its title in the tooltip; its click selects", async () => {
        const menu = await openMenu("wv-bm-row-menu", () => wv._bmRowContextMenu(win, bms[0], 10, 10));
        const mi = menu.querySelector("#wv-bm-mi-pin");
        assert.ok(mi, "Pin to Toolbar");
        assert.include(labels(menu), showInLib(), "a bookmark not a default keeps Zotero's Show in Library");
        assert.isNull(menu.querySelector("#wv-bm-mi-unpin"), "no Remove from Toolbar on a bookmark not pinned");
        assert.equal(mi.getAttribute("label"), lib.wvStr("weavero-bm-pin-to-toolbar"), "its words");
        command(mi);
        closeMenus();
        await settle(() => wv._wvTbPinIsPinned(bms[0].id), "pinned");
        assert.deepEqual(pinnedIDs(), [defOf("lib").id, defOf("groups").id, defOf("feeds").id, bms[0].id], "at the end, after the defaults");
        assert.equal(wv._bmFlatten().filter(b => b.id === bms[0].id).length, 1, "moved, not copied");
        await settle(() => pinOf(bms[0].id), "its pin on row 1");
        const p = pinOf(bms[0].id);
        assert.isTrue(shown(p), "shown");
        assert.approximately(R(p).width, 28, 0.5, "28 px wide");
        assert.equal(p.getAttribute("tooltiptext"), colls.alpha.name, "the title in the tooltip");
        assert.isAbove(R(p).left, R(defPin("feeds")).right - 0.5, "after the defaults");
        const icon = p.querySelector(".toolbarbutton-icon");
        const dx = (R(icon).left + R(icon).width / 2) - (R(p).left + R(p).width / 2);
        const dy = (R(icon).top + R(icon).height / 2) - (R(p).top + R(p).height / 2);
        assert.isAtMost(Math.abs(dx), 0.5, "icon centred across (" + dx + ")");
        assert.isAtMost(Math.abs(dy), 0.5, "icon centred down (" + dy + ")");
        await toMyLibrary();
        command(p);
        await settle(() => focusedID() === "C" + colls.alpha.id, "the pinned collection selected (" + focusedID() + ")");
        await toMyLibrary();
    });

    // MJT 2026-12-25 22:57: "When in the bookmarks toolbar, the first letter of a collection printed on top of the collection
    // icon would help make it recognizable". Which letter: test/unit/pin-letter.unit.ts.
    it("a pinned collection and a pinned saved search show their letter in a 20-px folder; the defaults and the lists keep plain icons; a renamed collection updates its letter", async () => {
        const made = [], added = [];
        const pin = async (bm) => { wv._bmDoc.bookmarks.push(bm); await wv._bmPersistSilent(); await wv._wvTbPinAdd(bm.id); added.push(bm); await settle(() => pinOf(bm.id), "pinned: " + bm.label); return pinOf(bm.id); };
        const letter = (p) => p.getAttribute("data-wv-pin-letter");
        const drawnText = (p) => { const m = /<text [^>]*>([^<]*)</.exec(decodeURIComponent(p.getAttribute("image") || "")); return m ? m[1] : null; };
        try {
            const mk = async (name) => { const c = /** @type {any} */ (new Zotero.Collection()); c.name = name; c.libraryID = LIB(); await c.saveTx({ skipSelect: true }); made.push(c); return c; };
            const cs = [await mk("Teaching"), await mk("Tubes"), await mk("学生"), await mk("α - Problems")];
            for (const c of cs) await pin(bmOf(c));
            const S = /** @type {any} */ (new Zotero.Search()); S.name = "Recent drops"; S.libraryID = LIB(); S.addCondition("title", "contains", "drop");
            await S.saveTx(); made.push(S);
            const sp = await pin({ id: "wv-pins-" + Zotero.Utilities.randomString(6), type: "treerow", rowID: "S" + S.id, libraryID: LIB(), label: S.name, originalLabel: S.name, created: new Date().toISOString() });
            const P = () => cs.map((c) => pinOf(added.find((b) => b.collectionKey === c.key).id));
            await settle(() => P().map(letter).join() === "Te,Tu,学,P", "the letters: " + P().map(letter).join());
            assert.deepEqual(P().map(drawnText), ["Te", "Tu", "学", "P"], "drawn in the icon");
            assert.equal(letter(sp), "R", "the saved search's letter");
            assert.include(decodeURIComponent(sp.getAttribute("image")), "<circle", "its magnifier kept");
            assert.deepEqual(P().map((p) => p.getAttribute("tooltiptext")), cs.map((c) => c.name), "the tooltip stays the full title");
            assert.deepEqual(P().map((p) => p.getAttribute("aria-label")), cs.map((c) => c.name), "the accessible name too");
            for (const j of ["lib", "groups", "feeds"]) { assert.isFalse(defPin(j).hasAttribute("data-wv-pin-letter"), j + ": no letter"); assert.isFalse(defPin(j).hasAttribute("image"), j + ": its own icon"); }
            const seen = [...P(), sp].find((p) => shown(p));
            assert.ok(seen, "fixture: a lettered pin shown");
            const icon = seen.querySelector(".toolbarbutton-icon");
            assert.approximately(R(icon).width, 20, 0.5, "20 px"); assert.approximately(R(icon).height, 20, 0.5, "20 px high"); assert.approximately(R(seen).width, 28, 0.5, "in the 28-px box");
            assert.isAtMost(Math.abs((R(icon).left + R(icon).width / 2) - (R(seen).left + R(seen).width / 2)), 0.5, "centred");
            assert.include(win.getComputedStyle(seen).getPropertyValue("-moz-context-properties"), "stroke", "the outline's color reaches the image");
            // The dropdown's rows: the plain folder.
            wv._openBookmarksPopup(bmBtn());
            try {
                const rows = Array.from(doc.getElementById("wv-bookmarks-inner").querySelectorAll(".wv-bm-popup-pin")).filter((r) => added.some((b) => b.id === r.getAttribute("data-wv-bm-id")));
                assert.isAbove(rows.length, 0, "fixture: some pins head the dropdown");
                for (const r of rows) assert.match(r.querySelector("img").getAttribute("src"), /collection-tree\/16\/(light|dark)\/(collection|search)\.svg$/, "a plain icon in the dropdown");
            }
            finally { wv._bmHidePopup(win); }
            // Renamed in Zotero: the letter and the title follow; "Teaching" is alone with its T again.
            cs[1].name = "Films"; await cs[1].saveTx();
            await settle(() => P().map(letter).join() === "T,F,学,P", "after the rename: " + P().map(letter).join());
            assert.equal(P()[1].getAttribute("tooltiptext"), "Films", "the tooltip follows");
            // A bookmark the user renamed keeps its own title.
            await wv._bmRenameBookmark(added[1].id, "Zebra");
            await settle(() => letter(P()[1]) === "Z", "the bookmark's own title");
            cs[1].name = "Jets"; await cs[1].saveTx();
            await frame();
            assert.equal(letter(P()[1]), "Z", "and keeps it when the collection is renamed");
        }
        finally {
            for (const b of added) { try { await wv._bmRemove(b.id); } catch (e) {} }
            for (const o of made) { try { await o.eraseTx(); } catch (e) {} }
        }
    });

    // The same live name in the three places that show a bookmark: row 1's pin, the Bookmarks section, the ▾ dropdown.
    it("a renamed collection or saved search: its pin, its row in the section and in the dropdown follow; a bookmark the user renamed does not; a deleted one keeps its stored name", async () => {
        const made = [], added = [];
        const store = async (bm) => { wv._bmDoc.bookmarks.push(bm); await wv._bmPersistSilent(); added.push(bm); return bm; };
        const stored = (id) => wv._bmFlatten().find((b) => b.id === id).label;
        const sectionName = (id) => { const l = lbar().parentElement.querySelector('.wv-bmp-row[data-wv-bm-id="' + id + '"] > .wv-bm-label'); return l && l.textContent; };
        // Its own rows, not the pins over row 1's room at its head; they carry no id, so by their order in the store.
        const dropdownNames = () => {
            wv._openBookmarksPopup(bmBtn());
            try { return Array.from(doc.getElementById("wv-bookmarks-inner").querySelectorAll(".wv-bm-scroll .wv-bm-row:not(.wv-bm-popup-top) > .wv-bm-label"), (l) => l.textContent).slice(-2); }
            finally { wv._bmHidePopup(win); }
        };
        const pinName = (id) => pinOf(id).getAttribute("tooltiptext");
        try {
            const C = /** @type {any} */ (new Zotero.Collection()); C.name = "Tubes"; C.libraryID = LIB(); await C.saveTx({ skipSelect: true }); made.push(C);
            const S = /** @type {any} */ (new Zotero.Search()); S.name = "Recent drops"; S.libraryID = LIB(); S.addCondition("title", "contains", "drop"); await S.saveTx(); made.push(S);
            const search = () => ({ id: "wv-pins-" + Zotero.Utilities.randomString(6), type: "treerow", rowID: "S" + S.id, libraryID: LIB(), label: "Recent drops", originalLabel: "Recent drops", created: new Date().toISOString() });
            // Each target twice: on the toolbar, and at the top level, where the section and the dropdown list it.
            const pinned = [await store(bmOf(C)), await store(search())];
            for (const b of pinned) await wv._wvTbPinAdd(b.id);
            const listed = [await store(bmOf(C)), await store(search())];
            wv._wvBmSecLock(win, "top");
            await settle(() => pinned.every((b) => pinOf(b.id)) && listed.every((b) => sectionName(b.id)), "fixture: two pins, two rows");
            assert.deepEqual(listed.map((b) => sectionName(b.id)), ["Tubes", "Recent drops"]);

            C.name = "Films"; await C.saveTx(); S.name = "Old drops"; await S.saveTx();
            await settle(() => pinned.map((b) => pinName(b.id)).join() === "Films,Old drops", "the pins follow");
            await settle(() => listed.map((b) => sectionName(b.id)).join() === "Films,Old drops", "the section follows: " + listed.map((b) => sectionName(b.id)).join());
            assert.deepEqual(dropdownNames(), ["Films", "Old drops"], "the dropdown follows");
            assert.deepEqual([...pinned, ...listed].map((b) => stored(b.id)), ["Tubes", "Recent drops", "Tubes", "Recent drops"], "nothing written to the bookmarks");
            // The search and the sort by name go by the name shown.
            const found = (text) => wv._bmListView({ text, searchOpen: true, chips: null }).nodes.map((n) => n.id);
            assert.include(found("films"), listed[0].id, "found by the name shown");
            assert.notInclude(found("tubes"), listed[0].id, "not by the old one");
            assert.equal(wv._wvBmNodeSortLabel(listed[0]), "films", "sorted by it");

            wv._wvReaderShowBmHoverCard(null, doc, bmBtn(), listed[0]);
            const card = doc.querySelector(".wv-hc-name");
            assert.equal(card && card.textContent, "Films", "the hover card says the name of its row");
            wv._wvReaderHideBmHoverCard(doc);

            // Renamed by the user: none follows, not even back to the name the store had.
            await wv._bmRenameBookmark(pinned[0].id, "Mine"); await wv._bmRenameBookmark(listed[0].id, "Mine");
            C.name = "Jets"; await C.saveTx();
            await settle(() => sectionName(listed[0].id) === "Mine" && pinName(pinned[0].id) === "Mine", "the bookmark's own name");
            await frame(); await frame();
            assert.deepEqual([pinName(pinned[0].id), sectionName(listed[0].id), dropdownNames()[0]], ["Mine", "Mine", "Mine"], "none follows");

            // Deleted: the stored name.
            await S.eraseTx(); made.pop();
            await settle(() => sectionName(listed[1].id) === "Recent drops", "the section, its search deleted: " + sectionName(listed[1].id));
            assert.equal(dropdownNames()[1], "Recent drops", "the dropdown too");
        }
        finally {
            wv._wvBmSecLock(win, "");
            for (const b of added) { try { await wv._bmRemove(b.id); } catch (e) {} }
            for (const o of made) { try { await o.eraseTx(); } catch (e) {} }
        }
    });

    // Both seen in pictures while the attributes were right: an emoji under context-fill is painted as nothing, and Zotero 10
    // paints a text under context-fill black, whatever the theme.
    it("the letter and the emoji are really painted inside the folder, the letter in the toolbar's ink in both themes", async () => {
        const DARK = "ui.systemUsesDarkTheme";
        const made = [], added = [], pane = /** @type {any} */ (lbar().parentElement), width = pane.style.width;
        try {
            pane.style.width = "430px";
            for (const name of ["Teaching", "🔥 Flames"]) {
                const c = /** @type {any} */ (new Zotero.Collection()); c.name = name; c.libraryID = LIB(); await c.saveTx({ skipSelect: true }); made.push(c);
                const bm = bmOf(c); wv._bmDoc.bookmarks.push(bm); await wv._bmPersistSilent(); await wv._wvTbPinAdd(bm.id); added.push(bm);
            }
            await settle(() => added.every((b) => pinOf(b.id) && shown(pinOf(b.id))), "both pins shown");
            assert.deepEqual(added.map((b) => pinOf(b.id).getAttribute("data-wv-pin-letter")), ["T", "🔥"]);
            for (const b of added) {
                // The folder's body inside its lines, on the 20-px grid (lib/pin-letter.ts WV_PIN_ROOM): anything but the ground.
                const inked = async () => {
                    const r = R(pinOf(b.id).querySelector(".toolbarbutton-icon"));
                    const bmp = await wvT.picture(win, new win.DOMRect(r.left + 3, r.top + 8, 14, 8), 1);
                    const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                    c.width = bmp.width; c.height = bmp.height;
                    const g = c.getContext("2d"); g.drawImage(bmp, 0, 0);
                    const d = g.getImageData(0, 0, c.width, c.height).data;
                    // How many pixels are inked, and how many of these are lighter than the ground.
                    const n = { ink: 0, lighter: 0, ground: d[0] };
                    for (let i = 4; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 60) { n.ink++; if (d[i + 1] > d[1]) n.lighter++; }
                    return n;
                };
                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref(DARK, dark);
                    const good = (n) => n.ink >= 8 && (n.ground < 128) === !!dark && (b !== added[0] || n.lighter === (dark ? n.ink : 0));
                    let n = await inked();
                    for (const t = wvT.budget(4000); !good(n) && !t.over(); n = await inked()) await wvT.sleep(200); // fixed-wait: between two pictures
                    assert.isTrue(good(n), (dark ? "dark" : "light") + ", painted: " + b.label + " " + JSON.stringify(n));
                }
            }
        }
        finally {
            pane.style.width = width; Services.prefs.clearUserPref(DARK);
            for (const b of added) { try { await wv._bmRemove(b.id); } catch (e) {} }
            for (const o of made) { try { await o.eraseTx(); } catch (e) {} }
        }
    });

    it("a drop onto row 1 pins (a bookmark, a collection from Zotero's tree); a pin dropped on a pin moves before it", async () => {
        drop(lbar(), { "weavero/bookmark": bms[1].id, "text/plain": bms[1].id });
        await settle(() => wv._wvTbPinIsPinned(bms[1].id), "the dragged bookmark pinned");
        assert.deepEqual(pinnedIDs().slice(-2), [bms[0].id, bms[1].id], "at the end");
        const before = wv._bmFlatten().length;
        drop(lbar(), { "zotero/collection": String(colls.betaKid.id) });
        await settle(() => wv._bmFlatten().length === before + 1, "a new bookmark from the drop");
        const made = folder().children[folder().children.length - 1];
        assert.equal(made.type, "collection");
        assert.equal(made.collectionKey, colls.betaKid.key, "made straight in the toolbar folder");
        await settle(() => pins().length === 6, "six pins");
        await wv._bmRemove(made.id);
        await settle(() => pins().length === 5, "five pins again");
        // Reorder: Beta's pin dropped on the My Library pin goes before it, defaults and all are one list.
        drop(defPin("lib"), { "weavero/bookmark": bms[1].id, "text/plain": bms[1].id });
        await settle(() => pinnedIDs()[0] === bms[1].id, "moved first (" + pinnedIDs().join() + ")");
        assert.deepEqual(pinnedIDs(), [bms[1].id, defOf("lib").id, defOf("groups").id, defOf("feeds").id, bms[0].id], "the rest in order");
        await settle(() => pins().map(p => p.getAttribute("data-wv-bm-id")).join() === pinnedIDs().join(), "row 1 follows");
        // Back after the defaults, through the store (not what is tested here).
        drop(pinOf(bms[0].id), { "weavero/bookmark": bms[1].id, "text/plain": bms[1].id });
        await settle(() => pinnedIDs().join() === [defOf("lib").id, defOf("groups").id, defOf("feeds").id, bms[1].id, bms[0].id].join(), "fixture: order back");
    });

    it("a saved search that has a bookmark already is pinned by a drop onto row 1, as a collection is", async () => {
        const S = /** @type {any} */ (new Zotero.Search()); S.name = "Dropped twice"; S.libraryID = LIB(); S.addCondition("title", "contains", "drop");
        await S.saveTx();
        const all = () => wv._bmFlatten().filter((b) => b.type === "treerow" && b.rowID === "S" + S.id);
        try {
            assert.isTrue(wv._bmAddTreeRowSync("S" + S.id, LIB(), S.name));
            assert.isFalse(wv._bmAddTreeRowSync("S" + S.id, LIB(), S.name), "the menus still make one");
            await wv._bmPersistSilent();
            drop(lbar(), { "zotero/search": String(S.id) });
            await settle(() => folder().children.some((b) => b.rowID === "S" + S.id), "on the toolbar");
            assert.lengthOf(all(), 2, "the one in the list stays where it is");
        }
        finally {
            for (const b of all()) await wv._bmRemove(b.id);
            await S.eraseTx();
            await settle(() => pins().length === 5, "five pins again");
        }
    });

    it("Remove from Toolbar on a default: off row 1 and out of the folder, kept in the list; Ctrl+Z right after puts it back", async () => {
        wv._wvUndoClear(scopeL);
        const menu = await openMenu("wv-bm-row-menu", () => wv._bmRowContextMenu(win, defOf("feeds"), 10, 10));
        assert.equal(menu.querySelector("#wv-bm-mi-unpin").getAttribute("label"), lib.wvStr("weavero-bm-remove-from-toolbar"), "its words");
        command(menu.querySelector("#wv-bm-mi-unpin"));
        closeMenus();
        await settle(() => !jumpsIn().includes("feeds"), "out of the folder");
        assert.ok(defOf("feeds"), "the bookmark kept");
        assert.strictEqual(wv._bmDoc.bookmarks[0], folder(), "the folder still first");
        await settle(() => !defPin("feeds"), "its pin gone from row 1");
        assert.isOk(await wv._wvUndo(scopeL), "an undo step recorded");
        await settle(() => jumpsIn().join() === "lib,groups,feeds" && defPin("feeds"), "back by Undo");
        assert.equal(pinnedIDs()[2], defOf("feeds").id, "at its place");
    });

    it("never seeded again once removed; Restore Default Bookmarks on row 1's menu puts back only the missing ones, at their places, one undo step", async () => {
        await wv._wvTbPinRemove(defOf("groups").id);
        await wv._wvTbPinRemove(defOf("lib").id);
        await settle(() => jumpsIn().join() === "feeds", "two defaults removed");
        await wv._wvTbPinSeed();
        wv._wvTbPinRefreshAll();
        await frame();
        assert.deepEqual(jumpsIn(), ["feeds"], "a seeding pass does not bring them back");
        const userBefore = pinnedIDs().filter(id => !wv._bmFlatten().find(b => b.id === id && b.jump));
        wv._wvUndoClear(scopeL);
        const menu = await openMenu("wv-lt-menu", () => wv._wvLtMenuOpen(win, lbar(), { screenX: 0, screenY: 0, preventDefault() {}, stopPropagation() {} }));
        const mi = menu.querySelector("#wv-lt-mi-bm-restore-defaults");
        assert.ok(mi, "Restore Default Bookmarks on row 1's menu");
        assert.equal(mi.getAttribute("label"), lib.wvStr("weavero-lt-menu-restore-default-bookmarks"), "its words");
        command(mi);
        closeMenus();
        await settle(() => jumpsIn().join() === "lib,groups,feeds", "the missing defaults back (" + jumpsIn().join() + ")");
        assert.deepEqual(pinnedIDs().slice(0, 3), [defOf("lib").id, defOf("groups").id, defOf("feeds").id], "at their default places");
        assert.deepEqual(pinnedIDs().slice(3), userBefore, "the user's pins untouched");
        assert.equal(wv._bmFlatten().filter(b => b.jump === "lib").length, 1, "moved back, not made twice");
        await settle(() => defPin("lib") && defPin("groups"), "on row 1");
        assert.isOk(await wv._wvUndo(scopeL), "one undo step");
        await settle(() => jumpsIn().join() === "feeds", "undone in one step");
        await wv._wvTbPinRestoreDefaults();
        await settle(() => jumpsIn().join() === "lib,groups,feeds", "fixture: the defaults back");
    });

    // MJT 2026-12-07 ~17:35 on citetab.9: "Why is the restore option available when I haven't modified them?" --
    // "Greyed out (Recommended)": in the menu, disabled while every default is in the toolbar folder (what the
    // restore reads), enabled once one is removed.
    it("Restore Default Bookmarks is greyed out while every default is on row 1, enabled once one is removed, greyed again after it", async function () {
        // macOS only: skipped in 1.3.0, entry M10 of the maintainer's macOS list for 1.3.1 (the entry stayed greyed
        // after Feeds was removed, macOS release CI only -- possibly a real macOS bug). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M10 (allowlisted, test/000-helpers.spec.js)
        const openRow1 = () => openMenu("wv-lt-menu", () => wv._wvLtMenuOpen(win, lbar(), { screenX: 0, screenY: 0, preventDefault() {}, stopPropagation() {} }));
        const restoreOff = async (why) => {
            const menu = await openRow1();
            const mi = menu.querySelector("#wv-lt-mi-bm-restore-defaults");
            assert.ok(mi, why + ": the entry is in the menu");
            const off = lib.wvBoolAttrOn(mi, "disabled");
            return { mi, off };
        };
        assert.equal(jumpsIn().join(), "lib,groups,feeds", "fixture: every default in the folder");
        let r = await restoreOff("all there");
        closeMenus();
        assert.isTrue(r.off, "greyed out while nothing is missing");
        await wv._wvTbPinRemove(defOf("feeds").id);
        try {
            await settle(() => jumpsIn().join() === "lib,groups", "Feeds removed");
            r = await restoreOff("one removed");
            try {
                assert.isFalse(r.off, "enabled once a default is missing");
                command(r.mi);
            }
            finally { closeMenus(); }
            await settle(() => jumpsIn().join() === "lib,groups,feeds", "restored (" + jumpsIn().join() + ")");
            r = await restoreOff("restored");
            closeMenus();
            assert.isTrue(r.off, "greyed out again after the restore");
        }
        finally {
            // Feeds back whatever failed above: the next tests read the three defaults (macOS release CI, 1.3.0
            // beta 4: this test's failure left Feeds removed, and its retry and the persistence test failed on it).
            closeMenus();
            if (jumpsIn().join() !== "lib,groups,feeds") { try { await wv._wvTbPinRestoreDefaults(); } catch (e) {} }
        }
    });

    it("Alt+click on a collection pin: Zotero's folds only (the rest collapsed, the branch open, siblings folded, nothing hidden); Alt+click again puts the folds back", async () => {
        const kid = bmOf(colls.alphaKid);
        wv._bmDoc.bookmarks.push(kid);
        await wv._bmPersistSilent();
        await wv._wvTbPinAdd(kid.id);
        await settle(() => pinOf(kid.id), "fixture: Alpha kid pinned");
        await wv._wvLjShowAll(win, colPane());
        await settle(() => isOpen("L" + LIB()) && isOpen("F1") && !gFolded(), "fixture: every section open");
        await openRow("C" + colls.beta.id);
        await toMyLibrary();
        const before = openSet();
        const rowsBefore = cv.rowCount;
        assert.include(before, "C" + colls.beta.id, "fixture: Beta open");
        command(pinOf(kid.id), true);
        await settle(() => focusedID() === "C" + colls.alphaKid.id, "the pinned collection selected (" + focusedID() + ")");
        await settle(() => !isOpen("F1") && gFolded(), "the other sections collapsed (Feeds open " + isOpen("F1") + ", groups folded " + gFolded() + ")");
        // The siblings fold last, after the selection: wait for it (the gesture is not awaited here).
        await settle(() => !isOpen("C" + colls.beta.id), "its parent's sibling collapsed");
        assert.isTrue(isOpen("L" + LIB()), "its library open");
        assert.isTrue(isOpen("C" + colls.alpha.id), "its parent open");
        assert.isAtLeast(idx("C" + colls.beta.id), 0, "and still a row: nothing hidden");
        assert.isAtLeast(idx("F1"), 0, "the Feeds head still a row");
        assert.isAtLeast(idx("HG"), 0, "the Group Libraries head still a row");
        command(pinOf(kid.id), true);
        await settle(() => openSet().join() === before.join() && !gFolded(), "the folds as they were (" + openSet().join() + " vs " + before.join() + ")");
        assert.equal(cv.rowCount, rowsBefore, "the same rows");
        await toMyLibrary();
    });

    it("two quick Alt+clicks on a collection pin: the second waits for the first, and the folds are as they were", async () => {
        const kid = bmOf(colls.alphaKid);
        wv._bmDoc.bookmarks.push(kid);
        await wv._bmPersistSilent();
        await wv._wvTbPinAdd(kid.id);
        await settle(() => pinOf(kid.id), "fixture: Alpha kid pinned");
        await wv._wvLjShowAll(win, colPane());
        await settle(() => isOpen("L" + LIB()) && isOpen("F1") && !gFolded(), "fixture: every section open");
        await openRow("C" + colls.beta.id);
        await toMyLibrary();
        const before = openSet();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvTbPinFolds"), real = wv._wvTbPinFolds, runs = [];
        wv._wvTbPinFolds = function (...a) { const r = real.apply(this, a); runs.push(r); return r; };
        try {
            command(pinOf(kid.id), true);
            command(pinOf(kid.id), true);
            assert.lengthOf(runs, 2, "fixture: both clicks taken");
            await Promise.all(runs);
        }
        finally { if (own) wv._wvTbPinFolds = real; else delete wv._wvTbPinFolds; }
        try {
            await settle(() => openSet().join() === before.join() && !gFolded(), "the folds as they were (" + openSet().join() + " vs " + before.join() + ")");
        }
        finally {
            await wv._wvLjShowAll(win, colPane());
            await toMyLibrary();
        }
    });

    it("Add Link: a title typed for a link to a collection is the bookmark's name, kept by a Save of the edit window; left empty or the collection's own, the live name", async () => {
        const own = Object.prototype.hasOwnProperty.call(wv, "_bmShowEditDialog"), real = wv._bmShowEditDialog;
        const url = "zotero://select/library/collections/" + colls.beta.key, ids = () => wv._bmFlatten().map((b) => b.id);
        let dlg = null;
        const add = async (title) => {
            const had = new Set(ids());
            await wv._bmAddLinkDialog(win, () => {});
            await dlg.onSave(title, null, url);
            return wv._bmFlatten().find((b) => !had.has(b.id));
        };
        const added = [];
        wv._bmShowEditDialog = (_d, _w, o) => { dlg = o; };
        try {
            const bm = await add("To read this week");
            added.push(bm.id);
            assert.equal(bm.type, "collection", "fixture");
            assert.equal(wv._bmShownLabel(bm) || bm.label, "To read this week", "shown");
            await wv._bmShowBookmarkEditor(win, bm, { rename: (t) => wv._bmRenameBookmark(bm.id, t), resetName: () => wv._bmResetBookmarkName(bm.id), setUrl: async () => {}, setComment: async () => {}, reRender: () => {} });
            assert.equal(dlg.titleValue, "To read this week", "the edit window has it");
            assert.equal(dlg.originalTitle, colls.beta.name, "and offers the collection's");
            await dlg.onSave(dlg.titleValue, "a comment", null);
            assert.equal(wv._bmFlatten().find((b) => b.id === bm.id).label, "To read this week", "and keeps it");
            for (const t of ["", colls.beta.name]) {
                const b = await add(t);
                added.push(b.id);
                assert.isNotOk(b.renamed, "no name of the user's: " + t);
                assert.equal(wv._bmShownLabel(b), colls.beta.name);
            }
        }
        finally {
            if (own) wv._bmShowEditDialog = real; else delete wv._bmShowEditDialog;
            for (const id of added) { try { await wv._bmRemove(id); } catch (e) {} }
        }
    });

    it("a link to a collection with a typed title, in a document's own bookmarks: the names brought up to date there leave it alone", () => {
        const url = "zotero://select/library/collections/" + colls.beta.key;
        const rec = (id, title) => Object.assign({ id }, wv._wvLinkToBookmarkRec(url, title));
        const mine = rec("wv-pins-doc1", "To read this week"), auto = rec("wv-pins-doc2", colls.beta.name);
        const persist = wv._bmPersistSilent;
        wv._bmReaderDoc = () => ({ local: [], global: [mine, auto] });
        wv._bmPersistSilent = async () => {};
        try { wv._bmReaderSyncLabels(LIB(), "WVPINS01"); }
        finally { delete wv._bmReaderDoc; delete wv._bmPersistSilent; }
        assert.equal(wv._bmPersistSilent, persist, "fixture: put back");
        assert.deepEqual([mine.label, mine.renamed, mine.originalLabel], ["To read this week", true, colls.beta.name]);
        assert.deepEqual([auto.label, auto.renamed], [colls.beta.name, false], "the collection's own name is no rename");
    });

    it("the folder and its defaults persist: the store's normalisation keeps the mark and the `jump` of each default", async () => {
        // Its own fixture, never an earlier test's leftover (macOS release CI, 1.3.0 beta 4: Feeds left removed by
        // the test before it): the three defaults in the folder first, then the store normalised.
        if (jumpsIn().join() !== "lib,groups,feeds") await wv._wvTbPinRestoreDefaults();
        await settle(() => jumpsIn().join() === "lib,groups,feeds", "fixture: every default in the folder (" + jumpsIn().join() + ")");
        const copy = JSON.parse(JSON.stringify(wv._bmDoc));
        const n = wv._bmNormalize(copy) || copy;
        const f = n.bookmarks.find(x => x.type === "folder" && x.toolbar === true);
        assert.ok(f, "the toolbar folder kept");
        assert.deepEqual(f.children.filter(c => c.jump).map(c => c.jump), ["lib", "groups", "feeds"], "the defaults kept");
    });

    it("the toolbar folder in every bookmarks surface: the ▾ dropdown and the section; a default's entry there jumps", async () => {
        const name = lib.wvStr("weavero-bm-toolbar-folder");
        wv._openBookmarksPopup(bmBtn());
        try {
            const inner = doc.getElementById("wv-bookmarks-inner");
            assert.ok(inner, "the dropdown");
            await settle(() => inner.textContent.includes(name), "the folder in the dropdown");
        }
        finally { wv._bmHidePopup(win); }
        wv._wvBmSecToggle(win, true);
        try {
            const host = () => colPane().querySelector(".wv-bmp-host, .wv-bmpane");
            await settle(() => host() && host().textContent.includes(name), "the folder in the section");
        }
        finally { wv._wvBmSecToggle(win, false); }
        await openRow("C" + colls.alpha.id);
        const r = cv._rowMap["C" + colls.alphaKid.id];
        await cv.selection.select(r);
        await settle(() => focusedID() === "C" + colls.alphaKid.id, "fixture: a collection selected");
        await wv._bmActivateBookmark(defOf("lib"), { target: null }, win);
        await settle(() => focusedID() === "L" + LIB(), "the My Library default activated from a list selects My Library");
    });

    // Red before 1.4.0: the dropdown's rows did not say their window, and a default jumps in a named window alone.
    it("a default clicked in the dropdown goes to its section", async () => {
        await openRow("C" + colls.alpha.id);
        await cv.selection.select(cv._rowMap["C" + colls.alphaKid.id]);
        await settle(() => focusedID() === "C" + colls.alphaKid.id, "fixture: a collection selected");
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(box);
        try {
            wv._bmRenderItemRow(doc, win, box, defOf("lib"), 0);
            /** @type {HTMLElement} */ (box.querySelector(".wv-bm-row")).click();
            await settle(() => focusedID() === "L" + LIB(), "My Library selected");
        }
        finally { box.remove(); }
    });

    it("at the narrowest pane the pins that do not fit head the ▾ dropdown, from the end; the toggle and ▾ stay", async () => {
        const idsOf = (list) => list.map(p => p.getAttribute("data-wv-bm-id")).join();
        await frame();
        const shownAtStart = idsOf(pins().filter(p => shown(p)));
        const overAtStart = pins().filter(p => !shown(p)).length;
        const extra = [];
        for (const c of [colls.beta, colls.betaKid]) {
            const bm = bmOf(c, c.name + " x");
            wv._bmDoc.bookmarks.push(bm);
            extra.push(bm);
        }
        await wv._bmPersistSilent();
        for (const bm of extra) await wv._wvTbPinAdd(bm.id);
        const n = pinnedIDs().length;
        await settle(() => pins().length === n, n + " pins");
        const cp = colPane();
        const widthHad = cp.style.width;
        const minW = parseFloat(win.getComputedStyle(cp).minWidth) || 200;
        try {
            cp.style.width = minW + "px";
            await settle(() => R(cp).width <= minW + 0.5, "the pane at its minimum (" + R(cp).width + ")");
            await frame();
            const lb = lbar();
            const toggle = lb.querySelector(":scope > .wv-lt-toggle, :scope > [id^='wv-tb-toggle-collections-pane']");
            await settle(() => pins().some(p => !shown(p)), "some pins overflow");
            for (const el of [toggle, bmBtn()]) {
                assert.isTrue(shown(el), (el && (el.id || el.className)) + ": stays");
                assert.isAtMost(R(el).right, R(lb).right + 0.5, (el.id || el.className) + ": inside row 1");
            }
            for (const p of pins()) if (shown(p)) assert.isAtMost(R(p).right, R(bmBtn()).left + 0.5, "a shown pin fits before ▾");
            const over = pins().filter(p => !shown(p)).map(p => p.getAttribute("data-wv-bm-id"));
            assert.deepEqual(over, pinnedIDs().slice(pinnedIDs().length - over.length), "the LAST pins overflow (Firefox's order)");
            wv._openBookmarksPopup(bmBtn());
            try {
                const inner = doc.getElementById("wv-bookmarks-inner");
                const rows = Array.from(inner.querySelectorAll(".wv-bm-popup-pin"));
                assert.deepEqual(rows.map(r => r.getAttribute("data-wv-bm-id")), over, "the overflow heads the dropdown, in order");
                assert.strictEqual(inner.firstElementChild, rows[0], "first in the dropdown");
                await toMyLibrary();
                const want = wv._bmFlatten().find(b => b.id === over[0]);
                rows[0].dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
                await settle(() => { const c = Zotero.Collections.getByLibraryAndKey(want.libraryID, want.collectionKey); return c && focusedID() === "C" + c.id; }, "the overflowed pin's collection selected");
            }
            finally { wv._bmHidePopup(win); }
        }
        finally {
            cp.style.width = widthHad;
            for (const bm of extra) { try { await wv._bmRemove(bm.id); } catch (e) {} }
        }
        // Back at the pane's width: the same pins shown as before the narrowing (the runner's pane holds as
        // many as it holds; the rest stay in the dropdown).
        await settle(() => pins().length === n - 2 && idsOf(pins().filter(p => shown(p))) === shownAtStart,
            "back to " + (n - 2) + " pins, those shown before (" + idsOf(pins().filter(p => shown(p))) + " vs " + shownAtStart + ")");
        wv._openBookmarksPopup(bmBtn());
        try { assert.lengthOf(doc.getElementById("wv-bookmarks-inner").querySelectorAll(".wv-bm-popup-pin"), overAtStart, "the overflow rows as before"); }
        finally { wv._bmHidePopup(win); }
    });
});
