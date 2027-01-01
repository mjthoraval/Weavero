// Weavero's boolean preferences, ONE declarative table (code survey
// 2026-10-06 §3.5; consolidation plan step 4, slice 1, 2026-10-17).
//
// Until this table every pref had a hand-written `_get*` getter -- about
// seventy copies of `v === undefined ? true : !!v` with the master check
// in front -- and the copies drifted: some tolerate the strings external
// tools write ("true" / "false"), most do not; a read that throws falls
// back to the default in some and to `false` in others. The table kept
// each of those answers exactly (test/prefs-getters.spec.js recorded every
// getter for every value of every pref it reads on 0.22.2-dev.50); since
// prefs.4 a read that throws answers the row's DEFAULT everywhere (MJT
// 2026-10-17, "Ok to fix as you suggest": 18 rows answered false).
//
// A row:
//   def      the answer while the pref is unset (and the value Weavero
//            registers on Zotero's default branch, where it does);
//   masters  getters that must all answer true first (the section master,
//            a sub-master, a parent feature) -- checked in order, before
//            the pref is read, exactly as the getters did;
//   strings  a stored STRING reads as "anything but 'false'" (the
//            title-bar family: tools write "true" / "false"), otherwise
//            `!!value`;
//   win      Windows only (false elsewhere, before anything is read);
//   gate     pref KEYS that switch the FEATURE off where it runs, beyond
//            the getter's own masters (the getter answers the stored
//            choice; the code using it checks these first). Settings
//            greys a box under exactly masters + gate, closed
//            transitively: test/prefs-gates.spec.js holds them together.
//   alsoOn   switches under which the setting ALSO acts, read raw, beyond
//            its getter's masters (the shared link settings: the getter
//            serves annotation comments under commentLinks, the note side
//            reads the pref itself under enableNotes; DEC-47, MJT 2026-12-11
//            12:05). Settings greys the box only when its masters AND these
//            are all off: `_wvPrefGateKeys` puts them together as one OR
//            token "a|b" (atoms sorted), which data-gated-by carries as is
//            (prefs/index.ts bindMasterDisable). The getter is unchanged.
//   devOnly  a feature still in testing: its default is `def` on a build
//            whose version has a pre-release suffix ("1.3.0-dev.91",
//            "1.3.0-peoplenet.1") and OFF on a release ("1.3.0"); a trial
//            with `def: false` is off everywhere until it is switched on.
//            A release candidate ("1.3.8-rc.5") counts as the release.
//            The user's own setting wins either way.
//   betaOff  with devOnly: OFF on a public beta too ("1.3.0-beta.1"), ON on
//            the other pre-releases (MJT 2026-11-28, the 1.3.0-beta.1 showcase:
//            the saved-search folders trial stays off in it).
//   layoutDef  the default under a bookmarks layout, by the layout SHOWN
//            (bm-layouts.ts _wvBmLayout: the chosen one, v125 with the Extras
//            master off), in place of `def` there. Re-registered on Zotero's
//            default branch when the layout or the master changes
//            (_wvPrefLayoutDefaultsSync), so a pref the user never set follows
//            the layout and a value set by hand stays. The Feeds tab, off in
//            "As in v1.2.5" (MJT 2026-12-06).
//   choice   with layoutDef: the key of a hidden int pref (WV_PREF_VALUES, default
//            -1) holding the user's own choice from Settings -- -1 none, 0 off,
//            1 on. Set, it stands in place of the layout's default: the answer
//            while the pref itself is unset, and the value registered on the
//            default branch. Settings' box writes it (prefs/index.ts
//            bindPrefChoices -> _wvPrefChoiceSet); a user value of the pref
//            itself (a spec, about:config) still wins in the session and becomes
//            the choice at the next start (_wvPrefChoiceMigrate). Why: Gecko
//            does not save a user value equal to the default (Preferences.cpp
//            Pref::UserValueToStringForSaving), so a box ticked in v125 and
//            left on in the tabs layout was lost at a restart made there, and
//            v125 came back without it. The int's 0 and 1 never equal its -1:
//            always saved (the follow-up of 2026-12-06: the gap closed with no
//            second visible setting).
//
// Getters keep their names (call sites unchanged); each body is now
// `return this._wvPref("<key>")`. Enum / string prefs (ctrlClickSplit,
// windowTitleNameMode) and the derived answers (_wvMultiMainOn, the icon
// mode's delegates, _tagsColumnWidth) stay hand-written.

import { WV_PREF_OBSERVERS, WvPrefObserver } from "./prefs-observers";
import { URL_SCHEMES } from "./url";
import { wvScopePinPrefKeys } from "../lib/pane-scope-defaults";

declare const Zotero: any;
declare const Services: any;

export interface WvPrefRow {
    def: boolean;
    masters?: string[];
    strings?: boolean;
    win?: boolean;
    gate?: string[];
    alsoOn?: string[];
    devOnly?: boolean;
    betaOff?: boolean;
    layoutDef?: Record<string, boolean>;
    choice?: string;
}

/** The plugin's layout reader (bm-layouts.ts), for a `layoutDef` row. */
interface WvPtLayoutHost {
    _wvBmLayout?: () => { id: string };
}

/** A pre-release build: its version carries a suffix after a "-"
 *  ("1.3.0-dev.91", "1.3.0-peoplenet.1"). Not a release candidate ("1.3.8-rc.5"): it has the
 *  release's defaults, so a trial build shows what the release will be (MJT 2026-12-18). An
 *  unknown version is a release. */
export function wvIsPrerelease(version: any): boolean {
    if (typeof version !== "string" || /^\d+(\.\d+)*-rc\.\d+$/.test(version.trim())) return false;
    return version.includes("-");
}

/** A public beta ("1.3.0-beta.1"): the pre-release testers install. */
export function wvIsBeta(version: any): boolean {
    return typeof version === "string" && /-beta\.\d+$/.test(version.trim());
}

const URI = "_getEnableUriUtilities";

/** The six Settings-section switches of 1.3.x (Links and Relations, Relations,
 *  Sort and Filters, Bookmarks, Tabs and Windows, Extras). Since the G5 Settings
 *  (MJT 2026-12-09 17:52, "Ok for G5"; Q4 (a) 17:59) they are no longer read: each
 *  feature has its own switch, a group box in Settings ticks or unticks them all,
 *  and the migration (settings-migrate.ts) turned off the switches of every
 *  feature a section had off. Their prefs stay in place, unread, so a downgrade
 *  to 1.3.x finds the user's old state. Their getters answer true. */
export const WV_OLD_SECTION_KEYS = ["enableLinksAndRelations", "enableRelations", "enableFilters", "enableBookmarks",
    "enableTabsAndWindows", "enableVisualExtras"];

/** The pref keys each master getter stands for (for the Settings parity
 *  spec): a row's masters, translated, plus its `gate`, closed through the
 *  rows of those keys. A master that is a pref KEY (no leading "_") stands
 *  for itself. */
