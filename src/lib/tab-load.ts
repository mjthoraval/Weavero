// Whether a tab's load still goes on, or has failed: what the watchdog of tabs.ts asks before it loads a tab again.
//
// Zotero shows neither. A load that failed leaves the tab at `-loading` for good (tabs.js select: the load hook's promise has
// no `catch`), and one that goes on looks the same. Told apart by time alone, a load of more than 6 s was started twice while
// the first went on: two readers in one tab, drawn side by side, and one of them dead in Zotero's list after the next unload
// (29 Dec 2026, in every version since the watchdog of 2 July). So nothing here counts seconds:
//  - the load hook's own promise tells a load that was refused (a note opened in the wrong window: why the watchdog exists);
//  - a reader is in Zotero's list as soon as it is made, and Zotero then waits for its page, 1000 turns of 10 ms, and gives it
//    up for good (reader.js _waitForReader, called by _open): that end is heard where it happens;
//  - a file that cannot be read ends _open before that wait, and nothing tells it: what _open asks of the disk is asked again.
//    Refused, or answered twice while Zotero's _open has not moved on, the load has failed. The reader of a failed load is
//    unloaded before the next one, so that a wrong answer here never makes two;
//  - a start that fails once the page is there, before anything of the document is drawn, is told nowhere either (reader.js
//    _open awaits between its event handler and its reader), and looks like a slow one: the only thing counted, a minute.
// Guard: test/reader-late-page.spec.js.

import { wvWrap, wvUnwrap } from "./wrap";

interface LoadReader {
    itemID?: number; tabID?: string | null;
    _tabContainer?: Element | null; _iframe?: Element | null; _popupset?: Element | null; _iframeWindow?: Window | null;
    _customEventHandler?: unknown; _internalReader?: unknown; _isTabClosed?: boolean; _isUninitialized?: boolean;
    /** When a look first saw its page there and its start not ended (startLost). */
    _wvStartSeen?: number;
    _waitForReader?(): Promise<void>; _getData?(): Promise<unknown>; _getState?(): Promise<unknown>;
    _window?: LoadWin | null;
    _handleTabClose?(): void; _resolveInitPromise?(): void; uninit?(): void; navigate?(location: unknown): Promise<void>;
}
interface LoadTab { id: string; type: string; data?: { itemID?: number } | null; loadPromise?: Promise<unknown> | null; onClose?(): void }
type LoadHook = (tab: LoadTab, ...rest: unknown[]) => Promise<unknown>;
interface LoadWin { document: Document; Zotero_Tabs?: { _tabs?: LoadTab[]; tabHooks?: { load?: Record<string, LoadHook | undefined> } } }

const LAYER = "loadTold";
/** A look at a tab still at loading, and the time between two of them. */
export const WV_LOAD_LOOK_MS = 6000;
/** What a start is given once its page is there. */
const START_MS = 60000;
/** Each tab's last load. A tab unloaded is another object (tabs.js unload: closed, and added again under its id). */
const loads: WeakMap<LoadTab, { failed: boolean }> = new WeakMap();
/** How far each reader's start has come: not at its page yet, waiting for it, or given up by Zotero. */
const waits: WeakMap<LoadReader, "before" | "page" | "given up"> = new WeakMap();
/** When a tab or a reader was first seen with nothing left to wait for. */
const idle: WeakMap<object, number> = new WeakMap();
/** Seen so before, a look's time ago: each select has its own looks, and two selects' may come together. */
function idleStill(x: object): boolean {
    const first = idle.get(x);
    if (first === undefined) idle.set(x, Date.now());
    return first !== undefined && Date.now() - first >= WV_LOAD_LOOK_MS - 100;
}
/** Zotero's _open is past its wait for the page. Not `_isReaderInitialized`: focus sets that too, on a reader whose _open failed. */
const started = (r: LoadReader): boolean => !!(r._customEventHandler || r._internalReader);
/** Zotero's start ended on an error while it made the reader: a view is in the page, and there is no reader for it. The page makes both
 *  in one go (reader's createReader), so nobody sees one without the other in a start that goes on. */
function halfMade(r: LoadReader): boolean {
    try { return !r._internalReader && !!r._iframeWindow?.document.querySelector("#primary-view iframe"); }
    catch (e) { return false; }   // ignored: a page that is gone has no view
}
/** Its page there for a minute of looks, and still no reader in it: the start has ended on an error (1.3.16 has the same limit). */
function startLost(r: LoadReader): boolean {
    if (r._internalReader || !r._customEventHandler) return false;
    if (!r._wvStartSeen) r._wvStartSeen = Date.now();
    return Date.now() - r._wvStartSeen >= START_MS;
}

function told(tab: LoadTab, p: Promise<unknown>): void {
    const load = { failed: false };
    loads.set(tab, load);
    Promise.resolve(p).catch(() => { load.failed = true; });
}

