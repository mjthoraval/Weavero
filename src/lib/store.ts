// One persistence writer and reader for Weavero's JSON files under
// <data dir>/weavero/ (survey 2026-10-06 §3.4).
//
// Every store had its own copy of the same idea -- snapshot, per-module
// promise chain, mkdir, `writeUTF8` with a `tmpPath` -- and the copies
// drifted: ann-order wrote unchained (two edits in flight could land out of
// order), a module chain died with its instance on a hot reload (a write
// issued by the old instance and one by the new could interleave), and two
// stores still answered a transient READ error (a lock, antivirus, sync)
// the way they answer a corrupt file: move it aside and start empty, so the
// next persist overwrote the user's data with nothing (the bookmarks #25
// class). Here:
//  - the write chain is PER PATH on the Zotero global, so it survives a
//    reload and serialises every writer of a file;
//  - the snapshot is taken synchronously (the caller's document may change
//    before the I/O runs), the write is atomic (`tmpPath`), the directory
//    is created, failures are logged, never thrown;
//  - a read tells "missing", "parse-error" (the file is moved aside to
//    `*.corrupt-<ts>` by default; "io-error" when that is refused) and "io-error" (the file is KEPT; the
//    caller runs read-only) apart, retries a failed read once, and waits
//    for the path's pending writes first so a read after a write sees it.

export type WvStoreReadStatus = "ok" | "missing" | "io-error" | "parse-error";

export interface WvStoreReadResult {
    status: WvStoreReadStatus;
    /** The parsed document on "ok"; null otherwise. */
    doc: any;
    error?: any;
    /** Where a corrupt file was moved ("parse-error" with move-aside). */
    movedTo?: string;
}

export interface WvStoreWriteOptions {
    /** JSON.stringify indentation; 2 by default, null for compact. */
    pretty?: number | null;
    /** Given the PREVIOUS on-disk document (parsed; null when none or
     *  unreadable), return true to copy the file to `<path>.bak` before
     *  overwriting it -- a rotation that happens only when the caller
     *  says the new document loses something (tab-groups). */
    rotateBak?: (prevDoc: any) => boolean;
    /** Write the file compressed, as Firefox's session store writes its
     *  `.jsonlz4` (IOUtils `compress: true`, the mozlz4 format; checked on
     *  Zotero 10.0.8 / Firefox 140 and 11.0-beta.4 / Firefox 153, plan
     *  work/citations-plan-2026-11-21.md M1). Read it back with
     *  `decompress: true`. */
    compress?: boolean;
    /** Resolve to the write's outcome (WvStoreWriteOutcome) instead of
     *  nothing. Still never rejects; a caller that does not ask keeps the old
     *  "resolved = done, whatever happened" (safety-4, review 2026-12-02: an
     *  Export to a read-only folder or a full disk said "Written"). */
    report?: boolean;
}

/** What a write did (wvStoreWrite with `report: true`): `ok` false with the
 *  error that refused it, after the retries. */
export interface WvStoreWriteOutcome { ok: boolean; error?: unknown }

export interface WvStoreReadOptions {
    /** Extra read attempts after a failure (default 1), `retryDelay` ms apart. */
    retries?: number;
    retryDelay?: number;
    /** What to do with a file that reads but does not parse: move it aside
     *  (default) or keep it in place. */
    onParseError?: "move-aside" | "keep";
    /** The file was written with `compress: true`. A file that is not mozlz4
     *  (cut short, another program's) answers "parse-error", as a document
     *  that does not parse: the read of its bytes works, the decompression
     *  does not. */
    decompress?: boolean;
    /** "file": the read waits for the startup gate (below) only as long as it holds
     *  THIS file -- while a staged restore may still replace it, or until the update
     *  backup has taken its copy of it (backups.ts _wvBkBoot, wvStoreSetReadGate) --
     *  and for the writes queued on it. Reads only: every write waits for the whole
     *  gate. ptab140: the Researchers tab's record waited for the copy of every store
     *  (1.6 s at an install on an empty test profile, up to the gate's 20 s cap). */
    gate?: "file";
    /** The file holds the user's own work: from this read on, one that another hand changed is
     *  copied aside before any write of Weavero's goes over it ("ANOTHER HAND ON THE FILE"). */
    guard?: boolean;
}

