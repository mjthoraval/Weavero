/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils */

// Characterization of the pref OBSERVER (code survey §3.5, consolidation
// step 4, slice 2, 2026-10-17): for every pref name the observer's source
// mentions and every registered Weavero default, the plugin methods one
// change notification calls, in order, with their arguments summarized.
// Methods are stubbed while it fires (recorded, not run -- one level deep);
// the pure getters still run, since the observer branches on them. Calls
// made after an await or a timer are not part of the record: they live
// inside the branch bodies, which the dispatch table carries over verbatim.
// RECORDED on 0.22.2-prefs.2 and embedded; the table must reproduce it.
// prefs.4 (MJT 2026-10-17): Links and Relations also re-applies Firefox's
// app-link prompt settings (skip-confirm follows that master).
// 1.2.1-defpane.1: the default attachment's four options also clear the
// derived default/automatic pair and redraw the item panes
// (_wvDefattPrefChanged, attachments.ts).
// noteLinkCitations (the notecite merge, 1.2.1-dev.11) logs only --
// note-cite.ts reads it at use time (_wvNoteCiteOn); missing from the record
// until the dev.17 full suite (2026-11-20).
// groupLibrariesCollapsed (1.2.1-grpfold.1) logs only: the Group Libraries
// fold's state, read when a tree is built (group-fold.ts); a change folds no
// open tree, as Zotero's own `sourceList.persist`.
// peopleToolbarButton (1.3.0-rsbtn) logs only: the Researchers switch's own pref
// watch (people.ts) shows or hides the button.
// G5 Settings (setg5, re-recorded 2026-12-09, run setg5m): the six 1.3.x section
// switches run only the unkeyed entries (no longer read); each G5 switch runs
// the entries of the section it took over from (WV_PREF_ALIASES) -- except
// bookmarksLayouts, whose own watches re-wire the layouts (logs only here).
// Extras' six switches (pre-merge review of g5cf-m, 2026-12-11): no longer aliased to
// Extras; each runs its own feature's entries only (hiddenCollections the trees' reload,
// itemsTreeColumns the columns, titleLines the title lines; expandScroll, readerCtrlF and
// outlineOptions log only here -- read at use, or per open reader).
//
// The Tags column's order (d5f9332e4, 2026-12-26): the redraw of its counts asks each items list which column it is
// sorted by, a read that passes by feeds.ts (_wvFdSortField): one call more for the settings that redraw them.
//
// Every run writes what it measured to
// <tempDir>/wv-prefs-observer.json (how EXPECTED was recorded).