export const WV_MASTER_KEYS: Record<string, string[]> = {
    _getEnableLinksAndRelations: [],
    _getEnableVisualExtras: [],
    _getEnableBookmarks: [],
    _getEnableFilters: [],
    _getTabsAndWindowsMaster: [],
    _getEnableRelations: [],
    _getEnableUriUtilities: ["enableUriUtilities"],
    _getEnableReaderBookmarks: ["enableReaderBookmarks"],
    _getEnableLibraryBookmarks: ["enableLibraryBookmarks"],
    _getEnableItemsTreeFilter: ["enableItemsTreeFilter"],
    _getCompactTitleBar: ["compactTitleBar"],
    _wvMultiMainOn: ["newMainWindow"],
    // An older Zotero's answer, which prefs.html states; on a Zotero with its
    // own windows Settings re-gates the two rows under the master alone
    // (data-wv-native-gate, prefs/index.ts bindNativeWindows).
    _wvAdvSearchWindowsOn: ["newMainWindow"],
};

/** Keyed by the pref name under `extensions.zotero.weavero.`. */
export const WV_PREFS: Record<string, WvPrefRow> = {
    // ---- the old section switches (WV_OLD_SECTION_KEYS): registered, never read
    enableLinksAndRelations: { def: true },
    enableVisualExtras: { def: true },
    enableBookmarks: { def: true },
    enableFilters: { def: true },
    enableTabsAndWindows: { def: true, strings: true },

    // ---- the ten feature switches of the G5 Settings (2026-12-09): features a
    // section switch gated and that had no switch of their own. On by default; the
    // migration turns one off where its old section was off.
    commentLinks: { def: true },
    expandScroll: { def: true },
    hiddenCollections: { def: true },
    readerCtrlF: { def: true },
    outlineOptions: { def: true },
    titleLines: { def: true },
    itemsTreeColumns: { def: true },
    bookmarksLayouts: { def: true },
    windowIdentity: { def: true },
    tabsMenu: { def: true },

    // ---- Links and Relations: display mode and surfaces
    inlineLinks: { def: true },
    enableItemsList: { def: true, masters: ["commentLinks"] },
    enableRightPane: { def: true, masters: ["commentLinks"] },
    enableNotes: { def: true },
    // Each answers for itself, beside the editor's switch, as in 1.3.x (lib/settings-g5.ts WV_G5_OWN_SWITCHES).
    enableNotesPane: { def: true },
    enableNotesList: { def: true },
    enableReaderSidebar: { def: true, masters: ["commentLinks"] },
    enableReaderView: { def: true, masters: ["commentLinks"] },
    enableReaderViewIcons: { def: true },
    enableCommentMarkdown: { def: true, masters: ["commentLinks"] },
    // The shared link settings: the getter serves comments (commentLinks); notes
    // read the pref raw (note-editor.ts linkify, url.ts) under enableNotes (DEC-47).
    enableInlineUrls: { def: true, masters: ["commentLinks"], alsoOn: ["enableNotes"] },
    enableAppLinks: { def: false, masters: ["commentLinks"], alsoOn: ["enableNotes"] },
    // URI utilities, relations
    enableUriUtilities: { def: true },
    enableCopyItemLink: { def: true, masters: [URI] },
    enableCopyCollectionLink: { def: true, masters: [URI] },
    enableRelations: { def: true },
    enableAddRelatedMenu: { def: true },
    enableChainBadge: { def: true },
    enableOpenRelatedSubmenu: { def: true },
    enableLibrariesHighlight: { def: true },
    // Backlinks (issue #60): the item-pane section + the Has Backlinks chip.
    enableBacklinks: { def: true },
    // Links (2026-10-27): the item-pane section of outgoing references.
    enableLinks: { def: true },
    // The counts, filters and children's lists Weavero adds to Zotero's own
    // Tags and Related sections (pane-scope.ts _wvScopeOn; MJT 2026-11-03,
    // "users who don't like it can disable it"). Item Links and Backlinks
    // keep theirs: their sections' own switches.
    enableTagsRelatedScope: { def: true },
    // References in your library (refs.ts, branch refs, 2026-11-18): Zotero's
    // citation popup marks the references you have and opens them; on by
    // default on the branch (the release default is MJT's call). Its two
    // parts under it: marks beside the reference list's entries, and a
    // References section in the reader's item pane.
    enableReferences: { def: true },
    referencesBibliographyMarks: { def: true, gate: ["enableReferences"] },
    referencesSection: { def: true, gate: ["enableReferences"] },
    // The card on the mark beside an author's name (mark-card.ts, markcard361, MJT 2026-12-30); the names themselves come next.
    referencesAuthorCard: { def: true, gate: ["enableReferences"] },
    // Cited by (cited-by.ts, branch citedby, 2026-11-20): the item pane's
    // "Cited by" section -- the papers of your libraries whose reference lists
    // cite the item -- and the background index behind it. Part of References
    // (the same matcher and library index).
    referencesCitedBy: { def: true, gate: ["enableReferences"] },
    // The lists of a collection or several selected items (set-lists.ts, threelists142): from Cited by's index.
    referencesSetLists: { def: true, gate: ["referencesCitedBy"] },
    // The reference card's open buttons, each a tick (DEC-55, MJT 2026-12-17 13:22: "With options
    // in the settings to choose which of the 6 open options to show. All by default"; the sixth,
    // View in Library, is the library button, always there): refs.ts WV_REFS_CARD_ACT_PREFS.
    // No master and no gate: the card is also the Feeds card's (feeds-badge.ts _wvFdCardShow), which
    // hangs on enableFeeds alone: gated like References' other rows, the Feeds card would lose
    // its open buttons with References off (review of card138, F1, 2026-12-17). Settings never greys their row
    // (prefs.html wv-refs-card-buttons-block, data-wv-no-grey). Guard: refs-card-buttons.spec.js,
    // feeds.spec.js, prefs-gates.spec.js.
    referencesCardTab: { def: true },
    referencesCardSplit: { def: true },
    referencesCardWindow: { def: true },
    referencesCardExternal: { def: true },
    referencesCardOnline: { def: true },
    // Build Zotero's structure data for all PDFs (sdt-build.ts, citations M5; MJT
    // 2026-11-21: "The option should be off by default"). Settings turns it on only
    // after its warning (no native binding); Pause / Resume is the second pref.
    referencesBuildStructure: { def: false, gate: ["enableReferences"] },
    referencesBuildStructurePaused: { def: false, masters: ["referencesBuildStructure"], gate: ["enableReferences"] },
    // What the item pane's Tags, Related, Links and Backlinks sections show
    // in a new window and after a restart (pane-scope.ts _wvScopeFilterFor):
    // per level -- the item itself, its attachments, notes, annotations, and
    // Links' / Backlinks' internal links -- checked = shown. The header's
    // counts filter each window from there, as the items list's funnel does
    // (MJT 2026-10-30: "I should be able to decide in the settings what is
    // the default for new windows and after restart"). The defaults are the
    // header button's before dev.112: Tags, Related and Backlinks the item
    // itself only; Links its notes' and annotations'.
    "paneScope.tags.own": { def: true, masters: ["enableTagsRelatedScope"] },
    "paneScope.tags.att": { def: false, masters: ["enableTagsRelatedScope"] },
    "paneScope.tags.note": { def: false, masters: ["enableTagsRelatedScope"] },
    "paneScope.tags.ann": { def: false, masters: ["enableTagsRelatedScope"] },
    "paneScope.related.own": { def: true, masters: ["enableTagsRelatedScope"] },
    "paneScope.related.att": { def: false, masters: ["enableTagsRelatedScope"] },
    "paneScope.related.note": { def: false, masters: ["enableTagsRelatedScope"] },
    "paneScope.related.ann": { def: false, masters: ["enableTagsRelatedScope"] },
    "paneScope.links.note": { def: true, masters: ["enableLinks"] },
    "paneScope.links.ann": { def: true, masters: ["enableLinks"] },
    "paneScope.links.loop": { def: true, masters: ["enableLinks"] },
    // Shown by default (MJT 2026-10-30, "Always show broken links. The square
    // barred is too flashy to be the default"; hidden in dev.121-127).
    "paneScope.links.broken": { def: true, masters: ["enableLinks"] },
    "paneScope.backlinks.own": { def: true, masters: ["enableBacklinks"] },
    "paneScope.backlinks.att": { def: false, masters: ["enableBacklinks"] },
    "paneScope.backlinks.note": { def: false, masters: ["enableBacklinks"] },
    "paneScope.backlinks.ann": { def: false, masters: ["enableBacklinks"] },
    "paneScope.backlinks.loop": { def: true, masters: ["enableBacklinks"] },
    // Item Links' and Backlinks' two kinds of reference, Zotero links and
    // note citations: both checked or none, no filter; one alone, only those
    // (MJT 2026-11-02, "The new additions are missing from here").
    "paneScope.links.zlinks": { def: true, masters: ["enableLinks"] },
    "paneScope.links.citations": { def: true, masters: ["enableLinks"] },
    "paneScope.backlinks.zlinks": { def: true, masters: ["enableBacklinks"] },
    "paneScope.backlinks.citations": { def: true, masters: ["enableBacklinks"] },

    // ---- Extras (Visual extras)
    enableAnnotationAddedBy: { def: true },
    // Not under the badge: Zotero's Added By column and the filter take the colours too, as in 1.3.x.
    enableAddedByColors: { def: true },
    enableRelatedColumn: { def: true, masters: ["itemsTreeColumns"] },
    enableBacklinksColumn: { def: true, masters: ["itemsTreeColumns"] },
    enableLinksColumn: { def: true, masters: ["itemsTreeColumns"] },
    enableExtLinksColumn: { def: true, masters: ["itemsTreeColumns"] },
    enableOpenExternalViewer: { def: true },
    enablePluginsSearch: { def: true },
    enableAnnotationsCountColumn: { def: true, masters: ["itemsTreeColumns"] },
    selectedTabRing: { def: true },
    enableGroupLibraryGlyph: { def: true },
    collectionsStickyParents: { def: true },
    // Folders for saved searches, kept by Weavero (search-folders.ts, 2026-11-27): a
    // trial (MJT, "As a test to see if I will keep this solution later"), on in
    // pre-release builds only -- not in a public beta (betaOff, MJT 2026-11-28).
    collectionsSearchFolders: { def: true, devOnly: true, betaOff: true },
    collectionsSearchFoldersNames: { def: true, devOnly: true, betaOff: true, gate: ["collectionsSearchFolders"] },
    // The Connections window (connections-window.ts, connwin142, 2026-12-25), the Connections tab of a researcher's page
    // (people-map.ts, peoplemap150, 2026-12-26) and the Suggested tab (suggested.ts, 2026-12-26): trials until 1.4.0, on in its
    // betas; on by default in every build since (MJT 2026-12-31 06:32). Switched off in a beta, they stay off: Gecko keeps a value
    // that differs from the default. Guard: test/unit/beta-trials.unit.ts.
    connectionsWindow: { def: true },
    peopleMap: { def: true, gate: ["enablePeople"] },
    suggestedTab: { def: true },
    // Its button in the collections pane's toolbar (suggested-toolbar.ts): off from its own right-click, on again from the menu
    // of the row it is in.
    suggestedToolbarButton: { def: true, gate: ["suggestedTab"] },
    // The Library Overview tab (libover.ts, 2026-12-29): a first trial, on in development builds alone. Its line in Settings is there in
    // every version and says that it is a trial (MJT 2026-12-31 06:35).
    libraryOverview: { def: true, devOnly: true, betaOff: true },
    // The Abstract section's first four lines, then More (abstract-lines.ts, MJT 2026-12-25): on in pre-release builds,
    // off by default in a published version, a public beta included.
    abstractFourLines: { def: true, devOnly: true, betaOff: true },
    // Zotero's feeds as a third tab of the collections column, [Collections][Bookmarks][Feeds]
    // (feeds-tab.ts, work/feeds-tab-2026-12-05.md; a trial since 1.3.0-lefttabs.4). On by default,
    // in releases too: MJT 2026-12-06, "The option I have just ticked should be ticked as a
    // default setting in the coming release." Except in "As in v1.2.5" (v125), which keeps the
    // exact old look: there the Feeds tab stays off unless turned on by hand (MJT 2026-12-06,
    // "Ok for your recommendations"; the master's option A: the default follows the layout).
    // Off by default in the layout "Button and Section" since layout D (MJT 2026-12-07, DEC-21: D
    // the default there, the tabs "only as a Settings option"; Q5 (a): D only where row 1 is, the
    // other layouts unchanged); left-jumps.ts _wvLjMigrateOnce clears a hand-set true once (Q3 (a)).
    // `choice` (branch feedschoice): a tick or an untick in Settings is kept apart and stands in for
    // the layout's default in every layout and across restarts. _wvLjMigrateOnce runs in onStartup,
    // before init's _wvPrefChoiceMigrate, so its one-time clear still comes first.
    leftTabFeeds: { def: true, masters: ["bookmarksLayouts"], layoutDef: { v125: false, button: false }, choice: "leftTabFeedsChoice" },
    // Row 1 of layout D, the Bookmarks Toolbar (left-pins.ts), shown (MJT 2026-12-07, "It should also be possible to
    // hide the bookmarks toolbar. Then go back to the older design without row 1"; "Menu + Settings"): ONE setting for
    // every window. Off, the layout "Button and Section" is shown as "As in v1.2.5" (bm-layouts.ts _wvBmLayout).
    "bmToolbar.shown": { def: true, masters: ["_getEnableLibraryBookmarks", "bookmarksLayouts"] },
    // The funnel above the collections pane (coll-funnel.ts, MJT 2026-11-27): a trial until
    // 1.3.0, on by default in the release (MJT 2026-12-08, "Funnel on too").
    collectionsFunnel: { def: true },
    // Its default's Settings boxes, "Shown by default" (kept in step with the JSON
    // `collFunnelDefault` both ways, coll-funnel.ts _wvCfSetDefault / _wvCfSyncDefaultFromPrefs):
    // a section's box is greyed with its own trial too.
    collFunnelShowCollections: { def: true, gate: ["collectionsFunnel"] },
    collFunnelShowSearches: { def: true, gate: ["collectionsFunnel"] },
    collFunnelShowFeeds: { def: true, gate: ["collectionsFunnel"] },
    collFunnelShowSpecial: { def: true, gate: ["collectionsFunnel"] },
    collFunnelShowFolders: { def: true, gate: ["collectionsFunnel", "collectionsSearchFolders"] },
    collectionsPathTooltip: { def: true },
    collectionsIndentGuides: { def: true },
    collectionsPaneToggle: { def: true },
    readerLayoutMenu: { def: true },
    tagSelectorHandle: { def: true },
    paneDragNoCollapse: { def: true },
    enableTagsCountAuto: { def: true, masters: ["itemsTreeColumns"] },
    // Pinned section headers in the item pane (pane.ts, 2026-11-03).
    itemPaneStickyHeaders: { def: true },
    // The Group Libraries line folded in the collections pane (group-fold.ts,
    // MJT 2026-11-22): what a tree takes when it is built -- a new window, a
    // new library tab, a restart --, as Zotero's own open rows
    // (`sourceList.persist`, one pref for every window). Not a setting: the
    // twisty writes it; Extras switches the fold off.
    groupLibrariesCollapsed: { def: false },

    // ---- Bookmarks
    enableLibraryBookmarks: { def: true },
    enableReaderBookmarks: { def: true },
    autoHideEmptyReaderBookmarks: { def: false, masters: ["_getEnableReaderBookmarks"] },
    autoHideEmptyLibraryBookmarks: { def: false, masters: ["_getEnableLibraryBookmarks"] },
    // The Library scope tab lives in the reader Bookmarks tab (prefs.4).
    showLibraryBookmarksInReader: { def: true, masters: ["_getEnableReaderBookmarks"] },

    // ---- Filters (and the reader annotations pane they cascade into)
    enableItemsTreeFilter: { def: true },
    enableAnnSort: { def: true },
    enableReadStatusFilter: { def: true, masters: ["_getEnableItemsTreeFilter"] },
    enableSelectionTarget: { def: true },
    enableTabsLibraryFilter: { def: true, masters: ["tabsMenu"] },
    enableTabsFileTypeFilter: { def: true, masters: ["tabsMenu"] },
    // The reader annotations pane: one switch for all of it,
    // _wvAnnPaneEnabled -> Extras (prefs.4; Sort and Filters before).
    // The funnel above the reader has its own box beside the pane's
    // (MJT 2026-11-24, "separate settings options for each funnel").
    enableReaderAnnFilter: { def: true },
    enableAnnPaneFilter: { def: true },
    hideNativeAnnSelector: { def: false },
    annSelectorHidden: { def: false },
    annSelectorHandle: { def: true },
    // The pane's types: Settings filters the pane with the funnel off too (MJT
    // 2026-09-21), so no master (G5 gave them the pane funnel's; setg5k, 9 Dec).
    annListShowHighlight: { def: true },
    annListShowUnderline: { def: true },
    annListShowNote: { def: true },
    annListShowImage: { def: true },
    annListShowInk: { def: true },
    annListShowText: { def: true },

    // ---- Reader. The outline options and the undo arrows sit under
    // Settings -> Extras and are greyed with it, so Extras switches them
    // off too (prefs.4, MJT 2026-10-17; they ignored it before).
    enableOutlineTextHighlight: { def: true, masters: ["outlineOptions"] },
    outlinePageNumbers: { def: true, masters: ["outlineOptions"] },
    // Labels in the reader Bookmarks tab (prefs.4: greyed with it).
    bookmarkPageNumbers: { def: true, masters: ["_getEnableReaderBookmarks"] },
    readerOutlineTakeover: { def: true },
    // The switches in the reader's Appearance popup (reader-looks.ts): what Weavero draws on a
    // PDF's page, and the colours of the words that name a figure, a table or an equation.
    readerPageLayers: { def: true },
    readerPageColors: { def: true },
    // The previews that open under the pointer, Zotero's and Weavero's (the same popup).
    readerPagePreviews: { def: true },
    recolorAmLinks: { def: true },
    // A link preview tints the whole reference entry, lightly, in place of
    // Zotero's dark box on its first line (preview-highlight.ts; MJT
    // 2026-11-17). Off: Zotero's picture as it is.
    previewEntryHighlight: { def: true },

    // ---- Notes (2026-11-03): the outline beside every note editor and
    // the heading fold arrows. Settings -> Extras greys them; they live in
    // the editors Weavero wires only under Links and Relations -> Notes:
    // Editor, so that switch gates them too.
    noteOutline: { def: true, gate: ["enableNotes"] },
    noteFolding: { def: true, gate: ["enableNotes"] },
    // The citation entries of a note's menu (note-cite.ts, 2026-11-09).
    noteLinkCitations: { def: true, gate: ["enableNotes"] },

    // ---- Tabs and Windows
    compactTitleBar: { def: true, strings: true },
    compactTitleBarMain: { def: true, masters: ["_getCompactTitleBar"], strings: true },
    compactTitleBarReader: { def: true, masters: ["_getCompactTitleBar"], strings: true },
    compactTitleBarNote: { def: true, masters: ["_getCompactTitleBar"], strings: true },
    compactTitleBarPluginsManager: { def: true, masters: ["_getCompactTitleBar"], strings: true },
    noteOpenInDeckWindow: { def: true, strings: true, gate: ["compactTitleBarReader"] },
    newMainWindow: { def: true, strings: true },
    advSearchShortcutNewWindow: { def: true, masters: ["_wvAdvSearchWindowsOn"] },
    advSearchWindowHidePanes: { def: true, gate: ["newMainWindow"] },
    enableTabGroups: { def: true },
    // Split view: two tabs side by side (tab-split.ts; MJT 2026-11-10).
    enableSplitView: { def: true },
    windowTitleGlyphs: { def: false, masters: ["windowIdentity"] },
    windowIcons: { def: true, win: true, masters: ["windowIdentity"] },
    separateTaskbarButtons: { def: false, win: true, masters: ["windowIdentity"] },
    // Zotero's progress window (Find Full Text, Retrieve Metadata) as a normal window with
    // minimize and maximize, its Minimize button minimizing (progress-window.ts; MJT
    // 2026-11-26). Read at each open and each click: no observer.
    progressWindowButtons: { def: true },

    // ---- Feeds (feeds.ts, branch feeds, MJT 2026-11-22): relevance in Zotero's
    // Feeds -- the Relevance column and its sort, Why relevant, the in-library
    // mark and chip; the journals signal under it.
    enableFeeds: { def: true },
    feedsJournals: { def: true, gate: ["enableFeeds"] },
    // The other Relevance Features of the Feeds right-click (DEC-48 Q5 "S-E", page state SE1;
    // feeds48): the followed researchers, the user's own papers (This Is Me), the keyword alerts.
    // Off, the signal leaves the ranking; the lists stay as they are (lib/feeds-follow.ts wvFdRankView).
    feedsFollowed: { def: true, gate: ["enableFeeds"] },
    feedsOwnPapers: { def: true, gate: ["enableFeeds"] },
    feedsKeywords: { def: true, gate: ["enableFeeds"] },

    // ---- People (people.ts, branch people, MJT 2026-11-22: "Start, cards
    // first"): the person button on the item pane's author rows, their
    // right-click entries, the card, Add as Person, Refresh. In testing (MJT
    // 2026-11-25: "keep that people part in testing for a while before
    // releasing"); on by default in the release from 1.3.0 (MJT 2026-12-08, "W1: Researchers
    // on in 1.3.0": a beta tester's own "on" is not kept by Gecko, as it equals the beta's
    // default, so a release default of off would have switched it off for every tester).
    // Guard: test/people-gate.spec.js.
    enablePeople: { def: true },
    // The Researchers button in the collections pane's toolbar (people-toolbar.ts;
    // MJT 2026-11-27). Off from the button's own right-click (Hide Researchers
    // Button); Settings brings it back. Guard: test/people-toolbar-button.spec.js.
    peopleToolbarButton: { def: true, gate: ["enablePeople"] },
    // ---- Backups (backups.ts, branch backups, MJT 2026-11-22): the daily backup
    // and the one before each Weavero update. Back Up Now, Restore, Export and
    // Import work whatever it says.
    "backup.auto": { def: true },

    // ---- Updates (updates.ts, the beta channel, MJT 2026-12-09): "Get beta
    // versions" (off: releases only, through Zotero's own updater); and
    // Weavero's own checks at all (off in the test runner, whose config sets it).
    "updates.beta": { def: false },
    "updates.auto": { def: true },
    // Citing Papers' online part asks OpenAlex by itself once the section is in view (cited-by.ts
    // _wvCbOnlineAuto; citefmt140, MJT 2026-12-20 22:41 "use the full data"), with its row in Settings
    // under the section's own (netgate140, MJT 2026-12-22 18:29, "Automatic, with a visible switch").
    // The runner turns it off with a user value (zotero-plugin.config.ts), as updates.auto -- no
    // network in the suite; the specs that stub OpenAlex turn it on.
    citedByOnlineAuto: { def: true, gate: ["referencesCitedBy", "sources.openalex"] },
    // Settings > Literature > Data Sources (netset141, MJT 2026-12-23 06:35, "One list, all on"): one per service of
    // lib/net-sources.ts WV_NET_IDS; read by the one gate of every request, lib/net-gate.ts wvNetOn.
    "sources.openalex": { def: true },
    "sources.orcid": { def: true },
    "sources.hal": { def: true },
    "sources.zbmath": { def: true },
    "sources.thesesfr": { def: true },
    "sources.idref": { def: true },
    "sources.wikidata": { def: true },
    "sources.s2": { def: true },
    "sources.epmc": { def: true },
    "sources.inspire": { def: true },
    "sources.anr": { def: true },
    "sources.scholar": { def: true },
    "sources.ads": { def: true },

    // ---- registered here, read elsewhere (no `_get*` getter): the table is
    // also the one list of boolean DEFAULTS (_wvRegisterDefaultPrefs).
    enableZoteroLinks: { def: true, masters: ["commentLinks"], alsoOn: ["enableNotes"] },
    previewLinkZones: { def: true },
    enableAppLinksSkipConfirm: { def: false, gate: ["enableAppLinks"] },
    // file:// links to another computer: off = refused; on = each link asks
    // once (url.ts _wvOpenRemoteFileLink; MJT 2026-11-23). Under the file
    // scheme's own switch.
    remoteFileLinks: { def: false, gate: ["enableFileScheme"] },
    enableTabSessions: { def: true },
    // A session bookmark asks before it switches sessions (session-bookmarks.ts;
    // MJT Q1, 2026-12-06); the question's "Don't Ask Again" turns it off.
    sessionBookmarkConfirm: { def: true, gate: ["enableTabSessions"] },
    sessionAutoReopen: { def: true, gate: ["newMainWindow"] },
    sessionSortReverse: { def: false },
    readerItemPane: { def: true },
    // A pinned library tab shows its name beside its icon, as wide as the
    // name needs (tabs.ts `_wvSyncPinnedMirrors`; MJT 2026-11-21: Zotero 11's
    // icon-only pinned My Library tab was harder to find). Off: icon only.
    pinnedLibraryTabName: { def: true },
    // The split view's corner label on a side whose item pane is closed
    // (tab-split.ts; MJT 2026-11-12).
    splitViewFooter: { def: true, gate: ["enableSplitView"] },
    // A split made by "Open PDF in Split View" follows the library's selected
    // item from the start (tab-split-follow.ts; MJT 2026-11-14). Off: a split
    // follows only once its own menu says so.
    splitViewFollow: { def: false, gate: ["enableSplitView"] },
    readerUndoButtons: { def: true },
    enableDefaultChild: { def: true },
    defattSortFirstDefault: { def: true },
    defattSortFirstAuto: { def: true },
    defattMarkAuto: { def: true },
    // Merging duplicates: the most recently added item first, and the master item
    // (merge-order.ts, WV-TEMP-3884; MJT 2026-12-03). Off: Zotero's order, oldest
    // first. No master: it changes what a merge keeps, never a display.
    mergeNewestFirst: { def: true },
    filterBuildMode: { def: true },
    itemCountBreakdown: { def: true },
    // Its own switch (filter.ts reads only it); no tabsMenu gate since g5cf.5, when its
    // Settings block moved to Library -> Filters (MJT 2026-12-10 09:38).
    collapseAdvancedToQuickSearch: { def: true },
    annCardDateAdded: { def: false, gate: ["enableAnnSort"] },
    annCardDateModified: { def: false, gate: ["enableAnnSort"] },
};