/** The part of the startup gate that holds a READ of `path`: a promise, or null for the
 *  whole gate. Set by backups.ts for the update backup; none while a restore is staged. */
let wvReadGate: ((path: string) => Promise<void> | null) | null = null;

/** The per-file hold for reads (see WvStoreReadOptions.gate); null: none. */
export function wvStoreSetReadGate(fn: ((path: string) => Promise<void> | null) | null): void {
    wvReadGate = fn;
}

/** What a `gate: "file"` read of `path` waits for: the file's own hold while the gate is
 *  on (never longer than the gate itself), else the whole gate. */
function wvStoreFileGate(path: string): Promise<void> {
    const whole = wvStoreGate();
    if (wvGate === null || wvReadGate === null) return whole;
    let own: Promise<void> | null = null;
    try { own = wvReadGate(path); } catch (e) { own = null; }
    return own !== null ? Promise.race([own, whole]) : whole;
}

// The STARTUP GATE (modules/backups.ts _wvBkBoot): while Weavero copies its data
// before an update, or writes a staged restore back, every read, write and
// removal of THIS instance waits for it. A store must never read a file a
// restore is about to replace (its in-memory copy would later be written over
// the restored one), and the update backup must copy a file before the new
// version's first write or migration of it. Module scope, not the Zotero
// global: each loaded bundle has its own gate, and a previous instance's
// writes never wait for the next one's (the gate awaits THEM).
let wvGate: Promise<void> | null = null;

/** Resolves once the startup gate is open (at once when there is none). */
export function wvStoreGate(): Promise<void> {
    return wvGate || Promise.resolve();
}

/** Hold every store operation of this bundle until `p` settles (null: open). */
export function wvStoreSetGate(p: Promise<any> | null): void {
    if (!p) { wvGate = null; return; }
    const g: Promise<void> = p.then(() => {}, () => {});
    wvGate = g;
    g.then(() => { if (wvGate === g) wvGate = null; });
}

/** `<data dir>/weavero`. */
export function wvStoreDir(): string {
    return PathUtils.join((Zotero as any).DataDirectory.dir, "weavero");
}

/** `<data dir>/weavero/<name>`. `name` is ONE file name: a file in a
 *  sub-folder goes through `PathUtils.join(wvStoreDir(), dir, file)`, as
 *  feeds.ts and cited-by.ts build theirs -- on Windows PathUtils.join refuses
 *  a component holding a slash (NS_ERROR_FILE_UNRECOGNIZED_PATH; People's
 *  cache, 2026-11-22). */
export function wvStorePath(name: string): string {
    return PathUtils.join(wvStoreDir(), name);
}

// The table lives only while a write is pending: the last write of a path
// removes its entry, the last entry the table (a disable leaves nothing on the
// Zotero global once its final writes land; zzz-disable-leftovers.spec.js).
function wvStoreChainsIf(): Record<string, Promise<void>> | null {
    let c = (Zotero as any)._wvStoreChains;
    // Left by an instance whose scope Zotero has since destroyed (zotero#6080
    // nukes it 10 s after unload; an update keeps the chains): start afresh.
    try { if (c && (Components as any).utils.isDeadWrapper(c)) c = null; } catch (e) { c = null; }
    return c || null;
}

function wvStoreChains(): Record<string, Promise<void>> {
    return wvStoreChainsIf() || ((Zotero as any)._wvStoreChains = Object.create(null));
}

