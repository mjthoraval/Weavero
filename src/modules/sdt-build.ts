// Module: "Build Zotero's structure data for all PDFs" (branch citations, plan
// work/citations-plan-2026-11-21.md M5; MJT 2026-11-21 night: "let Zotero build the
// full index, same as if all PDF files where opened in Zotero, so that the
// references and citing papers data gets improved. The option should be off by
// default, and get a proper warning when activated regarding the costs.").
//
// Zotero builds a PDF's structure data (`.zotero-sdt-cache` beside the PDF) when its
// reader opens it; References (refs.ts) and Cited by (cited-by.ts) read it. This
// option has Zotero build it for every PDF, through Zotero's own
// `Zotero.SDT.ensure(itemID)` ("for warming up the cache (e.g., at import time)",
// sdt.js), which runs in Zotero's document worker, off the main thread.
//
// - A Settings option under References, OFF by default, shown only where the API is
//   (a feature test of Zotero.SDT.ensure: Zotero 11, and Zotero 10.0.8, whose sdt.js
//   is the same file -- the M5 log). Turning it on first shows what it costs for
//   THIS library, counted live (lib/sdt-build.ts's measured model): Build / Cancel.
// - The run: one PDF at a time, most recently added first, a short gap between two;
//   it waits while a reader opens a PDF, while Zotero's PDF worker has other work
//   (its queue, read only), and for a while after a memory-pressure notice; it
//   stops at quit, at Pause and when the option goes off; after a restart it starts
//   again from what is missing (a cache is looked for, never trusted from memory).
// - The user's current use first (MJT 2026-11-22: "The current use of the user
//   should always have priority."). Zotero runs every PDF-worker job on ONE Web
//   Worker, one job at a time; a priority request (a reader's) goes to the front of
//   the queue but never interrupts the job running, and there is no cancel
//   (pdfWorker/manager.js _processQueue / _enqueue). So each PDF is built in
//   Weavero's OWN instance of Zotero's worker class -- a second Web Worker -- and its
//   pack written where sdt.js writes it; a reader's request never queues behind it.
//   Zotero.SDT.ensure (on Zotero's worker) only where a piece is missing. A PDF
//   starts only once the user has been away from the computer for a minute
//   (nsIUserIdleService, as Zotero's own full-text content processor waits,
//   fulltext.js); the one in hand finishes. The own worker is terminated when the
//   run pauses, stops, ends, waits more than 2 minutes or for memory, at quit and
//   in destroy().
// - A PDF Zotero could not build (a password, an unreadable file): kept in
//   <data dir>/weavero/sdt-build.json with its file's stamp, not tried again at
//   every start -- only once the file changes.
// - Each PDF built: References looks at it again (refs.ts _wvRefsLibRecheck), and
//   Cited by reads it again (its stamp changed: cited-by.ts _wvCbPass, the PDFs
//   built handed over in batches).
// - Steps aside while Zotero builds them itself (zotero#6012's Zotero.SDT.AutoIndex,
//   feature-tested).
// - Writes nothing to any library: the caches are Zotero's own files (Zotero's file
//   sync skips `.zotero*` files), the memo is Weavero's store.
//
// Kept apart from refs.ts / cited-by.ts (another branch reworks how Weavero READS
// structure data for zotero#6012): only _wvRefsLibRecheck, _wvCbPass, _wvCbOn,
// _wvCbDir and _wvCbPdfPath are called from here -- and, for Remove Built Data,
// _wvCbReset, _wvCbSchedule, _wvCbWireNotifier, _wvCbSecRefreshAll and
// _wvRefsDropCaches. The document layer (doc-layer.ts): _wvDlAfterBuild after each
// PDF built (its layer straight after its pack), _wvDlReset for Remove Built Data.
//
// REMOVE BUILT DATA (MJT 2026-11-24: "If Weavero builds so much data, the user should
// have a way to clean it, as the data can be rebuilt again without loosing anything";
// intake: ALL rebuildable data -- Zotero's structure data and Weavero's caches built
// from the library -- in Settings beside the build option, and cleaning turns the
// build off). Settings shows what it takes, measured when the pane opens
// (`_wvSbCleanMeasure`), and Remove Built Data… asks, then removes
// (`_wvSbCleanRun`): the pack beside every attachment (but in the groups of the
// hidden skip list) and the stores SB_CLEAN_STORES names, each a "cache" of
// lib/backup.ts's table -- never a store of the user's.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout, wvSleep } from "../lib/timers";
import { wvStr } from "../lib/l10n";
import { wvStoreRead, wvStoreWrite, wvStorePath, wvStoreDir, wvStoreChain, wvStoreSettled, wvStoreGate } from "../lib/store";
import { wvAsideOf } from "../lib/store-aside";
import { wvBkClassify, wvBkSkipDir } from "../lib/backup";
import { WV_DL_DIR } from "./doc-layer";
import { WV_RO_DIR } from "./refs-online";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvViewerBrowserAway } from "../lib/windows";
import { wvPrErrText } from "../lib/prefs-reset";
import {
    WvSbCand, WvSbEstimate, WvSbTally, WvSbWhy, wvSbQueue, wvSbMemoKey, wvSbMemoPrune, wvSbEstimate, wvSbEta, wvSbPages,
    wvSbDurationRange, wvSbBytesRange, wvSbTally, wvSbTallyOther,
} from "../lib/sdt-build";

declare const Zotero: any;
declare const Services: any;

/** The option: default OFF (prefs-table.ts); set only once the user confirmed
 *  the warning (Settings has no native binding for it). */
export const WV_SB_PREF = "referencesBuildStructure";
/** Pause / Resume in Settings (kept across restarts). */
export const WV_SB_PAUSE_PREF = "referencesBuildStructurePaused";
/** Hidden: group ids (comma separated) whose PDFs the run leaves alone. */
export const WV_SB_SKIP_PREF = "referencesBuildStructureSkipGroups";
const SB_FILE = "sdt-build.json";
const SB_V = 1;
/** The first run this long after Zotero's start (after Cited by's first pass, 30 s). */
const SB_START_DELAY_MS = 120000;
/** The option turned on (or resumed): the run starts this long after. */
const SB_ON_DELAY_MS = 3000;
/** A run done: the next looks for PDFs added since, this long after. */
const SB_AGAIN_MS = 6 * 3600000;
const SB_STAT_BATCH = 64;
/** The PDFs built are handed to Cited by at most this often (and at the run's end). */
const SB_CB_EVERY_MS = 60000;
const SB_MEMO_FLUSH_MS = 5000;
/** A count made for the warning is the run's own when this fresh. */
const SB_COUNT_FRESH_MS = 120000;
/** Settings' Build: counts made when Remove Built Data keeps overtaking the count. */
const SB_ASK_COUNT_TRIES = 3;
/** The pacing (the suite shortens it: `_wvSbTuneO`). `idle`: a PDF starts only
 *  once the user has been away this long; `keep`: a wait this long ends Weavero's
 *  own worker (a new one for the next PDF). */
const SB_TUNE = { gap: 500, poll: 2000, readerQuiet: 15000, pressure: 300000, idle: 60000, keep: 120000, limit: 120000 };
// `limit`: one PDF's build, at most (ms). Zotero's PDF worker has no time limit of its
// own (pdfWorker/manager.js: no timeout anywhere), and the run raced the worker's
// answer against a cancel only: a PDF that hung the worker held the run for good,
// and the next run started on that PDF again (code review 2026-12-02, citedby-9).
// Past it, the PDF is skipped and kept in the memo's `slow` with its file's stamp
// (tried again once the file changes), and Weavero's own worker is ended.
/** sdt.js's file name (SDT_CACHE_FILE_NAME) and Weavero's own temporary name beside
 *  it (sdt.js writes through `<cache>.tmp`: two writers never share one; `.zotero*`
 *  files are skipped by Zotero's file sync). */
const SB_CACHE = ".zotero-sdt-cache";
const SB_TMP = ".wv.tmp";

/** Remove Built Data: Weavero's stores it removes under <data dir>/weavero/ -- its
 *  caches BUILT from the library alone, each "cache" in lib/backup.ts's table, which
 *  every use checks (`_wvSbCleanStores`): a store named here that the table one day
 *  calls anything else is left alone. Not people-cache/ (downloaded: a rebuild needs
 *  the network), win-icons/ nor feeds/scores.json ("cache" too, not built from the
 *  library's documents). The document layer's folder (doc-layer.ts) is one: built
 *  from the packs alone, and orphaned by their removal anyway (its stamps). */
const SB_CLEAN_STORES: ReadonlyArray<{ rel: string; dir: boolean; cb?: boolean }> = [{ rel: "cited-by", dir: true, cb: true }, { rel: SB_FILE, dir: false }, { rel: WV_DL_DIR, dir: true },
    // Reference lists got from Crossref, kept as Citing Papers' answers are under cited-by/ (refsonline141).
    { rel: WV_RO_DIR, dir: true }];
/** Files looked at or removed between two yields to the main thread. */
const SB_CLEAN_BATCH = 64;
/** A measure this fresh is the answer (Settings opened again: no new walk of every
 *  storage folder). */
const SB_MEASURE_FRESH_MS = 10000;
/** The cleaning waits this long, at most, for the build's PDF in hand to end. */
const SB_CLEAN_WAIT_RUN_MS = 30000;
/** Cited by starts its index again this long after a cleaning (when on). */
const SB_CLEAN_CB_DELAY_MS = 30000;
/** A cleaning's report stays in Settings this long. */
const SB_CLEAN_REPORT_MS = 10 * 60000;
/** Settings' "Your libraries" counts: a count this fresh is the answer (the pane opened
 *  again). A run keeps its own tally live, PDF by PDF. */
const SB_STATS_FRESH_MS = 60000;
/** The Details window lists at most this many PDFs per list, then "and N more". */
const SB_DET_LIST_MAX = 200;
/** The guide page whose `#dialog-*` sections hold the longer wording of the build and
 *  removal questions (their "Learn more" button). */
const WV_SB_GUIDE = "https://mjthoraval.github.io/Weavero/features/references";

/** Settings' and the Details window's counts: the tally of every PDF, and what building
 *  the ones left would take. */
interface WvSbStats { at: number; tally: WvSbTally; est: WvSbEstimate }
/** One line of "Your libraries": its key (the element `wv-sdt-st-<key>`), message, args. */
interface WvSbRow { key: string; id: string; args: Record<string, unknown> }
/** An element of the Details window (lib/dom.ts wvHtmlEl's, or found by id). */
type WvSbNode = ReturnType<typeof wvHtmlEl>;
/** What the Details window reads of its document. */
interface WvSbDoc { title: string; documentElement: WvSbNode; getElementById(id: string): WvSbNode; addEventListener(type: string, f: (e: Event) => void, capture: boolean): void }
/** An event the Details window listens to. */
interface WvSbEvent { target?: unknown; key?: string; ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean; shiftKey?: boolean }
/** What the Details window uses of a chrome window: its own (basicViewer) and the one
 *  it was opened from (Settings), for its place. */
interface WvSbWin {
    closed: boolean; document: WvSbDoc;
    screen?: { availLeft: number; availTop: number; availWidth: number; availHeight: number };
    screenX: number; screenY: number; outerWidth: number; outerHeight: number;
    focus(): void; close(): void; resizeTo(w: number, h: number): void; moveTo(x: number, y: number): void;
    setTimeout(f: () => void, ms: number): unknown; setInterval(f: () => void, ms: number): unknown; clearInterval(id: unknown): void;
    addEventListener(type: string, f: (e: WvSbEvent) => void, opts?: object): void;
    removeEventListener(type: string, f: (e: WvSbEvent) => void): void;
    _wvSbDetIv?: unknown; _wvSbDetSig?: string; _wvSbDetReady?: boolean;
}
/** The live plugin, as the Details window's handlers call it. */
interface WvSbLive { _wvSbDetailsSync(w: WvSbWin): void; _wvSbSetPaused(p: boolean): void; _wvSbPaused(): boolean }

/** What the built data takes (Settings' line, the confirmation's figures). `index`:
 *  the Cited by folder has files (SB_CLEAN_STORES `cb`; not the document layer's). */
