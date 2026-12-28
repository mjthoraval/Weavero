// What the map of people is based on (MJT 2026-12-26 23:08: "either with the whole library, or from a seed of a single researcher, or
// multiple researchers"), and what follows from it. Pure, in steps:
//   - a start: the whole library (or one of the libraries), or one to twenty researchers, the seeds; written as a text, so that Back
//     and Forward go over starts;
//   - who is on the map of a whole library, and round several seeds. In both the people have the same form as round ONE researcher
//     (lib/people-map.ts), whose search, tiles, list and lines therefore serve the three;
//   - who is drawn, under which heading each stands in the list, whose name is written first.
// Where they stand is lib/people-net.ts.

import { wvCmFree, wvCmLeast } from "./conn-map";
import { wvCvRadius } from "./conn-scale";
import { WV_PM_SCALE, WV_PM_TRAINEES, wvPmModelSteps } from "./people-map";
import type { WvPmBox, WvPmFamily, WvPmLine, WvPmModel, WvPmPerson, WvPmWho } from "./people-map";
import type { WvPlModel } from "./people-net-lib";
import { wvPpFold, wvPpNameKey, wvPpOwnText } from "./people-record";
import type { WvScModel } from "./people-scope";
import type { WvLtEdge, WvLtHistory } from "./people-tree";
import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import { wvPpGivenWhole } from "./people-record";

// ---- the start -------------------------------------------------------------------------

/** The most seeds, as on the map of papers. */
export const WV_PS_MOST = 20;
/** `lib`: only that library, 0 all of them; `seeds`: the researchers' ids, none with `whole`. */
export interface WvPsStart { whole: boolean; lib: number; seeds: string[] }

export const wvPsWhole = (lib = 0): string => "*" + (lib || "");
export const wvPsSeeds = (ids: readonly string[]): string => Array.from(new Set(ids)).slice(0, WV_PS_MOST).join(",");
export function wvPsRead(key: string): WvPsStart {
    return key.startsWith("*") ? { whole: true, lib: Number(key.slice(1)) || 0, seeds: [] } : { whole: false, lib: 0, seeds: key.split(",").filter(Boolean) };
}
/** One researcher: the map with the family in its middle (lib/people-map.ts). */
export const wvPsIsOne = (key: string): boolean => { const s = wvPsRead(key); return !s.whole && s.seeds.length < 2; };
/** With `id` as a seed too; a whole library has none, there it is the first. null: there are twenty. */
export function wvPsAdd(key: string, id: string): string | null {
    const { seeds } = wvPsRead(key);
    return seeds.includes(id) ? key : seeds.length >= WV_PS_MOST ? null : wvPsSeeds([...seeds, id]);
}
/** Without the seed `id`; the last one stays. */
export function wvPsDrop(key: string, id: string): string {
    const { seeds } = wvPsRead(key);
    return seeds.length > 1 && seeds.includes(id) ? wvPsSeeds(seeds.filter((s) => s !== id)) : key;
}
/** The history as the researchers and the libraries are now: `asNow`: the researcher in the place of `id`, themselves or the one they
 *  were merged into, "" for one who is gone. A start loses the seeds that are gone, one without any goes, a library that is gone (`lib`)
 *  leaves the whole one, two alike in a row are one. null: nothing is left. */
export function wvPsHist(h: WvLtHistory, asNow: (id: string) => string, lib: (id: number) => boolean = () => true): WvLtHistory | null {
    const list: string[] = [];
    let at = 0;
    h.list.forEach((k, i) => {
        const s = wvPsRead(k), now = s.whole ? (s.lib && !lib(s.lib) ? wvPsWhole() : k) : wvPsSeeds(s.seeds.map(asNow).filter(Boolean));
        if (now && list[list.length - 1] !== now) list.push(now);
        if (i === h.at) at = Math.max(0, list.length - 1);
    });
    return list.length ? { list, at } : null;
}

// ---- who -------------------------------------------------------------------------------