// The optional URL schemes (url.ts's URL_SCHEMES): off by default, read by
// the link pattern only while App links is on (url.ts), so App links -- and
// through it Links and Relations -- gate them, as Settings greys them.
for (const d of URL_SCHEMES as any[]) WV_PREFS[d.pref] = { def: false, gate: ["enableAppLinks"] };

// The item pane sections' pinned toggles, a `paneScope.<kind>.pin.<cell>`
// under each default box (MJT 2026-11-02, "the settings could decide which
// toggle is pinned, as well as what is the default"): a cell checked here
// is drawn in its section's header on every item, at 0 too (pane-scope.ts
// _wvScopePinned); the cells the default row puts in a non-neutral state
// are pinned whatever these say. All off by default.
// Each kind under its own section's switch: Item Links and Backlinks kept their own scopes under
// Relations in 1.3.x; under "What a section lists" (Tags and Related only) a user who turned that
// off lost their defaults (setg5k triage, 9 Dec).
const WV_SCOPE_MASTER: Record<string, string> = { tags: "enableTagsRelatedScope", related: "enableTagsRelatedScope", links: "enableLinks", backlinks: "enableBacklinks" };
for (const k of wvScopePinPrefKeys()) WV_PREFS["paneScope." + k] = { def: false, masters: [WV_SCOPE_MASTER[k.split(".")[0]]] };

