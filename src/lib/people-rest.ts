// Researchers: a list of publications read from OpenAlex in part, and the rest of it (worksall141; MJT 2026-12-23 11:42, on a
// chart whose years before 2015 showed only papers in their libraries: "It sounds unlikely that I got all publications before
// that date").
//
// OpenAlex gives a person's works 200 a page, the newest first. A look-up reads three pages; the rest is read page after page
// for the one researcher the user clicked for, or on "Read the Rest" (modules/people-rest.ts). Whatever ended the reading, the
// kept list says how far back it goes, and every number built on it takes that into account:
//
//   `works`       every work read;
//   `worksCount`  how many OpenAlex has;
//   `worksFrom`   the oldest year read while the list is cut: the years after it are whole, that one and the ones before are
//                 not. 0: whole. Absent in a cache of before: cut when `worksCount` says more than `works` holds;
//   `worksBy`     the profiles it was read by (lib/people-asked.ts);
//   `worksBack`   the same year for each of them (by its digits), once a rest was read by some of them only (worksall141b: a
//                 profile added, rejected or restored between two readings). Absent: `worksFrom` for all.
//
// A profile the list was never read by makes it cut too (`worksLack`, said by lib/people-asked.ts, never kept in the file): any
// year may miss one of its works. `worksCount` 0 with a `worksFrom`: OpenAlex did not say how many it has.
//
// Knows no Zotero.

import type { WvPpPaperGrant } from "./people-grants";
import { WvPpWork, wvPpWorkBy } from "./people-sources";

/** A page of OpenAlex's list, and the most works read of one researcher: 25 requests. OpenAlex numbers its pages up to
 *  10,000 works (help.openalex.org, read on 2026-12-23); past them only a user's own key goes on, and Weavero does the same
 *  with one and without. */
export const WV_PP_WORKS_PAGE = 200;
export const WV_PP_WORKS_MAX = 5000;

/** What a cut list says of itself: `read` works of `total` (0: not known), whole after the year `from`; `max`: as many as Weavero
 *  reads; `lack`: so many profiles it was never read by, no year being whole then (`from`: WV_PP_YEAR_NONE). */
export interface WvPpCut { read: number; total: number; from: number; max: boolean; lack?: number }
/** After every year: a list read back to it holds no year whole. */
export const WV_PP_YEAR_NONE = 9999;

interface Kept { works?: unknown; worksCount?: unknown; worksFrom?: unknown; worksLack?: unknown; worksBy?: unknown; worksBack?: unknown; raw?: unknown }

const yearOf = (w: { year?: unknown } | null): number => Number(w && w.year) || 0;
/** The oldest year of `works`, 0 when none has one. */
export function wvPpOldest(works: ReadonlyArray<{ year?: unknown } | null>): number {
    let min = 0;
    for (const w of works) { const y = yearOf(w); if (y && (!min || y < min)) min = y; }
    return min;
}

/** The list of `cache` is cut, and where; null when it is whole, or when none was read. */
export function wvPpCutOf(cache: Kept | null | undefined): WvPpCut | null {
    const works = cache && Array.isArray(cache.works) ? cache.works as Array<WvPpWork | null> : null;
    if (!cache || !works) return null;
    const read = works.length, total = Number(cache.worksCount) || 0, max = read >= WV_PP_WORKS_MAX, lack = Number(cache.worksLack) || 0;
    if (lack) return { read, total: 0, from: WV_PP_YEAR_NONE, max, lack };
    if (!read || cache.worksFrom === 0) return null;
    const said = Number(cache.worksFrom) || 0, from = said || wvPpOldest(works);
    return from && (total > read || (said && !total)) ? { read, total, from, max } : null;
}

