// The facts of the Library Overview: what a library or a collection is, before anything is chosen in it (WvLoBase.papers alone), so that nothing
// chosen changes them (MJT 2026-12-29 23:13, "fixed facts"). Pure: from the index, and from what four queries say beside it (libover-rows.ts
// wvLoFactSql, read once the page is there). Shown by modules/libover-facts.ts.

import type { WvLoBase, WvLoIndex, WvLoList } from "./libover-types";
import { wvLoLacks } from "./libover-lacks";

/** Papers are places in the index, -1 for none; days and years as there, 0 for none. `items`: with every copy; of a collection those that are in it. `copies`: the duplicates among them, those beyond the first of one item type in one library (WvLoIndex.twins). `half`: the
 *  middle year of the `dated` papers, `since` of them of that year or later. `year`: this one; `now`, `past`: added in it, in the one before. `lacking`: papers that lack something
 *  (libover-lacks.ts). `people`, `journals`, `tags`: the rows of their lists; `kept`: people with a page in Researchers; `own`: tags put by hand on one paper at least,
 *  null where the automatic ones were not read; `colls`: the collections, or those inside this one, `top` of them at the first level, `bare` of
 *  those without a paper. `cites`: citations of these papers by those of the libraries read, null without Citing Papers. `month`: the one with the most papers added, 201206, and how many. */
export interface WvLoFacts {
    papers: number; items: number; copies: number; from: number; to: number; half: number; dated: number; since: number; first: number; last: number; year: number; now: number; past: number; lacking: number;
    people: number; kept: number; journals: number; tags: number; own: number | null; colls: number; top: number; bare: number; cites: number | null;
    oldest: number; cited: number; citedN: number; newest: number; month: number; monthN: number;
}
/** What the database says beside the index. `pdfs`: the PDF files, `known` of them with a number of pages, `pages` in these. `marks`: annotations, on `marked` papers, most
 *  of them, `mostN`, on the paper `most`; `notes` on `noted` papers; `gone`: the retracted papers, in the library `goneLib`, 0 when in several. */
export interface WvLoRead { pdfs: number; known: number; pages: number; marks: number; marked: number; most: number; mostN: number; notes: number; noted: number; gone: number; goneLib: number }

const yearOf = (day: number): number => Math.floor(day / 10000);

/** The items that are in the collection the page is on, or in what is inside it where that counts: another copy of a paper may be elsewhere. null: a library, all of them. */
function within(ix: WvLoIndex, b: WvLoBase): Set<number> | null {
    const s = b.scope;
    if (!s.coll) return null;
    const in_: Set<number> = new Set(), at = ix.colls.findIndex((c) => c.key === s.lib + "/" + s.coll);
    ix.colls.forEach((c, i) => { let u = i; while (s.sub && u !== at && u >= 0) u = ix.colls[u].up; if (u === at && at >= 0) for (const id of c.items) in_.add(id); });
    return in_;
}