interface WvSbMeasure { packs: number; packBytes: number; storeFiles: number; storeBytes: number; bytes: number; index: boolean; at: number }
/** What a cleaning removed; `failed`: files it could not remove. */
interface WvSbCleanReport { packs: number; packBytes: number; storeFiles: number; storeBytes: number; bytes: number; failed: number; at: number }
/** Where an attachment's pack may be. */
interface WvSbPack { id: number; lib: number; key: string; path: string }

/** A PDF's build: true built (or there already), false Zotero's worker could not
 *  read it (the failure memo), "cancelled" left for later (Weavero's worker ended
 *  with it in hand), "error" built but not written (tried again at the next run),
 *  "timeout" not built within SB_TUNE.limit (skipped until its file changes). */
type WvSbOutcome = boolean | "cancelled" | "error" | "timeout" | "gone";
/** The settings the run follows, its masters included. */
const SB_PREFS = [WV_SB_PREF, WV_SB_PAUSE_PREF, "enableReferences", "enableRelations", "enableLinksAndRelations"];

/** What the run is doing, for Settings and the suite. */
interface WvSbSt {
    state: "idle" | "scanning" | "running" | "waiting" | "done" | "stopped";
    wait: "" | "reader" | "busy" | "memory" | "active";
    scanned: number; total: number; have: number; queue: number;
    done: number; built: number; failed: number; skipped: number;
    /** PDFs past the time limit, in the memo (counted in `failed` too: Settings' figure). */
    slow: number;
    msBuilt: number; pagesBuilt: number; pdfsLeft: number; pagesLeft: number;
    current: number; runs: number; lastRunMs: number;
}

/** `gen`: the cleaning generation (_wvSbCleanGen) noted before the listing; a run
 *  takes a count kept for it (_wvSbLastCount) only in that same generation. */
interface WvSbCount { at: number; cands: WvSbCand[]; queue: WvSbCand[]; est: WvSbEstimate; gen?: number }

class _SdtBuildMixin {
    [k: string]: any;

    /** Zotero's structure-data API, when this Zotero has what the run needs. */
    _wvSbApi(): any {
        try {
            const S = (Zotero as any).SDT;
            if (!S || typeof S.ensure !== "function") return null;
            if (!Zotero.Attachments || typeof Zotero.Attachments.getStorageDirectoryByLibraryAndKey !== "function") return null;
            return S;
        } catch (e) { return null; }
    }

    /** Zotero builds every PDF's structure data itself (zotero#6012's AutoIndex, on). */
    _wvSbZoteroBuilds(): boolean {
        try {
            const A = (Zotero as any).SDT && (Zotero as any).SDT.AutoIndex;
            return !!(A && typeof A.isEnabled === "function" && A.isEnabled());
        } catch (e) { return false; }
    }

    _wvSbPrefOn(): boolean {
        try { return Zotero.Prefs.get("weavero." + WV_SB_PREF) === true; } catch (e) { return false; }
    }

    _wvSbPaused(): boolean {
        try { return Zotero.Prefs.get("weavero." + WV_SB_PAUSE_PREF) === true; } catch (e) { return false; }
    }

    /** The option is on and can run here. */
    _wvSbOn(): boolean {
        try { return this._wvSbPrefOn() && !!this._wvRefsOn() && !!this._wvSbApi() && !this._wvSbZoteroBuilds(); } catch (e) { return false; }
    }

    _wvSbSt(): WvSbSt {
        const P: any = this;
        return P._wvSbStO || (P._wvSbStO = { state: "idle", wait: "", scanned: 0, total: 0, have: 0, queue: 0, done: 0, built: 0, failed: 0, skipped: 0, slow: 0,
            msBuilt: 0, pagesBuilt: 0, pdfsLeft: 0, pagesLeft: 0, current: 0, runs: 0, lastRunMs: 0 });
    }

    _wvSbTune(): typeof SB_TUNE {
        return Object.assign({}, SB_TUNE, (this as any)._wvSbTuneO || {});
    }

    /** The libraries of the groups the hidden pref names. */
    _wvSbSkipLibs(): Set<number> {
        const out = new Set<number>();
        try {
            const v = String(Zotero.Prefs.get("weavero." + WV_SB_SKIP_PREF) || "");
            for (const s of v.split(/[\s,;]+/)) {
                const g = parseInt(s, 10);
                if (!(g > 0)) continue;
                const lib = Zotero.Groups.getLibraryIDFromGroupID(g);
                if (lib) out.add(lib);
            }
        } catch (e) {}
        return out;
    }

    // ---- what there is to build ---------------------------------------------------

    /** Every PDF attachment of the user's libraries (groups included), out of the
     *  trash, with its file's bytes and stamp, its pages as Zotero counted them,
     *  and whether its structure cache is there; null when stopped meanwhile.
     *  `onProgress(done, total)` while the files are looked at. */
    async _wvSbList(onProgress?: (done: number, total: number) => void): Promise<WvSbCand[] | null> {
        const P: any = this;
        const rows: any[] = [];
        await Zotero.DB.queryAsync(
            "SELECT a.itemID, i.libraryID, i.key, a.linkMode, a.path, i.dateAdded, (SELECT f.totalPages FROM fulltextItems f WHERE f.itemID = a.itemID)"
            + " FROM itemAttachments a JOIN items i ON i.itemID = a.itemID"
            + " WHERE a.contentType = ? AND a.linkMode != ?"
            + " AND i.libraryID IN (SELECT libraryID FROM libraries WHERE type IN ('user', 'group'))"
            + " AND i.itemID NOT IN (SELECT itemID FROM deletedItems)"
            + " AND (a.parentItemID IS NULL OR a.parentItemID NOT IN (SELECT itemID FROM deletedItems))",
            ["application/pdf", Zotero.Attachments.LINK_MODE_LINKED_URL],
            { onRow: (row: any) => {
                rows.push({
                    id: row.getResultByIndex(0), lib: row.getResultByIndex(1), key: String(row.getResultByIndex(2)),
                    linkMode: row.getResultByIndex(3), path: String(row.getResultByIndex(4) || ""),
                    added: String(row.getResultByIndex(5) || ""), pages: Number(row.getResultByIndex(6)) || 0,
                });
            } });
        const stat = async (p: string) => { try { return p ? await IOUtils.stat(p) : null; } catch (e) { return null; } };
        const out: WvSbCand[] = [];
        if (onProgress) onProgress(0, rows.length);
        for (let i = 0; i < rows.length; i += SB_STAT_BATCH) {
            if (P._wvDestroyed) return null;
            const batch = rows.slice(i, i + SB_STAT_BATCH);
            const got = await Promise.all(batch.map(async (r) => {
                const dir = this._wvCbDir(r);
                const [cs, ps] = await Promise.all([stat(PathUtils.join(dir, ".zotero-sdt-cache")), stat(this._wvCbPdfPath(r))]);
                const c: WvSbCand = { id: r.id, lib: r.lib, key: r.key, added: r.added, pages: r.pages,
                    bytes: ps ? ps.size : 0, has: !!cs, stamp: ps ? ps.size + ":" + ps.lastModified : "", cache: cs ? Number(cs.size) || 0 : 0 };
                return c;
            }));
            for (const c of got) out.push(c);
            if (onProgress) onProgress(Math.min(i + SB_STAT_BATCH, rows.length), rows.length);
        }
        return out;
    }

    /** The PDFs to build and what they cost (the warning's figures). */
    async _wvSbCount(onProgress?: (done: number, total: number) => void): Promise<WvSbCount | null> {
        const cands = await this._wvSbList(onProgress);
        if (!cands) return null;
        const memo = await this._wvSbMemoLoad();
        const queue = wvSbQueue(cands, Object.assign({}, memo.failed, memo.slow), this._wvSbSkipLibs());
        return { at: Date.now(), cands, queue, est: wvSbEstimate(queue) };
    }

    // ---- the warning ------------------------------------------------------------------

    /** A duration's words (one value, or a range in one unit). */
    _wvSbDurText(lo: number, hi: number): string {
        const r = wvSbDurationRange(lo, hi);
        if (r.lo >= r.hi) return wvStr("weavero-sdt-build-dur-one", { n: r.hi, unit: r.unit });
        return wvStr("weavero-sdt-build-dur", { lo: r.lo, hi: r.hi, unit: r.unit });
    }

    _wvSbSizeText(lo: number, hi: number): string {
        const r = wvSbBytesRange(lo, hi);
        if (r.lo >= r.hi) return wvStr("weavero-sdt-build-size-one", { n: r.hi, unit: r.unit });
        return wvStr("weavero-sdt-build-size", { lo: r.lo, hi: r.hi, unit: r.unit });
    }

    /** The warning's title, text and button, from the costs `est`. */
    _wvSbWarningText(est: WvSbEstimate): { title: string; body: string; ok: string; guide: string } {
        const time = this._wvSbDurText(est.secLo, est.secHi);
        const disk = this._wvSbSizeText(est.diskLo, est.diskHi);
        const body = [
            wvStr("weavero-sdt-build-warn-intro", { count: est.pdfs }),
            "• " + wvStr("weavero-sdt-build-warn-time", { time }),
            "• " + wvStr("weavero-sdt-build-warn-disk", { disk }),
            "• " + wvStr("weavero-sdt-build-warn-sync"),
            "• " + wvStr("weavero-sdt-build-warn-cache"),
        ].join("\n\n");
        return { title: wvStr("weavero-sdt-build-warn-title"), body, ok: wvStr("weavero-sdt-build-warn-ok"), guide: WV_SB_GUIDE + "#dialog-sdt-build" };
    }

    /** The warning itself: Zotero's own confirm dialog, Cancel the default. With a
     *  `guide`, a third button opens the longer explanation in the online guide (as
     *  Zotero's data-directory prompts do) and answers Cancel. */
    async _wvSbPrompt(win: any, text: { title: string; body: string; ok: string; guide?: string }): Promise<boolean> {
        const ps = Services.prompt;
        let flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL + ps.BUTTON_POS_1_DEFAULT;
        if (text.guide) flags += ps.BUTTON_POS_2 * ps.BUTTON_TITLE_IS_STRING;
        const i = ps.confirmEx(win || null, text.title, text.body, flags, text.ok, null, text.guide ? wvStr("weavero-dialog-learn-more") : null, null, {});
        if (i === 2 && text.guide) {
            try { Zotero.launchURL(text.guide); } catch (e) {}
            return false;
        }
        return i === 0;
    }

    /** Settings' checkbox turned on: count this library, show the costs, and turn
     *  the option on only on Build. True when it went on. Refused while Remove Built
     *  Data runs (Settings disables the checkbox then): a run started during the
     *  cleaning read a memo the cleaning never keeps, and its failures and time-limit
     *  skips were never written (pre-merge review 2026-12-04).
     *  A cleaning that starts AND ends during the count leaves no flag to see: the
     *  count still says "has" for the packs it removed, and a run took it as fresh,
     *  skipped those PDFs and counted them built (pre-merge round 3, 2026-12-04). So
     *  the cleaning generation (_wvSbCleanGen, moved at the cleaning's start and end)
     *  is noted before the count: moved after it, the library is counted again; moved
     *  during the warning, the costs shown are not the run's, and Build is refused. */
    async _wvSbAskOn(win: any): Promise<boolean> {
        const P: any = this;
        if (P._wvSbAsking || P._wvSbCleaning || !this._wvSbApi() || this._wvSbZoteroBuilds()) return false;
        P._wvSbAsking = true;
        try {
            let c: WvSbCount | null = null;
            let gen = -1;
            for (let tries = 0; ; tries++) {
                if (tries >= SB_ASK_COUNT_TRIES) return false;
                gen = P._wvSbCleanGen || 0;
                P._wvSbCounting = { done: 0, total: 0 };
                c = await this._wvSbCount((done, total) => { P._wvSbCounting = { done, total }; });
                P._wvSbCounting = null;
                if (!c || P._wvDestroyed || P._wvSbCleaning) return false;
                if ((P._wvSbCleanGen || 0) === gen) break;
            }
            const ok = await this._wvSbPrompt(win, this._wvSbWarningText(c.est));
            // A cleaning started meanwhile: its count is old, and the build waits for it.
            if (!ok || P._wvDestroyed || P._wvSbCleaning || (P._wvSbCleanGen || 0) !== gen) return false;
            P._wvSbLastCount = Object.assign({}, c, { gen });
            Zotero.Prefs.set("weavero." + WV_SB_PAUSE_PREF, false);
            Zotero.Prefs.set("weavero." + WV_SB_PREF, true);
            return true;
        }
        finally { P._wvSbAsking = false; P._wvSbCounting = null; }
    }