/** Hears the loads of this window's tabs (tabs.js tabHooks.load), each type's. */
export function wvLoadsWire(win: unknown, tag: string): void {
    const hooks = (win as LoadWin).Zotero_Tabs?.tabHooks?.load;
    if (!hooks) return;
    for (const type of Object.keys(hooks)) {
        wvWrap(hooks, type, LAYER, tag, (orig: LoadHook) => function (this: unknown, tab: LoadTab, ...rest: unknown[]) {
            const p = orig.call(this, tab, ...rest);
            told(tab, p);
            return p;
        });
    }
}

export function wvLoadsUnwire(win: unknown): void {
    const hooks = (win as LoadWin).Zotero_Tabs?.tabHooks?.load;
    if (hooks) for (const type of Object.keys(hooks)) wvUnwrap(hooks, type, LAYER);
}

const allReaders = (): LoadReader[] => (Zotero.Reader as unknown as { _readers?: LoadReader[] })._readers || [];

/** A reader that is no more: its tab closed or unloaded, though Zotero may keep it on its list. */
export function wvReaderGone(r: unknown): boolean {
    try { const x = r as LoadReader; return !!(x._isTabClosed || x._isUninitialized); }
    catch (e) { return true; }
}

/** After a move without a reload (tabs.ts _wvSwapCommitDonor): the tab `r` left was closed, and that marked it closed for good.
 *  It is not, and its new tab, made for another reader, tells `r` when it closes. Zotero shows a document already open only
 *  when its reader is not marked so (reader.js open). A reader born in a window of its own has no _handleTabClose, and asked for what
 *  it has not it answers for its page (reader.js, the Proxy): left as it is. Guard: test/reader-past-dead.spec.js. */
export function wvReaderMoved(reader: unknown, win: unknown): void {
    const r = reader as LoadReader, own = (k: string): boolean => !!Object.getOwnPropertyDescriptor(r, k);
    if (!own("_isTabClosed") || !own("_handleTabClose")) return;
    r._isTabClosed = false;
    const tab = (win as LoadWin).Zotero_Tabs?._tabs?.find((t) => t.id === r.tabID);
    if (!tab) return;
    const was = tab.onClose?.bind(tab);   // the other reader's: it ends that one's watch over the page's requests (reader.js _blockingObserver)
    tab.onClose = () => { was?.(); r._handleTabClose?.(); };
}

/** The readers a tab has now, the dead ones left out. */
function readersIn(tabID: string): LoadReader[] {
    return allReaders().filter((r) => { try { return r.tabID === tabID && !wvReaderGone(r); } catch (e) { return false; } });
}

/** Hears whether Zotero gives up this reader's page. In time: _open asks the disk for the file before it waits. */
function hear(r: LoadReader): void {
    const wait = r._waitForReader?.bind(r);
    if (started(r) || waits.has(r) || !wait) return;
    waits.set(r, "before");
    r._waitForReader = function () {
        // Focus asks for the same wait, sooner than _open (reader.js focus): its end says nothing of the load.
        const own = /^[^\n]*\n_open@/.test(String(new Error().stack));
        const p = wait();
        if (own) { waits.set(r, "page"); delete r._waitForReader; p.catch(() => { waits.set(r, "given up"); }); }
        return p;
    };
}

/** Takes a reader out of its tab, whose other reader stays. Who waits for its start is let go, but not while the tab loads:
 *  the load that made it would call the tab loaded before the other reader is there. */
function drop(r: LoadReader): void {
    const list = allReaders(), i = list.indexOf(r);
    if (i !== -1) list.splice(i, 1);
    let loading = false;
    try { loading = !!r._window?.Zotero_Tabs?._tabs?.some((t) => t.id === r.tabID && t.type === "reader-loading"); }
    catch (e) { }   // ignored: its window is closed, and its tabs with it
    for (const end of [() => r._handleTabClose?.(), () => r.uninit?.(), () => r._popupset?.remove(), () => r._iframe?.remove(), () => { if (!loading) r._resolveInitPromise?.(); }]) {
        try { end(); } catch (e) { Zotero.debug("[Weavero] a second reader's end: " + (e instanceof Error ? e.message : "?")); }
    }
}

/** What Zotero.Reader.open gave: heard from here on, and alone in its tab. A tab that had a reader keeps it, taken to the
 *  place asked for, and the new one goes; it is kept instead of one Zotero gave up. */
export async function wvReaderOpened(opening: Promise<unknown>, location: unknown): Promise<unknown> {
    const got = await opening, r = got as LoadReader | undefined;
    if (!r || !r.tabID || !r._tabContainer) return got;
    try {
        const had = readersIn(r.tabID).filter((x) => x !== r && x._tabContainer === r._tabContainer && !!x._iframe && x._iframe.parentNode === r._tabContainer);
        const stays = had.find((x) => waits.get(x) !== "given up" && !halfMade(x));
        if (stays) {
            drop(r);
            if (location) Promise.resolve(stays.navigate?.(location)).catch((e: unknown) => Zotero.debug("[Weavero] place in the reader kept: " + (e instanceof Error ? e.message : "?")));
            return stays;
        }
        for (const x of had) drop(x);
        hear(r);
    } catch (e) { Zotero.debug("[Weavero] reader opened err: " + (e instanceof Error ? e.message : "?")); }
    return got;
}

