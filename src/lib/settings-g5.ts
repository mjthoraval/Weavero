// The G5 Settings (MJT 2026-12-09 17:52, "Ok for G5"; migration Q4 (a), 17:59):
// the six section switches of 1.3.x are no longer read, each feature answers to
// its own switch, and Settings' five group boxes tick or untick their features'
// switches together (Zotero's aggregate checkbox). Pure data and logic, no
// Zotero: the migration's plan (modules/settings-migrate.ts runs it).
//
// THE MIGRATION, once per profile: for each old section the user had OFF, every
// feature switch it gated is written off, so each feature answers as it did
// under 1.3.x. Values (modes, sizes, lists) are never written; the old section
// prefs stay in place, unread, so a downgrade finds the user's 1.3.x state.
// Derived from the prefs table's masters and gates and from the feature registry
// (features.ts) on 2026-12-09; test/unit/settings-g5.unit.ts holds the lists
// against the registry.

/** Each old section switch, and the feature switches it gated. */
export const WV_G5_SECTION_SWITCHES: Record<string, string[]> = {
    enableLinksAndRelations: ["commentLinks", "enableAppLinks", "enableNotes", "enableNotesList", "enableNotesPane", "enableReaderViewIcons",
        "enableUriUtilities"],
    enableRelations: ["enableAddRelatedMenu", "enableBacklinks", "enableChainBadge", "enableLibrariesHighlight",
        "enableLinks", "enableOpenRelatedSubmenu", "enableReferences", "enableTagsRelatedScope",
        "referencesBibliographyMarks", "referencesBuildStructure", "referencesCitedBy", "referencesSection"],
    // The tabs menu's two filters, not the tabs menu: 1.3.x gated only those under Sort
    // and Filters (prefs-table rows enableTabsLibraryFilter / enableTabsFileTypeFilter,
    // master Filters); the menu itself, File's New Tab / New Reader Window and the
    // Ctrl+T picker answered to Tabs and Windows alone, and now read `tabsMenu`.
    // Writing `tabsMenu` here took all of them from a profile with Sort and Filters
    // off and Tabs and Windows on (pre-merge review of g5cf-m, 2026-12-11).
    enableFilters: ["collapseAdvancedToQuickSearch", "enableAnnSort", "enableItemsTreeFilter",
        "enableSelectionTarget", "enableTabsFileTypeFilter", "enableTabsLibraryFilter", "itemCountBreakdown"],
    enableBookmarks: ["enableLibraryBookmarks", "enableReaderBookmarks"],
    // pinnedLibraryTabName: an option of an always-on feature (pinned tabs) that the
    // section gated; written off too, as K1 classified it.
    // advSearch*: on a Zotero with its own windows (11) the Advanced Search window's two
    // settings answered to this section alone (index.ts _wvAdvSearchWindowsOn), not to
    // newMainWindow; written off too, or they came back on there (settings-g5-migrate.spec.js,
    // setg5d on Zotero 11, 2026-12-09).
    enableTabsAndWindows: ["advSearchShortcutNewWindow", "advSearchWindowHidePanes", "compactTitleBar",
        "enableSplitView", "enableTabGroups", "enableTabSessions", "newMainWindow", "pinnedLibraryTabName",
        "progressWindowButtons", "readerItemPane", "tabsMenu", "windowIdentity"],
    // readerUndoButtons: the same, for Undo and redo.
    enableVisualExtras: ["annSelectorHandle", "bookmarksLayouts", "collectionsFunnel", "collectionsIndentGuides",
        "collectionsPaneToggle", "collectionsPathTooltip", "collectionsSearchFolders", "collectionsStickyParents",
        "enableAddedByColors", "enableAnnPaneFilter", "enableAnnotationAddedBy", "enableGroupLibraryGlyph", "enableOpenExternalViewer",
        "enableOutlineTextHighlight", "enablePluginsSearch", "enableReaderAnnFilter", "expandScroll",
        "hiddenCollections", "itemPaneStickyHeaders", "itemsTreeColumns", "noteFolding", "noteLinkCitations",
        "noteOutline", "outlineOptions", "paneDragNoCollapse", "previewEntryHighlight", "readerCtrlF",
        "readerLayoutMenu", "readerUndoButtons", "selectedTabRing", "tagSelectorHandle", "titleLines"],
};

