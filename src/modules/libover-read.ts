// Module: the libraries read for the Library Overview (WvLoReader, lib/libover-types.ts): one index for all the windows, read from the database by
// SELECT alone (lib/libover-rows.ts), so that a group library whose items Zotero has not loaded is counted too. Nothing is written, nothing sent,
// nothing kept on disk.
//
// READ AGAIN. One observer, while a page looks on or an index is kept, only says that something moved. The pages are told once it has been
// quiet for a moment, and never sooner than PACE says after the last reading: a library being filled is not read again and again. Until then
// the index there is, is the answer. What the user chose (Zotero's automatic tags, the researchers, Citing Papers) counts when the tab
// is next in front (`fresh`). What only the facts say (another annotation on an annotated paper, a paper retracted, a PDF whose pages were
// counted: Zotero's "refresh") reads no library again: who shows them is told apart (`watchFacts`), and asks its four queries.

import { wvLo } from "../lib/libover-count";
import { WV_LO_FIELDS, WV_LO_NAMES, WvLoGather, wvLoCitesSteps, wvLoPage, wvLoSql } from "../lib/libover-rows";
import type { WvLoEnv, WvLoField } from "../lib/libover-rows";
import { WV_LO_FLAG } from "../lib/libover-types";
import type { WvLoIndex, WvLoRaw, WvLoReader } from "../lib/libover-types";
import { wvLivePlugin } from "../lib/live";
import type { WvPpRecord } from "../lib/people-record";
import type { WvCbIndex, WvCbSteps } from "../lib/ref-citedby";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvLoReadFacts } from "./libover-fread";
import { wvPmStampOf } from "./people-map-net";
import { wvPaAnnotsOnly } from "./people-wannots";

interface Host {
    _wvSlSteps<T>(g: WvCbSteps<T>, me: { stop: boolean }, win: Window | null): Promise<T | null>;
    _wvSlIdle(win: Window | null): Promise<void>;
    _wvPeopleOn(): boolean; _wvPeopleLoad(): Promise<WvPpRecord[]>;
    _wvCbOn(): boolean; _wvCbLoad(): Promise<WvCbIndex>; _wvCbIx?: WvCbIndex | null; _wvCbRunning?: boolean;
}
const live = (): Host | null => wvLivePlugin() as Host | null;

/** ms. `quiet`: after the last change; `least`, and `times` as long as it took: between the beginnings of two readings. */
const PACE = { quiet: 2000, least: 30000, times: 10 };
/** The sets of libraries kept, the last ones asked for. */
const KEEP = 2;
const AUTO = "tagSelector.showAutomatic";
const TYPES = ["item", "item-tag", "collection", "collection-item", "tag", "trash", "group", "setting"] as const;

interface Kept { key: string; ix: WvLoIndex; /** What it was read under, and after how many changes. */ sig: string; at: number; began: number; took: number }
type Asker = { me: { stop: boolean }; tick?: (done: number, all: number) => void };
interface Run { key: string; sig: string; askers: Asker[]; stop: boolean; p: Promise<Kept | null> }

let kept: Kept[] = [], runs: Run[] = [];
/** How many changes were seen; how many times all was dropped. */
let changes = 0, drops = 0;
const watchers: Set<() => void> = new Set(), factWatchers: Set<() => void> = new Set();
let factTimer: unknown = null, timer: unknown = null, observer: string | null = null, pref: symbol | null = null;

const keyOf = (libs: readonly number[]): string => Array.from(new Set(libs)).sort((a, b) => a - b).join(",");
const autoTags = (): boolean => Zotero.Prefs.get(AUTO) !== false;

/** What each index was read under. */
const under: WeakMap<WvLoIndex, string> = new WeakMap();
/** The state of the reference lists of the PDFs; while they are being read, at each PDF another one, the state before. */
let citing = "";
async function citingOf(P: Host): Promise<string> {
    if (!P._wvCbOn()) return citing = "";
    const ix = await P._wvCbLoad();
    if (!citing || !P._wvCbRunning) citing = "cited " + (ix ? ix.seq : 0);
    return citing;
}
/** The records of Researchers, when it is on; what the index depends on besides the libraries. */
async function around(P: Host): Promise<{ people: WvPpRecord[]; sig: string }> {
    const people = P._wvPeopleOn() ? await P._wvPeopleLoad() : [], cited = await citingOf(P);
    return { people, sig: [autoTags() ? "auto" : "own", cited, people.map((r) => r.id + ":" + wvPmStampOf(r)[0]).join()].join("|") };
}

