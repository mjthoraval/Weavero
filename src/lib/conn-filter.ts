// The filter line above the map of the Connections window (modules/connections-filter.ts): which papers show, and what its
// funnel offers (MJT 2026-12-25 18:49, "Add some filters above the graph"). Pure: no Zotero, no document.
//
// As everywhere in Weavero: a click shows only these, another one adds to them, Alt+click hides, the same again lets go
// (lib/scope-chip.ts wvScopeNext). Inside a group one of the chosen values is enough and none may be hidden; every group,
// the words and the kinds must fit. What is not known of a paper is no value: choosing one hides that paper, hiding one
// keeps it. The tiles (green, blue, ring) are the lists' own state, kept by refs.ts, not here.

import { wvLfChipsNone, wvLfParse, wvLfPass, wvLfQueryEmpty } from "./list-filter";
import type { WvLfRow } from "./list-filter";
import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import { wvScopeNext } from "./scope-chip";
import type { WvScopeState } from "./scope-chip";

/** The funnel's groups besides the years, in their order. */
export const WV_CF_GROUPS = ["type", "journal", "author", "collection", "tag", "mine", "least", "unsure", "retracted"] as const;
export type WvCfGroup = typeof WV_CF_GROUPS[number];
/** One value alone divides the papers: annotated, has a note; cited by at least N; uncertain; retracted (the section's Overview alone offers it). */
const ALONE: ReadonlySet<WvCfGroup> = new Set(["mine", "least", "unsure", "retracted"]);
/** The numbers of "Cited by at least N". */
export const WV_CF_LEAST = [2, 5, 10, 20, 50];

/** Years, both ends in it. */
export type WvCfSpan = [number, number];
export interface WvCfState {
    /** The search field's text (lib/list-filter.ts wvLfParse). */
    text: string;
    kinds: WvScopeState;
    /** `at`: the bar pressed first, where a Shift+click's span starts. */
    years: { inc: WvCfSpan[]; exc: WvCfSpan[]; at: WvCfSpan | null };
    of: { [G in WvCfGroup]?: WvScopeState };
}
/** What the filter knows of one row. */
export interface WvCfFact {
    /** The work: the same for every row of it. */
    paper: string;
    /** The first links it is reached by from the paper in the center. */
    kinds: string[];
    /** Its words, folded (WvLfRow.hay). */
    hay: string;
    /** 0: not known. */
    year: number;
    /** How many of the user's papers cite it; undefined: not known. */
    cites: number | undefined;
    /** An item link or a backlink: only the kinds say whether it shows, never its year, its journal and so on. */
    link?: boolean;
    /** What the user has of it: with a PDF, without, or not theirs (lib/overview.ts); undefined: not asked. */
    have?: "pdf" | "lib" | "web";
    of: { [G in WvCfGroup]?: string[] };
}

const NONE: WvScopeState = { inc: [], exc: [] };
const on = (s: { inc: unknown[]; exc: unknown[] } | undefined): boolean => !!s && s.inc.length + s.exc.length > 0;

/** The span typed in the two fields; `from` or `to` 0: open at that end. Neither: no years chosen. */
export function wvCfYears(st: WvCfState, from: number, to: number): WvCfState {
    const lo = from || 1, hi = to || 9999;
    return { ...st, years: { inc: from || to ? [[Math.min(lo, hi), Math.max(lo, hi)]] : [], exc: st.years.exc, at: null } };
}

export function wvCfNone(): WvCfState { return { text: "", kinds: { inc: [], exc: [] }, years: { inc: [], exc: [], at: null }, of: {} }; }

/** Is a part of the funnel's popup on? */
export function wvCfFunnelOn(st: WvCfState): boolean { return on(st.years) || WV_CF_GROUPS.some((g) => on(st.of[g])); }
export function wvCfActive(st: WvCfState): boolean { return !wvLfQueryEmpty(wvLfParse(st.text)) || on(st.kinds) || wvCfFunnelOn(st); }

