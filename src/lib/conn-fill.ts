// How many rows each list of the Connections section shows when the section is locked (MJT 2026-12-27 14:14, "Adjust so that it
// takes the full height when locked"): the room under the usual rows is shared between the lists that are open, by the rows' own
// heights, one to three lines each. No DOM here: modules/connections-fill.ts measures.

export interface WvConnFillList {
    /** The rows it shows whatever the room, and their height (px). */
    base: number; used: number;
    /** The rows it can show. */
    total: number;
    /** The height of its "Show All", which goes with the last of them; 0: it stays, or there is none. */
    tail: number;
    /** The height of row `i`: asked for only when that row is next, so that no more rows are drawn than are shown, and one. */
    height: (i: number) => number;
}

/** The rows of each of the `lists`; `room`: the px left under all of them with their first `base` ones. The list that takes the
 *  least height so far has the next row; one whose next row does not fit, or that has no more, leaves the rest to the others. */
export function wvConnFill(room: number, lists: WvConnFillList[]): number[] {
    const n = lists.map((l) => Math.min(l.base, l.total)), used = lists.map((l) => l.used), open = new Set(lists.map((_l, i) => i).filter((i) => n[i] < lists[i].total));
    let left = Number.isFinite(room) ? room : 0;
    while (open.size) {
        // 0.01: a row that fits exactly does, whatever the fractions add up to.
        const i = Array.from(open).reduce((a, b) => (used[b] < used[a] ? b : a)), l = lists[i], last = n[i] + 1 === l.total;
        // With nothing left, the last row can still take the place of "Show All".
        const h = left > 0 || (last && left + l.tail > 0) ? l.height(n[i]) : 0, cost = h - (last ? l.tail : 0);
        if (!(h > 0) || cost > left + 0.01) { open.delete(i); continue; }
        n[i]++;
        used[i] += h;
        left -= cost;
        if (last) open.delete(i);
        // Shorter than the "Show All" it took the place of: there may be room again.
        if (cost < 0) lists.forEach((x, k) => { if (n[k] < x.total) open.add(k); });
    }
    return n;
}