const digits = (id: string): string => (typeof id === "string" ? id.replace(/\D/g, "") : "");
/** The profiles the list was read by; null when the cache does not say (one of before `worksBy`, without a profile's record). */
export function wvPpReadBy(cache: Kept): string[] | null {
    if (Array.isArray(cache.worksBy)) return cache.worksBy as string[];
    const raw = Object.keys((cache.raw && (cache.raw as { openalex?: object }).openalex) || {});
    return raw.length ? raw : null;
}
/** How far back the list was read by each of `ids`: the year (as `worksFrom`), 0 to the end, WV_PP_YEAR_NONE never. */
export function wvPpReach(cache: Kept, ids: readonly string[]): number[] {
    const by = wvPpReadBy(cache), known = by && by.map(digits), back = (cache.worksBack || {}) as Record<string, unknown>, cut = wvPpCutOf({ ...cache, worksLack: 0 });
    return ids.map((id) => { const x = digits(id), y = back[x]; return known && !known.includes(x) ? WV_PP_YEAR_NONE : typeof y === "number" ? y : cut ? cut.from : 0; });
}
/** What to read next of `cache` for the profiles `ids`: the ones it was never read by, all their works (`start` WV_PP_YEAR_NONE);
 *  then those not read to their end, from the latest year one of them was read back to. `most` at once. null: nothing. */
export function wvPpWalkNext(cache: Kept, ids: readonly string[], most: number): { who: string[]; start: number } | null {
    const reach = wvPpReach(cache, ids), far = ids.map((id, i) => ({ id, y: reach[i] })).filter((x) => x.y).sort((a, b) => b.y - a.y);
    if (!far.length) return null;
    const start = far[0].y;
    return { who: far.filter((x) => start !== WV_PP_YEAR_NONE || x.y === start).slice(0, most).map((x) => x.id), start };
}

/** All of OpenAlex's works of `year` were read (null: a work without a year may be any). */
export const wvPpYearRead = (year: number | null | undefined, cut: WvPpCut | null | undefined): boolean => !cut || (!!year && year > cut.from);

/** The newest first, OpenAlex's order kept within a year. */
const newest = (works: WvPpWork[]): WvPpWork[] => works.map((w, i) => ({ w, i })).sort((a, b) => yearOf(b.w) - yearOf(a.w) || a.i - b.i).map((x) => x.w);

/** One of each work: a list that changes between two pages gives one twice. */
export function wvPpOnce(works: readonly WvPpWork[]): WvPpWork[] {
    const by = new Map<string, WvPpWork>();
    for (const w of works) if (!by.has(w.id)) by.set(w.id, w);
    return [...by.values()];
}

/** The works of a list as a later one is compared with it: null when there was none. `from`: the oldest year read while it is
 *  cut (0: whole). */
export interface WvPpHad { ids: ReadonlySet<string>; dois: ReadonlySet<string>; from: number }
export function wvPpWorksHad(cache: Kept | null | undefined): WvPpHad | null {
    const works = cache && Array.isArray(cache.works) ? (cache.works as Array<WvPpWork | null>).filter((w): w is WvPpWork => !!w) : [];
    if (!works.length) return null;
    const cut = wvPpCutOf(cache);
    return { ids: new Set(works.map((w) => w.id)), dois: new Set(works.map((w) => String(w.doi || "").toLowerCase()).filter(Boolean)), from: cut ? cut.from : 0 };
}
/** How many works of `cache` the list of before had not, by OpenAlex's id and by DOI (OpenAlex gives a work another id when it
 *  joins two). One of a year that list was not read back to is not new: it was not looked for. */
export function wvPpWorksMore(had: WvPpHad | null, cache: Kept | null | undefined): number {
    const works = had && cache && Array.isArray(cache.works) ? cache.works as Array<WvPpWork | null> : [];
    return works.filter((w) => !!w && !!had && !had.ids.has(w.id) && !(w.doi && had.dois.has(String(w.doi).toLowerCase())) && (!had.from || yearOf(w) > had.from)).length;
}

