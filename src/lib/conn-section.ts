// What the Connections section (modules/connections.ts) decides without Zotero: which rows a line shows, and where the
// section and the four it stands for sit in the side navigation's saved order.

import type { WvScopeState } from "./scope-chip";

/** A row as this file needs it: `dot` null for a link, "ring" for a paper in none of the libraries; `raw.year` when the
 *  section's own row holds its year. */
export interface WvConnPickRow { dot: string | null; raw: unknown; readonly year: number }

/** The rows a line shows, of the section's own `rows`, at most `max`: a list of papers gives those in the user's
 *  libraries first, each part newest first, as the whole list does in the order "mine" (lib/list-filter.ts): a chapter of a
 *  book the user has counts as theirs, by its `raw.hit`, as its tile says; links stay in their section's order. A row's
 *  `year` may cost a look at its item, so it is read only where it decides. */
export function wvConnPick<T extends WvConnPickRow>(rows: T[], max: number): T[] {
    if (!rows.length || rows[0].dot === null) return rows.slice(0, max);
    const year = (r: T): number => { const y = (r.raw as { year?: unknown } | null)?.year; return typeof y === "number" && y > 0 ? y : r.year; };
    const newest = (l: T[]): T[] => l.map((r, i) => ({ r, i, y: year(r) })).sort((a, b) => b.y - a.y || a.i - b.i).map((x) => x.r);
    const yours = (r: T): boolean => r.dot !== "ring" || !!(r.raw as { hit?: unknown } | null)?.hit;
    const mine = newest(rows.filter(yours)).slice(0, max);
    return mine.length < max ? mine.concat(newest(rows.filter((r) => !yours(r))).slice(0, max - mine.length)) : mine;
}

/** Which kinds are shown, as the setting keeps it: "references,citing" those alone, "-links" one hidden, "" all. */
export function wvConnFilterRead(s: string): WvScopeState {
    const all = s.split(",").filter((k) => !!k);
    return { inc: all.filter((k) => k[0] !== "-"), exc: all.filter((k) => k[0] === "-").map((k) => k.slice(1)) };
}
export function wvConnFilterWrite(st: WvScopeState): string { return st.inc.concat(st.exc.map((k) => "-" + k)).join(","); }

/** The state for the `kinds` there are: one shown alone that has no button here (switched off in Settings, or not this
 *  item's) hides nothing. */
export function wvConnFilterFor(st: WvScopeState, kinds: string[]): WvScopeState {
    const here = (l: string[]) => l.filter((k) => kinds.indexOf(k) >= 0);
    return { inc: here(st.inc), exc: here(st.exc) };
}
export function wvConnShown(st: WvScopeState, k: string): boolean { return st.exc.indexOf(k) < 0 && (!st.inc.length || st.inc.indexOf(k) >= 0); }

/** The rows each line shows at most, by how many lists are `lit` by their buttons (MJT 2026-12-26): three when none is. */
export function wvConnRowsMax(lit: number): number { return [3, 6, 4][lit] || 3; }

/** The one of the `lists` whose button is lit alone: nothing comes below it, so its whole list is there at once (MJT 2026-12-27,
 *  "when going deeper in the data, using more space seems better"). "": none lit, or two, the Overview's among them. */
export function wvConnAlone(st: WvScopeState, lists: string[]): string { return st.inc.length === 1 && lists.indexOf(st.inc[0]) >= 0 ? st.inc[0] : ""; }

/** A number as a button has room for: "59", "1.2k", "12k"; cut, never rounded up: "1.9k" is not yet 2,000. */
export function wvConnShort(n: number, locale?: string): string {
    if (n < 1000) return n.toLocaleString(locale);
    return (n < 10000 ? Math.floor(n / 100) / 10 : Math.floor(n / 1000)).toLocaleString(locale, { useGrouping: false }) + "k";
}

/** The kinds of papers the Overview counts, of the `papers` there are: those a button lights, else all that none hides. */
export function wvConnOverKinds<T extends string>(st: WvScopeState, papers: T[]): T[] {
    const lit = papers.filter((k) => st.inc.indexOf(k) >= 0);
    return lit.length ? lit : papers.filter((k) => st.exc.indexOf(k) < 0);
}