/** What the state asks for, as a string: the same for two that ask the same. */
export function wvCfSig(st: WvCfState): string {
    return JSON.stringify([wvLfParse(st.text), st.kinds.inc, st.kinds.exc, st.years.inc, st.years.exc, WV_CF_GROUPS.map((g) => { const s = st.of[g] || NONE; return [s.inc, s.exc]; })]);
}
export function wvCfSame(a: WvCfState, b: WvCfState): boolean { return wvCfSig(a) === wvCfSig(b); }

/** The state after a click (`alt`: Alt+click) on `key` of `group`. */
export function wvCfClick(st: WvCfState, group: WvCfGroup, key: string, alt: boolean): WvCfState {
    const was = st.of[group] || NONE;
    let next = wvScopeNext(was, key, alt);
    // At least 2 and at least 5 is at least 5: one number shown, one hidden.
    if (group === "least") next = { inc: next.inc.slice(-1), exc: next.exc.slice(-1) };
    return { ...st, of: { ...st.of, [group]: next } };
}

const meet = (a: WvCfSpan, b: WvCfSpan): boolean => a[0] <= b[1] && b[0] <= a[1];

/** The state after a click on the bar of the years `bar`: chosen, or let go with the span it is in; `alt` hides. With `shift`,
 *  the span from the bar pressed before to this one, in the place of the last one. A bar hidden inside years that are chosen: those
 *  years without it; a press on it brings it back. */
export function wvCfYear(st: WvCfState, bar: WvCfSpan, how: { alt: boolean; shift: boolean }): WvCfState {
    const Y = st.years, from = how.shift ? Y.at : null;
    // A hidden bar: either press brings it back (lib/tri-state.ts).
    if (!from && Y.exc.some((s) => meet(s, bar))) return { ...st, years: { inc: Y.inc, exc: Y.exc.filter((s) => !meet(s, bar)), at: null } };
    const mine = how.alt ? Y.exc : Y.inc, other = how.alt ? Y.inc : Y.exc;
    let span = bar, rest: WvCfSpan[], at: WvCfSpan | null = bar;
    if (from) {
        span = [Math.min(from[0], bar[0]), Math.max(from[1], bar[1])];
        // Hidden years that reach beyond the span stay a span of their own: dropped, their other years came back; joined, the next Shift+click took them all.
        rest = mine.filter((s) => !meet(s, from) && (how.alt ? s[0] < span[0] || s[1] > span[1] : !meet(s, span)));
        at = from;
    }
    else {
        rest = mine.filter((s) => !meet(s, bar));
        if (rest.length < mine.length) { span = [1, 0]; at = null; }
    }
    const now = span[0] <= span[1] ? [...rest, span] : rest, left = other.filter((s) => (how.alt ? s[0] < span[0] || s[1] > span[1] : !meet(s, span)));
    return { ...st, years: how.alt ? { inc: left, exc: now, at } : { inc: now, exc: left, at } };
}

/** One thing chosen, or hidden (`out`): the years of `span`, or a value of a group. */
export interface WvCfPick { part: "year" | WvCfGroup; key: string; out: boolean; span?: WvCfSpan }
/** All that is chosen in the funnel's groups, the years first; in each, the chosen ones before the hidden ones. */
export function wvCfPicks(st: WvCfState): WvCfPick[] {
    const years = (l: WvCfSpan[], out: boolean): WvCfPick[] => l.slice().sort((a, b) => a[0] - b[0]).map((span) => ({ part: "year", key: span.join("-"), out, span }));
    return [...years(st.years.inc, false), ...years(st.years.exc, true), ...WV_CF_GROUPS.flatMap((part) => { const s = st.of[part] || NONE; return [...s.inc.map((key) => ({ part, key, out: false })), ...s.exc.map((key) => ({ part, key, out: true }))]; })];
}
/** The state without `p`, the others as they are. */
export function wvCfDrop(st: WvCfState, p: WvCfPick): WvCfState {
    if (p.part === "year") {
        const less = (l: WvCfSpan[], out: boolean): WvCfSpan[] => (out === p.out ? l.filter((s) => s.join("-") !== p.key) : l), Y = st.years;
        // A Shift+click starts where a bar was pressed: not from years let go.
        return { ...st, years: { inc: less(Y.inc, false), exc: less(Y.exc, true), at: Y.at && p.span && meet(Y.at, p.span) ? null : Y.at } };
    }
    const s = st.of[p.part] || NONE, less = (l: string[]): string[] => l.filter((k) => k !== p.key);
    return { ...st, of: { ...st.of, [p.part]: p.out ? { inc: s.inc, exc: less(s.exc) } : { inc: less(s.inc), exc: s.exc } } };
}

