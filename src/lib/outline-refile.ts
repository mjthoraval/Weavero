// The level of an outline entry whose place in the document was edited (Edit Position, its pin dragged, a new target): the
// entry is filed again in reading order, with what is under it. It is not a new entry: it has a level, its user's or the PDF's.

/** The level for an entry of level `own` put back with `above` and `below` it (their levels; null: none there). At the place it
 *  had (`same`), its own, whatever is around. Moved, its own as far as the outline allows: at most one deeper than the entry
 *  above, and never less than the one below, which would leave its parent for the entry moved. */
export function wvOlRefileLevel(own: number, above: number | null, below: number | null, same: boolean): number {
    if (same) return own;
    return Math.max(Math.min(own, above === null ? 0 : above + 1), below || 0);
}

/** A place for the reading order. A PDF position that only names a page (`anchor`: its top, or its "bottom") stands above or below
 *  all that is on it; any other, a web page's selector too, which has no page, is given back as it is. */
export function wvOlPlaced<T extends { pageIndex?: number; rects?: number[][]; anchor?: string } | null | undefined>(pos: T): T | { pageIndex: number; rects: number[][] } {
    if (!pos || (pos.rects && pos.rects.length) || !Number.isInteger(pos.pageIndex)) return pos;
    const y = pos.anchor === "bottom" ? 0 : 100000;
    return { pageIndex: pos.pageIndex as number, rects: [[0, y, 0, y]] };
}