// ---- the observer --------------------------------------------------------------------------------

/** Feed items alone: they are in no library of the page. */
function feedsAlone(ids: ReadonlyArray<string | number>, extra: unknown): boolean {
    const of = (id: string | number): number | null => {
        const x = (extra as Record<string, { libraryID?: number }> | null)?.[id];
        if (x && typeof x.libraryID === "number") return x.libraryID;
        const it = Zotero.Items.getLibraryAndKeyFromID(Number(id)) as { libraryID: number } | false;
        return it ? it.libraryID : null;
    };
    return !!ids.length && ids.every((id) => { const l = of(id), lib = l && Zotero.Libraries.get(l); return !!lib && lib.libraryType === "feed"; });
}
/** Annotations written: do they make a paper of ours an annotated one, or may one binned be its last? Every other is nothing to the page: a PDF
 *  being annotated is not a library to read again. */
function annotates(event: string, ids: ReadonlyArray<string | number>): boolean {
    // While libraries are read, what was read of the paper is not known here.
    if (event === "trash" || (event === "add" && runs.length)) return true;
    const files = event === "add" ? new Set(ids.map((id) => (Zotero.Items.get(Number(id)) as Zotero.Item | false || null)?.parentItemID).filter(Boolean)) : [];
    for (const f of files) {
        const paper = (Zotero.Items.get(Number(f)) as Zotero.Item | false || null)?.parentItemID;
        if (paper && kept.some((k) => { const p = k.ix.ids.findIndex((l) => l.includes(Number(paper))); return p >= 0 && !(k.ix.flag[p] & WV_LO_FLAG.annotated); })) return true;
    }
    return false;
}
function seen(event: string, type: string, ids: ReadonlyArray<string | number>, extra: unknown): void {
    if (event === "redraw") return;
    if (event === "refresh") { if (type === "item" && !feedsAlone(ids, extra)) factsMoved(); return; }
    if (type === "setting" && !ids.some((x) => String(x).endsWith("/tagColors"))) return;
    if (type === "item" && feedsAlone(ids, extra)) return;
    if (type === "item" && wvPaAnnotsOnly(event, ids)) { factsMoved(); if (!annotates(event, ids)) return; }
    moved();
}
function moved(): void { changes++; soon(PACE.quiet); }
const tell = (l: ReadonlySet<() => void>): void => { for (const fn of Array.from(l)) { try { fn(); } catch (e) { Zotero.logError(e as Error); } } };
/** Tells who shows the facts, once it is quiet. */
function factsMoved(): void {
    wvClearTimeout(factTimer);
    factTimer = factWatchers.size ? wvTimeout(() => { factTimer = null; tell(factWatchers); }, PACE.quiet) : null;
}
/** Tells the pages after `ms`, or when the last reading is old enough. */
function soon(ms: number): void {
    wvClearTimeout(timer);
    timer = null;
    if (!watchers.size) return;
    const rested = Math.max(0, ...kept.filter((k) => k.at !== changes).map((k) => restOf(k)));
    timer = wvTimeout(() => {
        timer = null;
        tell(watchers);
    }, Math.max(ms, rested));
}
/** ms until `k` may be read again. */
const restOf = (k: Kept): number => k.began + Math.max(PACE.least, PACE.times * k.took) - Date.now();

function look(): void {
    if (observer === null) observer = Zotero.Notifier.registerObserver({ notify: (event: string, type: string, ids: Array<string | number>, extra: unknown) => { try { seen(String(event), String(type), ids || [], extra); } catch (e) { Zotero.logError(e as Error); } } } as unknown as Parameters<typeof Zotero.Notifier.registerObserver>[0], TYPES as unknown as Parameters<typeof Zotero.Notifier.registerObserver>[1], "weavero-libover");
    if (pref === null) pref = Zotero.Prefs.registerObserver(AUTO, () => soon(0)) as unknown as symbol;
}

// ---- the reading ---------------------------------------------------------------------------------

