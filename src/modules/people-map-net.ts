// What the map of everybody, or of several researchers, reads (peopleall352; people-map.ts draws it): who is on it, from what is on this
// computer only -- the library index the Researchers list is counted with, the publications read for each researcher, the family
// tree's graph -- and the places it keeps from one opening to the next. The rules are lib/people-starts.ts and lib/people-net*.ts.
//
//   - A whole library: its papers' authors, each paper once.
//   - Several researchers, the seeds: the same papers as the Publications of each page lists. One whose publications were never read
//     is on the map with what your libraries hold by their name, and is told (`unread`).
//   - The places: weavero/people-map-places.json, for the starts used last. Another computer draws its own.

import { wvPpCacheOf } from "../lib/people-asked";
import { wvPmFamily } from "../lib/people-map";
import type { WvPmPerson, WvPmWho } from "../lib/people-map";
import { wvPlModelSteps } from "../lib/people-net-lib";
import { wvPpCutOf } from "../lib/people-rest";
import type { WvPpCut } from "../lib/people-rest";
import { wvPpIds, wvPpNameForms, wvPpRejectedForms, wvPpWorksDate } from "../lib/people-record";
import type { WvPpRecord } from "../lib/people-record";
import { wvScModelSteps } from "../lib/people-scope";
import { wvPpWorkIsDoiOnly } from "../lib/people-sources";
import type { WvPpWork } from "../lib/people-sources";
import { WvPsNet, WvPsSeed, wvPsPapersSteps, wvPsRead, wvPsSeedsSteps, wvPsWholeSteps } from "../lib/people-starts";
import { wvLtDedupe } from "../lib/people-tree";
import type { WvLtEdge } from "../lib/people-tree";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvStorePath, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvSleep } from "../lib/timers";
import type { WvPpIdent, WvPpLibCur } from "./people-libcount";
import type { WvLtCtx } from "./people-lineage";
import { wvScPapersSteps } from "./people-scope";
import type { WvScRow } from "./people-scope";

declare const Zotero: { debug(s: string): void };

type Cache = { works?: WvPpWork[]; date?: unknown; worksDate?: unknown };
type Matches = Map<string, { key: string; inLib: Map<string, number[]> | null }>;
/** What this file calls on the plugin. */
export interface WvPmNetHost {
    _wvPpLibIx?: WvPpLibCur | null;
    _wvPpCacheGens?: Map<string, number>;
    _wvAftNow(): object | null;
    _wvPeopleLibIndexBuild(): Promise<unknown>;
    _wvPpLibIdentsRead(ids: number[], into: Map<number, WvPpIdent>): Promise<void>;
    _wvPeopleCacheRead(id: string): Promise<Cache | null>;
    _wvPeopleWorksMatched(memo: Matches, recId: string, works: WvPpWork[], date: string): Promise<Map<string, number[]>>;
    _wvPeopleEpmcRows(rec: WvPpRecord, cache: Cache | null, works: WvPpWork[], memo: Matches, part?: WvPpCut | null): Promise<{ on: Map<string, WvScRow["epmc"]>; rows: WvScRow[] }>;
    _wvPeopleWorksByName(rec: WvPpRecord, rows: WvScRow[], part?: WvPpCut | null, wait?: boolean): Promise<WvScRow[]>;
    _wvPpIdsPending(ids: readonly number[]): number[];
    _wvPeoplePaneWorksPending(rec: WvPpRecord): number[];
    _wvPpLibsReady(libs: readonly number[]): Promise<void>;
    _wvPeopleScopeOneOf(): Map<string, string>;
}
/** `unread`: the seeds whose publications were never read. */
export interface WvPmNetGot { net: WvPsNet; unread: string[] }
export interface WvPmNetAsk {
    P: WvPmNetHost; run: <T>(g: WvCbSteps<T>) => Promise<T | null>; stopped: () => boolean;
    recs: WvPpRecord[]; ctx: WvLtCtx; who: (key: string) => WvPmWho; years?: [number, number];
}

/** What the map reads of each record, as a number, another one once that changed: the names, the family, the ids the tree goes by; and with
 *  the OpenAlex ids. */