/** `M`: the people, their lines and years; `keys`: the same from one opening to the next; `kept`: each one's record, "" for none;
 *  `seeds`: places in `M.people`; `tree`: whose family each is of, a place in it, -1 for none; `always`: drawn whatever is chosen;
 *  `late`: from this place on the relatives the families' limit left out, drawn when more are asked for; `fold`: their names as a search
 *  reads them. */
export interface WvPsNet { M: WvPmModel; keys: string[]; kept: string[]; whole: boolean; seeds: number[]; tree: number[]; always: boolean[]; late: number; fold: string[] }

/** The most of the seeds' relatives that are always there, all families together: the co-authors keep their part of the map. And the most
 *  mentors of two researchers kept, on the map of a library. */
export const WV_PS_KIN = 200;

/** Whose family each of `n` is of: the place of its first mentor of all, the one with the most students when there are several. */
export function wvPsTrees(n: number, lines: ReadonlyArray<Pick<WvPmLine, "from" | "to">>): number[] {
    const up = Array.from({ length: n }, (_x, i) => i), of = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    const down = new Int32Array(n), has = new Uint8Array(n);
    for (const l of lines) { up[of(l.from)] = of(l.to); down[l.from]++; has[l.to] = 1; }
    const inIt = new Uint8Array(n), head: Map<number, number> = new Map();
    for (const l of lines) inIt[l.from] = inIt[l.to] = 1;
    // Mentors of each other, all of them students: the first.
    for (const free of [true, false]) for (let i = 0; i < n; i++) {
        if (!inIt[i] || (free && has[i])) continue;
        const t = of(i), was = head.get(t);
        if (was === undefined || (free && down[i] > down[was])) head.set(t, i);
    }
    return Array.from({ length: n }, (_x, i) => (inIt[i] ? head.get(of(i))! : -1));
}

function* foldSteps(people: readonly WvPmPerson[]): WvCbSteps<string[]> {
    const clk = wvStepClock(), out: string[] = [];
    for (const p of people) { out.push(wvPpOwnText(p)); if (clk.due()) { yield; clk.resumed(); } }
    return out;
}
/** wvPmFind, with the names folded before: tens of thousands are searched at each letter. Places in `fold`. */
export function wvPsFind(fold: readonly string[], text: string): number[] {
    const words = wvPpFold(text).split(" ").filter(Boolean), by: number[][] = [[], [], []];
    fold.forEach((name, i) => { if (words.every((w) => name.includes(w))) by[words.every((w) => name.includes(" " + w + " ")) ? 0 : words.every((w) => name.includes(" " + w)) ? 1 : 2].push(i); });
    return by.flat();
}

const spanOf = (works: readonly number[], years: ReadonlyArray<number | null>): { from: number | null; to: number | null } => {
    let from: number | null = null, to: number | null = null;
    for (const w of works) { const y = years[w]; if (y !== null) { if (from === null || y < from) from = y; if (to === null || y > to) to = y; } }
    return { from, to };
};

/** The people of a whole library: those kept, then who is a mentor of two of them, then the others, the most papers first. `edges`: the
 *  family's, by `keyOf` a record; `who`: the name of one that is no record. Such a mentor is an author of the library when their whole
 *  name is written the same; else a dot of their own. */
