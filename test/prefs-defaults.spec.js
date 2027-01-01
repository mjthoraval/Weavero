/* global describe, it, before, assert, Zotero, Services */

// Every Settings-pane pref must have a DEFAULT-BRANCH value (2026-08-24).
//
// Zotero's native `<checkbox preference="extensions.zotero.weavero.X">` binds
// two-way to the PREF. The plugin's feature getters, meanwhile, have their own
// `undefined -> true/false` fallbacks. When a pref has no default-branch value
// those two disagree: the checkbox reads the unset pref and renders UNCHECKED
// while the getter returns true and the feature runs.
//
// That bug shipped twice. `windowIcons` was reported by the maintainer on
// 2026-07-16 and fixed. `enableReadStatusFilter` had exactly the same shape but
// was missed -- invisible only because a user value happened to be masking it.
// Resetting settings on 2026-08-24 cleared that mask and exposed it.
//
// Two invariants, both cheap, both would have caught it:
//   1. every pref prefs.html exposes has a default-branch value
//   2. every getter that reads TRUE when unset has default-branch TRUE
//
// Keep PANE in sync with prefs.html and DEFAULT_TRUE with the getters
// (`grep -B3 '=== undefined ? true' src/`).

describe("Weavero — Settings prefs have registered defaults", () => {
    let db;

    // Mirrors prefs.html: grep -oE 'preference="extensions\.zotero\.weavero\.[A-Za-z.]+"'
    const PANE = ["advSearchShortcutNewWindow", "advSearchWindowHidePanes", "collectionsPaneToggle", "tagSelectorHandle", "readerLayoutMenu", "annListShowHighlight", "annListShowImage", "annListShowInk", "annListShowNote",
        "annListShowText", "annListShowUnderline", "enableReaderAnnFilter", "enableAnnPaneFilter", "annSelectorHandle",
        "autoHideEmptyLibraryBookmarks", "autoHideEmptyReaderBookmarks", "bookmarkPageNumbers", "compactTitleBar",
        "compactTitleBarMain", "compactTitleBarNote", "compactTitleBarReader", "defattMarkAuto",
        "defattSortFirstAuto", "defattSortFirstDefault", "enableAddRelatedMenu", "enableAddedByColors",
        "enableAnnSort", "enableAnnotationAddedBy", "enableAnnotationsCountColumn", "enableAppLinks",
        "enableAppLinksSkipConfirm", "enableBacklinks", "enableBacklinksColumn", "enableBookmarks", "enableChainBadge", "enableCommentMarkdown",
        "enableCopyCollectionLink", "enableCopyItemLink", "enableDefaultChild", "enableDiscordScheme",
        "enableEvernoteScheme", "enableFigmaScheme", "enableFileScheme", "enableFilters", "enableFtpScheme",
        "enableGroupLibraryGlyph", "enableInlineUrls", "enableItemsList", "enableItemsTreeFilter",
        "enableLibrariesHighlight", "enableLibraryBookmarks", "enableLinksAndRelations", "enableLinksColumn", "enableMagnetScheme",
        "enableMailtoScheme", "enableMsteamsScheme", "enableNotes", "enableNotesList", "enableNotesPane",
        "enableNotionScheme", "enableObsidianScheme", "enableOpenExternalViewer", "enableOpenRelatedSubmenu",
        "enableOutlineTextHighlight", "enablePluginsSearch", "enableReadStatusFilter", "enableReaderBookmarks",
        "enableReaderSidebar", "enableReaderView", "enableReaderViewIcons", "enableRelatedColumn",
        "enableRelations", "enableRightPane", "enableSelectionTarget", "enableSkypeScheme", "enableSlackScheme",
        "enableSmsScheme", "enableSpotifyScheme", "enableTabGroups", "enableTabSessions", "enableTabsAndWindows",
        "enableTabsFileTypeFilter", "enableTabsLibraryFilter", "enableTagsCountAuto", "enableTelScheme",
        "enableUriUtilities", "enableVisualExtras", "enableVscodeScheme", "enableZoomScheme", "enableZoteroLinks",
        "itemCountBreakdown", "collapseAdvancedToQuickSearch", "newMainWindow", "noteOpenInDeckWindow", "outlinePageNumbers",
        "readerItemPane", "separateTaskbarButtons",
        "sessionAutoReopen", "sessionBookmarkConfirm", "showLibraryBookmarksInReader", "windowIcons", "windowTitleGlyphs",
        // Pinned section headers in the item pane (2026-11-03).
        "itemPaneStickyHeaders",
        // The Tags and Related sections' counts and lists (2026-11-03).
        "enableTagsRelatedScope",
        // Notes: the outline beside the editor and the heading folds (2026-11-03).
        "noteOutline", "noteFolding",
        // Split view: two tabs side by side (2026-11-10).
        "enableSplitView",
        // Its footers: a label on each side whose item pane is closed (2026-11-12).
        "splitViewFooter",
        // (splitViewFollow: its row left the pane with Follow Selected Item, archived
        // 2026-11-18; the pref keeps its default in prefs-table.ts.)
        // Link previews tint the whole reference entry (2026-11-17).
        "previewEntryHighlight",
        // References in your library: the citation popup, the reference list's
        // marks, the item pane section (branch refs, 2026-11-18).
        "enableReferences", "referencesBibliographyMarks", "referencesAuthorCard", "referencesSection", "referencesCitedBy",
        // The reference card's open buttons, each a tick (DEC-55, card138, 2026-12-17).
        "referencesCardTab", "referencesCardSplit", "referencesCardWindow", "referencesCardExternal", "referencesCardOnline",
        // Build Zotero's structure data for all PDFs (citations M5): its checkbox has no
        // native binding (the warning first), its pref a default all the same (OFF).
        "referencesBuildStructure",
        // Notes: citations after Zotero links (2026-11-09).
        "noteLinkCitations",
        // Feeds: relevance, its column and sort, Why relevant; the journals signal (branch feeds, 2026-11-22).
        "enableFeeds", "feedsJournals",
        // People: the person card on the item pane's authors (branch people, 2026-11-22).
        "enablePeople",
        // Its button in the collections pane's toolbar (branch rsbtn, 2026-11-27).
        "peopleToolbarButton",
        // Backups: the daily one and the one before each update (branch backups, 2026-11-22).
        "backup.auto",
        // file:// links to another computer, each asking once (1.2.1, 2026-11-23).
        "remoteFileLinks",
        // Zotero's progress window with minimize and maximize (branch progwin, 2026-11-26).
        "progressWindowButtons",
        // The collections funnel (branch collfunnel, 2026-11-27): its trial and its
        // default's "Shown by default" boxes.
        "collectionsFunnel", "collFunnelShowCollections", "collFunnelShowSearches", "collFunnelShowFeeds",
        "collFunnelShowSpecial", "collFunnelShowFolders",
        // Merging duplicates, newest first (merge-order.ts, 2026-12-03).
        "mergeNewestFirst"];
        // The item pane sections' paneScope.* prefs (levels, kinds, "always
        // shown" pins) had their grid here from dev.114 to dev.161 and are
        // off the pane since (MJT 2026-11-03); registered still
        // (prefs-registry.spec.js).

    // Getters written as `v === undefined ? true : !!v`.
    const DEFAULT_TRUE = ["advSearchWindowHidePanes", "collectionsPaneToggle", "tagSelectorHandle", "readerLayoutMenu", "advSearchShortcutNewWindow",
        "annListShowHighlight", "annListShowImage", "annListShowInk", "annListShowNote",
        "annListShowText", "annListShowUnderline", "enableReaderAnnFilter", "enableAnnPaneFilter", "annSelectorHandle", "bookmarkPageNumbers",
        "enableAddRelatedMenu", "enableAddedByColors", "enableAnnSort",
        "enableAnnotationAddedBy", "enableAnnotationsCountColumn", "enableBacklinks", "enableBacklinksColumn", "enableBookmarks", "enableChainBadge",
        "enableCommentMarkdown", "enableCopyCollectionLink", "enableCopyItemLink", "enableDefaultChild",
        "enableFilters", "collapseAdvancedToQuickSearch", "itemCountBreakdown",
        "enableGroupLibraryGlyph",
        "enableInlineUrls", "enableItemsList", "enableItemsTreeFilter", "enableLibrariesHighlight",
        "enableLibraryBookmarks", "enableLinksAndRelations", "enableLinksColumn", "enableNotes", "enableNotesList", "enableNotesPane",
        "enableOpenExternalViewer", "enableOpenRelatedSubmenu", "enableOutlineTextHighlight", "enablePluginsSearch",
        "enableReadStatusFilter", "enableReaderBookmarks", "enableReaderSidebar", "enableReaderView",
        "enableReaderViewIcons", "enableRelatedColumn", "enableRelations", "enableRightPane", "enableSelectionTarget",
        "enableTabGroups", "enableTabSessions", "enableTabsFileTypeFilter", "enableTabsLibraryFilter",
        "enableTagsCountAuto", "enableUriUtilities", "enableVisualExtras", "enableZoteroLinks", "inlineLinks",
        "outlinePageNumbers", "readerItemPane", "readerOutlineTakeover", "readerPageLayers", "readerPageColors", "readerPagePreviews", "recolorAmLinks",
        "showLibraryBookmarksInReader", "windowIcons", "itemPaneStickyHeaders", "enableTagsRelatedScope",
        "noteOutline", "noteFolding", "splitViewFooter", "previewEntryHighlight",
        "enableReferences", "referencesBibliographyMarks", "referencesAuthorCard", "referencesSection", "referencesCitedBy",
        // The reference card's open buttons, each a tick (DEC-55, card138, 2026-12-17).
        "referencesCardTab", "referencesCardSplit", "referencesCardWindow", "referencesCardExternal", "referencesCardOnline",
        // enablePeople and collectionsFunnel: on by default in every build since 1.3.0 (MJT 2026-12-08;
        // until then pre-release builds only, test/people-gate.spec.js).
        "enablePeople", "collectionsFunnel",
        "noteLinkCitations", "enableFeeds", "feedsJournals", "backup.auto", "progressWindowButtons", "peopleToolbarButton", "suggestedToolbarButton",
        "collFunnelShowCollections", "collFunnelShowSearches", "collFunnelShowFeeds", "collFunnelShowSpecial",
        "collFunnelShowFolders", "mergeNewestFirst",
        "paneScope.tags.own", "paneScope.related.own", "paneScope.links.note", "paneScope.links.ann", "paneScope.links.loop", "paneScope.links.broken",
        "paneScope.backlinks.own", "paneScope.backlinks.loop",
        "paneScope.links.zlinks", "paneScope.links.citations", "paneScope.backlinks.zlinks", "paneScope.backlinks.citations"];

    const defaultOf = (k) => {
        try { return db.getBoolPref("weavero." + k); }
        catch (e) { return undefined; }
    };

    before(function () {
        if (!Zotero.Weavero || !Zotero.Weavero.plugin) wvT.absent('!Zotero.Weavero || !Zotero.Weavero.plugin');
        db = Services.prefs.getDefaultBranch("extensions.zotero.");
    });

    it("every Settings-pane pref has a default-branch value", () => {
        const missing = PANE.filter(k => defaultOf(k) === undefined);
        assert.deepEqual(missing, [],
            "an unset pref renders the checkbox unchecked regardless of what "
            + "the feature getter returns");
    });

    it("every getter that reads TRUE when unset has default-branch TRUE", () => {
        const bad = DEFAULT_TRUE.filter(k => defaultOf(k) !== true)
            .map(k => k + " => " + String(defaultOf(k)));
        assert.deepEqual(bad, [],
            "getter says on, checkbox would say off -- the windowIcons / "
            + "enableReadStatusFilter bug");
    });

    // The Researchers tab's choices (people.ts, branch people3, MJT 2026-11-24): the
    // sort, the chip, the filters and the four name orders -- string prefs, their
    // defaults on the default branch so that Settings' radios and the tab agree.
    it("the Researchers tab's sort, filters and name orders have registered defaults", () => {
        const str = (k) => { try { return db.getStringPref("weavero." + k); } catch (e) { return undefined; } };
        assert.deepEqual(["people.sort", "people.show", "people.filters", "people.names.list", "people.names.title", "people.names.links", "people.names.tree"].map(k => k + "=" + str(k)),
            ["people.sort=last", "people.show=all", "people.filters={}", "people.names.list=last", "people.names.title=last", "people.names.links=last", "people.names.tree=last"]);
    });

    // A researcher's page (ppcols140, MJT 2026-12-20): the tracks' split (per mille, two halves) and the
    // Publications' item pane width (px, 0 = the default) -- integer prefs on the default branch.
    it("the researcher page's split and item pane width have registered integer defaults", () => {
        const int = (k) => { try { return db.getIntPref("weavero." + k); } catch (e) { return undefined; } };
        assert.deepEqual(["people.split", "people.ipaneW", "people.sideW", "people.ltPaneW"].map(k => k + "=" + int(k)), ["people.split=500", "people.ipaneW=0", "people.sideW=0", "people.ltPaneW=0"]);
    });

    it("the three that regressed are specifically covered", () => {
        // enableReadStatusFilter ran while its checkbox showed unchecked.
        assert.strictEqual(defaultOf("enableReadStatusFilter"), true);
        // These two read false when unset, so false is the truthful default.
        assert.strictEqual(defaultOf("separateTaskbarButtons"), false);
        assert.strictEqual(defaultOf("windowTitleGlyphs"), false);
    });

    it("the read-status getter agrees with its checkbox once defaults exist", () => {
        const wv = Zotero.Weavero.plugin;
        if (typeof wv._getEnableReadStatusFilter !== "function") wvT.absent('typeof wv._getEnableReadStatusFilter !== "function"');
        // With the items-tree filter master on, the checkbox value (the pref)
        // and the feature getter must agree when the user has made no choice.
        // @ts-expect-error TS7041 -- this arrow's `this` is the module's, not mocha's context, so `this.skip()` would throw rather than skip; latent, left as is (strict1 changes no behaviour): make the callback a `function` to fix
        if (!wv._getEnableItemsTreeFilter()) this.skip();
        const asCheckbox = Zotero.Prefs.get("weavero.enableReadStatusFilter");
        assert.strictEqual(!!asCheckbox, wv._getEnableReadStatusFilter());
    });

    // A pref rename is carried over ONCE, then the old key is retired. Setting
    // a pref to its default clears its user value, so a migration that keyed
    // on "new pref has no user value" re-ran at every startup and flipped the
    // Hide box off on each install (MJT, 2026-09-22). One cycle per session:
    // a retired user-only pref cannot be re-created until restart.
    it("the showNativeAnnSelector carry-over runs once and retires the old key", function () {
        const wv = Zotero.Weavero.plugin;
        if (typeof wv._wvRegisterDefaultPrefs !== "function") wvT.absent('typeof wv._wvRegisterDefaultPrefs !== "function"');
        const PB = Services.prefs.getBranch("extensions.zotero.weavero.");
        if (PB.prefHasUserValue("showNativeAnnSelector")) this.skip();   // a real profile choice: leave it
        const savedHide = PB.prefHasUserValue("hideNativeAnnSelector") ? Zotero.Prefs.get("weavero.hideNativeAnnSelector") : undefined;
        try {
            try { Zotero.Prefs.set("weavero.showNativeAnnSelector", true); }   // "Keep" under 0.20.0
            catch (e) { this.skip(); }                                         // retired earlier this session
            try { PB.clearUserPref("hideNativeAnnSelector"); } catch (e) {}
            wv._wvRegisterDefaultPrefs();
            assert.strictEqual(Zotero.Prefs.get("weavero.hideNativeAnnSelector"), false, "Keep carried over as Hide = off");
            assert.isFalse(PB.prefHasUserValue("showNativeAnnSelector"), "the old key is retired");
            // The user folds the selector (a user value: the default is
            // "shown" since 0.22.2, MJT 2026-10-14).
            Zotero.Prefs.set("weavero.hideNativeAnnSelector", true);
            assert.isTrue(PB.prefHasUserValue("hideNativeAnnSelector"), "folded = a user value over the shown default");
            wv._wvRegisterDefaultPrefs();   // the next startup
            assert.strictEqual(Zotero.Prefs.get("weavero.hideNativeAnnSelector"), true, "stays on: the migration does not run again");
        }
        finally {
            if (savedHide === undefined) { try { PB.clearUserPref("hideNativeAnnSelector"); } catch (e) {} }
            else Zotero.Prefs.set("weavero.hideNativeAnnSelector", savedHide);
        }
    });

    // The six "Annotation types shown in the pane" boxes carry the type's
    // glyph -- the SAME chrome SVG the filter chips load (MJT, 2026-09-21:
    // "the same glyphs as in the filters pane"), via the checkbox's own
    // icon slot (`src` -> `.checkbox-icon`), so a click on it toggles the
    // box. Compared against the chip catalogue, not a copy of the URLs.
    it("the six type boxes carry the filter chips' glyphs", async () => {
        const wv = Zotero.Weavero.plugin;
        const rootURI = await wvT.rootURI();
        const html = await (await fetch(rootURI + "prefs.html")).text();
        const cap = k => k.charAt(0).toUpperCase() + k.slice(1);
        const missing = [];
        for (const def of wv._ANNOTATION_TYPES) {
            const re = new RegExp('<checkbox[^>]*src="([^"]+)"[^>]*preference="extensions\\.zotero\\.weavero\\.annListShow'
                + cap(def.value) + '"');
            const m = html.match(re);
            if (!m || m[1] !== def.icon) missing.push(def.value + " => " + (m ? m[1] : "no src"));
        }
        assert.deepEqual(missing, [], "Settings box glyph must be the chip's icon");
    });
});