/** String and number defaults, registered beside the booleans. */
export const WV_PREF_VALUES: Record<string, string | number> = {
    // The day the Connections window was last opened, in days since 1970: its table is made at rest only for those who use it
    // (connections-window.ts _wvConnRest). 0: never.
    connectionsOpened: 0,
    // Ctrl/Cmd+click split orientation when no split is open yet.
    ctrlClickSplit: "horizontal",
    // Annotations-pane default filter (issue #43), JSON; "" = show everything.
    annPaneDefault: "",
    // The collections funnel's default (coll-funnel.ts), JSON as the panel's chips stood
    // ({kinds, libs, secs}: {inc, exc}); "" = the Settings boxes alone (everything shown).
    collFunnelDefault: "",
    // Window name in the title: "off" | "prefix" | "replace".
    windowTitleNameMode: "off",
    // Where a library bookmark leaves its collections-tree row (issue #45).
    bookmarkCollectionScroll: "top",
    // Reader outline text size (issue #47): "zotero" or a px size.
    outlineTextSize: "zotero",
    // What the Outline tab last showed: its mode, then the tiles of text and of graphical (lib/olv-views.ts
    // wvOlvModesParse), each "section", "section,figure", "-equation" (all but these) or "all".
    outlineView: "text|section|figure",
    // The size of the pictures in its graphical mode, per cent (lib/olv-views.ts WV_OLV_SIZES; Ctrl+scroll).
    outlineFigureSize: 100,
    // Outline keyboard shortcuts (issue #51): none bound by default.
    "outlineKey.selection": "",
    "outlineKey.pin": "",
    "outlineKey.anchorTop": "",
    "outlineKey.anchorBottom": "",
    // What the Connections window's menus were left at: view, size, distance, position (conn-view.ts).
    connectionsView: "matters cited ways linked",
    // Its legend, as it was left by hand: "open" | "folded"; "": folded in a narrow window alone (connections-legend.ts).
    connectionsLegend: "",
    // Saved-session list order: "created" | "name" | "lastUsed".
    sessionSort: "created",
    // Pinned parents in the collections tree: at most this many levels.
    collectionsStickyMax: 7,
    // Titles in the items list: "off" (Zotero's one line) | "fixed" | "adaptive".
    titleLinesMode: "off",
    // Lines of a title: 2 to 10 (title-lines.ts clamps a stored value).
    titleLinesCount: 2,
    // The long item-pane lists' sort, the one chosen last per section (list-filter.ts,
    // citations M4): "paper" or "<field>:<dir>" -- year, cited, title, author, added;
    // asc / desc -- as written since 1.2.1-lfsort.1; an older one-word value
    // ("newest", "oldest", "cited", "title", "author", "added") is read as what it
    // meant (lib/list-filter.ts wvLfSortParse). The defaults stay in that form.
    "listSort.references": "paper",
    "listSort.citedBy": "newest",
    // The same two lists in the Connections section, a few rows or whole: an order as above; or "mine",
    // the user's papers first, then the others, each newest first.
    "listSort.connReferences": "paper",
    "listSort.connCiting": "mine",
    // The item pane's links and papers (connections.ts; MJT 2026-12-24, "make this an options design
    // choice"): "one" section, Connections, the default since 1.4.0-beta.4 (MJT 2026-12-27), or
    // "four": this line alone makes the default. Under it, its folded lines, the kinds its
    // buttons show ("references,citing") or hide ("-links"), the side navigation's order(s) as one
    // section came, "taken" once it took a lock of the four, and once it took their folds (on Zotero 11
    // each window's own), the lines opened by hand since; the design chosen by hand, which another default does not change.
    "itemPaneConnections": "one",
    "itemPaneConnections.folded": "suggested",
    "itemPaneConnections.shown": "",
    "itemPaneConnections.order": "",
    "itemPaneConnections.locked": "",
    "itemPaneConnections.folds": "",
    "itemPaneConnections.opened": "",
    "itemPaneConnections.chosen": "",
    // The item-pane sections locked at the bottom, per view (pane-lock.ts; MJT
    // 2026-11-22, several since 1.2.1-panelock.2): a JSON list of pane ids --
    // Weavero's own sections by their bare id. The feeds start with Why
    // relevant (feeds.ts SEC_PANE_ID), the library and the readers with none.
    "paneLock.library": "[]",
    "paneLock.feed": "[\"weavero-feeds\"]",
    "paneLock.reader": "[]",
    // The locked sections' heights, by pane id (px), JSON; a section without
    // one takes pane-lock.ts PL_DEF_H.
    "paneLock.heights": "{}",
    // The daily backups kept, 1 to 60 (lib/backup.ts wvBkKeepDaily clamps a
    // stored value).
    "backup.keepDaily": 7,
    // The beta channel's state (updates.ts): the last check (ms as a string --
    // an integer pref is 32 bits; "" = never), its result ("ok" | "failed"),
    // the version Weavero last started as, so each update is announced once.
    // The manifest URLs, "" = the published ones on the `release` tag; a spec
    // points them at local files.
    "updates.lastCheck": "",
    "updates.lastResult": "",
    "updates.lastRun": "",
    "updates.betaUrl": "",
    "updates.releaseUrl": "",
    // The file:// links to another computer the user opened (remoteFileLinks
    // on), a JSON list of their keys, oldest first; "" = none.
    remoteFileLinksOpened: "",
    // The file:// links to a file on this computer the user opened after
    // Weavero's question (no system handler for file links, url.ts
    // _wvOpenLocalFileLink; 1.2.3), a JSON list of their paths; "" = none.
    localFileLinksOpened: "",
    // The app links of other libraries the user opened after Weavero's question
    // ("Open without confirmation dialog" on, url.ts _wvOpenAppLinkOnce), a JSON
    // list of their addresses' SHA-256, oldest first; "" = none.
    appLinksOpened: "",
    // The Researchers tab (people.ts, branch people3, MJT 2026-11-24): the list's
    // sort (lib/people-list.ts WV_PP_SORTS; unused since the table, people-table.ts,
    // sorts by its column titles), its view ("all" | "check" | "followed"), its
    // filters that are on (JSON, wvPpFiltersParse) -- the ones chosen last, a new
    // view starts from them --, the table's columns (JSON per column: width,
    // ordinal, sortDirection, and shown once the user showed or hid it;
    // people-table.ts wvPpColsParse; "{}" = the automatic rule, Name A to Z), and
    // how each place writes a name: "last" ("Last, First") or "first" ("First Last").
    "people.sort": "last",
    // The user's own OpenAlex and Semantic Scholar keys are not here: beside this branch (service-keys.ts _wvKeyPlaces).
    // What each service last said of its key, and when (keycheck140, lib/key-check.ts): the key's tag, never the key;
    // never in a backup.
    keyChecks: "{}",
    "people.show": "all",
    // The Researchers search's mode (rnotes140, lib/people-list.ts WV_PP_SEARCH_MODES): "all" -- every field and the
    // notes, the default as Zotero's quick search's is "fields" -- or "name"; one for every tab and window, as
    // Zotero's search.quicksearch-mode.
    "people.searchMode": "all",
    "people.filters": "{}",
    "people.columns": "{}",
    // Citing my work's sort (citing.ts; lib/citing.ts WV_CT_SORTS): "new", "old",
    // "seen" (first seen by Weavero), "title".
    "people.citingSort": "new",
    // The right pane's width and whether it is collapsed, whether the left
    // pane is (JSON {w, c, s}; lib/people-list.ts wvPpPaneParse; "{}" = 320 px,
    // both open).
    "people.pane": "{}",
    // The left pane's width in px (MJT 2026-12-20 22:02, "I need to be able to resize the left pane"; people-table.ts
    // _wvPeopleSideW): 0 = 250 px; each window keeps its own, this is the next one's.
    "people.sideW": 0,
    // A researcher's page (ppcols140, MJT 2026-12-20): the profile track's share of the width in per mille
    // (500 = two halves; people.ts PREF_SPLIT), and the Publications' item pane's width in px (0 = 340 px;
    // people-ipane.ts WV_PP_IPANE_PREF). Each its drag handle's. One value for every
    // page and window (test/people-split.spec.js).
    "people.split": 500,
    // The left column folded ("fold") or shown ("") (colfold140, MJT 2026-12-22 13:20): each window's own; this, the last
    // one chosen, for a window that has none yet (people.ts PREF_SPLIT_STATE; test/people-colfold.spec.js).
    "people.split.state": "",
    "people.ipaneW": 0,
    // The sections of that pane as the user folded them, "info:1,abstract:0" (paperinfo141; people-ipform.ts).
    "people.ipaneFolds": "",
    // The section of it every paper opens at, pinned as in Zotero's item pane ("": the top).
    "people.ipanePin": "",
    // The pane collapsed to its icons, as Zotero's own item pane can be: 1 (paperinfo141f, MJT 2026-12-23 21:47).
    "people.ipaneShut": 0,
    // The pane at the left of the academic family tree (ltpane140, MJT 2026-12-22 16:37; people-lt-pane.ts): "" open where
    // there is room, "open" or "fold" the last choice, for a window that has none yet; its width in px (0 = 260).
    "people.ltPane": "",
    "people.ltPaneW": 0,
    // The page's top / bottom split in the view mode (psplit140, MJT 2026-12-20 21:48): the Publications' share of
    // the height in per mille (500 = two halves; people.ts PREF_PSPLIT); its row handle's
    // (test/people-psplit.spec.js).
    "people.psplit": 500,
    // The Publications folded to their head ("fold") or given the page ("max"), "" the split (MJT 2026-12-20 22:20):
    // each window's own; this, the last one chosen, for a window that has none yet (people.ts PREF_PSPLIT_STATE).
    "people.psplit.state": "",
    // The Data Sources page's lower pane, About the Sources (dsfold142, MJT 2026-12-25 18:28): its height in px, and "fold" (its
    // head only) or "max" (all the page), as the line above (people-sources-page.ts PREF_H, PREF_STATE;
    // test/people-sources-page.spec.js).
    "people.dsplit": 236,
    "people.dsplit.state": "",
    // The page's cards folded to their heads (ipcolor140 cut 2, MJT 2026-12-22 08:06): a comma list of their keys
    // (people.ts PREF_CARDS_FOLDED), "" every card open; one value for every page and window
    // (test/people-page-fold.spec.js).
    "people.cards.folded": "",
    // "Why relevant" folded to its header line ("fold") or open (""; whyrel140, MJT 2026-12-22 16:53; feeds.ts PREF_WHY_FOLDED): one value
    // for every feed item and window (test/feeds-why.spec.js).
    "feedsWhyFolded": "",
    // The Publications table's columns (ppcols140 part 7; people-wtable.ts wvPpWtColsParse): JSON per column --
    // width, ordinal, sortDirection, shown; "{}" = every column, newest first.
    "people.workColumns": "{}",
    // The Grants table's, the same form (grantstab141; people-gtable.ts); "{}": as at first, by certainty, the newest first.
    "people.grantColumns": "{}",
    // The papers' of the Library Overview (libover-papers.ts), the same form without the sort, which is the page's own; "{}": all that has room.
    "libover.columns": "{}",
    "people.names.list": "last",
    "people.names.title": "last",
    "people.names.links": "last",
    "people.names.tree": "last",
    // TRIAL (MJT 2026-12-05, bookmarks-layouts plan): which bookmarks layout the collections pane
    // shows, in every window (bm-layouts.ts WV_BM_LAYOUT_IDS: "button" | "v125" | "tree", and
    // "tabs" | "dock" out of the menu; anything else reads as "button", the default since MJT
    // 2026-12-07, DEC-21). Every spec runs under the
    // default: those reading the collections toolbar or the tree's bottom rows without setting a
    // layout depend on it -- test/group-libraries-fold.spec.js, test/hidden-collections.spec.js,
    // test/collections-tree-aids.spec.js (named here so that test:pick runs them on a change).
    bookmarksLayout: "button",
    // The Feeds tab's choice made in Settings, whatever the layout: -1 none (the layout's
    // default), 0 off, 1 on (the leftTabFeeds row's `choice`).
    leftTabFeedsChoice: -1,
};