    // ---- the run ----------------------------------------------------------------------

    /** Whether the run may go on now. Never while Remove Built Data runs: the
     *  cleaning ends with a new run if the option is on again by then. */
    _wvSbCanGo(): boolean {
        const P: any = this;
        return !P._wvDestroyed && !P._wvSbQuit && !P._wvSbCleaning && wvLivePlugin() === P && this._wvSbOn() && !this._wvSbPaused();
    }

    _wvSbSchedule(ms: number, why: string) {
        const P: any = this;
        wvClearTimeout(P._wvSbT);
        P._wvSbT = wvTimeout(() => {
            P._wvSbT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            lp._wvSbRun(why).catch((e: any) => Zotero.debug("[Weavero] structure data: run err: " + e));
        }, ms);
    }

    /** Sleep `ms`, woken early by a stop (the option off, Pause, quit, destroy()). */
    _wvSbSleep(ms: number): Promise<void> {
        const P: any = this;
        const wake: Set<() => void> = P._wvSbWake || (P._wvSbWake = new Set());
        return new Promise<void>((res) => {
            let t: any = null;
            const w = () => { wvClearTimeout(t); wake.delete(w); res(); };
            t = wvTimeout(w, ms);
            wake.add(w);
        });
    }

    _wvSbWakeAll() {
        const P: any = this;
        const wake: Set<() => void> | undefined = P._wvSbWake;
        if (!wake) return;
        for (const w of Array.from(wake)) { try { w(); } catch (e) {} }
    }