/** What a look-up keeps of its first pages: `got`, the newest works; `total`: OpenAlex's count of them all, less those left out
 *  (0: it did not say); `whole`: the pages reached the end. `was`: the list of before (as lib/people-asked.ts reads it), `same`: asked by these very
 *  profiles, `wasYear`: the year it was read in.
 *
 *  `short`: a page did not come (a refusal, Stop).
 *
 *  The works of before that are older than what was just read stay: they are known, not read again yet. All of them stay when a
 *  page did not come: a reading cut short takes nothing away (safe140, 2026-12-22). A list of before that was whole is whole
 *  still. `older`: some stayed, so the list bears the day of before. `start`: where the rest begins, the oldest year just read
 *  (0: nothing is left to read).
 *
 *  `who`: the profiles asked, `ids`: all of theirs. What was read of the others before stays, with how far (`worksBy`,
 *  `worksBack`), until they are read again themselves (j6-people-data.md 4). */
export function wvPpWorksFirst(got: readonly WvPpWork[], o: { total: number; whole: boolean; short?: boolean; was?: Kept | null; same?: boolean; wasYear?: number; who?: readonly string[]; ids?: readonly string[] }): { works: WvPpWork[]; worksCount: number; worksFrom: number; older: boolean; start: number; worksBy?: string[]; worksBack?: Record<string, number> } {
    const who = o.who || [], is = (l: readonly string[], x: string) => l.some((y) => digits(y) === digits(x));
    const others = who.length && o.was ? (wvPpReadBy(o.was) || []).filter((x) => !is(who, x) && is(o.ids || [], x)) : [];
    if (!others.length || !o.was) return first(got, o);
    const all = Array.isArray(o.was.works) ? (o.was.works as Array<WvPpWork | null>).filter((w): w is WvPpWork => !!w) : [];
    const by = (l: readonly string[]) => { const d = new Set(l.map(digits)); return (w: WvPpWork) => wvPpWorkBy(w).some((a) => d.has(a)); }, theirs = by(others), asked = by(who);
    // The list of before as those asked have it: how far back by them alone.
    const cut = Math.max(0, ...wvPpReach(o.was, who)), a = first(got, { ...o, was: { works: all.filter((w) => asked(w) || !theirs(w)), worksFrom: cut } });
    const now = new Map(a.works.map((w) => [w.id, w])), more = all.filter((w) => theirs(w) && !now.has(w.id));
    for (const w of all) { const n = now.get(w.id); if (n && n !== w) now.set(w.id, wvPpOwnKept(n, w, who)); }
    const works = newest([...now.values(), ...more]), back = wvPpReach(o.was, others), worksFrom = Math.max(a.worksFrom, ...back);
    // How many there are is known when all of the others' were read.
    const worksCount = !worksFrom ? works.length : back.some(Boolean) || !a.worksCount ? 0 : a.worksCount + more.length;
    return { works, worksCount, worksFrom, older: a.older || more.length > 0, start: a.start, worksBy: [...who, ...others], worksBack: Object.fromEntries([...who.map((x) => [digits(x), a.worksFrom]), ...others.map((x, i) => [digits(x), back[i]])]) };
}
/** `now`, read by the profiles `who`, instead of `was`: a profile not asked that signs it past its kept authors still does. */
function wvPpOwnKept(now: WvPpWork, was: WvPpWork, who: readonly string[]): WvPpWork {
    const by = wvPpWorkBy(now), more = String(was.own || "").split(" ").filter((a) => a && !by.includes(a) && !who.some((x) => digits(x) === a));
    return more.length ? { ...now, own: [now.own, ...more].filter(Boolean).join(" ") } : now;
}
function first(got: readonly WvPpWork[], o: { total: number; whole: boolean; short?: boolean; was?: Kept | null; same?: boolean; wasYear?: number }): { works: WvPpWork[]; worksCount: number; worksFrom: number; older: boolean; start: number } {
    const now = wvPpOnce(got), start = wvPpOldest(now);
    if (o.whole || (!start && !o.short)) return { works: now, worksCount: now.length, worksFrom: 0, older: false, start: 0 };
    const ids = new Set(now.map((w) => w.id));
    const old = (o.was && Array.isArray(o.was.works) ? o.was.works as Array<WvPpWork | null> : []).filter((w): w is WvPpWork => !!w && !ids.has(w.id) && (!!o.short || yearOf(w) <= start));
    const works = newest(now.concat(old));
    // No gap between the two only when the list of before was read after the year these stop at.
    const joined = old.some((w) => yearOf(w) <= start) && !!o.same && (o.wasYear || 0) > start, cut = joined ? wvPpCutOf(o.was) : null;
    const worksFrom = !joined ? start : cut ? Math.min(cut.from, start) : 0;
    // As many as OpenAlex has, all just read: that is all of them. With works of before among them it says nothing: some may be
    // gone from OpenAlex, and how many are left to read is not known (review 12271328-2, M1; people-rest.unit.ts).
    // But for a whole list of 1.3.x, which does not say by whom it was read: with as many as OpenAlex has, whole still.
    const unsaid = !!o.was && !Array.isArray(o.was.worksBy) && o.was.worksFrom === undefined && !wvPpCutOf(o.was) && (o.wasYear || 0) > start;
    const all = o.total > 0 && o.total <= (unsaid ? works : now).length;
    return { works, worksCount: !worksFrom || all ? works.length : o.total > works.length ? o.total : 0, worksFrom: all ? 0 : worksFrom, older: old.length > 0, start };
}

