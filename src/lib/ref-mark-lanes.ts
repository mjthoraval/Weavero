// The lane geometry of the reference circles: where each mark of a PDF page goes
// beside its reference-list entry, column by column (moved from modules/refs.ts,
// "Yes to all" of 2026-11-29, work/TODO.md). Pure: no Zotero, no DOM
// (test/unit/ref-mark-lanes.unit.ts; in Zotero, refs.spec.js "B2: lanes" through
// the plugin's _wvRefsMarkLanes).

/** A page's text item: [x, baseline, size, right end], PDF points. The right end
 *  (pdf.js's item width added to x) tells where a column's lines end
 *  (wvRefMarkLanes, the gutter); an item without it only places a dot's height. */
export type WvRefTextItem = [number, number, number, number?];

/** One page's marks in lanes: each mark's centre x and its size (PDF points), from
 *  its entry's first box (`box0`, [page, x1, y1, x2, y2]), its centre's height `y`
 *  (_wvRefsMarkAnchor) and whether it carries a library badge; `text`, the page's
 *  text (refs.ts refsPageText), finds the gutters. MJT 2026-11-29, a 1959 JASA paper's
 *  two-column footnotes ("The circles are crowded"), chose this "column-aware
 *  lane":
 *  - One straight column of marks per PRINTED column, 8 points left of its
 *    leftmost box (MJT 2026-11-20, "keep the horizontal alignment of the
 *    circles"). Each box set its own x before: a first line indented after its
 *    footnote number, a box over the continuation lines, a box starting after a
 *    superscript gave three x's in one column. Columns are the boxes' x-ranges
 *    that overlap, so a part starting mid-line (ref-list.ts boxesFrom) stays in
 *    its column.
 *  - A gutter under 12 points (the 6-point dot at 8 points left reaches 11 points
 *    left of the text): the dots centred in it, and that column's dots (with
 *    their badges, sized on the dot) made smaller until they fit -- the dot alone
 *    when no mark there has a badge, else the badge's reach too (it ends 0.9 x the
 *    size right of the centre, BADGE_AT), 0.5 points clear of each side; never
 *    under 3 points. The gutter: the right ends of text lying left of the column
 *    (starting 30 points or more left of it, so an entry's own hanging number does
 *    not count), at the height of one of its marks. On the JASA page the gutter
 *    was 260.1 to 268.1, 8 points: the right column's dots sat on the left
 *    column's line ends.
 *  - No two marks on one spot: a mark less than half a dot under the one before
 *    in its column goes one dot and a fifth further left (a split entry's parts
 *    both fall back on the parent's box when there is no text map).
 *  Pure: refs.spec.js "B2: lanes" calls it with made-up pages, and
 *  test/unit/ref-mark-lanes.unit.ts pins its results. */
export function wvRefMarkLanes(marks: Array<{ box0: number[]; y: number; badge?: boolean }>, text?: WvRefTextItem[] | null): Array<{ x: number; s: number }> {
    const MARK = 6, OFF = 8, CLEAR = 0.5, MIN_S = 3, GUTTER = 12, FAR = 30;
    const out = marks.map(() => ({ x: 0, s: MARK }));
    const L = marks.map((m) => Math.min(m.box0[1], m.box0[3]));
    const R = marks.map((m) => Math.max(m.box0[1], m.box0[3]));
    const cols: number[][] = [];
    let colRight = -Infinity;
    for (const i of marks.map((_, k) => k).sort((a, b) => L[a] - L[b])) {
        // 2 points of slack: two columns' boxes may touch, they do not overlap.
        if (cols.length && L[i] < colRight - 2) { cols[cols.length - 1].push(i); colRight = Math.max(colRight, R[i]); }
        else { cols.push([i]); colRight = R[i]; }
    }
    for (const col of cols) {
        const left = Math.min(...col.map((i) => L[i]));
        let x = left - OFF, s = MARK;
        let gutterLeft = -Infinity;
        for (const t of text || []) {
            const end = t[3];
            if (end == null || !(t[2] > 0) || end > left + CLEAR || t[0] > left - FAR) continue;
            const mid = t[1] + 0.33 * t[2];
            if (col.some((i) => Math.abs(mid - marks[i].y) <= 0.5 * t[2] + MARK / 2 + 1)) gutterLeft = Math.max(gutterLeft, end);
        }
        const g = left - gutterLeft;
        if (g > 0 && g < GUTTER) {
            x = gutterLeft + g / 2;
            const fit = col.some((i) => marks[i].badge) ? (g / 2 - CLEAR) / 0.9 : g - 2 * CLEAR;
            s = Math.max(MIN_S, Math.min(MARK, fit));
        }
        const byY = col.slice().sort((a, b) => (marks[b].y - marks[a].y) || (a - b));
        let baseY = Infinity, k = 0;
        for (const i of byY) {
            if (Math.abs(marks[i].y - baseY) < 0.5 * s) k++;
            else { baseY = marks[i].y; k = 0; }
            out[i] = { x: x - k * 1.2 * s, s };
        }
    }
    return out;
}