const stamps: WeakMap<WvPpRecord, { as: string; all: [string, string]; v: [number, number] }> = new WeakMap();
let turn = 0;
export function wvPmStampOf(r: WvPpRecord): [number, number] {
    const as = [r.modified, r.last, r.first].join("\n"), had = stamps.get(r);
    if (had && had.as === as) return had.v;
    const a = JSON.stringify([r.last, r.first, wvPpNameForms(r), wvPpRejectedForms(r), r.aft, r.lines.filter((l) => l.fact === "orcid" || l.fact === "phd.year" || l.fact.startsWith("link.")).map((l) => [l.fact, l.value, l.status, l.ref])]), all: [string, string] = [a, a + wvPpIds(r, "openalex").join()];
    const v = all.map((s, i) => (had && had.all[i] === s ? had.v[i] : ++turn)) as [number, number];
    stamps.set(r, { as, all, v });
    return v;
}
/** What the map of start `key` was read from, in short: another one, and it is read again. Not at each researcher looked up: what is read
 *  of the others is their names and their family, and the publications of the seeds alone. */
export const wvPmNetStamp = (P: WvPmNetHost, key: string, recs: readonly WvPpRecord[]): string => {
    const s = wvPsRead(key), gens = P._wvPpCacheGens;
    return [P._wvPpLibIx ? P._wvPpLibIx.ver : 0, P._wvAftNow() ? 1 : 0, ...s.seeds.map((id) => (gens && gens.get(id)) || 0), ...recs.map((r) => r.id + ":" + wvPmStampOf(r)[s.whole ? 0 : 1])].join("/");
};

function* missingSteps(cur: WvPpLibCur): WvCbSteps<number[]> {
    const clk = wvStepClock(), out: Set<number> = new Set();
    for (const l of cur.ix.items.values()) {
        for (const [item, authored] of l) if (authored && !cur.idents.has(item)) out.add(item);
        if (clk.due()) { yield; clk.resumed(); }
    }
    return Array.from(out);
}

function* wholeSteps(cur: WvPpLibCur, lib: number, a: WvPmNetAsk): WvCbSteps<WvPsNet> {
    const clk = wvStepClock(), edges: WvLtEdge[] = [];
    let idents: ReadonlyMap<number, WvPpIdent> = cur.idents;
    if (lib) {
        const of: Map<number, WvPpIdent> = new Map();
        for (const [id, x] of cur.idents) { if (x.lib === lib) of.set(id, x); if (clk.due()) { yield; clk.resumed(); } }
        idents = of;
    }
    const L = yield* wvPlModelSteps(cur.ix, idents, a.recs, a.years ? { years: a.years } : {}), keyOf = (rec: string): string => a.ctx.canon("r:" + rec);
    clk.resumed();
    for (const r of a.recs) { const key = keyOf(r.id); edges.push(...wvLtDedupe(a.ctx.graph.mentorsOf(key), "mentor").filter((e) => e.mentor !== e.trainee)); if (clk.over()) { yield; clk.resumed(); } }
    return yield* wvPsWholeSteps(L, edges, keyOf, a.who);
}

/** The people of the library `lib`, 0 for all of them, the index being read; null when stopped. */
export async function wvPmWholeNet(lib: number, a: WvPmNetAsk): Promise<WvPmNetGot | null> {
    const cur = a.P._wvPpLibIx;
    if (!cur) throw new Error("no library index");
    const missing = await a.run(missingSteps(cur));
    if (!missing) return null;
    if (missing.length) await a.P._wvPpLibIdentsRead(missing, cur.idents);
    const net = a.stopped() ? null : await a.run(wholeSteps(cur, lib, a));
    return net && { net, unread: [] };
}

/** How long a group library not loaded yet is waited for (ms). */
const LOAD_MS = 1500;
interface SeedRows { oa: WvScRow[]; more: WvScRow[] }

/** The people round the seeds, from their papers. */
function* seedsSteps(rows: SeedRows[], seeds: WvPpRecord[], oneOf: ReadonlyMap<string, string>, a: WvPmNetAsk, keptOf: (people: WvPmPerson[]) => WvCbSteps<string[]>): WvCbSteps<WvPsNet> {
    const { all, works } = yield* wvPsPapersSteps(rows);
    const model = yield* wvScModelSteps(yield* wvScPapersSteps(all, new Set(), oneOf), []), keys = seeds.map((s) => a.ctx.canon("r:" + s.id));
    const S: WvPsSeed[] = seeds.map((s, k) => ({ rec: s.id, key: keys[k], works: works[k] }));
    return yield* wvPsSeedsSteps(model, S, keys.map((key) => wvPmFamily(a.ctx.graph, key)), a.who, keptOf, a.years);
}

