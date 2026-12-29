// The papers a researcher's page is about (scope140; MJT 2026-12-22 15:46: "the filter buttons to select only from my
// library or all should be at the top right, so that all the data presented below can be seen either from only my library
// or the whole perspective").
//
// One choice, one state: the Library criterion of the Publications funnel (people.ts WorksFilter, `kind`: the
// References' three marks), read and set here as two parts of one total -- in your libraries, only online -- and its
// Type (typescope141). And one
// way of counting: the overview counts the rows of the Publications list, each paper once, so that a bar, a co-author or
// a journal shows in the list exactly the number it says.
//
// Knows no Zotero: people-scope.ts (modules) reads the items.

import { wvOaNobodysName } from "./openalex";
import { wvPpFold, wvPpLastKey, wvPpSplitName } from "./people-record";
import { WvPwAuthor, WvPwCaps, WvPwPerson, WvPwSummary, WV_PW_CAPS, wvPwChipsOf, wvPwColls, wvPwNameFits, wvPwPeopleSteps } from "./people-works";
import { wvCbRun, wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";

export type WvScPart = "lib" | "oa";
/** The marks each part is made of. "lib": a copy in a library Zotero has not loaded, of which no more is known. */
export const WV_SC_KINDS: Record<WvScPart, readonly string[]> = { lib: ["pdf", "nopdf", "lib"], oa: ["web"] };
/** The marks a choice is made of. "lib" is never one: it follows the whole part (`holds`), as a paper not loaded yet has a
 *  file or has none. */
export const WV_SC_PICK: Record<WvScPart, readonly string[]> = { lib: ["pdf", "nopdf"], oa: ["web"] };
export const WV_SC_PARTS: readonly WvScPart[] = ["lib", "oa"];

/** One criterion of the funnel, its included and excluded values. */
export interface WvScPick { inc: readonly string[]; exc: readonly string[] }
/** The choice: the marks, and the item types (typescope141; MJT 2026-12-23 11:43: "I want to be able to filter only the
 *  journal articles"), the funnel's Type. */
export interface WvScKinds extends WvScPick { types?: WvScPick }

/** The marks `list` holds a paper of mark `kind`: a copy not loaded only when they are the whole part, never by one mark
 *  alone ("with its PDF"), which nobody knows of it yet. */
const holds = (list: readonly string[], kind: string): boolean => (kind === "lib" ? WV_SC_PICK.lib.every((k) => list.includes(k)) : list.includes(kind));

/** The chosen marks let a paper of mark `kind` through (or the chosen types one of type `kind`). */
export function wvScPass(cur: WvScPick, kind: string): boolean {
    return (!cur.inc.length || holds(cur.inc, kind)) && !holds(cur.exc, kind);
}
export function wvScTypePass(cur: WvScKinds, type: string | undefined): boolean { return !cur.types || wvScPass(cur.types, type || ""); }
/** The whole choice lets the paper through. */
export function wvScTake(cur: WvScKinds, p: { kind: string; type?: string }): boolean { return wvScPass(cur, p.kind) && wvScTypePass(cur, p.type); }

/** A part as its chip shows it: `n` its papers, `shown` those the choice lets through, `state` "in" (only this part),
 *  "out" (hidden), "some" (a finer choice made in the funnel: only one of its marks) or "". */
export interface WvScChip { n: number; shown: number; state: "in" | "out" | "some" | "" }

/** `has`: the marks some paper has, whatever types are chosen (`counts` may be of those types only). */
export function wvScChip(part: WvScPart, cur: WvScPick, counts: Readonly<Record<string, number>>, has: Readonly<Record<string, number>> = counts): WvScChip {
    // A mark no paper has says nothing of the choice, unless the part has none at all.
    const all = WV_SC_KINDS[part], had = all.filter((k) => has[k]);
    const kinds = had.length ? had : all;
    const sum = (ks: readonly string[]) => ks.reduce((n, k) => n + (counts[k] || 0), 0);
    const pass = kinds.filter((k) => wvScPass(cur, k));
    const out = kinds.every((k) => holds(cur.exc, k)), chosen = kinds.some((k) => holds(cur.inc, k));
    const state = out ? "out" : pass.length && pass.length < kinds.length ? "some" : chosen && pass.length ? "in" : "";
    return { n: sum(kinds), shown: sum(pass), state };
}

/** No mark and no type chosen or hidden: every paper. */
export function wvScAll(cur: WvScKinds): boolean { return !cur.inc.length && !cur.exc.length && (!cur.types || (!cur.types.inc.length && !cur.types.exc.length)); }

/** The marks a press on a part's chip in `state` picks: the whole part, whatever marks its papers have now, so that the
 *  choice is as whole on another researcher; the press that takes the choice back, the marks it holds. */
export function wvScPress(part: WvScPart, cur: WvScPick, state: WvScChip["state"], alt: boolean): string[] {
    const held = alt ? (state === "out" ? cur.exc : []) : state === "in" ? cur.inc : [];
    const mine = held.filter((k) => WV_SC_PICK[part].includes(k));
    return mine.length ? mine : [...WV_SC_PICK[part]];
}

/** The marks `vals` in the fewest names: a part when every mark it has here is among them (the same rule as its chip's),
 *  else the marks themselves. */
export function wvScNames(vals: readonly string[], counts: Readonly<Record<string, number>>): Array<{ part: WvScPart } | { kind: string }> {
    const out: Array<{ part: WvScPart } | { kind: string }> = [];
    for (const part of WV_SC_PARTS) {
        const all = WV_SC_KINDS[part], had = all.filter((k) => counts[k]);
        const mine = vals.filter((k) => all.includes(k));
        if (!mine.length) continue;
        if ((had.length ? had : all).every((k) => holds(mine, k))) out.push({ part });
        else for (const kind of mine) out.push({ kind });
    }
    return out;
}

/** An author of a paper as OpenAlex gives them. */
export interface WvScOaAuthor { name: string; id: string }

/** One paper of the list, as the overview counts it. `type`: its item type, "" unknown; `authors`: every author; `coll`: the collections of its copies;
 *  `mine` / `groups`: a copy in My Library, in a group library. */
export interface WvScPaper { kind: string; type?: string; year: number | null; venue: string; authors: WvPwAuthor[]; coll: number[]; mine: boolean; groups: boolean; copies: number; src?: WvScSrc }

/** Where a paper of the list is known from: OpenAlex's list, Europe PMC's own (OpenAlex lacks it), else your libraries alone. */
export type WvScSrc = "oa" | "epmc" | "lib";
/** The papers by where they come from (MJT 2026-12-25 18:21: "I still don't know where the 1434 publications are from?"):
 *  every paper in one of the parts, so that they add up to the total. "oalib": from OpenAlex and in your libraries too. */
export type WvScFromPart = "oalib" | "oa" | "lib" | "epmclib" | "epmc";
export const WV_SC_FROM: readonly WvScFromPart[] = ["oalib", "oa", "lib", "epmclib", "epmc"];
export function wvScFrom(papers: ReadonlyArray<Pick<WvScPaper, "kind" | "src">>): Record<WvScFromPart, number> {
    const n: Record<WvScFromPart, number> = { oalib: 0, oa: 0, lib: 0, epmclib: 0, epmc: 0 };
    for (const p of papers) {
        const src = p.src || "oa";
        n[src === "lib" ? "lib" : WV_SC_KINDS.lib.includes(p.kind) ? (src === "oa" ? "oalib" : "epmclib") : src]++;
    }
    return n;
}

const letters = (s: string): number => s.replace(/[^\p{L}]/gu, "").length;
const words = (s: string): string[] => wvPpFold(s).split(" ").filter((w) => w.length > 1);

/** A word of two last names is the same. */
export const wvScLastShared = (a: string, b: string): boolean => words(a).some((w) => words(b).includes(w));

/** The authors of papers known from OpenAlex (`oa`) and from their copies in your libraries (`copies`: each copy's
 *  authors), each person once per paper, under their fullest name:
 *  - one paper's "Wang, J." in your library and "Jing Wang" on OpenAlex are one person, so your library's initials never
 *    make a second co-author of them;
 *  - an OpenAlex id is one person wherever it signs, under the fullest name it has;
 *  - "Anonymous", kept from OpenAlex before the name printed on the paper was read (lib/openalex.ts wvOaAuthorName), is the
 *    one your library has at the same place, and its profile nobody's;
 *  - `selfIds`, the researcher's own OpenAlex ids, tell them from a namesake who signs the same paper;
 *  - `oneOf`: a profile known to be the same person as another (a researcher of the tab has both), under that other's id.
 *  A last name alone never joins two people. */
type ScPapers = ReadonlyArray<{ oa: WvScOaAuthor[]; copies: Array<Array<{ last: string; first: string }>> }>;
export function wvScAuthors(papers: ScPapers, selfIds: ReadonlySet<string>, oneOf?: ReadonlyMap<string, string>): WvPwAuthor[][] { return wvCbRun(wvScAuthorsSteps(papers, selfIds, oneOf)); }
/** wvScAuthors in steps (lib/ref-citedby.ts). */
export function* wvScAuthorsSteps(papers: ScPapers, selfIds: ReadonlySet<string>, oneOf?: ReadonlyMap<string, string>): WvCbSteps<WvPwAuthor[][]> {
    const clk = wvStepClock();
    interface Named extends WvPwAuthor { id: string }
    const best = new Map<string, { last: string; first: string }>();
    const cut = new Map<string, { last: string; first: string }>();
    const split = (name: string) => { let n = cut.get(name); if (!n) cut.set(name, n = wvPpSplitName(name)); return n; };
    const read = (p: ScPapers[number]): Named[] => {
        const bySelf = p.oa.some((a) => selfIds.has(a.id));
        const list: Named[] = p.oa.map((o) => (wvOaNobodysName(o.name) && !selfIds.has(o.id) ? { name: o.name, id: "" } : o)).map((a) => Object.assign({}, split(a.name), { id: (oneOf && oneOf.get(a.id)) || a.id, self: !a.id || !bySelf ? undefined : selfIds.has(a.id) }));
        const byLast = new Map<string, Named[]>();
        const put = (a: Named) => { const k = wvPpLastKey(a.last, a.first), l = byLast.get(k); if (!l) byLast.set(k, [a]); else if (!l.includes(a)) l.push(a); };
        for (const a of list) put(a);
        const oaN = list.length;
        for (const copy of p.copies) {
            copy.forEach((c, i) => {
                if (!String(c.last || "").trim()) return;
                const fits = (byLast.get(wvPpLastKey(c.last, c.first)) || []).filter((a) => wvPwNameFits(a.last, a.first, c.last, c.first));
                // The same place in a list of the same length, with a word of the last name in common: one person whose
                // name the two split differently ("van der Meld, D." and "Devrin Meld").
                const at = !fits.length && copy.length === oaN ? list[i] : null;
                if (at && wvScLastShared(at.last, c.last)) {
                    if (letters(c.first) > letters(at.first) && wvPwNameFits("x", at.first, "x", c.first)) { at.last = c.last; at.first = c.first; put(at); }
                    return;
                }
                if (at && wvOaNobodysName(at.first + " " + at.last)) { at.last = c.last; at.first = c.first; put(at); return; }
                if (fits.length > 1) return;
                if (!fits.length) { const a: Named = { last: c.last, first: c.first, id: "" }; list.push(a); put(a); return; }
                if (letters(c.first) > letters(fits[0].first)) { fits[0].last = c.last; fits[0].first = c.first; }
            });
        }
        for (const a of list) {
            if (!a.id) continue;
            const b = best.get(a.id);
            if (!b || letters(a.first) > letters(b.first)) best.set(a.id, { last: a.last, first: a.first });
        }
        return list;
    };
    const named = (a: Named): WvPwAuthor => {
        const b = a.id ? best.get(a.id) : undefined;
        const out: WvPwAuthor = { last: (b || a).last, first: (b || a).first };
        if (a.self !== undefined) out.self = a.self;
        if (a.id) out.id = a.id;
        return out;
    };
    const lists: Named[][] = [], out: WvPwAuthor[][] = [];
    for (const p of papers) { lists.push(read(p)); if (clk.over()) { yield; clk.resumed(); } }
    for (const l of lists) { out.push(l.map(named)); if (clk.over()) { yield; clk.resumed(); } }
    return out;
}

/** A co-author as the filter names them (people-wfilter.ts): "Last, First"; the second one of a name with their profile, "Last, First (A3)". */
export const wvScCoKey = (p: { last: string; first: string; twin?: string }): string => p.last + ", " + p.first + (p.twin ? " (" + p.twin + ")" : "");

/** The papers counted: their co-authors told apart ONCE, over all of them, so that a person is the same one whatever part
 *  is chosen. `co[i]`: the keys of paper i's co-authors, those surely its (WvPwPerson.works), what the list's filter reads:
 *  a chip shows as many papers as it says. */
export interface WvScModel { papers: WvScPaper[]; people: WvPwPerson[]; co: Array<Set<string>>; keys: Set<string> }

export function wvScModel(papers: WvScPaper[], self: Array<{ last: string; first: string }>): WvScModel { return wvCbRun(wvScModelSteps(papers, self)); }
/** wvScModel in steps (lib/ref-citedby.ts). */
export function* wvScModelSteps(papers: WvScPaper[], self: Array<{ last: string; first: string }>): WvCbSteps<WvScModel> {
    const people = yield* wvPwPeopleSteps(papers.map((p) => p.authors), self), clk = wvStepClock();
    const co = papers.map(() => new Set<string>()), keys = new Set<string>();
    for (const p of people) {
        const k = wvScCoKey(p);
        keys.add(k);
        for (const i of p.works) co[i].add(k);
        if (clk.due()) { yield; clk.resumed(); }
    }
    return { papers, people, co, keys };
}

/** The model in one text: two readings with the same one draw the same overview, whatever is chosen. In steps. */
export function* wvScSigSteps(m: WvScModel): WvCbSteps<string> {
    const clk = wvStepClock(), out: string[] = [];
    for (const p of m.papers) {
        out.push([p.kind, p.type || "", p.year || "", p.venue, p.coll.join(" "), p.mine ? 1 : 0, p.groups ? 1 : 0, p.copies, p.src || ""].join("\u0001"));
        if (clk.due()) { yield; clk.resumed(); }
    }
    out.push("");
    for (const p of m.people) {
        out.push([p.last, p.first, p.ambiguous ? 1 : 0, p.works.size, p.also.size].join("\u0001"));
        if (clk.due()) { yield; clk.resumed(); }
    }
    return out.join("\n");
}

/** The papers per mark; with `cur`, those of the types it lets through: what a click on a part gives. */
export function wvScCounts(m: { papers: ReadonlyArray<{ kind: string; type?: string }> }, cur?: WvScKinds): Record<string, number> {
    const out: Record<string, number> = {};
    for (const p of m.papers) if (!cur || wvScTypePass(cur, p.type)) out[p.kind] = (out[p.kind] || 0) + 1;
    return out;
}

/** The item types of the papers: `all` of each, `n` those the chosen marks let through (what a click gives), `state` "in" (chosen), "out"
 *  (hidden) or "". The most frequent of ALL the papers first, so that a choice of marks moves none under the pointer; the
 *  unknown one last. A type chosen that no paper has any more stays (0), as in the funnel. */
export interface WvScType { type: string; all: number; n: number; state: "in" | "out" | "" }
export function wvScTypes(papers: ReadonlyArray<{ kind: string; type?: string }>, cur: WvScKinds): WvScType[] {
    const pick = cur.types || { inc: [], exc: [] }, all = new Map<string, number>(), n = new Map<string, number>();
    for (const p of papers) {
        const t = p.type || "";
        all.set(t, (all.get(t) || 0) + 1);
        if (wvScPass(cur, p.kind)) n.set(t, (n.get(t) || 0) + 1);
    }
    for (const t of [...pick.inc, ...pick.exc]) if (!all.has(t)) all.set(t, 0);
    return [...all.entries()].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .map(([type, every]) => ({ type, all: every, n: n.get(type) || 0, state: pick.exc.includes(type) ? "out" : pick.inc.includes(type) ? "in" : "" }));
}

/** How many of the page's `n` item types, the most frequent first, have a button of their own beside the parts: as many as
 *  the row holds (MJT 2026-12-25 18:16, a "+5" beside 180 px of free room: "looks broken"). `fits(k)`: the row holds the
 *  first `k` buttons, and the "+N" of the rest when `k` is not all of them -- so all are tried first, the "+N" gone with
 *  the last one, then the most that leave it its place. Null: not even "+N" alone. */
export function wvScTypesShown(n: number, fits: (k: number) => boolean): number | null {
    if (fits(n)) return n;
    if (!n || !fits(0)) return null;
    let lo = 0, hi = n;   // `lo` fits, `hi` does not
    while (hi - lo > 1) { const k = (lo + hi) >> 1; if (fits(k)) lo = k; else hi = k; }
    return lo;
}

/** The part of the papers that is in your libraries (MJT 2026-12-22 19:02, "the percentage of all the papers that you have
 *  in your libraries"): `n` of `of`. A list read in part has a share only of the years it holds whole, those after `from`:
 *  before them your papers stand alone, and would be most of it (MJT 2026-12-23 11:42). */
export function wvScShare(papers: ReadonlyArray<Pick<WvScPaper, "kind" | "year">>, from = 0): { n: number; of: number } {
    const on = from ? papers.filter((p) => (p.year || 0) > from) : papers;
    return { n: on.filter((p) => WV_SC_KINDS.lib.includes(p.kind)).length, of: on.length };
}

/** `n` of `of` in whole percents as `locale` writes them: never 100 while one is missing, never 0 while there is one. */
export function wvScPercent(n: number, of: number, locale: string): string {
    if (!(of > 0)) return "";
    const p = 100 * n / of;
    const say = (v: number): string => {
        try { return new Intl.NumberFormat(locale || "en-US", { style: "percent", maximumFractionDigits: 0 }).format(v / 100); }
        catch (e) { return v + "%"; }
    };
    if (n > 0 && p < 1) return "<" + say(1);
    return say(n < of ? Math.min(99, Math.round(p)) : 100);
}

/** What the overview shows of the papers the choice `cur` lets through, in the shape of the block of your libraries
 *  (lib/people-works.ts wvPwSummarize), each year with its papers in your libraries (`lib`). `collName`: a collection's
 *  name. Every list, whatever the choice: the most papers first, then by name. */
export function wvScSummary(m: WvScModel, cur: WvScKinds, caps?: WvPwCaps, collName?: (id: number) => string): WvPwSummary {
    const cap = Object.assign({}, WV_PW_CAPS, caps || {});
    const on = new Set<number>();
    m.papers.forEach((p, i) => { if (wvScTake(cur, p)) on.add(i); });
    const shown = m.papers.filter((_p, i) => on.has(i));
    const per = new Map<number, { year: number; n: number; lib: number }>();
    const ven = new Map<string, { key: string; n: number; forms: Map<string, number> }>(), keyOf = new Map<string, string>();
    const col = new Map<number, number>();
    for (const p of shown) {
        if (p.year) {
            const y = per.get(p.year) || { year: p.year, n: 0, lib: 0 };
            y.n++;
            if (p.kind !== "web") y.lib++;
            per.set(p.year, y);
        }
        const v = String(p.venue || "").trim();
        let key = v ? keyOf.get(v) : "";
        if (key === undefined) keyOf.set(v, key = wvPpFold(v));
        if (key) {
            const e = ven.get(key) || { key, n: 0, forms: new Map<string, number>() };
            e.n++;
            e.forms.set(v, (e.forms.get(v) || 0) + 1);
            ven.set(key, e);
        }
        for (const id of new Set(p.coll)) col.set(id, (col.get(id) || 0) + 1);
    }
    const years = [...per.values()].sort((a, b) => a.year - b.year);
    const count = (s: ReadonlySet<number>): number => { if (shown.length === m.papers.length) return s.size; let n = 0; for (const i of s) if (on.has(i)) n++; return n; };
    const people = m.people.map((p) => ({ p, n: count(p.works), also: count(p.also) })).filter((x) => x.n);
    const venues = [...ven.values()].sort((a, b) => (b.n - a.n) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)).slice(0, cap.venues).map((e) => {
        let name = "", most = 0;
        for (const [form, n] of e.forms) if (n > most) { name = form; most = n; }
        return { name, n: e.n };
    });
    return {
        from: wvScFrom(shown),
        items: shown.reduce((n, p) => n + p.copies, 0), works: shown.length,
        mine: shown.filter((p) => p.mine).length, groups: shown.filter((p) => p.groups).length,
        first: years.length ? years[0].year : null, last: years.length ? years[years.length - 1].year : null,
        years, coauthors: wvPwChipsOf(people, cap.coauthors), venues,
        collections: wvPwColls(col, collName).slice(0, cap.collections),
        totals: { coauthors: people.length, venues: ven.size, collections: col.size }, latest: [], libs: [],
    };
}
