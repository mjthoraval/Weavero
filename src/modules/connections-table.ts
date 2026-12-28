// Module: the table behind the map of the Connections window (connections-papers.ts): what the kept lists of all the libraries' papers say
// of each other (set-lists.ts _wvSlWorkCounts). One for Zotero, whatever the windows: on a library of 19,000 papers it takes long to
// make (MJT 2026-12-26 23:12, "The time to load is way too long"), so
//   - it is kept while Zotero runs, and serves at once at every opening, a little old or not;
//   - it is made at rest, before it is asked for: after the start, once the index is there, and again when the libraries moved, but not
//     often; only for those who opened the window lately (connections-window.ts _wvConnRest);
//   - it is made once at a time: a window that opens meanwhile waits for that one, which then goes faster;
//   - a large one is copied to disk (weavero/cited-by/map-table.bin, lib/table-file.ts), 41 MB for 19,000 papers: once in four hours at
//     most, sessions counted together, when nobody has touched the computer for a minute, never while Zotero starts or closes. The first
//     making after a start reads that copy: it serves at once, however old (COPY_OLD_MS), and the libraries' own is made behind it.
// Nothing of it while the window's setting is off.

import type { WvCdGraph } from "../lib/conn-depth";
import type { WvCbIndex, WvCbSteps } from "../lib/ref-citedby";
import type { WvRefIndex } from "../lib/ref-match";
import type { WvSlSet } from "../lib/set-lists";
import type { WvSlPacked } from "../lib/set-names";
import { wvStoreDir, wvStoreGate } from "../lib/store";
import { wvTfGetSteps, wvTfMark, wvTfPutSteps } from "../lib/table-file";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvOlSeq } from "./online-lists";
import type { WvOlList } from "./online-lists";

/** What the kept lists say of all the papers. */
export interface WvConnTable { papers: WvSlSet["papers"]; of: WvSlSet["of"]; names: WvSlPacked; graph: WvCdGraph; more: Map<number, WvOlList>;
    /** The items whose PDF was read and gave no reference, with no list from online either. */
    none: Set<number> }
/** `hurry`: someone waits for it (set-lists.ts _wvSlSteps). */
export interface WvConnTableMe { stop: boolean; hurry?: boolean }
export type WvConnTableHost = {
    _wvDestroyed?: boolean; _wvCbIx?: WvCbIndex | null; _wvRefsIx?: WvRefIndex | null; _wvCbRunning?: boolean;
    _wvSlWorkCounts(me: WvConnTableMe, win: Window | null, tick?: (done: number, all: number) => void, linked?: (done: number, all: number) => void): Promise<WvConnTable | null>;
    _wvSlSteps<T>(g: WvCbSteps<T>, me: WvConnTableMe, win: Window | null): Promise<T | null>;
    _wvCbOn(): boolean;
    _wvCbIdleMs(): number;
};
/** `key`: the state of the libraries it was made of, `libs` without the lists got online; when it was made, and in how long (ms). */
export interface WvConnKept { key: string; libs: string; table: WvConnTable; made: number; took: number }
/** One making: how many of the kept lists are read, of how many; `end`: true with a table, false without one, null when dropped. */
export interface WvConnMaking { me: WvConnTableMe; key: string; done: number; all: number; linked: number; toLink: number; tells: Set<() => void>; end: Promise<boolean | null> }

/** It is made again while the libraries move only after this long (ms), or ten times what it took. */
const TABLE_MS = 30000;
/** At rest: this long after the news (ms), and once nobody has touched the computer for so long; the first one of a session needs less. */
const REST_MS = 2000, IDLE_FIRST_MS = 2000, IDLE_MS = 30000;
/** At rest a newer one is not urgent, the one there is serves at once: one in so long (ms), for the battery. */
const EVERY_MS = 600000;

/** Made sooner than this (ms), it is not worth its copy; one copy in so long (ms), once nobody has touched the computer for so long, and
 *  not at once: who opens the window as the table comes has the machine alone. `DISK`: the key of a table read from there. */
const COPY_TOOK_MS = 1000, COPY_MS = 4 * 3600000, COPY_IDLE_MS = 60000, COPY_SOON_MS = 5000, DISK = "disk";
/** Older than this (ms), a copy says too little of the libraries as they are: the table is made, once. */
const COPY_OLD_MS = 30 * 86400000;
/** Was the copy looked for since the start; when one was last made or tried; what goes on with its file; whether there may be one, and which. */
let looked = false, copied = 0, disk: Promise<unknown> = Promise.resolve(), onDisk = true, mark = 0;
/** The copy to come, and the one being made. */
let copyT: unknown = null, copying: WvConnTableMe | null = null;

