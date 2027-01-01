// The paper's reference list read for the citations in its pages in small steps, before a page asks for it
// (czread370, 2026-12-30): the names of 160 references held Zotero up to 112 ms in one piece, in the middle of a tab
// switch. Each entry's reading is kept by lib/cite-find.ts (wvCfReadEntry), so the page that comes after finds
// it done. The views that asked are told at the end; one closed meanwhile is let go, and with none left the reading
// stops. A list that cannot be read is handed over as it is: the page meets the error as it did without this.
// Used by modules/cite-zones.ts. Guards: test/unit/cite-ready.unit.ts, test/cite-noflash.spec.js 13 to 17.
import { wvCfReadEntry } from "./cite-find";
import type { WvCfEntry } from "./cite-find";
import { wvNextTaskSoon } from "./timers";

/** Who asks. A view is the reader's document data. */
export interface WvCrHost {
    /** Does an open reader show the view? null: the plugin is gone. */
    open(view: object): boolean | null;
    /** The list is read: the view's pages again. */
    done(view: object): void;
    /** A step's time in ms, for the suite: 0, one entry a step. */
    stepMs(): number | undefined;
}
/** A list being read: the next entry, and the views that wait, each with whether a reader was seen to show it. */
interface Reading { next: number; views: Map<object, boolean> }

/** A step's time: under a frame, with the entry that goes over it. */
const STEP_MS = 6;
/** A list this short is read at once. */
const AT_ONCE = 8;

const ready = new WeakSet<object>();
const readings = new WeakMap<object, Reading>();
const asks = new WeakMap<object, Reading>();

/** One step; true when the list is read (or cannot be). */
function step(list: ReadonlyArray<WvCfEntry>, r: Reading, host: WvCrHost): boolean {
    const own = host.stepMs(), ms = own === undefined ? STEP_MS : own, t0 = Date.now();
    try {
        while (r.next < list.length) {
            wvCfReadEntry(list[r.next++]);
            const took = Date.now() - t0;
            if (took >= ms || took < 0) break;   // `took < 0`: a clock set back
        }
        return r.next >= list.length;
    }
    catch (e) { Zotero.logError(e as Error); return true; }
}

/** WvCrHost.open; one that throws is a reader half gone: closed. */
function openOf(host: WvCrHost, v: object): boolean | null {
    try { return host.open(v); } catch (e) { Zotero.logError(e as Error); return null; }
}

/** The steps after the first, each in a task of its own, before the ordinary tasks that wait: the page is made with the list. However it ends, no view is left waiting: a page held for ever would hide Zotero's links. */
async function goOn(list: ReadonlyArray<WvCfEntry>, r: Reading, host: WvCrHost): Promise<void> {
    try {
        do {
            await wvNextTaskSoon();
            for (const [v, seen] of r.views) {
                const open = openOf(host, v);
                if (open === null || (seen && !open)) { r.views.delete(v); asks.delete(v); }
                else if (open) r.views.set(v, true);
            }
        } while (r.views.size && !step(list, r, host));
    }
    catch (e) { Zotero.logError(e as Error); }
    readings.delete(list);
    if (!r.views.size) return;   // stopped: begun again when asked
    ready.add(list);
    const views = [...r.views.keys()];
    r.views.clear();
    for (const v of views) {
        asks.delete(v);
        try { host.done(v); } catch (e) { Zotero.logError(e as Error); }
    }
}

/** Is `list` read? If not its reading goes on, and `view` is told at the end. */
export function wvCrReady(list: ReadonlyArray<WvCfEntry>, view: object, host: WvCrHost): boolean {
    let r = readings.get(list);
    const had = asks.get(view);
    if (had && had !== r) wvCrForget(view);   // it waited for a list that has been replaced
    if (ready.has(list)) return true;
    const fresh = !r;
    if (!r) {
        r = { next: 0, views: new Map() };
        if (host.stepMs() === undefined && list.length <= AT_ONCE ? atOnce(list) : step(list, r, host)) { ready.add(list); return true; }
        readings.set(list, r);
    }
    if (!r.views.has(view)) { r.views.set(view, !!openOf(host, view)); asks.set(view, r); }
    if (fresh) void goOn(list, r, host);   // ignored: it never rejects
    return false;
}

function atOnce(list: ReadonlyArray<WvCfEntry>): boolean {
    try { list.forEach(wvCfReadEntry); } catch (e) { Zotero.logError(e as Error); }
    return true;
}

/** Does `view` wait for a list being read? */
export function wvCrAsks(view: object): boolean { return asks.has(view); }

/** `view` goes: its reading stops when no other view waits for it. */
export function wvCrForget(view: object): void {
    const r = asks.get(view);
    if (r) r.views.delete(view);
    asks.delete(view);
}