    /** The readers Zotero has (read only). */
    _wvSbReaders(): any[] {
        try { const a = Zotero.Reader && Zotero.Reader._readers; return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }

    /** Zotero's PDF worker has other work queued or running (read only; false
     *  where its fields are not there). */
    _wvSbWorkerBusy(): boolean {
        try {
            const W = Zotero.PDFWorker;
            return !!(W && Array.isArray(W._queue) && (W._queue.length > 0 || W._processingQueue === true));
        } catch (e) { return false; }
    }

    /** Milliseconds since the user last used the computer -- keyboard or mouse,
     *  anywhere, not only in Zotero: Gecko's nsIUserIdleService (on Windows
     *  GetLastInputInfo; the least of that and Gecko's own last input,
     *  widget/nsUserIdleService.cpp), the service Zotero's own full-text content
     *  processor waits on (fulltext.js). 0 where it cannot be told: a user who may be
     *  there is not away. */
    _wvSbIdleMs(): number {
        try {
            const svc: any = Components.classes["@mozilla.org/widget/useridleservice;1"].getService(Components.interfaces.nsIUserIdleService);
            const v = Number(svc.idleTime);
            return Number.isFinite(v) && v >= 0 ? v : 0;
        } catch (e) { return 0; }
    }

    /** Why the run waits now ("" = it may build the next PDF). */
    _wvSbWaitWhy(tune: typeof SB_TUNE): "" | "reader" | "busy" | "memory" | "active" {
        const P: any = this;
        const now = Date.now();
        if (P._wvSbPressureAt && now - P._wvSbPressureAt < tune.pressure) return "memory";
        const seen: WeakMap<any, number> = P._wvSbSeen || (P._wvSbSeen = new WeakMap());
        let opening = false;
        for (const r of this._wvSbReaders()) {
            if (!r || typeof r !== "object") continue;
            let t = seen.get(r);
            if (t === undefined) { t = now; seen.set(r, t); }
            if (now - t < tune.readerQuiet) opening = true;
        }
        if (opening) return "reader";
        // Zotero generating anything (a reader's structure data, its indexing): no
        // start meanwhile -- so Weavero never starts a PDF Zotero is generating
        // (sdt.js's own per-item generation map is private; its jobs are in this queue).
        if (this._wvSbWorkerBusy()) return "busy";
        if (tune.idle > 0 && this._wvSbIdleMs() < tune.idle) return "active";
        return "";
    }

    /** Wait for the next PDF's turn; false when the run must stop. A wait of more
     *  than `keep`, or any wait for memory, ends Weavero's own worker (a new one
     *  for the next PDF). */
    async _wvSbTurn(): Promise<boolean> {
        const P: any = this;
        const st = this._wvSbSt();
        const tune = this._wvSbTune();
        let since = 0;
        for (;;) {
            if (!this._wvSbCanGo()) return false;
            const why = this._wvSbWaitWhy(tune);
            if (!why) { st.wait = ""; st.state = "running"; return true; }
            if (st.wait !== why) Zotero.debug("[Weavero] structure data: waiting (" + why + ")");
            st.wait = why;
            st.state = "waiting";
            const now = Date.now();
            if (!since) since = now;
            // Memory low: Weavero's worker (hundreds of MB after a long PDF: the log's
            // "M5 priority") is not kept even that long.
            if (P._wvSbW && (why === "memory" || now - since >= tune.keep)) this._wvSbWorkerEnd(why === "memory" ? "memory pressure" : "waited " + Math.round((now - since) / 1000) + " s");
            await this._wvSbSleep(tune.poll);
        }
    }

    /** One PDF's structure data: built in Weavero's own worker (`_wvSbOwnBuild`),
     *  else -- a piece of it missing in this Zotero -- by Zotero.SDT.ensure on
     *  Zotero's shared worker (not a priority request: a reader's own goes first,
     *  after the job running). */
    async _wvSbEnsure(id: number): Promise<WvSbOutcome> {
        const own = await this._wvSbOwnBuild(id);
        if (own !== null) return own;
        const S = this._wvSbApi();
        if (!S) return false;
        // On Zotero's shared worker nothing can end the job: the run goes on
        // without it past the limit (Zotero's queue then reads busy, _wvSbWaitWhy).
        const r = await this._wvSbWithin(Promise.resolve(S.ensure(id)), this._wvSbTune().limit);
        if (r === "timeout") return "timeout";
        return !!r;
    }

    /** `p`, or "timeout" once `ms` have passed (its timer cleared either way). */
    async _wvSbWithin<T>(p: Promise<T>, ms: number): Promise<T | "timeout"> {
        let t: unknown = null;
        const timeout = new Promise<"timeout">((res) => { t = wvTimeout(() => res("timeout"), ms); });
        try { return await Promise.race([p, timeout]); }
        finally { wvClearTimeout(t); }
    }

    // ---- Weavero's own PDF worker -----------------------------------------------------------

    /** Zotero's PDF worker class (pdfWorker/manager.js `class PDFWorker`, whose one
     *  instance is Zotero.PDFWorker) when it has what a second instance needs; null
     *  elsewhere (feature test, never a version test). */
    _wvSbWorkerClass(W: any = (Zotero as any).PDFWorker): any {
        try {
            if (!W || typeof W !== "object") return null;
            const p0 = Object.getPrototypeOf(W);
            const C = p0 && p0.constructor;
            if (typeof C !== "function" || C === Object || !(W instanceof C)) return null;
            for (const m of ["getStructuredDocumentText", "_init", "_enqueue", "_processQueue", "_query"]) if (typeof C.prototype[m] !== "function") return null;
            return C;
        } catch (e) { return null; }
    }

    /** What writing a pack where sdt.js keeps it needs (sdt.js _getCachePath:
     *  the attachment's storage folder, a linked file's too). */
    _wvSbPathRule(): boolean {
        try {
            return typeof Zotero.Attachments.getStorageDirectory === "function" && typeof Zotero.Items.getAsync === "function"
                && typeof IOUtils.write === "function" && typeof IOUtils.makeDirectory === "function" && typeof PathUtils.parent === "function";
        } catch (e) { return false; }
    }

    /** Weavero's own instance of Zotero's worker class, made on first use: its own
     *  Web Worker (manager.js _init: `new Worker(...)` per instance), checked to be
     *  one and not Zotero's. Null where that fails (then Zotero.SDT.ensure). */
    _wvSbOwnWorker(): any {
        const P: any = this;
        if (P._wvSbW) return P._wvSbW;
        if (P._wvDestroyed || P._wvSbOwnBroken) return null;
        const C = this._wvSbWorkerClass();
        if (!C) return null;
        const zw = () => { try { return (Zotero as any).PDFWorker && (Zotero as any).PDFWorker._worker; } catch (e) { return null; } };
        let w: any = null;
        try {
            w = new C();
            if (!w || w === (Zotero as any).PDFWorker || !Array.isArray(w._queue) || !w._waitingPromises || typeof w._waitingPromises !== "object") throw new Error("not a fresh instance");
            w._init();
            const ww = w._worker;
            if (!ww || ww === zw() || typeof ww.terminate !== "function" || typeof ww.postMessage !== "function") throw new Error("no Web Worker of its own");
        }
        catch (e) {
            try { if (w && w._worker && w._worker !== zw()) w._worker.terminate(); } catch (e2) {}
            P._wvSbOwnBroken = true;
            Zotero.debug("[Weavero] structure data: no PDF worker of its own (" + e + "): Zotero.SDT.ensure instead");
            return null;
        }
        P._wvSbW = w;
        P._wvSbWorkersMade = (P._wvSbWorkersMade || 0) + 1;
        Zotero.debug("[Weavero] structure data: own PDF worker started");
        return w;
    }

    /** One PDF built in Weavero's own worker: Zotero's own job on it (manager.js
     *  getStructuredDocumentText: the item, its file's hash, its bytes to the Web
     *  Worker), the pack written where sdt.js writes it and as it writes it (a
     *  temporary file renamed over: IOUtils.write's tmpPath; sdt.js
     *  _generateUnqueued). NOT checked through Zotero.SDT.getPack / ensure: on a
     *  bad pack they build it again on Zotero's worker, the one kept free here;
     *  Zotero checks it when it next reads it (sdt.js _readValidCache), and
     *  Weavero's readers check it as Zotero does (refs.ts, cited-by.ts). Null when
     *  this Zotero lacks a piece (the caller then uses Zotero.SDT.ensure). */
    async _wvSbOwnBuild(id: number): Promise<WvSbOutcome | null> {
        const P: any = this;
        if (!this._wvSbPathRule()) return null;
        const w = this._wvSbOwnWorker();
        if (!w) return null;
        let item: any = null;
        try { item = await Zotero.Items.getAsync(id); } catch (e) {}
        // Pause, Stop or quit during that read: no job was registered yet, so the
        // ended worker's empty answer read as "could not build" and a good PDF went
        // into the failure memo (review 2026-12-23).
        if (P._wvDestroyed || P._wvSbW !== w) return "cancelled";
        if (!item || typeof item.isAttachment !== "function" || !item.isAttachment()) return false;
        let path = "";
        try { path = PathUtils.join(Zotero.Attachments.getStorageDirectory(item).path, SB_CACHE); } catch (e) { return false; }
        let cancel: () => void = () => {};
        const cancelled = new Promise<"cancelled">((res) => { cancel = () => res("cancelled"); });
        const job = { id, cancel: () => cancel() };
        P._wvSbJob = job;
        let r: any = null;
        try { r = await this._wvSbWithin(Promise.race([w.getStructuredDocumentText(id, { isPriority: false }), cancelled]), this._wvSbTune().limit); }
        catch (e) {
            // The Web Worker could not read it (a password, a broken file): Zotero
            // logged why (manager.js _throwWorkerError).
            return false;
        }
        finally { if (P._wvSbJob === job) P._wvSbJob = null; }
        if (r === "cancelled" || P._wvDestroyed) return "cancelled";
        // Past the limit: the worker holding the PDF is ended (its Web Worker
        // terminated, every promise of it settled); the next PDF gets a new one.
        if (r === "timeout") {
            if (P._wvSbW === w) this._wvSbWorkerEnd("a PDF past the time limit");
            return "timeout";
        }
        if (!r || !r.buf || !(r.buf.byteLength > 0)) return false;
        // Deleted for good meanwhile: Zotero removed its storage folder (item.js
        // _eraseData), and the write below would make it again with the PDF's text in
        // it, which Remove Built Data (it lists from the database) never finds
        // (review 2026-12-23). The folder goes before the item does, inside the
        // deletion's transaction: that one is waited for.
        const gone = async (): Promise<boolean> => {
            try { await Zotero.DB.waitForTransaction(); return !(await Zotero.Items.getAsync(id)); }
            catch (e) { return false; }
        };
        if (await gone()) return "gone";
        try {
            // Zotero wrote it meanwhile (a reader opened that PDF): its file stays. A
            // write of both at once is harmless: the same PDF's pack, each through its
            // own temporary file, each renamed over in one step.
            if (await IOUtils.exists(path)) return true;
            const dir = PathUtils.parent(path);
            if (dir) await IOUtils.makeDirectory(dir, { ignoreExisting: true, createAncestors: true });
            await IOUtils.write(path, new Uint8Array(r.buf), { tmpPath: path + SB_TMP });
            // Deleted during the write: the pack goes, and its folder when empty.
            if (await gone()) {
                await IOUtils.remove(path, { ignoreAbsent: true });
                try { await IOUtils.remove(PathUtils.parent(path) as string, { ignoreAbsent: true }); } catch (e) {}
                return "gone";
            }
            // The pack's bytes for its document layer, computed next (_wvSbRun).
            P._wvSbPackBytes = { id, buf: r.buf };
            return true;
        }
        catch (e) {
            try { await IOUtils.remove(path + SB_TMP, { ignoreAbsent: true }); } catch (e2) {}
            Zotero.debug("[Weavero] structure data: could not write " + path + ": " + e);
            try { if (await IOUtils.exists(path)) return true; } catch (e2) {}
            return "error";
        }
    }

    /** Weavero's own worker ends: its Web Worker terminated, the instance dropped,
     *  the job in hand settled at once ("cancelled": left for later) and every
     *  promise of the dropped instance settled too, so nothing waits forever. */
    _wvSbWorkerEnd(why: string) {
        const P: any = this;
        const job = P._wvSbJob, w = P._wvSbW;
        P._wvSbJob = null;
        P._wvSbW = null;
        if (job) { try { job.cancel(); } catch (e) {} }
        if (!w) return;
        // The dropped instance never makes a Web Worker again (_processQueue calls
        // _init), and a step of the job in hand still to come (its file read, then
        // its message to the worker) ends with nothing instead of waiting forever.
        try { w._init = () => {}; w._query = () => Promise.resolve(null); } catch (e) {}
        try { if (w._worker && typeof w._worker.terminate === "function") w._worker.terminate(); } catch (e) {}
        try {
            const wp = w._waitingPromises || {};
            for (const k of Object.keys(wp)) { const x = wp[k]; delete wp[k]; try { x.resolve(null); } catch (e) {} }
        } catch (e) {}
        try {
            const q = Array.isArray(w._queue) ? w._queue.splice(0) : [];
            for (const it of q) { try { it[1](null); } catch (e) {} }
        } catch (e) {}
        Zotero.debug("[Weavero] structure data: own PDF worker ended (" + why + ")" + (job ? ", the PDF in hand left for later" : ""));
    }

    /** One run over what is missing, newest first; one at a time. */
    async _wvSbRun(why: string): Promise<void> {
        const P: any = this;
        if (P._wvSbRunning) { P._wvSbRerun = true; return; }
        if (!this._wvSbCanGo()) return;
        P._wvSbRunning = true;
        const st = this._wvSbSt();
        const tune = this._wvSbTune();
        const t0 = Date.now();
        let complete = false;
        let slowNow = 0;
        try {
            st.runs++;
            st.state = "scanning"; st.wait = "";
            st.done = 0; st.built = 0; st.skipped = 0; st.msBuilt = 0; st.pagesBuilt = 0;
            // Settings' count, when recent and taken in this cleaning generation: one
            // taken across Remove Built Data still says "has" for the packs it removed.
            const last: WvSbCount | null = P._wvSbLastCount || null;
            const fresh: WvSbCount | null = last && Date.now() - last.at < SB_COUNT_FRESH_MS && last.gen === (P._wvSbCleanGen || 0) ? last : null;
            P._wvSbLastCount = null;
            const c = fresh ? { cands: fresh.cands } : { cands: await this._wvSbList((d, t) => { st.scanned = d; st.total = t; }) };
            if (!c.cands || !this._wvSbCanGo()) return;
            const memo = await this._wvSbMemoLoad();
            if (!this._wvSbCanGo()) return;
            // The memo the flush writes, never a private copy: a read overtaken by Remove
            // Built Data is not kept (_wvSbMemoLoad), and this run's failures and
            // time-limit skips went into a memo no flush ever wrote (pre-merge review
            // 2026-12-04). Read again in a new run, after the cleaning.
            if (P._wvSbMemo !== memo) { P._wvSbRerun = true; return; }
            // Looked at again after every await below: a run that outlived Remove Built
            // Data (in Zotero's own ensure, or in the document layer, which the cleaning
            // cannot cut) holds a memo the cleaning dropped, and goes on once the option
            // is on again -- its skips went into that memo, never written (review of
            // the fixes 2026-12-04). It stops and runs again on the memo kept now.
            const kept = (): boolean => {
                if (P._wvSbMemo === memo) return true;
                P._wvSbRerun = true;
                return false;
            };
            // A memo set without one (the suite's, an older shape): none past the limit.
            if (!memo.slow || typeof memo.slow !== "object") memo.slow = {};
            const pruned = wvSbMemoPrune(memo.failed, c.cands);
            if (Object.keys(pruned).length !== Object.keys(memo.failed).length) { memo.failed = pruned; this._wvSbMemoDirty(); }
            const prunedSlow = wvSbMemoPrune(memo.slow, c.cands);
            if (Object.keys(prunedSlow).length !== Object.keys(memo.slow).length) { memo.slow = prunedSlow; this._wvSbMemoDirty(); }
            const skip = this._wvSbSkipLibs();
            const queue = wvSbQueue(c.cands, Object.assign({}, memo.failed, memo.slow), skip);
            // Settings' counts: every PDF in one row, kept live below as each PDF ends.
            const tally = wvSbTally(c.cands, memo.failed, memo.slow, skip);
            // A count under way ends after this run's tally and would replace it.
            this._wvSbStatsDrop();
            P._wvSbTallyM ={ at: Date.now(), tally, est: wvSbEstimate(queue) } as WvSbStats;
            st.total = c.cands.length;
            st.have = c.cands.filter((x) => x.has).length;
            st.queue = queue.length;
            st.slow = Object.keys(memo.slow).length;
            st.failed = Object.keys(memo.failed).length + st.slow;
            st.pdfsLeft = queue.length;
            st.pagesLeft = queue.reduce((s, q) => s + wvSbPages(q), 0);
            Zotero.debug("[Weavero] structure data: run (" + why + ") over " + queue.length + " PDFs without it (" + st.have + " of " + st.total + " have it, " + st.failed + " failed before, " + st.slow + " of them past the time limit)");
            st.state = "running";
            let qi = 0;
            for (const q of queue) {
                // Its turn; then built meanwhile (the reader opened the PDF): nothing
                // to do. The waits looked at again after that look, so a PDF starts at
                // once after them (the user back meanwhile: it waits again).
                let has = false;
                for (;;) {
                    if (!(await this._wvSbTurn())) return;
                    try { has = await IOUtils.exists(PathUtils.join(this._wvCbDir(q), SB_CACHE)); } catch (e) {}
                    if (!this._wvSbCanGo() || !kept()) return;
                    if (has || !this._wvSbWaitWhy(tune)) break;
                }
                if (has) { st.skipped++; await this._wvSbTallyHave(tally, q); }
                else {
                    st.current = q.id;
                    const t1 = Date.now();
                    let ok: WvSbOutcome = false;
                    try { ok = await this._wvSbEnsure(q.id); } catch (e) { ok = false; }
                    st.current = 0;
                    // Left for later (Pause, Stop, quit, destroy() with it in hand).
                    if (P._wvDestroyed || ok === "cancelled") return;
                    if (ok === true) {
                        st.built++; st.msBuilt += Date.now() - t1; st.pagesBuilt += wvSbPages(q);
                        await this._wvSbTallyHave(tally, q);
                        // destroy() meanwhile: its Cited by batch and timer are gone.
                        if (P._wvDestroyed) return;
                        this._wvSbBuilt(q.id);
                        // Its document layer straight after (doc layer Phase 1, trigger 1;
                        // modules/doc-layer.ts): from the bytes in memory when Weavero's
                        // own worker built it, else from the file; in the layer's worker.
                        const pb = P._wvSbPackBytes;
                        P._wvSbPackBytes = null;
                        try { await this._wvDlAfterBuild(q.id, pb && pb.id === q.id ? pb.buf : null); } catch (e) {}
                        if (P._wvDestroyed) return;
                    }
                    else if (ok === "gone") Zotero.debug("[Weavero] structure data: " + wvSbMemoKey(q) + " deleted while it was built: nothing kept");
                    else if (ok === "error") Zotero.debug("[Weavero] structure data: " + wvSbMemoKey(q) + " built but not written (tried again at the next run)");
                    else if (ok === "timeout") {
                        if (!kept()) return;
                        memo.slow[wvSbMemoKey(q)] = q.stamp;
                        st.slow++; st.failed++; slowNow++;
                        tally.slow++; tally.todo--; tally.otherList.push({ c: q, why: "slow" });
                        this._wvSbMemoDirty();
                        Zotero.debug("[Weavero] structure data: " + wvSbMemoKey(q) + " not built within " + Math.round(tune.limit / 1000) + " s: skipped (kept until its file changes)");
                    }
                    else {
                        if (!kept()) return;
                        memo.failed[wvSbMemoKey(q)] = q.stamp;
                        st.failed++;
                        tally.failed++; tally.todo--; tally.failedList.push(q);
                        this._wvSbMemoDirty();
                        Zotero.debug("[Weavero] structure data: Zotero could not build " + wvSbMemoKey(q) + " (kept until its file changes)");
                    }
                }
                st.done++; st.pdfsLeft--; st.pagesLeft -= wvSbPages(q);
                // The estimate Settings shows once the build is off: what is left of this
                // run's queue, never the figure taken when it started (a run that
                // ended with nothing left showed the start's time and disk space).
                qi++;
                if (P._wvSbTallyM && P._wvSbTallyM.tally === tally) P._wvSbTallyM.est = wvSbEstimate(queue.slice(qi));
                await this._wvSbSleep(tune.gap);
            }
            complete = true;
        }
        finally {
            P._wvSbRunning = false;
            st.current = 0; st.wait = "";
            st.state = complete ? "done" : "stopped";
            st.lastRunMs = Date.now() - t0;
            // Weavero's own worker is not kept between two runs.
            this._wvSbWorkerEnd(complete ? "run done" : "run stopped");
            if (!P._wvDestroyed) {
                Zotero.debug("[Weavero] structure data: run (" + why + ") " + (complete ? "done" : "stopped") + ": " + st.built + " built, " + slowNow + " skipped past the time limit, " + st.done + " of " + st.queue + " looked at, in " + st.lastRunMs + " ms");
                this._wvSbCbFlush();
                this._wvSbMemoFlush().catch(() => {});
                const again = P._wvSbRerun;
                P._wvSbRerun = false;
                if (again) this._wvSbSchedule(1000, "again");
                else if (complete && this._wvSbOn()) this._wvSbSchedule(SB_AGAIN_MS, "periodic");
            }
        }
    }

    /** A PDF built: References looks again; Cited by reads it again (batched). */
    _wvSbBuilt(id: number) {
        const P: any = this;
        try { this._wvRefsLibRecheck(id); } catch (e) {}
        const ids: Set<number> = P._wvSbCbIds || (P._wvSbCbIds = new Set());
        ids.add(id);
        if (!P._wvSbCbT) P._wvSbCbT = wvTimeout(() => { P._wvSbCbT = null; const lp: any = wvLivePlugin(); if (lp === P) this._wvSbCbFlush(); }, SB_CB_EVERY_MS);
    }

    _wvSbCbFlush() {
        const P: any = this;
        wvClearTimeout(P._wvSbCbT); P._wvSbCbT = null;
        const ids: Set<number> | undefined = P._wvSbCbIds;
        if (!ids || !ids.size) return;
        const list = Array.from(ids);
        ids.clear();
        try { if (this._wvCbOn()) this._wvCbPass("structure data built", list).catch((e: any) => Zotero.debug("[Weavero] structure data: cited by err: " + e)); } catch (e) {}
    }

    // ---- the failure memo ---------------------------------------------------------------

    /** The memo: `failed`, the PDFs Zotero's worker could not read; `slow`, those
     *  not built within the time limit (SB_TUNE.limit) -- each with its file's
     *  stamp, left out of the runs until the file changes. */
    async _wvSbMemoLoad(): Promise<{ v: number; failed: Record<string, string>; slow: Record<string, string> }> {
        const P: any = this;
        if (P._wvSbMemo) return P._wvSbMemo;
        // A read across Remove Built Data (_wvSbCleanRun moves _wvSbCleanGen at its
        // start and its end) is never kept: the cleaning forgets the memo at its
        // start and removes its file only at step 4, and a count reading it in
        // between put the old failures back for the session (code review
        // 2026-12-04).
        const gen = P._wvSbCleanGen || 0;
        let doc: any = null;
        try {
            const r = await wvStoreRead(wvStorePath(SB_FILE));
            if (r.status === "ok" && r.doc && typeof r.doc === "object") doc = r.doc;
        } catch (e) {}
        const read = (o: unknown): Record<string, string> => {
            const out: Record<string, string> = {};
            if (o && typeof o === "object") {
                const r = o as Record<string, unknown>;
                for (const k of Object.keys(r)) { const v = r[k]; if (typeof v === "string") out[k] = v; }
            }
            return out;
        };
        const failed = read(doc && doc.failed), slow = read(doc && doc.slow);
        if (P._wvSbMemo) return P._wvSbMemo;
        const memo = { v: SB_V, failed, slow };
        if ((P._wvSbCleanGen || 0) === gen && !P._wvSbCleaning) P._wvSbMemo = memo;
        return memo;
    }

    _wvSbMemoDirty() {
        const P: any = this;
        P._wvSbMemoIsDirty = true;
        if (!P._wvSbMemoT) P._wvSbMemoT = wvTimeout(() => { P._wvSbMemoT = null; this._wvSbMemoFlush().catch(() => {}); }, SB_MEMO_FLUSH_MS);
    }

    async _wvSbMemoFlush(): Promise<void> {
        const P: any = this;
        wvClearTimeout(P._wvSbMemoT); P._wvSbMemoT = null;
        if (!P._wvSbMemoIsDirty || !P._wvSbMemo) return;
        P._wvSbMemoIsDirty = false;
        await wvStoreWrite(wvStorePath(SB_FILE), { v: SB_V, failed: P._wvSbMemo.failed, slow: P._wvSbMemo.slow || {} }, { pretty: null });
    }

    // ---- Settings -----------------------------------------------------------------------

    /** The status line's message for Settings, or null for none. */
    _wvSbStatusL10n(): { id: string; args?: any } | null {
        const P: any = this;
        if (!this._wvSbApi()) return null;
        if (this._wvSbZoteroBuilds()) return { id: "weavero-sdt-build-status-zotero" };
        const counting = P._wvSbCounting;
        if (counting) return { id: "weavero-sdt-build-status-counting", args: { done: counting.done, total: counting.total } };
        if (!this._wvSbPrefOn()) return null;
        if (this._wvSbPaused() && !P._wvSbRunning) return { id: "weavero-sdt-build-status-paused" };
        const st = this._wvSbSt();
        if (P._wvSbRunning && st.state === "scanning") return { id: "weavero-sdt-build-status-counting", args: { done: st.scanned, total: st.total } };
        if (P._wvSbRunning) {
            const eta = wvSbEta({ pdfs: st.built, pages: st.pagesBuilt, ms: st.msBuilt }, { pdfs: st.pdfsLeft, pages: st.pagesLeft });
            return { id: "weavero-sdt-build-status-run", args: { wait: st.wait || "none", done: st.done, total: st.queue, left: this._wvSbDurText(eta, eta) } };
        }
        // Done: up to date when nothing is left to build. "Done: every PDF has its
        // structure data but { $failed }" hid the PDFs left out for other reasons (MJT's
        // library, 4 Dec 2026: 47 without, 9 in the memo); those are in the counts now.
        if (st.state === "done") {
            const m: WvSbStats | null = P._wvSbTallyM || null;
            const left = m ? m.tally.todo : 0;
            return left > 0 ? { id: "weavero-sdt-build-status-later", args: { n: left } } : { id: "weavero-sdt-build-status-uptodate" };
        }
        return { id: "weavero-sdt-build-status-start" };
    }

    /** A cache found or built during a run: one more PDF with its structure data. */
    async _wvSbTallyHave(tally: WvSbTally, q: WvSbCand): Promise<void> {
        tally.have++; tally.todo--;
        try { const s = await IOUtils.stat(PathUtils.join(this._wvCbDir(q), SB_CACHE)); tally.haveBytes += Number(s.size) || 0; } catch (e) {}
    }

    /** Settings' "Your libraries" counts and what building the PDFs left would take:
     *  every PDF listed and its cache looked for (one stat each, a batch at a time), the
     *  memo and the skip list applied. A run's own tally is the live one; a count is
     *  kept SB_STATS_FRESH_MS; one at a time. Null when stopped meanwhile. Writes
     *  nothing. */
    _wvSbStats(force = false): Promise<WvSbStats | null> {
        const P = this;
        const kept: WvSbStats | null = P._wvSbTallyM || null;
        if (kept && (P._wvSbRunning || (!force && Date.now() - kept.at < SB_STATS_FRESH_MS))) return Promise.resolve(kept);
        if (P._wvSbStatting) return P._wvSbStatting;
        // A run's tally or a cleaning since this count started (_wvSbStatsDrop) makes
        // its figures old: they are never published. Without it a count still under
        // way put back the counts of before Remove Built Data, or overwrote the tally
        // of a short run ended meanwhile (code review 2026-12-04).
        const gen = P._wvSbStatGen || 0;
        const me: Promise<WvSbStats | null> = (async () => {
            P._wvSbStatProg = { done: 0, total: 0 };
            const cands = await this._wvSbList((done, total) => { if ((P._wvSbStatGen || 0) === gen) P._wvSbStatProg = { done, total }; });
            if (!cands || P._wvDestroyed) return null;
            const memo = await this._wvSbMemoLoad();
            const slow = memo.slow && typeof memo.slow === "object" ? memo.slow : {};
            const skip = this._wvSbSkipLibs();
            const queue = wvSbQueue(cands, Object.assign({}, memo.failed, slow), skip);
            const m: WvSbStats = { at: Date.now(), tally: wvSbTally(cands, memo.failed, slow, skip), est: wvSbEstimate(queue) };
            // No "a run is under way" test: a run that publishes its tally moves the
            // generation; one that never does (stopped while scanning, or still
            // in a PDF that Remove Built Data could not wait out) left "Your
            // Libraries" empty until a scroll (code review 2026-12-04).
            if ((P._wvSbStatGen || 0) !== gen || P._wvSbCleaning || P._wvDestroyed) return null;
            P._wvSbTallyM = m;
            return m;
        })();
        P._wvSbStatting = me;
        const done = () => { if (P._wvSbStatting === me) { P._wvSbStatting = null; P._wvSbStatProg = null; } };
        me.then(done, done);
        return me;
    }

    /** A count under way made old (a run's own tally, a cleaning): it publishes
     *  nothing, and the next _wvSbStats starts a new one. */
    _wvSbStatsDrop() {
        const P = this;
        P._wvSbStatGen = (P._wvSbStatGen || 0) + 1;
        P._wvSbStatting = null; P._wvSbStatProg = null;
    }

    /** The lines of "Your libraries" (Zotero's Index Statistics model: preferences.ftl
     *  fulltext-stats-*). On: every PDF in exactly one line -- with structure data,
     *  Zotero could not read, another reason (only when some), not built yet (only
     *  when some) -- and the disk its structure data takes. Off: the PDFs without
     *  structure data and what building them would take, for THIS library. Null when
     *  the option is not offered here; `counting` while the first count runs. */
    _wvSbStatsL10n(): { rows: WvSbRow[]; counting: { done: number; total: number } | null } | null {
        const P = this;
        if (!this._wvSbApi() || this._wvSbZoteroBuilds()) return null;
        const m: WvSbStats | null = P._wvSbTallyM || null;
        if (!m) return P._wvSbStatting ? { rows: [], counting: P._wvSbStatProg || { done: 0, total: 0 } } : null;
        const t = m.tally;
        const rows: WvSbRow[] = [{ key: "pdfs", id: "weavero-sdt-stats-pdfs", args: { n: t.pdfs } }];
        if (this._wvSbPrefOn()) {
            rows.push({ key: "built", id: "weavero-sdt-stats-built", args: { n: t.have } });
            rows.push({ key: "failed", id: "weavero-sdt-stats-failed", args: { n: t.failed } });
            const other = wvSbTallyOther(t);
            if (other > 0) rows.push({ key: "other", id: "weavero-sdt-stats-other", args: { n: other } });
            if (t.todo > 0) rows.push({ key: "todo", id: "weavero-sdt-stats-todo", args: { n: t.todo } });
            rows.push({ key: "disk", id: "weavero-sdt-stats-disk", args: { size: this._wvSbCleanSize(t.haveBytes) } });
        }
        else {
            rows.push({ key: "missing", id: "weavero-sdt-stats-missing", args: { n: t.pdfs - t.have } });
            if (m.est.pdfs > 0) {
                rows.push({ key: "time", id: "weavero-sdt-stats-time", args: { time: this._wvSbDurText(m.est.secLo, m.est.secHi) } });
                rows.push({ key: "space", id: "weavero-sdt-stats-space", args: { size: this._wvSbSizeText(m.est.diskLo, m.est.diskHi) } });
            }
        }
        return { rows, counting: null };
    }

    // ---- the Details window ---------------------------------------------------------------

    /** The Details window (Settings' Details…): the build's progress -- what is done,
     *  what is left, the PDF in hand, the time left, Pause / Resume -- and the PDFs
     *  Zotero could not read or that are not built for another reason, each a link to
     *  the item. One window; opened as Weavero opens its other windows, with the same
     *  window buttons as Zotero's Settings (`dialog=no`; design skill 3.7), on
     *  basicViewer as the Collections and Libraries Manager is (pane.ts
     *  _wvHidOpenManager). Closed by destroy(). */
    _wvSbDetailsOpen(from?: WvSbWin): WvSbWin | null {
        const P = this;
        try {
            const existing: WvSbWin | null = P._wvSbDetWin || null;
            if (existing && !existing.closed) { try { existing.focus(); } catch (e) {} return existing; }
            const arg: { uri: string; options: object; wrappedJSObject?: object } = { uri: "about:blank", options: {} };
            arg.wrappedJSObject = arg;
            const w: WvSbWin | null = Services.ww.openWindow(null, "chrome://zotero/content/standalone/basicViewer.xhtml", "",
                "chrome,dialog=no,resizable,centerscreen,width=600,height=560", arg);
            if (!w) return null;
            P._wvSbDetWin = w;
            // Ours runs before basicViewer's own load handler; the unload hook goes in only
            // then (registered at once, it hears the initial about:blank's unload).
            w.addEventListener("load", () => {
                try { this._wvSbDetailsBuild(w, from); } catch (e) { Zotero.debug("[Weavero] structure data: details build err: " + wvPrErrText(e)); }
                const doc0 = w.document;
                const onUnload = (e: WvSbEvent) => {
                    if (e && e.target && e.target !== doc0) return;
                    try { w.removeEventListener("unload", onUnload); } catch (e2) {}
                    try { w.clearInterval(w._wvSbDetIv); } catch (e2) {}
                    if (P._wvSbDetWin === w) P._wvSbDetWin = null;
                };
                w.addEventListener("unload", onUnload);
            }, { once: true });
            return w;
        } catch (e) { Zotero.debug("[Weavero] structure data: details open err: " + wvPrErrText(e)); return null; }
    }

    /** Fills a freshly loaded basicViewer window with the Details. */
    _wvSbDetailsBuild(w: WvSbWin, from?: WvSbWin) {
        const doc = w.document;
        doc.title = wvStr("weavero-sdt-det-title");
        // The viewer's title follows its browser (about:blank): ours once more after it.
        w.setTimeout(() => { try { doc.title = wvStr("weavero-sdt-det-title"); } catch (e) {} }, 400);
        // Its size is not the Plugins Manager's (basicViewer persists per document URL).
        try { doc.documentElement.removeAttribute("persist"); } catch (e) {}
        try { doc.documentElement.style.minWidth = "420px"; doc.documentElement.style.minHeight = "320px"; } catch (e) {}
        try { const tb = doc.getElementById("navigator-toolbox"); if (tb) tb.style.display = "none"; } catch (e) {}
        wvViewerBrowserAway(w);
        const W = 600, H = 560;
        const fit = () => {
            try {
                if (w.closed) return;
                w.resizeTo(W, H);
                const o = from && !from.closed ? from : null;
                if (!o) return;
                const s = o.screen;
                let x = o.screenX + Math.round((o.outerWidth - W) / 2), y = o.screenY + Math.round((o.outerHeight - H) / 2);
                if (s) { x = Math.max(s.availLeft, Math.min(x, s.availLeft + s.availWidth - W)); y = Math.max(s.availTop, Math.min(y, s.availTop + s.availHeight - H)); }
                w.moveTo(x, y);
            } catch (e) {}
        };
        fit();
        w.setTimeout(fit, 0);
        // The same type and colours as the Settings pane: Zotero's text colour, 13 px
        // descriptions, 14 px / 600 headings (Zotero's Settings h2: zotero.css,
        // preferences.css); the lists scroll, the rest stays.
        const css = [
            "#main-window { background: var(--material-background, #fff); color: var(--fill-primary); }",
            ".wv-sbd { display: flex; flex-direction: column; gap: 4px; padding: 12px 16px 14px; flex: 1 1 0px; min-height: 0; box-sizing: border-box; font: message-box; font-size: 13px; overflow-y: auto; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }",
            ".wv-sbd h2 { font-size: 14px; font-weight: 600; margin: 12px 0 4px; }",
            ".wv-sbd h2:first-child { margin-top: 0; }",
            ".wv-sbd p { margin: 0 0 2px; user-select: text; }",
            ".wv-sbd h2[hidden], .wv-sbd p[hidden], .wv-sbd progress[hidden], .wv-sbd ul[hidden] { display: none; }",
            // Option off: no Progress section, the counts come first.
            "#wv-sbd-prog-h[hidden] ~ #wv-sbd-st-h { margin-top: 0; }",
            ".wv-sbd progress { width: 100%; margin: 4px 0 6px; }",
            ".wv-sbd-btns { display: flex; gap: 6px; margin: 6px 0 2px; }",
            ".wv-sbd-btns[hidden] { display: none; }",
            ".wv-sbd ul { list-style: none; margin: 0; padding: 0; }",
            ".wv-sbd li { margin: 0 0 3px; user-select: text; }",
            // LinkText, as Zotero's own links (scss/components/_textLink.scss): it turns light
            // in the dark theme, where --accent-blue stays #4072e5, hard to read on the dark
            // background (MJT 2026-12-20 16:42, "This blue on dark black background is
            // difficult to read").
            ".wv-sbd-item { color: LinkText; cursor: pointer; }",
            ".wv-sbd-item:hover { text-decoration: underline; }",
            ".wv-sbd-why { color: var(--fill-secondary); }",
        ].join("\n");
        const stl = wvHtmlEl(doc, "style"); stl.id = "wv-sbd-style"; stl.textContent = css;
        doc.documentElement.appendChild(stl);
        const root = wvHtmlEl(doc, "div", "wv-sbd");
        root.id = "wv-sbd";
        const h = (k: string) => { const e = wvHtmlEl(doc, "h2", "", wvStr(k)); root.appendChild(e); return e; };
        const p = (id: string) => { const e = wvHtmlEl(doc, "p"); e.id = id; root.appendChild(e); return e; };
        h("weavero-sdt-det-progress").id = "wv-sbd-prog-h";
        p("wv-sbd-status");
        const bar = wvHtmlEl(doc, "progress"); bar.id = "wv-sbd-bar"; bar.max = 1; bar.value = 0; root.appendChild(bar);
        p("wv-sbd-run"); p("wv-sbd-current"); p("wv-sbd-left");
        const btns = wvHtmlEl(doc, "div", "wv-sbd-btns"); btns.id = "wv-sbd-btns";
        const pause = wvHtmlEl(doc, "button"); pause.id = "wv-sbd-pause"; pause.type = "button";
        btns.appendChild(pause);
        root.appendChild(btns);
        h("weavero-sdt-stats-title").id = "wv-sbd-st-h";
        for (const k of ["pdfs", "built", "failed", "other", "todo", "disk"]) p("wv-sbd-st-" + k);
        h("weavero-sdt-det-failed-title");
        const failedUl = wvHtmlEl(doc, "ul"); failedUl.id = "wv-sbd-failed"; root.appendChild(failedUl);
        h("weavero-sdt-det-other-title");
        const otherUl = wvHtmlEl(doc, "ul"); otherUl.id = "wv-sbd-other"; root.appendChild(otherUl);
        doc.documentElement.appendChild(root);
        pause.addEventListener("click", () => {
            const lp = wvLivePlugin() as WvSbLive | null;
            if (lp) lp._wvSbSetPaused(!lp._wvSbPaused());
            try { if (lp) lp._wvSbDetailsSync(w); } catch (e) {}
        });
        w.addEventListener("keydown", (e: WvSbEvent) => { if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) { try { w.close(); } catch (e2) {} } });
        // A click on a PDF's line shows it in the library (the most recently used main
        // window, as Zotero's own Show in Library from a reader window does).
        root.addEventListener("click", (e: WvSbEvent) => {
            const tg = e.target as { closest?: (sel: string) => { getAttribute(n: string): string | null } | null } | null;
            const t = tg && tg.closest ? tg.closest(".wv-sbd-item") : null;
            const id = t ? Number(t.getAttribute("data-wv-item")) : 0;
            if (!id) return;
            try {
                const zp = Zotero.getActiveZoteroPane();
                if (zp) { zp.selectItem(id); const mw = zp.document && zp.document.defaultView; if (mw) mw.focus(); }
            } catch (er) { Zotero.debug("[Weavero] structure data: details show err: " + wvPrErrText(er)); }
        });
        this._wvSbDetailsSync(w);
        // Counted when the window opens unless a run or a fresh count has the tally.
        this._wvSbStats().then(() => { try { const lp = wvLivePlugin() as WvSbLive | null; if (lp && !w.closed) lp._wvSbDetailsSync(w); } catch (e) {} }, () => {});
        w._wvSbDetIv = w.setInterval(() => { try { const lp = wvLivePlugin() as WvSbLive | null; if (lp && !w.closed) lp._wvSbDetailsSync(w); } catch (e) {} }, 1000);
        w._wvSbDetReady = true;
    }