/** Each old section switch, and the prefs whose USER VALUE the migration clears where
 *  that section was off: settings the section made inert in 1.3.x that no feature switch
 *  of G5 covers. The annotations pane's filtering (reader-panels.ts _wvAnnPaneEnabled)
 *  ran only under Extras, and since G5 it always runs: the six type boxes and the
 *  funnel's saved default filter, inert while Extras was off, would start hiding
 *  annotations (pre-merge review of g5cf-m, 2026-12-11). Cleared, they take their
 *  defaults (every type shown, no default filter): what the pane showed under 1.3.x.
 *  The values are in the saved copy the migration writes first. */
export const WV_G5_SECTION_RESET: Record<string, string[]> = {
    enableVisualExtras: ["annListShowHighlight", "annListShowImage", "annListShowInk", "annListShowNote",
        "annListShowText", "annListShowUnderline", "annPaneDefault"],
};

/** The ten switches the G5 Settings added (features a section gated without a
 *  switch of their own), with their feature ids. */
export const WV_G5_NEW_SWITCHES: Record<string, string> = {
    commentLinks: "comment-links",
    expandScroll: "expand-scroll",
    hiddenCollections: "hidden-collections",
    readerCtrlF: "reader-ctrl-f",
    outlineOptions: "outline-options",
    titleLines: "title-lines",
    itemsTreeColumns: "items-tree-columns",
    bookmarksLayouts: "bookmarks-layouts",
    windowIdentity: "window-identity",
    tabsMenu: "tabs-menu",
};

/** The pref that records the migration as done (true once run). Never saved in a
 *  backup and never restored (lib/backup.ts wvBkPrefExcluded, /Migrated$/): it
 *  describes this profile, not a set of settings. */
export const WV_G5_MIGRATED_PREF = "settingsG5Migrated";

/** The mark a set of settings carries once it is in the G5 shape: saved in Settings'
 *  copies AND in backups, kept by Reset and Restore (prefs-reset.ts WV_PR_KEEP_STATE).
 *  Restored settings without it come from before the G5 Settings, so the migration
 *  runs again on them (master 18:38: "Reset All Settings, Restore and the backups'
 *  import rerun the migration"). */
export const WV_G5_MARK_PREF = "settingsG5";

/** The sections that were off when the migration last ran on these settings (wvG5MigrationPlan's
 *  `sections`, comma-joined; "" for none), written with the mark, saved and kept as it is. A record
 *  only, read by nothing yet: a section off now and not named here was turned off in 1.3.x after a
 *  downgrade, which a later version may then settle (upgrade review 2026-12-23, 4b and 4c). Unset:
 *  not known (migrated before this record existed), not "none". */
export const WV_G5_SECTIONS_PREF = "settingsG5SectionsOff";

/** The switches that builds before 1.4.0-beta.1 (1.4.0-setg5.1 to dev.287) read only under another one, by
 *  that one. 1.3.x never did: a profile with the note editor's switch off and the notes pane's on lost the pane at
 *  the update (review 2026-12-23), so each answers for itself again. */
export const WV_G5_OWN_SWITCHES: Record<string, string[]> = {
    enableNotes: ["enableNotesList", "enableNotesPane"],
    enableAnnotationAddedBy: ["enableAddedByColors"],
};

/** The mark that settings in the G5 shape were made with those switches answering for themselves; saved and kept with
 *  WV_G5_MARK_PREF. Without it, in the G5 shape, they come from such a build: wvG5OwnPlan runs on them, once. */
export const WV_G5_OWN_PREF = "settingsG5Own";

/** The switches to write off in settings of such a build: those under a switch that is off, which they followed there,
 *  so nothing off comes on. `read`: a stored value, undefined when unset. */
export function wvG5OwnPlan(read: (key: string) => unknown): string[] {
    const off = (k: string) => { const v = read(k); return v !== undefined && v !== null && !v; };
    return Object.keys(WV_G5_OWN_SWITCHES).filter(off).flatMap((k) => WV_G5_OWN_SWITCHES[k]).filter((k) => !off(k));
}