/** The pending writes of `path` (resolved when there are none). */
export function wvStoreChain(path: string): Promise<void> {
    const t = wvStoreChainsIf();
    const c = t && t[path];
    return c ? c.catch(() => {}) : Promise.resolve();
}

/** Every pending write of a file in folder `dir` (its whole tree) done, those
 *  issued meanwhile too: what a removal of the folder waits for. A write not
 *  awaited by its caller (cited-by.ts's entries files) would otherwise land
 *  after the removal and bring the folder back (Remove Built Data,
 *  sdt-build.ts _wvSbCleanRun). Bounded: a writer that never stops does not
 *  hold the caller for good. */
export async function wvStoreSettled(dir: string): Promise<void> {
    const sep = (s: string) => s === "/" || s === "\\";
    for (let round = 0; round < 50; round++) {
        const t = wvStoreChainsIf();
        const pending = t ? Object.keys(t).filter((p) => p === dir || (p.startsWith(dir) && sep(p.charAt(dir.length)))) : [];
        if (!pending.length) return;
        await Promise.all(pending.map((p) => (t as Record<string, Promise<void>>)[p].catch(() => {})));
    }
}

/** Waits before each new attempt of a refused write (ms). On Windows the
 *  atomic replace -- the tmp file renamed over the store -- needs delete
 *  access to the target, and a process holding the file open without
 *  sharing it (an antivirus scan or an indexer reading the file just written)
 *  refuses it for a moment. The refused write was logged and DROPPED: the
 *  awaited persist resolved and the file kept the previous document
 *  (bookmark-page-numbers.spec.js read outlines.json back without the
 *  settings just written, Zotero 10 full run, 2026-11-20; a 250 ms hold
 *  reproduced it). Guard: test/lib-store.spec.js "a write refused while
 *  another process holds the file". The backups module's own writes, its
 *  removals of a store and its folder rename take the same delays
 *  (wvStoreRetry; 2026-11-28). */
const WV_STORE_WRITE_RETRY_MS = [100, 300, 1000];

/** Run `op`, and again after each refusal, WV_STORE_WRITE_RETRY_MS apart; the
 *  last refusal is thrown. Each retry is logged ("[Weavero] <what> refused,
 *  retrying (<path>)"). `settle`, when given, runs after every refusal: it
 *  looks at what the refused attempt left and answers "done" (it landed after
 *  all) or "retry", or throws to refuse a retry into a state the operation
 *  must not run on. ONE copy of the retry: the stores' writes (wvStoreWrite)
 *  and the backups' (modules/backups.ts), whose store replace, store removal
 *  and folder rename had none -- one of them was refused once during a
 *  staged restore, and the restore was undone and used up (backups.spec.js,
 *  Zotero 11 full run, 2026-11-28). */
export async function wvStoreRetry(what: string, path: string, op: () => Promise<any>, settle?: (e: any) => Promise<"done" | "retry">): Promise<void> {
    for (let attempt = 0; ; attempt++) {
        try { await op(); return; }
        catch (e) {
            if (settle && (await settle(e)) === "done") return;
            if (attempt >= WV_STORE_WRITE_RETRY_MS.length) throw e;
            try { Zotero.debug("[Weavero] " + what + " refused, retrying (" + path + "): " + e); } catch (_) {}
            await new Promise((r) => setTimeout(r, WV_STORE_WRITE_RETRY_MS[attempt]));
        }
    }
}

// THE QUIT WAITS for the writes issued and not yet on the disk. A write runs on its path's chain, after
// the earlier ones: Zotero could be gone before its turn, and the file kept an earlier state -- the windows,
// a note, a bookmark of the last seconds (real quits with an earlier write held 5 s, 2026-12-24). One
// blocker of Gecko's profile-before-change for all of them, added with the first write in progress and
// removed with the last: a quit with nothing in progress has none. The list is this module's own: the chain
// table on the Zotero global is dropped by our shutdown, before that phase comes.
// Guards: test/unit/store-quit.unit.ts; real quits: test/quit/run.mjs.
interface WvQuitBarrier { addBlocker(name: string, hold: () => Promise<void>): void; removeBlocker(hold: () => Promise<void>): unknown }

