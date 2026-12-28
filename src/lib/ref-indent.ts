// The rest of a reference, told by the list's hanging indent (cause 35/45, 2026-12-27): each reference starts at the
// column's edge and its other lines stand further in, so that a row whose first line stands with those other lines is
// the end of the row before it, whatever its words are ("Elm, A. 2009. Rain on wool. A comparison." | "Oakville: Pine.").
// Zotero had cut 21 references of 11 papers there, after a full stop inside them or at a column's end.
// Pure: no Zotero, no DOM (test/unit/ref-indent.unit.ts).

/** Two left edges this near (points) are one. */
const SAME_EDGE = 1.5;
/** The least a hanging indent stands in (points). */
const HANG_MIN = 4;
/** So many rows of several lines, and this share of them hanging, before a list is thought set so. */
const HANG_ROWS = 4;
const HANG_SHARE = 0.75;
/** More rows than this share at the indent: they are entries under something else (works under their author's name). */
const REST_SHARE = 0.25;

const same = (a: number, b: number): boolean => Math.abs(a - b) <= SAME_EDGE;

/** Which rows of a list start where its other lines stand. `rows`: the lines of each row, [page, left edge, height
 *  from the page's foot], top to bottom; empty when they are not known. */
export function wvRowsAtIndent(rows: ReadonlyArray<ReadonlyArray<readonly number[]>>): boolean[] {
    const none = rows.map(() => false);
    // The first two lines of each row that has them one below the other: the edge of its start, and of its other lines.
    const pairs = new Map<number, Array<[number, number]>>(), steps: number[] = [];
    const put = (page: number, start: number, rest: number) => { const at = pairs.get(page); if (at) at.push([start, rest]); else pairs.set(page, [[start, rest]]); };
    const below = (r: ReadonlyArray<readonly number[]>): boolean => r.length > 1 && r[0][0] === r[1][0] && r[1][2] < r[0][2];
    let many = 0;
    for (const r of rows) {
        if (!below(r)) continue;
        many++;
        if (r[1][1] - r[0][1] < HANG_MIN) continue;
        steps.push(r[1][1] - r[0][1]);
        put(r[0][0], r[0][1], r[1][1]);
    }
    if (steps.length < HANG_ROWS || steps.length < HANG_SHARE * many) return none;
    // A row of one line tells the start of its column too, unless another stands an indent before it.
    const step = steps.sort((x, y) => x - y)[steps.length >> 1];
    const wide = new Map([...pairs].map(([p, at]) => [p, at.slice()]));
    // The left edges of each page's rows, each once: a book has thousands of rows, a page a few edges.
    const edges = new Map<number, Set<number>>();
    for (const [first] of rows) if (first) { const at = edges.get(first[0]); if (at) at.add(first[1]); else edges.set(first[0], new Set([first[1]])); }
    for (const r of rows) {
        if (r.length !== 1 || (wide.get(r[0][0]) || []).some((p) => same(p[1], r[0][1]))) continue;
        if (![...edges.get(r[0][0])!].some((x) => same(x, r[0][1] - step))) put(r[0][0], r[0][1], r[0][1] + step);
    }
    const out = rows.map((r, i) => {
        const on = r.length ? pairs.get(r[0][0]) : undefined;
        if (!on || !on.some((p) => same(p[1], r[0][1]))) return false;
        // A line of it back at a column's start: the next reference is in it. Its second line further in: it hangs as one does.
        if (r.some((l) => l[0] === r[0][0] && on.some((p) => same(p[0], l[1])))) return false;
        if (below(r) && !same(r[1][1], r[0][1])) return false;
        // The row before it at neither edge is no entry but a piece out of its place: whose rest this is cannot be told.
        const b = i ? rows[i - 1] : [], over = b.length ? wide.get(b[0][0]) : undefined;
        return !over || over.some((p) => same(p[0], b[0][1]) || same(p[1], b[0][1]));
    });
    return out.filter(Boolean).length > REST_SHARE * rows.length ? none : out;
}
