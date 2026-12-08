// The automatic default attachment's order (pane.ts
// `_wvBestAttachmentHeuristicSync`): pure helpers, no Zotero
// (test/unit/best-attachment.unit.ts).
//
// Zotero's own rule is getBestAttachments (xpcom/data/item.js): file
// attachments, "ORDER BY contentType='application/pdf' DESC, value=? DESC,
// dateAdded ASC" -- PDFs first, then the one whose URL is the parent's, then
// the oldest.
//
// Date Added counts whole seconds, so two files added together tie on all
// three, and SQL leaves a tie unordered. The last key is the item id, lower
// first: without it the winner was whichever came first in the list handed
// in, and Weavero's getAttachments hoist (attachments.ts) puts the user's
// default first -- the default then became the automatic choice as well, and
// the item pane's ▷ went (gate m119f123, 2026-12-05). The lower id is most
// likely what SQLite hands Zotero's own query on a tie (its parentItemID
// index keeps one parent's rows in rowid order): not measured, and no
// guarantee of Zotero's.

export interface WvBestAttCand {
    id: number;
    isPDF: number;
    urlMatch: number;
    dateAdded: string;
}

/** Sort comparator: the best candidate first. */
export function wvBestAttachmentOrder(x: WvBestAttCand, y: WvBestAttCand): number {
    if (x.isPDF !== y.isPDF) return y.isPDF - x.isPDF;
    if (x.urlMatch !== y.urlMatch) return y.urlMatch - x.urlMatch;
    if (x.dateAdded < y.dateAdded) return -1;
    if (x.dateAdded > y.dateAdded) return 1;
    return x.id - y.id;
}

/** The best of `cands`, or null when there is none. `cands` is not touched. */
export function wvBestAttachmentPick<T extends WvBestAttCand>(cands: readonly T[]): T | null {
    if (!cands.length) return null;
    return cands.slice().sort(wvBestAttachmentOrder)[0];
}