/** The longest a quit waits for the writes, from the phase's start (ms). Gecko crashes the program at 60 s
 *  (toolkit.asyncshutdown.crash_timeout); a write refused three times waits 1.4 s (WV_STORE_WRITE_RETRY_MS). */
export const WV_STORE_QUIT_MS = 10000;

/** The writes in progress: one entry each, its file's path. */
const wvWriting = new Set<{ path: string }>();
/** The blocker, while there is one. */
let wvQuitHold: (() => Promise<void>) | null = null;
/** Called when the last write ends while the quit waits. */
let wvQuitIdle: (() => void) | null = null;

function wvQuitBarrier(): WvQuitBarrier | null {
    return (IOUtils as unknown as { profileBeforeChange?: WvQuitBarrier }).profileBeforeChange || null;
}

/** What the quit waits for: no write in progress, one issued as another ended included, or the limit. */
function wvQuitWait(): Promise<void> {
    return new Promise<void>((resolve) => {
        const end = () => { clearTimeout(limit); wvQuitIdle = null; resolve(); };
        const limit = setTimeout(() => {
            try { Zotero.debug("[Weavero] quit: gave up waiting for " + [...new Set([...wvWriting].map((w) => PathUtils.filename(w.path)))].join(", ")); } catch (e) {}
            end();
        }, WV_STORE_QUIT_MS);
        // Looked at again a turn later: a caller that awaited its write may issue the next one.
        const look = () => { if (!wvWriting.size) setTimeout(() => { if (!wvWriting.size) end(); }, 0); };
        wvQuitIdle = look;
        look();
    });
}

function wvWriteBegins(path: string): { path: string } {
    const w = { path };
    wvWriting.add(w);
    if (!wvQuitHold) {
        const hold = () => wvQuitWait();
        // Refused once the phase is over: the write goes on as it can.
        try { const b = wvQuitBarrier(); if (b) { b.addBlocker("Weavero: files being written", hold); wvQuitHold = hold; } } catch (e) {}
    }
    return w;
}

function wvWriteEnds(w: { path: string }): void {
    wvWriting.delete(w);
    if (wvWriting.size) return;
    if (wvQuitIdle) { wvQuitIdle(); return; }   // the quit waits already: it looks for itself
    const hold = wvQuitHold;
    wvQuitHold = null;
    if (hold) { try { const b = wvQuitBarrier(); if (b) b.removeBlocker(hold); } catch (e) {} }
}

// ANOTHER HAND ON THE FILE. A store is read once, then lives in memory: a file changed while Zotero runs (a copy
// put back by hand, a data folder that a sync program shares between two computers) was replaced by the next save,
// an automatic one too, without a copy or a word (2026-12-27). A store of the user's own work says `guard` when it is
// read; every write of its file then looks first whether the file is still the one Weavero last read or wrote: by its
// date and size, and when these differ by its content, for a sync program may touch a file and change nothing. One
// that did change is copied to `<file>.replaced-<time>`, and the write goes on.
//  - The same content is kept once: another copy that has it is enough.
//  - At most WV_REPLACED_KEEP copies of a file, and WV_REPLACED_BYTES of them. Two computers with Zotero open on one folder can answer each other at
//    every save, and the open session saves up to once every 0.7 s. The first and the last always stay; what goes is
//    the copy made soonest after the one before it, so the first of an earlier time stays too.
//  - Read twice in one run, with another content the second time: Weavero may keep the first answer (two that ask at
//    the same time), so the next write copies the file. One copy too many when it kept the second.
//  - No copy possible (or the file cannot be looked at): nothing is written, and the write answers that it failed. The
//    change stays in memory, and the next save tries again. A quit waits WV_STORE_QUIT_MS for it at most.
//  - Not seen: a change made while the write itself is under way, after the last look (the new file is written beside,
//    then takes the name); one that keeps the size, made in the instant between Weavero's write and its look at the
//    date; one that puts size and date back as they were.
// lib/backup.ts: such a copy is in no backup, and a restore leaves it alone. Nothing else of Weavero's removes one.
// Guards: test/unit/store-outside.unit.ts, test/store-edits-not-lost.spec.js, test/backups.spec.js.