/** Of what is chosen, only `keys`: "text", "kind references", "tile pdf", and "year 1990-1999" or "tag foam" as in wvCfPicks. */
export function wvCfOnly(a: { st: WvCfState; tiles: WvScopeState }, keys: ReadonlySet<string>): { st: WvCfState; tiles: WvScopeState } {
    const less = (s: WvScopeState, of: string): WvScopeState => ({ inc: s.inc.filter((k) => keys.has(of + " " + k)), exc: s.exc.filter((k) => keys.has(of + " " + k)) });
    let st: WvCfState = { ...a.st, text: keys.has("text") ? a.st.text : "", kinds: less(a.st.kinds, "kind") };
    for (const p of wvCfPicks(st)) if (!keys.has(p.part + " " + p.key)) st = wvCfDrop(st, p);
    return { st, tiles: less(a.tiles, "tile") };
}
/** Which of `keys` leave nothing: those that do so by themselves, when something passes the others; else all of them, which do it together.
 *  None of them when nothing passes without a filter. One that leaves nothing alone can do nothing beside another of its group (a tile of
 *  the user's papers beside that of the others): it is not named. `any`: does something pass with only these? */
export function wvCfEmptying(keys: string[], any: (only: ReadonlySet<string>) => boolean): string[] {
    if (!any(new Set())) return [];
    const alone = keys.filter((k) => !any(new Set([k]))), rest = keys.filter((k) => !alone.includes(k));
    if (!alone.length || !any(new Set(rest))) return keys;
    const does = alone.filter((k) => !any(new Set([...rest, k])));
    return does.length ? does : alone;
}

/** Does a paper show? Made once for a state, asked for each paper. */
export function wvCfTest(st: WvCfState): (f: WvCfFact) => boolean {
    const q = wvLfParse(st.text), words = !wvLfQueryEmpty(q), chips = wvLfChipsNone(), Y = st.years;
    const sets = (s: WvScopeState): { inc: Set<string> | null; exc: Set<string> } => ({ inc: s.inc.length ? new Set(s.inc) : null, exc: new Set(s.exc) });
    const groups = WV_CF_GROUPS.filter((g) => g !== "least" && on(st.of[g])).map((g) => ({ g, ...sets(st.of[g]!) }));
    const kinds = on(st.kinds) ? sets(st.kinds) : null, least = st.of.least || NONE;
    const fits = (s: { inc: Set<string> | null; exc: Set<string> }, has: string[]): boolean => (!s.inc || has.some((k) => s.inc!.has(k))) && !has.some((k) => s.exc.has(k));
    const inside = (spans: WvCfSpan[], y: number): boolean => spans.some((s) => y >= s[0] && y <= s[1]);
    return (f) => {
        if (kinds && !fits(kinds, f.kinds)) return false;
        if (f.link) return true;
        if (Y.inc.length && !(f.year && inside(Y.inc, f.year))) return false;
        if (Y.exc.length && f.year && inside(Y.exc, f.year)) return false;
        for (const x of least.inc) if (f.cites === undefined || f.cites < Number(x)) return false;
        for (const x of least.exc) if (f.cites !== undefined && f.cites >= Number(x)) return false;
        for (const s of groups) if (!fits(s, f.of[s.g] || [])) return false;
        return !words || wvLfPass(f as unknown as WvLfRow, q, chips);
    };
}

/** How many works of `facts` show: one is shown while one of its rows is. */
export function wvCfCount(facts: WvCfFact[], pass: (f: WvCfFact) => boolean): number {
    const seen: Set<string> = new Set();
    for (const f of facts) if (!seen.has(f.paper) && pass(f)) seen.add(f.paper);
    return seen.size;
}

export interface WvCfValue { key: string; n: number }
/** The values of `group` among the works of `facts`, the most frequent first; what is chosen or hidden stays, whatever its
 *  number. Empty where there is nothing to choose, one value for all of them; `lone`: that one too. */