export function* wvPsWholeSteps(L: WvPlModel, edges: readonly WvLtEdge[], keyOf: (rec: string) => string, who: (key: string) => WvPmWho): WvCbSteps<WvPsNet> {
    const clk = wvStepClock(), at: Map<string, number> = new Map(), byName: Map<string, number> = new Map(), used: Set<number> = new Set();
    const make = (last: string, first: string, key: string, works: number[]): WvPmPerson => ({ last, first, id: "", key, rel: "", by: "", n: works.length, also: 0, s: works.length, ...spanOf(works, L.years), works });
    const people: WvPmPerson[] = [], keys: string[] = [], kept: string[] = [];
    for (let i = 0; i < L.kept; i++) { const p = L.people[i], key = keyOf(p.rec); at.set(key, i); people.push(make(p.last, p.first, key, p.works)); keys.push(p.key); kept.push(p.rec); if (clk.due()) { yield; clk.resumed(); } }
    const students: Map<string, Set<string>> = new Map();
    for (const e of edges) if (!at.has(e.mentor) && at.has(e.trainee)) { const s = students.get(e.mentor); if (s) s.add(e.trainee); else students.set(e.mentor, new Set([e.trainee])); }
    const links = Array.from(students).filter(([, s]) => s.size > 1).sort((a, b) => b[1].size - a[1].size || (a[0] < b[0] ? -1 : 1)).slice(0, WV_PS_KIN).map(([key]) => key);
    if (links.length) for (let i = L.kept; i < L.people.length; i++) { byName.set(L.people[i].key, i); if (clk.due()) { yield; clk.resumed(); } }
    for (const key of links) {
        const w = who(key), i = wvPpGivenWhole(w.last, w.first) ? byName.get("n:" + wvPpNameKey(w.last, w.first)) : undefined, p = i === undefined || used.has(i) ? null : L.people[i];
        if (p) used.add(i!);
        at.set(key, people.length);
        people.push(p ? make(p.last, p.first, key, p.works) : make(w.last, w.first, key, []));
        keys.push(p ? p.key : "k:" + key);
        kept.push("");
    }
    const linked = people.length;
    for (let i = L.kept; i < L.people.length; i++) {
        if (used.has(i)) continue;
        const p = L.people[i];
        people.push(make(p.last, p.first, "", p.works));
        keys.push(p.key);
        kept.push("");
        if (clk.due()) { yield; clk.resumed(); }
    }
    const lines: WvPmLine[] = [], seen: Set<string> = new Set();
    for (const edge of edges) {
        const from = at.get(edge.mentor), to = at.get(edge.trainee), id = from + " " + to;
        if (from === undefined || to === undefined || from === to || seen.has(id) || seen.has(to + " " + from)) continue;
        seen.add(id);
        lines.push({ from, to, edge });
    }
    const M: WvPmModel = { people, total: people.length, others: people.length, lines, folded: [], left: [], years: L.years };
    return { M, keys, kept, whole: true, seeds: [], tree: wvPsTrees(people.length, lines), always: people.map((_p, i) => i >= L.kept && i < linked), late: people.length, fold: yield* foldSteps(people) };
}

/** The papers of several seeds, each once, whichever of them list it, and which are whose (places in `all`). OpenAlex's works (`oa`, first:
 *  they name all the authors) are told by OpenAlex's id alone, as each seed's own list and map count them: an article and its preprint,
 *  both matched to one item of yours, are two on every map (peoplefix357, P11). The others (`more`) by id, DOI or item. */
export function* wvPsPapersSteps<T extends { w: { id: string; doi: string }; ids: readonly number[] | null }>(rows: ReadonlyArray<{ oa: readonly T[]; more: readonly T[] }>): WvCbSteps<{ all: T[]; works: number[][] }> {
    const clk = wvStepClock(), all: T[] = [], at: Map<string, number> = new Map(), works: Array<Set<number>> = rows.map(() => new Set());
    for (const part of ["oa", "more"] as const) for (let k = 0; k < rows.length; k++) for (const r of rows[k][part]) {
        if (clk.due()) { yield; clk.resumed(); }
        const names = [r.w.id, ...(r.w.doi ? ["d:" + r.w.doi.toLowerCase()] : []), ...(r.ids || []).map((id) => "i:" + id)];
        let i = (part === "oa" ? names.slice(0, 1) : names).map((n) => at.get(n)).find((x) => x !== undefined);
        if (i === undefined) { i = all.length; all.push(r); }
        for (const n of names) if (!at.has(n)) at.set(n, i);
        works[k].add(i);
    }
    return { all, works: works.map((s) => Array.from(s).sort((x, y) => x - y)) };
}