class _PrefsTableMixin {
    /** The table, for the specs. */
    _wvPrefsTable(): Record<string, WvPrefRow> { return WV_PREFS; }

    /** Every master pref KEY that switches `key`'s feature off: its row's
     *  masters (translated) and gate, closed through their own rows. A row
     *  with `alsoOn` gives one "any of" token ("commentLinks|enableNotes"):
     *  off only when all its switches are off. For test/prefs-gates.spec.js;
     *  [] for a key without a row. */
    _wvPrefGateKeys(key: string): string[] {
        const out = new Set<string>();
        const walk = (k: string) => {
            const row = WV_PREFS[k];
            if (!row) return;
            const direct: string[] = [];
            const mk: string[] = [];
            for (const m of row.masters || []) mk.push(...(WV_MASTER_KEYS[m] || (m.startsWith("_") ? ["?" + m] : [m])));
            // `alsoOn`: the masters and these switches as ONE "any of" token (DEC-47).
            if (row.alsoOn && row.alsoOn.length) direct.push([...new Set([...mk, ...row.alsoOn])].sort().join("|"));
            else direct.push(...mk);
            direct.push(...(row.gate || []));
            for (const d of direct) {
                if (out.has(d)) continue;
                out.add(d);
                walk(d);
            }
        };
        walk(key);
        return [...out].sort();
    }