/** Calls `then` once the start of this tab's reader has ended on an error, while `loading()`, for a look's time. Asked often, so
 *  nothing is read for it. */
export function wvIfLoadBreaks(win: Window, tabID: string, loading: () => boolean, then: () => unknown): void {
    let n = 0;
    const timer = win.setInterval(() => {
        const r = loading() ? readersIn(tabID)[0] : undefined, broke = !!r && halfMade(r);
        if (broke || !loading() || ++n * 500 >= WV_LOAD_LOOK_MS) win.clearInterval(timer);
        if (broke) then();
    }, 500);
}

/** Of a tab at `-loading`: its load goes on, is at its end (the page is there), or has failed. `reader`: the one it has. */
export async function wvTabLoad(win: unknown, t: unknown): Promise<{ is: "on" | "there" | "failed"; reader: boolean }> {
    const tab = t as LoadTab;
    const r = tab.type === "reader-loading" ? readersIn(tab.id)[0] : undefined;
    if (r) {
        if (started(r)) return { is: halfMade(r) || startLost(r) ? "failed" : "there", reader: true };
        if (!waits.has(r) && r._waitForReader) {
            // Made before Weavero was there: not heard. It may wait for its page still, so its page is waited for here, once.
            waits.set(r, "page");
            r._waitForReader().then(() => { waits.set(r, "before"); }, () => { waits.set(r, "given up"); });
        }
        if (waits.get(r) === "page") return { is: "on", reader: true };
        let failed = waits.get(r) === "given up";
        if (!failed) {
            try { await r._getData?.(); await r._getState?.(); failed = idleStill(r); }
            catch (e) { failed = true; }
            if (started(r) || waits.get(r) === "page") failed = false;
        }
        return { is: failed ? "failed" : "on", reader: true };
    }
    if (!loads.has(tab) && tab.loadPromise != null) told(tab, tab.loadPromise);
    const load = loads.get(tab);
    if (load) return { is: load.failed ? "failed" : "on", reader: false };
    // Begun before this window was wired, on a Zotero that keeps no promise of it (10): with the library's items there, a reader
    // or an editor is made at once (reader.js and notes.js open). Two looks without one, and there was no load.
    const at = Zotero.Items.getLibraryAndKeyFromID(tab.data?.itemID || 0) as { libraryID: number } | false;   // items not loaded yet: Items.get throws
    const library = at && Zotero.Libraries.get(at.libraryID) as unknown as { getDataLoaded(type: string): boolean | null } | false;
    const box = (win as LoadWin).document.getElementById(tab.id);
    if ((library && !library.getDataLoaded("item")) || (box && box.querySelector("note-editor, library-view"))) return { is: "on", reader: false };
    return { is: idleStill(tab) ? "failed" : "on", reader: false };
}

/** Zotero is on its way through its own answer to a closed tab (reader.js notify). */
let closing = 0;
const named = (r: LoadReader, tabID: unknown): boolean => {
    try { return !!Object.getOwnPropertyDescriptor(r, "tabID") && r.tabID === tabID; }
    catch (e) { return false; }
};

/** Zotero.Reader.getByTabID's answer, `hit`, or the living reader of that tab. Zotero gives the first of its list, and a dead
 *  one stays there when the notice of its tab's end was lost, in a transaction rolled back or while one was committed: every
 *  question about the tab loaded again then got "can't access dead object". A reader Weavero moved into a tab is not of the
 *  class Zotero looks for: found by its tab too. Asked by Zotero for a tab that closed, its own order holds: a notice may come
 *  late, when the tab is loaded again, and it is the dead one's. Guard: test/reader-past-dead.spec.js. */
export function wvReaderOf(tabID: unknown, hit: unknown): unknown {
    const list = allReaders(), first = hit || list.find((r) => named(r, tabID));
    if (!first || closing || !wvReaderGone(first)) return first;
    const alive = list.find((r) => named(r, tabID) && !wvReaderGone(r));
    if (alive) return alive;
    // Its tab closed just now, its page still there: whoever says goodbye to it may ask.
    try { return (first as LoadReader)._iframe?.isConnected ? first : undefined; }
    catch (e) { return undefined; }   // ignored: a dead frame cannot be asked, and that is the answer
}

/** Zotero's list after its own answer to closed tabs: it takes one reader off for each. A tab with none alive leaves none. */
export function wvReaderCloseWire(tag: string): void {
    wvWrap(Zotero.Reader, "notify", "closeAll", tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const [event, type, ids] = args;
        if (event !== "close" || type !== "tab") return orig.call(this, ...args);
        closing++;
        try { return orig.call(this, ...args); }
        finally {
            closing--;
            for (const id of Array.from((ids || []) as string[])) {
                const left = allReaders().filter((r) => named(r, id));
                if (left.every(wvReaderGone)) for (const r of left) drop(r);
            }
        }
    });
}
export function wvReaderCloseUnwire(): void { wvUnwrap(Zotero.Reader, "notify", "closeAll"); }
