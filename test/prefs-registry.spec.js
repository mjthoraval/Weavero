/* global describe, it, before, assert, Zotero, Services, PathUtils, IOUtils */

// Characterization of Weavero's DEFAULT-branch registrations (code survey
// §3.5, consolidation step 4, slice 1b, 2026-10-17): every pref under
// extensions.zotero.weavero. that has a default once init has run, with its
// type and value. Until slice 1b two places registered them (init's step 0
// and _wvRegisterDefaultPrefs, partly overlapping); the table must leave
// the default branch exactly as they did. Recorded on 0.22.2-prefs.1.
//
// Every run writes what it measured to
// <tempDir>/wv-prefs-registry.json (how EXPECTED was recorded).

describe("Weavero — default-branch registrations (characterization)", () => {
    let wv;
    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
    });

    const measure = () => {
        const branch = Services.prefs.getDefaultBranch("extensions.zotero.weavero.");
        const out = {};
        for (const k of branch.getChildList("").sort()) {
            const t = branch.getPrefType(k);
            try {
                out[k] = t === branch.PREF_BOOL ? branch.getBoolPref(k)
                    : t === branch.PREF_STRING ? "s:" + branch.getStringPref(k)
                    : t === branch.PREF_INT ? "i:" + branch.getIntPref(k) : "?" + t;
            } catch (e) { /* a name with a user value only has no default */ }
        }
        return out;
    };

    it("init leaves the default branch exactly as recorded", async function () {
        const got = measure();
        try { await IOUtils.writeUTF8(PathUtils.join(PathUtils.tempDir, "wv-prefs-registry.json"), JSON.stringify(got, null, 1)); } catch (_) {}
        assert.isOk(EXPECTED, "EXPECTED is recorded (see the file the run just wrote)");
        // The saved-search folders (search-folders.ts, paneorg 2026-11-27) are in testing:
        // on by default in a pre-release build only, and off in a public beta too (betaOff,
        // MJT 2026-11-28). People and the collections funnel were too, until 1.3.0: on
        // in every build since (MJT 2026-12-08), as EXPECTED records them.
        const pre = /-/.test(String(wv._version || "")) && !/-rc\.\d+$/.test(String(wv._version));
        const beta = /-beta\.\d+$/.test(String(wv._version || ""));
        const want = Object.assign({}, EXPECTED, { collectionsSearchFolders: pre && !beta, collectionsSearchFoldersNames: pre && !beta, libraryOverview: pre && !beta, abstractFourLines: pre && !beta });
        assert.deepEqual(got, want);
    });

    it("a trial's default follows the build: dev on, public beta on except those kept off it, release off", function () {
        const d = (k, v) => wv._wvPrefDefault(k, v);
        for (const k of ["collectionsSearchFolders", "collectionsSearchFoldersNames", "libraryOverview"]) {
            assert.isTrue(d(k, "1.3.0-dev.106"), k + " on a dev build");
            assert.isFalse(d(k, "1.3.0"), k + " off on a release");
            assert.isFalse(d(k, "1.3.0-beta.1"), k + " off in a public beta");
        }
        assert.isTrue(d("collectionsSearchFolders", "1.3.0-collfunnel.7"), "a branch build is not a public beta");
        // The Connections window, the Suggested tab and a researcher's Connections tab: in every build since 1.4.0 (MJT 2026-12-31).
        for (const k of ["connectionsWindow", "suggestedTab", "peopleMap"]) assert.deepEqual(["1.4.0-dev.360", "1.4.0-beta.4", "1.4.0"].map((v) => d(k, v)), [true, true, true], k);
        // People and the collections funnel left the trials at 1.3.0 (MJT 2026-12-08, "W1:
        // Researchers on in 1.3.0", "Funnel on too"): on by default on every build, the release included.
        for (const k of ["collectionsFunnel", "enablePeople"]) {
            for (const v of ["1.3.0-dev.106", "1.3.0-beta.1", "1.3.0", "1.3.1"]) assert.isTrue(d(k, v), k + " on by default on " + v);
        }
        // The Feeds tab (a devOnly trial with def: false since 1.3.0-lefttabs.4) is no longer a trial since 2026-12-06:
        // the same default on every build, release included (MJT: "ticked as a default setting in the coming release");
        // that default follows the layout (the next test: off in "Button and Section" since layout D, 2026-12-07).
        for (const v of ["1.3.0-dev.106", "1.3.0-lefttabs.4", "1.3.0-beta.1", "1.3.0"]) {
            assert.isTrue(wv._wvPrefDefault("leftTabFeeds", v, "tabs"), "the Feeds tab on by default in the tabs layout on " + v);
            assert.isFalse(wv._wvPrefDefault("leftTabFeeds", v, "button"), "off by default in Button and Section (layout D) on " + v);
        }
    });

    it("registering again changes nothing (idempotent)", function () {
        const before = JSON.stringify(measure());
        wv._wvRegisterDefaultPrefs();
        assert.equal(JSON.stringify(measure()), before);
    });

    // A default that follows the layout shown (prefs-table.ts `layoutDef`): the Feeds tab off in "As in v1.2.5"
    // (v125, "the exact old look"), on in every other layout, on every build (MJT 2026-12-06, "Ok for your
    // recommendations") -- except "Button and Section" since layout D (MJT 2026-12-07, DEC-21: there row 1 carries
    // the section jumps, the tabs a Settings option; Q5 (a): the other layouts unchanged). The layout given stands in
    // for the one shown; the runner's own is checked in feeds-tab-v125.spec.js, with the default branch and the strip.
    it("a layout's default: the Feeds tab off in the v125 and Button and Section layouts, on in the others, on every build", function () {
        const d = (k, v, layout) => wv._wvPrefDefault(k, v, layout);
        for (const v of ["1.3.0-dev.106", "1.3.0-lefttabs.4", "1.3.0-beta.1", "1.3.0"]) {
            assert.isFalse(d("leftTabFeeds", v, "v125"), "off by default in v125 on " + v);
            assert.isFalse(d("leftTabFeeds", v, "button"), "off by default in Button and Section (layout D) on " + v);
            for (const layout of ["tabs", "tree", "dock"]) assert.isTrue(d("leftTabFeeds", v, layout), "on by default in " + layout + " on " + v);
        }
        // Only that row follows the layout: a row without `layoutDef` answers the same in v125.
        assert.strictEqual(d("collectionsFunnel", "1.3.0-dev.106", "v125"), d("collectionsFunnel", "1.3.0-dev.106", "tabs"), "the funnel's default does not follow the layout");
        assert.deepEqual(Object.keys(wv._wvPrefsTable()).filter(k => wv._wvPrefsTable()[k].layoutDef), ["leftTabFeeds"], "the rows whose default follows the layout");
    });

    // eslint-disable-next-line no-var
    var EXPECTED = {
        "advSearchShortcutNewWindow": true,
        "advSearchWindowHidePanes": true,
        "annCardDateAdded": false,
        "annCardDateModified": false,
        "annListShowHighlight": true,
        "annListShowImage": true,
        "annListShowInk": true,
        "annListShowNote": true,
        "annListShowText": true,
        "annListShowUnderline": true,
        "annPaneDefault": "s:",
        "annSelectorHandle": true,
        "annSelectorHidden": false,
        "autoHideEmptyLibraryBookmarks": false,
        "autoHideEmptyReaderBookmarks": false,
        // The ten feature switches of the G5 Settings (prefs-table.ts, 2026-12-09): features a
        // section switch gated without a switch of their own; on by default.
        "commentLinks": true,
        "expandScroll": true,
        "hiddenCollections": true,
        "readerCtrlF": true,
        "outlineOptions": true,
        "titleLines": true,
        "itemsTreeColumns": true,
        "bookmarksLayouts": true,
        "windowIdentity": true,
        "tabsMenu": true,
        // Backups (backups.ts, branch backups): the automatic ones, the dailies kept.
        "backup.auto": true,
        "backup.keepDaily": "i:7",
        // The opt-in beta channel (updates.ts, branch betaopt, 2026-12-09): the switch, automatic installs
        // (the runner turns them off with a user value: zotero-plugin.config.ts), the last check's record,
        // and the specs' local manifests.
        "updates.beta": false,
        "updates.auto": true,
        // Citing Papers' online part asks OpenAlex by itself (citefmt140); the runner sets it false.
        "citedByOnlineAuto": true,
        // The services Weavero asks (netset141, lib/net-sources.ts): all on.
        "sources.openalex": true,
        "sources.orcid": true,
        "sources.hal": true,
        "sources.zbmath": true,
        "sources.thesesfr": true,
        "sources.idref": true,
        "sources.wikidata": true,
        "sources.s2": true,
        "sources.epmc": true,
        "sources.inspire": true,
        "sources.anr": true,
        "sources.ads": true,
        "sources.scholar": true,
        "updates.lastCheck": "s:",
        "updates.lastResult": "s:",
        "updates.lastRun": "s:",
        "updates.betaUrl": "s:",
        "updates.releaseUrl": "s:",
        "bookmarkCollectionScroll": "s:top",
        "bookmarkPageNumbers": true,
        "collapseAdvancedToQuickSearch": true,
        // The collections funnel's default (coll-funnel.ts, 1.3.0-collfunnel.1): its JSON and
        // its Settings boxes, everything shown.
        "collFunnelDefault": "s:",
        "collFunnelShowCollections": true,
        "collFunnelShowFeeds": true,
        "collFunnelShowFolders": true,
        "collFunnelShowSearches": true,
        "collFunnelShowSpecial": true,
        // The collections funnel (coll-funnel.ts): on in every build since 1.3.0 (MJT 2026-12-08).
        "collectionsFunnel": true,
        "collectionsIndentGuides": true,
        "collectionsPaneToggle": true,
        "collectionsPathTooltip": true,
        // Folders for saved searches (search-folders.ts, paneorg 2026-11-27): a devOnly trial,
        // on by default in a pre-release build only (the override in the test above).
        "collectionsSearchFolders": true,
        "collectionsSearchFoldersNames": true,
        "connectionsLegend": "s:",
        "connectionsOpened": "i:0",
        "connectionsView": "s:matters cited ways linked",
        "connectionsWindow": true,
        "peopleMap": true,
        "suggestedTab": true,
        "libraryOverview": true,
        "abstractFourLines": true,
        "collectionsStickyMax": "i:7",
        "collectionsStickyParents": true,
        "compactTitleBar": true,
        "compactTitleBarMain": true,
        "compactTitleBarNote": true,
        "compactTitleBarPluginsManager": true,
        "compactTitleBarReader": true,
        "ctrlClickSplit": "s:horizontal",
        // (debug: gone in citetab.15, Weavero's traces follow Zotero's debug output; debug-zotero.spec.js.)
        "defattMarkAuto": true,
        "defattSortFirstAuto": true,
        "defattSortFirstDefault": true,
        "enableAddRelatedMenu": true,
        "enableAddedByColors": true,
        "enableAnnPaneFilter": true,
        "enableAnnSort": true,
        "enableAnnotationAddedBy": true,
        "enableAnnotationsCountColumn": true,
        "enableAppLinks": false,
        "enableAppLinksSkipConfirm": false,
        "enableBacklinks": true,
        "enableBacklinksColumn": true,
        "enableBookmarks": true,
        "enableChainBadge": true,
        "enableCommentMarkdown": true,
        "enableCopyCollectionLink": true,
        "enableCopyItemLink": true,
        "enableDefaultChild": true,
        "enableDiscordScheme": false,
        "enableEvernoteScheme": false,
        "enableExtLinksColumn": true,
        "enableFigmaScheme": false,
        "enableFileScheme": false,
        "enableFilters": true,
        "enableFtpScheme": false,
        "enableGroupLibraryGlyph": true,
        "enableInlineUrls": true,
        "enableItemsList": true,
        "enableItemsTreeFilter": true,
        "enableLibrariesHighlight": true,
        "enableLibraryBookmarks": true,
        "enableLinks": true,
        "enableLinksAndRelations": true,
        "enableLinksColumn": true,
        "enableMagnetScheme": false,
        "enableMailtoScheme": false,
        "enableMsteamsScheme": false,
        "enableNotes": true,
        "enableNotesList": true,
        "enableNotesPane": true,
        "enableNotionScheme": false,
        "enableObsidianScheme": false,
        "enableOpenExternalViewer": true,
        "enableOpenRelatedSubmenu": true,
        "enableOutlineTextHighlight": true,
        // People (people.ts, 1.2.1-people.1): on in every build since 1.3.0 (MJT 2026-12-08).
        "enablePeople": true,
        "enablePluginsSearch": true,
        "enableReadStatusFilter": true,
        "enableReaderAnnFilter": true,
        "enableReaderBookmarks": true,
        "enableReaderSidebar": true,
        "enableReaderView": true,
        "enableReaderViewIcons": true,
        "enableFeeds": true,
        "enableReferences": true,
        "enableRelatedColumn": true,
        "enableRelations": true,
        "enableRightPane": true,
        "enableSelectionTarget": true,
        "enableSkypeScheme": false,
        "enableSlackScheme": false,
        "enableSmsScheme": false,
        "enableSplitView": true,
        "enableSpotifyScheme": false,
        "enableTabGroups": true,
        "enableTabSessions": true,
        "enableTabsAndWindows": true,
        "enableTabsFileTypeFilter": true,
        "enableTabsLibraryFilter": true,
        "enableTagsCountAuto": true,
        "enableTagsRelatedScope": true,
        "enableTelScheme": false,
        "enableUriUtilities": true,
        "enableVisualExtras": true,
        "enableVscodeScheme": false,
        "enableZoomScheme": false,
        "enableZoteroLinks": true,
        "filterBuildMode": true,
        // The Group Libraries line folded (group-fold.ts, 1.2.1-grpfold.1): open by default.
        "groupLibrariesCollapsed": false,
        "hideNativeAnnSelector": false,
        "inlineLinks": true,
        "itemCountBreakdown": true,
        "itemPaneConnections": "s:one",
        "itemPaneConnections.chosen": "s:",
        "itemPaneConnections.folded": "s:suggested",
        "itemPaneConnections.folds": "s:",
        "itemPaneConnections.opened": "s:",
        "itemPaneConnections.locked": "s:",
        "itemPaneConnections.order": "s:",
        "itemPaneConnections.shown": "s:",
        // Pinned section headers in the item pane (2026-11-03).
        "itemPaneStickyHeaders": true,
        // The collections column's Feeds tab (feeds-tab.ts, 1.3.0-lefttabs.4): the same default on
        // every build, release included, since 2026-12-06 (no longer a devOnly trial); it follows the
        // layout shown, the runner's "Button and Section", where it is off since layout D (2026-12-07).
        // What each service last said of its key (keycheck140).
        "keyChecks": "s:{}",
        "leftTabFeeds": false,
        // Its choice made in Settings, none by default (prefs-table.ts `choice`, 2026-12-06).
        "leftTabFeedsChoice": "i:-1",
        // The long item-pane lists' sort, per section (list-filter.ts, citations M4).
        "listSort.citedBy": "s:newest",
        // The same lists in the Connections section (connections-sort.ts, secsort149).
        "listSort.connCiting": "s:mine",
        "listSort.connReferences": "s:paper",
        "listSort.references": "s:paper",
        // The local file links opened after Weavero's question (1.2.3).
        "localFileLinksOpened": "s:",
        // Merging duplicates, newest first (merge-order.ts, 2026-12-03).
        "mergeNewestFirst": true,
        "newMainWindow": true,
        // Notes: the heading folds and the outline (2026-11-03).
        "noteFolding": true,
        // Notes: citations after Zotero links (2026-11-09).
        "noteLinkCitations": true,
        "noteOpenInDeckWindow": true,
        "noteOutline": true,
        "outlineFigureSize": "i:100",
        "outlineKey.anchorBottom": "s:",
        "outlineKey.anchorTop": "s:",
        "outlineKey.pin": "s:",
        "outlineKey.selection": "s:",
        "outlinePageNumbers": true,
        "outlineTextSize": "s:zotero",
        "outlineView": "s:text|section|figure",
        "paneDragNoCollapse": true,
        // The sections locked at the bottom of the item pane, per view (a JSON
        // list since 1.2.1-panelock.2), and their heights (pane-lock.ts): the
        // feeds lock Why relevant.
        "paneLock.feed": "s:[\"weavero-feeds\"]",
        "paneLock.heights": "s:{}",
        "paneLock.library": "s:[]",
        "paneLock.reader": "s:[]",
        // The item pane sections' Settings defaults for a new window
        // (pane-scope.ts; dev.112 per level, dev.113 + the item itself).
        "paneScope.backlinks.ann": false,
        "paneScope.backlinks.att": false,
        "paneScope.backlinks.citations": true,
        "paneScope.backlinks.loop": true,
        "paneScope.backlinks.note": false,
        "paneScope.backlinks.own": true,
        // The "always shown" pins (2026-11-02), all off: the defaults' own
        // toggles are pinned by necessity, whatever these say.
        "paneScope.backlinks.pin.ann": false,
        "paneScope.backlinks.pin.att": false,
        "paneScope.backlinks.pin.citations": false,
        "paneScope.backlinks.pin.loop": false,
        "paneScope.backlinks.pin.note": false,
        "paneScope.backlinks.pin.own": false,
        "paneScope.backlinks.pin.zlinks": false,
        "paneScope.backlinks.zlinks": true,
        "paneScope.links.ann": true,
        "paneScope.links.broken": true,
        "paneScope.links.citations": true,
        "paneScope.links.loop": true,
        "paneScope.links.note": true,
        "paneScope.links.pin.ann": false,
        "paneScope.links.pin.broken": false,
        "paneScope.links.pin.citations": false,
        "paneScope.links.pin.loop": false,
        "paneScope.links.pin.note": false,
        "paneScope.links.pin.zlinks": false,
        "paneScope.links.zlinks": true,
        "paneScope.related.ann": false,
        "paneScope.related.att": false,
        "paneScope.related.note": false,
        "paneScope.related.own": true,
        "paneScope.related.pin.ann": false,
        "paneScope.related.pin.att": false,
        "paneScope.related.pin.note": false,
        "paneScope.related.pin.own": false,
        "paneScope.tags.ann": false,
        "paneScope.tags.att": false,
        "paneScope.tags.note": false,
        "paneScope.tags.own": true,
        "paneScope.tags.pin.ann": false,
        "paneScope.tags.pin.att": false,
        "paneScope.tags.pin.note": false,
        "paneScope.tags.pin.own": false,
        // The Researchers tab (people.ts, 1.3.0-people3.1): the list's sort, its
        // chip, its filters (JSON), the name order of each place; the table's
        // columns (JSON, 1.3.0-peoplenet.15); the right pane's width and state
        // (JSON, 1.3.0-peoplenet.16).
        // A researcher's page: its cards folded to their heads, a comma list ("" = all open; ipcolor140 cut 2).
        // The Data Sources page, two parts one above the other (90df4169f).
        "people.dsplit": "i:236",
        "people.dsplit.state": "s:",
        "people.cards.folded": "s:",
        // "Why relevant" folded to its header line ("fold"; whyrel140).
        "feedsWhyFolded": "s:",
        // Citing my work's sort (citing.ts, 1.3.0-citing).
        "people.citingSort": "s:new",
        "people.columns": "s:{}",
        "people.filters": "s:{}",
        // The pane of a publication, its sections folded and the pinned one (paperinfo141, dev.265).
        "people.ipaneFolds": "s:",
        "people.ipanePin": "s:",
        "people.ipaneShut": "i:0",
        // A researcher's page: the Publications' item pane width, the tracks' split (ppcols140).
        "people.ipaneW": "i:0",
        // The academic family tree's left pane: open or folded, the last one chosen; its width, px, 0 = 260 (ltpane140).
        "people.ltPane": "s:",
        "people.ltPaneW": "i:0",
        "people.names.links": "s:last",
        "people.names.list": "s:last",
        "people.names.title": "s:last",
        "people.names.tree": "s:last",
        "people.pane": "s:{}",
        // A researcher's page: the cards / Publications split, per mille (psplit140).
        "people.psplit": "i:500",
        // The Publications folded / maximised, the last one chosen ("" = the split; psplit140 cut 2).
        "people.psplit.state": "s:",
        // The Researchers search's mode (rnotes140).
        "people.searchMode": "s:all",
        "people.show": "s:all",
        // The Researchers tab's left pane width, px; 0 = 250 (sort140 cut 2).
        "people.sideW": "i:0",
        "people.sort": "s:last",
        "people.split": "i:500",
        // The page's left column folded, the last one chosen ("" = shown; colfold140).
        "people.split.state": "s:",
        // The Publications table's columns: widths, order, sort, hidden (people-wtable.ts, ppcols140 part 7).
        "people.workColumns": "s:{}",
        // The Grants table's (people-gtable.ts, grantstab141).
        "people.grantColumns": "s:{}",
        "libover.columns": "s:{}",
        // The Researchers button in the collections pane's toolbar (people-toolbar.ts,
        // 1.3.0-rsbtn, MJT 2026-11-27).
        "peopleToolbarButton": true,
        // The Suggested button beside it (suggested-toolbar.ts, MJT 2026-12-26 11:20).
        "suggestedToolbarButton": true,
        // (peopleButtonPlace, the 4-place trial of 2026-12-05, ended 2026-12-07 ~17:5x: "Row 1 end, trial ends
        // (Recommended)"; its value cleared at startup, index.ts.)
        // TRIAL (bm-layouts.ts WV_BM_LAYOUT_IDS, MJT 2026-12-05): the bookmarks layout. "Button and
        // Section" by default since MJT 2026-12-07 ("Build it", DEC-21; f0f828af), the tabs before.
        "bookmarksLayout": "s:button",
        // Layout D's Bookmarks Toolbar shown (bm-layouts.ts _wvBmLayout, MJT 2026-12-07 "Menu + Settings").
        "bmToolbar.shown": true,
        // A pinned library tab's name (dev.68, MJT 2026-11-21).
        "pinnedLibraryTabName": true,
        "previewEntryHighlight": true,
        "previewLinkZones": true,
        // Zotero's progress window with minimize and maximize (branch progwin, 2026-11-26).
        "progressWindowButtons": true,
        "readerItemPane": true,
        "readerLayoutMenu": true,
        "readerOutlineTakeover": true,
        "readerPageColors": true,
        "readerPageLayers": true,
        "readerPagePreviews": true,
        "readerUndoButtons": true,
        "recolorAmLinks": true,
        "referencesAuthorCard": true,
        "referencesBibliographyMarks": true,
        // The reference card's open buttons (DEC-55, card138).
        "referencesCardExternal": true,
        "referencesCardOnline": true,
        "referencesCardSplit": true,
        "referencesCardTab": true,
        "referencesCardWindow": true,
        // Build Zotero's structure data for all PDFs (sdt-build.ts, citations M5): OFF.
        "referencesBuildStructure": false,
        "referencesBuildStructurePaused": false,
        "feedsJournals": true,
        "feedsFollowed": true,
        "feedsKeywords": true,
        "feedsOwnPapers": true,
        "referencesCitedBy": true,
        "referencesSetLists": true,
        "referencesSection": true,
        "remoteFileLinks": false,
        "remoteFileLinksOpened": "s:",
        "appLinksOpened": "s:",
        "selectedTabRing": true,
        "separateTaskbarButtons": false,
        "sessionAutoReopen": true,
        "sessionBookmarkConfirm": true,
        "sessionSort": "s:created",
        "sessionSortReverse": false,
        "showLibraryBookmarksInReader": true,
        "splitViewFollow": false,
        "splitViewFooter": true,
        "tagSelectorHandle": true,
        "titleLinesCount": "i:2",
        "titleLinesMode": "s:off",
        "windowIcons": true,
        "windowTitleGlyphs": false,
        "windowTitleNameMode": "s:off",
    };
});