    /** The pref observer's dispatch table, for the specs. */
    _wvPrefObservers(): WvPrefObserver[] { return WV_PREF_OBSERVERS; }

    /** Register every default the tables declare on Zotero's default
     *  branch. Per-pref guards: setBoolPref can throw NS_ERROR_UNEXPECTED (a
     *  name cleared earlier in the same session cannot be re-created until
     *  the pref service reloads), and one throw must not skip the rest
     *  (2026-08-24: one bad name left the string defaults unregistered).
     *  `version`: the defaults another build would register (the specs; see
     *  _wvPrefDefault). */
    _wvRegisterTableDefaults(version?: any) {
        const branch = Services.prefs.getDefaultBranch("extensions.zotero.weavero.");
        const note = (k: string, e: any) => Zotero.debug("[Weavero] default pref " + k + ": " + e);
        for (const k of Object.keys(WV_PREFS)) {
            // This build's registration takes the choice made in Settings (a `choice` row);
            // another build's (`version`, the specs) the table's default alone.
            try { branch.setBoolPref(k, version === undefined ? this._wvPrefBase(k) : this._wvPrefDefault(k, version)); } catch (e) { note(k, e); }
        }
        for (const k of Object.keys(WV_PREF_VALUES)) {
            const v = WV_PREF_VALUES[k];
            try {
                if (typeof v === "number") branch.setIntPref(k, v);
                else branch.setCharPref(k, v);
            } catch (e) { note(k, e); }
        }
    }