describe("Weavero — pref observer dispatch (characterization)", () => {
    let wv;
    // Plain reads run for real. _getCompactTitleBarReader is one of them: stubbed, "undefined" was kept as the reader
    // strip's last state (_wvPrevReaderStripOn).
    const PASS = /^(_get[A-Z]\w*|_wvPref|_wvPrefDefault|_wvPrefsTable|_wvLive|_wvMultiMainOn|_tagsColumnWidth)$/;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        if (!wv._prefObserver || typeof wv._prefObserver.observe !== "function") wvT.absent("!wv._prefObserver");
    });

    // An empty collection on screen, as in the recording: a row in the items list, left by another file, is drawn again when
    // its columns change, and asks the plugin its own questions (_wvWithFilterWin, _wvDefaultChildEnabled; 2026-12-28).
    let empty = null;
    before(async function () {
        this.timeout(30000);
        const zp = /** @type {any} */ (Zotero.getMainWindow().ZoteroPane);
        empty = new Zotero.Collection({ name: "prefs-observer, empty", libraryID: Zotero.Libraries.userLibraryID });
        await empty.saveTx();
        await zp.collectionsView.selectCollection(empty.id);
        const shown = () => { const v = zp.itemsView; return v && (v.collectionTreeRows || []).map((r) => r.id).join() === "C" + empty.id && v.rowCount === 0 ? true : null; };
        assert.isOk(await wvT.waitFor(shown, 10000, 50), "fixture: an empty items list");
    });
    after(async function () {
        if (!empty) return;
        await (/** @type {any} */ (Zotero.getMainWindow().ZoteroPane)).collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await empty.eraseTx();
    });

    const summarize = (a) => {
        if (a === null || a === undefined) return String(a);
        const t = typeof a;
        if (t === "string" || t === "number" || t === "boolean") return JSON.stringify(a);
        if (t === "function") return "fn";
        try {
            if (a.document && a.document.documentElement) return "win:" + (a.document.documentElement.getAttribute("windowtype") || "?");
            if (a.documentElement) return "doc:" + (a.documentElement.getAttribute("windowtype") || "?");
            if (a.nodeType === 1) return "el:" + a.localName;
        } catch (_) {}
        if (Array.isArray(a)) return "[" + a.length + "]";
        return "obj";
    };

    // Stub every function-valued method (own and prototype) except PASS;
    // record calls while armed.
    const record = (keys) => {
        const log = [];
        let armed = false;
        const saved = [];
        const holders = [wv, Object.getPrototypeOf(wv)];
        for (const h of holders) {
            for (const name of Object.getOwnPropertyNames(h)) {
                if (PASS.test(name) || name === "constructor") continue;
                const d = Object.getOwnPropertyDescriptor(h, name);
                if (!d || typeof d.value !== "function" || !d.writable) continue;
                saved.push([h, name, d.value]);
                h[name] = function (...args) {
                    if (armed) log.push(name + "(" + args.map(summarize).join(",") + ")");
                    return undefined;
                };
            }
        }
        const out = {};
        try {
            for (const k of keys) {
                log.length = 0;
                armed = true;
                let err = null;
                try { wv._prefObserver.observe(null, "nsPref:changed", k); } catch (e) { err = String(e); }
                armed = false;
                out[k] = err ? log.concat(["<threw " + err + ">"]) : log.slice();
            }
        } finally {
            armed = false;
            for (const [h, name, fn] of saved) h[name] = fn;
        }
        return out;
    };

    const keysToFire = () => {
        const set = new Set();
        if (!EXPECTED) {
            // Recording: the pref names the observer's source spells out,
            // and every registered default.
            const src = String(wv._prefObserver.observe);
            for (const m of src.matchAll(/"((?:extensions|browser|ui|widget|intl|font|layout)\.[\w.\-]+)"/g)) set.add(m[1]);
            const b = Services.prefs.getDefaultBranch("extensions.zotero.weavero.");
            for (const k of b.getChildList("")) set.add("extensions.zotero.weavero." + k);
        }
        else {
            // Once recorded, EXPECTED's keys stand for them (the source
            // moves, and a guard's own literal must not become a new key),
            // plus the table's rows. Not the default branch's child list: it
            // also names prefs that only have a USER value, and in a long run
            // earlier specs give state prefs one (tabGroups, pinnedTabs,
            // nextWindowId... -- 7 more keys in the prefs.4 wide run).
            for (const k of Object.keys(EXPECTED)) set.add(k);
            for (const k of Object.keys(wv._wvPrefsTable())) set.add("extensions.zotero.weavero." + k);
        }
        set.add("extensions.zotero.weavero.wvNoSuchPref");
        set.add("browser.wvNoSuchPref");
        return [...set].sort();
    };

    it("every pref change calls the same plugin methods, in the same order, as recorded", async function () {
        this.timeout(60000);
        const keys = keysToFire();
        const strip = wv._getCompactTitleBarReader();
        const got = record(keys);
        assert.strictEqual(wv._wvPrevReaderStripOn, strip, "the reader strip's last state, kept by the observer, is the real one");
        try { await IOUtils.writeUTF8(PathUtils.join(PathUtils.tempDir, "wv-prefs-observer.json"), JSON.stringify(got, null, 1)); } catch (_) {}
        assert.isOk(EXPECTED, "EXPECTED is recorded (see the file the run just wrote)");
        for (const k of Object.keys(EXPECTED)) assert.deepEqual(got[k], EXPECTED[k], k);
        // The SET of keys that do something: `got` follows keysToFire's sort, EXPECTED its literal order, and
        // entries added by hand since the recording (leftTabFeeds, bookmarksLayout, bmToolbar.shown) sit
        // where they were written, so an order-sensitive compare failed with every per-key record equal
        // (bmlT2, bmlayouts 87016523, both legs: the same 216 keys, three out of place). Both sides sorted.
        assert.deepEqual(Object.keys(got).filter(k => got[k].length).sort(), Object.keys(EXPECTED).filter(k => EXPECTED[k].length).sort(), "the keys that do something");
    });

    // Pre-merge review of g5cf-m (2026-12-11): the Reading and Library group boxes write
    // their switches one by one; aliased to Extras, each of six started a collections-tree
    // reload of every window and a column re-register -- six overlapping reloads per untick.
    it("Extras' six switches flipped together: one collections-tree reload and one column re-register", function () {
        this.timeout(60000);
        const six = ["expandScroll", "hiddenCollections", "readerCtrlF", "outlineOptions", "titleLines", "itemsTreeColumns"]
            .map(k => "extensions.zotero.weavero." + k);
        const got = record(six);
        const all = six.flatMap(k => got[k] || []);
        assert.equal(all.filter(c => c === "_wvHidRefreshAll()").length, 1, "one tree reload: " + JSON.stringify(got));
        assert.equal(all.filter(c => c === "_registerItemTreeColumns()").length, 1, "one column re-register");
    });

    it("the record is stable (a second pass gives the same calls)", function () {
        this.timeout(60000);
        const keys = keysToFire();
        assert.deepEqual(record(keys), record(keys));
    });

    // eslint-disable-next-line no-var
    var EXPECTED = {
        "browser.wvNoSuchPref": [],
        "extensions.zotero.weavero.advSearchShortcutNewWindow": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.advSearchShortcutNewWindow\")"],
        "extensions.zotero.weavero.advSearchWindowHidePanes": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.advSearchWindowHidePanes\")"],
        "extensions.zotero.weavero.annCardDateAdded": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annCardDateAdded\")"],
        "extensions.zotero.weavero.annCardDateModified": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annCardDateModified\")"],
        "extensions.zotero.weavero.annListShowHighlight": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annListShowHighlight\")"],
        "extensions.zotero.weavero.annListShowImage": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annListShowImage\")"],
        "extensions.zotero.weavero.annListShowInk": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annListShowInk\")"],
        "extensions.zotero.weavero.annListShowNote": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annListShowNote\")"],
        "extensions.zotero.weavero.annListShowText": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annListShowText\")"],
        "extensions.zotero.weavero.annListShowUnderline": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annListShowUnderline\")"],
        "extensions.zotero.weavero.annPaneDefault": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annPaneDefault\")"],
        "extensions.zotero.weavero.annSelectorHandle": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annSelectorHandle\")"],
        "extensions.zotero.weavero.annSelectorHidden": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.annSelectorHidden\")"],
        "extensions.zotero.weavero.autoHideEmptyLibraryBookmarks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.autoHideEmptyLibraryBookmarks\")", "_teardownBookmarksToolbarButton(win:navigator:browser)", "_setupBookmarksToolbarButton(win:navigator:browser)"],
        "extensions.zotero.weavero.autoHideEmptyReaderBookmarks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.autoHideEmptyReaderBookmarks\")", "_teardownBookmarksToolbarButton(win:navigator:browser)", "_setupBookmarksToolbarButton(win:navigator:browser)"],
        // Backups (branch backups, 2026-11-22): read when a backup is due, nothing to apply.
        "extensions.zotero.weavero.backup.auto": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.backup.auto\")"],
        "extensions.zotero.weavero.bookmarksLayouts": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.bookmarksLayouts\")"],
        "extensions.zotero.weavero.commentLinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.commentLinks\")","_setupItemsListContextMenu()","_setupCollectionsContextMenu()","_setupLibrariesBoxHighlight(win:navigator:browser)","_unregisterItemTreeColumns()","_registerItemTreeColumns()","_applySurfacePref(\"itemsList\")","_applySurfacePref(\"rightPane\")","_applySurfacePref(\"readerSidebar\")","_applySurfacePref(\"readerView\")","_applySurfacePref(\"notes\")","_refreshNoteLinkifyRegex()","_markCellLinks(doc:navigator:browser)","_wvBlApplySectionPref()","_wvLkApplySectionPref()","_wvScopeRefresh()","_applyAppLinkConfirmPref()"],
        "extensions.zotero.weavero.expandScroll": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.expandScroll\")"],
        "extensions.zotero.weavero.hiddenCollections": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.hiddenCollections\")","_wvHidRefreshAll()"],
        "extensions.zotero.weavero.itemsTreeColumns": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemsTreeColumns\")","_wvFdSortField(obj)","_unregisterItemTreeColumns()","_registerItemTreeColumns()","_setupTabsMenuLibrarySort(win:navigator:browser)","_markCellLinks(doc:navigator:browser)"],
        "extensions.zotero.weavero.outlineOptions": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineOptions\")"],
        "extensions.zotero.weavero.readerCtrlF": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerCtrlF\")"],
        "extensions.zotero.weavero.tabsMenu": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.tabsMenu\")","_wvPMReapplyChrome()","_applyCompactTitleBar(win:navigator:browser)","_wvReaderWindowTargets()","_wvTabSplitSync(win:navigator:browser)","_applyTabGroups(win:navigator:browser)","_wvReaderWindowTargets()","_wvSessBmSessionsChanged()","_setupItemsListFilter(win:navigator:browser)","_applySelectionTargetVisuals(win:navigator:browser)","_teardownTabsMenuLibrarySort(win:navigator:browser)","_setupTabsMenuLibrarySort(win:navigator:browser)"],
        "extensions.zotero.weavero.titleLines": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.titleLines\")","_wvApplyTitleLines(win:navigator:browser)"],
        // The beta channel's two switches (betaopt, 2026-12-09) log only: updates.ts and the Settings pane
        // read them at use time.
        "extensions.zotero.weavero.updates.auto": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.updates.auto\")"],
        "extensions.zotero.weavero.updates.beta": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.updates.beta\")"],
        // Citing Papers' online part (citefmt140): logs only here; its own observer (cited-by.ts _wvCbPrefObs)
        // draws the sections again (netgate140).
        "extensions.zotero.weavero.citedByOnlineAuto": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.citedByOnlineAuto\")"],
        // A service's tick (netset141): the same.
        "extensions.zotero.weavero.sources.openalex": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.openalex\")"],
        "extensions.zotero.weavero.sources.orcid": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.orcid\")"],
        "extensions.zotero.weavero.sources.hal": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.hal\")"],
        "extensions.zotero.weavero.sources.zbmath": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.zbmath\")"],
        "extensions.zotero.weavero.sources.thesesfr": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.thesesfr\")"],
        "extensions.zotero.weavero.sources.idref": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.idref\")"],
        "extensions.zotero.weavero.sources.wikidata": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.wikidata\")"],
        "extensions.zotero.weavero.sources.s2": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.s2\")"],
        "extensions.zotero.weavero.sources.epmc": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.epmc\")"],
        "extensions.zotero.weavero.sources.inspire": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.inspire\")"],
        "extensions.zotero.weavero.sources.anr": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.anr\")"],
        "extensions.zotero.weavero.sources.scholar": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.scholar\")"],
        "extensions.zotero.weavero.sources.ads": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sources.ads\")"],
        "extensions.zotero.weavero.bookmarkCollectionScroll": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.bookmarkCollectionScroll\")"],
        "extensions.zotero.weavero.bookmarkPageNumbers": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.bookmarkPageNumbers\")"],
        "extensions.zotero.weavero.collFunnelShowCollections": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collFunnelShowCollections\")"],
        "extensions.zotero.weavero.collFunnelShowFeeds": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collFunnelShowFeeds\")"],
        "extensions.zotero.weavero.collFunnelShowFolders": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collFunnelShowFolders\")"],
        "extensions.zotero.weavero.collFunnelShowSearches": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collFunnelShowSearches\")"],
        "extensions.zotero.weavero.collFunnelShowSpecial": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collFunnelShowSpecial\")"],
        "extensions.zotero.weavero.collapseAdvancedToQuickSearch": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collapseAdvancedToQuickSearch\")"],
        // TRIAL (1.3.0-lefttabs.4): the collections column's Feeds tab, the same watch
        // (_wvBmpWatch re-applies every window).
        "extensions.zotero.weavero.leftTabFeeds": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.leftTabFeeds\")"],
        // The collections funnel (1.3.0-collfunnel, a devOnly trial), its default and its Settings
        // boxes (the collFunnelShow* lines above): logs only here; its own observers
        // (coll-funnel.ts _wvCfWatch, Zotero.Prefs.registerObserver) act.
        "extensions.zotero.weavero.collectionsFunnel": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsFunnel\")"],
        "extensions.zotero.weavero.collectionsIndentGuides": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsIndentGuides\")", "_wvApplyCollectionsTreeAids(win:navigator:browser)"],
        "extensions.zotero.weavero.collectionsPaneToggle": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsPaneToggle\")", "_wvApplyCollectionsPaneToggle(win:navigator:browser)"],
        "extensions.zotero.weavero.collectionsPathTooltip": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsPathTooltip\")", "_wvApplyCollectionsTreeAids(win:navigator:browser)"],
        // The Abstract section's four lines (abstract-lines.ts): the reader windows; the main windows' gate acts on its own.
        "extensions.zotero.weavero.abstractFourLines": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.abstractFourLines\")", "_wvAbs4PrefChanged()"],
        // The Connections window's switch: read when an item's menu opens; an open window closes, the one section's button
        // comes and goes at once.
        "extensions.zotero.weavero.connectionsLegend": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.connectionsLegend\")"],
        "extensions.zotero.weavero.connectionsView": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.connectionsView\")"],
        "extensions.zotero.weavero.peopleMap": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.peopleMap\")", "_wvPpMapSwitch()"],
        "extensions.zotero.weavero.connectionsWindow": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.connectionsWindow\")", "_wvConnSwitch()"],
        // Folders for saved searches (search-folders.ts, paneorg 2026-11-27, a devOnly trial): its own
        // pref observers (_wvSfPrefObs) act; this one logs only.
        "extensions.zotero.weavero.collectionsSearchFolders": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsSearchFolders\")"],
        "extensions.zotero.weavero.collectionsSearchFoldersNames": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsSearchFoldersNames\")"],
        "extensions.zotero.weavero.collectionsStickyMax": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsStickyMax\")", "_wvApplyCollectionsTreeAids(win:navigator:browser)"],
        "extensions.zotero.weavero.collectionsStickyParents": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.collectionsStickyParents\")", "_wvApplyCollectionsTreeAids(win:navigator:browser)"],
        "extensions.zotero.weavero.compactTitleBar": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.compactTitleBar\")", "_wvPMReapplyChrome()", "_applyCompactTitleBar(win:navigator:browser)", "_wvReaderWindowTargets()"],
        "extensions.zotero.weavero.compactTitleBarMain": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.compactTitleBarMain\")", "_wvPMReapplyChrome()", "_applyCompactTitleBar(win:navigator:browser)", "_wvReaderWindowTargets()"],
        "extensions.zotero.weavero.compactTitleBarNote": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.compactTitleBarNote\")", "_wvPMReapplyChrome()", "_applyCompactTitleBar(win:navigator:browser)", "_wvReaderWindowTargets()"],
        "extensions.zotero.weavero.compactTitleBarPluginsManager": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.compactTitleBarPluginsManager\")", "_wvPMReapplyChrome()", "_applyCompactTitleBar(win:navigator:browser)", "_wvReaderWindowTargets()"],
        "extensions.zotero.weavero.compactTitleBarReader": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.compactTitleBarReader\")", "_wvPMReapplyChrome()", "_applyCompactTitleBar(win:navigator:browser)", "_wvReaderWindowTargets()"],
        "extensions.zotero.weavero.ctrlClickSplit": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.ctrlClickSplit\")"],
        "extensions.zotero.weavero.defattMarkAuto": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.defattMarkAuto\")", "_wvDefattPrefChanged()"],
        "extensions.zotero.weavero.defattSortFirstAuto": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.defattSortFirstAuto\")", "_wvDefattPrefChanged()"],
        "extensions.zotero.weavero.defattSortFirstDefault": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.defattSortFirstDefault\")", "_wvDefattPrefChanged()"],
        "extensions.zotero.weavero.enableAddRelatedMenu": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAddRelatedMenu\")", "_setupItemsListContextMenu()"],
        "extensions.zotero.weavero.enableAddedByColors": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAddedByColors\")", "_markCellLinks(doc:navigator:browser)"],
        "extensions.zotero.weavero.enableAnnPaneFilter": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAnnPaneFilter\")"],
        "extensions.zotero.weavero.enableAnnSort": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAnnSort\")"],
        "extensions.zotero.weavero.enableAnnotationAddedBy": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAnnotationAddedBy\")", "_markCellLinks(doc:navigator:browser)"],
        "extensions.zotero.weavero.enableAnnotationsCountColumn": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAnnotationsCountColumn\")", "_unregisterItemTreeColumns()", "_registerItemTreeColumns()"],
        "extensions.zotero.weavero.enableAppLinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAppLinks\")", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableAppLinksSkipConfirm": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableAppLinksSkipConfirm\")", "_applyAppLinkConfirmPref()", "_wvAppLinksSync()"],
        // Backlinks (issue #60, 2026-10-22): the column with the other columns; the section after its switch or a master above it.
        "extensions.zotero.weavero.enableBacklinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableBacklinks\")", "_wvBlApplySectionPref()"],
        "extensions.zotero.weavero.enableBacklinksColumn": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableBacklinksColumn\")", "_unregisterItemTreeColumns()", "_registerItemTreeColumns()"],
        "extensions.zotero.weavero.enableBookmarks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableBookmarks\")"],
        "extensions.zotero.weavero.enableChainBadge": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableChainBadge\")", "_markCellLinks()"],
        "extensions.zotero.weavero.enableCommentMarkdown": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableCommentMarkdown\")", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableCopyCollectionLink": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableCopyCollectionLink\")", "_setupCollectionsContextMenu()"],
        "extensions.zotero.weavero.enableCopyItemLink": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableCopyItemLink\")", "_setupItemsListContextMenu()"],
        "extensions.zotero.weavero.enableDefaultChild": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableDefaultChild\")", "_wvDefattPrefChanged()"],
        "extensions.zotero.weavero.enableDiscordScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableDiscordScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableEvernoteScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableEvernoteScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        // The External Links column (2026-10-30): re-registered with the other columns.
        "extensions.zotero.weavero.enableExtLinksColumn": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableExtLinksColumn\")", "_unregisterItemTreeColumns()", "_registerItemTreeColumns()"],
        // Feeds (feeds.ts, 2026-11-22): its own pref observers (_wvFdPrefObs) act; this one logs only.
        "extensions.zotero.weavero.enableFeeds": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableFeeds\")"],
        "extensions.zotero.weavero.enableFigmaScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableFigmaScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableFileScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableFileScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        // The item pane's detailed count follows its master (1.2.1-countcard.1, re-recorded 2026-11-19).
        "extensions.zotero.weavero.enableFilters": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableFilters\")"],
        "extensions.zotero.weavero.enableFtpScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableFtpScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableGroupLibraryGlyph": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableGroupLibraryGlyph\")", "_setupTabsMenuLibrarySort(win:navigator:browser)"],
        "extensions.zotero.weavero.enableInlineUrls": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableInlineUrls\")", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableItemsList": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableItemsList\")", "_applySurfacePref(\"itemsList\")"],
        "extensions.zotero.weavero.enableItemsTreeFilter": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableItemsTreeFilter\")", "_setupItemsListFilter(win:navigator:browser)"],
        "extensions.zotero.weavero.enableLibrariesHighlight": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableLibrariesHighlight\")", "_setupLibrariesBoxHighlight(win:navigator:browser)"],
        "extensions.zotero.weavero.enableLibraryBookmarks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableLibraryBookmarks\")", "_teardownBookmarksToolbarButton(win:navigator:browser)", "_setupBookmarksToolbarButton(win:navigator:browser)"],
        // Links (the mirror of Backlinks, 2026-10-27): the section after its switch or a master above it, right after Backlinks'.
        "extensions.zotero.weavero.enableLinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableLinks\")", "_wvLkApplySectionPref()"],
        "extensions.zotero.weavero.enableLinksAndRelations": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableLinksAndRelations\")"],
        // The Links column (slice 2, 2026-10-27): re-registered with the other columns, as Backlinks'.
        "extensions.zotero.weavero.enableLinksColumn": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableLinksColumn\")", "_unregisterItemTreeColumns()", "_registerItemTreeColumns()"],
        "extensions.zotero.weavero.enableMagnetScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableMagnetScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableMailtoScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableMailtoScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableMsteamsScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableMsteamsScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableNotes": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableNotes\")", "_applySurfacePref(\"notes\")", "_refreshNoteLinkifyRegex()"],
        "extensions.zotero.weavero.enableNotesList": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableNotesList\")", "_markCellLinks()"],
        "extensions.zotero.weavero.enableNotesPane": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableNotesPane\")", "_applySurfacePref(\"notes\")", "_refreshNoteLinkifyRegex()"],
        "extensions.zotero.weavero.enableNotionScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableNotionScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableObsidianScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableObsidianScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableOpenExternalViewer": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableOpenExternalViewer\")", "_setupItemsListContextMenu()"],
        "extensions.zotero.weavero.enableOpenRelatedSubmenu": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableOpenRelatedSubmenu\")", "_dbg(\"[Weavero] OpenRelatedSubmenu toggle applies to newly-rendered rows.\")"],
        "extensions.zotero.weavero.enableOutlineTextHighlight": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableOutlineTextHighlight\")"],
        // People (people.ts, 1.2.1-people.1): its own pref observer (_wvPeoplePrefObs) acts; this one logs only.
        "extensions.zotero.weavero.enablePeople": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enablePeople\")"],
        "extensions.zotero.weavero.enablePluginsSearch": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enablePluginsSearch\")", "_registerPluginsSearch()"],
        "extensions.zotero.weavero.enableReadStatusFilter": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableReadStatusFilter\")", "_setupItemsListFilter(win:navigator:browser)"],
        "extensions.zotero.weavero.enableReaderAnnFilter": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableReaderAnnFilter\")"],
        "extensions.zotero.weavero.enableReaderBookmarks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableReaderBookmarks\")", "_teardownBookmarksToolbarButton(win:navigator:browser)", "_setupBookmarksToolbarButton(win:navigator:browser)"],
        "extensions.zotero.weavero.enableReaderSidebar": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableReaderSidebar\")", "_applySurfacePref(\"readerSidebar\")"],
        "extensions.zotero.weavero.enableReaderView": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableReaderView\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableReaderViewIcons": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableReaderViewIcons\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableReferences": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableReferences\")"],
        "extensions.zotero.weavero.enableRelatedColumn": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableRelatedColumn\")", "_unregisterItemTreeColumns()", "_registerItemTreeColumns()"],
        "extensions.zotero.weavero.enableRelations": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableRelations\")"],
        "extensions.zotero.weavero.enableRightPane": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableRightPane\")", "_applySurfacePref(\"rightPane\")"],
        "extensions.zotero.weavero.enableSelectionTarget": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableSelectionTarget\")", "_applySelectionTargetVisuals(win:navigator:browser)"],
        "extensions.zotero.weavero.enableSkypeScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableSkypeScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableSlackScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableSlackScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableSmsScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableSmsScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableSplitView": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableSplitView\")", "_wvTabSplitSync(win:navigator:browser)"],
        "extensions.zotero.weavero.enableSpotifyScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableSpotifyScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableTabGroups": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTabGroups\")", "_applyTabGroups(win:navigator:browser)"],
        // The session bookmarks' rows redraw with the gate and its master (sessbm.2, 2026-12-06).
        "extensions.zotero.weavero.enableTabSessions": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTabSessions\")", "_wvSessBmSessionsChanged()"],
        "extensions.zotero.weavero.enableTabsAndWindows": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTabsAndWindows\")"],
        "extensions.zotero.weavero.enableTabsFileTypeFilter": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTabsFileTypeFilter\")", "_teardownTabsMenuLibrarySort(win:navigator:browser)", "_setupTabsMenuLibrarySort(win:navigator:browser)"],
        "extensions.zotero.weavero.enableTabsLibraryFilter": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTabsLibraryFilter\")", "_teardownTabsMenuLibrarySort(win:navigator:browser)", "_setupTabsMenuLibrarySort(win:navigator:browser)"],
        "extensions.zotero.weavero.enableTagsCountAuto": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTagsCountAuto\")","_wvFdSortField(obj)"],
        "extensions.zotero.weavero.enableTagsRelatedScope": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTagsRelatedScope\")", "_wvScopeRefresh()"],
        "extensions.zotero.weavero.enableTelScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableTelScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableUriUtilities": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableUriUtilities\")", "_setupItemsListContextMenu()", "_setupCollectionsContextMenu()"],
        "extensions.zotero.weavero.enableVisualExtras": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableVisualExtras\")"],
        "extensions.zotero.weavero.enableVscodeScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableVscodeScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableZoomScheme": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableZoomScheme\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.enableZoteroLinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.enableZoteroLinks\")", "_applyAppLinkConfirmPref()", "_refreshAllNoteEditorStyles()", "_refreshNoteLinkifyRegex()", "_stripRightPane()", "_applySurfacePref(\"itemsList\")", "_applySurfacePref(\"rightPane\")", "_applySurfacePref(\"readerSidebar\")", "_applySurfacePref(\"readerView\")"],
        "extensions.zotero.weavero.feedsFollowed": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.feedsFollowed\")"],
        "extensions.zotero.weavero.feedsJournals": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.feedsJournals\")"],
        "extensions.zotero.weavero.feedsKeywords": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.feedsKeywords\")"],
        "extensions.zotero.weavero.feedsOwnPapers": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.feedsOwnPapers\")"],
        "extensions.zotero.weavero.filterBuildMode": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.filterBuildMode\")"],
        "extensions.zotero.weavero.groupLibrariesCollapsed": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.groupLibrariesCollapsed\")"],
        "extensions.zotero.weavero.hideNativeAnnSelector": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.hideNativeAnnSelector\")"],
        "extensions.zotero.weavero.inlineLinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.inlineLinks\")", "_applyInlineLinksPref(true)"],
        // The detailed count drawn again at once (no observer until 1.2.1-countcard.1; MJT 2026-11-19).
        "extensions.zotero.weavero.itemCountBreakdown": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemCountBreakdown\")", "_wvCountMessageRedraw(win:navigator:browser)"],
        // One item pane section or four (connections.ts, connsec142): the choice is applied at once, in every window. The other
        // three are written by the plugin itself: the folded lines (the click that folds one redraws the sections), and the
        // order and the lock taken at a switch, read at the next one.
        "extensions.zotero.weavero.itemPaneConnections": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections\")", "_wvConnSecApply()"],
        "extensions.zotero.weavero.itemPaneConnections.chosen": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections.chosen\")"],
        "extensions.zotero.weavero.itemPaneConnections.folded": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections.folded\")"],
        "extensions.zotero.weavero.itemPaneConnections.folds": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections.folds\")"],
        "extensions.zotero.weavero.itemPaneConnections.opened": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections.opened\")"],
        "extensions.zotero.weavero.itemPaneConnections.locked": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections.locked\")"],
        "extensions.zotero.weavero.itemPaneConnections.order": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections.order\")"],
        "extensions.zotero.weavero.itemPaneConnections.shown": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneConnections.shown\")"],
        // Pinned section headers in the item pane (2026-11-03): every main window.
        "extensions.zotero.weavero.itemPaneStickyHeaders": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.itemPaneStickyHeaders\")", "_wvApplyItemPaneStickyHeadsAll()"],
        // Merging duplicates, newest first (merge-order.ts, 2026-12-03): the open merge panes.
        "extensions.zotero.weavero.mergeNewestFirst": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.mergeNewestFirst\")", "_wvMergeOrderPrefChanged()"],
        "extensions.zotero.weavero.newMainWindow": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.newMainWindow\")"],
        "extensions.zotero.weavero.noteFolding": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.noteFolding\")", "_wvNoteNavRefreshAll()"],
        "extensions.zotero.weavero.noteLinkCitations": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.noteLinkCitations\")"],
        "extensions.zotero.weavero.noteOpenInDeckWindow": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.noteOpenInDeckWindow\")"],
        "extensions.zotero.weavero.noteOutline": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.noteOutline\")", "_wvNoteNavRefreshAll()"],
        "extensions.zotero.weavero.outlineKey.anchorBottom": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineKey.anchorBottom\")"],
        "extensions.zotero.weavero.outlineKey.anchorTop": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineKey.anchorTop\")"],
        "extensions.zotero.weavero.outlineKey.pin": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineKey.pin\")"],
        "extensions.zotero.weavero.outlineKey.selection": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineKey.selection\")"],
        "extensions.zotero.weavero.outlinePageNumbers": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlinePageNumbers\")"],
        "extensions.zotero.weavero.outlineTextSize": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineTextSize\")"],
        "extensions.zotero.weavero.outlineFigureSize": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineFigureSize\")"],
        "extensions.zotero.weavero.outlineView": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.outlineView\")"],
        "extensions.zotero.weavero.paneDragNoCollapse": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneDragNoCollapse\")", "_wvApplyPaneDragNoCollapse(win:navigator:browser)"],
        // The item pane sections' Settings grid (pane-scope.ts): a default
        // or an "always shown" pin changed, and every section draws again
        // (dev.159, 2026-11-02; no observer from dev.112 to dev.158).
        "extensions.zotero.weavero.paneScope.backlinks.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.att": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.att\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.citations": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.citations\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.loop": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.loop\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.own": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.own\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.pin.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.pin.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.pin.att": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.pin.att\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.pin.citations": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.pin.citations\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.pin.loop": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.pin.loop\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.pin.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.pin.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.pin.own": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.pin.own\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.pin.zlinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.pin.zlinks\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.backlinks.zlinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.backlinks.zlinks\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.broken": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.broken\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.citations": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.citations\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.loop": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.loop\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.pin.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.pin.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.pin.broken": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.pin.broken\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.pin.citations": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.pin.citations\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.pin.loop": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.pin.loop\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.pin.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.pin.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.pin.zlinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.pin.zlinks\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.links.zlinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.links.zlinks\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.att": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.att\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.own": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.own\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.pin.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.pin.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.pin.att": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.pin.att\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.pin.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.pin.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.related.pin.own": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.related.pin.own\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.att": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.att\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.own": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.own\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.pin.ann": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.pin.ann\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.pin.att": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.pin.att\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.pin.note": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.pin.note\")", "_wvScopeRefreshAll()"],
        "extensions.zotero.weavero.paneScope.tags.pin.own": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.paneScope.tags.pin.own\")", "_wvScopeRefreshAll()"],
        // The Researchers button (people-toolbar.ts, 1.3.0-rsbtn) logs only here: the
        // Researchers switch's own watch (people.ts _wvPeopleWirePrefWatch) acts on it.
        "extensions.zotero.weavero.peopleToolbarButton": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.peopleToolbarButton\")"],
        // TRIAL: the bookmarks layout (bm-layouts.ts, 2026-12-05); its own watch (bookmarks-pane.ts _wvBmpWatch)
        // switches every window.
        "extensions.zotero.weavero.bookmarksLayout": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.bookmarksLayout\")"],
        "extensions.zotero.weavero.bmToolbar.shown": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.bmToolbar.shown\")"],
        // A pinned library tab's name (dev.68, MJT 2026-11-21): the pins drawn again.
        "extensions.zotero.weavero.pinnedLibraryTabName": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.pinnedLibraryTabName\")", "_applyPinnedTabs(win:navigator:browser)"],
        // Read when a preview opens (preview-highlight.ts): nothing to re-apply.
        "extensions.zotero.weavero.readerPageColors": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerPageColors\")", "_wvLooksChanged()"],
        "extensions.zotero.weavero.readerPageLayers": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerPageLayers\")", "_wvLooksChanged()"],
        "extensions.zotero.weavero.readerPagePreviews": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerPagePreviews\")", "_wvLooksChanged()"],
        "extensions.zotero.weavero.previewEntryHighlight": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.previewEntryHighlight\")"],
        "extensions.zotero.weavero.previewLinkZones": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.previewLinkZones\")"],
        // Read at each open of Zotero's progress window and each click of its Minimize button
        // (progress-window.ts): nothing to re-apply.
        "extensions.zotero.weavero.progressWindowButtons": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.progressWindowButtons\")"],
        "extensions.zotero.weavero.readerItemPane": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerItemPane\")", "_wvReaderWindowTargets()"],
        "extensions.zotero.weavero.readerLayoutMenu": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerLayoutMenu\")"],
        "extensions.zotero.weavero.readerOutlineTakeover": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerOutlineTakeover\")"],
        "extensions.zotero.weavero.readerUndoButtons": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.readerUndoButtons\")"],
        "extensions.zotero.weavero.recolorAmLinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.recolorAmLinks\")"],
        "extensions.zotero.weavero.referencesAuthorCard": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesAuthorCard\")"],
        "extensions.zotero.weavero.referencesBibliographyMarks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesBibliographyMarks\")"],
        "extensions.zotero.weavero.referencesBuildStructure": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesBuildStructure\")"],
        "extensions.zotero.weavero.referencesBuildStructurePaused": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesBuildStructurePaused\")"],
        "extensions.zotero.weavero.referencesCardExternal": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesCardExternal\")"],
        "extensions.zotero.weavero.referencesCardOnline": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesCardOnline\")"],
        "extensions.zotero.weavero.referencesCardSplit": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesCardSplit\")"],
        "extensions.zotero.weavero.referencesCardTab": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesCardTab\")"],
        "extensions.zotero.weavero.referencesCardWindow": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesCardWindow\")"],
        "extensions.zotero.weavero.referencesCitedBy": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesCitedBy\")"],
        // The lists of a collection or several items (threelists142): logs only here; the switch gate wires and unwires them.
        "extensions.zotero.weavero.referencesSetLists": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesSetLists\")"],
        "extensions.zotero.weavero.referencesSection": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.referencesSection\")"],
        // 1.2.1 (2026-11-23): file:// links to another computer -- switched off, the remembered links are forgotten.
        "extensions.zotero.weavero.remoteFileLinks": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.remoteFileLinks\")", "_wvRemoteFileLinksSync()"],
        "extensions.zotero.weavero.remoteFileLinksOpened": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.remoteFileLinksOpened\")"],
        "extensions.zotero.weavero.selectedTabRing": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.selectedTabRing\")", "_wvEnsureSelectedTabRing(doc:navigator:browser)", "_wvTabGroupApplyEverywhere()"],
        "extensions.zotero.weavero.separateTaskbarButtons": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.separateTaskbarButtons\")", "_wvRefreshWindowIcons(false)", "_wvRefreshTaskbarOverlays(false)", "_wvRefreshWindowTaskbarIdentities()", "_wvRefreshTitleGlyphs(false)"],
        "extensions.zotero.weavero.sessionAutoReopen": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sessionAutoReopen\")"],
        // Session bookmarks ask before they switch (sessbm, 2026-12-06): read at the click only.
        "extensions.zotero.weavero.sessionBookmarkConfirm": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sessionBookmarkConfirm\")"],
        "extensions.zotero.weavero.sessionSort": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sessionSort\")"],
        "extensions.zotero.weavero.sessionSortReverse": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.sessionSortReverse\")"],
        "extensions.zotero.weavero.showLibraryBookmarksInReader": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.showLibraryBookmarksInReader\")", "_teardownBookmarksToolbarButton(win:navigator:browser)", "_setupBookmarksToolbarButton(win:navigator:browser)"],
        // A split made by "Open PDF in Split View" follows the library from the
        // start (tab-split-follow.ts, 2026-11-14): read when a split is made, so a
        // change calls nothing.
        "extensions.zotero.weavero.splitViewFollow": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.splitViewFollow\")"],
        "extensions.zotero.weavero.splitViewFooter": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.splitViewFooter\")", "_wvTabSplitDrawLayer(win:navigator:browser)"],
        // The tab's own watch (libover.ts) acts on it.
        "extensions.zotero.weavero.libraryOverview": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.libraryOverview\")"],
        "extensions.zotero.weavero.suggestedTab": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.suggestedTab\")"],
        // Its button: the tab's own watch (suggested.ts) acts on it.
        "extensions.zotero.weavero.suggestedToolbarButton": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.suggestedToolbarButton\")"],
        "extensions.zotero.weavero.tagSelectorHandle": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.tagSelectorHandle\")", "_wvApplyTagSelectorHandle(win:navigator:browser)"],
        "extensions.zotero.weavero.titleLinesCount": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.titleLinesCount\")", "_wvApplyTitleLines(win:navigator:browser)"],
        "extensions.zotero.weavero.titleLinesMode": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.titleLinesMode\")", "_wvApplyTitleLines(win:navigator:browser)"],
        "extensions.zotero.weavero.windowIcons": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.windowIcons\")", "_wvRefreshWindowIcons(false)", "_wvRefreshTaskbarOverlays(false)", "_wvRefreshWindowTaskbarIdentities()", "_wvRefreshTitleGlyphs(false)"],
        "extensions.zotero.weavero.windowIdentity": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.windowIdentity\")","_wvRefreshWindowIcons(false)","_wvRefreshTaskbarOverlays(false)","_wvRefreshWindowTaskbarIdentities()","_wvRefreshTitleGlyphs(false)","_wvPMReapplyChrome()","_applyCompactTitleBar(win:navigator:browser)","_wvReaderWindowTargets()","_wvTabSplitSync(win:navigator:browser)","_applyTabGroups(win:navigator:browser)","_wvReaderWindowTargets()","_wvSessBmSessionsChanged()"],
        "extensions.zotero.weavero.windowTitleGlyphs": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.windowTitleGlyphs\")", "_wvRefreshTitleGlyphs()"],
        "extensions.zotero.weavero.windowTitleNameMode": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.windowTitleNameMode\")", "_wvRefreshTitleGlyphs()"],
        "extensions.zotero.weavero.wvNoSuchPref": ["_dbg(\"[Weavero] pref changed at path: extensions.zotero.weavero.wvNoSuchPref\")"],
    };
});
