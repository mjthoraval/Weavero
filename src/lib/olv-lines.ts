// The figures, tables and equations as ONE LINE each in the outline's own list (modules/outline-lines.ts;
// branch figout, MJT 2026-12-27 09:34, "I would put only one line in the outline for each"), and what
// the list's search, drag and drop and arrow keys make of a list that holds more than its rows. Pure
// (test/unit/olv-lines.unit.ts).
//
// A line is never an entry: it is counted nowhere, and every index here is a row's or an entry's own.

/** What the search `q` (lower case) leaves of an outline: the entries whose title has it, those of
 *  `held` (a line that is found stands under them), and what holds either; `dimmed`: there for others
 *  only. By index: the entries themselves are never cut (a row's index is what an edit goes by). */
export function wvOlvSearch(entries: ReadonlyArray<{ title?: string | null; indentLevel?: number | null }>, q: string, held: ReadonlySet<number>): { q: string; visible: Set<number>; dimmed: Set<number> } {
    const visible = new Set<number>(), dimmed = new Set<number>(), above: number[] = [];
    const hit = entries.map((e) => String(e.title || "").toLowerCase().includes(q));
    entries.forEach((e, i) => {
        const level = Math.max(0, e.indentLevel || 0);
        above.length = level;
        above[level] = i;
        if (hit[i] || held.has(i)) for (const a of above) if (a !== undefined) visible.add(a);
    });
    for (const i of visible) if (!hit[i]) dimmed.add(i);
    return { q, visible, dimmed };
}

/** The entries to open for the lines under `under` (an entry's index each, -1 for none) to be seen: those
 *  that hold them, and what holds these. */
export function wvOlvToOpen(under: Iterable<number>, levels: readonly number[]): Set<number> {
    const out = new Set<number>();
    for (const s of under) {
        for (let i = s; i >= 0 && !out.has(i);) {
            out.add(i);
            const level = levels[i];
            do i--; while (i >= 0 && levels[i] >= level);
        }
    }
    return out;
}

/** Where a drop at the height `y` goes, among the outline's `rows` (their boxes and levels, top down):
 *  a row and -1 (before it), 0 (into it) or 1 (after all it holds), by Zotero's own sixths
 *  (components/utils.js getDragTargetOrient). Over a line, between two rows: before the row below when
 *  that one is deeper than the row above, else after the row above; never into one, and never the
 *  outline's end for want of a row. */
export function wvOlvDropAt(rows: ReadonlyArray<{ top: number; bottom: number; depth: number }>, y: number): { i: number; orient: -1 | 0 | 1 } {
    const n = rows.length;
    if (!n || y > rows[n - 1].bottom) return { i: n - 1, orient: 1 };
    if (y < rows[0].top) return { i: 0, orient: -1 };
    const i = rows.findIndex((r) => y >= r.top && y <= r.bottom);
    if (i < 0) {
        const next = rows.findIndex((r) => r.top > y);
        return rows[next].depth > rows[next - 1].depth ? { i: next, orient: -1 } : { i: next - 1, orient: 1 };
    }
    const r = rows[i], part = r.bottom > r.top ? (y - r.top) / (r.bottom - r.top) : 0.5;
    return { i, orient: part <= 0.166 ? -1 : part <= 0.833 ? 0 : 1 };
}

/** The line drawn for a drop before (`orient` < 0) or after the row `i`: the row it is drawn before
 *  (-1: at the end), and its level -- `want`, the pointer's, no shallower than the row below and one
 *  deeper than the row above at most; the row's own without it. */
export function wvOlvDropLine(depths: readonly number[], i: number, orient: number, want: number | null): { before: number; depth: number } {
    let next = i;
    if (orient > 0) do next++; while (next < depths.length && depths[next] > depths[i]);
    const low = next < depths.length ? depths[next] : 0, high = Math.max(low, (next ? depths[next - 1] : -1) + 1);
    return { before: next < depths.length ? next : -1, depth: want === null ? depths[i] : Math.max(low, Math.min(want, high)) };
}

/** Where a key goes from the place `at` (-1: none yet) of `n` rows and lines; -1: no such key. */
export function wvOlvWalk(n: number, at: number, key: string): number {
    if (key === "ArrowDown") return Math.min(at + 1, n - 1);
    if (key === "ArrowUp") return at < 0 ? n - 1 : Math.max(at - 1, 0);
    return key === "Home" ? 0 : key === "End" ? n - 1 : -1;
}
