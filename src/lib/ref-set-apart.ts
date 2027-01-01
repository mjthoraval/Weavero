// Two references in one row, told apart by the page: Zotero put both in one block, and their words alone do not say where the second
// begins ("... London: Rain Press." | "Oakville Municipal Borough (1927). Maps."). A list set with a space between its references shows
// it, and so does a hanging indent: the second one's first line stands as far from the line before as the list's references do from each
// other, or back at the column's edge. The end of a list that Zotero typed as a paragraph stands the same way under it.
// Pure: no Zotero, no DOM (test/unit/ref-set-apart.unit.ts).

import { wvRefLooksCited } from "./ref-after-list";

/** A line: [page, left edge, height from the page's foot]. */
type Line = readonly number[];

/** Two left edges, or two distances, this near (points) are one. */
const SAME = 1.5;
/** The least a list's references stand wider apart than the lines in them (points). */
const APART_MIN = 2.5;
/** So many distances between lines, and between references, before a list is thought set so; and this share of the references. */
const STEPS_MIN = 4;
const SHARE = 0.8;
/** The least a hanging indent stands in (points), so many references hanging, and their share among those of several lines. */
const HANG_MIN = 4, HANG_ROWS = 4, HANG_SHARE = 0.75;

const same = (a: number, b: number): boolean => Math.abs(a - b) <= SAME;
const middle = (xs: number[]): number => xs.slice().sort((x, y) => x - y)[xs.length >> 1];
/** How far line `b` stands under `a`; 0 when it does not. */
const under = (a: Line | undefined, b: Line | undefined): number => (a && b && a[0] === b[0] && a[2] > b[2] ? a[2] - b[2] : 0);

/** How a list is set: the distance of its lines and of its references (0: not set apart), and the edges its references hang from. */
export interface WvListSet { pitch: number; apart: number; hangs: Array<readonly [page: number, start: number, rest: number]> }

export function wvListSet(rows: ReadonlyArray<ReadonlyArray<Line>>): WvListSet {
    const inside: number[] = [], between: number[] = [], hangs: Array<readonly [number, number, number]> = [];
    let many = 0;
    rows.forEach((r, i) => {
        for (let k = 1; k < r.length; k++) { const d = under(r[k - 1], r[k]); if (d) inside.push(d); }
        const before = i ? rows[i - 1] : [], d = under(before[before.length - 1], r[0]);
        if (d) between.push(d);
        if (!under(r[0], r[1])) return;
        many++;
        if (r[1][1] - r[0][1] >= HANG_MIN) hangs.push([r[0][0], r[0][1], r[1][1]]);
    });
    const pitch = inside.length >= STEPS_MIN ? middle(inside) : 0, apart = between.length >= STEPS_MIN ? middle(between) : 0;
    const set = pitch > 0 && apart - pitch >= APART_MIN && between.filter((d) => d - pitch >= APART_MIN - 0.5).length >= SHARE * between.length;
    return { pitch, apart: set ? apart : 0, hangs: hangs.length >= HANG_ROWS && hangs.length >= HANG_SHARE * many ? hangs : [] };
}

/** Does `line`, under `before` in a row that starts at `first`, stand as the first line of another reference does? */
export function wvStartsApart(set: WvListSet, first: Line, before: Line, line: Line): boolean {
    const d = under(before, line);
    if (!d || !same(first[1], line[1])) return false;
    if (set.hangs.length) return set.hangs.some((h) => h[0] === line[0] && same(h[1], line[1]) && (same(h[2], before[1]) || before === first));
    return set.apart > 0 && same(d, set.apart) && d - set.pitch >= APART_MIN - 0.5;
}

const DATED = /(?<!\d)(?:1[5-9]|20)\d\d(?!\d)|(?<!\p{L})[ns]\.\s?d\./iu;
/** What a reference ends on, and what one begins with. */
const ENDS = /[.)\]>»”"\d/]\s*$/u, OPENS = /^[\p{Lu}\p{Lo}_—–“"«]/u;
/** A text map further off than this (characters) says nothing of where a line starts. */
const OFF_MAX = 14;

/** A row's lines, how many characters of its text (spaces apart) stand before each, by how many that count may be off (ligatures), and a
 *  line's share of those. */
export interface WvRowLines { lines: Line[]; before: number[]; off: number[]; share: number[] }