/** A seed: its record, its key in the family, and which papers of the model are its own. */
export interface WvPsSeed { rec: string; key: string; works: number[] }
const keyOfOne = (p: WvPmPerson, i: number): string => (p.key ? "k:" + p.key : p.id ? "o:" + p.id : "n:" + wvPpNameKey(p.last, p.first) + (p.first ? "" : " " + i));

interface Kin { i: number; as: string; n: number }
/** Who of the seeds' families is always there (`on`), and who is not (`rest`), as places. Each seed has its turn: its mentors, then who signs
 *  the most with it (`n`); WV_PS_KIN in all, and of no seed more students than on the map of one. */
function kinOf(families: Kin[][]): { on: number[]; rest: number[] } {
    const student: Map<number, number[]> = new Map(), has = families.map(() => 0), on: Set<number> = new Set(), all: Set<number> = new Set();
    families.forEach((l, k) => { for (const x of l) if (x.as === "student") { const s = student.get(x.i); if (s) s.push(k); else student.set(x.i, [k]); } });
    const turns = families.map((l) => l.slice().sort((a, b) => Number(b.as === "mentor") - Number(a.as === "mentor") || b.n - a.n || a.i - b.i));
    for (let t = 0, more = true; more; t++) {
        more = false;
        for (const l of turns) {
            const x = l[t];
            if (!x) continue;
            more = true;
            all.add(x.i);
            const of = student.get(x.i) || [];
            if (on.has(x.i) || on.size >= WV_PS_KIN || (x.as !== "mentor" && of.some((k) => has[k] >= WV_PM_TRAINEES))) continue;
            on.add(x.i);
            for (const k of of) has[k]++;
        }
    }
    return { on: Array.from(on).sort((a, b) => a - b), rest: Array.from(all).filter((i) => !on.has(i)) };
}

/** The people round several seeds: these, the families of each, then their co-authors: who signs with several of them first, then the
 *  strongest of each seed in turn, so that no seed's fill the map; last, the relatives past the families' limit (kinOf). `m`: the papers
 *  of any of them, no author left out. `keptOf`: whose record each is. Told apart as round one researcher (wvPmModelSteps). */
