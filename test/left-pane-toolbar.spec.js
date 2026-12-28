/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The left pane's row 1 as a toolbar, layout D (MJT 2026-12-07; plan work/left-pane-toolbar-D-plan-2026-12-07.md,
// decisions DEC-21; src/modules/left-jumps.ts). In the layout "Button and Section" with the Feeds tab off (the
// default since D), row 1 is [toggle] | [My Library][Group Libraries][Feeds] ... [Bookmarks ▾]:
// - each jump shown only while its section's head row is in the tree ("L" + My Library, "HG", "F1");
// - Home gone (the My Library jump is its place: "Replace the Home button with the My Library one."), the divider shown;
// - a plain click: the head row opened if folded, at the top of the tree (or as high as the list allows), nothing
//   folded (MJT ~11:15, "Navigation (Recommended)"), AND a row of the section selected (MJT 2026-12-07 ~12:15,
//   "Select last viewed (Recommended)", superseding "never selects"): My Library its own row; Feeds its own row,
//   all feeds' items (MJT ~14:40, "Yes, Feeds row"); Group Libraries, whose head is not a row Zotero selects, the
//   row last viewed in that section in this window's tree, else the section's first; nothing when that row is
//   already the selected one;
// - Alt+click and the bar's menu: Show Only <X> (X's row selected by the same rule; the others folded) and Show All
//   Sections; the menu's entries come first in row 1's one right-click menu;
// - the icons centred to 0.5 px; at the narrowest pane the Researchers button yields first (hidden), the toggle,
//   the three jumps and ▾ stay.
// FAILS before left-jumps.ts (no `.wv-lt-jumps`, no `_wvLj*` methods).
//
// Fixtures: 40 collections in My Library (so that the tree scrolls), one local group (a made-up id, Zotero's own
// recipe as group-libraries-fold.spec.js; never a real group), one local feed whose first refresh is not due (no
// network). Everything put back in `after`: the objects erased, the prefs and the pane's width as found.