/** Where the text of a row goes on with another reference; both have their year. */
export function wvRowsInRow(set: WvListSet, text: string, row: WvRowLines): number[] {
    const cuts: number[] = [], { lines, before, off, share } = row;
    // Where each character that is no space stands in the text.
    const chars: number[] = [];
    for (let p = 0; p < text.length; p++) if (/\S/.test(text[p])) chars.push(p);
    for (let k = 1; k < lines.length; k++) {
        const n = before[k];
        if (off[k] > OFF_MAX || !wvStartsApart(set, lines[0], lines[k - 1], lines[k])) continue;
        const from = cuts[cuts.length - 1] || 0;
        // The start of a word there, the nearest to the count; one after the end of a reference before one inside a sentence, when it is
        // not further by more than the line's share: "... (2nd ed.). Rain Press." ends on such words too.
        const near = chars.map((p, i) => [Math.abs(i - n), p]).filter(([d, p]) => d <= off[k] && p > from && (!off[k] || /\s/.test(text[p - 1])) && OPENS.test(text.slice(p))).sort((a, b) => a[0] - b[0]);
        const [, c] = near.find(([d, p]) => d - near[0][0] <= share[k] && ENDS.test(text.slice(from, p))) ?? near[0] ?? [];
        if (c !== undefined && DATED.test(text.slice(from, c)) && DATED.test(text.slice(c))) cuts.push(c);
    }
    return cuts;
}

/** Two pieces of text this near in height (points) are on one line. */
const ONE_LINE = 3;

/** The lines of a row: `runs`, those of its blocks, each with its number of characters and its text map; `first` and `n`, the characters
 *  before the row's text and in it; `rects`, its boxes (a piece's first line starts there). */
export function wvRowLines(runs: ReadonlyArray<{ n: number; lines: unknown[][] }>, first: number, n: number, rects: number[][]): WvRowLines {
    const out: WvRowLines = { lines: [], before: [], off: [], share: [] };
    let start = 0;
    for (const r of runs) {
        // The characters the map lacks, spread over it.
        const told = r.lines.reduce((c, L) => c + L.length - 6, 0), off = Math.abs(r.n - told), at = (m: number): number => start + Math.round((m * r.n) / (told || 1)), share = off > OFF_MAX ? 0 : Math.ceil(off / r.lines.length);
        let k = start;
        for (const L of r.lines) {
            const next = k + L.length - 6, from = at(k - start), to = at(next - start), page = Number(L[1]), x = Math.min(Number(L[2]), Number(L[4])), y = Math.min(Number(L[3]), Number(L[5])), last = out.lines[out.lines.length - 1];
            // One that only touches the row, by no more than its share, is the row's before or after; one that lies in it is its own.
            if ((to > first + share && from < first + n - share) || (from >= first && to <= first + n && to > from)) {
                if (last && last[0] === page && Math.abs(last[2] - y) <= ONE_LINE) out.lines[out.lines.length - 1] = [page, Math.min(last[1], x), last[2]];
                else { out.lines.push([page, from < first && rects[0] ? rects[0][1] : x, y]); out.before.push(Math.max(0, from - first)); out.off.push(k > start ? off : 0); out.share.push(share); }
            }
            k = next;
        }
        start += r.n;
    }
    return out;
}

/** `es`, a list's rows, with those that hold two references, one under the other, cut (`cut`: at these places of its text), and with what
 *  Zotero typed as a paragraph under the last one (`after`: the block that follows a row) when it stands there as a reference of the list
 *  does and reads as one, or is a web address. Not a list with numbers: they say where a reference begins. */
export function wvSetApart<E extends { text: string; label?: string; part?: true }>(es: E[], linesOf: (e: E) => WvRowLines, cut: (e: E, at: number[]) => E[], after: (e: E) => E | undefined): E[] {
    if (es.length < STEPS_MIN || es.filter((e) => e.label).length > 0.1 * es.length) return es;
    const rows = es.map(linesOf), set = wvListSet(rows.map((r) => r.lines));
    if (!set.apart && !set.hangs.length) return es;
    const out = es.flatMap((e, i) => {
        const at = e.label || e.part ? [] : wvRowsInRow(set, e.text, rows[i]);
        return at.length ? cut(e, at) : [e];
    });
    for (let last = out[out.length - 1], e = after(last); e; last = e, e = after(last)) {
        const above = linesOf(last).lines, [line] = linesOf(e).lines;
        if (!line || !above.length || !wvStartsApart(set, above[0], above[above.length - 1], line) || !(wvRefLooksCited(e.text) || /^https?:\/\/\S/.test(e.text))) break;
        out.push(e);
    }
    return out;
}