export function wvCfValues(facts: WvCfFact[], group: WvCfGroup, st: WvCfState, lone = false): WvCfValue[] {
    const by: Map<string, Set<string>> = new Map(), all: Set<string> = new Set();
    for (const f of facts) {
        all.add(f.paper);
        const keys = group === "least" ? (f.cites === undefined ? [] : WV_CF_LEAST.filter((x) => f.cites! >= x).map(String)) : f.of[group] || [];
        for (const k of keys) { const s = by.get(k); if (s) s.add(f.paper); else by.set(k, new Set([f.paper])); }
    }
    return offered(sorted(Array.from(by, ([key, s]) => ({ key, n: s.size })), group), all.size, group, st, lone);
}
function sorted(l: WvCfValue[], group: WvCfGroup): WvCfValue[] {
    return group === "least" ? l.sort((a, b) => Number(a.key) - Number(b.key)) : l.sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}
/** `values`: all of the group's; `total`: how many works there are. */
function offered(values: WvCfValue[], total: number, group: WvCfGroup, st: WvCfState, lone: boolean): WvCfValue[] {
    const set = st.of[group] || NONE, held = [...set.inc, ...set.exc];
    if (!ALONE.has(group) && values.length < 2 && !held.length && !lone) return [];
    const out = ALONE.has(group) ? values.filter((v) => v.n < total || held.includes(v.key)) : values.slice();
    for (const key of held) if (!values.some((v) => v.key === key)) out.push({ key, n: 0 });
    return out;
}

/** The numbers of a long list, counted once for all the states of its funnel. Of a group's values the WV_CF_TOP most frequent come
 *  first, in order; the others as they came, until all are asked for (`sorted`): tens of thousands of authors take a while. */
export interface WvCfTally { total: number; of: { [G in WvCfGroup]?: WvCfValue[] }; years: Map<number, number>; sorted: Set<WvCfGroup> }
export const WV_CF_TOP = 9;
/** `l` with its WV_CF_TOP most frequent values first. */
function topped(l: WvCfValue[], group: WvCfGroup): WvCfValue[] {
    if (l.length <= WV_CF_TOP * 2) return sorted(l, group);
    let top: WvCfValue[] = [];
    for (const v of l) if (top.length < WV_CF_TOP || v.n >= top[top.length - 1].n) { top.push(v); top = sorted(top, group).slice(0, WV_CF_TOP); }
    const first = new Set(top);
    return [...top, ...l.filter((v) => !first.has(v))];
}
/** `facts`: one for each work, none twice. */
export function* wvCfTallySteps(facts: Iterable<WvCfFact>): WvCbSteps<WvCfTally> {
    const clk = wvStepClock(), by: Map<WvCfGroup, Map<string, number>> = new Map(), out: WvCfTally = { total: 0, of: {}, years: new Map(), sorted: new Set() };
    const add = (g: WvCfGroup, k: string): void => { let m = by.get(g); if (!m) by.set(g, m = new Map()); m.set(k, (m.get(k) || 0) + 1); };
    for (const f of facts) {
        if (clk.due()) { yield; clk.resumed(); }
        out.total++;
        if (f.year) out.years.set(f.year, (out.years.get(f.year) || 0) + 1);
        if (f.cites !== undefined) for (const x of WV_CF_LEAST) if (f.cites >= x) add("least", String(x));
        for (const g of Object.keys(f.of) as WvCfGroup[]) for (const k of new Set(f.of[g])) add(g, k);
    }
    for (const [g, m] of by) { yield; out.of[g] = topped(Array.from(m, ([key, n]) => ({ key, n })), g); }
    return out;
}
/** wvCfValues, of a tally; `all`: in order to the last one, not the first WV_CF_TOP alone. */
export function wvCfTallied(t: WvCfTally, group: WvCfGroup, st: WvCfState, all = false): WvCfValue[] {
    const l = t.of[group] || [];
    if (all && !t.sorted.has(group)) { t.sorted.add(group); sorted(l, group); }
    return offered(l, t.total, group, st, false);
}

/** The year of a work as the filter takes it: one that is still to come was read from another number of the reference (a page, an
 *  article's number), so it is not known. Next year's is: papers are dated ahead. */