export function* wvPsSeedsSteps(m: WvScModel, seeds: readonly WvPsSeed[], families: readonly WvPmFamily[], who: (key: string) => WvPmWho, keptOf: (people: WvPmPerson[]) => WvCbSteps<string[]>, years?: [number, number]): WvCbSteps<WvPsNet> {
    const rel: WvPmFamily["rel"] = new Map(), edges: WvLtEdge[] = [], seen: Set<string> = new Set(), none = "\u0000";
    // One rel for all: here nobody is the mentor or the student of THE one in the middle, and no student is only a number.
    for (const s of seeds) rel.set(s.key, "grand");
    for (const f of families) {
        for (const k of f.rel.keys()) if (!rel.has(k)) rel.set(k, "grand");
        for (const e of f.edges) { const id = e.mentor + "\n" + e.trainee; if (seen.has(id) || seen.has(e.trainee + "\n" + e.mentor)) continue; seen.add(id); edges.push(e); }
    }
    const M = yield* wvPmModelSteps(m, { self: none, rel, edges, folded: [] }, who, years ? { years } : {}), clk = wvStepClock(), kin = rel.size, own: Set<string> = new Set(seeds.map((s) => s.rec));
    const inYears = (w: number): boolean => { const y = M.years[w]; return !years || (y !== null && y >= years[0] && y <= years[1]); };
    // The papers of a seed's list are the seed's, however its name is written on them.
    const whose: Map<number, number[]> = new Map();
    seeds.forEach((s, k) => {
        const works = s.works.filter(inYears);
        Object.assign(M.people[k], { works, n: works.length, s: works.length, also: 0, ...spanOf(works, M.years) });
        for (const w of works) { const l = whose.get(w); if (l) l.push(k); else whose.set(w, [k]); }
    });
    const kept0 = yield* keptOf(M.people);
    clk.resumed();
    interface Co { i: number; with_: Map<number, number>; most: number; of: number }
    const shared = (i: number): Map<number, number> => { const n: Map<number, number> = new Map(); for (const w of M.people[i].works) for (const k of whose.get(w) || []) n.set(k, (n.get(k) || 0) + 1); return n; };
    const place = new Map(Array.from(rel.keys(), (key, i) => [key, i])), near: Array<Map<number, number>> = [];
    for (let i = 0; i < kin; i++) { near.push(shared(i)); if (clk.due()) { yield; clk.resumed(); } }
    const { on, rest } = kinOf(families.map((f, k) => Array.from(f.rel).flatMap(([key, as]) => { const i = place.get(key)!; return i < seeds.length ? [] : [{ i, as, n: near[i].get(k) || 0 }]; })));
    const co: Co[] = [], turn: Co[][] = seeds.map(() => []), several: Co[] = [];
    for (let i = kin; i < M.people.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        // The seed itself, under another profile or writing of the name.
        if (own.has(kept0[i])) continue;
        const with_ = shared(i);
        let of = 0, most = 0;
        for (const [k, n] of with_) if (n > most) { most = n; of = k; }
        const c = { i, with_, most, of };
        co.push(c);
        if (with_.size > 1) several.push(c); else turn[of].push(c);
    }
    const by = (a: Co, b: Co): number => b.most - a.most || M.people[b.i].s - M.people[a.i].s || a.i - b.i;
    several.sort((a, b) => b.with_.size - a.with_.size || by(a, b));
    for (const l of turn) l.sort(by);
    const order = several.map((c) => c.i);
    for (let k = 0, more = true; more; k++) { more = false; for (const l of turn) if (l[k]) { order.push(l[k].i); more = true; } }
    const first = seeds.length + on.length, all = [...seeds.map((_s, k) => k), ...on, ...order, ...rest], now = new Map(all.map((i, k) => [i, k])), people = all.map((i) => Object.assign(M.people[i], { rel: "" as const }));
    const kept = all.map((i) => kept0[i]);
    seeds.forEach((s, k) => { kept[k] = s.rec; });
    const lines = M.lines.map((l) => ({ ...l, from: now.get(l.from)!, to: now.get(l.to)! })), out: WvPmModel = { ...M, people, lines, total: people.length, others: people.length - first };
    return { M: out, keys: people.map((p, i) => (i < seeds.length ? "r:" + seeds[i].rec : keyOfOne(p, i))), kept, whole: false, seeds: seeds.map((_s, k) => k), tree: wvPsTrees(people.length, lines), always: people.map((_p, i) => i < first), late: people.length - rest.length, fold: yield* foldSteps(people) };
}

// ---- who is drawn, and where in the list -----------------------------------------------

/** People drawn: of each seed at first, at first in all, at most. A library's families come on top of these two (WV_PS_KIN at most). */
const EACH = 60, FIRST = 300, MOST = 480;
const fixed = (N: Pick<WvPsNet, "always">): number => N.always.reduce((n, a) => n + (a ? 1 : 0), 0);
export const wvPsLimit = (N: Pick<WvPsNet, "always" | "whole">): number => (N.whole ? MOST + fixed(N) : MOST);
/** Places in `M.people`: those that are always there, and others that pass until there are `most` of them all, 0 for as many as at first,
 *  without the relatives left out; then those a search put on the map. */
