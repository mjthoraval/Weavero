/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, Services, wvT */

// The funnel above the collections pane (src/modules/coll-funnel.ts; MJT 2026-11-27, "a filter
// funnel above the collections pane, to be able to filter faster the normal collections, saved
// searches, Feeds, ..." and "the ability to use the filter as default in the collections pane,
// same as for the annotations pane of the reader"; plan work/collfunnel-plan-2026-11-27.md).
// A funnel in the collections toolbar, three chip rows -- kinds, libraries, Weavero's sections --,
// a click shows only, Alt+click hides, the rows AND together and with Zotero's own search box; per
// window, kept with the window's session; Use as Default / Reset to Default as in the annotations
// pane. Every check reads the pane's own collection tree. Local fixtures only (a group made the way
// Zotero's own tests make one, support.js createGroup; the runner never syncs), erased at the end.

describe("Weavero — the funnel above the collections pane", function () {
    this.timeout(240000);
    let wv, win, doc, cv, L, G, F, colA, colB, colBkid, colG, srch, trashWas, focusWas, bmpWas = null;
    // The bookmarks layout this spec runs under (bm-layouts.ts, the setting `bookmarksLayout`, a trial since
    // 2026-12-05; the default since 2026-12-06, set anyway): set in `before`, put back in `after` (a user value kept, else cleared).
    const LAYOUT = "weavero.bookmarksLayout";
    let layoutHad;
    const layoutSet = (id) => {
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, id);
    };
    const layoutBack = () => {
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
    };
    // The funnel's PLACEMENT tests (where it sits, when it is put away, its 20-px glyph, a further library
    // tab) assert coll-funnel.ts CF_CSS rules (a)-(c): the collections toolbar WITHOUT the column's tabs. With
    // the tabs' strip, left-tabs.ts puts the funnel right of the magnifier at row 2's end, shown in every state
    // (MJT 2026-12-05, 1.3.0-lefttabs.2), and left-tabs.spec.js checks that ("the magnifier never moves ...
    // the funnel right of it"). These tests predate the layouts and went red on both legs once `before` forced
    // the tabs (bmlT2, bmlT7: "expected 265 to be at most 209.5", "no funnel shown", "expected 56 to be at most
    // 1"; green on devline, gfB1): they ran under classic with no strip, their assertions unchanged; since that
    // layout was archived (2026-12-06), under v125, the same toolbar (the Bookmarks button, no strip).
    const colPaneEl = () => wvT.lib().wvViewEl(doc, "zotero-collections-pane");
    const stripEl = () => wvT.lib().wvViewEl(doc, "zotero-collections-toolbar").closest("[id^='zotero-collections-pane']").querySelector(":scope > .wv-lt-bar > .wv-lt-strip");
    const layoutOf = () => colPaneEl().getAttribute("data-wv-bm-layout");
    /** `fn` as a test body run under the v125 layout, then back on the spec's own (the tabs).
     *  @param {(this: Mocha.Context) => Promise<void>} fn */
    const underV125 = (fn) => /** @this {Mocha.Context} */ async function () {
        const ctx = this;
        await wvT.withPref(LAYOUT, "v125", async () => {
            // v125 draws no list: the column carries no layout attribute (bookmarks-pane.spec.js "a layout without a list").
            await settle(() => wv._wvBmLayout().id === "v125" && layoutOf() !== "tabs" && !stripEl(), "fixture: the v125 layout, no strip in the toolbar (layout " + layoutOf() + ")");
            await fn.call(ctx);
        });
        await settle(() => layoutOf() === "tabs" && !!stripEl(), "fixture: back on the tabs layout, its strip (layout " + layoutOf() + ")");
    };
    // The window's bookmarks state as the spec found it, on the tabs' Collections tab (bm-layouts.ts shape).
    const bmpColl = () => Object.assign({}, bmpWas || {}, { by: Object.assign({}, (bmpWas && bmpWas.by) || {}, { tabs: {} }) });
    const made = [];
    const P = "WVCF ";
    const DEF = "weavero.collFunnelDefault";
    const SHOW = ["collFunnelShowCollections", "collFunnelShowSearches", "collFunnelShowFeeds", "collFunnelShowSpecial", "collFunnelShowFolders"];
    const VIRTUAL = ["recentlyRead", "publications", "duplicates", "unfiled", "retracted", "trash"];
    const B = Services.prefs.getBranch("extensions.zotero.");

    const rowsOf = (t = cv) => { const out = []; for (let i = 0; i < t.rowCount; i++) { const r = t.getRow(i); if (r && r !== t._hiddenFocusedRow) out.push(r); } return out; };
    const typesOf = (t = cv) => rowsOf(t).map(r => r.type);
    const has = (id, t = cv) => rowsOf(t).some(r => r.id === id);
    const shape = (t = cv) => rowsOf(t).map(r => r.id).join(" ");
    const settle = async (pred, what, ms = 10000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 60);
        let f = null;
        try { f = focusedID(); } catch (e) {}
        assert.ok(ok, what + " (rows: " + shape() + "; focused: " + f + ")");
    };
    const focusedID = (t = cv) => { const r = t.getRow(t.selection.focused); return r ? r.id : null; };
    const gKey = () => "g" + G.groupID;
    const set = (st, w = win) => wv._wvCfSetState(w, st);
    const kinds = (inc, exc) => ({ kinds: { inc: inc || [], exc: exc || [] } });
    // The boxes first: each one cleared rewrites the default from the boxes (the Settings
    // direction of the sync); the default last, so nothing of this spec stays.
    const clearPrefs = () => {
        for (const k of [...SHOW.map(s => "weavero." + s), DEF]) { try { if (B.prefHasUserValue(k)) B.clearUserPref(k); } catch (e) {} }
    };
    /** What the funnel holds for this window, for a failure's message. */
    const diag = () => {
        try {
            return JSON.stringify({ own: win._wvCf, wired: wv._wvCfWired(win), on: wv._wvCfOn(), st: wv._wvCfState(win),
                trees: wv._wvCfTreesOf(win).length, excl: wv._wvCfExcludes(colA, cv, win), inc: cv._includedInTree(colA),
                gen: wv._wvCfGen, watching: wv._wvCfWatching });
        } catch (e) { return "diag err " + e; }
    };
    /** An awaited Zotero call, bounded: a call that never settles fails here, named, with the tree's
     *  state, instead of at Mocha's timeout with nothing (1.3.0-lefttabs ltbT5 on Zotero 10.0.8: a
     *  240-s timeout with no machine lag, then an empty tree for every test after it). */
    const step = async (name, p, ms = 30000) => {
        let done = false, out;
        const run = Promise.resolve(p).then(v => { done = true; out = v; }, e => { done = true; throw e; });
        await Promise.race([run, wvT.sleep(ms)]);   // a bound, not a wait: `run` ends it first when it settles
        if (!done) {
            run.catch(() => {});
            let st = "";
            try { st = "rows: " + shape() + "; focused: " + focusedID() + "; selectEventsSuppressed: " + cv.selection.selectEventsSuppressed + "; DB in transaction: " + Zotero.DB.inTransaction(); } catch (e) { st = "state err " + e; }
            assert.fail(name + ": never settled in " + (ms / 1000) + " s (" + st + ") [" + diag() + "]");
        }
        await run;
        return out;
    };
    /** A row selected now reaches the listeners of Zotero's select event. The selects before it are answered first
     *  (a reload's release is one): an event of theirs coming after the click passed for the click's. Zotero gives
     *  the event once its handler (onCollectionSelected) has shown the row's list. The first row not selected is Recently
     *  Read: its list has columns of its own, so Zotero writes and reads its file of columns on the way -- the
     *  likely cause of a run where 5 s for the event were not enough (Zotero 10.0.11, 2026-12-24). So the
     *  handler's own end is waited for first: the call here queues behind it (Zotero.serial). */
    const selectReaches = async (when) => {
        let idx = -1;
        for (let i = 0; i < cv.rowCount; i++) { if (cv.isSelectable(i) && !cv.selection.isSelected(i)) { idx = i; break; } }
        assert.isAtLeast(idx, 0, "fixture: a row to select (rows: " + shape() + ")");
        const id = cv.getRow(idx).id, zp = win.ZoteroPane, view = zp.libraryView || zp;
        const listOn = () => ((view.itemsView || zp.itemsView).collectionTreeRows || []).map((r) => r.id).join(" ");
        await step("Zotero's answer to the selects before one " + when, view.onCollectionSelected());
        await new Promise((r) => { win.setTimeout(r, 0); });   // their events come in the same turn as the answer.
        const heard = [];
        const onSel = () => { heard.push(listOn()); };
        cv.onSelect.addListener(onSel);
        try {
            cv.selection.select(idx);
            await step("Zotero's own answer to a select " + when, view.onCollectionSelected());
            assert.isOk(await wvT.waitFor(() => heard.includes(id) || null, 5000, 20), "a select " + when + " fires Zotero's select event (row: "
                + id + "; heard with the list on: [" + heard.join(", ") + "]; the list now on: " + listOn() + "; rows: " + shape() + ")");
        }
        finally { cv.onSelect.removeListener(onSel); }
    };
    /** Back to everything shown. Strict (the fixture's, the `after`'s): a failure is the
     *  test's. From a test's `finally` (`strict` false): never thrown, so the test's own
     *  failure is the one reported -- a `finally` that throws replaces it (2026-11-27: the
     *  teardown test showed this reset's message for an earlier "every row back"). */
    const reset = async (strict = true) => {
        clearPrefs();
        // The Bookmarks pane as the spec found it, on the Collections tab (the tree shown). Before the
        // column's tabs the suite kept the pane folded (000-helpers.spec.js root hook): open, it took
        // 180 px from the collections tree, and the specs after this one (collection-open-in-window,
        // group-libraries-fold, hidden-collections) found their rows out of the virtualized list
        // (tree 142 px on Zotero 11, 108 px on Zotero 10, runner window 600 px; 1.3.0-collfunnel.4).
        try { if (wv._wvBmpOn()) wv._wvBmpRestore(win, bmpColl()); } catch (e) {}
        await set(null);
        // Weavero's deferred redraws of the trees over before the next test: an edit of the
        // saved-search folders redraws every tree 30 ms later (search-folders.ts _wvSfRefreshAll),
        // then one pass through each tree's reload queue, which waits for a reload in flight
        // (_wvSfReload). "Weavero's sections"' folder deletion in its `finally` redrew the tree
        // while the next test's cv.setFilter rebuilt it (gfB1 Z11, 2026-12-05).
        await wvT.waitFor(() => !wv._wvSfRefreshPending || null, 2000, 20);
        try { await wv._wvCfRefreshWin(win); } catch (e) {}
        const ok = await wvT.waitFor(() => { try { return (has("C" + colA.id) && has("S" + srch.id)) || null; } catch (e) { return null; } }, 10000, 60);
        const msg = "back to everything (rows: " + shape() + ") [" + diag() + "]";
        if (strict) assert.ok(ok, msg);
        else if (!ok) Zotero.debug("[wv-test] coll-funnel reset: " + msg);
    };
    const mkGroup = async (name) => {
        const g = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        g.id = Zotero.Utilities.rand(100000, 1000000); g.name = name; g.description = "";
        g.editable = true; g.filesEditable = true; g.version = Zotero.Utilities.rand(1000, 10000); g.archived = false;
        await g.saveTx();
        made.push(g);
        return g;
    };
    const mkCollection = async (name, libraryID, parentID) => {
        const c = /** @type {any} */ (new Zotero.Collection());
        c.name = name; c.libraryID = libraryID;
        if (parentID) c.parentID = parentID;
        await c.saveTx();
        made.unshift(c);
        return c;
    };

    // The Feeds tab off, set explicitly (leftTabFeeds, on by default since 2026-12-06):
    // on, the Collections tab's tree leaves the Feeds row and the feeds out, and the funnel has no Feeds chip. This spec holds the column without it; feeds-tab.spec.js holds it on.
    let feedsHad;
    before(async function () {
        feedsHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.leftTabFeeds") ? Zotero.Prefs.get("weavero.leftTabFeeds") : undefined;
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        assert.ok(await wvT.waitFor(() => !Zotero.getMainWindow().document.querySelector(".wv-lt-tab-feeds") || null, 8000, 50), "fixture: the Feeds tab off, no [Feeds] button");
    });

    before(async function () {
        this.timeout(90000);
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvCfOn", "_wvCfState", "_wvCfSetState", "_wvCfChip", "_wvCfCapture", "_wvCfRestore", "_wvCfUseAsDefault",
            "_wvCfResetToDefault", "_wvCfClear", "_wvCfRefreshWin", "_wvCfRenderPanel", "_wvCfWire", "_wvCfTeardown", "_wvCfDefaultLibsText",
            "_wvCfDefaultResetLibs", "_wvCfFoldersOff"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        cv = win.ZoteroPane.collectionsView;
        L = Zotero.Libraries.userLibraryID;
        assert.isTrue(wv._wvCfOn(), "fixture: the trial is on in a pre-release build (devOnly)");
        // The tabs layout; the placement tests: `underV125`.
        layoutSet("tabs");
        // The Feeds tab off again under it: leftTabFeeds' default follows the layout (prefs-table.ts
        // layoutDef; false in "Button and Section" since layout D, 2026-12-07), and the first `before`'s
        // false, equal to that default, left no user value -- so the tabs layout's default (true) put the
        // Feeds tab back, and this tree showed only the Feeds row (ct8e, 2026-12-07).
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        assert.ok(await wvT.waitFor(() => (Zotero.Prefs.get("weavero.leftTabFeeds") === false && !doc.querySelector(".wv-lt-tab-feeds:not([hidden])")) || null, 8000, 50), "fixture: the Feeds tab off under the tabs layout");
        try { if (wv._wvBmpOn()) bmpWas = wv._wvBmpCapture(win) || null; } catch (e) {}
        clearPrefs();
        try { focusWas = Services.focus.activeWindow; } catch (e) {}
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        G = await mkGroup(P + "group");
        colA = await mkCollection(P + "Alpha", L);
        colB = await mkCollection(P + "Beta", L);
        colBkid = await mkCollection(P + "Beta kid zqk", L, colB.id);
        colG = await mkCollection(P + "In group", G.libraryID);
        srch = /** @type {any} */ (new Zotero.Search());
        srch.libraryID = L; srch.name = P + "Search zqs";
        srch.addCondition("title", "contains", "wv-cf-nothing-matches-this");
        await srch.saveTx();
        made.unshift(srch);
        F = /** @type {any} */ (new Zotero.Feed());
        F.name = P + "feed"; F.description = ""; F.url = "http://wv-cf-test.invalid/feed.rss";
        F.refreshInterval = 12; F.cleanupReadAfter = 2; F.cleanupUnreadAfter = 30;
        await F.saveTx();
        made.unshift(F);
        // The Trash row through Zotero's own setting, never an item in it: an item saved or
        // erased starts Zotero's sync reminder 5 s later in a profile without sync
        // (zoteroPane.js initSyncReminders -> showSetUpSyncReminder), a 35-px banner above the
        // panes that stays and shrank the next spec's tree (seen 2026-11-27).
        trashWas = B.prefHasUserValue("showTrashWhenEmpty") ? B.getBoolPref("showTrashWhenEmpty") : null;
        B.setBoolPref("showTrashWhenEmpty", true);
        await wv._wvCfSetState(win, null);
        await settle(() => has("C" + colA.id) && has("S" + srch.id) && has("L" + G.libraryID) && has("F1") && has("T" + L), "fixture: every kind in the tree");
        await cv.selectLibrary(L);
    });

    /** A line in the run's log (the wv-test channel the failure lines use), not only in
     *  Zotero's debug output. */
    const say = (line) => {
        try { Zotero.debug(line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
    };
    /** Where the main window's collections tree and its select pipeline stand, for a failure's
     *  line. gfB1 Z11 (2026-12-05): a setFilter never settled and nothing resumed it for the rest
     *  of the run, though the funnel's reloads flipped the select flag again and again -- so
     *  either no select event reached the tree's listeners any more (libraryView's
     *  onCollectionSelected is Zotero.serial, and `_onSelectionChange` awaits it before
     *  `runListeners('select')`: one call that never returns blocks every later event; or the
     *  tree's `_editing` row returns early), or a promise of Weavero's own never settled (the
     *  folders' reload queue, the fold's hold). Each step bounded at 3 s; the flag is flipped
     *  only when the events are live, as Zotero's own release does (review of 3c774b32, B1). */
    const pipelineProbe = async () => {
        const out = {};
        // fixed-wait: a bound, not a wait -- the race ends as soon as the promise settles
        const within = (p, ms) => Promise.race([Promise.resolve(p).then(() => "settled", (e) => "threw " + e), wvT.sleep(ms).then(() => "PENDING after " + ms + " ms")]);
        try {
            out.filter = cv._filter;
            out.suppressed = cv.selection.selectEventsSuppressed;
            out.focused = focusedID();
            out.hiddenFocused = cv._hiddenFocusedRow ? cv._hiddenFocusedRow.id : null;
            out.rows = shape();
            out.editing = cv._editing ? String(cv._editing.id) : null;
            const zp = win.ZoteroPane;
            const iv = zp && zp.itemsView;
            out.items = iv && iv.collectionTreeRows ? iv.collectionTreeRows.map((r) => r.id).join(" ") : null;
            out.hold = typeof wv._wvGfZopDiag === "function" ? wv._wvGfZopDiag(cv) : "n/a";
            out.queue = typeof wv._wvSfReloadDiag === "function" ? wv._wvSfReloadDiag(cv) : "n/a";
            out.foldersRedrawPending = !!wv._wvSfRefreshPending;
            const lv = zp && (zp.libraryView || zp);
            out.onCollectionSelected = lv && typeof lv.onCollectionSelected === "function"
                ? await within(lv.onCollectionSelected(), 3000) : "n/a";
            if (!cv.selection.selectEventsSuppressed) {
                const ev = cv.waitForSelect();
                cv.selection.selectEventsSuppressed = true;
                cv.selection.selectEventsSuppressed = false;
                out.selectEvent = await within(ev, 3000);
            }
            else out.selectEvent = "not tried: the events are suppressed";
        }
        catch (e) { out.err = String(e); }
        return JSON.stringify(out);
    };
    let probes = 0;
    const PROBES_MAX = 4;

    // A test that timed out never ran its `finally`: a collections search text it gave the tree
    // stayed, and every test after it read only the rows that text matches (gfB1 Z11, 2026-12-05:
    // "rows: L1 S1" in the next 20 tests). Each test starts with no search text; bounded, as a
    // setFilter that never settles is how such a test ended. Said in the run's log with the
    // probe above: swallowed, the next occurrence would hide its cause again (review N1).
    beforeEach(async function () {
        try {
            if (cv && typeof cv._isFilterEmpty === "function" && !cv._isFilterEmpty()) {
                const probe = probes < PROBES_MAX ? (probes++, await pipelineProbe()) : "(probe cap reached)";
                say("[wv-test] coll-funnel: a collections search text left by an earlier test, cleared: " + probe);
                let settled = false;
                const p = cv.setFilter("");
                p.then(() => { settled = true; }, () => { settled = true; });
                // fixed-wait: a bound, not a wait -- the race ends as soon as setFilter settles
                await Promise.race([p, wvT.sleep(10000)]);
                if (!settled) say("[wv-test] coll-funnel: its clearing setFilter(\"\") did not settle in 10 s");
            }
        } catch (e) {}
    });

    // The state of the tree's select pipeline when a test fails, in the run's log (review B1:
    // a failure line alone cannot tell a lost event from a blocked pipeline).
    afterEach(async function () {
        try {
            const t = this.currentTest;
            if (!t || t.state !== "failed" || probes >= PROBES_MAX) return;
            probes++;
            say("[wv-test] coll-funnel failure probe, " + t.title + ": " + await pipelineProbe());
        } catch (e) {}
    });

    after(async function () {
        this.timeout(60000);
        try { await reset(); } catch (e) {}
        // Whatever happened above, nothing of the funnel stays for the specs after this one.
        clearPrefs();
        try { if (win._wvCf !== undefined) delete win._wvCf; } catch (e) {}
        try { if (wv._wvBmpOn()) wv._wvBmpRestore(win, bmpWas); } catch (e) {}
        layoutBack();
        try { wv._wvCfWire(win); await wv._wvCfRefreshWin(win); } catch (e) {}
        for (const o of made) { try { await o.eraseTx(); } catch (e) {} }
        try {
            if (trashWas === null) { if (B.prefHasUserValue("showTrashWhenEmpty")) B.clearUserPref("showTrashWhenEmpty"); }
            else if (trashWas !== undefined) B.setBoolPref("showTrashWhenEmpty", trashWas);
        } catch (e) {}
        // A tree without this spec's group: Zotero leaves the Group Libraries heading of an
        // erased last group until its next refresh.
        try { await wv._wvCfRefreshWin(win); } catch (e) {}
        try { await cv.selectLibrary(L); } catch (e) {}
        // The focus back where it was (the runner's own window): the two-window tests focus the
        // main window, and Zotero then lets that window's tree follow every collection added
        // or removed elsewhere -- hidden-collections.spec.js's manager tests moved its
        // selection to the Duplicates row, scrolled its rows out of sight and failed after
        // this spec only (probed test by test, 2026-11-27).
        try {
            if (focusWas && !focusWas.closed && Services.focus.activeWindow !== focusWas) {
                await wvT.waitFor(() => Services.focus.activeWindow === focusWas || (focusWas.focus(), null), 3000, 100);
            }
        } catch (e) {}
    });

    after(function () {
        try { if (feedsHad === undefined) Zotero.Prefs.clear("weavero.leftTabFeeds"); else Zotero.Prefs.set("weavero.leftTabFeeds", feedsHad); } catch (e) {}
    });

    it("the funnel sits in the collections toolbar after the spacer, before Zotero's search toggle; off, it goes", underV125(async function () {
        const lib = wvT.lib();
        const bar = lib.wvViewEl(doc, "zotero-collections-toolbar");
        const btn = bar.querySelector(".wv-cf-tb-button");
        assert.ok(btn, "a funnel button in the toolbar");
        assert.equal(btn.getAttribute("type"), "menu", "a menu button: its panel toggles natively");
        const panel = btn.querySelector(":scope > panel");
        assert.ok(panel, "its panel is its child");
        const sbtn = bar.querySelector("[id^='zotero-tb-collections-search']");
        const box = sbtn.parentNode === bar ? sbtn : sbtn.parentNode;
        assert.strictEqual(btn.nextElementSibling, box, "right before Zotero's search toggle");
        assert.equal(btn.previousElementSibling && btn.previousElementSibling.localName, "spacer", "after the spacer");
        // After Weavero's other buttons there (Bookmarks, then Researchers: people-toolbar.ts; with the
        // column's tabs, left-tabs.ts, the strip sits in row 1, Weavero's own bar above this toolbar,
        // since 2026-12-06's header redesign: none of these is then in this toolbar, and the loop checks nothing).
        const kids = [...bar.children];
        for (const id of ["wv-bookmarks-toolbar-button", "wv-pp-tb-button", "wv-lt-strip"]) {
            const other = bar.querySelector(":scope > #" + id + ", :scope > [id^='" + id + "-tab-'], :scope > .wv-lt-strip > #" + id);
            const top = other && other.parentNode !== bar ? other.parentNode : other;
            if (top) assert.isBelow(kids.indexOf(top), kids.indexOf(btn), id + " comes before the funnel");
        }
        // Weavero's funnel, as the items toolbar draws it (MJT 2026-11-29, screenshot: the bare
        // glyph, no stem, no ▾): Zotero's artwork, the amber stem pulled over it, the ▾ beside it
        // in a 28-px button, the lit dot on the icon's corner. In the narrowest pane the button
        // gives way first, down to its glyph's 20 px (coll-funnel.ts CF_CSS, 1.3.0-beta.1 gates
        // 2026-11-28), the ▾ gone, and Zotero's magnifier stays inside the toolbar
        // (test/collections-pane-toggle.spec.js checks the row there, closed and open).
        // FAILS on 1.3.0-dev.115 (no stem, no ▾, 40 px at 300).
        const icon = btn.querySelector(":scope > .toolbarbutton-icon");
        const stem = btn.querySelector(":scope > .wv-filter-stem");
        const marks = btn.querySelectorAll(":scope > .toolbarbutton-menu-dropmarker");
        const dot = btn.querySelector(":scope > .wv-cf-dot");
        assert.ok(icon && stem && dot, "the icon, the stem and the dot");
        assert.equal(icon.getAttribute("src"), "chrome://zotero/skin/16/universal/filter.svg", "Zotero's own funnel artwork");
        assert.equal(stem.getAttribute("src"), icon.getAttribute("src"), "the stem: a copy of the same artwork");
        assert.equal(marks.length, 1, "one ▾");
        const mark = marks[0];
        const ss = win.getComputedStyle(stem);
        // WV_AMBER_LIGHT #b07400 (since g5cf.6, MJT 2026-12-10 16:23), WV_AMBER_DARK #fbbf24.
        assert.include(["rgb(176, 116, 0)", "rgb(251, 191, 36)"], ss.fill, "the stem is Weavero's amber (light or dark)");
        assert.match(ss.clipPath, /^inset\(44%( 0px)*\)$/, "clipped to the stem");
        const R = (el) => el.getBoundingClientRect();
        const rbox = (r) => [r.left, r.top, r.width, r.height].map(x => Math.round(x * 2) / 2).join(",");
        const colPane = lib.wvViewEl(doc, "zotero-collections-pane");
        const widthWas = colPane.style.width;
        const minW = parseFloat(win.getComputedStyle(colPane).minWidth);
        try {
            // Measured LIT (Feeds hidden): with the search closed and nothing filtered the funnel is put
            // away (1.3.0-searchfunnel, "one magnifier, the funnel in the field" -- the tests after this
            // one), so row 1 holds it only while a filter is on. Until 1.3.0-dev.118 it was measured
            // unlit, the dot's class added by hand for its own asserts.
            await set(kinds([], ["feeds"]));
            await settle(() => btn.classList.contains("wv-cf-active"), "fixture: a filter on, the funnel lit");
            for (const w of [300, minW]) {
                colPane.style.width = w + "px";
                await new Promise(res => win.requestAnimationFrame(() => win.setTimeout(res, 60)));
                const b = R(btn), i = R(icon), s = R(stem), m = R(mark), sr = R(sbtn).right, br = R(bar).right;
                const at = "a " + w + "-px pane: button " + rbox(b) + " icon " + rbox(i) + " stem " + rbox(s) + " marker " + rbox(m)
                    + ", the magnifier ends at " + sr + ", the toolbar at " + br;
                Zotero.debug("[wv-test] coll-funnel look: " + at);
                assert.isAtMost(sr, br + 0.5, "the magnifier inside the toolbar: " + at);
                assert.isAtMost(Math.abs(s.left - i.left) + Math.abs(s.top - i.top) + Math.abs(s.width - i.width), 0.5, "the stem lies exactly over the icon: " + at);
                assert.isAtLeast(i.left, b.left - 0.5, "the icon inside the button: " + at);
                assert.isAtMost(i.right, b.right + 0.5, "the icon inside the button: " + at);
                if (w === 300) {
                    assert.equal(Math.round(b.width), 28, "28 px where the row has room: " + at);
                    assert.equal(Math.round(m.width), 8, "the ▾ shown: " + at);
                    assert.isAtLeast(m.left, i.right - 0.5, "the ▾ beside the icon, not over it: " + at);
                    assert.isAtMost(m.right, b.right + 0.5, "the ▾ inside the button: " + at);
                    assert.isAtMost(Math.abs((m.top + m.bottom) / 2 - (i.top + i.bottom) / 2), 1, "the ▾ centred on the icon: " + at);
                    // The lit dot on the icon's top corner (where filter.ts puts the items funnel's).
                    const d = R(dot);
                    assert.isAtMost(Math.abs(d.right - (i.right + 2)), 1, "the dot on the icon's corner, not the button's edge (dot " + rbox(d) + "): " + at);
                    assert.isAtMost(Math.abs(d.top - (i.top - 1)), 1, "the dot on the icon's top (dot " + rbox(d) + "): " + at);
                }
                else {
                    assert.isAtMost(b.width, 20.5, "the narrowest pane: the funnel gives way to its glyph: " + at);
                    assert.isAtLeast(b.width, 19.5, "the narrowest pane: never below the glyph: " + at);
                    assert.isTrue(m.width < 0.5 || m.left >= b.right - 2.5, "the narrowest pane: the ▾ gone: " + at);
                }
            }
        }
        finally { colPane.style.width = widthWas; await reset(false); }
        await wvT.withPref("weavero.collectionsFunnel", false, async () => {
            await settle(() => !doc.querySelector(".wv-cf-tb-button"), "off: no button");
        });
        await settle(() => !!lib.wvViewEl(doc, "zotero-collections-toolbar").querySelector(".wv-cf-tb-button"), "on again: the button is back");
    }));

    // ---- One magnifier, the funnel in the field (MJT 2026-12-01: "One magnifier, funnel in the field"; plan
    // work/searchfunnel-ground-truth-2026-12-02.json). Zotero's magnifier ends row 1 and never moves; the funnel
    // ends the line of the search field the magnifier opens; ONE rule for a filter that is on: a lit funnel is
    // never hidden -- field closed, it sits right before the magnifier. In every library view since
    // 2026-12-05 (the fence to the window's first view lifted): the last test of this group measures a second
    // library tab against the first (Zotero 11).

    const cfBar = () => doc.getElementById("zotero-collections-toolbar");
    const cfField = () => doc.getElementById("zotero-collections-search");
    const cfMagnifier = () => doc.getElementById("zotero-tb-collections-search");
    const cfFunnel = () => cfBar().querySelector(":scope > .wv-cf-tb-button");
    const cfR = (el) => el.getBoundingClientRect();
    const cfShown = (el) => !!el && win.getComputedStyle(el).display !== "none" && cfR(el).width > 0;
    const cfFrame = () => new Promise(res => win.requestAnimationFrame(() => win.setTimeout(res, 60)));
    const cfSearchOpen = () => cfField().classList.contains("visible");
    /** The search closed, empty, and past the 350 ms in which the magnifier takes a click for the gesture
     *  that closed it (pane.ts _wvWireCollectionsSearchToggle). */
    const cfSearchClose = async () => {
        const field = cfField();
        if (cfSearchOpen()) { field.value = ""; try { field.blur(); } catch (e) {} win.ZoteroPane.hideCollectionSearch(); }
        await settle(() => !cfSearchOpen(), "the collections search closed");
        await wvT.sleep(450);   // fixed-wait: the magnifier swallows a click for 350 ms after a close
    };
    const cfSearchOpenNow = async () => {
        cfMagnifier().click();
        await settle(() => cfSearchOpen(), "the collections search opened");
        await wvT.sleep(300);   // fixed-wait: Zotero enables and focuses the box 250 ms after it opens (libraryView.js)
    };

    it("a press on the funnel keeps the empty collections search open while its panel is open; the panel closed, the empty box closes", async function () {
        // FAILS on 1.3.0-dev.118: nothing holds the box -- a blur closes it when empty, and with the funnel
        // at the field's end the funnel would go from under the pointer at its first press.
        // A scripted press moves no focus: the blur is made by hand. But it DOES bring the panel: the funnel
        // is a `type="menu"` toolbarbutton, and Gecko toggles such a button's popup at a primary mousedown
        // whose original target is the button, trusted or not, unless its default is cancelled
        // (XULButtonElement::PostHandleEvent / PostHandleEventForMenus -> ToggleMenuState; the open is a
        // runnable, so the panel shows just after the press; measured on Zotero 11 and 10, headless Linux,
        // 2026-12-02, run sfdiag1 at 54cee50f). Where it does not show, the panel is opened as
        // Gecko opens it. So a press no panel comes of is one whose default is cancelled. Until 2026-12-02 this
        // test took every scripted press for one that opens nothing: its last press brought the panel, the
        // panel's hold stayed -- as it must -- and the test waited for a let-go that was not due ("no panel
        // came of the press: the hold let go", Zotero 11 and 10, headless Linux). The order of a real press
        // (mousedown, blur, panel) is the hand check's.
        const field = cfField(), btn = cfFunnel();
        assert.ok(field && cfMagnifier() && btn, "fixture: the first view's search box, its magnifier, the funnel");
        /** @type {any} */
        const panel = btn.querySelector(":scope > panel");
        const press = (type) => { const ev = new win.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }); btn.dispatchEvent(ev); return ev; };
        /** A press whose default is cancelled, as a listener of the page would: Gecko opens no panel for it. */
        const pressCancelled = () => {
            const cancel = (ev) => ev.preventDefault();
            btn.addEventListener("mousedown", cancel);
            try { return press("mousedown"); }
            finally { btn.removeEventListener("mousedown", cancel); }
        };
        const held = () => btn.classList.contains("wv-cf-hold");
        // What a blur inside the window does: the real one where the runner's window has the focus, and the
        // event itself for a window that never gets it (no focus event fires there at all).
        const blur = () => { try { field.blur(); } catch (e) {} field.dispatchEvent(new win.FocusEvent("blur")); };
        const stays = async (what) => {
            await wvT.sleep(150);   // fixed-wait: a close would come within Zotero's 50 ms; none must
            assert.isTrue(cfSearchOpen(), what);
        };
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        // Weavero's blur stand-in keeps the box while the WINDOW has no focus; the runner's never has it.
        Object.defineProperty(doc, "hasFocus", { value: () => true, configurable: true });
        try {
            await cfSearchClose();
            await cfSearchOpenNow();
            field.focus();
            press("mousedown");
            assert.isTrue(held(), "the press holds the box");
            blur();
            await stays("the empty box stays open under the press");
            const byPress = panel.state;
            if (byPress === "closed") panel.openPopup(btn, "", 0, 0, false, false);   // "": its own position, as a press opens it (cfPlace)
            assert.ok(await wvT.waitFor(() => panel.state === "open" || null, 5000, 50), "the panel opened (after the press it was " + byPress + ")");
            assert.isTrue(held(), "held while the panel is open");
            // The release of the press that brought the panel: the hold is the open panel's, it stays.
            press("mouseup");
            await stays("the empty box stays open after the release, the panel open");
            assert.isTrue(held(), "the release leaves the open panel its hold");
            assert.isTrue(cfShown(btn), "the funnel shown under its panel");
            blur();
            await stays("the empty box stays open while the panel is open");
            panel.hidePopup();
            await settle(() => !held(), "the panel closed: the hold let go");
            await settle(() => !cfSearchOpen(), "the panel closed: the empty box closes");
            // A press that opens no panel lets go by itself, at its release: nothing stays held.
            await cfSearchClose();
            await cfSearchOpenNow();
            const down = pressCancelled();
            const said = () => "(panel " + panel.state + "; the press cancelled: " + down.defaultPrevented + ", trusted: " + down.isTrusted + ")";
            assert.isTrue(held(), "held again");
            assert.equal(panel.state, "closed", "fixture: no panel comes of a press whose default is cancelled " + said());
            press("mouseup");
            assert.ok(await wvT.waitFor(() => !held() || null, 10000, 60), "no panel came of the press: the hold let go at its release " + said());
            // ... or when the pointer leaves the funnel with the button still down.
            pressCancelled();
            assert.isTrue(held(), "held a third time");
            btn.dispatchEvent(new win.MouseEvent("mouseleave", { bubbles: false, cancelable: false }));
            assert.ok(await wvT.waitFor(() => !held() || null, 10000, 60), "no panel came of the press: the hold let go when the pointer left (panel " + panel.state + ")");
            // Without the hold, a blur inside the window closes the empty box, as Zotero does.
            await cfSearchClose();
            await cfSearchOpenNow();
            field.focus();
            blur();
            await settle(() => !cfSearchOpen(), "no press: a blur closes the empty box");
        }
        finally {
            delete doc.hasFocus;
            try { panel.hidePopup(); } catch (e) {}
            try { btn.classList.remove("wv-cf-hold"); } catch (e) {}
            try { await cfSearchClose(); } catch (e) {}
        }
    });

    it("closed and nothing filtered: one magnifier, no funnel; search open: the funnel ends the field's line at 28 px with its arrow, and the magnifier has not moved", underV125(async function () {
        // FAILS on 1.3.0-dev.118: the funnel is always shown on row 1, beside the magnifier.
        const colPane = wvT.lib().wvViewEl(doc, "zotero-collections-pane");
        const widthWas = colPane.style.width, minW = parseFloat(win.getComputedStyle(colPane).minWidth);
        const rbox = (r) => [r.left, r.top, r.width, r.height].map(x => Math.round(x * 2) / 2).join(",");
        try {
            await set(null);
            await settle(() => cfFunnel() && !cfFunnel().classList.contains("wv-cf-active"), "fixture: nothing filtered, the funnel not lit");
            await cfSearchClose();
            for (const w of [300, minW]) {
                colPane.style.width = w + "px";
                await cfFrame();
                const bar = cfBar(), btn = cfFunnel(), sbtn = cfMagnifier(), field = cfField();
                const where = "a " + w + "-px pane";
                assert.equal(bar.querySelectorAll("[id^='zotero-tb-collections-search']").length, 1, where + ": ONE magnifier");
                assert.isFalse(cfShown(btn), where + ", closed, nothing filtered: no funnel shown (button " + rbox(cfR(btn)) + ")");
                assert.isAtMost(cfR(sbtn).right, cfR(bar).right + 0.5, where + ", closed: the magnifier inside the toolbar");
                const magLeft = Math.round(cfR(sbtn).left), row1Top = Math.round(cfR(sbtn).top), row1Bottom = cfR(sbtn).bottom;
                await cfSearchOpenNow();
                const b = cfR(btn), f = cfR(field), s = cfR(sbtn), br = cfR(bar);
                const icon = btn.querySelector(":scope > .toolbarbutton-icon"), stem = btn.querySelector(":scope > .wv-filter-stem"), mark = btn.querySelector(":scope > .toolbarbutton-menu-dropmarker");
                const i = cfR(icon), st = cfR(stem), m = cfR(mark);
                const at = where + ", open: funnel " + rbox(b) + " icon " + rbox(i) + " marker " + rbox(m) + " field " + rbox(f) + " magnifier " + rbox(s) + " toolbar " + rbox(br);
                Zotero.debug("[wv-test] coll-funnel field line: " + at);
                assert.isTrue(cfShown(btn), "the funnel shown with the field: " + at);
                assert.equal(Math.round(b.width), 28, "28 px, 2 + 16 + 8 + 2: " + at);
                assert.equal(Math.round(m.width), 8, "its arrow shown: " + at);
                assert.isAtLeast(m.left, i.right - 0.5, "the arrow beside the icon: " + at);
                assert.isAtMost(m.right, b.right + 0.5, "the arrow inside the button: " + at);
                assert.isAtMost(Math.abs(st.left - i.left) + Math.abs(st.top - i.top) + Math.abs(st.width - i.width), 0.5, "the stem lies exactly over the icon: " + at);
                assert.isAtLeast(b.top, row1Bottom - 0.5, "under row 1: " + at);
                assert.isAtMost(Math.abs((b.top + b.bottom) / 2 - (f.top + f.bottom) / 2), 2, "on the field's line: " + at);
                assert.isAtLeast(b.left, f.right - 0.5, "after the field: " + at);
                assert.isAtMost(b.left - f.right, 4.5, "4 px after it, as Zotero's Tag Selector: " + at);
                assert.isAtMost(b.right, br.right + 0.5, "inside the toolbar: " + at);
                assert.isAtLeast(b.right, br.right - 1.5, "the funnel ends the line: " + at);
                assert.isAtLeast(b.right - f.left, br.width * 0.9, "field, gap and funnel fill the line: " + at);
                assert.isAtLeast(f.width, br.width * 0.9 - 32.5, "the field gives up the funnel's 28 + 4 px, no more: " + at);
                assert.equal(Math.round(s.left), magLeft, "the magnifier has not moved: " + at);
                assert.equal(Math.round(s.top), row1Top, "the magnifier on row 1: " + at);
                assert.isAtMost(Math.abs(s.right - br.right), 1, "the magnifier at row 1's end: " + at);
                await cfSearchClose();
                await cfFrame();
                assert.isFalse(cfShown(btn), where + ", closed again: no funnel shown");
                assert.equal(Math.round(cfR(sbtn).left), magLeft, where + ", closed again: the magnifier where it was");
            }
        }
        finally {
            colPane.style.width = widthWas;
            try { await cfSearchClose(); } catch (e) {}
        }
    }));

    // a246b0926: the open search makes the toolbar's divs `display: contents !important` (constants.ts), and the
    // bookmarks' boxes, divs, came back in this tab: New Folder, Sort and a second magnifier, the row on two lines.
    it("the Collections tab's search open: the bookmarks' tools and magnifier stay out of the toolbar", async function () {
        await set(null);
        await cfSearchClose();
        const boxes = () => [".wv-lt-bmtools", ".wv-lt-bmsearch"].map(c => cfBar().querySelector(":scope > " + c));
        const shown = () => boxes().flatMap(b => [b, ...b.querySelectorAll("*")]).filter(el => el.getClientRects().length).map(el => el.className || el.localName);
        assert.isTrue(boxes().every(Boolean), "fixture: the tabs layout, both boxes in the toolbar");
        assert.deepEqual(shown(), [], "the search closed");
        try {
            await cfSearchOpenNow();
            assert.deepEqual(shown(), [], "the search open");
        }
        finally { await cfSearchClose(); }
    });

    it("a filter on with the search closed: the funnel stays, lit, right before the magnifier (20 px at the narrowest pane)", underV125(async function () {
        // FAILS on 1.3.0-dev.118 at the open search: the lit funnel stays on row 1 instead of ending the
        // field's line.
        const colPane = wvT.lib().wvViewEl(doc, "zotero-collections-pane");
        const widthWas = colPane.style.width, minW = parseFloat(win.getComputedStyle(colPane).minWidth);
        const rbox = (r) => [r.left, r.top, r.width, r.height].map(x => Math.round(x * 2) / 2).join(",");
        try {
            await set(null);
            await cfSearchClose();
            colPane.style.width = "300px";
            await cfFrame();
            const magLeft300 = Math.round(cfR(cfMagnifier()).left);
            await set(kinds([], ["feeds"]));
            await settle(() => cfFunnel() && cfFunnel().classList.contains("wv-cf-active"), "fixture: Feeds hidden, the funnel lit");
            for (const w of [300, minW]) {
                colPane.style.width = w + "px";
                await cfFrame();
                const bar = cfBar(), btn = cfFunnel(), sbtn = cfMagnifier(), field = cfField();
                const mark = btn.querySelector(":scope > .toolbarbutton-menu-dropmarker"), dot = btn.querySelector(":scope > .wv-cf-dot");
                const b = cfR(btn), s = cfR(sbtn), br = cfR(bar), m = cfR(mark);
                const at = "a " + w + "-px pane, lit, closed: funnel " + rbox(b) + " marker " + rbox(m) + " magnifier " + rbox(s) + " toolbar " + rbox(br);
                Zotero.debug("[wv-test] coll-funnel lit: " + at);
                assert.isTrue(cfShown(btn), "a lit funnel is never hidden: " + at);
                assert.notEqual(win.getComputedStyle(dot).display, "none", "its dot shown: " + at);
                assert.notEqual(btn.getAttribute("tooltiptext"), wvT.lib().wvStr("weavero-cf-tb-tip", { active: "no", parts: "" }), "its tooltip says what is filtered: " + at);
                assert.isAbove((btn.getAttribute("tooltiptext") || "").length, 0, "a tooltip: " + at);
                assert.isAtMost(b.right, s.left + 0.5, "before the magnifier: " + at);
                assert.isAtMost(s.left - b.right, 1, "right before it: " + at);
                assert.equal(Math.round(b.top), Math.round(s.top), "on row 1: " + at);
                assert.isAtMost(s.right, br.right + 0.5, "the magnifier inside the toolbar: " + at);
                assert.isAtMost(Math.abs(s.right - br.right), 1, "the magnifier at the row's end: " + at);
                if (w === 300) {
                    assert.equal(Math.round(b.width), 28, "28 px where the row has room: " + at);
                    assert.equal(Math.round(m.width), 8, "its arrow shown: " + at);
                    assert.equal(Math.round(s.left), magLeft300, "the magnifier where it was with nothing filtered: " + at);
                }
                else {
                    assert.isAtMost(b.width, 20.5, "the narrowest pane: the funnel gives way to its glyph: " + at);
                    assert.isAtLeast(b.width, 19.5, "the narrowest pane: never below the glyph: " + at);
                    assert.isTrue(m.width < 0.5 || m.left >= b.right - 2.5, "the narrowest pane: the arrow gone: " + at);
                }
                // The search opened: the funnel ends the field's line, still lit, at its full 28 px.
                const magLeft = Math.round(s.left), row1Bottom = s.bottom;
                await cfSearchOpenNow();
                const b2 = cfR(btn), f2 = cfR(field), s2 = cfR(sbtn);
                const at2 = "a " + w + "-px pane, lit, open: funnel " + rbox(b2) + " field " + rbox(f2) + " magnifier " + rbox(s2);
                assert.isTrue(cfShown(btn) && btn.classList.contains("wv-cf-active"), "shown, lit: " + at2);
                assert.isAtLeast(b2.top, row1Bottom - 0.5, "the funnel on the field's line, under row 1: " + at2);
                assert.isAtLeast(b2.left, f2.right - 0.5, "after the field: " + at2);
                assert.equal(Math.round(b2.width), 28, "28 px at the field's end: " + at2);
                assert.equal(Math.round(s2.left), magLeft, "the magnifier has not moved: " + at2);
                await cfSearchClose();
                await cfFrame();
                assert.isAtMost(cfR(btn).right, cfR(sbtn).left + 0.5, "closed again: the funnel back before the magnifier (a " + w + "-px pane)");
                assert.equal(Math.round(cfR(sbtn).left), magLeft, "closed again: the magnifier has not moved (a " + w + "-px pane)");
            }
            // The filter cleared: the funnel goes, the magnifier stays.
            colPane.style.width = "300px";
            await set(null);
            await settle(() => !cfShown(cfFunnel()), "cleared: the funnel goes");
            await cfFrame();
            assert.equal(Math.round(cfR(cfMagnifier()).left), magLeft300, "cleared: the magnifier where it was");
        }
        finally {
            colPane.style.width = widthWas;
            try { await cfSearchClose(); } catch (e) {}
            await reset(false);
        }
    }));

    it("a library tab after the window's first shows its funnel as the first one does, the search closed, open, held or lit (Zotero 11; tabs and v125 layouts)", async function () {
        // Until 2026-12-05 the three rules that put the funnel away and move it to the field's line were fenced to
        // the window's first view (`:not([id*="-tab-"])`): a further tab had no blur stand-in, and a press on the
        // funnel of an empty box closed the box (review 2026-12-02). paneviews wired every view (pane.ts
        // _wvWireCollectionsSearchToggle, coll-funnel.ts _wvCfSearchLetGo), so the fence is lifted (master,
        // 2026-12-05): a second library tab measures as the first, in each layout. FAILS with the fence back:
        // the second tab's funnel is shown with the search closed and stays on row 1 with it open.
        this.timeout(240000);
        // On every Zotero: the three rules that put away and move the funnel reach every library view.
        const sheet = doc.getElementById("wv-cf-style");
        assert.ok(sheet && sheet.sheet, "fixture: the funnel's sheet");
        const moving = [...sheet.sheet.cssRules].filter(r => r.selectorText && r.selectorText.includes("zotero-collections-toolbar") && r.style
            && (r.style.display === "none" || r.style.order === "1" || /calc\(100% - 60px\)/.test(r.style.flex + " " + r.style.flexBasis)));
        assert.equal(moving.length, 3, "the three rules: put away, after the field, the field's room (" + moving.map(r => r.selectorText).join(" || ") + ")");
        for (const r of moving) {
            assert.notMatch(r.selectorText, /:not\(\[id\*=/, "no fence on the base toolbar: " + r.selectorText);
            assert.include(r.selectorText, '[id^="zotero-collections-toolbar-tab-"]', "a further tab's toolbar named: " + r.selectorText);
            assert.include(r.selectorText, "#zotero-collections-toolbar-zotero-pane", "the first tab's suffixed toolbar named: " + r.selectorText);
        }
        // Zotero 10: one collections pane, the base ids -- the tests above measure it.
        if (!wvT.nativeWindows() || typeof win.ZoteroPane.newLibraryTab !== "function") return;
        const T = win.Zotero_Tabs;
        const first = T.selectedID;
        const had = new Set(T._tabs.map(t => t.id));
        const rbox = (r) => [r.left, r.top, r.width, r.height].map(x => Math.round(x * 2) / 2).join(",");
        /** What the funnel does in library view `v`, its tab in front: the search closed, opened, held by a
         *  press on the funnel through a blur, let go, and lit. Each entry a fact the tests above check in
         *  the first view; `at` the boxes, for a failure's message. */
        const measure = async (v, what) => {
            const el = (id) => v.getElement(id);
            const bar = el("zotero-collections-toolbar"), field = el("zotero-collections-search"), mag = el("zotero-tb-collections-search"), pane = el("zotero-collections-pane");
            assert.ok(bar && field && mag && pane, what + ": fixture: its toolbar, search box, magnifier and pane");
            // Anywhere in its toolbar: the column's tabs move it into their strip (left-tabs.ts).
            const btn = await wvT.waitFor(() => bar.querySelector(".wv-cf-tb-button"), 10000, 100);
            assert.ok(btn, what + ": a funnel of its own");
            const isOpen = () => field.classList.contains("visible");
            const close = async () => {
                if (isOpen()) { field.value = ""; try { field.blur(); } catch (e) {} v.hideCollectionSearch(); }
                await settle(() => !isOpen(), what + ": the search closed");
                await wvT.sleep(450);   // fixed-wait: the magnifier swallows a click for 350 ms after a close
            };
            const open = async () => {
                mag.click();
                await settle(() => isOpen(), what + ": the search opened");
                await wvT.sleep(300);   // fixed-wait: Zotero enables and focuses the box 250 ms after it opens (libraryView.js)
                await cfFrame();
            };
            const out = {}, at = [];
            const widthWas = pane.style.width;
            try {
                pane.style.width = "300px";
                await set(null);
                await settle(() => !btn.classList.contains("wv-cf-active"), what + ": fixture: nothing filtered");
                await close();
                await cfFrame();
                const s1 = cfR(mag), br1 = cfR(bar);
                at.push("closed: funnel " + rbox(cfR(btn)) + " magnifier " + rbox(s1) + " toolbar " + rbox(br1));
                out.closedFunnelShown = cfShown(btn);
                out.closedMagnifierEndsRow = Math.abs(s1.right - br1.right) <= 1;
                await open();
                const b = cfR(btn), f = cfR(field), s = cfR(mag), br = cfR(bar);
                at.push("open: funnel " + rbox(b) + " field " + rbox(f) + " magnifier " + rbox(s) + " toolbar " + rbox(br));
                out.openFunnelShown = cfShown(btn);
                out.openFunnelWidth = Math.round(b.width);
                out.openUnderRow1 = b.top >= s1.bottom - 0.5;
                out.openRightAfterField = b.left >= f.right - 0.5 && b.left - f.right <= 4.5;
                out.openOnFieldLine = Math.abs((b.top + b.bottom) / 2 - (f.top + f.bottom) / 2) <= 2;
                out.openEndsLine = b.right <= br.right + 0.5 && b.right >= br.right - 1.5;
                out.openMagnifierStill = Math.round(s.left) === Math.round(s1.left) && Math.round(s.top) === Math.round(s1.top);
                // The hold: a press on the funnel keeps the empty box through a blur inside the window (the
                // blur stand-in); a press no panel comes of lets go at its release, and the empty box closes.
                Object.defineProperty(doc, "hasFocus", { value: () => true, configurable: true });
                try {
                    const cancel = (ev) => ev.preventDefault();
                    btn.addEventListener("mousedown", cancel);
                    try { btn.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 })); }
                    finally { btn.removeEventListener("mousedown", cancel); }
                    out.pressHolds = btn.classList.contains("wv-cf-hold");
                    try { field.blur(); } catch (e) {}
                    field.dispatchEvent(new win.FocusEvent("blur"));
                    await wvT.sleep(150);   // fixed-wait: a close would come within Zotero's 50 ms; none must
                    out.heldBoxStaysOpen = isOpen();
                    btn.dispatchEvent(new win.MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 0 }));
                    out.releaseLetsGo = !!(await wvT.waitFor(() => !btn.classList.contains("wv-cf-hold") || null, 10000, 60));
                    out.letGoClosesEmptyBox = !!(await wvT.waitFor(() => !isOpen() || null, 5000, 60));
                }
                finally {
                    delete doc.hasFocus;
                    try { btn.classList.remove("wv-cf-hold"); } catch (e) {}
                }
                await close();
                // Lit, the search closed: shown right before the magnifier, on row 1.
                await set(kinds([], ["feeds"]));
                await settle(() => btn.classList.contains("wv-cf-active"), what + ": fixture: Feeds hidden, its funnel lit");
                await cfFrame();
                const b3 = cfR(btn), s3 = cfR(mag);
                at.push("lit, closed: funnel " + rbox(b3) + " magnifier " + rbox(s3));
                out.litShown = cfShown(btn);
                out.litRightBeforeMagnifier = b3.right <= s3.left + 0.5 && s3.left - b3.right <= 1 && Math.round(b3.top) === Math.round(s3.top);
            }
            finally {
                pane.style.width = widthWas;
                try { field.value = ""; v.hideCollectionSearch(); } catch (e) {}
                try { await set(null); } catch (e) {}
            }
            return { out, at: what + " -- " + at.join("; ") };
        };
        const EXPECTED = {
            closedFunnelShown: false, closedMagnifierEndsRow: true,
            openFunnelShown: true, openFunnelWidth: 28, openUnderRow1: true, openRightAfterField: true, openOnFieldLine: true,
            openEndsLine: true, openMagnifierStill: true,
            pressHolds: true, heldBoxStaysOpen: true, releaseLetsGo: true, letGoClosesEmptyBox: true,
            litShown: true, litRightBeforeMagnifier: true,
        };
        await set(null);
        await cfSearchClose();
        await win.ZoteroPane.newLibraryTab();
        const tab = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
        assert.ok(tab, "a second library tab");
        try {
            T.select(tab.id);
            const v2 = await wvT.waitFor(() => { const v = win.ZoteroPane.getLibraryView(tab.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(v2, "its view");
            assert.match(v2.getElement("zotero-collections-toolbar").id, /-tab-/, "fixture: Zotero suffixed its ids");
            const v1 = win.ZoteroPane.getLibraryView(first);
            assert.ok(v1 && v1 !== v2, "fixture: the first tab's view");
            for (const layout of ["tabs", "v125"]) {
                await wvT.withPref(LAYOUT, layout, async () => {
                    T.select(first);
                    await settle(() => win.ZoteroPane.libraryView === v1, layout + ": the first tab in front");
                    await cfFrame();
                    const m1 = await measure(v1, layout + ", first tab");
                    T.select(tab.id);
                    await settle(() => win.ZoteroPane.libraryView === v2, layout + ": the second tab in front");
                    await cfFrame();
                    const m2 = await measure(v2, layout + ", second tab");
                    Zotero.debug("[wv-test] coll-funnel per view: " + m1.at + " || " + m2.at);
                    // v125 is the toolbar the tests above describe (classic until it was archived, 2026-12-06); a layout
                    // may place the funnel its own way (the column's tabs put it in their strip, left-tabs.ts), so there
                    // the second tab need only match the first.
                    if (layout === "v125") assert.deepEqual(m1.out, EXPECTED, "the first tab as the tests above: " + m1.at);
                    assert.deepEqual(m2.out, m1.out, "the second tab as the first: " + m2.at + " || " + m1.at);
                });
            }
        }
        finally {
            try { T.select(first); } catch (e) {}
            try { T.close(tab.id); } catch (e) {}
            await wvT.waitFor(() => win.ZoteroPane.collectionsView === cv, 8000);
            // Zotero unregisters the closed tab's view at once and drops its deck child on a timeout
            // (tabs.js close): wait for both, so no view of this test is left for a later spec.
            await wvT.waitFor(() => !win.ZoteroPane.getLibraryView(tab.id) && !doc.getElementById(tab.id), 8000);
            await reset(false);
        }
        assert.isNotOk(T._tabs.some(t => t.id === tab.id), "the second library tab closed");
        assert.isNotOk(win.ZoteroPane.getLibraryView(tab.id), "its view unregistered");
        assert.isNotOk(doc.getElementById(tab.id), "its view out of the document");
    });

    it("kinds: show only and hide, each kind (row counts through the tree)", async () => {
        try {
            await set(kinds([], ["collections"]));
            await settle(() => !typesOf().includes("collection") && has("S" + srch.id) && has("F1") && has("T" + L), "Collections hidden, the rest there");
            await set(kinds(["searches"], []));
            await settle(() => has("S" + srch.id) && !typesOf().some(t => t === "collection" || t === "feeds" || t === "feed" || VIRTUAL.includes(t)), "only saved searches (and their library)");
            assert.isFalse(has("L" + G.libraryID), "a library holding no saved search goes");
            assert.isTrue(has("L" + L), "My Library holds one: it stays as their header");
            await set(kinds([], ["feeds"]));
            await settle(() => !has("F1") && !typesOf().includes("feed") && has("C" + colA.id), "Feeds hidden");
            await set(kinds([], ["special"]));
            await settle(() => !typesOf().some(t => VIRTUAL.includes(t)) && has("C" + colA.id), "special rows hidden, the Trash too");
            await set(kinds(["special"], []));
            await settle(() => has("T" + L) && typesOf().some(t => t === "duplicates" || t === "unfiled") && !typesOf().some(t => t === "collection" || t === "search" || t === "feeds"), "only the special rows");
            // The items filter's rule: switching direction clears the other set.
            await set(null);
            await wv._wvCfChip(win, "kinds", "collections", false);
            await wv._wvCfChip(win, "kinds", "searches", true);
            assert.deepEqual(wv._wvCfState(win).kinds, { inc: [], exc: ["searches"] }, "an Alt+click after a click: the include set cleared");
        }
        finally { await reset(false); }
    });

    it("libraries: show only and hide; the Group Libraries heading goes with its last group", async () => {
        try {
            await set({ libs: { inc: [], exc: [gKey()] } });
            await settle(() => !has("L" + G.libraryID) && !has("HG") && has("L" + L), "the group hidden, its heading with it");
            await set({ libs: { inc: [gKey()], exc: [] } });
            await settle(() => has("L" + G.libraryID) && has("C" + colG.id) && !has("L" + L), "only the group");
            assert.isTrue(has("F1"), "Feeds are a kind, not a library: still there");
            await set({ libs: { inc: ["u"], exc: [] }, kinds: { inc: ["feeds"], exc: [] } });
            await settle(() => has("F1") && !rowsOf().some(r => r.type === "library" || r.type === "group"), "rows AND: no library holds a feed");
        }
        finally { await reset(false); }
    });

    // Until the column's tabs (left-tabs.ts): "the Bookmarks pane chip is its Bookmarks only, Alt+click hides it
    // here". The Bookmarks tab is that "only" now, and the Collections tab shows no bookmarks: the chip went
    // (with the layout "As in v1.3.0-beta.2", archived 2026-12-06, the code too), and a stored one does nothing.
    it("Weavero's sections: no Bookmarks chip since the column's tabs, a stored one moves no tab; the folders chip's hide lists the saved searches flat here", async function () {
        assert.isTrue(wv._wvBmpOn() && wv._wvSfOn(), "fixture: both trials on in a pre-release build (devOnly)");
        const colPane = () => wvT.lib().wvViewEl(doc, "zotero-collections-pane");
        let fid = null;
        try {
            assert.isUndefined(wv._wvCfBmpOn, "no Bookmarks chip in the funnel (its switch went with the archived layout)");
            const tabWas = wv._wvBmpLayoutState(win, "tabs").tab;
            await wv._wvCfChip(win, "secs", "bookmarks", false);
            assert.equal(wv._wvBmpLayoutState(win, "tabs").tab, tabWas, "a Bookmarks chip set by hand: the column's tab unchanged");
            assert.notInclude(wv._wvCfState(win).secs.inc, "bookmarks", "nor read back in the funnel's state");
            await wv._wvCfChip(win, "secs", "bookmarks", true);
            assert.isFalse(colPane().hasAttribute("data-wv-cf-nobmp"), "its Alt+click hides nothing");
            await wv._wvSfLoad();
            fid = wv._wvSfNewFolder(L, P + "Folder", null);
            wv._wvSfAssign([srch], fid);
            await settle(() => rowsOf().some(r => r.ref && r.ref.wvSf), "a folder of saved searches");
            await wv._wvCfChip(win, "secs", "folders", true);
            assert.isTrue(wv._wvCfFoldersOff(win), "the folders stand down in this window");
            await settle(() => !rowsOf().some(r => r.ref && r.ref.wvSf) && rowsOf().some(r => r.id === "S" + srch.id && r.level === 1), "flat: the search at its library's level");
        }
        finally {
            try { if (fid) wv._wvSfDeleteFolder(L, fid); } catch (e) {}
            await reset(false);
        }
    });

    it("AND with the collections search: a container stays only when a row the funnel shows matches", async () => {
        try {
            await cv.setFilter("zqs");
            await settle(() => has("S" + srch.id) && has("L" + L), "Zotero: the matching search under My Library");
            await set(kinds([], ["searches"]));
            await settle(() => !has("S" + srch.id) && !has("L" + L), "the match is a hidden kind: My Library does not stay as an empty container");
            await set(null);
            await cv.setFilter("zqk");
            await settle(() => has("C" + colB.id) && has("C" + colBkid.id), "Zotero: the parent stays as the child's context");
            await set(kinds(["searches"], []));
            await settle(() => !has("L" + L) && !has("C" + colB.id), "only saved searches: no search matches, nothing of My Library");
        }
        finally {
            try { await cv.setFilter(""); } catch (e) {}
            await reset(false);
        }
    });

    // Guards group-fold.ts WV_GF_ZOP. Zotero's setFilter suppresses the tree's select events (its
    // refresh), selects its row again, then registers `waitForSelect()` and releases them -- an
    // event only if the flag CHANGES. A reload of Weavero's that had suppressed them itself and
    // released them inside that window left setFilter's release a no-op: setFilter never settled
    // (gfB1 Z11, 2026-12-05: "AND with the collections search" hung 240 s after "Weavero's
    // sections"' folder redraw overlapped its setFilter -- a cause the review of 3c774b32 (B1)
    // showed this cannot be alone: such a wait ends at the tree's next select event). The window
    // is made here on purpose: the reload's refresh is held until setFilter, its own refresh
    // done, selects its row; the reload ends there, and its release's select event is EMITTED
    // before Zotero's selectByID goes on -- in the real window Zotero's reload takes many turns
    // after such a release. Without that wait the event could still be on its way (it follows
    // libraryView's onCollectionSelected) and end setFilter's own wait, and the test pass with
    // the hold gone (review S1). FAILS before the fix: setFilter never settles. The Feeds tab's
    // reload (feeds-tab.ts _wvFtReload, rebuilt under the rule the tree already has) is one of
    // them since the dev.124 merge: it released the events directly, past the hold (review of
    // the merge, 2026-12-06; by reading, FAILS on bd700523: no suppression before its refresh).
    it("Zotero's setFilter settles when a reload of Weavero's ends inside it; the select events live after", async function () {
        this.timeout(120000);
        /** @type {Record<string, (t: any) => Promise<void>>} */
        const reloads = {
            _wvGfReloadKeep: (t) => wv._wvGfReloadKeep(t),
            _wvCfReloadKeep: (t) => wv._wvCfReloadKeep(t),
            _wvFtReload: (t) => wv._wvFtReload(t, win, wv._wvFtWant(win, t)),
        };
        try {
            for (const name of Object.keys(reloads)) {
                wvT.method(name);
                const own = (k) => Object.prototype.hasOwnProperty.call(cv, k);
                const hadR = own("refresh") ? cv.refresh : null, hadS = own("selectByID") ? cv.selectByID : null;
                const R = cv.refresh, S = cv.selectByID;
                /** @type {(v?: any) => void} */
                let open = () => {};
                let xP = null, heldR = true, heldS = true, settled = false, released = false;
                try {
                    await cv.selectLibrary(L);
                    await settle(() => focusedID() === "L" + L, name + ", fixture: My Library selected");
                    assert.isFalse(cv.selection.selectEventsSuppressed, name + ", fixture: the select events live");
                    const gate = new Promise((res) => { open = res; });
                    cv.refresh = function () { if (heldR) { heldR = false; return gate; } return R.apply(this, arguments); };
                    cv.selectByID = async function () {
                        if (heldS) {
                            heldS = false;
                            // The next select event: the reload's release, when it is given here
                            // (setFilter's refresh and clearSelection ran with the events suppressed).
                            const rel = cv.waitForSelect();
                            open();
                            await xP;
                            if (!cv.selection.selectEventsSuppressed) {
                                released = true;
                                // fixed-wait: a bound, not a wait -- the race ends at the release's event
                                await Promise.race([rel, wvT.sleep(5000)]);
                            }
                        }
                        return S.apply(this, arguments);
                    };
                    xP = reloads[name](cv);
                    assert.isTrue(cv.selection.selectEventsSuppressed, name + ", fixture: the reload suppressed the events, its refresh held");
                    const fP = cv.setFilter("zqs");
                    fP.then(() => { settled = true; }, () => { settled = true; });
                    const done = await wvT.waitFor(() => settled || null, 10000, 50);
                    assert.isOk(done, name + ": setFilter settled (the reload ended inside it: " + !heldS + "; its release given inside it: " + released + ")");
                    assert.isFalse(heldS, name + ", fixture: the reload ended inside setFilter");
                    await xP;
                    await settle(() => !cv.selection.selectEventsSuppressed, name + ": the select events live after both");
                    await settle(() => has("S" + srch.id) && has("L" + L), name + ": Zotero's search drawn, the matching search under My Library");
                }
                finally {
                    try { open(); } catch (e) {}
                    if (hadR) cv.refresh = hadR; else delete cv.refresh;
                    if (hadS) cv.selectByID = hadS; else delete cv.selectByID;
                    // fixed-wait: a bound, not a wait -- the race ends as soon as setFilter settles
                    try { await Promise.race([cv.setFilter(""), wvT.sleep(10000)]); } catch (e) {}
                }
            }
        }
        finally { await reset(false); }
    });

    // Guards the BOUND of group-fold.ts WV_GF_ZOP (GF_ZOP_HOLD_MS, 10 s). A setFilter of Zotero's
    // that never settles held every later release of Weavero's for good: the tree kept its select
    // events suppressed after the reload, and a click on a collection no longer reached the items
    // list (review of 7fb5ea4e, 2026-12-05). Made here: the same window as the guard above, then
    // setFilter's selectByID never returns. The held release is given at the bound; a select then
    // fires Zotero's select event. FAILS without the bound: the events stay suppressed.
    it("a release held for a setFilter of Zotero's that never settles is given at the bound; a select then fires", async function () {
        this.timeout(90000);
        wvT.method("_wvGfReloadKeep");
        wvT.method("_wvGfReleaseSelect");
        const own = (k) => Object.prototype.hasOwnProperty.call(cv, k);
        const hadR = own("refresh") ? cv.refresh : null, hadS = own("selectByID") ? cv.selectByID : null;
        const R = cv.refresh, S = cv.selectByID;
        /** @type {(v?: any) => void} */
        let open = () => {};
        let xP = null, heldR = true, heldS = true, settled = false;
        try {
            await cv.selectLibrary(L);
            await settle(() => focusedID() === "L" + L, "fixture: My Library selected");
            assert.isFalse(cv.selection.selectEventsSuppressed, "fixture: the select events live");
            const gate = new Promise((res) => { open = res; });
            cv.refresh = function () { if (heldR) { heldR = false; return gate; } return R.apply(this, arguments); };
            // The first call (setFilter's, its refresh done) ends the reload inside setFilter,
            // then never returns: setFilter never settles.
            cv.selectByID = async function () {
                if (heldS) { heldS = false; open(); await xP; return new Promise(() => {}); }
                return S.apply(this, arguments);
            };
            xP = wv._wvGfReloadKeep(cv);
            assert.isTrue(cv.selection.selectEventsSuppressed, "fixture: the reload suppressed the events, its refresh held");
            const fP = cv.setFilter("zqs");
            fP.then(() => { settled = true; }, () => { settled = true; });
            await xP;
            assert.isFalse(heldS, "fixture: the reload ended inside setFilter");
            assert.isTrue(cv.selection.selectEventsSuppressed, "the reload's release held back while setFilter runs");
            await settle(() => !cv.selection.selectEventsSuppressed, "the held release given at the bound", 25000);
            assert.isFalse(settled, "fixture: setFilter never settled");
            await selectReaches("after the bound");
        }
        finally {
            try { open(); } catch (e) {}
            if (hadR) cv.refresh = hadR; else delete cv.refresh;
            if (hadS) cv.selectByID = hadS; else delete cv.selectByID;
            // fixed-wait: a bound, not a wait -- the race ends as soon as setFilter settles
            try { await Promise.race([cv.setFilter(""), wvT.sleep(10000)]); } catch (e) {}
            await reset(false);
        }
    });

    // Guards group-fold.ts _wvGfReleaseSelect ("the last holder releases") and coll-funnel.ts
    // _wvCfReloadKeep (always the owner). Review of the dev.124 merge (347a5769, 2026-12-06):
    // (b) a funnel reload started while a fold reload held the events took no token and gave no
    // release; the fold's release came first, then the funnel's refresh -- Zotero's refresh()
    // leaves the events suppressed -- and nothing let them through again: clicks on a collection
    // no longer reached the items list. (c) the first of two overlapping reloads released the
    // events directly while the other was mid-rebuild. Made here: two reloads started on one
    // tree, each refresh held, then let through one at a time in each order. Every case is
    // recorded and asserted at the end, so a red run shows the whole table. FAILS on 347a5769:
    // "held after the first" in three cases ((b) and (c)), "live after the last" where (b) bites.
    it("overlapping fold and funnel reloads: the select events held until the last one ends, live after it", async function () {
        this.timeout(150000);
        wvT.method("_wvGfReloadKeep");
        wvT.method("_wvCfReloadKeep");
        /** @type {Record<string, (t: any) => Promise<void>>} */
        const reloads = { fold: (t) => wv._wvGfReloadKeep(t), funnel: (t) => wv._wvCfReloadKeep(t) };
        // [started first, started second, the one let through first]
        const cases = [["fold", "funnel", "fold"], ["fold", "funnel", "funnel"], ["funnel", "fold", "funnel"], ["funnel", "fold", "fold"]];
        const diag = () => {
            let d = "?";
            try { d = JSON.stringify(typeof wv._wvGfZopDiag === "function" ? wv._wvGfZopDiag(cv) : "n/a"); } catch (e) {}
            const n = typeof wv._wvGfReloadsRunning === "function" ? wv._wvGfReloadsRunning(cv) : "n/a";
            return "hold " + d + ", fold reloads " + n;
        };
        const rows = [];
        const own = (k) => Object.prototype.hasOwnProperty.call(cv, k);
        try {
            for (const [a, b, first] of cases) {
                const name = a + " then " + b + ", " + first + " ends first";
                const hadR = own("refresh") ? cv.refresh : null;
                const R = cv.refresh;
                /** @type {Array<{ p: Promise<void>, open: () => void }>} */
                const gates = [];
                for (let i = 0; i < 2; i++) { let open = () => {}; const p = new Promise((res) => { open = () => res(undefined); }); gates.push({ p, open }); }
                let calls = 0;
                const row = { name, started: false, heldAfterFirst: null, liveAfterLast: null, at: "" };
                rows.push(row);
                /** @type {Record<string, Promise<void> | null>} */
                const ps = { fold: null, funnel: null };
                try {
                    await cv.selectLibrary(L);
                    await settle(() => focusedID() === "L" + L, name + ", fixture: My Library selected");
                    assert.isFalse(cv.selection.selectEventsSuppressed, name + ", fixture: the select events live");
                    // Each reload's refresh waits at its gate, then runs Zotero's own (which ends
                    // with the events suppressed, as in the real tree).
                    cv.refresh = function () {
                        const g = gates[calls++];
                        if (!g) return R.apply(this, arguments);
                        const self = this, args = arguments;
                        return g.p.then(() => R.apply(self, args));
                    };
                    ps[a] = reloads[a](cv);
                    ps[b] = reloads[b](cv);
                    assert.strictEqual(calls, 2, name + ", fixture: both reloads at their refresh");
                    assert.isTrue(cv.selection.selectEventsSuppressed, name + ", fixture: the events suppressed while both run");
                    row.started = true;
                    const second = first === a ? b : a;
                    gates[first === a ? 0 : 1].open();
                    await ps[first];
                    row.heldAfterFirst = cv.selection.selectEventsSuppressed;
                    row.at = diag();
                    gates[second === a ? 0 : 1].open();
                    await ps[second];
                    row.liveAfterLast = !!(await wvT.waitFor(() => !cv.selection.selectEventsSuppressed || null, 3000, 20));
                    if (!row.liveAfterLast) row.at += "; after the last: " + diag();
                }
                finally {
                    for (const g of gates) { try { g.open(); } catch (e) {} }
                    // fixed-wait: a bound, not a wait -- the race ends as soon as both reloads end
                    try { await Promise.race([Promise.all([ps.fold, ps.funnel]), wvT.sleep(10000)]); } catch (e) {}
                    if (hadR) cv.refresh = hadR; else delete cv.refresh;
                    // A case that left them suppressed must not poison the next one (or the next test).
                    if (cv.selection.selectEventsSuppressed) cv.selection.selectEventsSuppressed = false;
                }
            }
            const table = rows.map((r) => r.name + ": held after the first " + r.heldAfterFirst + ", live after the last " + r.liveAfterLast + " (" + r.at + ")").join(" | ");
            for (const r of rows) {
                assert.isTrue(r.started, r.name + ": the case ran -- " + table);
                assert.isTrue(r.heldAfterFirst, r.name + ": the events still held after the first reload ended (the other mid-rebuild) -- " + table);
                assert.isTrue(r.liveAfterLast, r.name + ": the events live after the last reload ended -- " + table);
            }
            // And a select then reaches Zotero's listeners (the hang a user saw: clicks going nowhere).
            await selectReaches("after the reloads");
        }
        finally { await reset(false); }
    });

    it("a funnel that leaves nothing shows its message with a Clear link; a filtered-out selection moves to its library, else the first library shown", async () => {
        try {
            await cv.selectByID("C" + colA.id);
            await set(kinds([], ["collections"]));
            await settle(() => focusedID() === "L" + L, "the collection's library is selected");
            await set(null);
            await cv.selectByID("C" + colG.id);
            await settle(() => focusedID() === "C" + colG.id, "fixture: the group's collection selected");
            await set({ libs: { inc: [], exc: [gKey()] } });
            await settle(() => focusedID() === "L" + L, "its library gone: the first library shown");
            await set(kinds([], ["collections", "searches", "feeds", "special"]));
            // Never an empty tree: Zotero's own code reads the focused row (collectionTree.jsx
            // `editable`) and stopped at "Please restart Zotero" on 1.3.0-collfunnel.1.
            await settle(() => shape() === "L" + L && focusedID() === "L" + L, "nothing the funnel shows: My Library alone, selected, the row the tree stands on");
            assert.isNotOk(/** @type {any} */ (Zotero).crashed, "Zotero did not crash");
            const msg = doc.querySelector(".wv-cf-empty");
            await settle(() => msg && !msg.hidden && win.getComputedStyle(msg).display !== "none", "the message shows");
            const link = msg.querySelector(".wv-cf-empty-clear");
            assert.ok(link, "a Clear link");
            link.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            await settle(() => has("C" + colA.id) && has("F1"), "Clear: everything back");
            await settle(() => !msg.isConnected, "the message gone");
            // Gone from the window, not kept hidden: a hidden note outlived the funnel's state, and
            // window-unwire.spec.js's round trip (whose wire builds it only to show it) read the
            // missing id as wiring lost (full runs 2026-12-08 .. 12-18; coll-funnel.ts _wvCfDecorate).
            assert.isNull(doc.querySelector(".wv-cf-empty"), "no funnel note left in the window");
        }
        finally { await reset(false); }
    });

    it("two windows keep their own funnels", async function () {
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "a second main window");
        await wvT.front(win);
        const cv2 = w2.ZoteroPane.collectionsView;
        try {
            await settle(() => has("C" + colA.id, cv2), "fixture: the second window's tree");
            await set(kinds([], ["collections"]));
            await settle(() => !has("C" + colA.id), "hidden here");
            await wvT.sleep(300);
            assert.isTrue(has("C" + colA.id, cv2), "still there in the other window");
            await set(kinds([], ["searches"]), w2);
            await settle(() => !has("S" + srch.id, cv2), "the other window hides its searches");
            assert.isTrue(has("S" + srch.id) && !has("C" + colA.id), "this window keeps its own");
        }
        finally {
            try { await set(null, w2); } catch (e) {}
            try { w2.close(); } catch (e) {}
            await wvT.waitFor(() => !Zotero.getMainWindows().includes(w2), 10000);
            try { win.focus(); } catch (e) {}
            await reset(false);
        }
    });

    it("the window's funnel goes into its session record and saved state, and comes back from them", async () => {
        try {
            await set({ kinds: { inc: [], exc: ["special"] }, libs: { inc: [], exc: [gKey()] } });
            const cap = wv._wvCfCapture(win);
            assert.deepEqual(cap, { kinds: { exc: ["special"] }, libs: { exc: [gKey()] } }, "the window's own departure, compact");
            assert.deepEqual(wv._wvTabSessionCaptureMainState(win).collFunnel, cap, "in the session record");
            assert.deepEqual(wv._wvWinStateCapture(win).collFunnel, cap, "in the window's saved state");
            await wv._wvCfRestore(win, null);
            await settle(() => has("T" + L) && has("L" + G.libraryID), "a session without one: the default (everything)");
            assert.isUndefined(wv._wvCfCapture(win), "following the default: nothing saved");
            await wv._wvTabSessionApplyMainState(win, { collFunnel: cap });
            await settle(() => !has("T" + L) && !has("L" + G.libraryID), "a session's own funnel back");
            // Zotero 11's own windows: the window's state they take (lib/windows.ts), with the
            // saved-search folders and the Bookmarks pane beside it.
            const plan = wvT.lib().wvPlanWindowTransfer({ windows: [{ kind: "main-dev", tabs: [{ type: "library", data: {} }],
                wvMainState: { collFunnel: cap, sfOpen: ["u|x"], bmPane: { only: true } } }] }, new Map(), () => null, { columnsId: "x", newId: () => "id1" });
            const text = plan.windows[0].settings.prefs["weavero.windowState"];
            const st = JSON.parse(text);
            assert.deepEqual([st.collFunnel, st.sfOpen, st.bmPane], [cap, ["u|x"], { only: true }], "carried to a Zotero 11 window: " + text);
        }
        finally { await reset(false); }
    });

    it("Use as Default writes Settings and every window following the default takes it; Reset to Default comes back to it", async function () {
        let w2 = null;
        try {
            await set({ kinds: { inc: [], exc: ["special"] }, libs: { inc: [], exc: [gKey()] } });
            await wv._wvCfUseAsDefault(win);
            const def = JSON.parse(String(Zotero.Prefs.get(DEF)));
            assert.deepEqual(def, { kinds: { exc: ["special"] }, libs: { exc: [gKey()] } }, "the default, as the panel stood");
            assert.strictEqual(Zotero.Prefs.get("weavero.collFunnelShowSpecial"), false, "Settings' box: special rows not shown by default");
            assert.strictEqual(Zotero.Prefs.get("weavero.collFunnelShowCollections"), true, "the others still shown");
            assert.include(wv._wvCfDefaultLibsText(), P + "group", "the libraries line names the hidden group");
            assert.isUndefined(wv._wvCfCapture(win), "the window now follows the default");
            w2 = await wvT.openMainWindow();
            assert.ok(w2, "a second main window");
            await wvT.front(win);
            const cv2 = w2.ZoteroPane.collectionsView;
            await settle(() => has("C" + colA.id, cv2) && !has("T" + L, cv2) && !has("L" + G.libraryID, cv2), "a new window starts from the default");
            await set({ kinds: { inc: [], exc: [] }, libs: { inc: [], exc: [] }, secs: { inc: [], exc: [] } });
            await settle(() => has("T" + L) && has("L" + G.libraryID), "this window departs: everything");
            assert.deepEqual(wv._wvCfCapture(win), {}, "its own: everything shown");
            await wv._wvCfResetToDefault(win);
            await settle(() => !has("T" + L) && !has("L" + G.libraryID), "Reset to Default: the default again");
            // The Settings line's Reset: no library left out of the default.
            wv._wvCfDefaultResetLibs();
            await settle(() => has("L" + G.libraryID) && has("L" + G.libraryID, cv2), "the libraries line's Reset: every library again, in both windows");
            assert.deepEqual(JSON.parse(String(Zotero.Prefs.get(DEF))).libs || {}, {}, "no library left in the default");
            assert.notInclude(wv._wvCfDefaultLibsText(), P + "group", "the line names no library");
            // A Settings box writes the default; every window following it takes it.
            Zotero.Prefs.set("weavero.collFunnelShowCollections", false);
            await settle(() => !typesOf().includes("collection") && !typesOf(cv2).includes("collection"), "Collections unchecked in Settings: gone in both windows");
            assert.deepEqual(JSON.parse(String(Zotero.Prefs.get(DEF))).kinds.exc.sort(), ["collections", "special"], "the default's kinds from the boxes");
        }
        finally {
            if (w2) { try { w2.close(); } catch (e) {} await wvT.waitFor(() => !Zotero.getMainWindows().includes(w2), 10000); }
            try { win.focus(); } catch (e) {}
            await reset(false);
        }
    });

    it("beside the hidden collections, the Group Libraries fold and the saved-search folders: both rules apply", async () => {
        try {
            await wv._wvHidHide([colA], win);
            await set(kinds([], ["searches"]));
            await settle(() => !has("C" + colA.id) && !has("S" + srch.id) && has("C" + colB.id), "hidden here AND filtered by the funnel");
            await set(null);
            await settle(() => has("S" + srch.id) && !has("C" + colA.id), "the funnel cleared: the hidden collection stays hidden");
            await wv._wvHidShow(win, L, null);
            await settle(() => has("C" + colA.id), "shown again");
            if (typeof wv._wvGfToggle === "function") {
                await wv._wvGfToggle(cv, true);
                await settle(() => has("HG") && !has("L" + G.libraryID), "the groups folded");
                await set({ libs: { inc: [], exc: [gKey()] } });
                await settle(() => !has("HG"), "the funnel hides the last group: no heading");
                await set(null);
                await settle(() => has("HG"), "the heading back");
                await wv._wvGfToggle(cv, true);
                await settle(() => has("L" + G.libraryID), "unfolded");
            }
        }
        finally {
            try { await wv._wvHidShow(win, L, null); } catch (e) {}
            try { if (B.prefHasUserValue("weavero.groupLibrariesCollapsed")) B.clearUserPref("weavero.groupLibrariesCollapsed"); } catch (e) {}
            await reset(false);
        }
    });

    // The panel's redesign (DEC-31 / DEC-33, work/coll-funnel-redesign-2026-12-09.html rounds 3 and 3b;
    // MJT 2026-12-09/10): the main funnel's head bar, the kinds as icon tiles in one OR card (Special Rows
    // one tile, the six rows in its tooltip; the saved-search folders after a divider), My Library a tile,
    // the group libraries through a field built as the main funnel's Tag field, the dot and count while
    // groups are hidden, Escape in Zotero's search-box order, 8 px around the content as Zotero's tabs menu.
    /** Fluent's bidi isolation marks around a variable out, for a comparison with plain text. */
    const plain = (t) => String(t || "").replace(/[⁨⁩]/g, "");
    const cfBtn = () => wvT.lib().wvViewEl(doc, "zotero-collections-toolbar").querySelector(".wv-cf-tb-button");
    const cfPanel = () => cfBtn().querySelector(":scope > panel");
    const cfClick = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));
    const cfKey = (el, key, alt) => {
        const ev = new win.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, altKey: !!alt });
        el.dispatchEvent(ev);
        return ev;
    };
    /** Opens the funnel's panel as popups.spec.js does: the collections search opened first when the
     *  funnel has no frame to open from. Returns what to undo. */
    const cfOpen = async () => {
        const btn = cfBtn(), panel = cfPanel();
        const bar = btn.parentNode;
        const field = bar.querySelector("[id^='zotero-collections-search']"), sbtn = bar.querySelector("[id^='zotero-tb-collections-search']");
        let opened = false;
        if (win.getComputedStyle(btn).display === "none" && field && sbtn) {
            await wvT.sleep(400);   // fixed-wait: the magnifier swallows a click for 350 ms after a close (pane.ts)
            sbtn.click();
            await settle(() => field.classList.contains("visible"), "fixture: the collections search opened");
            opened = true;
        }
        // The press first: its mousedown chooses where the panel opens (coll-funnel.ts cfPlace); a
        // synthetic one opens nothing itself.
        btn.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
        if (panel.state === "closed") panel.openPopup(btn, "", 0, 0, false, false);   // "": its own position, as a press opens it (cfPlace)
        await settle(() => panel.state === "open", "fixture: the funnel's panel opened");
        return async () => {
            try { panel.hidePopup(); } catch (e) {}
            await wvT.waitFor(() => panel.state === "closed" || null, 3000, 50);
            try { if (opened && field.classList.contains("visible")) { field.value = ""; field.blur(); win.ZoteroPane.hideCollectionSearch(); } } catch (e) {}
        };
    };
    /** The 8 px around a popup's content (Zotero's tabs menu, _tabsMenuPanel.scss `--panel-padding:
     *  8px`): the content part's computed padding, and the gap measured between that part's inner edge
     *  and the content box. Numbers for the failure line and the report. */
    const frameOf = (popup, inner) => {
        const out = { varPad: win.getComputedStyle(popup).getPropertyValue("--panel-padding").trim(), innerPad: win.getComputedStyle(inner).padding };
        const part = popup.shadowRoot && popup.shadowRoot.querySelector("[part~='content']");
        if (part) {
            const cs = win.getComputedStyle(part);
            out.partPad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(" ");
            const pr = part.getBoundingClientRect(), ir = inner.getBoundingClientRect();
            const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
            const br = parseFloat(cs.borderRightWidth) || 0;
            out.gapLeft = +(ir.left - pr.left - bl).toFixed(2);
            out.gapTop = +(ir.top - pr.top - bt).toFixed(2);
            out.gapRight = +(pr.right - br - ir.right).toFixed(2);
        }
        const r = popup.getBoundingClientRect();
        out.popup = Math.round(r.width) + " x " + Math.round(r.height);
        return out;
    };

    it("the panel draws the window's state as the main funnel's: a head bar, the kinds as icon tiles, My Library a tile, the groups a field; a tile's click shows only, Alt+click hides; its footer: Use as Default, Reset to Default", async () => {
        const btn = cfBtn();
        const panel = cfPanel();
        const chip = (row, v) => panel.querySelector(".wv-cf-chip[data-cf-row='" + row + "'][data-cf-value='" + v + "']");
        const click = cfClick;
        try {
            wv._wvCfRenderPanel(win, panel);
            // The head bar, the main funnel's: title, the hint, Clear and x (hidden while nothing is on).
            const head = panel.querySelector(".wv-cf-inner > .wv-filter-popup-headbar");
            assert.ok(head, "the main funnel's head bar, first in the panel");
            assert.strictEqual(head.querySelector(".wv-filter-popup-headtitle").textContent, "Filter Collections");
            assert.match(head.querySelector(".wv-filter-head-hint").textContent, /Alt/, "the Alt+click hint in the top bar");
            const clearBtn = head.querySelector(".wv-filter-clear-btn"), xBtn = head.querySelector(".wv-filter-clear-icon");
            assert.ok(clearBtn && xBtn, "Clear and x");
            assert.strictEqual(win.getComputedStyle(clearBtn).visibility, "hidden", "nothing on: no Clear");
            assert.isNull(panel.querySelector(".wv-cf-row, .wv-cf-hint"), "no chip rows or bottom hint of the old panel");
            // The kinds: icon tiles in one grey OR card.
            const card = panel.querySelector(".wv-filter-or-group[data-cf-row='kinds']");
            assert.ok(card, "the kinds' card");
            for (const v of ["collections", "searches", "feeds", "special"]) {
                const t = chip("kinds", v);
                assert.ok(t && card.contains(t), "the " + v + " tile in the card");
                assert.isTrue(t.classList.contains("wv-filter-opt-icon"), v + ": an icon tile, as the main funnel's");
                assert.ok(t.querySelector("img.wv-cf-icon"), v + ": its icon");
                assert.strictEqual(t.textContent.trim(), "", v + ": icon only, the name in the tooltip");
                assert.ok(t.getAttribute("title"), v + ": a tooltip");
            }
            assert.match(chip("kinds", "special").getAttribute("title"), /Duplicate Items.*Unfiled Items.*Trash/, "Special Rows: one tile, its rows named in the tooltip");
            if (wv._wvCfSfOn()) {
                const f = chip("secs", "folders");
                assert.ok(f && card.contains(f), "the saved-search folders' tile in the card");
                assert.isTrue(!!f.previousElementSibling && f.previousElementSibling.classList.contains("wv-filter-vertical-separator"), "after Zotero's divider");
            }
            assert.ok(panel.querySelector(".wv-filter-group-header[data-section='libraries']"), "the dashed separator before the libraries");
            const libCard = panel.querySelector(".wv-filter-or-group[data-cf-row='libs']");
            assert.ok(libCard && libCard.contains(chip("libs", "u")), "My Library: a tile of its own");
            assert.isNull(libCard.querySelector("[data-cf-value='" + gKey() + "']"), "no group tile: the groups go through the field");
            assert.ok(panel.querySelector(".wv-cf-groups-input"), "the groups' field");
            const gRow = panel.querySelector(".wv-cf-groups-list .wv-cf-group-opt[data-cf-value='" + gKey() + "']");
            assert.ok(gRow, "the group in the field's list");
            assert.isTrue(panel.querySelector(".wv-cf-groups-list").hidden, "the list hidden while the field has no focus");
            assert.isFalse(btn.classList.contains("wv-cf-active"), "nothing filtered: the funnel not lit");
            click(chip("kinds", "feeds"), true);
            await settle(() => !has("F1"), "Alt+click: Feeds hidden");
            assert.equal(chip("kinds", "feeds").getAttribute("data-excluded"), "true", "the chip redrawn as hidden");
            assert.isTrue(btn.classList.contains("wv-cf-active"), "lit");
            assert.match(btn.getAttribute("tooltiptext") || "", /Feeds/, "its tooltip names what is active");
            click(chip("kinds", "feeds"), false);
            await settle(() => has("F1") && has("S" + srch.id), "a click on the hidden tile: Feeds back, nothing else gone");
            click(chip("kinds", "feeds"), true);
            await settle(() => !has("F1"), "hidden again");
            click(chip("kinds", "collections"), false);
            await settle(() => has("C" + colA.id) && !has("S" + srch.id) && !has("F1"), "a click: only collections (Feeds is a kind: gone too), the hide cleared");
            assert.isUndefined(chip("kinds", "feeds").getAttribute("data-excluded") || undefined, "the Alt+click's hide cleared");
            assert.equal(chip("kinds", "collections").getAttribute("data-selected"), "true");
            const use = panel.querySelector(".wv-cf-use-default"), back = panel.querySelector(".wv-cf-reset-default");
            assert.ok(use && back, "the footer's two buttons");
            click(use);
            await settle(() => !!Zotero.Prefs.get(DEF), "Use as Default wrote the default");
            assert.deepEqual(JSON.parse(String(Zotero.Prefs.get(DEF))).kinds, { inc: ["collections"] });
            // Clear, in the top bar: everything shown in this window.
            const clr = panel.querySelector(".wv-filter-popup-headbar .wv-filter-clear-btn");
            assert.notStrictEqual(win.getComputedStyle(clr).visibility, "hidden", "a filter on: Clear shown");
            click(clr);
            await settle(() => has("S" + srch.id) && has("F1"), "Clear: every kind back");
            assert.isNull(chip("kinds", "collections").getAttribute("data-selected"), "the tile redrawn off");
        }
        finally {
            try { panel.hidePopup(); } catch (e) {}
            await reset(false);
        }
    });

    it("the group field: typing narrows with the main funnel's ranking, Enter picks the highlighted row, the pick a pill; the dot and the count while groups are hidden; Alt+click excludes, a pill's Alt+click turns it, its x takes it back", async () => {
        const panel = cfPanel();
        const extra = [];
        const input = () => panel.querySelector(".wv-cf-groups-input");
        const list = () => panel.querySelector(".wv-cf-groups-list");
        const listed = () => [...list().querySelectorAll(".wv-cf-group-opt")].map(b => b.getAttribute("data-cf-value"));
        const pill = (k) => panel.querySelector(".wv-cf-groups-pills .wv-filter-selected-pill[data-cf-value='" + k + "']");
        const libsSt = () => wv._wvCfState(win).libs;
        const type = (text) => { const i = input(); i.dispatchEvent(new win.FocusEvent("focus")); i.value = text; i.dispatchEvent(new win.Event("input", { bubbles: true })); };
        try {
            // Three more groups for the ranking: exact, then starting with, then containing.
            const gExact = await mkGroup("WVCF zq"), gPre = await mkGroup("WVCF zq two"), gSub = await mkGroup("Other WVCF zq");
            extra.push(gExact, gPre, gSub);
            const k = (g) => "g" + g.groupID;
            wv._wvCfRenderPanel(win, panel);
            assert.isNull(panel.querySelector(".wv-cf-groups-dot"), "nothing hidden: no dot");
            assert.notMatch(panel.querySelector(".wv-cf-groups-wrap").getAttribute("title") || "", /hidden/, "nothing hidden: no count");
            input().dispatchEvent(new win.FocusEvent("focus"));
            assert.isFalse(list().hidden, "the list shows while the field has focus");
            for (const g of [G, gExact, gPre, gSub]) assert.include(listed(), k(g), "every group listed for an empty text");
            type("wvcf zq");
            assert.deepEqual(listed(), [k(gExact), k(gPre), k(gSub)], "exact, then starting with, then containing; the others out");
            cfKey(input(), "ArrowDown");
            cfKey(input(), "ArrowDown");
            assert.strictEqual(list().querySelector(".wv-filter-opt-active").getAttribute("data-cf-value"), k(gPre), "the arrows move the highlight");
            cfKey(input(), "Enter");
            await settle(() => libsSt().inc.includes(k(gPre)), "Enter: the highlighted group shown only");
            assert.ok(pill(k(gPre)), "the pick is a pill");
            assert.match(panel.querySelector(".wv-cf-groups-pills .wv-filter-selected-line-label").textContent, /Any Group Library/);
            assert.strictEqual(input().value, "", "the text cleared by the pick");
            assert.notInclude(listed(), k(gPre), "a picked group leaves the list");
            // The dot and the count: every other group hidden.
            const total = wv._wvCfLibraries().filter(l => l.group).length;
            assert.ok(panel.querySelector(".wv-cf-groups-mark .wv-cf-groups-dot"), "groups hidden: the accent dot on the field's icon");
            assert.strictEqual(plain(panel.querySelector(".wv-cf-groups-wrap").getAttribute("title")), (total - 1) + " of " + total + " groups hidden in this window");
            await settle(() => !has("L" + G.libraryID) && has("L" + gPre.libraryID), "the tree: only that group of the groups");
            // A pill's Alt+click turns it into a hide.
            cfClick(pill(k(gPre)), true);
            await settle(() => libsSt().exc.includes(k(gPre)) && !libsSt().inc.length, "Alt+click on the pill: hidden instead");
            assert.strictEqual(pill(k(gPre)).getAttribute("data-exclude"), "true");
            assert.match(panel.querySelector(".wv-cf-groups-pills .wv-filter-selected-line-label").textContent, /^Group Library$/);
            assert.strictEqual(plain(panel.querySelector(".wv-cf-groups-wrap").getAttribute("title")), "1 of " + total + " groups hidden in this window");
            cfClick(pill(k(gPre)), true);
            await settle(() => libsSt().inc.includes(k(gPre)) && !libsSt().exc.length, "Alt+click on the hide pill: shown only again");
            cfClick(pill(k(gPre)), true);
            await settle(() => libsSt().exc.includes(k(gPre)), "and hidden");
            cfClick(pill(k(gPre)));
            await settle(() => !libsSt().exc.length && !libsSt().inc.length && !pill(k(gPre)), "a click on the hide pill: the group back, not shown only");
            input().dispatchEvent(new win.FocusEvent("focus"));
            cfClick(list().querySelector(".wv-cf-group-opt[data-cf-value='" + k(gPre) + "']"), true);
            await settle(() => libsSt().exc.includes(k(gPre)) && !!pill(k(gPre)), "hidden from the list");
            // Its x takes it back.
            cfClick(pill(k(gPre)).querySelector(".wv-filter-selected-pill-x"));
            await settle(() => !libsSt().exc.length && !libsSt().inc.length, "the pill's x: nothing on");
            assert.isNull(panel.querySelector(".wv-cf-groups-pills"), "no pill left");
            assert.isNull(panel.querySelector(".wv-cf-groups-dot"), "no dot left");
            // Alt+click on a row of the list hides that group.
            input().dispatchEvent(new win.FocusEvent("focus"));
            cfClick(list().querySelector(".wv-cf-group-opt[data-cf-value='" + gKey() + "']"), true);
            await settle(() => libsSt().exc.includes(gKey()) && !has("L" + G.libraryID), "Alt+click on a row: the group hidden, out of the tree");
            assert.ok(pill(gKey()) && pill(gKey()).getAttribute("data-exclude") === "true", "a hide pill");
            // A text matching nothing.
            type("zzqq-no-such-group");
            assert.ok(list().querySelector(".wv-cf-groups-empty"), "a text matching nothing says so");
        }
        finally {
            try { panel.hidePopup(); } catch (e) {}
            await reset(false);
            for (const g of extra) { try { await g.eraseTx(); made.splice(made.indexOf(g), 1); } catch (e) {} }
        }
    });

    it("Escape in the group field, as Zotero's search boxes: the first clears the text, the next hides the list, the next is the panel's", async () => {
        const panel = cfPanel();
        let close = null;
        try {
            close = await cfOpen();
            const input = panel.querySelector(".wv-cf-groups-input"), list = panel.querySelector(".wv-cf-groups-list");
            assert.ok(input && list, "the field and its list (the spec's group exists)");
            input.dispatchEvent(new win.FocusEvent("focus"));
            input.value = "wvcf";
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            assert.isFalse(list.hidden, "fixture: the list shown, a text in the field");
            let ev = cfKey(input, "Escape");
            assert.isTrue(ev.defaultPrevented, "the first Escape taken");
            assert.strictEqual(input.value, "", "the first Escape clears the text");
            assert.isFalse(list.hidden, "the list stays");
            assert.strictEqual(panel.state, "open");
            ev = cfKey(input, "Escape");
            assert.isTrue(ev.defaultPrevented, "the second Escape taken");
            assert.isTrue(list.hidden, "the second Escape hides the list");
            assert.strictEqual(panel.state, "open", "the panel stays");
            ev = cfKey(input, "Escape");
            assert.isFalse(ev.defaultPrevented, "the third Escape left to the panel (Gecko closes it on a real key: docs/real-input-testing.md)");
        }
        finally {
            if (close) await close();
            await reset(false);
        }
    });

    // Pinned group tiles (DEC-31 "pinned group tiles beside it"; DEC-33 "after the build: pins"; MJT
    // 2026-12-19 #9 "Right-click pins": Zotero's way, a right-click entry as its Pin Section). Branch funpins.
    /** The pin menu after a right-click on `el`, its one entry; null when no menu came. */
    const pinMenuOf = async (el) => {
        el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 200, screenY: 200 }));
        const menu = doc.getElementById("wv-cf-pin-menu");
        if (!menu) return null;
        await wvT.waitFor(() => menu.state === "open" || null, 3000, 50);
        return { menu, mi: menu.querySelector("menuitem.wv-cf-pin-mi") };
    };
    /** Runs the menu's entry (delivered asynchronously on an item of an open menu: tests.md) and waits for `pred`. */
    const pinRun = async (m, pred, what) => {
        if (m.menu.state === "open") m.mi.doCommand();
        else m.mi.dispatchEvent(new win.CustomEvent("command", { bubbles: true }));
        await settle(pred, what);
        try { m.menu.hidePopup(); } catch (e) {}
    };

    it("pins: a right-click on a group of the field's list pins it as a tile after My Library, named, out of the list and the pills; a click shows only, Alt+click hides; Clear keeps it; the tile's right-click unpins", async () => {
        const panel = cfPanel();
        let close = null;
        const pins = () => wv._wvCfState(win).pins;
        const libCard = () => panel.querySelector(".wv-filter-or-group[data-cf-row='libs']");
        const pinTile = () => libCard().querySelector(".wv-cf-pin[data-cf-value='" + gKey() + "']");
        const listRow = () => panel.querySelector(".wv-cf-groups-list .wv-cf-group-opt[data-cf-value='" + gKey() + "']");
        try {
            close = await cfOpen();
            assert.deepEqual(pins(), [], "fixture: nothing pinned");
            panel.querySelector(".wv-cf-groups-input").dispatchEvent(new win.FocusEvent("focus"));
            const row = listRow();
            assert.ok(row, "the group in the field's list");
            const m = await pinMenuOf(row);
            assert.ok(m && m.mi, "a right-click on the row opens the pin menu with one entry");
            assert.strictEqual(m.mi.getAttribute("data-l10n-id"), "weavero-cf-pin", "its entry: Pin Library");
            await pinRun(m, () => pins().includes(gKey()), "Pin Library pins the group in this window");
            await settle(() => !!pinTile(), "the panel drawn again: the group's tile");
            const t = pinTile();
            const mine = libCard().querySelector(".wv-cf-chip[data-cf-value='u']");
            assert.strictEqual(t.previousElementSibling, mine, "the tile right after My Library's");
            assert.strictEqual(t.querySelector(".wv-cf-pin-label").textContent, G.name, "the tile carries the group's name");
            assert.ok(t.querySelector("img.wv-cf-icon"), "and the group icon");
            assert.match(plain(t.getAttribute("title")), /right-click to unpin/, "its tooltip says how to unpin");
            assert.isNull(listRow(), "a pinned group leaves the field's list");
            assert.isFalse(cfBtn().classList.contains("wv-cf-active"), "a pin filters nothing: the funnel not lit");
            assert.isTrue(has("L" + G.libraryID), "a pin filters nothing: the group still in the tree");
            assert.isDefined(wv._wvCfCapture(win), "the window departs from the default: its own state");
            // Click = show only; the tile's state; no pill for it.
            cfClick(pinTile(), false);
            await settle(() => wv._wvCfState(win).libs.inc.includes(gKey()) && !has("T" + L), "the tile's click: only that group");
            assert.strictEqual(pinTile().getAttribute("data-selected"), "true", "the tile shows the pick");
            assert.isNull(panel.querySelector(".wv-cf-groups-pills [data-cf-value='" + gKey() + "']"), "no pill: the tile shows it");
            // Alt+click = hide.
            cfClick(pinTile(), true);
            await settle(() => wv._wvCfState(win).libs.exc.includes(gKey()) && !has("L" + G.libraryID), "Alt+click on the tile: the group hidden");
            assert.strictEqual(pinTile().getAttribute("data-excluded"), "true");
            // Clear: every row back, the pin kept.
            cfClick(panel.querySelector(".wv-filter-popup-headbar .wv-filter-clear-btn"));
            await settle(() => has("L" + G.libraryID) && has("T" + L), "Clear: everything shown");
            assert.deepEqual(pins(), [gKey()], "Clear keeps the pin");
            assert.ok(pinTile(), "the tile still there");
            // The tile's right-click: Unpin Library.
            const m2 = await pinMenuOf(pinTile());
            assert.ok(m2 && m2.mi, "a right-click on the tile opens the pin menu");
            assert.strictEqual(m2.mi.getAttribute("data-l10n-id"), "weavero-cf-unpin", "its entry: Unpin Library");
            await pinRun(m2, () => !pins().length, "Unpin Library takes the pin off");
            await settle(() => !pinTile() && !!panel.querySelector(".wv-cf-groups-list .wv-cf-group-opt[data-cf-value='" + gKey() + "']"), "the tile gone, the group back in the list");
            // A pill's right-click pins too.
            await wv._wvCfChip(win, "libs", gKey(), true);
            wv._wvCfRenderPanel(win, panel);
            const pill = panel.querySelector(".wv-cf-groups-pills .wv-filter-selected-pill[data-cf-value='" + gKey() + "']");
            assert.ok(pill, "fixture: the group hidden, a pill");
            const m3 = await pinMenuOf(pill);
            assert.ok(m3 && m3.mi && m3.mi.getAttribute("data-l10n-id") === "weavero-cf-pin", "a pill's right-click: Pin Library");
            await pinRun(m3, () => pins().includes(gKey()), "pinned from its pill");
            await settle(() => !!pinTile() && pinTile().getAttribute("data-excluded") === "true", "the tile keeps the group's hide");
            assert.isNull(panel.querySelector(".wv-cf-groups-pills [data-cf-value='" + gKey() + "']"), "the pill gone: the tile shows it");
        }
        finally {
            try { const pm = doc.getElementById("wv-cf-pin-menu"); if (pm) pm.hidePopup(); } catch (e) {}
            if (close) await close();
            await reset(false);
        }
    });

    it("pins go with the window: its session record and saved state, back from them; Use as Default carries them to a new window; a group deleted leaves no tile, its key kept", async function () {
        const panel = cfPanel();
        let w2 = null, gone = null;
        try {
            gone = await mkGroup("WVCF pin gone");
            const kGone = "g" + gone.groupID;
            await wv._wvCfPin(win, gKey(), true);
            await wv._wvCfPin(win, kGone, true);
            assert.deepEqual(wv._wvCfState(win).pins, [gKey(), kGone], "two pins, in pin order");
            const cap = wv._wvCfCapture(win);
            assert.deepEqual(cap, { pins: [gKey(), kGone] }, "the window's own state holds the pins, in their order");
            assert.deepEqual(wv._wvTabSessionCaptureMainState(win).collFunnel, cap, "in the session record");
            assert.deepEqual(wv._wvWinStateCapture(win).collFunnel, cap, "in the window's saved state");
            await wv._wvCfRestore(win, null);
            assert.deepEqual(wv._wvCfState(win).pins, [], "a session without them: none");
            await wv._wvTabSessionApplyMainState(win, { collFunnel: cap });
            assert.deepEqual(wv._wvCfState(win).pins, [gKey(), kGone], "back from the session record");
            wv._wvCfRenderPanel(win, panel);
            assert.deepEqual([...panel.querySelectorAll(".wv-cf-pin")].map(t => t.getAttribute("data-cf-value")), [gKey(), kGone], "two tiles, in pin order");
            // A group deleted: no tile, the key kept.
            // Not while a refresh of this window's tree runs: the session apply above puts the
            // saved-search folders back through a tree reload it does not await (search-folders.ts
            // _wvSfRestore -> _wvSfReload), and that refresh read the groups at its start. The group
            // erased under it came back with its rows when it ended; drawing them read the erased
            // group ("Group (7) has been disabled", collectionTree refresh -> Zotero.crash), and
            // every later spec met "Please restart Zotero" (runs b140fp, b140fptR; probe f1403p4,
            // 2026-12-20: refresh from +26 to +54 ms, the erase at +27..40 ms).
            await settle(() => !wv._wvSfRefreshPending && !wv._wvSfReloadDiag(cv).busy, "fixture: the session apply's tree reload over before the erase");
            await gone.eraseTx();
            made.splice(made.indexOf(gone), 1);
            gone = null;
            wv._wvCfRenderPanel(win, panel);
            assert.deepEqual([...panel.querySelectorAll(".wv-cf-pin")].map(t => t.getAttribute("data-cf-value")), [gKey()], "the deleted group's tile gone");
            assert.include(wv._wvCfState(win).pins, kGone, "its key kept where it is stored");
            assert.deepEqual(wv._wvCfPinned(win), [gKey()], "the pins in use: the live group only");
            // Use as Default: a new window starts with the pin.
            await wv._wvCfUseAsDefault(win);
            assert.deepEqual(JSON.parse(String(Zotero.Prefs.get(DEF))).pins, [gKey(), kGone], "the default holds the pins");
            w2 = await wvT.openMainWindow();
            assert.ok(w2, "a second main window");
            await wvT.front(win);
            assert.deepEqual(wv._wvCfPinned(w2), [gKey()], "a new window starts with the default's pins");
            // Reset to Default after an unpin: the default's pins back.
            await wv._wvCfPin(win, gKey(), false);
            assert.deepEqual(wv._wvCfPinned(win), [], "unpinned here");
            await wv._wvCfResetToDefault(win);
            assert.deepEqual(wv._wvCfPinned(win), [gKey()], "Reset to Default: the default's pin back");
        }
        finally {
            if (w2) { try { w2.close(); } catch (e) {} await wvT.waitFor(() => !Zotero.getMainWindows().includes(w2), 10000); }
            try { win.focus(); } catch (e) {}
            if (gone) { try { await gone.eraseTx(); made.splice(made.indexOf(gone), 1); } catch (e) {} }
            await reset(false);
        }
    });

    it("8 px around the content, as Zotero's tabs menu (_tabsMenuPanel.scss), the tiles as tight as before", async () => {
        const panel = cfPanel();
        let close = null;
        try {
            close = await cfOpen();
            const inner = panel.querySelector(".wv-cf-inner");
            const f = frameOf(panel, inner);
            const input = panel.querySelector(".wv-cf-groups-input");
            input.dispatchEvent(new win.FocusEvent("focus"));
            await wvT.sleep(150);   // fixed-wait: one layout pass for the list shown
            const fOpen = frameOf(panel, inner);
            say("[wv-test] coll-funnel frame (list closed): " + JSON.stringify(f) + "; list open: " + JSON.stringify(fOpen));
            assert.strictEqual(f.varPad, "8px", "--panel-padding on the funnel's panel: " + JSON.stringify(f));
            assert.strictEqual(f.innerPad, "0px", "the content box itself adds none: " + JSON.stringify(f));
            if (f.partPad !== undefined) {
                assert.strictEqual(f.partPad, "8px 8px 8px 8px", "the content part's padding: " + JSON.stringify(f));
                for (const s of ["gapLeft", "gapTop", "gapRight"]) assert.approximately(f[s], 8, 0.5, s + ": " + JSON.stringify(f));
            }
            const tile = panel.querySelector(".wv-cf-tile");
            assert.strictEqual(Math.round(tile.getBoundingClientRect().width), 26, "the 26-px tile, unchanged");
        }
        finally {
            if (close) await close();
            await reset(false);
        }
    });

    // MJT 2026-12-16 22:04: "I actually like the reader format, on the right. So change back the filter in
    // the collections pane to the right, so that it does not overlap with the pane itself". The reader's
    // annotations funnel opens 6 px past its sidebar's edge, level with its button: so does this panel past
    // the collections pane's edge. Level with the button and that near the pane, it stays attached (MJT
    // 2026-12-11 05:45, "Better align, either top right or bottom of the button": until 1.4.0-g5cf.8 it was
    // ~30 px right of and below the funnel). To 1.4.0-dev.23 it opened on the funnel's own end edge, over
    // the pane's last 8 px. The reference for the height is a plain menupopup opened `end_before` on the
    // funnel (Zotero's Tag Selector menu). The visible box is the panel's content part (the panel's own box
    // takes its shadow's room on Windows).
    it("the panel opens beside the pane: none of it over the pane, 6 px past its edge, its top on the funnel's; mirrored right to left; under the funnel when the window has no room there; the same from the keyboard", async () => {
        const panel = cfPanel();
        const R = (r) => [r.left, r.top, r.right, r.bottom].map(v => +v.toFixed(1));
        const geo = () => {
            const btn = cfBtn();
            const part = (panel.shadowRoot && panel.shadowRoot.querySelector("[part~='content']")) || panel;
            const pane = paneEl(), bar = btn.closest("toolbar");
            return { pos: panel.getAttribute("position"), dir: win.getComputedStyle(panel).direction, inner: win.innerWidth,
                // The real rects (the no-room case stubs the funnel's on the element itself).
                part: R(part.getBoundingClientRect()), btn: R(win.Element.prototype.getBoundingClientRect.call(btn)), pane: R(win.Element.prototype.getBoundingClientRect.call(pane)), bar: R(bar.getBoundingClientRect()) };
        };
        /** The collections pane the funnel is in: the column the panel must stay off. */
        const paneEl = () => cfBtn().closest("#zotero-collections-pane, [id^='zotero-collections-pane-tab']") || doc.getElementById("zotero-collections-pane");
        const GAP = 6;
        const beside = (g, label) => {
            const rtl = g.dir === "rtl", j = JSON.stringify(g);
            assert.strictEqual(g.pos, "end_before", label + ", beside the pane: " + j);
            const over = Math.max(0, Math.min(g.part[2], g.pane[2]) - Math.max(g.part[0], g.pane[0]));
            assert.strictEqual(over, 0, label + ", nothing of the panel over the pane: " + j);
            assert.approximately(rtl ? g.pane[0] - g.part[2] : g.part[0] - g.pane[2], GAP, 1, label + ", 6 px between the pane and the panel: " + j);
            assert.approximately(g.part[1], g.btn[1], 1.5, label + ", its top on the funnel's top: " + j);
        };
        const root = doc.documentElement;
        let close = null;
        /** The pane whose rect the no-room case stubs, null until then. */
        let stubbed = null;
        try {
            // Left to right.
            close = await cfOpen();
            let g = geo();
            say("[wv-test] coll-funnel placement ltr: " + JSON.stringify(g));
            beside(g, "left to right");
            await close(); close = null;
            // The reference: Zotero's way, a menupopup opened end_before on the same button.
            {
                const ref = doc.createXULElement("menupopup");
                ref.id = "wv-test-cf-ref-menu";
                ref.setAttribute("nonnative", "true");   // Else macOS shows it as its own menu, open and without a box (nsXULPopupManager.cpp).
                const mi = doc.createXULElement("menuitem"); mi.setAttribute("label", "Reference"); ref.appendChild(mi);
                (doc.querySelector("popupset") || doc.documentElement).appendChild(ref);
                try {
                    const shown = new Promise((res) => ref.addEventListener("popupshown", res, { once: true }));
                    ref.openPopup(cfBtn(), "end_before", 0, 0, false);
                    await Promise.race([shown, wvT.sleep(3000)]);   // fixed-wait: a bound on the popupshown wait
                    const refPart = (ref.shadowRoot && ref.shadowRoot.querySelector("[part~='content']")) || ref;
                    const rr = R(refPart.getBoundingClientRect()), bb = R(cfBtn().getBoundingClientRect());
                    const off = { ref: [rr[0] - bb[2], rr[1] - bb[1]], panel: [g.part[0] - g.btn[2], g.part[1] - g.btn[1]] };
                    say("[wv-test] coll-funnel placement vs Zotero's end_before menu: " + JSON.stringify({ off, ref: rr, btn: bb, state: ref.state }));
                    assert.strictEqual(ref.state, "open", "fixture: the reference menu opened");
                    assert.approximately(off.panel[0] - off.ref[0], g.pane[2] + GAP - g.btn[2], 1.5, "moved from Zotero's menu to past the pane's edge: " + JSON.stringify({ off, g }));
                    assert.approximately(off.panel[1], off.ref[1], 1.5, "the same y gap as Zotero's menu: " + JSON.stringify(off));
                }
                finally {
                    try { ref.hidePopup(); } catch (e) {}
                    ref.remove();
                }
            }

            // Right to left: the window's direction forced, the pane on the right.
            root.style.direction = "rtl";
            await wvT.sleep(300);   // fixed-wait: one layout pass
            close = await cfOpen();
            g = geo();
            say("[wv-test] coll-funnel placement rtl: " + JSON.stringify(g));
            if (g.dir === "rtl" && g.pane[0] >= 340) {
                beside(g, "right to left");
            }
            else assert.fail("fixture: the window did not lay itself out right to left: " + JSON.stringify(g));
            await close(); close = null;
            root.style.removeProperty("direction");
            await wvT.sleep(300);   // fixed-wait: one layout pass

            // No room between the pane and the window's end: Zotero's drop-down under the funnel.
            // The window cannot be made narrow enough for this case: Zotero's items list and item pane
            // keep minimum widths that held the pane at 273 px in a 1000-px window, even with their
            // min-width dropped (g5cf6t, g5cf6s, 2026-12-10). So the pane reports an end edge 100 px
            // from the window's end -- the rect the funnel's placement reads to decide -- and Gecko
            // places the panel for real under the real funnel; the stub goes in the finally.
            const fb = cfBtn(), pe = paneEl();
            const real = pe.getBoundingClientRect();
            stubbed = pe;
            pe.getBoundingClientRect = () => new win.DOMRect(real.left, real.top, win.innerWidth - 100 - real.left, real.height);
            close = await cfOpen();
            g = geo();
            say("[wv-test] coll-funnel placement no room: " + JSON.stringify(g));
            assert.isBelow(g.inner - pe.getBoundingClientRect().right, 340, "fixture: the pane reports no room: " + JSON.stringify(g));
            assert.strictEqual(g.pos, "after_end", "under the funnel when there is no room beside it: " + JSON.stringify(g));
            assert.approximately(g.part[1], g.btn[3], 1, "under the funnel: " + JSON.stringify(g));
            // End-aligned with the funnel when that keeps it on the screen; else Gecko slides it back onto the
            // screen (the real funnel can sit ~192 px from the start: 192 - 340 < 0, g5cf6u). Where Gecko keeps
            // it (nsMenuPopupFrame.cpp, mozilla-firefox main of 2026-12-11): GetConstraintRect takes the
            // ANCHOR's screen and its AVAILABLE area (GetAvailRect: MenusCanOverlapOSBar is 0 on Windows and
            // GTK, nsLookAndFeel.cpp), widened by the popup's input-region margin; FlipOrResize, with no
            // horizontal flip for a panel, moves the popup's box to that start edge. The box's extra over the
            // visible part (the panel's shadow room on Windows) IS that margin, so the visible part lands on
            // availLeft itself, and the end-aligned part fits when its start is at or past availLeft (measured
            // 12 Dec: box 4 px wider each side, part exactly on the edge, Windows and Linux).
            // All in screen coordinates: on Linux (headless) the window's inner box starts at the screen's
            // left edge, but a Windows 11 normal window has an invisible 8-px frame (src-ts-dom.md, "WINDOW
            // GEOMETRY ACROSS MONITORS"), and a panel slid onto the screen reads window x -8 there (N7, 12 Dec:
            // red 8 of 8 on Windows in window coordinates); a taskbar docked left moves availLeft (review of
            // cfwin, 12 Dec).
            const ws = win.screen;
            const scr = { innerScreenX: +win.mozInnerScreenX.toFixed(1), innerScreenY: +win.mozInnerScreenY.toFixed(1), screenX: win.screenX,
                screen: [ws.left, ws.top, ws.width, ws.height], avail: [ws.availLeft, ws.availTop, ws.availWidth, ws.availHeight],
                outer: win.outerWidth, dpr: win.devicePixelRatio, sizemode: root.getAttribute("sizemode"), box: R(panel.getBoundingClientRect()) };
            /** Window to screen coordinates, CSS px. */
            const sx = (x) => x + win.mozInnerScreenX, sy = (y) => y + win.mozInnerScreenY;
            const w = g.part[2] - g.part[0];
            // Gecko takes the funnel's screen; `win.screen` is the one holding most of the window. A window
            // across two monitors with the funnel on the other one: the screen checks would measure from the
            // wrong edges, so only the reference menu (below, any screen layout) decides then.
            const oneScreen = sx(g.btn[0]) >= ws.left && sx(g.btn[2]) <= ws.left + ws.width && sy(g.btn[1]) >= ws.top && sy(g.btn[3]) <= ws.top + ws.height;
            /** Room between the available area's start and where the end-aligned visible part would start. */
            const room = sx(g.btn[2]) - w - ws.availLeft;
            /** A band this wide on either side of the edge is left open, both outcomes being Gecko's: the box's
             *  extra over its visible part (if it were not the input-region margin, the edge would move by it)
             *  and sub-pixel rounding (review of cfwin, 12 Dec). */
            const band = Math.max(0, g.part[0] - scr.box[0]) + 1.5;
            const partScreen = [sx(g.part[0]), sy(g.part[1]), sx(g.part[2]), sy(g.part[3])].map(v => +v.toFixed(1));
            const ctx = () => JSON.stringify({ g, scr, oneScreen, room: +room.toFixed(1), band, partScreen });
            say("[wv-test] coll-funnel placement no room, screen: " + ctx());
            const endAligned = Math.abs(g.part[2] - g.btn[2]) <= 1, atEdge = Math.abs(partScreen[0] - ws.availLeft) <= 1.5;
            if (oneScreen) {
                if (room >= band) assert.isTrue(endAligned, "its end edge on the funnel's: " + ctx());
                else if (room <= -band) assert.isTrue(atEdge, "slid back onto the screen, its start on the available area's start: " + ctx());
                else assert.isTrue(endAligned || atEdge, "at the edge: end-aligned or on the available area's start: " + ctx());
                // Inside the available area on both axes (a taskbar at the top or bottom too).
                assert.isAtLeast(partScreen[0], ws.availLeft - 1, "on screen, start: " + ctx());
                assert.isAtMost(partScreen[2], ws.availLeft + ws.availWidth + 1, "on screen, end: " + ctx());
                assert.isAtLeast(partScreen[1], ws.availTop - 1, "on screen, top: " + ctx());
                assert.isAtMost(partScreen[3], ws.availTop + ws.availHeight + 1, "on screen, bottom: " + ctx());
            }
            else say("[wv-test] coll-funnel placement no room: the funnel is not on the window's screen; the reference menu alone decides");
            // And where Gecko puts Zotero's own menu of the same width, opened the same way (after_end) on the
            // same funnel -- whatever the screens. Not inside the open band (the menu has no shadow room).
            if (close) { await close(); close = null; }
            if (!oneScreen || Math.abs(room) >= band) {
                const ref = doc.createXULElement("menupopup");
                ref.id = "wv-test-cf-ref-menu-noroom";
                ref.setAttribute("nonnative", "true");   // Else macOS shows it as its own menu, open and without a box (nsXULPopupManager.cpp).
                const mi = doc.createXULElement("menuitem"); mi.setAttribute("label", "Reference"); ref.appendChild(mi);
                const openRef = async () => {
                    const shown = new Promise((res) => ref.addEventListener("popupshown", res, { once: true }));
                    ref.openPopup(cfBtn(), "after_end", 0, 0, false);
                    await Promise.race([shown, wvT.sleep(3000)]);   // fixed-wait: a bound on the popupshown wait
                    const p = (ref.shadowRoot && ref.shadowRoot.querySelector("[part~='content']")) || ref;
                    return { part: R(p.getBoundingClientRect()), box: R(ref.getBoundingClientRect()), state: ref.state };
                };
                const hideRef = async () => {
                    if (ref.state === "closed") return;
                    const hidden = new Promise((res) => ref.addEventListener("popuphidden", res, { once: true }));
                    try { ref.hidePopup(); } catch (e) {}
                    await Promise.race([hidden, wvT.sleep(3000)]);   // fixed-wait: a bound on the popuphidden wait
                };
                try {
                    (doc.querySelector("popupset") || doc.documentElement).appendChild(ref);
                    // Sized so its visible part is the panel's width: the box's extra (shadow room) measured first.
                    let r = await openRef();
                    assert.strictEqual(r.state, "open", "fixture: the reference menu opened (first open, measuring its box): " + JSON.stringify(r));
                    const extra = (r.box[2] - r.box[0]) - (r.part[2] - r.part[0]);
                    await hideRef();
                    ref.style.width = ref.style.minWidth = ref.style.maxWidth = (w + extra) + "px";
                    r = await openRef();
                    say("[wv-test] coll-funnel placement no room vs Zotero's after_end menu: " + JSON.stringify({ ref: r, extra, panel: g.part }));
                    assert.strictEqual(r.state, "open", "fixture: the reference menu opened: " + JSON.stringify(r));
                    assert.approximately(r.part[2] - r.part[0], w, 1.5, "fixture: the reference menu as wide as the panel: " + JSON.stringify({ ref: r, panel: g.part }));
                    assert.approximately(g.part[0], r.part[0], 1.5, "the panel where Gecko puts Zotero's own menu of its width: " + JSON.stringify({ ref: r, panel: g.part, scr }));
                }
                finally {
                    try { ref.hidePopup(); } catch (e) {}
                    ref.remove();
                }
            }
            // From the keyboard too (pre-merge review of g5cf-m, 2026-12-11): decided at mousedown
            // only, a panel Enter or Space opened kept the last position, beside the pane.
            if (close) { await close(); close = null; }
            panel.setAttribute("position", "end_before");
            fb.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.strictEqual(panel.getAttribute("position"), "after_end", "Enter decides where the panel opens, as a press does");
            try { if (panel.state !== "closed") panel.hidePopup(); } catch (e) {}
            await wvT.waitFor(() => panel.state === "closed" || null, 3000, 50);
            // With room again, after that fallback: the key alone puts it back beside the pane.
            delete pe.getBoundingClientRect; stubbed = null;
            for (const key of ["Enter", " "]) {
                panel.setAttribute("position", "after_end");
                panel.style.removeProperty("margin-left");
                fb.dispatchEvent(new win.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
                if (panel.state === "closed") panel.openPopup(fb, "", 0, 0, false, false);
                await settle(() => panel.state === "open", "the panel opened from the keyboard");
                g = geo();
                say("[wv-test] coll-funnel placement keyboard: " + JSON.stringify(g));
                beside(g, "from the keyboard (" + (key.trim() || "Space") + ")");
                panel.hidePopup();
                await wvT.waitFor(() => panel.state === "closed" || null, 3000, 50);
            }
        }
        finally {
            if (close) await close();
            root.style.removeProperty("direction");
            if (stubbed) {
                try { delete stubbed.getBoundingClientRect; } catch (e) {}
            }
            await wvT.sleep(300);   // fixed-wait: one layout pass
            await reset(false);
        }
    });

    it("teardown leaves no layer and every row back; wiring again brings the funnel back", async () => {
        try {
            await set(kinds([], ["collections"]));
            await settle(() => !has("C" + colA.id), "fixture: filtered");
            await wv._wvCfTeardown();
            await settle(() => has("C" + colA.id), "every row back");
            // No layer of its own, ever: the rule runs in the hidden collections' `wv-hid` layers
            // (one AND rule; their teardown is theirs), the marks in the fold's class layer.
            const proto = Object.getPrototypeOf(cv);
            const layers = (host, m) => wvT.lib().wvWrapLayers(host, m).map(l => l.layer);
            for (const m of ["_includedInTree", "_expandRow", "_refreshRowMap", "isContainerEmpty"]) {
                for (const host of [cv, proto]) assert.notInclude(layers(host, m).join(" "), "collfunnel", "no funnel layer on " + m);
            }
            assert.include(layers(cv, "_includedInTree"), "wv-hid", "the hidden collections' layer stays");
            assert.isNull(doc.querySelector(".wv-cf-tb-button, .wv-cf-empty, #wv-cf-style"), "no button, message or sheet");
            wv._wvCfWire(win);
            await wv._wvCfRefreshWin(win);
            await settle(() => !has("C" + colA.id) && !!doc.querySelector(".wv-cf-tb-button"), "wired again: the window's funnel applies");
        }
        finally { await reset(false); }
    });

    // The Bookmarks section chip per layout (plan 2026-12-05 section C, "coll-funnel: chip per layout") was
    // classic's alone; it went with that layout (archived 2026-12-06), and the test with it.

    // Review 2026-11-28 (A): the pane's Bookmarks only, read in as "show only the Bookmarks pane",
    // turned the saved-search folders off: the tree behind it was rebuilt flat, and Reset to
    // Default, the pane's own switch or its "Now showing" line never rebuilt it; the funnel's dot
    // stayed lit after the pane's own switch; a stored "hide folders" was dropped by the next chip.
    // Since the column's tabs: the Bookmarks tab (the pane's "Bookmarks only" before them) is the same case.
    it("the Bookmarks tab leaves the saved-search folders alone and never lights the funnel; a stored folders hide survives it", async function () {
        assert.isTrue(wv._wvBmpOn() && wv._wvSfOn(), "fixture: both trials on in a pre-release build (devOnly)");
        const btn = () => wvT.lib().wvViewEl(doc, "zotero-collections-toolbar").querySelector(".wv-cf-tb-button");
        const folderRow = () => rowsOf().some(r => r.ref && r.ref.wvSf);
        let fid = null;
        try {
            await wv._wvSfLoad();
            fid = wv._wvSfNewFolder(L, P + "Folder A", null);
            wv._wvSfAssign([srch], fid);
            await settle(folderRow, "fixture: a folder of saved searches");
            wv._wvBmpSetTab(win, "bookmarks");
            assert.equal(wv._wvBmpLayoutState(win, "tabs").tab, "bookmarks", "fixture: the Bookmarks tab");
            assert.isFalse(wv._wvCfFoldersOff(win), "the Bookmarks tab is the column's: the folders stay in the tree behind it");
            assert.isFalse(btn().classList.contains("wv-cf-active"), "the funnel not lit by the tab");
            assert.notInclude(wv._wvCfState(win).secs.inc, "bookmarks", "nor in the funnel's state");
            await wv._wvCfResetToDefault(win);
            assert.equal(wv._wvBmpLayoutState(win, "tabs").tab, "bookmarks", "Reset to Default: the funnel's, the tab stays");
            wv._wvBmpSetTab(win, "collections");
            await settle(folderRow, "the Collections tab: the folder row there");
            assert.isFalse(btn().classList.contains("wv-cf-active"), "the funnel still not lit");
            // A window that hides the folders, then the Bookmarks tab, then a chip of another row: the
            // folders hide stays the window's.
            await set({ secs: { inc: [], exc: ["folders"] } });
            wv._wvBmpSetTab(win, "bookmarks");
            await wv._wvCfChip(win, "kinds", "feeds", true);
            assert.deepEqual((wv._wvCfCapture(win) || {}).secs, { exc: ["folders"] }, "the folders hide kept: " + JSON.stringify(wv._wvCfCapture(win)));
        }
        finally {
            try { wv._wvBmpSetTab(win, "collections"); } catch (e) {}
            try { if (fid) wv._wvSfDeleteFolder(L, fid); } catch (e) {}
            await reset(false);
        }
    });

    // Review 2026-11-28 (H, and the plan's creation limit): a collection added while the funnel
    // hides collections is not in the tree, but Zotero's notify still got its insertion index
    // and moved the selection one row down per added collection (collectionTree.jsx notify
    // 'add', `addedIndex <= focused`) -- a sync batch of N moved it N rows.
    it("a collection added while the funnel hides collections: not in the tree, the selection stays; shown once the funnel shows them", async function () {
        let late = null;
        try {
            await set(kinds([], ["collections"]));
            await settle(() => !typesOf().includes("collection") && has("S" + srch.id), "fixture: collections hidden");
            await cv.selectByID("S" + srch.id);
            await settle(() => focusedID() === "S" + srch.id, "fixture: the saved search selected");
            // As sync and undo save (syncLocal.js, undoHistory.js): no auto-select.
            late = /** @type {any} */ (new Zotero.Collection());
            late.name = P + "Added late"; late.libraryID = L;
            await late.saveTx({ skipSelect: true });
            made.unshift(late);
            await wvT.waitFor(() => focusedID() !== "S" + srch.id || null, 1500, 50);
            assert.equal(focusedID(), "S" + srch.id, "the selection stays on the saved search");
            assert.isFalse(has("C" + late.id), "the new collection is not in the tree (collections hidden)");
            assert.isTrue(wvT.lib().wvViewEl(doc, "zotero-collections-toolbar").querySelector(".wv-cf-tb-button").classList.contains("wv-cf-active"), "the funnel lit says why");
            await set(null);
            await settle(() => has("C" + late.id), "the funnel shows collections: the new one there");
        }
        finally { await reset(false); }
    });

    // Review 2026-11-28 (B): the funnel drops a library holding no row it shows; a collection
    // later added to it (sync, another window) never brought it back -- the Group Libraries
    // fold's notify layer drops an id whose library row is missing, and nothing re-asked the
    // funnel -- and a library losing its last shown row kept its bare row.
    it("a library the funnel left out comes back when a row it shows arrives, and goes again when that row goes", async function () {
        let g2 = null, late = null;
        try {
            g2 = await step("fixture: a second group saved", mkGroup(P + "group two"));
            await step("the funnel set to collections only", set(kinds(["collections"], [])));
            await settle(() => has("C" + colA.id) && !has("L" + g2.libraryID), "fixture: only collections, the empty group out");
            late = await step("a collection saved in the group", mkCollection(P + "In group two", g2.libraryID));
            await settle(() => has("L" + g2.libraryID) && has("C" + late.id), "the group holds a collection now: back with it");
            await step("the collection erased", late.eraseTx());
            made.splice(made.indexOf(late), 1);
            await settle(() => !has("L" + g2.libraryID), "its last collection gone: the group goes again");
        }
        finally { await step("the reset after the test", reset(false)); }
    });

    // Second review 2026-11-28 (2): a row added or modified in a library whose row was out of the
    // tree rebuilt every tree of the window a moment later (_wvCfNotifyIds -> _wvCfRefreshSoon),
    // whoever had taken the library out -- also the Group Libraries line folding the groups away
    // and the hidden collections hiding the library whole. Under any kinds filter every sync
    // batch, a collaborator's rename or a New Collection in another window rebuilt the trees and
    // scrolled them back to the selected row, for no row changed (the fold rebuilds its groups at
    // its unfold).
    it("a row added to a library the fold or the hidden collections took out rebuilds nothing", async function () {
        wvT.method("_wvGfToggle");
        const calls = [];
        let hid = false, folded = false;
        try {
            await set(kinds([], ["feeds"]));
            await settle(() => !has("F1") && has("L" + G.libraryID), "fixture: Feeds hidden, the group shown");
            await cv.selectLibrary(L);
            await settle(() => focusedID() === "L" + L, "fixture: My Library selected");
            await wv._wvGfToggle(cv, true);
            folded = true;
            await settle(() => has("HG") && !has("L" + G.libraryID), "fixture: the groups folded");
            wv._wvCfRefreshSoon = function () { calls.push("rebuild"); };
            const a = await mkCollection(P + "Added folded", G.libraryID);
            a.name = P + "Added folded renamed";
            await a.saveTx();
            await wvT.sleep(300);
            assert.deepEqual(calls, [], "the fold took the group out: nothing for the funnel to rebuild");
            await wv._wvGfToggle(cv, true);
            folded = false;
            await settle(() => has("L" + G.libraryID), "the line unfolded: the group back");
            await wv._wvHidHide([G], win);
            hid = true;
            await settle(() => !has("L" + G.libraryID), "fixture: the group hidden by the hidden collections");
            await mkCollection(P + "Added hidden", G.libraryID);
            await wvT.sleep(300);
            assert.deepEqual(calls, [], "the hidden collections took the group out: nothing for the funnel to rebuild");
        }
        finally {
            try { delete wv._wvCfRefreshSoon; } catch (e) {}
            if (hid) { try { await wv._wvHidShow(win, null, null, [G.libraryID]); } catch (e) {} }
            if (folded) { try { await wv._wvGfToggle(cv, true); } catch (e) {} }
            try { if (B.prefHasUserValue("weavero.groupLibrariesCollapsed")) B.clearUserPref("weavero.groupLibrariesCollapsed"); } catch (e) {}
            await reset(false);
        }
    });

    // Review 2026-11-28 (C): a library, collection or saved search the funnel left out could not
    // be reached -- a zotero://select link, Show Item in Library (collectionTree.jsx selectItems
    // selects the item's library first) and a bookmark's click did nothing. As the hidden
    // collections' bookmark reveal (pane.ts _wvHidReveal): shown while selected. Second review
    // (2026-11-28, 1): for a navigation only -- a bare selectLibrary is the fallbacks' probe
    // ("a fallback's selectLibrary never shows ..." below), so the library is reached here by a
    // library bookmark's click.
    it("a library or collection the funnel left out is reached: shown while it is selected, gone again after", async function () {
        try {
            await set(kinds(["searches"], []));
            await settle(() => has("S" + srch.id) && !has("L" + G.libraryID) && !has("C" + colA.id), "fixture: only saved searches, the group out");
            await wv._bmShowInLibrary({ type: "library", libraryID: G.libraryID }, win);
            await settle(() => focusedID() === "L" + G.libraryID, "a library bookmark: the group selected");
            await cv.selectLibrary(L);
            await settle(() => focusedID() === "L" + L && !has("L" + G.libraryID), "another row selected: the group out again");
            await wv._bmShowInLibrary({ type: "collection", libraryID: L, collectionKey: colA.key }, win);
            await settle(() => focusedID() === "C" + colA.id, "a collection bookmark: the collection selected");
            await cv.selectLibrary(L);
            await settle(() => !has("C" + colA.id), "hidden again once another row is selected");
        }
        finally {
            try { win.focus(); } catch (e) {}
            await reset(false);
        }
    });

    // Second review 2026-11-28 (1): the C reveal ran on EVERY selectLibrary that found no row, and
    // Weavero's fallbacks ask selectLibrary(My Library) as a probe, going on to the next row when
    // it answers false -- the hidden collections' refresh (pane.ts _wvHidRefreshWin), the Group
    // Libraries fold's reload (group-fold.ts _wvGfReloadKeep), Zotero 11's library tab restore
    // (libraryView.js _restoreLibraryTabState). With My Library left out by the funnel, hiding the
    // selected group through the hidden collections showed and selected My Library.
    it("a fallback's selectLibrary never shows a library the funnel left out: only a navigation does", async function () {
        let hid = false;
        try {
            await set({ libs: { inc: [], exc: ["u"] } });
            await settle(() => !has("L" + L) && has("L" + G.libraryID), "fixture: My Library left out");
            assert.isFalse(!!(await cv.selectLibrary(L)), "a bare selectLibrary answers false, as Zotero does for a row not in the tree");
            assert.isFalse(has("L" + L), "My Library still out");
            await cv.selectLibrary(G.libraryID);
            await settle(() => focusedID() === "L" + G.libraryID, "fixture: the group selected");
            await wv._wvHidHide([G], win);
            hid = true;
            await settle(() => !has("L" + G.libraryID), "the group hidden by the hidden collections");
            await wvT.sleep(200);
            assert.isFalse(has("L" + L), "My Library not shown by their fallback");
            assert.notEqual(focusedID(), "L" + L, "nor selected");
        }
        finally {
            if (hid) { try { await wv._wvHidShow(win, null, null, [G.libraryID]); } catch (e) {} }
            await reset(false);
        }
    });

    // Second review 2026-11-28 (3, 6, 7): a zotero://select link to a collection or saved search
    // the funnel left out did nothing -- Weavero's link handler (index.ts) and Zotero's
    // (ZoteroProtocolHandler.mjs) call selectCollection / selectSearch, whose
    // expandToCollection / _expandToID finds no row (collectionTree.jsx asks _includedInTree
    // first); the C fix reached libraries only.
    it("a link to a collection or saved search the funnel left out reaches it, with its library row", async function () {
        try {
            await set(kinds(["searches"], []));
            await settle(() => has("S" + srch.id) && !has("C" + colA.id), "fixture: only saved searches");
            assert.isTrue(!!(await cv.selectCollection(colA.id)), "selectCollection reaches the collection");
            await settle(() => focusedID() === "C" + colA.id, "the collection selected");
            await cv.selectLibrary(L);
            await settle(() => !has("C" + colA.id), "hidden again once another row is selected");
            await set(kinds(["collections"], []));
            await settle(() => has("C" + colA.id) && !has("S" + srch.id), "fixture: only collections");
            assert.isTrue(!!(await cv.selectSearch(srch.id)), "selectSearch reaches the saved search");
            await settle(() => focusedID() === "S" + srch.id, "the saved search selected");
            await cv.selectLibrary(L);
            await settle(() => !has("S" + srch.id), "hidden again once another row is selected");
            // A collection of a library the funnel hides: its library row comes with it.
            await set({ libs: { inc: [], exc: [gKey()] } });
            await settle(() => !has("L" + G.libraryID) && has("C" + colA.id), "fixture: the group hidden by the funnel");
            assert.isTrue(!!(await cv.selectCollection(colG.id)), "selectCollection reaches a collection of that library");
            await settle(() => focusedID() === "C" + colG.id && has("L" + G.libraryID), "the collection selected, under its library row");
            await cv.selectLibrary(L);
            await settle(() => !has("L" + G.libraryID) && !has("C" + colG.id), "both gone again");
        }
        finally {
            try { win.focus(); } catch (e) {}
            await reset(false);
        }
    });

    // Second review 2026-11-28 (4): the Trash and the special rows the funnel left out were not
    // reached either -- Weavero's link to trashed items (index.ts selectTrash), a bookmark of a
    // special row (bookmarks.ts treerow: it revealed saved searches only).
    it("the Trash the funnel left out is reached by selectTrash and by a bookmark of it", async function () {
        try {
            await set(kinds([], ["special"]));
            await settle(() => !has("T" + L) && has("C" + colA.id), "fixture: the special rows hidden");
            assert.isTrue(!!(await cv.selectTrash(L)), "selectTrash reaches the Trash");
            await settle(() => focusedID() === "T" + L, "the Trash selected");
            await cv.selectLibrary(L);
            await settle(() => focusedID() === "L" + L && !has("T" + L), "hidden again once another row is selected");
            await wv._bmShowInLibrary({ type: "treerow", rowID: "T" + L }, win);
            await settle(() => focusedID() === "T" + L, "a bookmark of the Trash: selected");
            await cv.selectLibrary(L);
            await settle(() => !has("T" + L), "hidden again");
            // A library the funnel hides: its Trash under its library row.
            await set({ libs: { inc: [], exc: [gKey()] } });
            await settle(() => !has("L" + G.libraryID) && has("T" + L), "fixture: the group hidden by the funnel");
            assert.isTrue(!!(await cv.selectTrash(G.libraryID)), "selectTrash reaches that library's Trash");
            await settle(() => focusedID() === "T" + G.libraryID && has("L" + G.libraryID), "its Trash selected, under its library row");
            await cv.selectLibrary(L);
            await settle(() => !has("L" + G.libraryID) && !has("T" + G.libraryID), "both gone again");
        }
        finally {
            try { win.focus(); } catch (e) {}
            await reset(false);
        }
    });

    // The navigation that does reach a library the funnel left out: Zotero's selectItems (a
    // zotero://select link to an item, Show Item in Library). An item of the spec's own, made with
    // the sync reminder held off: Zotero shows its banner 5 s after an item event in a profile
    // without sync (zoteroPane.js showSetUpSyncReminder) unless it was shown within 7 days -- the
    // banner stays and shrinks the next spec's tree (see the fixture).
    it("Show Item in Library reaches an item of a library the funnel left out", async function () {
        this.timeout(60000);
        const LD = "sync.reminder.setUp.lastDisplayed";
        const had = B.prefHasUserValue(LD) ? Zotero.Prefs.get(LD) : null;
        /** @type {any} */ let item = null;
        let t0 = 0;
        try {
            Zotero.Prefs.set(LD, Math.round(Date.now() / 1000));
            assert.isFunction(cv.selectItems, "fixture: CollectionTree.selectItems");
            item = new Zotero.Item("book");
            item.libraryID = G.libraryID;
            item.setField("title", P + "item");
            t0 = Date.now();
            await item.saveTx({ skipSelect: true });
            await set(kinds(["searches"], []));
            await settle(() => has("S" + srch.id) && !has("L" + G.libraryID), "fixture: only saved searches, the group out");
            await cv.selectLibrary(L);
            await settle(() => focusedID() === "L" + L, "fixture: My Library selected");
            const n = await cv.selectItems([item.id]);
            await settle(() => focusedID() === "L" + G.libraryID, "the item's library shown and selected");
            assert.equal(n, 1, "the item selected in it");
            await cv.selectLibrary(L);
            await settle(() => !has("L" + G.libraryID), "gone again once another row is selected");
            // Second review (4): a trashed item -- Zotero's selectItems selects its library, finds
            // no item there and goes to the Trash (selectTrash), which the funnel also left out
            // (only Saved searches: no special row). Its Trash shown, its library row kept.
            item.deleted = true;
            t0 = Date.now();
            await item.saveTx({ skipSelect: true });
            await settle(() => focusedID() === "L" + L && !has("L" + G.libraryID), "fixture: the item trashed, the group out");
            // The trashed item's Trash reveal replaces the library's: on Zotero 10 the library
            // reveal's select listener, removed, still ran once and ended it (pane.ts
            // _wvHidRevealCheck; found 2026-11-28).
            const m = await cv.selectItems([item.id]);
            await settle(() => focusedID() === "T" + G.libraryID && has("L" + G.libraryID), "the group's Trash shown and selected, under its library row (selectItems answered " + m + ")");
            assert.equal(m, 1, "the trashed item selected there");
            await cv.selectLibrary(L);
            await settle(() => !has("T" + G.libraryID) && !has("L" + G.libraryID), "both gone again");
        }
        finally {
            try { win.focus(); } catch (e) {}
            await reset(false);
            if (item) { try { t0 = Date.now(); await item.eraseTx(); } catch (e) {} }
            // The reminder's timer reads the pref 5 s after the last item event.
            if (t0) await wvT.sleep(Math.max(0, 5500 - (Date.now() - t0)));
            try { if (had === null) Zotero.Prefs.clear(LD); else Zotero.Prefs.set(LD, had); } catch (e) {}
        }
    });

    // Guards 54bd11f2 (second review 2026-11-28, 4): _wvHidReveal took a special row's type from its
    // table (pane.ts WV_HID_SPECIAL_ROW) with a plain property read, which also answers for a name
    // every object inherits -- {type: "constructor"} passed as a special row, was asked of Zotero's
    // virtual-collection setting, and, its library left out by the funnel, ended the reveal in place
    // to select a row id made of Object's function. The callers' own inputs carry Zotero's six types
    // only (_wvHidRevealTargetOf), so these hand it the inherited names directly.
    const INHERITED = ["constructor", "toString"];
    it("an inherited name is no special row: no reveal, and Zotero's virtual-collection setting is never asked about it", async function () {
        const ZP = /** @type {any} */ (Zotero.Prefs);
        const orig = ZP.getVirtualCollectionStateForLibrary;
        /** @type {string[]} */ const asked = [];
        try {
            await set(kinds([], ["special"]));
            await settle(() => !has("T" + L) && has("C" + colA.id), "fixture: the special rows hidden");
            assert.isTrue(!!(await cv.selectTrash(L)), "fixture: selectTrash reaches the Trash");
            await settle(() => focusedID() === "T" + L, "fixture: the Trash selected, a reveal in place");
            // Zotero's own tree asks it for its row types (collectionTree.jsx): only another name counts.
            ZP.getVirtualCollectionStateForLibrary = function (_libraryID, type) { asked.push(String(type)); return orig.apply(this, arguments); };
            for (const type of INHERITED) assert.isFalse(await wv._wvHidReveal(win, { type, libraryID: L }), type + ": no reveal");
            const other = asked.filter((t) => !VIRTUAL.includes(t));
            assert.deepEqual(other, [], "never asked for an inherited name (asked: " + asked.join(", ") + ")");
            assert.equal(focusedID(), "T" + L, "the Trash still selected");
            assert.isTrue(has("T" + L), "its reveal still in place");
        }
        finally {
            ZP.getVirtualCollectionStateForLibrary = orig;
            try { win.focus(); } catch (e) {}
            try { await cv.selectLibrary(L); } catch (e) {}
            await reset(false);
        }
    });

    it("an inherited name is no special row: a reveal in place stays, also of a library the funnel left out", async function () {
        try {
            await set({ libs: { inc: [], exc: [gKey()] } });
            await settle(() => !has("L" + G.libraryID) && has("L" + L), "fixture: the group left out by the funnel");
            await wv._bmShowInLibrary({ type: "library", libraryID: G.libraryID }, win);
            await settle(() => focusedID() === "L" + G.libraryID, "fixture: a library bookmark's click shows and selects the group");
            for (const type of INHERITED) assert.isFalse(await wv._wvHidReveal(win, { type, libraryID: G.libraryID }), type + ": no reveal");
            await wvT.sleep(200);
            assert.equal(focusedID(), "L" + G.libraryID, "the group still selected (rows: " + shape() + ")");
            assert.isTrue(has("L" + G.libraryID), "its reveal still in place");
        }
        finally {
            try { win.focus(); } catch (e) {}
            try { await cv.selectLibrary(L); } catch (e) {}
            await reset(false);
        }
    });

    // Review 2026-11-28 (D): "Nothing matches the funnel" with its Clear showed when Zotero's
    // collections search text alone matched nothing (the funnel took nothing the text matched),
    // and Clear threw the funnel away for no row back.
    it("the message blames the funnel only when the funnel took the matches; a search text matching nothing is Zotero's", async function () {
        const shown = () => { const m = doc.querySelector(".wv-cf-empty"); return !!(m && !m.hidden); };
        try {
            await set(kinds([], ["feeds"]));
            await settle(() => !has("F1"), "fixture: Feeds hidden");
            await cv.setFilter("wvcf-no-name-has-this");
            await settle(() => rowsOf().length === 0, "Zotero: nothing matches the text");
            await wvT.waitFor(() => shown() || null, 1500, 50);
            assert.isFalse(shown(), "no funnel message: the text alone left nothing");
            await set(kinds([], ["searches"]));
            await cv.setFilter("zqs");
            await settle(() => !has("S" + srch.id) && shown(), "the text matches a saved search the funnel hides: the message");
        }
        finally {
            try { await cv.setFilter(""); } catch (e) {}
            await reset(false);
        }
    });

    // Review 2026-11-28 (E): a library key that names no library of this profile (a group left
    // or deleted, a state from another machine) in a "show only" set hid every library, with no
    // chip to undo it and a Settings line reading "only" with no name.
    it("a library key naming no library filters nothing while it names none; the Settings line names none", async function () {
        const dead = "g3";
        assert.isNotOk(Zotero.Groups.get(3), "fixture: no group 3 in this profile");
        const btn = () => wvT.lib().wvViewEl(doc, "zotero-collections-toolbar").querySelector(".wv-cf-tb-button");
        try {
            await set({ libs: { inc: [dead], exc: [] } });
            await settle(() => has("L" + L) && has("L" + G.libraryID) && has("C" + colA.id), "every library still there");
            assert.isFalse(btn().classList.contains("wv-cf-active"), "nothing filtered: the funnel not lit");
            await set({ libs: { inc: [dead, gKey()], exc: [] } });
            await settle(() => has("L" + G.libraryID) && !has("L" + L), "a live key beside it: only that group");
            await set(null);
            Zotero.Prefs.set(DEF, JSON.stringify({ libs: { inc: [dead] } }));
            assert.equal(wv._wvCfDefaultLibs().mode, "none", "the Settings line: no library left out");
            await settle(() => has("L" + L) && has("L" + G.libraryID), "a window following that default: every library");
        }
        finally { await reset(false); }
    });

    // Review 2026-11-28 (F): Settings' libraries line is redrawn by an observer of the default's
    // pref (prefs/index.ts bindCollFunnelLibs), which runs inside the write; the panel's Use as
    // Default wrote before it dropped its cached read of the default, so the line showed the
    // previous default until Settings was reopened.
    it("Use as Default: an observer of the default reads the new one during the write (Settings' libraries line)", async function () {
        const seen = [];
        let obs = null;
        try {
            wv._wvCfDefaultLibsText();
            await wv._wvCfChip(win, "libs", gKey(), true);
            obs = Zotero.Prefs.registerObserver(DEF, () => { seen.push(wv._wvCfDefaultLibsText()); });
            await wv._wvCfUseAsDefault(win);
            assert.isAbove(seen.length, 0, "fixture: the observer ran");
            assert.include(seen[seen.length - 1], P + "group", "read during the write: the group left out, by name");
        }
        finally {
            try { if (obs) Zotero.Prefs.unregisterObserver(obs); } catch (e) {}
            await reset(false);
        }
    });

    // Review 2026-11-28 (G): the trees the funnel rebuilds were picked by an own
    // `_includedInTree` property, whatever sits there -- after a disable on a Zotero that
    // nukes a stopped plugin's scope (zotero#6080), a previous instance's dead stub on a library
    // view behind the one on screen, whose refresh throws into Zotero's error message. Picked
    // now by the hidden collections' `wv-hid` layer, a live one.
    it("the trees the funnel rebuilds are the ones its layer is on, not any own _includedInTree", async function () {
        const lib = wvT.lib();
        try {
            assert.include(wv._wvCfTreesOf(win), cv, "fixture: the pane's tree, with its wv-hid layer");
            lib.wvUnwrap(cv, "_includedInTree", "wv-hid");
            // Another code's own member there, no layer of the hidden collections under it.
            cv._includedInTree = function (o, ...rest) { return Object.getPrototypeOf(this)._includedInTree.call(this, o, ...rest); };
            assert.notInclude(wv._wvCfTreesOf(win), cv, "a tree without the wv-hid layer is not the funnel's");
        }
        finally {
            try { delete cv._includedInTree; } catch (e) {}
            try { wv._wvHidApply(win); } catch (e) {}
            await settle(() => lib.wvWrapLayers(cv, "_includedInTree").some(l => l.layer === "wv-hid"), "the wv-hid layer back");
            await reset(false);
        }
    });

    // Review 2026-11-28 (I): with the saved searches hidden by the funnel (Alt+click, or only
    // Collections / only Special rows), Weavero's saved-search folders were still drawn, empty.
    it("saved searches hidden by the funnel: no saved-search folder rows either", async function () {
        assert.isTrue(wv._wvSfOn(), "fixture: the folders trial on in a pre-release build (devOnly)");
        const folderRow = () => rowsOf().some(r => r.ref && r.ref.wvSf);
        let fid = null;
        try {
            await wv._wvSfLoad();
            fid = wv._wvSfNewFolder(L, P + "Folder I", null);
            wv._wvSfAssign([srch], fid);
            await settle(folderRow, "fixture: a folder of saved searches");
            await set(kinds([], ["searches"]));
            await settle(() => !has("S" + srch.id) && !folderRow() && has("C" + colA.id), "Saved searches hidden: their folders too");
            await set(kinds(["collections"], []));
            await settle(() => has("C" + colA.id) && !folderRow(), "only Collections: no folder row");
            await set(null);
            await settle(folderRow, "everything shown: the folder back");
        }
        finally {
            try { if (fid) wv._wvSfDeleteFolder(L, fid); } catch (e) {}
            await reset(false);
        }
    });

    // Review 2026-11-28 (K): a section whose trial is off kept the funnel lit, its tooltip naming
    // a filter, with no chip to clear it (the panel offers a section's chip only while its trial
    // is on; the Settings box is greyed by the same trial).
    it("a section whose trial is off neither lights the funnel nor names a filter", async function () {
        const btn = () => wvT.lib().wvViewEl(doc, "zotero-collections-toolbar").querySelector(".wv-cf-tb-button");
        try {
            await set({ secs: { inc: [], exc: ["folders"] } });
            await settle(() => btn().classList.contains("wv-cf-active"), "fixture: the folders hidden here, the funnel lit");
            await wvT.withPref("weavero.collectionsSearchFolders", false, async () => {
                await wvT.waitFor(() => !btn().classList.contains("wv-cf-active") || null, 3000, 50);
                assert.isFalse(btn().classList.contains("wv-cf-active"), "the folders trial off: not lit");
                assert.notMatch(btn().getAttribute("tooltiptext") || "", /folders/i, "the tooltip names no folders filter");
            });
        }
        finally { await reset(false); }
    });

    // Review 2026-11-28 (J): with the Group Libraries line folded and a feed present, "show
    // only <group>" while My Library was selected selected a feed (the rows' first
    // isLibrary(true) row) and left the group the user asked for folded away. The plan: its
    // library, else the first library shown -- a feed is a kind, not a library, in the funnel.
    it("the selected library hidden under a folded Group Libraries line: the group shown is selected, not a feed", async function () {
        if (typeof wv._wvGfToggle !== "function") this.skip();
        try {
            await cv.selectLibrary(L);
            await wv._wvGfToggle(cv, true);
            await settle(() => has("HG") && !has("L" + G.libraryID) && has("F1"), "fixture: the groups folded, a feed there");
            await settle(() => focusedID() === "L" + L, "fixture: My Library selected");
            await set({ libs: { inc: [gKey()], exc: [] } });
            await settle(() => focusedID() === "L" + G.libraryID, "the group the funnel shows is selected");
        }
        finally {
            try { if (B.prefHasUserValue("weavero.groupLibrariesCollapsed")) B.clearUserPref("weavero.groupLibrariesCollapsed"); } catch (e) {}
            await reset(false);
            try { if (has("HG") && !has("L" + G.libraryID)) await wv._wvGfToggle(cv, true); } catch (e) {}
        }
    });

    // Review 2026-11-28 (M): the plan's "Spec together: yes" interactions had no spec.
    // Zotero's per-library show/hide of its special rows (collectionTree.jsx, Zotero.Prefs
    // getVirtualCollectionStateForLibrary) is every window's: the funnel never writes it.
    it("hiding the special rows never writes Zotero's own per-library setting for them", async () => {
        const read = () => ["unfiled", "duplicates", "recentlyRead", "retracted"].map(t => t + "=" + /** @type {any} */ (Zotero.Prefs).getVirtualCollectionStateForLibrary(L, t)).join(" ");
        const was = read();
        try {
            await set(kinds([], ["special"]));
            await settle(() => !typesOf().some(t => VIRTUAL.includes(t)), "fixture: special rows hidden here");
            assert.equal(read(), was, "Zotero's setting unchanged while hidden");
            await set(kinds(["special"], []));
            await settle(() => has("T" + L), "only the special rows");
            assert.equal(read(), was, "and while shown only");
        }
        finally { await reset(false); }
    });

    // The Collections and Libraries Manager's own trees (pane.ts, excluded by the plan): the
    // funnel takes nothing out of them, the Trash and the special rows included.
    it("the Collections and Libraries Manager's trees are not the funnel's", async function () {
        this.timeout(60000);
        // A separator row has no id of its own: Zotero numbers it from a counter when the row is
        // made (collectionTreeRow.js, 'I' + IDCounter++), so every redraw renames it -- compared
        // by kind only.
        const ids = (t) => { const o = []; for (let i = 0; i < t.rowCount; i++) { const r = t.getRow(i); if (r && r !== t._hiddenFocusedRow) o.push(/^I\d+$/.test(r.id) ? "I" : r.id); } return o.join(" "); };
        let mw = null;
        try {
            mw = wv._wvHidOpenManager(win);
            assert.ok(mw, "a manager window");
            assert.isTrue(await wvT.waitFor(() => !mw.closed && !!mw._wvHidMgrReady, 15000), "the manager started");
            await mw._wvHidMgrReady;
            const left = mw._wvHidMgrTrees.left;
            const before = ids(left);
            assert.include(before, "C" + colA.id, "fixture: the manager lists the collections");
            await set(kinds([], ["special", "collections"]));
            await settle(() => !has("C" + colA.id) && !has("T" + L), "fixture: the pane's tree filtered");
            await mw._wvHidMgrRender();
            await wvT.sleep(300);
            assert.equal(ids(mw._wvHidMgrTrees.left), before, "the manager's tree unchanged");
        }
        finally {
            try { if (mw && !mw.closed) mw.close(); } catch (e) {}
            await wvT.waitFor(() => !mw || mw.closed, 5000);
            try { win.focus(); } catch (e) {}
            await reset(false);
        }
    });
});