    /** One line of a Details list: the PDF's parent title (else its own), a link to it,
     *  and why, muted. */
    _wvSbDetailsLine(doc: WvSbDoc, c: WvSbCand, why: WvSbWhy | ""): WvSbNode {
        const li = wvHtmlEl(doc, "li");
        let title = c.lib + "/" + c.key;
        try {
            const it = Zotero.Items.getByLibraryAndKey(c.lib, c.key);
            if (it) { const par = it.parentItem; title = (par ? par.getDisplayTitle() : it.getDisplayTitle()) || title; }
        } catch (e) {}
        const a = wvHtmlEl(doc, "span", "wv-sbd-item", title);
        a.setAttribute("data-wv-item", String(c.id));
        a.setAttribute("title", wvStr("weavero-sdt-det-show"));
        li.appendChild(a);
        // The separator and the order are the translation's (one message, src-ts-windows.md
        // Fluent; code review 2026-12-04: zh-CN writes ——).
        if (why) li.appendChild(wvHtmlEl(doc, "span", "wv-sbd-why", wvStr("weavero-sdt-det-why-after", { why: wvStr("weavero-sdt-det-why", { why, min: Math.round(this._wvSbTune().limit / 60000) }) })));
        return li;
    }

    /** The Details window shows the state now (every second while it is open). */
    _wvSbDetailsSync(w: WvSbWin | null) {
        const P = this;
        const doc = w && !w.closed ? w.document : null;
        if (!w || !doc || !doc.getElementById("wv-sbd")) return;
        const $ = (id: string): WvSbNode => doc.getElementById(id);
        const say = (el: WvSbNode, text: string | null) => {
            if (!el) return;
            if (text == null) { wvSetBoolAttr(el, "hidden", true); return; }
            if (el.textContent !== text) el.textContent = text;
            wvSetBoolAttr(el, "hidden", false);
        };
        const on = this._wvSbPrefOn();
        // The Progress section only while the option is on (MJT 2026-12-04, "Hide the
        // Progress section"): off, the window shows the counts and the lists alone.
        wvSetBoolAttr($("wv-sbd-prog-h"), "hidden", !on);
        const s = this._wvSbStatusL10n();
        say($("wv-sbd-status"), on ? (s ? wvStr(s.id, s.args) : wvStr("weavero-sdt-det-off")) : null);
        const st = this._wvSbSt();
        const running = on && !!P._wvSbRunning && st.state !== "scanning";
        const bar = $("wv-sbd-bar");
        wvSetBoolAttr(bar, "hidden", !running || !(st.queue > 0));
        if (running && st.queue > 0) { bar.max = st.queue; bar.value = Math.min(st.done, st.queue); }
        say($("wv-sbd-run"), running ? wvStr("weavero-sdt-det-run", { done: st.done, total: st.queue, built: st.built }) : null);
        let cur: string | null = null;
        if (running && st.current) {
            try {
                const it = Zotero.Items.get(st.current);
                const par = it && it.parentItem;
                cur = it ? wvStr("weavero-sdt-det-current", { title: (par ? par.getDisplayTitle() : it.getDisplayTitle()) || String(st.current) }) : null;
            } catch (e) {}
        }
        say($("wv-sbd-current"), cur);
        let left: string | null = null;
        if (running && st.pdfsLeft > 0) {
            const eta = wvSbEta({ pdfs: st.built, pages: st.pagesBuilt, ms: st.msBuilt }, { pdfs: st.pdfsLeft, pages: st.pagesLeft });
            left = wvStr("weavero-sdt-det-left", { left: this._wvSbDurText(eta, eta) });
        }
        say($("wv-sbd-left"), left);
        const pause = $("wv-sbd-pause");
        wvSetBoolAttr($("wv-sbd-btns"), "hidden", !on || this._wvSbZoteroBuilds());
        const pl = wvStr(this._wvSbPaused() ? "weavero-sdt-build-resume" : "weavero-sdt-build-pause");
        if (pause && pause.textContent !== pl) pause.textContent = pl;
        // The counts: always the "on" breakdown here (every PDF in one line).
        const m: WvSbStats | null = P._wvSbTallyM || null;
        const t = m ? m.tally : null;
        const row = (k: string, id: string, args: Record<string, unknown> | null) => say($("wv-sbd-st-" + k), t && args ? wvStr(id, args) : null);
        const other = t ? wvSbTallyOther(t) : 0;
        row("pdfs", "weavero-sdt-stats-pdfs", t ? { n: t.pdfs } : null);
        row("built", "weavero-sdt-stats-built", t ? { n: t.have } : null);
        row("failed", "weavero-sdt-stats-failed", t ? { n: t.failed } : null);
        row("other", "weavero-sdt-stats-other", t && other > 0 ? { n: other } : null);
        row("todo", "weavero-sdt-stats-todo", t && t.todo > 0 ? { n: t.todo } : null);
        row("disk", "weavero-sdt-stats-disk", t ? { size: this._wvSbCleanSize(t.haveBytes) } : null);
        if (!t && P._wvSbStatting) {
            const pr = P._wvSbStatProg || { done: 0, total: 0 };
            say($("wv-sbd-st-pdfs"), wvStr("weavero-sdt-build-status-counting", { done: pr.done, total: pr.total }));
        }
        // The lists, rebuilt only when what they hold changed.
        const sig = t ? t.failedList.length + "|" + t.otherList.length + "|" + (m as WvSbStats).at : "";
        if (w._wvSbDetSig === sig) return;
        w._wvSbDetSig = sig;
        const fill = (ul: WvSbNode, items: Array<{ c: WvSbCand; why: WvSbWhy | "" }>) => {
            while (ul.firstChild) ul.firstChild.remove();
            if (!t) return;
            if (!items.length) { ul.appendChild(wvHtmlEl(doc, "li", "wv-sbd-why", wvStr("weavero-sdt-det-none"))); return; }
            for (const x of items.slice(0, SB_DET_LIST_MAX)) ul.appendChild(this._wvSbDetailsLine(doc, x.c, x.why));
            if (items.length > SB_DET_LIST_MAX) ul.appendChild(wvHtmlEl(doc, "li", "wv-sbd-why", wvStr("weavero-sdt-det-more", { n: items.length - SB_DET_LIST_MAX })));
        };
        fill($("wv-sbd-failed"), t ? t.failedList.map((c) => ({ c, why: "" as const })) : []);
        fill($("wv-sbd-other"), t ? t.otherList : []);
    }