export function wvPsShown(N: Pick<WvPsNet, "M" | "kept" | "whole" | "always" | "keys" | "seeds" | "late">, o: { most: number; kind: "" | "kept" | "ring"; extra?: ReadonlySet<string> }): number[] {
    const out: number[] = [], there = fixed(N), room = Math.min(wvPsLimit(N), o.most || (N.whole ? FIRST + there : Math.min(FIRST, there + EACH * N.seeds.length)));
    let n = there;
    N.M.people.forEach((_p, i) => {
        if (N.always[i]) out.push(i);
        else if (n < room && (o.most || i < N.late) && (!o.kind || !!N.kept[i] === (o.kind === "kept"))) { out.push(i); n++; }
        else if (o.extra && o.extra.has(N.keys[i])) out.push(i);
    });
    return out;
}
/** How many could be drawn with this choice. */
export const wvPsCount = (N: Pick<WvPsNet, "M" | "kept" | "always">, kind: "" | "kept" | "ring"): number => N.M.people.reduce((n, _p, i) => n + (N.always[i] || !kind || !!N.kept[i] === (kind === "kept") ? 1 : 0), 0);

/** A dot's reach: its area says the papers, the family's too; a seed is seen at once. */
export const wvPsReach = (N: Pick<WvPsNet, "M" | "seeds">, i: number): number => Math.max(N.seeds.includes(i) ? 8 : 0, wvCvRadius(N.M.people[i].n, WV_PM_SCALE));

/** One heading of the list and who is under it: places in `M.people`, `n` the papers its row says. "family": of `of`; "with": who signs with the
 *  seed `of`, or is of its family. Everybody who is drawn is under one heading, and one only. */
export interface WvPsPart { part: "seeds" | "several" | "with" | "family" | "beside" | "alone"; of: number; rows: Array<{ i: number; n: number }> }
/** Who an arrow leads to from each, or with `both` whoever is at its other end. */
function linked(lines: readonly WvPmLine[], both: boolean): Map<number, number[]> {
    const out: Map<number, number[]> = new Map(), put = (a: number, b: number): void => { const l = out.get(a); if (l) l.push(b); else out.set(a, [b]); };
    for (const l of lines) { put(l.from, l.to); if (both) put(l.to, l.from); }
    return out;
}
/** `pairs`: of `shown`, as wvPmPairsSteps gives them. */
export function wvPsParts(N: WvPsNet, shown: readonly number[], pairs: ReadonlyArray<ReadonlyMap<number, number>>): WvPsPart[] {
    const P = N.M.people, place = new Map(shown.map((p, k) => [p, k])), out: WvPsPart[] = [], many = (a: { i: number; n: number }, b: { i: number; n: number }): number => b.n - a.n || a.i - b.i;
    const put = (part: WvPsPart["part"], of: number, rows: WvPsPart["rows"]): void => { if (rows.length) out.push({ part, of, rows }); };
    const own = (i: number): { i: number; n: number } => ({ i, n: P[i].n });
    if (N.whole) {
        const fam: Map<number, number[]> = new Map(), beside: number[] = [], alone: number[] = [];
        for (const i of shown) {
            if (N.tree[i] >= 0) { const l = fam.get(N.tree[i]); if (l) l.push(i); else fam.set(N.tree[i], [i]); }
            else if (Array.from(pairs[place.get(i)!].keys()).some((k) => N.tree[shown[k]] >= 0)) beside.push(i);
            else alone.push(i);
        }
        // The first mentor first, then as the arrows go down.
        const to = linked(N.M.lines, false), down = (root: number, l: number[]): number[] => { const s = new Set(l), seen = [root], got = new Set(seen); for (let k = 0; k < seen.length; k++) for (const j of to.get(seen[k]) || []) if (!got.has(j)) { got.add(j); seen.push(j); } return [...seen.filter((i) => s.has(i)), ...l.filter((i) => !got.has(i))]; };
        for (const [root, l] of Array.from(fam).sort((a, b) => b[1].length - a[1].length || a[0] - b[0])) put("family", root, down(root, l).map(own));
        put("beside", -1, beside.map(own).sort(many));
        put("alone", -1, alone.map(own).sort(many));
        return out;
    }
    const seed = new Set(N.seeds), near: Map<number, number> = new Map(), queue: number[] = N.seeds.slice();
    // Whose family: the seed the fewest arrows away.
    for (const s of queue) near.set(s, s);
    const kin = linked(N.M.lines, true);
    for (let k = 0; k < queue.length; k++) for (const j of kin.get(queue[k]) || []) if (!near.has(j)) { near.set(j, near.get(queue[k])!); queue.push(j); }
    const of: Map<number, Array<{ i: number; n: number }>> = new Map(N.seeds.map((s) => [s, []])), several: number[] = [];
    for (const i of shown) {
        if (seed.has(i)) continue;
        const l = N.seeds.flatMap((s) => { const k = place.get(s), n = k === undefined ? 0 : pairs[place.get(i)!].get(k) || 0; return n ? [{ s, n }] : []; });
        if (l.length > 1) several.push(i);
        else { const s = l.length ? l[0].s : near.get(i); if (s !== undefined) of.get(s)!.push({ i, n: l.length ? l[0].n : 0 }); }
    }
    put("seeds", -1, N.seeds.filter((s) => place.has(s)).map(own));
    put("several", -1, several.map(own).sort(many));
    for (const s of N.seeds) put("with", s, of.get(s)!.sort(many));
    return out;
}