/** The state of the tiles of several lists shown as one: theirs when they agree, else none. */
export function wvConnTilesOne(l: WvScopeState[]): WvScopeState {
    const sig = (s: WvScopeState): string => s.inc.slice().sort().join() + "/" + s.exc.slice().sort().join();
    return l.length && l.every((s) => sig(s) === sig(l[0])) ? l[0] : { inc: [], exc: [] };
}

/** The number "Show All" says under a line: the papers that pass its tiles while one is pressed (`on`), else the whole list's
 *  own `count`, which can be more than its rows (OpenAlex's); 0: all are shown already, no "Show All". */
export function wvConnAllCount(o: { on: boolean; passing: number; count: number; shown: number }): number {
    const n = o.on ? o.passing : o.count;
    return n > o.shown ? n : 0;
}

/** Why a line's citing papers are not all there yet, in the order to say it: the PDFs still being read (`pdfs`), then OpenAlex's
 *  list, being asked for (`asking`) or longer than what was read of it: `listed` of `count`. */
export interface WvConnWhy { why: "pdfs" | "asking" | "asked" | "list"; done: number; total: number }
export function wvConnPartWhy(o: { pdfs: { done: number; total: number } | null; asking: boolean; part: boolean; listed: number; count: number }): WvConnWhy[] {
    const out: WvConnWhy[] = [], more = o.count > o.listed;
    if (o.pdfs && o.pdfs.total > o.pdfs.done) out.push({ why: "pdfs", done: o.pdfs.done, total: o.pdfs.total });
    if (o.asking) out.push({ why: more ? "asked" : "asking", done: o.listed, total: o.count });
    else if (o.part && more) out.push({ why: "list", done: o.listed, total: o.count });
    return out;
}

/** A tile that is the only one filters nothing: a plain count, no button -- unless it is hidden, when a press brings its
 *  papers back. `kinds`: those that have a tile. */
export function wvConnTilePlain(kinds: string[], st: WvScopeState): boolean {
    return kinds.length === 1 && st.exc.indexOf(kinds[0]) < 0;
}

/** The side navigation's next saved order when the design changes: `saved` is the order now, `conn` the one section's id,
 *  `four` the others', `known` the orders the last switch to one section wrote (each joined by commas).
 *  To one: Connections right before the first of the four, whose ids stay where they are.
 *  To four: as it is, unless an order was saved meanwhile (a section moved): Zotero writes the ids of sections not there
 *  at its end then, and the four come back where Connections is, in the order they had. A plugin's section that came or
 *  went since moved none of them. A known order tells that only with the one and one of the four in it: a window with no
 *  order of its own gives Zotero's built-in sections, which any order agrees with. */
export function wvConnOrderNext(saved: string[], one: boolean, conn: string, four: string[], known: string[]): string[] {
    const isFour = (id: string): boolean => four.indexOf(id) >= 0;
    if (one) {
        const rest = saved.filter((id) => id !== conn), i = rest.findIndex(isFour);
        return i < 0 ? saved.slice() : [...rest.slice(0, i), conn, ...rest.slice(i)];
    }
    if (known.some((k) => { const was = k.split(","); return was.indexOf(conn) >= 0 && was.some(isFour) && saved.filter((id) => was.indexOf(id) >= 0).join() === was.filter((id) => saved.indexOf(id) >= 0).join(); })) return saved.slice();
    const rest = saved.filter((id) => !isFour(id)), k = rest.indexOf(conn);
    return k < 0 ? saved.slice() : [...rest.slice(0, k + 1), ...saved.filter(isFour), ...rest.slice(k + 1)];
}

/** Where the number `p` (from, to; px) over the tallest bar goes when the dashed line at `line` crosses it: beside the line, on
 *  its own side first, within `room` and clear of the `others`. Null: it stays where it is. */
export function wvConnPeakAt(p: [number, number], line: number, room: [number, number], others: [number, number][]): number | null {
    if (p[0] >= line + 2 || p[1] <= line - 2) return null;
    const w = p[1] - p[0], before = line - 3 - w, after = line + 3;
    const free = (x: number): boolean => x >= room[0] && x + w <= room[1] + 0.5 && !others.some((o) => x < o[1] + 2 && x + w > o[0] - 2);
    const x = ((p[0] + p[1]) / 2 < line ? [before, after] : [after, before]).find(free);
    return x === undefined ? null : x;
}