/** Zotero's types and fields, as item.js reads them with includeBaseMapped: a type's own field for each base field. */
function envOf(): WvLoEnv {
    const F = Zotero.ItemFields, T = Zotero.ItemTypes, C = Zotero.CreatorTypes, fields: Set<number> = new Set();
    const id = (f: string): number => Number(F.getID(f as Parameters<typeof F.getID>[0]));
    // DOI, ISSN and Extra are no base fields: Zotero has no list for them.
    const mapped = (f: WvLoField): number[] => { try { return (F.getTypeFieldsFromBase(f) || []).map(Number); } catch (e) { return []; } };
    for (const f of WV_LO_FIELDS) { fields.add(id(f)); for (const x of mapped(f)) fields.add(x); }
    const types: Map<number, { name: string; of: Map<number, WvLoField>; primary: number }> = new Map();
    const typeOf = (t: number) => {
        let x = types.get(t);
        if (!x) {
            types.set(t, x = { name: String(T.getName(t) || ""), of: new Map(), primary: Number(C.getPrimaryIDForType(t)) || -1 });
            for (const f of WV_LO_FIELDS) {
                let own = 0;
                try { own = Number(F.getFieldIDFromTypeAndBase(t, f)) || 0; } catch (e) { own = 0; }
                if (!own && F.isValidForType(id(f), t)) own = id(f);
                if (own) x.of.set(own, f);
            }
        }
        return x;
    };
    return {
        skip: ["note", "attachment", "annotation"].map((t) => Number(T.getID(t))), fields: Array.from(fields).filter((x) => x > 0), extra: id("extra"), author: Number(C.getID("author")), columns: ["editor", "director", "contributor"].map((c) => Number(C.getID(c))),
        typeName: (t) => typeOf(t).name, fieldOf: (t, f) => typeOf(t).of.get(f), primaryOf: (t) => typeOf(t).primary,
    };
}
type Row = { getResultByIndex(i: number): string | number | null };
/** `sql`, each of its rows (`n` columns) given to `to`. */
const each = (sql: string, bound: number[], n: number, to: (r: Array<string | number | null>) => void): Promise<unknown> => Zotero.DB.queryAsync(sql, bound, { onRow: (row: unknown) => { const l: Array<string | number | null> = []; for (let i = 0; i < n; i++) l.push((row as Row).getResultByIndex(i)); to(l); } } as Parameters<typeof Zotero.DB.queryAsync>[2]) as Promise<unknown>;

/** What the page counts, of the libraries `libs`; null when `me` was stopped. */
async function read(P: Host, libs: number[], me: { stop: boolean }, win: Window, sig: string, people: WvPpRecord[], tick: (done: number, all: number) => void): Promise<WvLoIndex | null> {
    const env = envOf(), g = new WvLoGather(env), auto = autoTags();
    await each(wvLoSql.items(libs, env), [], 5, g.item);
    if (me.stop) return null;
    const pages = g.pages(), fields = wvLoSql.fields(env), tags = wvLoSql.tags(auto);
    let done = 0;
    tick(0, g.size);
    for (const ids of pages) {
        const at = wvLoPage(ids);
        await Promise.all([each(fields, at, 3, g.field), each(wvLoSql.creators, at, 3, g.creator), each(wvLoSql.docs, at, 1, g.doc), each(wvLoSql.marked, at, 1, g.mark), each(tags, at, 3, g.tag), each(wvLoSql.inColls, at, 2, g.inside)]);
        g.done(ids);
        tick(done += ids.length, g.size);
        await P._wvSlIdle(win);
        if (me.stop) return null;
    }
    for (let last = 0, n = WV_LO_NAMES; n === WV_LO_NAMES;) {
        n = 0;
        await each(wvLoSql.names, [last], 3, (r) => { n++; last = Number(r[0]); g.name(r); });
        await P._wvSlIdle(win);
        if (me.stop) return null;
    }
    await each(wvLoSql.colls(libs), [], 5, g.coll);
    const colors: Map<string, string> = new Map();
    for (const l of libs) {
        // Read from the library's settings, which are there once Zotero has loaded it.
        try { for (const [name, c] of Zotero.Tags.getColors(l) as unknown as Map<string, { color: string }>) if (!colors.has(name)) colors.set(name, c.color); }
        catch (e) { Zotero.debug("[Weavero] library overview: no tag colors of library " + l + " yet"); }
    }
    let cites: WvLoRaw["cites"] = null;
    if (P._wvCbOn()) {
        const cb = await P._wvCbLoad();
        if (me.stop) return null;
        cites = cb.recs.size ? await P._wvSlSteps(wvLoCitesSteps(cb.recs.values(), (id) => g.has(id)), me, win) : null;
    }
    if (me.stop) return null;
    const raw = g.rest({ sig, libs, user: Number(Zotero.Libraries.userLibraryID), now: new Date().getFullYear(), and: Zotero.getString("general.andJoiner", ["%1$S", "%2$S"]), etAl: Zotero.getString("general.etAl"), autos: auto, colors, kept: people, cites });
    return P._wvSlSteps(wvLo.index(raw), me, win);
}