describe("Weavero — the left pane's row 1 as a toolbar (layout D): section jumps", function () {
    this.timeout(120000);
    const FT_PREF = "weavero.leftTabFeeds";
    const LAYOUT = "weavero.bookmarksLayout";
    const GF_PREF = "weavero.groupLibrariesCollapsed";
    const OPEN_PREF = "sourceList.persist";
    const B = Services.prefs.getBranch("extensions.zotero.");
    const LIB = () => Zotero.Libraries.userLibraryID;
    const SECTIONS = ["lib", "groups", "feeds"];
    const HEAD = { lib: () => "L" + LIB(), groups: () => "HG", feeds: () => "F1" };
    let wv, win, doc, lib, cv, feed = null, group = null, colls = [];
    let ftHad, layoutHad, gfHad, openHad;

    const prefRead = (name) => B.prefHasUserValue(name) ? Zotero.Prefs.get(name) : undefined;
    const prefPut = (name, v) => { try { if (v === undefined) Zotero.Prefs.clear(name); else Zotero.Prefs.set(name, v); } catch (e) {} };
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const lbar = () => colPane().querySelector(":scope > .wv-lt-bar");
    const jump = (s) => lbar().querySelector(".wv-lt-jumps > .wv-lt-jump-" + s);
    const R = (el) => el.getBoundingClientRect();
    const shown = (el) => !!el && win.getComputedStyle(el).display !== "none" && R(el).width > 0;
    const idx = (id) => { const i = cv._rowMap ? cv._rowMap[id] : undefined; return typeof i === "number" ? i : -1; };
    const rowIDs = () => { const out = []; for (let i = 0; i < cv.rowCount; i++) out.push(cv.getRow(i).id); return out; };
    const focusedID = () => { try { const r = cv.getRow(cv.selection.focused); return r ? r.id : null; } catch (e) { return null; } };
    const selectedIDs = () => Array.from(cv.selection.selected).map((i) => { const r = cv.getRow(i); return r ? r.id : null; }).sort();
    const open = (id) => { const i = idx(id); return i >= 0 && !!cv.isContainerOpen(i); };
    const gFolded = () => { const h = wv._wvGfHeaderIndex(cv); return h >= 0 && wv._wvGfBlockEnd(cv, h) === h + 1; };
    const frame = () => new Promise(res => win.requestAnimationFrame(res)).then(() => wvT.sleep(60));
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    /** Where the tree's scroll is, and where row `id` would put it at the top . */
    const scrollOf = (id) => {
        const jw = cv.tree._jsWindow;
        const i = idx(id);
        const pos = typeof jw._getItemPosition === "function" ? jw._getItemPosition(i) : i * cv.tree._rowHeight;
        // The list's end as Zotero's own scrollTo clamps it (windowed-list.js scrollTo: the last row
        // offset + the rows after it, minus the window's height). A rowCount x rowHeight end was 40 px
        // past it (separators are shorter rows), the scroll box's integer end 8.3 px (ct8b, ct8c).
        const [oi, off] = jw._rowOffsets[jw._rowOffsets.length - 1];
        const max = Math.max(0, off + (jw._getItemCount() - oi) * jw.itemHeight - jw.getWindowHeight());
        // Since jump-room.ts (MJT 2026-12-22 15:24) the row reaches the top although the list ends before.
        return { now: jw.scrollOffset, want: pos, max };
    };
    /** A command on a jump, as a click makes it (alt: Alt+click). Chrome-dispatched, so the listener hears it. */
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
    const openAll = async () => {
        await wv._wvLjShowAll(win, colPane());
        await settle(() => open("L" + LIB()) && open("F1") && !gFolded(), "fixture: every section open (rows " + rowIDs().join(" ") + ")");
    };
    /** The section a collection-tree row id belongs to (null: a head row, or none). */
    const sectionOf = (id) => {
        try {
            let libID = null;
            if (/^L\d+$/.test(id)) libID = parseInt(id.slice(1), 10);
            else if (/^C\d+$/.test(id)) { const c = /** @type {any} */ (Zotero.Collections.get(parseInt(id.slice(1), 10))); libID = c ? c.libraryID : null; }
            if (libID === null) return null;
            if (libID === LIB()) return "lib";
            const l = /** @type {any} */ (Zotero.Libraries.get(libID));
            const t = l ? l.libraryType : null;
            return t === "group" ? "groups" : t === "feed" ? "feeds" : null;
        }
        catch (e) { return null; }
    };
    /** The first row of a section after its head (the head opened): Zotero's order, whatever else the run left. */
    const firstOf = (s) => { const r = cv.getRow(idx(HEAD[s]()) + 1); return r && sectionOf(r.id) === s ? r.id : null; };
    /** What the items list shows: the collection-tree row it was given. */
    // Zotero 10+ keeps the shown rows in itemsView.collectionTreeRows (plural); the singular reads null there.
    const shownID = () => { try { const iv = win.ZoteroPane.itemsView; const r = (iv.collectionTreeRows && iv.collectionTreeRows[0]) || iv.collectionTreeRow; return r ? r.id : null; } catch (e) { return null; } };
    // fixed-wait: a cap on Zotero's selectWait (it can wait for a select event that never comes), not a wait.
    const selectByHand = async (id) => { await Promise.race([cv.selectByID(id), wvT.sleep(4000)]); await settle(() => focusedID() === id && shownID() === id, "fixture: " + id + " selected by hand"); };

    before(async function () {
        colls.length = 0;   // a rerun alone runs this again: the first pass's are erased
        this.timeout(120000);
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLjJump", "_wvLjShowOnly", "_wvLjShowAll", "_wvLjSync", "_wvLjMenuEntries", "_bmPlaceRowTop", "_wvGfSetFolded", "_wvLtMenuOpen"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        lib = wvT.lib();
        ftHad = prefRead(FT_PREF); layoutHad = prefRead(LAYOUT); gfHad = prefRead(GF_PREF); openHad = prefRead(OPEN_PREF);
        Zotero.Prefs.set(LAYOUT, "button");
        Zotero.Prefs.set(FT_PREF, false);
        prefPut(GF_PREF, undefined);
        await settle(() => colPane().getAttribute("data-wv-bm-layout") === "button" && lbar() && lbar().hasAttribute("data-wv-lt-jumps"),
            "fixture: the layout \"Button and Section\", the Feeds tab off: row 1 in layout D");
        cv = win.ZoteroPane.collectionsView;

        for (let i = 0; i < 40; i++) {
            const c = /** @type {any} */ (new Zotero.Collection());
            c.name = "wv-lpt " + String(i).padStart(2, "0");
            c.libraryID = LIB();
            await c.saveTx({ skipSelect: true });
            colls.push(c);
        }
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "wv-left-pane-toolbar"; feed.description = "";
        feed.url = "https://wv-left-pane-toolbar.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60; feed.cleanupReadAfter = 60; feed.cleanupUnreadAfter = 90;
        // Checked just now: the scheduler leaves it alone (feed-erase-refresh.spec.js).
        feed._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await feed.saveTx({ skipSelect: true });
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        group.id = Zotero.Utilities.rand(100000, 1000000); group.name = "wv-lpt-group"; group.description = "";
        group.editable = true; group.filesEditable = true; group.version = Zotero.Utilities.rand(1000, 10000); group.archived = false;
        await group.saveTx();
        cv = win.ZoteroPane.collectionsView;
        await settle(() => idx("F1") >= 0 && idx("HG") >= 0 && idx("L" + group.libraryID) >= 0 && idx("C" + colls[39].id) >= 0,
            "fixture: the collections, the group and the feed in the tree", 15000);
        await toMyLibrary();
        await openAll();
    });

    after(async function () {
        this.timeout(60000);
        if (!wv || !win) return;
        try { cv = win.ZoteroPane.collectionsView; await openAll(); } catch (e) {}
        try { await toMyLibrary(); } catch (e) {}
        for (const o of [feed, group, ...colls]) {
            try { if (o && (o.libraryID == null || Zotero.Libraries.exists(o.libraryID))) await o.eraseTx(); } catch (e) {}
        }
        prefPut(OPEN_PREF, openHad); prefPut(GF_PREF, gfHad);
        prefPut(FT_PREF, ftHad); prefPut(LAYOUT, layoutHad);
        // fixed-wait: a cap on Zotero's selectWait, not a wait.
        try { await Promise.race([win.ZoteroPane.collectionsView.selectLibrary(LIB()), wvT.sleep(4000)]); } catch (e) {}
    });

    it("row 1: the three jumps after the divider, Zotero's tree icons and names, Home gone, no tab strip", async () => {
        await frame();
        const lb = lbar(), div = lb.querySelector(":scope > .wv-lt-div"), home = lb.querySelector(":scope > .wv-lt-home");
        assert.isTrue(shown(div), "the divider shown again");
        assert.isFalse(shown(home), "Home gone (the My Library jump is its place)");
        const strip = lb.querySelector(":scope > .wv-lt-strip");
        assert.isFalse(shown(strip), "no tab strip (one view)");
        const names = { lib: "pane.collections.library", groups: "pane.collections.groupLibraries", feeds: "pane.collections.feedLibraries" };
        const icons = { lib: "/library.svg", groups: "/groups.svg", feeds: "/feed-library.svg" };
        let prev = div;
        for (const s of SECTIONS) {
            const b = jump(s);
            assert.isTrue(shown(b), s + ": shown");
            assert.isAbove(R(b).left, R(prev).left, s + ": after " + (prev.className || prev.id));
            prev = b;
            // A default pin of the Bookmarks Toolbar: its title in the tooltip, as every pin's (MJT 2026-12-07 ~14:50,
            // Q1 "A: default pins"; it was "Go to <section>" while the jumps were buttons of their own).
            assert.equal(b.getAttribute("tooltiptext"), Zotero.getString(names[s]), s + ": its tooltip is Zotero's name of the section");
            assert.include(win.getComputedStyle(b).listStyleImage, "collection-tree/16/", s + ": the tree's own drawing");
            assert.include(win.getComputedStyle(b).listStyleImage, icons[s], s + ": its section's icon");
            assert.isFalse(b.hasAttribute("selected"), s + ": no selected state");
        }
    });

    it("each jump shown only while its section's head row is in the tree", async () => {
        for (const s of SECTIONS) assert.equal(!jump(s).hasAttribute("hidden"), idx(HEAD[s]()) >= 0, s + ": shown = head row present");
        const fid = feed.libraryID;
        await feed.eraseTx();
        feed = null;
        await settle(() => idx("F1") < 0 || idx("L" + fid) < 0, "the feed gone from the tree");
        await settle(() => (idx("F1") >= 0) === !jump("feeds").hasAttribute("hidden"), "the Feeds jump follows its row (F1 " + idx("F1") + ")");
        // Back for the next tests.
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "wv-left-pane-toolbar"; feed.description = "";
        feed.url = "https://wv-left-pane-toolbar.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60; feed.cleanupReadAfter = 60; feed.cleanupUnreadAfter = 90;
        feed._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await feed.saveTx({ skipSelect: true });
        await settle(() => idx("F1") >= 0 && !jump("feeds").hasAttribute("hidden"), "a feed again: the Feeds jump back");
        await openAll();
    });

    it("a plain click: the head row at the top, opened if folded, a row of its section selected, nothing folded", async () => {
        await toMyLibrary();
        await openAll();
        // The Feeds row folded by hand first: the jump opens it.
        await wv._wvLjFold(cv, "feeds");
        await settle(() => !open("F1"), "fixture: Feeds folded");
        for (const s of ["feeds", "groups", "lib"]) {
            // The tree's scrolls, recorded for the failure message (what asked, what it was asked).
            const jw = cv.tree._jsWindow, calls = [];
            const own = Object.prototype.hasOwnProperty.call(jw, "scrollTo"), orig = jw.scrollTo;
            jw.scrollTo = function (v) { calls.push(Math.round(v) + "@" + Math.round(jw.scrollOffset)); return orig.apply(this, arguments); };
            const id = HEAD[s]();
            try {
                command(jump(s), false);
                await wvT.waitFor(() => { const p = scrollOf(id); return Math.abs(p.now - p.want) <= 1; }, 8000, 50);
            }
            finally { if (own) jw.scrollTo = orig; else delete jw.scrollTo; }
            const p = scrollOf(id);
            assert.isAtMost(Math.abs(p.now - p.want), 1, s + ": the head row at the top (" + JSON.stringify(p) + "; F1 open " + open("F1")
                + ", head " + idx(id) + ", rows " + cv.rowCount + ", scrollTop " + Math.round(jw.targetElement.scrollTop) + ", scrollTo calls " + calls.join(" ") + ")");
            // A row of the section selected, and the items list on it (MJT ~12:15: "it does not select anything in
            // the center pane"); My Library and Feeds their own rows (MJT ~14:40, "Yes, Feeds row").
            const ownRow = s === "lib" ? "L" + LIB() : s === "feeds" ? "F1" : null;
            await settle(() => (ownRow ? focusedID() === ownRow : sectionOf(focusedID()) === s) && shownID() === focusedID(),
                s + ": " + (ownRow ? "its own row" : "a row of its section") + " selected, the items list on it (focused " + focusedID() + ", shown " + shownID() + ")");
            assert.deepEqual(selectedIDs(), [focusedID()], s + ": that row alone selected");
            assert.isTrue(open("L" + LIB()) && open("F1") && !gFolded(), s + ": every section open, nothing folded (rows " + rowIDs().length + ")");
            const q = scrollOf(id);
            assert.isAtMost(Math.abs(q.now - q.want), 1, s + ": the head row still at the top after the select (" + JSON.stringify(q) + ")");
        }
        // The Feeds jump in a tree that scrolls: it moved the view (not trivially at 0).
        command(jump("feeds"), false);
        await wvT.waitFor(() => scrollOf("F1").now > 0, 8000, 50);
        // Read after the wait: until 2026-12-26 the message gave the numbers from before it, always 0.
        assert.isAbove(scrollOf("F1").now, 0, "the tree scrolled for the Feeds row (" + JSON.stringify(scrollOf("F1")) + "; focused " + focusedID() + ", shown " + shownID()
            + ", F1 open " + open("F1") + ", head " + idx("F1") + ", rows " + cv.rowCount + ", scrollTop " + Math.round(cv.tree._jsWindow.targetElement.scrollTop) + ")");
    });

    it("a plain click selects: My Library and Feeds their own rows; Group Libraries the row last viewed there in this window, else the first; nothing when it is already selected", async () => {
        await toMyLibrary();
        await openAll();
        // A collection in the group and a second feed (after the first: Zotero sorts feeds by name), viewed by hand.
        let gcoll = /** @type {any} */ (new Zotero.Collection());
        gcoll.name = "wv-lpt group coll"; gcoll.libraryID = group.libraryID;
        await gcoll.saveTx({ skipSelect: true });
        let feed2 = /** @type {any} */ (new Zotero.Feed());
        feed2.name = "wv-left-pane-toolbar zz"; feed2.description = "";
        feed2.url = "https://wv-left-pane-toolbar.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed2.refreshInterval = 24 * 60; feed2.cleanupReadAfter = 60; feed2.cleanupUnreadAfter = 90;
        feed2._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await feed2.saveTx({ skipSelect: true });
        try {
            await settle(() => idx("L" + feed2.libraryID) >= 0 && idx("L" + group.libraryID) >= 0, "fixture: the second feed and the group in the tree");
            const gc = "C" + gcoll.id, f2 = "L" + feed2.libraryID;
            await selectByHand(gc);
            await selectByHand(f2);
            await toMyLibrary();
            assert.notEqual(firstOf("feeds"), f2, "fixture: the second feed is not the first");
            // Group Libraries: the group's collection viewed last, not the first group.
            command(jump("groups"), false);
            await settle(() => focusedID() === gc && shownID() === gc, "Group Libraries: the collection last viewed there (focused " + focusedID() + ", shown " + shownID() + ")");
            // Feeds: its own row, all feeds' items (MJT ~14:40, "Yes, Feeds row"), not the feed viewed last.
            // Zotero runs the tree's select listeners only after the items list has loaded (libraryTree.js
            // _onSelectionChange: await onSelectionChange, then runListeners("select")): wait for that event.
            let f1Selected = false;
            const onF1 = () => { f1Selected = true; };
            cv.onSelect.addListener(onF1);
            try {
                command(jump("feeds"), false);
                await settle(() => focusedID() === "F1" && shownID() === "F1", "Feeds: the Feeds row itself, not the feed last viewed (focused " + focusedID() + ", shown " + shownID() + ")");
                await settle(() => f1Selected, "Feeds: Zotero's select event for the Feeds row");
            }
            finally { cv.onSelect.removeListener(onF1); }
            assert.deepEqual(selectedIDs(), ["F1"], "the Feeds row alone selected");
            // Feeds again, its row already selected: the jump selects nothing. Watched at the tree's own select
            // calls: a select EVENT still on its way from an earlier step landed in an event count in the full
            // sequence (ct9t, Z11, 2026-12-07; the test passed 19/19 alone).
            const calls = [];
            const sel = cv.selection;
            const ownSBI = Object.prototype.hasOwnProperty.call(cv, "selectByID"), origSBI = cv.selectByID;
            const ownSel = Object.prototype.hasOwnProperty.call(sel, "select"), origSel = sel.select;
            cv.selectByID = function (id) { calls.push("selectByID " + id); return origSBI.apply(this, arguments); };
            sel.select = function (i) { calls.push("select " + i); return origSel.apply(this, arguments); };
            try {
                command(jump("feeds"), false);
                await settle(() => { const p = scrollOf("F1"); return Math.abs(p.now - p.want) <= 1; }, "the jump done (the Feeds row at the top)");
                await frame();
            }
            finally {
                if (ownSBI) cv.selectByID = origSBI; else delete cv.selectByID;
                if (ownSel) sel.select = origSel; else delete sel.select;
            }
            assert.deepEqual(calls, [], "the target already selected: no selection change");
            assert.equal(focusedID(), "F1", "still the Feeds row");
            assert.deepEqual(selectedIDs(), ["F1"], "still the Feeds row alone");
            // The remembered row gone: the section's first.
            await toMyLibrary();
            await gcoll.eraseTx();
            gcoll = null;
            command(jump("groups"), false);
            await settle(() => focusedID() === firstOf("groups") && shownID() === focusedID(), "Group Libraries, the remembered collection gone: the first group (focused " + focusedID() + ", first " + firstOf("groups") + ")");
            // My Library: its own row, whatever was viewed in it.
            command(jump("lib"), false);
            await settle(() => focusedID() === "L" + LIB() && shownID() === focusedID(), "My Library: its own row (focused " + focusedID() + ")");
        }
        finally {
            for (const o of [gcoll, feed2]) { try { if (o) await o.eraseTx(); } catch (e) {} }
        }
    });

    it("Alt+click = Show Only: X opened and its row selected (last viewed, else first), the other sections folded; Show All opens them", async () => {
        await toMyLibrary();
        await openAll();
        // Feeds: a feed selected by the plain click's rule (MJT ~12:15, superseding Q1 (a)'s Feeds row), My Library
        // and Group Libraries folded.
        command(jump("feeds"), true);
        await settle(() => sectionOf(focusedID()) === "feeds" && shownID() === focusedID() && open("F1") && !open("L" + LIB()) && gFolded(),
            "Show Only Feeds (focused " + focusedID() + ", rows " + rowIDs().join(" ") + ")");
        await settle(() => { const p = scrollOf("F1"); return Math.abs(p.now - p.want) <= 1; }, "the Feeds row at the top");
        // Group Libraries: a row of the section selected (here the only group: nothing else viewed there), the others folded.
        command(jump("groups"), true);
        await settle(() => focusedID() === "L" + group.libraryID && !gFolded() && !open("L" + LIB()) && !open("F1"),
            "Show Only Group Libraries (focused " + focusedID() + ", rows " + rowIDs().join(" ") + ")");
        // My Library.
        command(jump("lib"), true);
        await settle(() => focusedID() === "L" + LIB() && open("L" + LIB()) && gFolded() && !open("F1"),
            "Show Only My Library (focused " + focusedID() + ", rows " + rowIDs().join(" ") + ")");
        // Show All Sections: everything open, the selection kept.
        await wv._wvLjShowAll(win, colPane());
        await settle(() => open("L" + LIB()) && open("F1") && !gFolded() && focusedID() === "L" + LIB(), "Show All Sections");
    });

    it("the bar's right-click menu on a jump: Go to / Show Only / Show All Sections first, then the bar's own entries", async () => {
        const b = jump("groups");
        const name = Zotero.getString("pane.collections.groupLibraries");
        const pop = doc.getElementById("wv-lt-menu");
        let menu = pop;
        const shownP = /** @type {Promise<void>} */ (new Promise((res) => {
            const on = (ev) => { const p = doc.getElementById("wv-lt-menu"); if (ev.target === p) { doc.removeEventListener("popupshown", on, true); menu = p; res(); } };
            doc.addEventListener("popupshown", on, true);
        }));
        wv._wvLtMenuOpen(win, b, { screenX: 0, screenY: 0, preventDefault() {}, stopPropagation() {} });
        await Promise.race([shownP, wvT.sleep(5000)]); // fixed-wait: a cap on the popup's opening, not a wait.
        menu = doc.getElementById("wv-lt-menu");
        assert.ok(menu, "the bar's menu");
        try {
            const kids = Array.from(menu.children).filter((c) => !c.hidden);
            const ids = kids.map((c) => c.id);
            assert.deepEqual(ids.slice(0, 4), ["wv-lt-mi-jump-goto", "wv-lt-mi-jump-only", "wv-lt-mi-jump-all", "wv-lt-mi-jump-sep"], "the jump entries first: " + ids.join(" "));
            assert.equal(menu.querySelector("#wv-lt-mi-jump-goto").getAttribute("label"), "Go to " + name);
            assert.equal(menu.querySelector("#wv-lt-mi-jump-only").getAttribute("label"), "Show Only " + name);
            assert.equal(menu.querySelector("#wv-lt-mi-jump-all").getAttribute("label"), "Show All Sections");
            assert.isNull(menu.querySelector("#wv-lt-mi-show-home"), "no Home checkbox in D");
            assert.isNull(menu.querySelector("#wv-lt-mi-show-feeds"), "no Feeds-tab checkbox in D (a Settings option)");
        }
        finally { try { menu.hidePopup(); } catch (e) {} }
    });

    it("the jumps' icons centred to 0.5 px, row 1 still 41 px", async () => {
        await frame();
        assert.isAtMost(Math.abs(R(lbar()).height - 41), 0.5, "row 1: 41 px (" + R(lbar()).height + ")");
        for (const s of SECTIONS) {
            const b = jump(s), i = b.querySelector(":scope > .toolbarbutton-icon"), r = R(b), q = R(i);
            const dx = Math.abs((q.left + q.right) / 2 - (r.left + r.right) / 2), dy = Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2);
            assert.isAtMost(dx, 0.5, s + ": |dx| " + dx);
            assert.isAtMost(dy, 0.5, s + ": |dy| " + dy);
            assert.equal(Math.round(q.width), 16, s + ": the 16-px drawing at 16 px");
        }
    });

    it("the narrowest pane: Researchers yields first (hidden), the toggle, the three jumps and Bookmarks ▾ stay", async () => {
        const pp = () => lbar().querySelector(":scope > toolbarbutton[id^='wv-pp-tb-button']");
        await settle(() => pp(), "fixture: the Researchers button on row 1 (its default place in layout D)");
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        try {
            cp.style.width = "320px";
            await frame();
            assert.isTrue(shown(pp()), "at 320 px: Researchers shown");
            cp.style.width = minW + "px";
            await frame();
            const where = "at the narrowest pane (" + Math.round(R(cp).width) + " px)";
            assert.isFalse(shown(pp()), where + ": Researchers hidden, never clipped");
            const keep = [lbar().querySelector("#wv-tb-toggle-collections-pane"), ...SECTIONS.map(jump), lbar().querySelector(":scope > .wv-bm-tb-button")];
            const lb = R(lbar());
            for (const el of keep) {
                assert.isTrue(shown(el), where + ": " + (el && (el.id || el.className)) + " shown");
                assert.isAtMost(R(el).right, lb.right + 0.5, where + ": " + el.id + " inside row 1");
                assert.isAtLeast(R(el).width, 27.5, where + ": " + el.id + " at its full width (" + R(el).width + ")");
            }
        }
        finally { cp.style.width = widthWas; }
    });

    // Red before the fix (G-20261220-7): a 188.5-px rule counted three jumps whatever was shown, so without a feed the
    // Researchers button was missing at Zotero's default 200-px pane, with room for it.
    it("at the narrowest pane with one jump gone: Researchers shown, inside row 1; the jump back: hidden again", async () => {
        const pp = () => lbar().querySelector(":scope > toolbarbutton[id^='wv-pp-tb-button']");
        await settle(() => pp(), "fixture: the Researchers button on row 1");
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        const map = cv._rowMap, f1 = map.F1;
        try {
            cp.style.width = minW + "px";
            await frame();
            assert.isFalse(shown(pp()), "fixture: three jumps, no room for Researchers");
            // The tree without its Feeds head row, as in a profile with no feed.
            delete map.F1;
            wv._wvLjRowsChanged(cv);
            await frame();
            assert.isFalse(shown(jump("feeds")), "fixture: the Feeds jump gone");
            assert.isTrue(shown(pp()), "two jumps: Researchers shown at " + Math.round(R(cp).width) + " px");
            assert.isAtMost(R(pp()).right, R(lbar()).right + 0.5, "inside row 1");
            for (const el of [jump("lib"), jump("groups"), lbar().querySelector(":scope > .wv-bm-tb-button")]) {
                assert.isTrue(shown(el), (el && (el.id || el.className)) + " shown");
                assert.isAtLeast(R(el).width, 27.5, (el && (el.id || el.className)) + " at its full width");
            }
            map.F1 = f1;
            wv._wvLjRowsChanged(cv);
            await frame();
            assert.isTrue(shown(jump("feeds")), "the Feeds jump back");
            assert.isFalse(shown(pp()), "Researchers yields again");
        }
        finally {
            map.F1 = f1;
            try { wv._wvLjRowsChanged(cv); } catch (e) {}
            cp.style.width = widthWas;
        }
    });
});