/** The works of `cache` a reading by the profiles `who` of the years up to `start` gives again (`in`), and the others (`out`): of
 *  newer years, or by other profiles alone. A work that does not name its authors' profiles is `who`'s when no other profile
 *  was asked. */
export function wvPpWalkSplit(cache: Kept, who: readonly string[], start: number): { in: WvPpWork[]; out: WvPpWork[] } {
    const w = new Set(who.map(digits)), all = (wvPpReadBy(cache) || who).every((x) => w.has(digits(x))), out: { in: WvPpWork[]; out: WvPpWork[] } = { in: [], out: [] };
    for (const x of Array.isArray(cache.works) ? cache.works as Array<WvPpWork | null> : []) {
        if (!x) continue;
        const theirs = all || wvPpWorkBy(x).some((a) => w.has(a)), y = yearOf(x);
        out[theirs && (start === WV_PP_YEAR_NONE || (y && y <= start)) ? "in" : "out"].push(x);
    }
    return out;
}
/** Before a reading by `who` from `start`, which OpenAlex counts `count` works in: how many works not read yet are of the other
 *  profiles alone. -1: not known. */
export function wvPpWalkLeft(cache: Kept, who: readonly string[], start: number, count: number): number {
    const others = (wvPpReadBy(cache) || who).filter((x) => !who.some((y) => digits(y) === digits(x)));
    if (!wvPpReach(cache, others).some(Boolean)) return 0;
    const total = Number(cache.worksCount) || 0, had = Array.isArray(cache.works) ? cache.works.length : 0;
    if (!total || !count) return -1;
    // Never read: none of them is in that count yet.
    const theirs = wvPpReach(cache, who).every((y) => y === WV_PP_YEAR_NONE) ? 0 : Math.max(0, count - wvPpWalkSplit(cache, who, start).in.length);
    return total - had - theirs > 0 ? total - had - theirs : -1;
}

/** The list while the rest is read. `walk`: every work read, by the profiles `who`, of the years up to `start`, which OpenAlex
 *  counts `count` works in, less those left out (0: it did not say); `ended`: the last page was reached; `left`: wvPpWalkLeft
 *  before the first page. A work of before that the whole reading did not give is gone from OpenAlex's list; one of a profile it
 *  did not ask for stays, and so does how far that profile's were read. */