export const WV_REPLACED_KEEP = 20;
/** The most the copies of one file take together; the first and the last stay, whatever their size. */
export const WV_REPLACED_BYTES = 200 * 1024 * 1024;

/** A guarded file as Weavero last read or wrote it. `digest`: "" for no file, "?" for one that could not be looked at. */
interface WvKnownFile { size: number; at: number; digest: string }
const wvKnown = new Map<string, WvKnownFile>();
/** Not known: the next write copies the file. One too many, none lost. */
const WV_UNKNOWN: WvKnownFile = { size: -1, at: -1, digest: "?" };
/** The same, while a file is looked at for the first time. */
const WV_FIRST_LOOK: WvKnownFile = { ...WV_UNKNOWN };
/** The end of a copy's name until it is whole. Each Weavero has its own: two computers on one folder, writing into the
 *  same one, could name as whole what the other had just begun. */
const WV_PART = ".replaced-part-" + Math.random().toString(36).slice(2, 10);

/** The size and date of the file at `path`, null when there is none; one that is there and cannot be looked at throws. */
async function wvLook(path: string): Promise<{ size: number; at: number } | null> {
    try { const st = await IOUtils.stat(path); return { size: Number(st.size), at: Number(st.lastModified) }; }
    catch (e) { if (await IOUtils.exists(path)) throw e; return null; }
}

/** The file at `path` as it is now, for Weavero's own; `wrote`: the bytes just written to it. Another size, or a date that
 *  moves while the content is read: another hand came in between, and the file is not taken for Weavero's own ("?"). */
async function wvSeen(path: string, wrote?: number): Promise<WvKnownFile> {
    try {
        const st = await wvLook(path);
        const digest = st ? await IOUtils.computeHexDigest(path, "sha256") : "";
        const end = await wvLook(path);
        if (st && end && st.size === end.size && st.at === end.at && (wrote === undefined || wrote === st.size)) return { ...st, digest };
        if (!st && !end) return { size: 0, at: 0, digest: "" };
    }
    catch (e) { wvLogError(e); }
    return WV_UNKNOWN;
}

/** Weavero reads the file at `path`. Read before, it may be the earlier answer that the store keeps (two that ask at the
 *  same time): another content now is then not taken for known. */
async function wvKnowRead(path: string): Promise<void> {
    if (!wvKnown.has(path)) wvKnown.set(path, WV_FIRST_LOOK);
    const seen = await wvSeen(path), was = wvKnown.get(path);
    wvKnown.set(path, was && was !== WV_FIRST_LOOK && was.digest !== seen.digest ? WV_UNKNOWN : seen);
}

/** The copies of `path` made here, the oldest first. */
async function wvReplacedOf(path: string): Promise<{ path: string; at: number }[]> {
    const head = PathUtils.filename(path) + ".replaced-", out: { path: string; at: number }[] = [];
    for (const p of await IOUtils.getChildren(PathUtils.parent(path) as string)) {
        const n = PathUtils.filename(p);
        if (n.startsWith(head) && /^\d{13,15}$/.test(n.slice(head.length))) out.push({ path: p, at: Number(n.slice(head.length)) });
    }
    return out.sort((a, b) => a.at - b.at);
}

/** A part older than this is what a crash left, no copy being made. */
const WV_PART_OLD_MS = 24 * 3600 * 1000;

