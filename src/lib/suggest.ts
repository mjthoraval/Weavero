// The Suggested tab: papers in none of the user's libraries that a set of theirs leads to (MJT 2026-12-26 06:59). Three ways:
// the papers cite it, it cites the papers, OpenAlex finds it similar to them (lib/set-lists.ts, lib/similar.ts); here they become
// one list with an order and its reasons, what the user is not interested in, and the places on the map. Pure, in steps.
//
// THE ORDER was measured on real collections with papers taken out (2026-12-26): the root of the number of papers of each way,
// so that a second way counts more than one more paper of the same; a citing or a similar one counts half. Nothing is taken off
// for being cited by many: it lost papers that belonged there.

import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import { wvCoDoi } from "./cited-online";
import type { WvCoWork } from "./cited-online";
import { wvCfYearOf } from "./conn-filter";
import { wvCpPlaceSteps } from "./conn-places";
import { wvSlNamed, wvSlSortSteps, wvSlWorkKeys } from "./set-lists";
import type { WvSlCited } from "./set-lists";
import { wvPvPlace } from "./pubver";
import { wvSwOneDoi } from "./same-work";
import { wvSiDoc, wvSiIds, wvSiRead } from "./similar";
import { WV_CK_DAYS } from "./cited-keep";
import { WV_PP_API } from "./people-sources";
import { wvWtCut, wvWtGroups, wvWtPages } from "./work-totals";

/** A work in no library. `work`: OpenAlex's words for it; `ref`: how the papers' reference lists print it. `cited`: the papers of
 *  the set that cite it, `citing`: those it cites, `near`: those OpenAlex finds it similar to, `lead`: any of them (places in the
 *  set, ascending). `rank`: its place in Best Matches, from 0. `year`: as the filter takes it (wvCfYearOf). */
export interface WvSgRow { key: string; work: WvCoWork | null; ref: WvSlCited | null; doi: string; year: number; cited: number[]; citing: number[]; near: number[]; lead: number[]; score: number; rank: number }
export interface WvSgOnline { work: WvCoWork; by: number[] }

export function wvSgScore(cited: number, citing: number, near: number): number { return Math.sqrt(cited) + 0.5 * Math.sqrt(citing) + 0.5 * Math.sqrt(near); }

const both = (a: number[], b: number[]): number[] => (b.length ? Array.from(new Set([...a, ...b])).sort((x, y) => x - y) : a);
/** The key a reference list and OpenAlex share for a work without a DOI in both: its first author, year and title. */
const titled = (first: string, year: number | string, head: string): string => (first && year && head ? "t:" + first + "|" + year + "|" + head : "");

/** In a set of so many papers a work that only one of them cites, or that cites only one, is left out: in the measurement none of the
 *  first ones rested on one paper then. One that OpenAlex finds similar stays, few as they are. */
export const WV_SG_ALONE = 10;

/** What paper `of` of the set cites or is cited by is left out, and counted in `n`: the set stands for that paper, whose References and
 *  Citing Papers show it (measured by 2a74a910, 2026-12-26: left in, it takes 3.6 of the first 10 places, and fewer good ones come). */
export interface WvSgLess { of: number; n: number }
/** Every work the three ways lead to, once, in the order of Best Matches. `papers`: how many the set has. `refs`: the works the papers cite (wvSlRefsSteps with
 *  `names`); `citing`, `near`: OpenAlex's, those of the user's libraries left out by the caller. */
