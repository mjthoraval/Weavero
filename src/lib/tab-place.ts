// Which of several tabs that show the same: library tabs (Zotero 11), copies of a document. A record that outlives the
// restart names a tab by what it shows (tab-split.ts descOf); its place among its like, in the order of the strip, tells
// them apart. Guard: test/split-restart-copies.spec.js.
// Known, small: with another split that holds a PINNED copy of the same document, that pin is given back at the quit, the
// copies change places, and a place recorded before names the wrong one.

type Tab = { id: string };

/** The tab of document `itemID` that came after `had` was read: a copy that was there before is not the one moved here.
 *  `late`: none is coming any more, so the document's own tab there was shown instead of a new one. */
export function wvTabCame<T extends Tab & { data?: { itemID?: number } | null }>(tabs: readonly T[], had: ReadonlySet<string>, itemID: number, late: boolean): T | null {
    const of = tabs.filter((t) => !!t && !!t.data && t.data.itemID === itemID);
    return of.find((t) => !had.has(t.id)) || (late && of[0]) || null;
}

/** The place of tab `id` among the tabs that are `like` it; undefined for the only one, which needs none. */
export function wvTabPlace<T extends Tab>(tabs: readonly T[], id: unknown, like: (t: T) => boolean): number | undefined {
    const alike = tabs.filter(like), k = alike.findIndex((t) => t.id === id);
    return alike.length > 1 && k >= 0 ? k : undefined;
}

/** The tab at the recorded place `k`; null when the record names none (one of 1.3.16 and before) or fewer
 *  are there: its reader then takes the first, as it always did. */
export function wvTabAtPlace<T extends Tab>(tabs: readonly T[], k: unknown, like: (t: T) => boolean): T | null {
    return typeof k === "number" && k >= 0 ? tabs.filter(like)[k] || null : null;
}