/** `rows`: how many rows each list has with nothing chosen (modules/libover-lists.ts wvLoFilled). */
export function wvLoFacts(ix: WvLoIndex, b: WvLoBase, rows: Readonly<Record<WvLoList, number>>, year: number): WvLoFacts {
    const f: WvLoFacts = { papers: b.papers.length, items: 0, copies: 0, from: 0, to: 0, half: 0, dated: 0, since: 0, first: 0, last: 0, year, now: 0, past: 0, lacking: 0, people: rows.au, kept: 0, journals: rows.jo, tags: rows.tag, own: ix.autos ? 0 : null, colls: 0, top: 0, bare: 0, cites: ix.cited ? 0 : null, oldest: -1, cited: -1, citedN: 0, newest: -1, month: 0, monthN: 0 };
    const years: number[] = [], months: Map<number, number> = new Map(), people: Set<number> = new Set(), tags: Set<number> = new Set(), here = within(ix, b);
    let lastID = 0;
    for (const p of b.papers) {
        const y = ix.year[p], day = ix.added[p], ids = ix.ids[p];
        f.items += here ? ids.filter((id) => here.has(id)).length : ids.length;
        if (y) { years.push(y); if (f.oldest < 0 || y < ix.year[f.oldest]) f.oldest = p; }
        if (day) {
            if (!f.first || day < f.first) f.first = day;
            // The index knows the day alone, that of the first copy: of one day, the paper whose first copy was made last.
            const id = Math.min(...ids);
            if (day > f.last || (day === f.last && id > lastID)) { f.last = day; f.newest = p; lastID = id; }
            if (yearOf(day) === year) f.now++; else if (yearOf(day) === year - 1) f.past++;
            const m = Math.floor(day / 100), n = (months.get(m) || 0) + 1;
            months.set(m, n);
            if (n > f.monthN || (n === f.monthN && m > f.month)) { f.monthN = n; f.month = m; }
        }
        if (wvLoLacks(ix, p)) f.lacking++;
        for (const l of ix.twins.get(p) || []) f.copies += Math.max(0, (here ? l.filter((id) => here.has(id)).length : l.length) - 1);
        if (ix.cited && f.cites !== null && ix.cited[p]) { f.cites += ix.cited[p]; if (ix.cited[p] > f.citedN) { f.citedN = ix.cited[p]; f.cited = p; } }
        for (let i = ix.who.at[p]; i < ix.who.at[p + 1]; i++) if (ix.people[ix.who.v[i]].rec) people.add(ix.who.v[i]);
        for (let i = ix.tag.at[p]; i < ix.tag.at[p + 1]; i++) if (ix.tagOwn[i]) tags.add(ix.tag.v[i]);
    }
    years.sort((x, y) => x - y);
    if (years.length) { f.from = years[0]; f.to = years[years.length - 1]; f.half = years[years.length >> 1]; f.dated = years.length; f.since = years.filter((y) => y >= f.half).length; }
    f.kept = people.size;
    if (f.own !== null) f.own = tags.size;
    // All of them, with or without a paper; the list shows those that have one.
    const inside = new Set(b.shelves);
    f.top = b.shelves.length;
    // Those with a paper, and what they are in.
    const full: Set<number> = new Set();
    ix.colls.forEach((c, i) => { if (c.own.length) for (let u = i; u >= 0 && !full.has(u); u = ix.colls[u].up) full.add(u); });
    f.bare = b.shelves.filter((i) => !full.has(i)).length;
    if (!b.scope.coll) f.colls = ix.colls.length;
    else { let was = -1; while (was !== inside.size) { was = inside.size; ix.colls.forEach((c, i) => { if (inside.has(c.up)) inside.add(i); }); } f.colls = inside.size; }
    return f;
}

/** "Half since": many papers have one year; said where it is about half of them. */
export const wvLoHalf = (f: Pick<WvLoFacts, "from" | "half" | "since" | "dated">): boolean => f.from < f.half && f.since <= 0.6 * f.dated;

/** The items `b` counts, for a query: null where they are all those of the libraries read. */
export const wvLoFactIds = (ix: WvLoIndex, b: WvLoBase): number[] | null => {
    const here = within(ix, b);
    return here && Array.from(b.papers).flatMap((p) => ix.ids[p]).filter((id) => here.has(id));
};

type Pair = readonly [number, number];
/** The rows of the four queries put on the papers: `pdf` one row, [files, with a number of pages, pages]; the others [item, how many], [item, library]. */
export function wvLoReadOf(ix: WvLoIndex, b: WvLoBase, r: { pdf: readonly [number, number, number]; marks: readonly Pair[]; notes: readonly Pair[]; gone: readonly Pair[] }): WvLoRead {
    const paper: Map<number, number> = new Map();
    for (const p of b.papers) for (const id of ix.ids[p]) paper.set(id, p);
    const on = (l: readonly Pair[]): Map<number, number> => { const m: Map<number, number> = new Map(); for (const [id, n] of l) { const p = paper.get(id); if (p !== undefined) m.set(p, (m.get(p) || 0) + n); } return m; };
    const sum = (m: Map<number, number>): number => { let s = 0; for (const n of m.values()) s += n; return s; };
    const marks = on(r.marks), notes = on(r.notes), gone = r.gone.filter((x) => paper.has(x[0])), libs = new Set(gone.map((x) => x[1]));
    let most = -1, mostN = 0;
    for (const [p, n] of marks) if (n > mostN || (n === mostN && p < most)) { most = p; mostN = n; }
    return { pdfs: r.pdf[0], known: r.pdf[1], pages: r.pdf[2], marks: sum(marks), marked: marks.size, most, mostN, notes: sum(notes), noted: notes.size, gone: new Set(gone.map((x) => paper.get(x[0]))).size, goneLib: libs.size === 1 ? Array.from(libs)[0] : 0 };
}