// ---- names -----------------------------------------------------------------------------

/** How far from the dot a name is looked for: of a seed or a family, of the others. */
const FAR = 26, NEAR = 6;
/** The rings the name of one kept may lie on, where nothing else is free: in a crowd they come first. */
const COVERS = 4;
/** The names that have room beside their dot, on nothing that is there (`taken`: the arrows are among it): the seeds', the families', those
 *  kept, then the others', in each the most papers first; at most `most`. In a crowd the name of one kept lies where it covers the fewest
 *  rings. One without room is not written: pointing at the dot and the list say it. `x`, `y`, `r`, `wide`: of `shown`; `only`: nobody but these places in it. */
export function wvPsNames(N: WvPsNet, shown: readonly number[], at: { x: ArrayLike<number>; y: ArrayLike<number>; r: ArrayLike<number> }, wide: ArrayLike<number>, room: { w: number; h: number }, taken: readonly WvPmBox[], most: number, only?: ReadonlySet<number>): Array<{ i: number; x: number; y: number }> {
    const seed = new Set(N.seeds), rank = shown.map((i) => (seed.has(i) ? 0 : N.tree[i] >= 0 ? 1 : N.kept[i] ? 2 : 3)), out: Array<{ i: number; x: number; y: number }> = [];
    const dots: WvPmBox[] = shown.map((_p, i) => ({ x: at.x[i] - at.r[i], y: at.y[i] - at.r[i], w: 2 * at.r[i], h: 2 * at.r[i] })), boxes: WvPmBox[] = [...taken, ...dots], rings = dots.filter((_b, i) => rank[i] === 3), hard: WvPmBox[] = [...taken, ...dots.filter((_b, i) => rank[i] < 3)];
    for (const i of shown.map((_p, k) => k).sort((a, b) => rank[a] - rank[b] || N.M.people[shown[b]].n - N.M.people[shown[a]].n || a - b)) {
        if (out.length >= most) break;
        if (only && !only.has(i)) continue;
        const dot = { x: at.x[i], y: at.y[i], r: at.r[i] };
        // Hundreds of dots at each drawing: only what is within reach of its name is compared with it.
        const X = dot.r + FAR + wide[i] + 12, Y = dot.r + FAR + 34, about = (l: WvPmBox[]): WvPmBox[] => l.filter((b) => b.x < dot.x + X && b.x + b.w > dot.x - X && b.y < dot.y + Y && b.y + b.h > dot.y - Y);
        let got = wvCmFree(dot, wide[i], room, about(boxes), rank[i] < 2 ? FAR : NEAR);
        if (!got && rank[i] < 3) {
            const on = wvCmLeast(dot, wide[i], room, about(hard), about(rings), NEAR);
            if (on && on.on <= COVERS) got = { x: on.x, y: on.y };
        }
        if (!got) continue;
        out.push({ i, ...got });
        const own = { ...got, w: wide[i], h: 14 };
        boxes.push(own);
        hard.push(own);
    }
    return out;
}
