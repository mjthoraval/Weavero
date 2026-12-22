// The rows of a library no longer in Zotero, found before Zotero draws them (T6 gfrace,
// 2026-12-20). Pure: no Zotero, no DOM; group-fold.ts's `_refreshRowMap` class layer reads the
// rows and asks Zotero.Libraries.
//
// A collections-tree refresh reads Zotero.Groups.getAll() / Zotero.Feeds.getAll() while it builds
// its rows and awaits each library's step (collectionTree.jsx refresh, _expandRow); an erase landing
// in those awaits leaves the erased library's rows in what the refresh assigns, and drawing them
// reads the erased library (library.js's Proxy: "Library (N) has been disabled") -> the refresh's
// catch -> Zotero.crash(). The rows dropped are the ones Zotero's own notify drops for a deleted
// group or feed (collectionTree.jsx notify, `delete`: the library's row and every following row of
// a deeper level; with the last feed gone, the Feeds row and the separator before it).

/** What the scan needs of one row. */
export interface WvDeadRowsRow {
    /** CollectionTreeRow.type ("library", "group", "feed", "feeds", "separator", ...). */
    type: string;
    level: number;
    /** The row's library for a "group" or "feed" row, else null. */
    libraryID: number | null;
}

/** The indexes to drop, ascending; [] when no group or feed row names a library `alive` refuses
 *  (the common case: one pass, no other work). `haveFeeds`: Zotero.Feeds.haveFeeds() now. */
export function wvDeadLibraryRows(rows: ReadonlyArray<WvDeadRowsRow>, alive: (libraryID: number) => boolean, haveFeeds: boolean): number[] {
    let out: number[] | null = null;
    let feedDropped = false;
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (!r || (r.type !== "group" && r.type !== "feed") || r.libraryID === null || alive(r.libraryID)) continue;
        if (!out) out = [];
        if (r.type === "feed") feedDropped = true;
        out.push(i);
        let j = i + 1;
        while (j < rows.length && rows[j] && rows[j].level > r.level) out.push(j++);
        i = j - 1;
    }
    if (!out) return [];
    if (feedDropped && !haveFeeds) {
        const f = rows.findIndex((r) => !!r && r.type === "feeds");
        if (f >= 0) {
            out.push(f);
            if (f > 0 && rows[f - 1] && rows[f - 1].type === "separator") out.push(f - 1);
        }
    }
    return Array.from(new Set(out)).sort((a, b) => a - b);
}