    /** A boolean pref's answer by its table row: platform, masters in
     *  order, then the stored value (unset = the row's default). An
     *  unknown key is a programming error and answers false. */
    _wvPref(key: string): boolean {
        const row = WV_PREFS[key];
        if (!row) { Zotero.debug("[Weavero] _wvPref: no table row for " + key); return false; }
        if (row.win && !Zotero.isWin) return false;
        // A master is a getter ("_get...") or a pref key, read through its own row.
        for (const m of row.masters || []) {
            if (!(m.startsWith("_") ? (this as any)[m]() : this._wvPref(m))) return false;
        }
        try {
            const v = Zotero.Prefs.get("weavero." + key);
            if (v === undefined) return this._wvPrefBase(key);
            if (row.strings && typeof v === "string") return v.toLowerCase() !== "false";
            return !!v;
        } catch (e) {
            return this._wvPrefBase(key);
        }
    }

    /** A `choice` row's stored choice: true / false, or undefined when none is made (the
     *  int unset or -1, or no `choice` on the row). */
    _wvPrefChoice(key: string): boolean | undefined {
        const row = WV_PREFS[key];
        if (!row || !row.choice) return undefined;
        try {
            const c = Zotero.Prefs.get("weavero." + row.choice);
            if (c === 0 || c === 1) return c === 1;
        }
        catch (e) { /* unreadable: no choice */ }
        return undefined;
    }