    _wvSbDetailsClose() {
        const P = this;
        const w: WvSbWin | null = P._wvSbDetWin || null;
        P._wvSbDetWin = null;
        try { if (w && !w.closed) { w.clearInterval(w._wvSbDetIv); w.close(); } } catch (e) {}
    }

    /** Pause / Resume. */
    _wvSbSetPaused(paused: boolean) {
        try { Zotero.Prefs.set("weavero." + WV_SB_PAUSE_PREF, !!paused); } catch (e) {}
    }

    /** Stop: the option off (Settings' checkbox follows it). */
    _wvSbTurnOff() {
        try { Zotero.Prefs.set("weavero." + WV_SB_PREF, false); } catch (e) {}
    }

    // ---- Remove Built Data --------------------------------------------------------------

    /** The stores of SB_CLEAN_STORES that lib/backup.ts classifies "cache" (a folder:
     *  its content, and a backup's walk skips it whole), with their paths: the only
     *  stores the cleaning may remove. */
    _wvSbCleanStores(): Array<{ rel: string; dir: boolean; cb: boolean; path: string }> {
        const out: Array<{ rel: string; dir: boolean; cb: boolean; path: string }> = [];
        for (const s of SB_CLEAN_STORES) {
            const cache = s.dir ? wvBkSkipDir(s.rel) && wvBkClassify(s.rel + "/x.json") === "cache" : wvBkClassify(s.rel) === "cache";
            if (!cache) { Zotero.debug("[Weavero] built data: " + s.rel + " is no cache in lib/backup.ts, left alone"); continue; }
            out.push({ rel: s.rel, dir: s.dir, cb: !!s.cb, path: PathUtils.join(wvStoreDir(), s.rel) });
        }
        return out;
    }