/** The parts of other starts, or other computers, that no one finishes. A younger one may be being written now. */
async function wvPartsClean(path: string): Promise<void> {
    const head = PathUtils.filename(path) + ".replaced-part-";
    for (const p of await IOUtils.getChildren(PathUtils.parent(path) as string)) {
        if (!PathUtils.filename(p).startsWith(head)) continue;
        try {
            // Both dates: Windows gives a copy the date of what it copies.
            const st = await IOUtils.stat(p);
            if (Date.now() - Math.max(Number(st.lastModified) || 0, Number(st.creationTime) || 0) > WV_PART_OLD_MS) await IOUtils.remove(p, { ignoreAbsent: true });
        }
        catch (e) { wvLogError(e); }
    }
}

/** Too many copies, or too large together: the one made soonest after its predecessor goes, never the first nor the last.
 *  One that cannot be removed stays, and the next in line goes. */
async function wvReplacedThin(path: string): Promise<void> {
    await wvPartsClean(path);
    const all: { path: string; at: number; size: number }[] = [];
    for (const c of await wvReplacedOf(path)) {
        let size = 0;   // not to be looked at: counted as one copy, of no size
        try { size = (await wvLook(c.path))?.size || 0; } catch (e) { wvLogError(e); }
        all.push({ ...c, size });
    }
    const stays = new Set<string>();
    while (all.length > WV_REPLACED_KEEP || all.reduce((n, c) => n + c.size, 0) > WV_REPLACED_BYTES) {
        let i = 0;
        for (let k = 1; k < all.length - 1; k++) if (!stays.has(all[k].path) && (!i || all[k].at - all[k - 1].at < all[i].at - all[i - 1].at)) i = k;
        if (!i) return;
        try { await IOUtils.remove(all[i].path, { ignoreAbsent: true }); all.splice(i, 1); }
        catch (e) { wvLogError(e); stays.add(all[i].path); }
    }
}

/** Before each attempt of a write: a guarded file that is not the one Weavero knows is copied aside. One try: refused, or
 *  the file changed again meanwhile, it throws, and the attempt has failed (the write's own waits are the only ones). */
async function wvKeepReplaced(path: string): Promise<void> {
    const known = wvKnown.get(path);
    if (!known) return;
    const st = await wvLook(path);
    if (!st || (st.size === known.size && st.at === known.at)) return;
    await wvKeepOne(path, st.size, known.digest);
    const end = await wvLook(path);
    if (end && (end.size !== st.size || end.at !== st.at)) throw new Error("changed again while it was looked at");
}

/** The file at `path`, of `size` bytes, copied aside unless its content is `own` or that of a copy there is. */
async function wvKeepOne(path: string, size: number, own: string): Promise<void> {
    const digest = await IOUtils.computeHexDigest(path, "sha256");
    if (digest === own) return;
    const all = await wvReplacedOf(path);
    for (const c of all) {
        // The size first: a slow disk would read up to WV_REPLACED_KEEP files here, and a quit waits for it.
        try { if ((await wvLook(c.path))?.size === size && await IOUtils.computeHexDigest(c.path, "sha256") === digest) return; }
        catch (e) { wvLogError(e); }   // not known to be the same: one more copy
    }
    // After every copy there is, one made by a computer whose clock is ahead included: the last one is never thinned.
    const copy = path + ".replaced-" + Math.max(Date.now(), all.length ? all[all.length - 1].at + 1 : 0);
    // Whole before it has the name of a copy: one cut short (a full disk) is never taken for one.
    const part = path + WV_PART;
    try {
        await IOUtils.copy(path, part);
        await IOUtils.move(part, copy, { noOverwrite: true });
    }
    catch (e) {
        try { await IOUtils.remove(part, { ignoreAbsent: true }); } catch (e2) { wvLogError(e2); }   // the next copy goes over it
        throw e;
    }
    Zotero.debug("[Weavero] " + path + " was changed by another program since Weavero read or wrote it: copied to " + copy + " before the save");
    try { await wvReplacedThin(path); } catch (e) { wvLogError(e); }
}