/** Set once Literature's two newer switches were looked at (wvLitTwoPlan): this profile's, in no backup (/Migrated$/). */
export const WV_LIT_TWO_PREF = "literatureTwoMigrated";
/** Literature's switches before the Connections window and the Suggested tab were on by default, and these two. */
export const WV_LIT_OLDER: readonly string[] = ["enableReferences", "referencesBibliographyMarks", "referencesSection", "referencesCitedBy", "enableFeeds", "enablePeople"];
export const WV_LIT_TWO: readonly string[] = ["connectionsWindow", "suggestedTab"];

/** At the first start with the two on by default: who has all the older ones off wants nothing of Literature, and the two start off with
 *  them. `off`: those to write off, never one with a value of the user's own. `mem`: what Settings' boxes remember (prefs/index.ts
 *  wvAggSwitch), with the two added where Literature's box was unticked, or ticking it would leave them off; null: as it is. */
export function wvLitTwoPlan(read: (key: string) => unknown): { off: string[]; mem: string | null } {
    const isOff = (k: string) => { const v = read(k); return v !== undefined && v !== null && (!v || v === "false"); };
    const off = WV_LIT_OLDER.every(isOff) ? WV_LIT_TWO.filter((k) => read(k) === undefined) : [];
    const kept = read("_g5AggOn");
    if (!off.length || typeof kept !== "string") return { off, mem: null };
    try {
        const m = JSON.parse(kept) as Record<string, unknown>, was = m["g5-literature"];
        return { off, mem: Array.isArray(was) ? JSON.stringify({ ...m, "g5-literature": [...was, ...off], "g11-connections": off }) : null };
    }
    // Unreadable: the box has no memory then, and ticks on what is on by default, the two among them.
    catch (e) { return { off, mem: null }; }
}

/** Whether restored settings `saved` (a copy's or a backup's prefs, branch-relative
 *  keys) are from before the G5 Settings: neither the mark nor, in a Settings copy
 *  saved by 1.4.0-setg5.1, the flag. Such settings hold the 1.3.x section switches as
 *  the user had them, and none of the feature switches the migration wrote; settings
 *  in the G5 shape may hold old section switches too (kept, unread), and must not be
 *  migrated again: that would turn off a switch the user turned back on. */
export function wvG5SavedIsPreG5(saved: Record<string, unknown> | null | undefined): boolean {
    const s = saved && typeof saved === "object" ? saved : {};
    return s[WV_G5_MARK_PREF] !== true && s[WV_G5_MIGRATED_PREF] !== true;
}

/** The section rows 1.3.x read as strings too (prefs-table.ts `strings`). */
const G5_STRING_SECTIONS = ["enableTabsAndWindows"];

/** A section switch's stored value read as 1.3.x read it (test/prefs-getters.spec.js's
 *  recording on that code): unset = on; the Tabs and Windows row took the text
 *  "false" as off and any other text as on; the other rows any truthy value as on. */
export function wvG5SectionOn(v: unknown, key?: string): boolean {
    if (v === undefined || v === null) return true;
    if (typeof v === "string" && key && G5_STRING_SECTIONS.includes(key)) return v !== "false";
    return !!v;
}

/** The feature switches to write off: `read(key)` gives a section's stored value
 *  (undefined when unset). Relations sat under Links and Relations in 1.3.x (its
 *  row's master), so Links and Relations off turns Relations' features off too.
 *  `reset`: the prefs whose user value is cleared (WV_G5_SECTION_RESET), only those
 *  that hold one. */
export function wvG5MigrationPlan(read: (key: string) => unknown): { off: string[]; reset: string[]; sections: string[] } {
    const sections = Object.keys(WV_G5_SECTION_SWITCHES).filter((k) => !wvG5SectionOn(read(k), k));
    if (sections.includes("enableLinksAndRelations") && !sections.includes("enableRelations")) sections.push("enableRelations");
    const off = new Set<string>();
    const reset = new Set<string>();
    for (const s of sections) {
        for (const k of WV_G5_SECTION_SWITCHES[s]) off.add(k);
        for (const k of WV_G5_SECTION_RESET[s] || []) if (read(k) !== undefined) reset.add(k);
    }
    return { off: [...off].sort(), reset: [...reset].sort(), sections: sections.sort() };
}