    /** Where Zotero may keep a structure-data pack: beside every attachment with a
     *  file of its own -- a PDF, an EPUB, a snapshot, a linked file too (sdt.js
     *  _getProcessorType; _getCachePath: the attachment's storage folder) -- of the
     *  user's libraries, the trash included (rebuilt like the others). Never in the
     *  libraries of the groups the hidden skip list names, nor in a folder whose key
     *  one of their items has: storage/<key> does not name its library
     *  (attachments.js getStorageDirectoryByLibraryAndKey). */
    async _wvSbCleanList(): Promise<WvSbPack[]> {
        const skip = this._wvSbSkipLibs();
        const rows: Array<{ id: number; lib: number; key: string }> = [];
        await Zotero.DB.queryAsync(
            "SELECT a.itemID, i.libraryID, i.key FROM itemAttachments a JOIN items i ON i.itemID = a.itemID"
            + " WHERE a.linkMode != ? AND i.libraryID IN (SELECT libraryID FROM libraries WHERE type IN ('user', 'group'))",
            [Zotero.Attachments.LINK_MODE_LINKED_URL],
            { onRow: (row: any) => { rows.push({ id: row.getResultByIndex(0), lib: row.getResultByIndex(1), key: String(row.getResultByIndex(2)) }); } });
        const held = new Set<string>();
        for (const r of rows) if (skip.has(r.lib)) held.add(r.key);
        const out: WvSbPack[] = [];
        for (const r of rows) {
            if (skip.has(r.lib) || held.has(r.key)) continue;
            let dir = "";
            try { dir = Zotero.Attachments.getStorageDirectoryByLibraryAndKey(r.lib, r.key).path; } catch (e) { continue; }
            out.push({ id: r.id, lib: r.lib, key: r.key, path: PathUtils.join(dir, SB_CACHE) });
        }
        return out;
    }

    /** Every file of folder `dir` (none when it is not there), with its size, and its
     *  folders, the deepest first. A batch of stats at a time, a yield between two. */
    async _wvSbCleanWalk(dir: string): Promise<{ files: Array<{ path: string; size: number }>; dirs: string[] }> {
        const P: any = this;
        const files: Array<{ path: string; size: number }> = [];
        const dirs: string[] = [];
        const todo = [dir];
        while (todo.length && !P._wvDestroyed) {
            const d = todo.shift() as string;
            let kids: string[] = [];
            try { kids = await IOUtils.getChildren(d); } catch (e) { continue; }
            dirs.push(d);
            for (let i = 0; i < kids.length; i += SB_CLEAN_BATCH) {
                const sts = await Promise.all(kids.slice(i, i + SB_CLEAN_BATCH).map(async (k) => {
                    try { return { k, st: await IOUtils.stat(k) }; } catch (e) { return { k, st: null as any }; }
                }));
                for (const { k, st } of sts) {
                    if (!st) continue;
                    if (st.type === "directory") todo.push(k);
                    else files.push({ path: k, size: Number(st.size) || 0 });
                }
                await wvSleep(0);
            }
        }
        // Breadth first: a folder comes after its parent, so reversed, before it.
        return { files, dirs: dirs.reverse() };
    }

    /** A store's files (a folder's whole tree, or the file itself and its unreadable copies, `<file>.corrupt-<time>`). */
    async _wvSbCleanStoreFiles(s: { dir: boolean; path: string }): Promise<{ files: Array<{ path: string; size: number }>; dirs: string[] }> {
        if (s.dir) return this._wvSbCleanWalk(s.path);
        const name = PathUtils.filename(s.path), files: Array<{ path: string; size: number }> = [];
        let near: string[] = [];
        try { near = await IOUtils.getChildren(PathUtils.parent(s.path) as string); } catch (e) {}   // ignored: no folder, no file
        for (const p of near) {
            const n = PathUtils.filename(p), a = wvAsideOf(n);
            if (n !== name && !(a && a.name === name)) continue;
            try { const st = await IOUtils.stat(p); if (st.type !== "directory") files.push({ path: p, size: Number(st.size) || 0 }); } catch (e) {}   // ignored: gone since the listing
        }
        return { files, dirs: [] };
    }

    /** What the built data takes now: the packs (count, bytes) and the stores' files,
     *  stat-ed a batch at a time. One measure at a time, the answer kept
     *  SB_MEASURE_FRESH_MS; `force`: one started after this call. A measure a
     *  cleaning overtook is answered but not kept. Null when stopped meanwhile. */
    _wvSbCleanMeasure(force = false): Promise<WvSbMeasure | null> {
        const P: any = this;
        const kept: WvSbMeasure | null = P._wvSbCleanM || null;
        if (!force && kept && Date.now() - kept.at < SB_MEASURE_FRESH_MS) return Promise.resolve(kept);
        if (P._wvSbMeasuring) {
            if (!force) return P._wvSbMeasuring;
            const again = () => this._wvSbCleanMeasure(true);
            return P._wvSbMeasuring.then(again, again);
        }
        const gen = P._wvSbCleanGen || 0;
        const me: Promise<WvSbMeasure | null> = (async () => {
            const list = await this._wvSbCleanList();
            let packs = 0, packBytes = 0;
            for (let i = 0; i < list.length; i += SB_CLEAN_BATCH) {
                if (P._wvDestroyed) return null;
                const sts = await Promise.all(list.slice(i, i + SB_CLEAN_BATCH).map(async (c) => { try { return await IOUtils.stat(c.path); } catch (e) { return null; } }));
                for (const st of sts) if (st && st.type === "regular") { packs++; packBytes += Number(st.size) || 0; }
                await wvSleep(0);
            }
            let storeFiles = 0, storeBytes = 0, index = false;
            for (const s of this._wvSbCleanStores()) {
                const f = await this._wvSbCleanStoreFiles(s);
                storeFiles += f.files.length;
                for (const x of f.files) storeBytes += x.size;
                // The Cited by folder's files only: the document layer's (outlines
                // computed, Cited by never run) made Settings name "the Cited by
                // index" too (code review 2026-12-02, citedby-11).
                if (s.cb && f.files.length) index = true;
            }
            if (P._wvDestroyed) return null;
            const m: WvSbMeasure = { packs, packBytes, storeFiles, storeBytes, bytes: packBytes + storeBytes, index, at: Date.now() };
            if ((P._wvSbCleanGen || 0) === gen && !P._wvSbCleaning) P._wvSbCleanM = m;
            return m;
        })();
        P._wvSbMeasuring = me;
        const done = () => { if (P._wvSbMeasuring === me) P._wvSbMeasuring = null; };
        me.then(done, done);
        return me;
    }

    /** One file the cleaning removes (a pack, a store's file); the suite stubs it to
     *  stand for a file another program holds. */
    async _wvSbCleanRemove(path: string): Promise<void> {
        await IOUtils.remove(path, { ignoreAbsent: true });
    }