/** The people round the researchers `seeds`. `late`: a library that took long is loaded, the papers can be read again. */
export async function wvPmSeedsNet(seeds: WvPpRecord[], a: WvPmNetAsk, memo: Matches, keptOf: (people: WvPmPerson[]) => WvCbSteps<string[]>, late: () => void): Promise<WvPmNetGot | null> {
    const P = a.P, rows: SeedRows[] = [], unread: string[] = [], read: Array<{ rec: WvPpRecord; cache: Cache | null; works: WvPpWork[]; cut: WvPpCut | null; inLib: Map<string, number[]> }> = [], libs: Set<number> = new Set();
    for (const rec of seeds) {
        const cache = wvPpCacheOf(rec, await P._wvPeopleCacheRead(rec.id)) as Cache | null, all = cache && Array.isArray(cache.works) ? cache.works : null, works = (all || []).filter((w) => w && !wvPpWorkIsDoiOnly(w)), cut = wvPpCutOf(cache);
        if (!all) unread.push(rec.id);
        const inLib = works.length ? await P._wvPeopleWorksMatched(memo, rec.id, works, wvPpWorksDate(cache)) : new Map<string, number[]>();
        if (a.stopped()) return null;
        for (const l of [...P._wvPpIdsPending([...inLib.values()].flat()), ...P._wvPeoplePaneWorksPending(rec)]) libs.add(l);
        read.push({ rec, cache, works, cut, inLib });
    }
    // Once for all the seeds: a slow library is one wait, not one for each.
    if (libs.size) {
        let there = false;
        const ready = P._wvPpLibsReady(Array.from(libs)).then(() => { there = true; });
        await Promise.race([ready, wvSleep(LOAD_MS)]);
        if (!there) ready.then(late).catch((e: unknown) => Zotero.debug("[Weavero] people map libraries: " + (e instanceof Error ? e.message : "")));
        if (a.stopped()) return null;
    }
    for (const { rec, cache, works, cut, inLib } of read) {
        const oa: WvScRow[] = works.map((w) => ({ w, ids: inLib.get(w.id) || null, kind: "", type: "", venue: "" })), epmc = await P._wvPeopleEpmcRows(rec, cache, works, memo, cut);
        rows.push({ oa, more: epmc.rows.concat(await P._wvPeopleWorksByName(rec, oa.concat(epmc.rows), cut, false)) });
        if (a.stopped()) return null;
    }
    const net = await a.run(seedsSteps(rows, seeds, P._wvPeopleScopeOneOf(), a, keptOf));
    return net && { net, unread };
}

// ---- the places ------------------------------------------------------------------------

const FILE = "people-map-places.json";
/** The starts kept, and the people of one. */
const STARTS = 20, PEOPLE = 1500;
type Places = Record<string, [number, number]>;
interface Doc { v: 1; starts: Array<{ k: string; p: Places }> }
let doc: Promise<{ d: Doc; write: boolean }> | null = null;

const ok = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Math.abs(n) <= 1.01);
const load = (): Promise<{ d: Doc; write: boolean }> => doc ?? (doc = wvStoreRead(wvStorePath(FILE)).then((r) => {
    const starts: Doc["starts"] = [], l: unknown = r.status === "ok" && r.doc && (r.doc as Partial<Doc>).starts;
    for (const s of Array.isArray(l) ? l : []) if (s && typeof s.k === "string" && s.p && typeof s.p === "object") starts.push({ k: s.k, p: Object.fromEntries(Object.entries(s.p as Places).filter(([, v]) => ok(v))) });
    // Not read (a lock): what is there is not written over.
    return { d: { v: 1, starts }, write: r.status !== "io-error" };
}));
/** The same seeds in another order are the same map. */
const nameOf = (key: string): string => { const s = wvPsRead(key); return s.whole ? key : s.seeds.slice().sort().join(","); };

/** Where the people of the start `key` stood last (lib/people-net.ts wvPnKeep); undefined: never drawn. */
export async function wvPmPlacesOf(key: string): Promise<Map<string, [number, number]> | undefined> {
    const { d } = await load(), s = d.starts.find((x) => x.k === nameOf(key));
    return s && new Map(Object.entries(s.p));
}
/** They stand there now. Those not drawn this time keep their place, the first `PEOPLE` of all. */
export async function wvPmPlacesKeep(key: string, now: ReadonlyMap<string, [number, number]>): Promise<void> {
    const L = await load(), k = nameOf(key), was = L.d.starts.find((x) => x.k === k), p: Places = Object.fromEntries(now);
    let n = now.size;
    if (was) for (const [who, at] of Object.entries(was.p)) { if (n >= PEOPLE) break; if (!(who in p)) { p[who] = at; n++; } }
    L.d.starts = [{ k, p }, ...L.d.starts.filter((x) => x !== was)].slice(0, STARTS);
    if (L.write) await wvStoreWrite(wvStorePath(FILE), L.d, { pretty: null });
}
/** For the specs: read from the file again, as after a restart. */
export function wvPmPlacesForget(): void { doc = null; }