let kept: WvConnKept | null = null, making: WvConnMaking | null = null, restT: unknown = null, seen = 0;
/** No index is held by the table: they are told apart by a number. */
const nth: WeakMap<object, number> = new WeakMap();
const idOf = (o: object): number => { let n = nth.get(o); if (!n) nth.set(o, n = ++seen); return n; };

export const wvConnTableKept = (): WvConnKept | null => kept;
/** The state of the libraries now; "" with no index yet. */
export function wvConnTableKey(P: WvConnTableHost): { key: string; libs: string } {
    const ix = P._wvCbIx, rix = P._wvRefsIx, libs = ix && rix ? [idOf(ix), ix.seq, idOf(rix), rix.seq].join(":") : "";
    return { libs, key: libs && libs + ":" + wvOlSeq() };
}
/** So long (ms) until `k` may be made again for libraries that are `libs` now. Only lists from online came since: sooner, the window waits for them. */
export const wvConnTableWait = (k: WvConnKept, libs: string): number => k.made + (k.libs === libs ? 10 * k.took : Math.max(TABLE_MS, 10 * k.took)) - Date.now();

const fileOf = (): string => PathUtils.join(wvStoreDir(), "cited-by", "map-table.bin");
/** What item a number is: 31 bits of its library and its key, never 0. */
function sumOf(id: number): number {
    const at = Zotero.Items.getLibraryAndKeyFromID(id) as { libraryID: number; key: string } | false;
    if (!at) return 0;
    let h = at.libraryID;
    for (let i = 0; i < at.key.length; i++) h = Math.imul(h ^ at.key.charCodeAt(i), 0x01000193);
    return (h >>> 1) || 1;
}
/** The copy of the last session, as the table there is. One that cannot be read, or is too old, is none, and goes. Read and unpacked off the main thread. */
async function read(P: WvConnTableHost, me: WvConnTableMe): Promise<boolean> {
    looked = true;
    try {
        const file = fileOf(), t0 = Date.now();
        await wvStoreGate();
        // Left by a write that was cut.
        await IOUtils.remove(file + ".tmp", { ignoreAbsent: true });
        if (!(await IOUtils.exists(file))) { onDisk = false; return false; }
        const last = (await IOUtils.stat(file)).lastModified || 0;
        if (Date.now() - last > COPY_OLD_MS) { remove(); return false; }
        const b = await IOUtils.read(file, { decompress: true }).catch(() => null);   // ignored: damaged, it goes just below
        const got = b && await P._wvSlSteps(wvTfGetSteps<WvOlList>(b, sumOf), me, Zotero.getMainWindow() as unknown as Window | null);
        if (me.stop || P._wvDestroyed) return false;
        if (!got) { remove(); return false; }
        mark = wvTfMark(b);
        copied = last;
        // As old as can be: the libraries' own is made as soon as there is time.
        kept = { key: DISK, libs: DISK, table: got.table, made: 1, took: got.took };
        Zotero.debug("[Weavero] connections: the table of the last session, " + got.table.graph.n + " papers, read in " + (Date.now() - t0) + " ms");
        return true;
    }
    catch (e) { if (!me.stop) { Zotero.debug("[Weavero] connections: the table's copy cannot be read, it goes: " + String((e as Error | null)?.message ?? "?")); remove(); } return false; }
}
/** The table there is goes to disk when the last copy is old enough and the computer is left alone: the newest one by then. */
function copySoon(P: WvConnTableHost, ms = COPY_SOON_MS): void {
    if (copyT !== null || copying) return;
    copyT = wvTimeout(() => {
        copyT = null;
        const k = kept, now = Date.now();
        if (P._wvDestroyed || !k || k.key === DISK) return;
        if (k.took < COPY_TOOK_MS) { if (onDisk) remove(); return; }
        // A clock set back does not hold it for longer.
        const wait = Math.max(Math.min(copied, now) + COPY_MS - now, COPY_IDLE_MS - P._wvCbIdleMs());
        if (wait > 0) copySoon(P, Math.max(COPY_SOON_MS, wait)); else copy(P, k);
    }, ms);
}
/** `k` goes to disk, in slices. Written beside the last copy, then renamed: cut in the middle, or on a full disk, the old one stays, or
 *  none; it is tried again when the next one is due. */