    /** Remove Built Data, in this order:
     *   1. the build off, its PDF in hand ended -- the run awaits that PDF's write, so
     *      no pack of Weavero's comes once it has ended (bounded: Zotero's own ensure,
     *      the fallback, cannot be cut) -- its memo and hand-offs forgotten;
     *   2. the Cited by index in memory reset, its pass running ended without a write,
     *      every load held until the files are gone (cited-by.ts _wvCbReset);
     *   3. every pack of _wvSbCleanList, a batch at a time, a yield between two (and
     *      Weavero's own temporary file beside it, a write cut short);
     *   4. the stores of _wvSbCleanStores, once their pending writes have landed
     *      (lib/store.ts), a file at a time, then their emptied folders;
     *   5. References' lists in memory (refs.ts _wvRefsDropCaches), the document
     *      layer's computations in flight (doc-layer.ts _wvDlReset, also at step
     *      2), the build's counters; Cited by builds its index again when on.
     *  A file that cannot be removed (another program holds it, on Windows) is
     *  counted and skipped. One cleaning at a time; nothing written to any library. */
    _wvSbCleanRun(): Promise<WvSbCleanReport> {
        const P: any = this;
        if (P._wvSbCleaning) return P._wvSbCleaning;
        const me: Promise<WvSbCleanReport> = (async () => {
            const rep: WvSbCleanReport = { packs: 0, packBytes: 0, storeFiles: 0, storeBytes: 0, bytes: 0, failed: 0, at: 0 };
            const t0 = Date.now();
            P._wvSbCleanGen = (P._wvSbCleanGen || 0) + 1;
            P._wvSbCleanM = null;
            P._wvSbCleanProg = { done: 0, total: 0 };
            let release: () => void = () => {};
            const failed = (path: string, e: any) => { rep.failed++; Zotero.debug("[Weavero] built data: could not remove " + path + ": " + e); };
            try {
                this._wvSbTurnOff();
                wvClearTimeout(P._wvSbT); P._wvSbT = null;
                this._wvSbWakeAll();
                this._wvSbWorkerEnd("built data removed");
                for (const t = Date.now(); P._wvSbRunning && Date.now() - t < SB_CLEAN_WAIT_RUN_MS;) { this._wvSbWakeAll(); await wvSleep(50); }
                if (P._wvSbRunning) Zotero.debug("[Weavero] built data: the build still holds a PDF, its pack may come back");
                wvClearTimeout(P._wvSbMemoT); P._wvSbMemoT = null;
                wvClearTimeout(P._wvSbCbT); P._wvSbCbT = null;
                P._wvSbMemo = null; P._wvSbMemoIsDirty = false; P._wvSbCbIds = null; P._wvSbLastCount = null;
                // Settings' counts: every pack is going; a count under way read some
                // of them and is dropped; counted again when the cleaning ends.
                P._wvSbTallyM = null;
                this._wvSbStatsDrop();
                try { if (typeof this._wvCbReset === "function") release = await this._wvCbReset(); }
                catch (e) { Zotero.debug("[Weavero] built data: cited by reset err: " + e); }
                // The document layer: a computation in flight writes nothing now.
                try { this._wvDlReset(); } catch (e) {}
                const list = await this._wvSbCleanList();
                P._wvSbCleanProg = { done: 0, total: list.length };
                for (let i = 0; i < list.length && !P._wvDestroyed; i += SB_CLEAN_BATCH) {
                    await Promise.all(list.slice(i, i + SB_CLEAN_BATCH).map(async (c) => {
                        let st: any = null;
                        try { st = await IOUtils.stat(c.path); } catch (e) { st = null; }
                        if (st && st.type === "regular") {
                            try { await this._wvSbCleanRemove(c.path); rep.packs++; rep.packBytes += Number(st.size) || 0; }
                            catch (e) { failed(c.path, e); }
                        }
                        try { await IOUtils.remove(c.path + SB_TMP, { ignoreAbsent: true }); } catch (e) {}
                    }));
                    P._wvSbCleanProg = { done: Math.min(i + SB_CLEAN_BATCH, list.length), total: list.length };
                    await wvSleep(0);
                }
                // A restore or an update backup in progress first (modules/backups.ts).
                try { await wvStoreGate(); } catch (e) {}
                for (const s of this._wvSbCleanStores()) {
                    if (P._wvDestroyed) break;
                    if (s.dir) await wvStoreSettled(s.path);
                    else await wvStoreChain(s.path);
                    const f = await this._wvSbCleanStoreFiles(s);
                    for (let i = 0; i < f.files.length; i += SB_CLEAN_BATCH) {
                        await Promise.all(f.files.slice(i, i + SB_CLEAN_BATCH).map(async (x) => {
                            try { await this._wvSbCleanRemove(x.path); rep.storeFiles++; rep.storeBytes += x.size; }
                            catch (e) { failed(x.path, e); }
                        }));
                        await wvSleep(0);
                    }
                    // Emptied, the deepest first; one still holding a file stays.
                    for (const d of f.dirs) { try { await IOUtils.remove(d, { ignoreAbsent: true }); } catch (e) {} }
                }
                try { this._wvRefsDropCaches(); } catch (e) { Zotero.debug("[Weavero] built data: references caches err: " + e); }
                // ...nor one started during the cleaning.
                try { this._wvDlReset(); } catch (e) {}
                P._wvSbStO = null; P._wvSbSeen = null;
            }
            finally {
                release();
                P._wvSbCleanProg = null;
                P._wvSbCleanGen = (P._wvSbCleanGen || 0) + 1;
                // A count started during the cleaning (Settings scrolled) read packs
                // being removed.
                P._wvSbTallyM = null;
                this._wvSbStatsDrop();
            }
            rep.bytes = rep.packBytes + rep.storeBytes;
            rep.at = Date.now();
            P._wvSbCleanLast = rep;
            Zotero.debug("[Weavero] built data removed: " + rep.packs + " packs (" + rep.packBytes + " bytes), " + rep.storeFiles + " files of Weavero's caches ("
                + rep.storeBytes + " bytes), " + rep.failed + " that could not be removed, in " + (Date.now() - t0) + " ms");
            if (!P._wvDestroyed) {
                try { if (this._wvCbOn()) { this._wvCbWireNotifier(); this._wvCbSchedule(SB_CLEAN_CB_DELAY_MS, "built data removed"); } } catch (e) {}
                try { this._wvCbSecRefreshAll(); } catch (e) {}
            }
            return rep;
        })();
        P._wvSbCleaning = me;
        // Settings' line measures again, and "Your Libraries" counts again: Settings
        // counts when the block comes into view, and the block stays in view through
        // the cleaning -- the heading and every count line were gone until a scroll
        // (code review 2026-12-04).
        const done = () => {
            if (P._wvSbCleaning === me) P._wvSbCleaning = null;
            if (!P._wvDestroyed) {
                this._wvSbCleanMeasure(true).catch(() => {});
                this._wvSbStats(true).catch(() => {});
                // The option on again during the cleaning (by a route other than
                // Settings' checkbox, which is disabled then): its run waited for this.
                try { if (this._wvSbOn() && !this._wvSbPaused()) this._wvSbSchedule(SB_ON_DELAY_MS, "after removal"); } catch (e) {}
            }
        };
        me.then(done, done);
        return me;
    }

    /** A size in Settings' words ("0 MB" for nothing; the warning's rounding else). */
    _wvSbCleanSize(bytes: number): string {
        if (!(bytes > 0)) return wvStr("weavero-sdt-build-size-one", { n: 0, unit: "MB" });
        return this._wvSbSizeText(bytes, bytes);
    }

    /** The confirmation's title, text and button, from the measure `m`. */
    _wvSbCleanText(m: WvSbMeasure): { title: string; body: string; ok: string; guide: string } {
        const body = [
            wvStr("weavero-sdt-clean-warn-intro", { size: this._wvSbCleanSize(m.bytes), count: m.packs }),
            "• " + wvStr("weavero-sdt-clean-warn-back"),
            "• " + wvStr("weavero-sdt-clean-warn-off"),
            "• " + wvStr("weavero-sdt-clean-warn-kept"),
        ].join("\n\n");
        return { title: wvStr("weavero-sdt-clean-warn-title"), body, ok: wvStr("weavero-sdt-clean-warn-ok"), guide: WV_SB_GUIDE + "#dialog-sdt-clean" };
    }

    /** Settings' button: the measure (the one just made, else a new one), the
     *  confirmation (Zotero's own dialog, Cancel the default), then the cleaning. Its
     *  report; null with nothing to remove or on Cancel. */
    async _wvSbCleanAsk(win: any): Promise<WvSbCleanReport | null> {
        const P: any = this;
        // Not while Settings' Build counts or warns (its button is disabled then).
        if (P._wvSbCleaning || P._wvSbCleanAsking || P._wvSbAsking) return null;
        P._wvSbCleanAsking = true;
        try {
            const m = await this._wvSbCleanMeasure();
            if (!m || !m.bytes || P._wvDestroyed) return null;
            const ok = await this._wvSbPrompt(win, this._wvSbCleanText(m));
            if (!ok || P._wvDestroyed) return null;
        }
        finally { P._wvSbCleanAsking = false; }
        return this._wvSbCleanRun();
    }

    /** Settings' line (measuring, the measure, the cleaning's progress), the last
     *  cleaning's report, and the button's state. */
    _wvSbCleanL10n(): { line: { id: string; args?: any } | null; result: { id: string; args?: any } | null; busy: boolean; empty: boolean } {
        const P: any = this;
        const m: WvSbMeasure | null = P._wvSbCleanM || null;
        const prog = P._wvSbCleanProg;
        let line: { id: string; args?: any } | null = null;
        if (P._wvSbCleaning) line = { id: "weavero-sdt-clean-running", args: { done: prog ? prog.done : 0, total: prog ? prog.total : 0 } };
        else if (!m && P._wvSbMeasuring) line = { id: "weavero-sdt-clean-measuring" };
        else if (m && m.bytes > 0) line = { id: "weavero-sdt-clean-size", args: { size: this._wvSbCleanSize(m.bytes), count: m.packs, index: m.index ? "yes" : "no" } };
        const last: WvSbCleanReport | null = P._wvSbCleanLast || null;
        let result: { id: string; args?: any } | null = null;
        if (last && !P._wvSbCleaning && Date.now() - last.at < SB_CLEAN_REPORT_MS) {
            result = { id: last.failed ? "weavero-sdt-clean-done-failed" : "weavero-sdt-clean-done", args: { size: this._wvSbCleanSize(last.bytes), count: last.packs, failed: last.failed } };
        }
        // Busy too while Settings' Build counts or warns (_wvSbAskOn): a cleaning then
        // would make that count wrong (pre-merge round 3, 2026-12-04).
        return { line, result, busy: !!(P._wvSbCleaning || P._wvSbCleanAsking || P._wvSbAsking || (!m && P._wvSbMeasuring)), empty: !!m && !(m.bytes > 0) };
    }

    // ---- lifecycle ------------------------------------------------------------------------

    _wvSbInit() {
        this._wvSbWirePrefWatch();
        this._wvSbWireObs();
        if (this._wvSbOn() && !this._wvSbPaused()) this._wvSbSchedule(SB_START_DELAY_MS, "start");
    }

    _wvSbWirePrefWatch() {
        const P: any = this;
        try {
            const g: any = Zotero;
            const tag = P._wvWireTag();
            if (g._wvSbPrefObs) {
                if (g._wvSbPrefObsVer === tag) return;
                for (const s of g._wvSbPrefObs) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
                delete g._wvSbPrefObs;
            }
            g._wvSbPrefObsVer = tag;
            g._wvSbPrefObs = SB_PREFS.map((k) => Zotero.Prefs.registerObserver("weavero." + k, () => {
                try {
                    const lp: any = wvLivePlugin();
                    if (!lp || lp._wvWireTag() !== tag) return;
                    lp._wvSbApply();
                } catch (e) {}
            }));
        } catch (e) { Zotero.debug("[Weavero] structure data: pref watch err: " + e); }
    }

    _wvSbUnwirePrefWatch() {
        try {
            const g: any = Zotero;
            for (const s of g._wvSbPrefObs || []) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
            delete g._wvSbPrefObs;
            delete g._wvSbPrefObsVer;
        } catch (e) {}
    }

    /** Memory pressure: the run waits a while; quit: it stops. */
    _wvSbWireObs() {
        const P: any = this;
        if (P._wvSbObs) return;
        const obs = {
            observe: (_s: any, topic: string) => {
                if (wvLivePlugin() !== P) return;
                if (topic === "memory-pressure") { P._wvSbPressureAt = Date.now(); }
                else { P._wvSbQuit = true; this._wvSbWakeAll(); this._wvSbWorkerEnd("quit"); }
            },
        };
        try {
            Services.obs.addObserver(obs, "memory-pressure");
            Services.obs.addObserver(obs, "quit-application-granted");
            P._wvSbObs = obs;
        } catch (e) {}
    }

    _wvSbUnwireObs() {
        const P: any = this;
        const obs = P._wvSbObs;
        P._wvSbObs = null;
        if (!obs) return;
        for (const t of ["memory-pressure", "quit-application-granted"]) { try { Services.obs.removeObserver(obs, t); } catch (e) {} }
    }

    /** A setting changed: start (soon) or stop. */
    _wvSbApply() {
        const P: any = this;
        wvClearTimeout(P._wvSbPrefT);
        P._wvSbPrefT = wvTimeout(() => {
            P._wvSbPrefT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            if (this._wvSbOn() && !this._wvSbPaused()) this._wvSbSchedule(SB_ON_DELAY_MS, "setting on");
            else {
                wvClearTimeout(P._wvSbT); P._wvSbT = null;
                // A running run stops at its next turn; a wait ends now; Weavero's
                // worker ends now too, the PDF in hand left for later.
                this._wvSbWakeAll();
                this._wvSbWorkerEnd("off");
            }
        }, 50);
    }

    _wvSbDestroy() {
        const P: any = this;
        wvClearTimeout(P._wvSbT); P._wvSbT = null;
        wvClearTimeout(P._wvSbPrefT); P._wvSbPrefT = null;
        wvClearTimeout(P._wvSbCbT); P._wvSbCbT = null;
        this._wvSbWakeAll();
        // Weavero's own Web Worker: terminated, its job settled (disable, reload).
        this._wvSbWorkerEnd("destroy");
        P._wvSbOwnBroken = false;
        this._wvSbUnwireObs();
        this._wvSbUnwirePrefWatch();
        try { if (P._wvSbMemoIsDirty) this._wvSbMemoFlush().catch(() => {}); } catch (e) {}
        wvClearTimeout(P._wvSbMemoT); P._wvSbMemoT = null;
        P._wvSbCbIds = null; P._wvSbLastCount = null; P._wvSbSeen = null; P._wvSbPackBytes = null;
        // The Details window (its timer calls the live plugin, but the window is ours).
        this._wvSbDetailsClose();
        P._wvSbTallyM = null; P._wvSbStatting = null; P._wvSbStatProg = null;
    }
}

const _sbDescriptors = Object.getOwnPropertyDescriptors(_SdtBuildMixin.prototype);
delete (_sbDescriptors as any).constructor;
export const sdtBuildMethods = _sbDescriptors;