export function wvPpWorksRest(cache: Kept, walk: readonly WvPpWork[], o: { who: readonly string[]; start: number; count: number; ended: boolean; left?: number }): { works: WvPpWork[]; worksCount: number; worksFrom: number; worksBy: string[]; worksBack: Record<string, number> } {
    const was = new Map((Array.isArray(cache.works) ? cache.works as Array<WvPpWork | null> : []).map((w) => [w && w.id, w]));
    const read = new Map(wvPpOnce(walk).map((w) => { const old = was.get(w.id); return [w.id, old ? wvPpOwnKept(w, old, o.who) : w]; })), had = wvPpWalkSplit(cache, o.who, o.start), fresh = (w: WvPpWork) => !read.has(w.id);
    const known = wvPpReadBy(cache) || o.who, isWho = (x: string) => o.who.some((y) => digits(y) === digits(x));
    const older = o.ended ? [] : had.in.filter(fresh), works = newest([...had.out.filter(fresh), ...read.values(), ...older]);
    // What the count says is all of it is all of it.
    const more = o.ended ? 0 : o.count - read.size - older.length, whole = o.ended || (o.count > 0 && more <= 0);
    const reached = Math.min(wvPpOldest([...read.values()]) || o.start, o.start);
    const by = [...known, ...o.who.filter((x) => !known.some((y) => digits(y) === digits(x)) && (whole || wvPpOldest([...read.values()])))], reach = wvPpReach(cache, by);
    const worksBack: Record<string, number> = {};
    by.forEach((x, i) => { worksBack[digits(x)] = !isWho(x) ? reach[i] : whole ? 0 : Math.min(reach[i], reached); });
    const worksFrom = Math.max(0, ...Object.values(worksBack)), left = o.left || 0;
    return { works, worksBy: by, worksBack, worksFrom, worksCount: !worksFrom ? works.length : left < 0 || (!o.count && !whole) ? 0 : works.length + Math.max(0, more) + left };
}

/** The grants `named` (each once, the latest word first) counted over `works`: how many of them name each, `ids` the profiles
 *  asked by. A work read before its grants were kept (`gr`) does not say: a grant counts then at least as many as before. */
export function wvPpGrantsOver(named: readonly WvPpPaperGrant[], works: readonly WvPpWork[], ids: readonly string[]): WvPpPaperGrant[] {
    const by = new Map<string, WvPpWork[]>(), old = works.some((w) => w.gr === undefined), many = ids.length > 1;
    for (const w of works) for (const g of (w.gr || "").split(" ")) if (g) { const l = by.get(g); if (l) l.push(w); else by.set(g, [w]); }
    const out = new Map<string, WvPpPaperGrant>();
    for (const g of named) {
        if (out.has(g.id)) continue;
        const on = by.get(g.id) || [];
        if (!on.length && !old) continue;
        const n = old ? Math.max(on.length, g.n) : on.length;
        out.set(g.id, { ...g, n, ...(many && on.length === n ? { asked: on.map((w) => { const a = new Set(wvPpWorkBy(w)); return ids.filter((x) => a.has(x.replace(/\D/g, ""))).join(" "); }) } : {}) });
    }
    return [...out.values()].sort((a, b) => b.n - a.n);
}

/** The lines that hatch a box `w` by `h` at (`x`, `y`), from the lower left to the upper right, `step` px apart: an SVG path.
 *  A pattern, not a tone: readable without colour. */
export function wvPpHatch(x: number, y: number, w: number, h: number, step: number): string {
    let d = "";
    for (let c = step; c < w + h; c += step) {
        // The line x + (h - y) = c, cut at the box.
        const x0 = Math.max(0, c - h), x1 = Math.min(w, c);
        d += "M" + (x + x0) + " " + (y + h - (c - x0)) + "L" + (x + x1) + " " + (y + h - (c - x1));
    }
    return d;
}