export function* wvSgRowsSteps(refs: WvSlCited[], names: Map<string, WvSlCited>, citing: WvSgOnline[], near: WvSgOnline[], papers = 0, less: WvSgLess | null = null): WvCbSteps<WvSgRow[]> {
    const today = new Date().getFullYear(), clk = wvStepClock(), all: WvSgRow[] = [], out: WvSgRow[] = [], ofRef: Map<WvSlCited, WvSgRow> = new Map(), byDoi: Map<string, WvSgRow> = new Map(), byId: Map<string, WvSgRow> = new Map();
    for (const r of refs) {
        if (clk.due()) { yield; clk.resumed(); }
        if (r.ids.length) continue;
        const row: WvSgRow = { key: r.key, work: null, ref: r, doi: r.doi, year: wvCfYearOf(r.year, today), cited: r.by, citing: [], near: [], lead: [], score: 0, rank: 0 };
        all.push(row);
        ofRef.set(r, row);
        if (r.doi) byDoi.set(r.doi, row);
    }
    for (const [way, l] of [["citing", citing], ["near", near]] as const) for (const o of l) {
        if (clk.due()) { yield; clk.resumed(); }
        const w = o.work, named = byId.get(w.id) || (w.doi && byDoi.get(w.doi)) ? [] : wvSlNamed(names, wvSlWorkKeys(w));
        let row = byId.get(w.id) || (w.doi ? byDoi.get(w.doi) : undefined);
        // Printed in ways that share no key: the first of them.
        for (const n of named) { const r = ofRef.get(n); if (!row && r && (!r.doi || !w.doi || wvSwOneDoi(r.doi, w.doi))) row = r; }
        if (!row) {
            row = { key: "w:" + w.id, work: null, ref: null, doi: w.doi, year: wvCfYearOf(Number(w.year) || 0, today), cited: [], citing: [], near: [], lead: [], score: 0, rank: 0 };
            all.push(row);
        }
        if (!row.work) row.work = w;
        if (!row.doi) row.doi = w.doi;
        if (!row.year) row.year = wvCfYearOf(Number(w.year) || 0, today);
        byId.set(w.id, row);
        if (row.doi && !byDoi.has(row.doi)) byDoi.set(row.doi, row);
        row[way] = both(row[way], o.by);
    }
    for (const r of all) {
        if (clk.due()) { yield; clk.resumed(); }
        r.lead = both(both(r.cited, r.citing), r.near);
        if (less && (r.cited.includes(less.of) || r.citing.includes(less.of))) { less.n++; continue; }
        if (papers >= WV_SG_ALONE && r.lead.length < 2 && !r.near.length) continue;
        out.push(r);
        r.score = wvSgScore(r.cited.length, r.citing.length, r.near.length);
    }
    const l = yield* wvSlSortSteps(out, (a, b) => b.score - a.score || b.lead.length - a.lead.length || b.year - a.year || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    l.forEach((r, i) => { r.rank = i; });
    return l;
}

/** The suggestions among `rows` that were not among `had`, without those the user has set aside (`out`); of these, the similar and the citing ones. */
export function* wvSgAddedSteps(had: WvSgRow[], rows: WvSgRow[], out: { has(r: WvSgRow): boolean }): WvCbSteps<{ all: number; near: number; citing: number }> {
    const clk = wvStepClock(), before: Set<string> = new Set(), n = { all: 0, near: 0, citing: 0 };
    for (const r of had) { if (clk.due()) { yield; clk.resumed(); } before.add(r.key); }
    for (const r of rows) {
        if (clk.due()) { yield; clk.resumed(); }
        if (before.has(r.key) || out.has(r)) continue;
        n.all++;
        if (r.near.length) n.near++;
        if (r.citing.length) n.citing++;
    }
    return n;
}

// ---- the views --------------------------------------------------------------------------

export const WV_SG_VIEWS = ["best", "new", "classics", "beaten"] as const;
export type WvSgView = typeof WV_SG_VIEWS[number];
/** New: of this many years, this one included. Classics: this many years old or older, and this many papers lead to it. */
export const WV_SG_NEW_YEARS = 2, WV_SG_CLASSIC_YEARS = 15, WV_SG_CLASSIC_LEAST = 2;

export function wvSgIn(view: WvSgView, r: WvSgRow, thisYear: number): boolean {
    if (view === "new") return r.year > thisYear - WV_SG_NEW_YEARS;
    if (view === "classics") return r.year > 0 && r.year <= thisYear - WV_SG_CLASSIC_YEARS && r.lead.length >= WV_SG_CLASSIC_LEAST;
    if (view === "beaten") return r.near.length > 0 && !r.cited.length && !r.citing.length;
    return true;
}
export function wvSgCounts(rows: WvSgRow[], thisYear: number): Record<WvSgView, number> {
    const n = { best: 0, new: 0, classics: 0, beaten: 0 };
    for (const r of rows) for (const v of WV_SG_VIEWS) if (wvSgIn(v, r, thisYear)) n[v]++;
    return n;
}

// ---- the reasons ------------------------------------------------------------------------

/** Papers of yours cite it, it cites papers of yours, OpenAlex finds it similar to one: by the names of the Connections window's kinds
 *  (lib/conn-kinds.ts), whose icons and gestures their buttons have. */
export const WV_SG_REASONS = ["references", "citing", "similar"] as const;
export type WvSgReason = typeof WV_SG_REASONS[number];
export function wvSgReasons(r: WvSgRow): WvSgReason[] { return WV_SG_REASONS.filter((k) => (k === "references" ? r.cited : k === "citing" ? r.citing : r.near).length > 0); }
/** How many are suggested for each; one with several reasons counts for each of them. */
export function wvSgReasonCounts(rows: WvSgRow[]): Record<WvSgReason, number> {
    const n = { references: 0, citing: 0, similar: 0 };
    for (const r of rows) { if (r.cited.length) n.references++; if (r.citing.length) n.citing++; if (r.near.length) n.similar++; }
    return n;
}

/** Has each been asked for? "never": it has not, and it cannot be; "now": it is being asked, and no suggestion comes from it yet. */
export type WvSgAsked = Record<WvSgReason, "yes" | "no" | "never" | "now">;
/** Of the suggestions `c`; `todo`: the papers OpenAlex can still be asked for. What cites papers of yours comes from their own reference
 *  lists. `now`: what is being asked; its answers count once they are in the rows, a 0 before that is not true. Answered for the papers but not for the works it named (the second half was refused), "similar" is still to ask, not 0. */
export function wvSgAsked(c: { near: number; cites: { size: number }; rows: WvSgRow[] | null } | null, todo: { near: unknown[]; citing: unknown[] }, now?: "near" | "citing"): WvSgAsked {
    const some = (k: "near" | "citing"): boolean => !!c && (c.rows || []).some((r) => r[k].length > 0), near = !!c && c.near > 0 && (!todo.near.length || some("near"));
    const wait = (k: "near" | "citing"): boolean => now === k && !some(k);
    return { references: "yes", citing: wait("citing") ? "now" : c && c.cites.size ? "yes" : todo.citing.length ? "no" : "never", similar: wait("near") ? "now" : near ? "yes" : todo.near.length ? "no" : "never" };
}

// ---- Not Interested ---------------------------------------------------------------------

/** `keys`: every name the work is known by, so that it is known again whichever way it comes; `text`, `url`: to show it. */
export interface WvSgHidden { keys: string[]; text: string; url: string; at: number }
/** By library: "u" for My Library, "g" and the group's id. */
export type WvSgHiddenBy = Record<string, WvSgHidden[]>;

export function wvSgKeysOf(r: WvSgRow): string[] {
    const out = new Set([r.key]);
    if (r.doi) out.add("d:" + r.doi);
    if (r.work) { out.add("w:" + r.work.id); const k = wvSlWorkKeys(r.work); out.add(titled(k[0], k[1], k[2])); }
    if (r.ref) out.add(titled(r.ref.first, r.ref.year, r.ref.head));
    out.delete("");
    return Array.from(out);
}
/** Are two papers one, by their names? One OpenAlex id or DOI; else any name of both, unless each has a DOI and they are two works'. */
function sameNames(a: string[], b: string[]): boolean {
    const l = a.filter((k) => b.includes(k)), da = a.filter((k) => k.startsWith("d:")), db = b.filter((k) => k.startsWith("d:"));
    if (!l.length || l.some((k) => !k.startsWith("t:") && !k.startsWith("v:"))) return l.length > 0;
    return !da.length || !db.length || da.some((x) => db.some((y) => wvSwOneDoi(x.slice(2), y.slice(2))));
}
/** The keys of the papers set aside; `dois` and `ids` as a row has them, `years` of those known by their title: no key is made for a
 *  row that has none of these. */
export interface WvSgOut { all: string[][]; keys: Set<string>; dois: Set<string>; ids: Set<string>; years: Set<number> }
export function wvSgOut(l: WvSgHidden[]): WvSgOut {
    const o: WvSgOut = { all: l.map((x) => x.keys), keys: new Set(l.flatMap((x) => x.keys)), dois: new Set(), ids: new Set(), years: new Set() };
    for (const k of o.keys) { if (k.startsWith("d:")) o.dois.add(k.slice(2)); else if (k.startsWith("w:")) o.ids.add(k.slice(2)); else if (k.startsWith("t:")) o.years.add(Number(k.split("|")[1])); }
    return o;
}
/** Whether `r` is one of them: as with wvSgKeysOf (asked of every row of a large library). */
export function wvSgIsOut(o: WvSgOut, r: WvSgRow): boolean {
    if (!o.keys.size) return false;
    if ((!!r.doi && o.dois.has(r.doi)) || (!!r.work && o.ids.has(r.work.id))) return true;
    // A row known by its title or its place in a journal only: "Part 2" has those of "Part 1", its DOI says it is another.
    const own = o.keys.has(r.key);
    if (own && !/^[tv]:/.test(r.key)) return true;
    if (!own && !(r.ref && o.years.has(Number(r.ref.year))) && !(r.work && o.years.has(Number(wvSlWorkKeys(r.work)[1])))) return false;
    const keys = wvSgKeysOf(r);
    return keys.some((k) => o.keys.has(k)) && o.all.some((x) => sameNames(x, keys));
}
export function wvSgUnhide(all: WvSgHiddenBy, lib: string, keys: string[]): WvSgHiddenBy {
    const { [lib]: was, ...rest } = all, left = (was || []).filter((x) => !sameNames(x.keys, keys));
    return left.length ? { ...rest, [lib]: left } : rest;
}
export function wvSgHide(all: WvSgHiddenBy, lib: string, h: WvSgHidden): WvSgHiddenBy {
    const same = (all[lib] || []).filter((x) => sameNames(x.keys, h.keys)), left = wvSgUnhide(all, lib, h.keys)[lib] || [];
    return { ...all, [lib]: [{ ...h, keys: Array.from(new Set([...h.keys, ...same.flatMap((x) => x.keys)])) }, ...left] };
}
export function wvSgHideDoc(all: WvSgHiddenBy): object { return { v: 1, libs: all }; }
export function wvSgHideRead(doc: unknown): WvSgHiddenBy {
    const libs = doc && typeof doc === "object" ? (doc as { libs?: unknown }).libs : null, out: WvSgHiddenBy = {};
    for (const [lib, l] of Object.entries(libs && typeof libs === "object" ? libs : {})) {
        const good: WvSgHidden[] = [];
        for (const x of Array.isArray(l) ? l as Array<Partial<WvSgHidden> | null> : []) {
            const keys = x && Array.isArray(x.keys) ? x.keys.filter((k) => typeof k === "string" && !!k) : [];
            if (x && keys.length) good.push({ keys, text: String(x.text || ""), url: String(x.url || ""), at: Number(x.at) || 0 });
        }
        if (good.length) out[lib] = good;
    }
    return out;
}

// ---- asking OpenAlex for the similar papers of a set ----------------------------------------

/** One list request takes this many ids; the works asked for at most, those most papers are similar to first. */
const PAGE = 100;
export const WV_SG_WORKS = 1000;

/** How many requests `papers` with a DOI take: OpenAlex gives up to ten similar works for each. */
export function wvSgPlan(papers: number): number { return Math.ceil(papers / PAGE) + Math.ceil(Math.min(WV_SG_WORKS, papers * 10) / PAGE); }

/** The answer to WV_PP_API.openalexRelated: the ids similar to each of `dois`, [] for one OpenAlex does not have; nothing for one that a
 *  cut answer lacks. Null: no answer. A preprint and its journal version are ONE work there, under the journal's DOI: found by its places,
 *  unless two works name it. */
export function wvSgRelated(json: unknown, dois: string[]): Map<string, string[]> | null {
    const l = json ? (json as { results?: unknown }).results : null;
    if (!Array.isArray(l)) return null;
    const out: Map<string, string[]> = new Map(dois.map((d) => [d, []]));
    const own: Set<string> = new Set(), placed: Map<string, unknown[]> = new Map();
    for (const w of l as Array<{ doi?: unknown; locations?: unknown } | null>) {
        const d = w ? wvCoDoi(w.doi) : "", was = out.get(d);
        // Two records of one DOI: the one that has some.
        if (was) { const ids = wvSiIds(w); if (ids.length > was.length) out.set(d, ids); own.add(d); }
        for (const p of new Set(w && Array.isArray(w.locations) ? w.locations.map(wvPvPlace) : [])) if (p !== d && out.has(p)) placed.set(p, (placed.get(p) || []).concat(w));
    }
    for (const [d, works] of placed) if (!own.has(d) && works.length === 1) out.set(d, wvSiIds(works[0]));
    if (wvWtCut(json)) for (const d of dois) if (!own.has(d) && !placed.has(d)) out.delete(d);
    return out;
}
/** Asks for them while `on`: 100 papers in a request, fewer when their DOIs are long (OpenAlex refuses an address over 8,190 bytes). Each
 *  answer goes to `got`. */
export async function wvSgAskRelated(ask: (url: string) => Promise<unknown>, dois: string[], on: () => boolean, got: (near: Map<string, string[]>) => void): Promise<void> {
    for (const group of wvWtGroups(dois, WV_PP_API.openalexRelated)) {
        if (!on()) return;
        const near = wvSgRelated(await wvWtPages(ask, WV_PP_API.openalexRelated(group), on), group);
        if (!near) throw new Error("not a list");
        got(near);
    }
}

/** The works to ask for, of those similar to the papers (`near`: a paper's DOI -> ids), without the `known` ones. */
export function* wvSgWantSteps(near: Map<string, string[]>, known: { has(id: string): boolean }, most = WV_SG_WORKS): WvCbSteps<string[]> {
    const n: Map<string, number> = new Map(), clk = wvStepClock();
    for (const ids of near.values()) { if (clk.due()) { yield; clk.resumed(); } for (const id of ids) n.set(id, (n.get(id) || 0) + 1); }
    yield;
    return (yield* wvSlSortSteps(Array.from(n), (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))).slice(0, most).map((x) => x[0]).filter((id) => !known.has(id));
}

/** What is left to ask for `dois` ("": a paper without one), and in how many requests at the most. A paper asked already is among
 *  `papers` (their places) while some of its similar works, of those this set would ask for, never came: a stop, a request that
 *  failed, a larger set that asked for its own first ones. */
export function* wvSgLeftSteps(dois: string[], k: WvSgKept): WvCbSteps<{ papers: number[]; requests: number }> {
    const near: Map<string, string[]> = new Map(), known = { has: (id: string) => k.works.has(id) || k.gone.has(id) };
    let fresh = 0;
    for (const d of dois) { const p = d && k.papers.get(d); if (p) near.set(d, p.ids); else if (d) fresh++; }
    const want = new Set(Array.from(near.values()).some((ids) => !ids.every(known.has)) ? yield* wvSgWantSteps(near, known) : []);
    yield;
    return {
        papers: Array.from(dois.keys()).filter((i) => !!dois[i] && (!near.has(dois[i]) || (near.get(dois[i]) as string[]).some((id) => want.has(id)))),
        requests: Math.ceil(fresh / PAGE) + Math.ceil(Math.min(WV_SG_WORKS, fresh * 10 + want.size) / PAGE),
    };
}

/** What OpenAlex gave: a paper's DOI -> its similar works; their words; those it gave no words for (`gone`). */
export interface WvSgKept { papers: Map<string, { at: number; ids: string[] }>; works: Map<string, WvCoWork>; gone: Set<string> }
export function wvSgKeptDoc(k: WvSgKept, now: number): object {
    const papers = Array.from(k.papers).filter((x) => now - x[1].at < WV_CK_DAYS * 86400000), led = new Set(papers.flatMap((x) => x[1].ids));
    return { v: 1, papers: Object.fromEntries(papers), sim: wvSiDoc({ ids: [], works: Array.from(k.works.values()).filter((w) => led.has(w.id)) }), gone: Array.from(k.gone).filter((id) => led.has(id)) };
}
export function wvSgKeptRead(doc: unknown, now: number): WvSgKept {
    const d = (doc && typeof doc === "object" ? doc : {}) as { papers?: Record<string, { at?: unknown; ids?: unknown } | null>; sim?: unknown; gone?: unknown }, out: WvSgKept = { papers: new Map(), works: new Map(), gone: new Set() };
    for (const [doi, p] of Object.entries(d.papers || {})) {
        const at = p ? Number(p.at) : 0, k = p && wvSiRead({ ids: p.ids });
        if (k && at > 0 && now - at < WV_CK_DAYS * 86400000) out.papers.set(doi, { at, ids: k.ids });
    }
    for (const w of wvSiRead(d.sim)?.works || []) out.works.set(w.id, w);
    for (const id of Array.isArray(d.gone) ? d.gone : []) if (typeof id === "string") out.gone.add(id);
    return out;
}

// ---- the map ----------------------------------------------------------------------------

/** Papers of the set on the map at most: those that lead to the most of the suggestions shown. */
export const WV_SG_OWN = 60;
/** A dot's radius: its AREA follows how many papers lead to it, `most` of them the largest. */
export function wvSgRadius(n: number, most: number): number { return Math.max(3, 11 * Math.sqrt(n / Math.max(4, most))); }

/** What the radii of `n` suggestions are multiplied by on a map of this size: as many are shown on any (WV_CP_MOST at most), smaller where
 *  they are close together. The smallest dot is seen on every one. */
export function wvSgFit(n: number, w: number, h: number): number { return Math.max(1.6 / 3, Math.min(1, Math.min(w, h) / Math.sqrt(800 * Math.max(1, n)))); }

/** What a legend's sample dot stands for: `n` papers; `upTo`: every number up to it looks the same. */
export interface WvSgSample { n: number; upTo: boolean }
/** The samples of a map whose suggestions have `counts` papers leading to them: the smallest dot on it, the largest, and up to two round
 *  numbers whose dots stand between them. */
export function wvSgSamples(counts: number[]): WvSgSample[] {
    if (!counts.length) return [];
    const most = Math.max(...counts), least = Math.min(...counts), rad = (n: number): number => wvSgRadius(n, most);
    // As many as have the smallest dot there is.
    let floor = least;
    while (floor < most && rad(floor + 1) === rad(least)) floor++;
    const first = { n: floor, upTo: floor > least }, out = [first];
    if (floor === most) return [{ n: most, upTo: first.upTo }];
    const round: number[] = [];
    for (let p = 1; p < most; p *= 10) for (const m of [1, 1.5, 2, 3, 5, 7.5]) if (Number.isInteger(m * p) && m * p > floor && m * p < most) round.push(m * p);
    const lo = rad(floor), hi = rad(most);
    for (const part of [1 / 3, 2 / 3]) {
        const want = lo + part * (hi - lo), before = rad(out[out.length - 1].n);
        // Seen to be larger than the one before, and smaller than the largest: a pixel across at least.
        const l = round.filter((n) => rad(n) - before >= 0.5 && hi - rad(n) >= 0.5).sort((a, b) => Math.abs(rad(a) - want) - Math.abs(rad(b) - want));
        if (l.length) out.push({ n: l[0], upTo: false });
    }
    return [...out, { n: most, upTo: false }];
}

export interface WvSgPlaces { spots: Array<{ x: number; y: number; r: number }>; own: Array<{ paper: number; x: number; y: number; r: number }>; R: number; more: number; fit: number }
const HOLE = 0.24, OWN_R = 3.5, IN = 0.8;
/** Directions are found once, for the smallest map (px) on which `n` have their room, whatever the window's size (MJT 2026-12-27 07:13, "they
 *  move around, so a dot at the top can suddenly go to the bottom"): on a larger one they are farther apart, on a smaller one the dots are
 *  smaller (wvSgFit). The papers of the set are so far apart on any (radians). */
const placedOn = (n: number): number => Math.max(300, Math.sqrt(800 * n)), APART = 0.06;

/** How many of these suggestions each paper of a set of `n` leads to. */
export function wvSgLinks(leads: number[][], n: number): Int32Array { const links = new Int32Array(n); for (const l of leads) for (const p of l) links[p]++; return links; }
/** The papers of a set of `n` that lead to these suggestions, those that lead to the most of them first. */
function ledBy(leads: number[][], n: number): number[] {
    const links = wvSgLinks(leads, n);
    return Array.from(links.keys()).filter((p) => links[p] > 0).sort((a, b) => links[b] - links[a] || a - b);
}
/** The map's half width up to its edge, and how much of it the suggestions' circle takes. */
function roomOf(w: number, h: number): { edge: number; all: number; R: number } { const edge = OWN_R + 6, all = Math.max(60, Math.min(w, h) / 2 - edge); return { edge, all, R: all * IN }; }
/** How far suggestion `i` of `n` is from the middle (0 to 1). The root, so that they fill the circle evenly. In the room of
 *  wvCpPlaceSteps, whose middle keeps HOLE free. */
const farOf = (i: number, n: number): number => (IN - HOLE) / (1 - HOLE) * Math.min(1, Math.sqrt((i + 0.5) / n));

/** Directions from the middle, in radians: of each suggestion placed; of each paper of the set at the edge, with how many it leads to. */
export interface WvSgDirs { of: number[]; own: Map<number, { a: number; n: number }> }

/** In which direction from the middle each suggestion stands (radians), for as many as a map may show: near those that the same papers
 *  lead to. `leads`: the papers of the set that lead to each, in the order of Best Matches; `rad`: their radii; `n`: the papers of the set. */
export function* wvSgDirsSteps(leads: number[][], rad: number[], n: number): WvCbSteps<WvSgDirs> {
    const S = leads.length;
    if (!S) return { of: [], own: new Map() };
    const own = ledBy(leads, n).slice(0, WV_SG_OWN), at = new Map(own.map((p, i) => [p, S + i])), N = S + own.length, { all } = roomOf(placedOn(S), placedOn(S));
    const nb: number[][] = Array.from({ length: N + 1 }, () => []);
    leads.forEach((l, i) => { for (const p of l) { const k = at.get(p); if (k !== undefined) { nb[i].push(k); nb[k].push(i); } } });
    const off = new Int32Array(N + 2);
    nb.forEach((l, i) => { off[i + 1] = off[i] + l.length; });
    const g = { n: N + 1, off, to: Int32Array.from(nb.flat()) }, sub = Array.from({ length: N }, (_x, i) => i);
    const P = yield* wvCpPlaceSteps(g, N, sub, sub.map((i) => (i < S ? farOf(i, S) : 1)), sub.map((i) => (i < S ? rad[i] : OWN_R)), { X: all, Y: all, hole: HOLE, tol: 0 });
    const a = (i: number): number => Math.atan2(P.y[i], P.x[i]), edge = own.map((_p, k) => a(S + k));
    // Apart from the start: one that goes moves none of the others.
    spread(edge, APART);
    return { of: leads.map((_l, i) => a(i)), own: new Map(own.map((p, k) => [p, { a: edge[k], n: nb[S + k].length }])) };
}

/** The map with these suggestions on it, each in its direction (`dirs`). They stand in a circle (`R`), each farther from the middle than
 *  the one before it; the papers of the set around them, out to the map's edge, near what they lead to: their distance says nothing.
 *  Fewer of them only go apart; a paper of the set stays while all it leads to is shown, else it goes nearer to those that are.
 *  `ranks`: their places among all, when some are left out; `of`: so many places fill the circle. Another size of the map: the same directions,
 *  and nothing to be found, so it goes along in the frame the window changes. `rad`: as wvSgRadius says, drawn times `fit`. `links`
 *  (wvSgLinks): of those that may be shown now; without one that was set aside, a paper that led to it stays where it is. */
export function wvSgMapAt(dirs: WvSgDirs, leads: number[][], rad: number[], n: number, w: number, h: number, of = leads.length, ranks: number[] | null = null, links: Int32Array | null = null): WvSgPlaces {
    const { edge, all, R } = roomOf(w, h);
    if (!leads.length) return { spots: [], own: [], R, more: 0, fit: 1 };
    const led = ledBy(leads, n), own = led.slice(0, WV_SG_OWN), sum = new Map(own.map((p): [number, [number, number]] => [p, [0, 0]])), X = w / 2 - edge, Y = h / 2 - edge;
    const ways = leads.map((_l, i) => dirs.of[ranks ? ranks[i] : i]), shown = new Int32Array(n);
    leads.forEach((l, i) => { for (const p of l) { const s = sum.get(p); if (s) { s[0] += Math.cos(ways[i]); s[1] += Math.sin(ways[i]); shown[p]++; } } });
    const a = own.map((p) => {
        const [x, y] = sum.get(p)!, mean = Math.atan2(y, x), was = dirs.own.get(p);
        if (!was) return mean;
        const part = Math.min(1, shown[p] / (links ? links[p] : was.n));
        return part === 1 ? was.a : Math.atan2(part * Math.sin(was.a) + (1 - part) * Math.sin(mean), part * Math.cos(was.a) + (1 - part) * Math.cos(mean));
    });
    spread(a, APART);
    const fit = wvSgFit(of, w, h);
    return {
        R, fit, more: led.length - own.length,
        spots: leads.map((_l, i) => { const d = all * (HOLE + (1 - HOLE) * farOf(ranks ? ranks[i] : i, of)); return { x: w / 2 + d * Math.cos(ways[i]), y: h / 2 + d * Math.sin(ways[i]), r: rad[i] * fit }; }),
        own: own.map((paper, k) => ({ paper, x: w / 2 + X * Math.cos(a[k]), y: h / 2 + Y * Math.sin(a[k]), r: OWN_R * fit })),
    };
}
/** Directions `a`, on a ring, at least `least` from one another, in the order they stand in. */
function spread(a: number[], least: number): void {
    const K = a.length, order = a.map((_x, i) => i).sort((i, j) => a[i] - a[j] || i - j), gap = Math.min(least, 6 / Math.max(1, K));
    for (let round = 0, moved = K > 1; moved && round < 400; round++) {
        moved = false;
        for (let k = 0; k < K; k++) {
            const i = order[k], j = order[(k + 1) % K], d = gap - (a[j] - a[i] + (k === K - 1 ? 2 * Math.PI : 0));
            if (d > 1e-3) { a[i] -= d / 2; a[j] += d / 2; moved = true; }
        }
    }
}