export function wvCfYearOf(year: number, now = new Date().getFullYear()): number { return year > now + 1 ? 0 : year; }

/** `before`: the few oldest works, in one bar whatever their years. */
export interface WvCfBar { lo: number; hi: number; n: number; before?: true }
/** At most this part of the works is in the bar of the oldest. */
const BEFORE = 0.02;
/** And of the works older than the paper itself, where its year is known, at most a quarter: a paper of 1950 with 20 references is cited by
 *  3,000, 2 % of all is 60, and the years of all its references would be lost in one bar. Most of what a paper cites keeps its years. */
const BEFORE_OWN = 0.25;
/** The Overview has such a bar when each of the years after it gets at least this many times its width. */
const WIDER = 1.5;
/** And when it saves this many years at least: 2005 alone before 2006 to 2010 is no axis to cut. */
const SAVED = 10;
/** The first year after the oldest works, of how many each year has (`years`): the first of all when none are set apart; 0: no year. `own`: the
 *  year of the paper whose works they are (BEFORE_OWN), which is never among them. */
export function wvCfOldest(years: ReadonlyMap<number, number>, own = 0): number {
    const l = Array.from(years.keys()).sort((a, b) => a - b);
    let total = 0, older = 0, old = 0, from = l[0] || 0;
    for (const [y, n] of years) { total += n; if (y < own) older += n; }
    const most = own ? Math.min(total * BEFORE, older * BEFORE_OWN) : total * BEFORE;
    for (const y of l) { if (old > most || (own && y > own)) break; from = y; old += years.get(y)!; }
    return from;
}
/** The Overview's chart: the works before this year are one bar; 0: none are, the others would hardly get wider. */
export function wvCfOldBar(years: ReadonlyMap<number, number>, own = 0): number {
    const from = wvCfOldest(years, own), lo = Math.min(...years.keys()), hi = Math.max(...years.keys());
    return from - lo >= SAVED && hi - lo + 1 >= WIDER * (hi - from + 1) ? from : 0;
}
/** The works of `facts` by year, in at most `most` bars of 1, 2, 5, 10, 20... years, the ones with none too. Empty when all are
 *  of one year. */
export function wvCfBars(facts: WvCfFact[], most: number): WvCfBar[] {
    const by: Map<string, number> = new Map();
    for (const f of facts) if (f.year) by.set(f.paper, f.year);
    const years: Map<number, number> = new Map();
    for (const y of by.values()) years.set(y, (years.get(y) || 0) + 1);
    return wvCfYearBars(years, most);
}
/** How many years a bar has, for at most `most` of them from `lo` to `hi`. */
function stepOf(lo: number, hi: number, most: number): number {
    let step = 1;
    for (let i = 0; Math.floor(hi / step) - Math.floor(lo / step) + 1 > most; i++) step = [1, 2, 5][(i + 1) % 3] * Math.pow(10, Math.floor((i + 1) / 3));
    return step;
}
/** The same, of how many works each year has. A few very old works would make every bar one of many years: they are one bar, the first,
 *  when the others get shorter ones by it. */
export function wvCfYearBars(years: Map<number, number>, most: number): WvCfBar[] {
    const l = Array.from(years.keys()).sort((a, b) => a - b), lo = l[0], hi = l[l.length - 1];
    if (!(lo < hi)) return [];
    const from = wvCfOldest(years);
    let step = stepOf(lo, hi, most);
    const short = from > lo ? stepOf(from, hi, most - 1) : step, cut = short < step;
    if (cut) step = short;
    const first = Math.floor((cut ? from : lo) / step), out: WvCfBar[] = [];
    for (let k = first; k <= Math.floor(hi / step); k++) out.push({ lo: k * step, hi: k * step + step - 1, n: 0 });
    // Works older than the first of those bars; none when only its own years begin before `from`.
    const before: WvCfBar = { lo, hi: first * step - 1, n: 0, before: true };
    for (const [y, n] of years) (y < first * step ? before : out[Math.floor(y / step) - first]).n += n;
    // Of several years each: the first begins with the oldest work, the last ends with the newest.
    if (before.n) out.unshift(before); else out[0].lo = lo;
    out[out.length - 1].hi = hi;
    return out;
}