function copy(P: WvConnTableHost, k: WvConnKept): void {
    const me: WvConnTableMe = copying = { stop: false }, file = fileOf(), tmp = file + ".tmp";
    copied = Date.now();
    disk = disk.then(async () => {
        const b = await P._wvSlSteps(wvTfPutSteps(k.table, k.took, sumOf), me, Zotero.getMainWindow() as unknown as Window | null);
        if (!b) return;
        await wvStoreGate();
        if (me.stop || P._wvDestroyed) return;
        const m = wvTfMark(b);
        try {
            // The same table: only its date is new.
            if (onDisk && m === mark) { await IOUtils.setModificationTime(file); return; }
            await IOUtils.makeDirectory(PathUtils.parent(file) as string, { createAncestors: true, ignoreExisting: true });
            onDisk = true;
            const n = await IOUtils.write(file, b, { compress: true, tmpPath: tmp });
            mark = m;
            Zotero.debug("[Weavero] connections: the table copied to disk, " + Math.round(n / 1e6) + " MB of " + Math.round(b.byteLength / 1e6));
        }
        catch (e) {
            mark = 0;
            Zotero.debug("[Weavero] connections: the table could not be copied to disk: " + String((e as Error | null)?.message ?? "?"));
            await IOUtils.remove(tmp, { ignoreAbsent: true }).catch(() => {});   // ignored: the next start removes it
        }
    }).catch((e) => Zotero.logError(e as Error)).finally(() => {
        if (copying !== me) return;
        copying = null;
        // Another one was made meanwhile.
        if (kept && kept !== k) copySoon(P);
    });
}
/** The copy goes, after what is being done with it. */
function remove(): void {
    onDisk = false;
    copied = mark = 0;
    disk = disk.then(() => Promise.all(["", ".tmp"].map((x) => IOUtils.remove(fileOf() + x, { ignoreAbsent: true })))).catch((e) => Zotero.logError(e as Error));
}

/** Everything goes: the table, the one being made, the one to come, the copy on disk; when Weavero stops (`stops`) that one stays, for
 *  the next start. Resolved when nothing is done with the file any more. */
export function wvConnTableForget(stops = false): Promise<unknown> {
    // Of a copy that was cut, or did not fit on the disk, nothing is there, only when it was tried: the next one does not wait for that.
    if (!stops) { copied = mark = 0; if (onDisk) remove(); }
    looked = !stops;
    kept = null;
    if (making) making.me.stop = true;
    making = null;
    for (const t of [restT, copyT]) if (t !== null) wvClearTimeout(t);
    restT = copyT = null;
    if (copying) copying.stop = true;
    copying = null;
    return disk;
}

/** The table of the libraries as they are, made; the making under way when there is one. The first since the start is the copy on disk,
 *  when there is one. */
export function wvConnTableMake(P: WvConnTableHost): WvConnMaking {
    if (making) return making;
    const { key, libs } = wvConnTableKey(P), me: WvConnTableMe = { stop: false }, t0 = Date.now();
    const run: WvConnMaking = making = { me, key, done: 0, all: 0, linked: 0, toLink: 0, tells: new Set(), end: Promise.resolve(null) };
    const tell = (): void => { for (const f of run.tells) f(); };
    run.end = (async () => {
        try {
            if (!looked && !kept && await read(P, me)) return true;
            if (me.stop || P._wvDestroyed) return null;
            const got = await P._wvSlWorkCounts(me, Zotero.getMainWindow() as unknown as Window | null, (done, all) => { if (me.stop) return; run.done = done; run.all = all; tell(); },
                (done, all) => { if (me.stop) return; run.linked = done; run.toLink = all; tell(); });
            if (me.stop || P._wvDestroyed) return null;
            if (!got) return false;
            const made = Date.now();
            kept = { key, libs, table: got, made, took: made - t0 };
            Zotero.debug("[Weavero] connections: " + got.graph.n + " papers, " + got.graph.to.length / 2 + " citations between them, in " + kept.took + " ms");
            copySoon(P);
            return true;
        }
        catch (e) { Zotero.logError(e as Error); return me.stop ? null : false; }
        finally { if (making === run) making = null; }
    })();
    return run;
}

/** The libraries may have moved: the table is made at rest, when there is none for them. */
export function wvConnTableRest(P: WvConnTableHost, ms = REST_MS): void {
    if (restT !== null) return;
    restT = wvTimeout(() => {
        restT = null;
        const { key, libs } = wvConnTableKey(P);
        // A pass of Cited by moves the index all the time: its end comes back here.
        if (P._wvDestroyed || !key || !P._wvCbOn() || P._wvCbRunning || making || (kept && kept.key === key)) return;
        const wait = Math.max(kept ? wvConnTableWait(kept, libs) : 0, kept ? kept.made + EVERY_MS - Date.now() : 0, (kept ? IDLE_MS : IDLE_FIRST_MS) - P._wvCbIdleMs());
        if (wait > 0) { wvConnTableRest(P, Math.max(REST_MS, wait)); return; }
        // Moved again meanwhile: once more; one that failed is not tried again before the next news.
        void wvConnTableMake(P).end.then((ok) => { if (ok) wvConnTableRest(P); });   // ignored: a making never rejects, its error is logged there
    }, ms);
}