/** Issue an atomic, serialised write of `doc` to `path`. The snapshot is
 *  taken NOW; the I/O runs on the path's chain. Returns the chain so a
 *  caller can await durability; it never rejects. A quit waits for it (above).
 *  With `report: true` it resolves to the outcome (a failed write is logged either way). */
export function wvStoreWrite(path: string, doc: unknown, opts: WvStoreWriteOptions & { report: true }): Promise<WvStoreWriteOutcome>;
export function wvStoreWrite(path: string, doc: unknown, opts?: WvStoreWriteOptions): Promise<void>;
export function wvStoreWrite(path: string, doc: any, opts?: WvStoreWriteOptions): Promise<void | WvStoreWriteOutcome> {
    const pretty = (opts && opts.pretty !== undefined) ? opts.pretty : 2;
    const snapshot = JSON.stringify(doc, null, pretty === null ? undefined : pretty);
    const rotate = opts && opts.rotateBak;
    const wopts: any = { tmpPath: path + ".tmp" };
    if (opts && opts.compress) wopts.compress = true;
    const chains = wvStoreChains();
    const outcome: WvStoreWriteOutcome = { ok: true };
    const writing = wvWriteBegins(path);
    const next = (chains[path] || Promise.resolve())
        .catch(() => {})
        .then(async () => {
            await wvStoreGate();
            await IOUtils.makeDirectory(PathUtils.parent(path) as string, { ignoreExisting: true });
            if (rotate) {
                let prev: any = null;
                try { prev = JSON.parse(await IOUtils.readUTF8(path)); } catch (e) {}   // none / unreadable: nothing to rotate
                try { if (rotate(prev)) await IOUtils.copy(path, path + ".bak"); } catch (e) { wvLogError(e); }
            }
            let wrote: number | undefined;
            await wvStoreRetry("store write", path, async () => {
                // Again at each attempt: what refuses a write on Windows can be the very program that is replacing the file.
                await wvKeepReplaced(path);
                wrote = await IOUtils.writeUTF8(path, snapshot, wopts);
            });
            if (wvKnown.has(path)) {
                wvKnown.set(path, WV_UNKNOWN);
                wvKnown.set(path, await wvSeen(path, wrote));
            }
        })
        .catch((e: any) => {
            outcome.ok = false;
            outcome.error = e;
            try { Zotero.debug("[Weavero] store write failed (" + path + "): " + e); } catch (_) {}
        })
        .then(() => {
            wvWriteEnds(writing);
            try {
                const t = wvStoreChainsIf();
                if (t && t[path] === next) {
                    delete t[path];
                    if (!Object.keys(t).length) delete (Zotero as any)._wvStoreChains;
                }
            } catch (_) {}
        });
    chains[path] = next;
    return opts && opts.report ? next.then(() => outcome) : next;
}

/** Read and parse `path`; see the module comment for the three failure
 *  answers. Never throws. */