/** One reading of the libraries for everybody who waits for it; it goes on while one of them does. */
function start(P: Host, key: string, sig: string, people: WvPpRecord[], win: Window): Run {
    const libs = key.split(",").filter(Boolean).map(Number), at = changes, began = Date.now(), run: Run = { key, sig, askers: [], stop: false, p: Promise.resolve(null) };
    const me = { get stop() { return run.stop || (live() as unknown) !== P || run.askers.every((a) => a.me.stop); } };
    run.p = (async () => {
        const ix = await read(P, libs, me, win, key + "|" + at + "|" + began + "|" + sig, people, (done, all) => { for (const a of run.askers) if (!a.me.stop && a.tick) a.tick(done, all); });
        if (!ix || me.stop) return null;
        const k: Kept = { key, ix, sig, at, began, took: Date.now() - began };
        under.set(ix, sig);
        kept = [k, ...kept.filter((x) => x.key !== key)].slice(0, KEEP);
        // What changed meanwhile may be missing: again, in its time.
        if (at !== changes) soon(PACE.quiet);
        return k;
    })().finally(() => { runs = runs.filter((x) => x !== run); });
    runs.push(run);
    return run;
}

async function index(libs: readonly number[], win: Window, me: { stop: boolean }, tick?: (done: number, all: number) => void): Promise<WvLoIndex | null> {
    const P = live(), key = keyOf(libs), turn = drops;
    if (!P) return null;
    look();
    const { people, sig } = await around(P);
    if (me.stop || drops !== turn || live() !== P) return null;
    const had = kept.find((k) => k.key === key);
    if (had && had.sig === sig) {
        kept = [had, ...kept.filter((k) => k !== had)];
        if (had.at === changes) return had.ix;
        // Moved since, but read a moment ago: that one still, and the pages are told when it may be read again.
        if (restOf(had) > 0) { if (timer === null) soon(0); return had.ix; }
    }
    const asker: Asker = { me, tick }, run = runs.find((r) => r.key === key && r.sig === sig && !r.stop && !r.askers.every((a) => a.me.stop)) || start(P, key, sig, people, win);
    run.askers.push(asker);
    const k = await run.p;
    return k && !me.stop ? k.ix : null;
}

export const wvLoReader: WvLoReader = {
    index,
    fresh: async (ix) => { const P = live(); return !P || under.get(ix) === (await around(P)).sig; },
    now: (libs) => { const key = keyOf(libs), k = kept.find((x) => x.key === key); return k ? k.ix : null; },
    watch: (fn) => {
        watchers.add(fn);
        look();
        return () => { watchers.delete(fn); if (!watchers.size) { wvClearTimeout(timer); timer = null; } };
    },
    facts: async (ix, b, me, win) => {
        const P = live();
        return P ? wvLoReadFacts(ix, b, { get stop() { return me.stop || (live() as unknown) !== P; } }, () => P._wvSlIdle(win)) : null;
    },
    watchFacts: (fn) => {
        factWatchers.add(fn);
        look();
        return () => { factWatchers.delete(fn); if (!factWatchers.size) { wvClearTimeout(factTimer); factTimer = null; } };
    },
    drop: () => {
        drops++;
        for (const r of runs) r.stop = true;
        kept = [];
        watchers.clear();
        factWatchers.clear();
        for (const t of [timer, factTimer]) wvClearTimeout(t);
        timer = factTimer = null;
        if (observer !== null) Zotero.Notifier.unregisterObserver(observer);
        if (pref !== null) Zotero.Prefs.unregisterObserver(pref as unknown as Parameters<typeof Zotero.Prefs.unregisterObserver>[0]);
        observer = pref = null;
    },
};
/** For the tests: how long a change waits. */
export const WV_LO_PACE = PACE;