    /** What a pref answers while it has no user value: the choice made in Settings
     *  (a `choice` row), else the default (_wvPrefDefault, the layout's for a `layoutDef`
     *  row). The value registered on the default branch. */
    _wvPrefBase(key: string): boolean {
        const c = this._wvPrefChoice(key);
        return c !== undefined ? c : this._wvPrefDefault(key);
    }

    /** Settings' box of a `choice` row was ticked or unticked (prefs/index.ts
     *  bindPrefChoices): the choice stored, the default branch set to it, then the pref's
     *  own user value cleared, so the choice answers in every layout and after a restart.
     *  In that order: cleared first, the pref would read the old default for a moment and
     *  its observers would hear two changes. The pref keeps its default when cleared, so
     *  Gecko never drops the name (the NS_ERROR_UNEXPECTED of _wvRegisterTableDefaults). */
    _wvPrefChoiceSet(key: string, on: boolean) {
        const row = WV_PREFS[key];
        if (!row || !row.choice) return;
        try { Zotero.Prefs.set("weavero." + row.choice, on ? 1 : 0); }
        catch (e) { Zotero.debug("[Weavero] choice " + key + ": " + ((e as Error | null)?.message ?? "?")); return; }
        this._wvPrefLayoutDefaultsSync();
        try {
            if (Services.prefs.prefHasUserValue("extensions.zotero.weavero." + key)) Zotero.Prefs.clear("weavero." + key);
        }
        catch (e) { Zotero.debug("[Weavero] choice " + key + " clear: " + ((e as Error | null)?.message ?? "?")); }
    }

    /** At each start (init, after the defaults are registered): a user value of a `choice`
     *  row's pref -- set before the choice existed, or by a spec or about:config since --
     *  becomes the choice, then is cleared (it would otherwise keep winning, and be lost
     *  at a restart made where it equals the default). The keys moved, for the specs. */
    _wvPrefChoiceMigrate(): string[] {
        const moved: string[] = [];
        for (const k of Object.keys(WV_PREFS)) {
            const row = WV_PREFS[k];
            if (!row.choice) continue;
            try {
                if (!Services.prefs.prefHasUserValue("extensions.zotero.weavero." + k)) continue;
                const v = Zotero.Prefs.get("weavero." + k);
                const on = row.strings && typeof v === "string" ? v.toLowerCase() !== "false" : !!v;
                Zotero.Prefs.set("weavero." + row.choice, on ? 1 : 0);
                moved.push(k);
            }
            catch (e) { Zotero.debug("[Weavero] choice migrate " + k + ": " + ((e as Error | null)?.message ?? "?")); }
        }
        if (!moved.length) return moved;
        this._wvPrefLayoutDefaultsSync();
        for (const k of moved) {
            try { Zotero.Prefs.clear("weavero." + k); } catch (e) { Zotero.debug("[Weavero] choice migrate clear " + k + ": " + ((e as Error | null)?.message ?? "?")); }
        }
        return moved;
    }

    /** A boolean pref's default: the row's, or -- a `devOnly` row -- whether
     *  this build is a pre-release (the version onStartup gave). `version`
     *  stands in for another build's (test/people-gate.spec.js): the specs
     *  must not change `_version` itself, which is part of the wire tag
     *  (_wvWireTag). A spec that did, for a moment, let a collections-tree
     *  refresh in that moment re-wrap under another tag, and the search
     *  folders' twisty layer was dropped for good (dev.99 triage, 2026-11-27). */
    _wvPrefDefault(key: string, version?: any, layout?: string): boolean {
        const row = WV_PREFS[key];
        if (!row) return false;
        if (row.layoutDef) {
            // `layout` stands in for the layout shown (the specs); unset, the one shown now.
            let id = layout;
            if (id === undefined) {
                try {
                    const host = this as unknown as WvPtLayoutHost;
                    id = typeof host._wvBmLayout === "function" ? host._wvBmLayout().id : undefined;
                }
                catch (e) { id = undefined; }
            }
            if (id !== undefined && typeof row.layoutDef[id] === "boolean") return row.layoutDef[id];
        }
        if (!row.devOnly) return row.def;
        const v = version !== undefined ? version : (this as any)._version;
        return row.def && wvIsPrerelease(v) && !(row.betaOff && wvIsBeta(v));
    }

    /** The `layoutDef` rows' defaults registered again on Zotero's default branch, for the
     *  layout shown now. The ONE place that does it: bookmarks-pane.ts _wvBmpWatch's observer
     *  of bookmarksLayout and enableVisualExtras calls it before the layout is wired again, so
     *  every reader of the pref (`_wvPref`, Settings' checkbox) sees the new default. A value
     *  the user set stays (Gecko's SetDefaultValue leaves a user value alone, and notifies the
     *  pref's observers only when there is none). A `choice` row registers the choice made
     *  in Settings instead (_wvPrefBase); the same observer calls this when the choice
     *  changes (a reset or a restore of the settings), _wvPrefChoiceSet itself too. */
    _wvPrefLayoutDefaultsSync() {
        const branch = Services.prefs.getDefaultBranch("extensions.zotero.weavero.");
        for (const k of Object.keys(WV_PREFS)) {
            if (!WV_PREFS[k].layoutDef && !WV_PREFS[k].choice) continue;
            try { branch.setBoolPref(k, this._wvPrefBase(k)); } catch (e) { Zotero.debug("[Weavero] default pref " + k + ": " + ((e as Error | null)?.message ?? "?")); }
        }
    }

    /** wvIsPrerelease, for the specs. */
    _wvIsPrerelease(version: any): boolean { return wvIsPrerelease(version); }
}

const _prefsTableDescriptors = Object.getOwnPropertyDescriptors(_PrefsTableMixin.prototype);
delete (_prefsTableDescriptors as any).constructor;
export const prefsTableMethods = _prefsTableDescriptors;