export async function wvStoreRead(path: string, opts?: WvStoreReadOptions): Promise<WvStoreReadResult> {
    const retries = (opts && opts.retries != null) ? opts.retries : 1;
    const retryDelay = (opts && opts.retryDelay != null) ? opts.retryDelay : 300;
    const onParseError = (opts && opts.onParseError) || "move-aside";
    const lz4 = !!(opts && opts.decompress);
    const LZ4 = { decompress: true } as any;
    try { await (opts && opts.gate === "file" ? wvStoreFileGate(path) : wvStoreGate()); } catch (e) {}
    try { await wvStoreChain(path); } catch (e) {}
    // Refused, it is no "missing": the read below says what the file is (review 2026-12-24).
    let exists = true;
    try { exists = await IOUtils.exists(path); } catch (e) {}
    if (opts && opts.guard) await wvKnowRead(path);   // before the content is read: changed between the two, it is copied, not lost
    if (!exists) return { status: "missing", doc: null };
    // Zotero's own reader (not IOUtils.readUTF8): what every store used, and
    // what the suite can stub to simulate a transient read failure. A
    // compressed file goes through IOUtils, the only reader of mozlz4.
    let text: string | null = null, readErr: any = null, undecodable = false;
    for (let attempt = 0; attempt <= retries && text == null && !undecodable; attempt++) {
        try {
            text = lz4 ? String(await IOUtils.readUTF8(path, LZ4)) : String(await (Zotero as any).File.getContentsAsync(path));
            readErr = null;
        }
        catch (e) {
            readErr = e;
            // Its bytes read, its content does not decompress: a corrupt file,
            // never a lock (a lock refuses the plain read as well) -- unless the lock let go
            // between the two: read whole once more before it is called corrupt.
            if (lz4) {
                let bytes = false;
                try { await IOUtils.read(path, { maxBytes: 16 } as any); bytes = true; } catch (e2) {}
                if (bytes) {
                    try { text = String(await IOUtils.readUTF8(path, LZ4)); readErr = null; }
                    catch (e2) { readErr = e2; undecodable = true; }
                    break;
                }
            }
            if (attempt < retries) await new Promise((r) => setTimeout(r, retryDelay));
        }
    }
    if (text == null && !undecodable) {
        try { Zotero.debug("[Weavero] store unreadable, kept (" + path + "): " + readErr); } catch (_) {}
        return { status: "io-error", doc: null, error: readErr };
    }
    try {
        if (undecodable) throw readErr;
        return { status: "ok", doc: JSON.parse(text as string) };
    }
    catch (e) {
        // Damaged: it does not decompress, or its text is no JSON (by the name: the error may come from another
        // global). Anything else, "out of memory" (thrown as a plain string), says nothing of the file: it is kept.
        if (!undecodable && (!e || (e as Error).name !== "SyntaxError")) {
            try { Zotero.debug("[Weavero] store not parsed, kept (" + path + "):"); Zotero.logError(e as Error); } catch (_) {}   // ignored: no log to write to
            return { status: "io-error", doc: null, error: e };
        }
        let movedTo: string | undefined;
        if (onParseError === "move-aside") {
            movedTo = path + ".corrupt-" + Date.now();
            try { await IOUtils.move(path, movedTo); }
            catch (e2) {
                // Refused (a lock, a folder's rights): the user's file is still there and the
                // caller's next write would replace it. The answer is then the one that makes
                // every store read-only, not "moved aside, start clean" (review 2026-12-23).
                movedTo = undefined;
                let there = true;
                try { there = await IOUtils.exists(path); } catch (e3) {}
                if (there) {
                    try { Zotero.debug("[Weavero] store corrupt and not movable, kept (" + path + ")"); } catch (_) {}
                    return { status: "io-error", doc: null, error: e };
                }
            }
        }
        try { Zotero.debug("[Weavero] store corrupt (" + path + ")" + (movedTo ? ", backed up to " + movedTo : "") + ": " + e); } catch (_) {}
        return { status: "parse-error", doc: null, error: e, movedTo };
    }
}

/** Zotero's error log, for what the user can do nothing about; never throws. */
function wvLogError(e: unknown): void {
    try { Zotero.logError(e as Error); } catch (e2) {}   // ignored: the log itself, nowhere left to say it
}

/** Remove `path` (absent is fine), after its pending writes; tried again as a write is, for the
 *  same refusals. One refused for good goes to the error log. */
export async function wvStoreRemove(path: string): Promise<void> {
    try { await wvStoreGate(); } catch (e) {}
    try { await wvStoreChain(path); } catch (e) {}
    try { await wvStoreRetry("store remove", path, () => IOUtils.remove(path, { ignoreAbsent: true })); } catch (e) { wvLogError(e); }
}
