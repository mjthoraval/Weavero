// Module: Recently Closed -- every window closed while others stay open, and
// every group closed, kept in a list that survives a restart, reopened from
//   C: a "Recently Closed" section of List All Tabs, right above Saved Windows
//      (windows and groups, the same boxes as Saved Windows and saved groups);
//   B: View > Recently Closed Windows, at the end of View after a separator,
//      Zotero's own words and place (PR zotero/zotero#5188), windows only.
// MJT 2026-12-13 11:49, "C + B" in one slice; his why: follow what Zotero is
// building now (PR #5188, issue #4597). Plan: work/browsing-history-plan-2026-12-12.md
// §3; the choices made for this build (Q2: Zotero's restore rule stays) are in the slice's
// report. Q3, the order of Ctrl+Shift+T: lib/closed-order.ts.
//
// WHAT IS RECORDED, and from where:
//   - Zotero 11 main windows: exactly what Zotero keeps for its own reopen, at the
//     call that keeps it (`Zotero.Session.addClosedWindow(state)`: a window closed
//     while others stay open, zoteroPane.js destroy; a window closed by closing its
//     last tab, tabs.js close). The last window is never there (Zotero restores
//     it: setLastClosedZoteroPaneState), nor a window emptied by a tab move.
//   - Zotero 10 main windows: a Weavero-managed window closing while others stay
//     open (window-wiring.ts' unload listener), in the saved windows' shape.
//   - Reader windows and groups: Weavero's closed stack (tabs.ts _wvClosedPush), the
//     same entry object, so reopening from one place takes it out of the other.
//   Never: a quit, Save and Close, Move to Session, a session switch.
// Zotero's own list (`_closed`) stays in memory and keeps driving Ctrl+Shift+T; when
// anything takes a window out of it (Zotero's undoClose, Weavero's quiet closes), the
// same entry leaves this list: `takeLastClosed` is wrapped for that. The other way round,
// a window reopened from this list, removed from it or cleared is passed over in Zotero's
// (`_wvRcSpent`), whatever its place there; Guard: test/recently-closed-reopen.spec.js.
// Zotero's list gets a COPY of the state, and this list that same copy (lastingState): the state's
// objects are made by the closing window's own script (ZoteroPane.getState), and one of them kept is
// the whole window kept in memory, on Zotero 11.0 every window closed (register entry 54). Its list of
// closed tabs gets a copy too (addClosedTabs): one tab closed kept its window, once closed itself.
//
// STORE: <data dir>/weavero/recently-closed.json (lib/store.ts), not synced. Each
// start is a new run: the windows of the run before are "closed before quitting".

import { wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvUnsavedAfter, wvUnsavedNotice } from "../lib/unsaved";
import { wvStr, wvL10n, wvDataLabel } from "../lib/l10n";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvLivePlugin } from "../lib/live";
import { wvClosedMarkAdded } from "../lib/closed-order";
import { wvClosedForget, type WvClosedNote } from "../lib/closed-windows";
import { wvNativeWindows, wvStoredFromSaved } from "../lib/windows";
import { wvMMRegister, wvMMUnregister, wvMenuItem } from "../lib/menu";
import { wvHtmlEl } from "../lib/dom";
import { wvCloneFor } from "../lib/xray";
import { wvTabsMenuItemOf, wvTabsMenuUnloadedRow } from "../lib/tabs-rows";
import {
    WvRcDoc, WvRcEntry, WvRcKind, WvRcTab, wvRcNormalize, wvRcNewer, wvRcStartRun, wvRcAdd, wvRcRemove,
    wvRcNewestFirst, wvRcIsWindow, wvRcClosedBeforeQuit, wvRcEntryLabel, wvRcWhen, wvRcNewId,
    wvRcTabsOfPaneTabs, wvRcTabsOfZState, wvRcZStateHasTabs, WV_RC_CAP,
} from "../lib/recently-closed";

const STORE_FILE = "recently-closed.json";
/** Its name and its title in lib/unsaved.ts. */
const RC_UNSAVED = "closed", RC_TITLE = "weavero-recently-closed-header";
const WRAP_LAYER = "recentlyClosed";
/** A Zotero 10 window closed this close to a quit is part of the quit: Weavero
 *  restores it at the next start (tabs.ts _wvWindowStoreQuitFlush, the same 20 s). */
const QUIT_SERIES_MS = 20000;
/** A window's entry and its splits come from one close, in the same turn. */
const SAME_CLOSE_MS = 500;

/** Zotero's session object, the members this module reads (xpcom/session.js). */
interface WvRcSession {
    addClosedWindow?: (state: unknown) => void;
    addClosedTabs?: (windowID: string, tabs: unknown) => void;
    takeLastClosed?: () => { window?: unknown } | null;
    getLastClosed?: () => { window?: unknown } | null;
}

/** A Weavero closed-stack entry (tabs.ts _wvClosedPush). */
interface WvRcStackEntry {
    kind?: string;
    tabs?: Array<{ itemID?: unknown; isNote?: unknown; grp?: unknown }>;
    name?: unknown;
    color?: unknown;
    members?: Array<{ libraryID?: unknown; itemKey?: unknown; title?: unknown }>;
}

/** A saved-windows-shaped Zotero 10 main window (tabs.ts _wvSaveAndCloseWindow). */
interface WvRcSavedMain {
    kind: "main";
    tabs: unknown[];
    count: number;
    geom: unknown;
    glyph: number | null;
    wvMainState?: unknown;
    name: string;
    named: boolean;
}

/** A row descriptor for the shared window-box renderer (tabs.ts). */
interface WvRcRow {
    title: string;
    onClick: () => void;
    item?: unknown;
    unloaded?: boolean;
    libraryID?: number | null;
    itemID?: number;
}

interface WvRcSection {
    label: string;
    tabs: WvRcRow[];
    kind: "main" | "reader";
    iconType?: string;
    libraryTab?: { title: string; iconFullClass: string; onClick: () => void } | null;
}

/** MenuManager's context (menuManager.js _updateMenuEvents). */
interface WvRcMenuCtx {
    menuElem: Element & { ownerDocument: Document; dataset: DOMStringMap };
    setVisible(on: boolean): void;
    setEnabled(on: boolean): void;
}

/** The plugin members this module calls (tabs.ts, tab-groups.ts, index.ts). */
interface WvRcHost {
    _wvDestroyed?: boolean;
    _wvQuitting?: boolean;
    _wvRcDoc?: WvRcDoc | null;
    _wvRcInitP?: Promise<WvRcDoc> | null;
    _wvRcLoaded?: boolean;
    /** Set when the file is never written this session: the message that says why. */
    _wvRcReadOnly?: "" | "weavero-unsaved-read" | "weavero-unsaved-newer";
    _wvRcMenuIDs?: string[];
    _wvRcMenus?: { view: unknown[] } | null;
    _wvClosedStack?: unknown[];
    _wvClosedInSeries?: WvClosedNote[];
    /** Zotero 11: closed windows still in Zotero's own list that it must not bring back. */
    _wvRcSpent?: WeakSet<object>;
    /** The splits of a window that closes, until its entry is made (_wvRcTakeSplits). */
    _wvRcSplits?: { docs: string; splits: unknown[]; at: number } | null;
    _wvTabSplitReopened?(recs: unknown[]): void;
    _wvTabSplitRecords?(win: Window): unknown[];
    _wvWireTag(): string;
    _wvClosedEntryLive(e: unknown): boolean;
    _wvClosedPush(e: object): void;
    _wvClosedReopenEntry(e: unknown, win: Window | null): Promise<boolean>;
    _wvClosedPutBack(e: unknown): void;
    _wvReopenBusy(): Set<unknown>;
    _wvOpenStoredWindow(entry: unknown): Promise<unknown>;
    _wvSpawnMainWindowStart(state?: unknown): object | null;
    _wvSavedMainState(entry: unknown): unknown;
    _wvSavedMainDress(s: object, entry: unknown): Promise<void>;
    _wvWindowGeom(win: Window): unknown;
    _wvTabSessionCaptureMainState?(win: Window): unknown;
    _wvTabsMenuRenderSections(doc: Document, container: Element, panel: Element, sections: WvRcSection[], marker: Record<string, string>, keyPrefix?: string): void;
    _wvEnsureSavedWindowStyles(doc: Document): void;
    _wvTabsMenuRefreshOpenPanel(): void;
    _wvTabsMenuCollapsedWindows?: Set<string>;
    _wvRcSeeded?: Set<string>;
    _tabGroupColorHex?(color: unknown): string;
    _wvTabSessionGetActiveId?(): unknown;
}

type WvRcPlugin = WvRcHost & _RecentlyClosedMixin;

function host(p: unknown): WvRcPlugin {
    return p as WvRcPlugin;
}

function live(): WvRcPlugin | null {
    const p: unknown = wvLivePlugin();
    const h = p ? host(p) : null;
    return h && !h._wvDestroyed ? h : null;
}

function session(): WvRcSession | null {
    const S = (Zotero as unknown as { Session?: WvRcSession }).Session;
    return S || null;
}

function quitting(p: WvRcHost): boolean {
    try { if (Services.startup.shuttingDown) return true; }
    catch (e) {}
    const ns = (Zotero as unknown as { Weavero?: { _quitting?: boolean } }).Weavero;
    return !!(p._wvQuitting || (ns && ns._quitting));
}

function itemTitle(id: unknown): string {
    try {
        const it = Zotero.Items.get(Number(id));
        return it ? String(it.getDisplayTitle() || "") : "";
    }
    catch (e) { return ""; }
}

/** Which documents a window held, to know its entry by. */
function docsKey(tabs: WvRcTab[]): string {
    return tabs.map((t) => t.itemID).join();
}

/** What a closed window leaves is kept as its own copy: a list the window made keeps the whole window alive.
 *  Guards: test/recently-closed-reopen.spec.js, test/split-dock.spec.js. */
export function wvRcPlain<T>(v: T): T {
    return JSON.parse(JSON.stringify(v)) as T;
}

function errText(e: unknown): string {
    if (e instanceof Error) return e.message;
    if (typeof e === "string") return e;
    try { return JSON.stringify(e) ?? ""; }
    catch { return ""; }
}

/** A window with these documents is open again: closed once more before a quit, it came back twice. */
function unnote(p: WvRcHost, tabs: Array<{ itemID?: unknown }>): void {
    const ids = tabs.map((t) => Number(t.itemID)).filter(Boolean);
    if (ids.length && p._wvClosedInSeries) p._wvClosedInSeries = wvClosedForget(p._wvClosedInSeries, ids);
}

/** Whether the closed window still had other main windows beside it. */
function othersOpen(win: Window): boolean {
    try { return (Zotero.getMainWindows() || []).some((w: Window) => w !== win && !w.closed); }
    catch (e) { return false; }
}

/** What a window leaves in Zotero's list as it closes, or as its tabs do, copied into Zotero's own global, which
 *  outlives the window. What does not copy (Zotero's is plain data) goes on as it is, with a line in the log. */
function lastingState(state: unknown): unknown {
    if (!state || typeof state !== "object") return state;
    const copy: unknown = wvCloneFor(state, (Components as unknown as { utils: { getGlobalForObject(o: object): object } }).utils.getGlobalForObject(Zotero.Prefs));
    if (copy === state) Zotero.debug("[Weavero] recently-closed: what a window leaves for its reopen does not copy, the window stays in memory");
    return copy;
}

class _RecentlyClosedMixin {
    _wvRcPath(): string {
        return PathUtils.join(Zotero.DataDirectory.dir, "weavero", STORE_FILE);
    }

    /** Load the store once (a cached promise) and start this run. Corrupt: started
     *  clean; unreadable, or a newer Weavero's: kept, the list read-only this session (lib/store.ts). */
    _wvRcLoad(): Promise<WvRcDoc> {
        const p = host(this);
        if (p._wvRcInitP !== undefined && p._wvRcInitP !== null) return p._wvRcInitP;
        p._wvRcInitP = (async () => {
            const r = await wvStoreRead(p._wvRcPath());
            if (r.status === "io-error") p._wvRcReadOnly = "weavero-unsaved-read";
            else if (r.status === "ok" && wvRcNewer(r.doc)) p._wvRcReadOnly = "weavero-unsaved-newer";
            const doc = wvRcNormalize(r.status === "ok" ? r.doc : null);
            // Entries recorded while the file was loading (a window closed at once).
            const early = p._wvRcDoc ? p._wvRcDoc.entries : [];
            // A run is Zotero's, not Weavero's: an update or a re-enable goes on with it. The mark is
            // on Zotero, which lives as long as the run does.
            const z = Zotero as unknown as { _wvRcRun?: number };
            if (z._wvRcRun === undefined || doc.run !== z._wvRcRun) z._wvRcRun = wvRcStartRun(doc);
            for (const e of early) { e.run = doc.run; wvRcAdd(doc, e); }
            p._wvRcDoc = doc;
            p._wvRcLoaded = true;
            if (doc.entries.length) void p._wvRcPersist(true);
            return doc;
        })();
        return p._wvRcInitP;
    }

    /** Written only once the store was read: an early write would replace the
     *  file's entries with the first close's. A window closed, reopened, removed or the list cleared
     *  that does not reach the file is said once (lib/unsaved.ts): the list came back as it was at the
     *  next start, without a word. `silent`: not the user's doing. */
    _wvRcPersist(silent?: boolean): Promise<void> {
        const p = host(this);
        if (!p._wvRcDoc || !p._wvRcLoaded) return Promise.resolve();
        if (p._wvRcReadOnly) {
            Zotero.debug("[Weavero] recently-closed persist skipped: store is read-only");
            if (!silent) wvUnsavedNotice(p, RC_UNSAVED, p._wvRcReadOnly, RC_TITLE, null);   // not over the window used last: it can be the one closing
            return Promise.resolve();
        }
        return wvUnsavedAfter(p, RC_UNSAVED, RC_TITLE, !!silent, wvStoreWrite(p._wvRcPath(), p._wvRcDoc, { report: true }));
    }

    /** The document, made at once when the store is still loading: a window closed
     *  in the first second goes in and joins the loaded list. */
    _wvRcDocNow(): WvRcDoc {
        const p = host(this);
        if (!p._wvRcDoc) p._wvRcDoc = { version: 1, run: 0, entries: [] };
        return p._wvRcDoc;
    }

    _wvRcAdd(kind: WvRcKind, name: string, tabs: WvRcTab[], payload: { zState?: unknown; saved?: unknown; stack?: unknown; splits?: unknown[] }): WvRcEntry | null {
        const p = host(this);
        const doc = p._wvRcDocNow();
        const now = Date.now();
        const e: WvRcEntry = Object.assign({ id: wvRcNewId(now, Math.random()), kind, closedAt: now, run: doc.run, name, tabs }, payload);
        const s = p._wvRcSplits;
        if (kind === "main" && s && now - s.at < SAME_CLOSE_MS && s.docs === docsKey(tabs)) {
            e.splits = s.splits;
            p._wvRcSplits = null;
        }
        wvRcAdd(doc, e);
        void p._wvRcPersist();
        p._wvTabsMenuRefreshOpenPanel();
        return e;
    }

    /** Main window `win` closes with these split views and locked tab: they go with its
     *  entry, for its reopen (its own copy: the record of the next start loses them 20 s
     *  later, tab-split.ts _wvTabSplitWindowClosed). Zotero 11 tells plugins of the close
     *  just before it hands over the state, but a window without a library view only after:
     *  the entry already made gets them, or the next one takes them.
     *  Guard: test/split-window-reopened.spec.js. */
    _wvRcTakeSplits(win: Window, splits: unknown[]): void {
        try {
            const p = host(this);
            if (!splits.length || quitting(p)) return;
            const Z = (win as Window & { Zotero_Tabs?: { _tabs?: unknown } }).Zotero_Tabs;
            const docs = docsKey(wvRcTabsOfPaneTabs(Z && Z._tabs)), at = Date.now();
            const e = p._wvRcDocNow().entries.at(-1);
            if (e && e.kind === "main" && !e.splits && at - e.closedAt < SAME_CLOSE_MS && docsKey(e.tabs) === docs) {
                e.splits = wvRcPlain(splits);
                void p._wvRcPersist();   // ignored: it tells of its own failure
            }
            else p._wvRcSplits = { docs, splits: wvRcPlain(splits), at };
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** Zotero 11 kept a main window for its reopen (the addClosedWindow wrap). */
    _wvRcRecordZState(state: unknown): void {
        try {
            const p = host(this);
            if (p._wvDestroyed || quitting(p) || !wvRcZStateHasTabs(state)) return;
            p._wvRcAdd("main", "", wvRcTabsOfZState(state), { zState: state });
        }
        catch (e) { Zotero.debug("[Weavero] recently-closed record err: " + errText(e)); }
    }

    /** A Zotero 10 main window closes (window-closing.ts):
     *  kept when other main windows stay open, as Zotero 11 keeps one. */
    _wvRcRecordManagedMain(win: Window): void {
        try {
            const p = host(this);
            const w = win as Window & { _wvSavedParkClose?: boolean; _wvNoClosedPush?: boolean; _wvWindowTitle?: unknown; _wvTitleGlyphIdx?: unknown; Zotero_Tabs?: { getState?(): unknown } };
            if (p._wvDestroyed || wvNativeWindows() || quitting(p)) return;
            if (w._wvSavedParkClose || w._wvNoClosedPush || !othersOpen(win)) return;
            const Z = w.Zotero_Tabs;
            const now = Z && typeof Z.getState === "function" ? Z.getState() : null;
            if (!Array.isArray(now) || !now.length) return;
            const tabs = wvRcPlain(now);
            const docs = wvRcTabsOfPaneTabs(tabs);
            let geom: unknown = null;
            try { geom = p._wvWindowGeom(win); }
            catch (e) {}
            let wvMainState: unknown;
            try { wvMainState = p._wvTabSessionCaptureMainState ? p._wvTabSessionCaptureMainState(win) : undefined; }
            catch (e) {}
            const custom = typeof w._wvWindowTitle === "string" ? w._wvWindowTitle : "";
            const saved: WvRcSavedMain = {
                kind: "main", tabs, count: docs.length, geom,
                glyph: typeof w._wvTitleGlyphIdx === "number" ? w._wvTitleGlyphIdx : null,
                wvMainState, name: custom, named: !!custom,
            };
            // Its splits with it: Zotero 10 ends them as it closes the tabs, before _wvRcTakeSplits is asked.
            const splits = p._wvTabSplitRecords ? p._wvTabSplitRecords(win) : [];
            const e = p._wvRcAdd("main", custom, docs, splits.length ? { saved, splits: wvRcPlain(splits) } : { saved });
            // For Ctrl+Shift+T: this entry is reopened, and gone with it (tabs.ts _wvClosedEntryLive).
            if (e) p._wvClosedPush({ kind: "mainWindow", rcId: e.id, count: docs.length });
        }
        catch (e) { Zotero.debug("[Weavero] recently-closed record (managed) err: " + errText(e)); }
    }

    /** Weavero's closed stack took a reader window or a group (tabs.ts). */
    _wvRcRecordStack(entry: unknown): void {
        try {
            const p = host(this);
            const s = entry as WvRcStackEntry | null;
            if (p._wvDestroyed || !s) return;
            if (s.kind === "readerWindow") {
                const tabs: WvRcTab[] = (s.tabs || [])
                    .filter((t) => t && Number(t.itemID) > 0)
                    .map((t) => ({ itemID: Number(t.itemID), title: itemTitle(t.itemID), isNote: t.isNote === true }));
                if (!tabs.length) return;
                p._wvRcAdd("reader", typeof s.name === "string" ? s.name : "", tabs, { stack: entry });
            }
            else if (s.kind === "group") {
                const tabs: WvRcTab[] = [];
                for (const m of (s.members || [])) {
                    try {
                        const id = Zotero.Items.getIDFromLibraryAndKey(Number(m.libraryID), (typeof m.itemKey === "string" ? m.itemKey : ""));
                        if (id) tabs.push({ itemID: Number(id), title: itemTitle(id), isNote: false });
                    }
                    catch (e) {}
                }
                p._wvRcAdd("group", typeof s.name === "string" ? s.name : "", tabs, { stack: entry });
            }
        }
        catch (e) { Zotero.debug("[Weavero] recently-closed record (stack) err: " + errText(e)); }
    }

    /** An entry reopened elsewhere (Ctrl+Shift+T, Zotero's or Weavero's) leaves the
     *  list: matched by the very object both lists hold. */
    _wvRcForgetPayload(payload: unknown): void {
        try {
            const p = host(this);
            const doc = p._wvRcDoc;
            if (!doc || payload == null) return;
            const hit = doc.entries.find((e) => e.zState === payload || e.stack === payload);
            if (!hit) return;
            if (hit.splits && p._wvTabSplitReopened) p._wvTabSplitReopened(hit.splits);
            wvRcRemove(doc, hit.id);
            void p._wvRcPersist();
        }
        catch (e) {}
    }

    /** Whether an entry can be reopened now (its documents still exist, a group not
     *  already open). */
    _wvRcLive(e: WvRcEntry): boolean {
        const p = host(this);
        try {
            if (e.stack !== undefined) return p._wvClosedEntryLive(e.stack);
            if (e.kind !== "main") return false;
            if (e.zState !== undefined && !wvNativeWindows()) return false;
            return true;
        }
        catch (err) { return false; }
    }

    /** Entry `id` is still in the list, and can be reopened. */
    _wvRcHas(id: string | undefined): boolean {
        const p = host(this), e = p._wvRcDoc && p._wvRcDoc.entries.find((x) => x.id === id);
        return !!e && p._wvRcLive(e);
    }

    /** The list as shown: newest first, reopenable now. */
    _wvRcShown(windowsOnly: boolean): WvRcEntry[] {
        const p = host(this);
        const doc = p._wvRcDoc;
        if (!doc) return [];
        return wvRcNewestFirst(doc.entries).filter((e) => (!windowsOnly || wvRcIsWindow(e)) && p._wvRcLive(e));
    }

    /** Reopen entry `id`; it leaves the list once a window or group is on its way.
     *  `win`: where it was asked from (a group reopens there when it is a reader
     *  window, tabs.ts _wvClosedReopenEntry). Asked again while it opens: once.
     *  Guard: test/recently-closed-reopen.spec.js. */
    async _wvRcReopen(id: string, win: Window | null): Promise<boolean> {
        const p = host(this);
        const busy = p._wvReopenBusy();
        let payload: unknown;
        try {
            const doc = await p._wvRcLoad();
            const e = doc.entries.find((x) => x.id === id);
            if (!e) return false;
            const what = e.stack ?? e.zState ?? e.saved;
            if (busy.has(what)) return false;
            busy.add(payload = what);
            let ok = false;
            // Before the window is there: it looks for them as its tabs come back.
            if (e.splits && p._wvTabSplitReopened) p._wvTabSplitReopened(e.splits);
            if (e.stack !== undefined) {
                // Out of Weavero's stack first: Ctrl+Shift+T must not bring it twice.
                const st = p._wvClosedStack;
                const i = Array.isArray(st) ? st.indexOf(e.stack) : -1;
                if (st && i >= 0) st.splice(i, 1);
                ok = await p._wvClosedReopenEntry(e.stack, win);
                if (!ok && i >= 0) p._wvClosedPutBack(e.stack);
            }
            else if (e.zState !== undefined) {
                // Zotero's own reopen (tabs.js undoClose); Zotero's entry is then spent.
                const Zo = Zotero as unknown as { openMainWindow?: (o: { sessionState: unknown }) => unknown };
                if (typeof Zo.openMainWindow === "function") {
                    Zo.openMainWindow({ sessionState: e.zState });
                    p._wvRcOutOfUndo([e]);
                    ok = true;
                }
            }
            else if (e.saved !== undefined && wvNativeWindows()) {
                // Closed on Zotero 10, before the upgrade: as a saved window from then (tabs.ts _wvSavedWindowReopen).
                ok = !!await p._wvOpenStoredWindow(wvStoredFromSaved(e.saved));
            }
            else if (e.saved !== undefined) {
                // Through the one spawn sequence, called here (spawn-main-window.spec.js
                // reads each spawn site's own source); tabs.ts dresses the window.
                const s = p._wvSpawnMainWindowStart(p._wvSavedMainState(e.saved));
                if (s) {
                    ok = true;
                    await p._wvSavedMainDress(s, e.saved);
                }
            }
            if (ok) {
                if (wvRcIsWindow(e)) unnote(p, e.tabs);
                wvRcRemove(doc, e.id);
                void p._wvRcPersist();
            }
            return ok;
        }
        catch (err) {
            Zotero.debug("[Weavero] recently-closed reopen err: " + errText(err));
            return false;
        }
        finally { if (payload !== undefined) busy.delete(payload); }
    }

    /** Reopen every window closed in the run before this one (oldest first, so
     *  the newest ends in front). */
    async _wvRcReopenBeforeQuit(win: Window | null): Promise<void> {
        const p = host(this);
        const doc = await p._wvRcLoad();
        const list = wvRcClosedBeforeQuit(doc).filter((e) => p._wvRcLive(e)).reverse();
        for (const e of list) await p._wvRcReopen(e.id, win);
    }

    async _wvRcRemoveEntry(id: string): Promise<void> {
        const p = host(this);
        const doc = await p._wvRcLoad();
        const e = wvRcRemove(doc, id);
        if (!e) return;
        p._wvRcOutOfUndo([e]);
        void p._wvRcPersist();
    }

    /** Entries gone from the list by the user's hand: Ctrl+Shift+T does not bring them back, from
     *  Weavero's stack or Zotero's list. A group such a window had parked stays a saved group. */
    _wvRcOutOfUndo(gone: WvRcEntry[]): void {
        const p = host(this);
        const st = p._wvClosedStack;
        const spent = (p._wvRcSpent = p._wvRcSpent || new WeakSet());
        for (const e of gone) {
            const i = Array.isArray(st) && e.stack !== undefined ? st.indexOf(e.stack) : -1;
            if (st && i >= 0) st.splice(i, 1);
            if (e.zState && typeof e.zState === "object") spent.add(e.zState);
        }
    }

    /** A group was reopened by itself (tabs.ts _wvClosedForgetGroup): out of the closed windows listed,
     *  those of an earlier run too, which are not on the stack. A window that held only it goes. */
    _wvRcForgetGroup(groupID: string): void {
        const p = host(this);
        const doc = p._wvRcDoc;
        if (!doc || !groupID) return;
        let dirty = false;
        doc.entries = doc.entries.filter((e) => {
            const s = e.stack as (WvRcStackEntry & { groupIds?: unknown[] }) | undefined;
            if (e.kind !== "reader" || !s || !Array.isArray(s.groupIds) || !s.groupIds.includes(groupID)) return true;
            dirty = true;
            s.groupIds = s.groupIds.filter((g) => g !== groupID);
            s.tabs = (s.tabs || []).filter((t) => t.grp !== groupID);
            const left = new Set(s.tabs.map((t) => Number(t.itemID)));
            e.tabs = e.tabs.filter((t) => left.has(t.itemID));
            return s.tabs.length > 0;
        });
        if (dirty) void p._wvRcPersist();
    }

    async _wvRcClear(): Promise<void> {
        const p = host(this);
        const doc = await p._wvRcLoad();
        p._wvRcOutOfUndo(doc.entries);
        doc.entries = [];
        void p._wvRcPersist();
    }

    /** Zotero 10, at the quit (tabs.ts _wvWindowStoreQuitFlush): a window closed in its last seconds that the
     *  next start brings back (`back`: the documents of each) is not "recently closed". One it does not bring
     *  back stays listed, or it would be nowhere. Guard: test/recently-closed-reopen.spec.js. */
    _wvRcQuitDrop(back: number[][]): void {
        try {
            const p = host(this);
            const doc = p._wvRcDoc;
            if (!doc || !back.length) return;
            const key = (ids: number[]) => ids.map(Number).sort((a, b) => a - b).join(",");
            const keys = new Set(back.map(key));
            const now = Date.now(), before = doc.entries.length;
            doc.entries = doc.entries.filter((e) => !(wvRcIsWindow(e) && e.run === doc.run
                && now - e.closedAt <= QUIT_SERIES_MS && keys.has(key(e.tabs.map((t) => t.itemID)))));
            if (doc.entries.length !== before) void p._wvRcPersist(true);
        }
        catch (e) { Zotero.debug("[Weavero] recently-closed quit err: " + errText(e)); }
    }

    // ---- lifecycle -----------------------------------------------------------

    /** init: the store, the Zotero 11 wraps, View's entry. */
    _wvRcInit(): void {
        const p = host(this);
        p._wvRcLoad().catch((e: unknown) => Zotero.debug("[Weavero] recently-closed load err: " + errText(e)));
        const tag = p._wvWireTag();
        const S = session();
        if (S && wvNativeWindows()) {
            wvWrap(S, "addClosedWindow", WRAP_LAYER, tag, (orig: (...a: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
                try { if (live()) args[0] = lastingState(args[0]); }
                catch (e) { Zotero.logError(e as Error); }
                const r = orig.apply(this, args);
                try {
                    const lp = live();
                    if (lp && lp._wvRcSpent && args[0] && typeof args[0] === "object") lp._wvRcSpent.delete(args[0]);
                    if (lp) { wvClosedMarkAdded(lp); lp._wvRcRecordZState(args[0]); }
                }
                catch (e) {}
                return r;
            });
            wvWrap(S, "addClosedTabs", WRAP_LAYER, tag, (orig: (...a: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
                try { if (live()) args[1] = lastingState(args[1]); }
                catch (e) { Zotero.logError(e as Error); }
                const r = orig.apply(this, args), lp = live();
                if (lp) wvClosedMarkAdded(lp);
                return r;
            });
            // Spent windows (_wvRcOutOfUndo) are passed over: dropped as they come to the top.
            const isSpent = (r: { window?: unknown } | null): boolean => {
                const lp = live(), w = r && r.window;
                return !!(lp && lp._wvRcSpent && w && typeof w === "object" && lp._wvRcSpent.has(w));
            };
            let takeOne: (() => unknown) | null = null;
            wvWrap(S, "getLastClosed", WRAP_LAYER, tag, (orig: (...a: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
                let r = orig.apply(this, args) as { window?: unknown } | null;
                while (takeOne && isSpent(r)) {
                    takeOne();
                    r = orig.apply(this, args) as { window?: unknown } | null;
                }
                return r;
            });
            wvWrap(S, "takeLastClosed", WRAP_LAYER, tag, (orig: (...a: unknown[]) => unknown) => (takeOne = () => orig.call(S), function (this: unknown, ...args: unknown[]) {
                let r = orig.apply(this, args) as { window?: unknown } | null;
                while (isSpent(r)) r = orig.apply(this, args) as { window?: unknown } | null;
                try { const lp = live(); if (lp && r && r.window !== undefined) lp._wvRcForgetPayload(r.window); }
                catch (e) {}
                return r;
            }));
        }
        p._wvRcRegisterViewMenu();
    }

    _wvRcTeardown(): void {
        const p = host(this);
        const S = session();
        if (S) {
            for (const k of ["addClosedWindow", "addClosedTabs"]) {
                try { wvUnwrap(S, k, WRAP_LAYER); }
                catch (e) { Zotero.logError(e as Error); }
            }
            try { wvUnwrap(S, "getLastClosed", WRAP_LAYER); }
            catch (e) {}
            try { wvUnwrap(S, "takeLastClosed", WRAP_LAYER); }
            catch (e) {}
        }
        p._wvRcUnregisterViewMenu();
    }

    // ---- B: View > Recently Closed Windows ------------------------------------

    /** Zotero's PR #5188: at the end of View after a separator, a submenu disabled
     *  when its list is empty, one entry per window (cut at 50 characters), the
     *  newest first here. Under its entries, when the run before this one ended with
     *  windows closed one by one: "Reopen N Windows Closed Before Quitting". Main
     *  windows alike, and Zotero 10's reader windows (`reader/menubar/view`: deprecated on
     *  Zotero 11, whose main windows show those menus too in a reader tab, so twice the same;
     *  G-20261222-2). Guard: test/recently-closed.spec.js "once in a reader tab". */
    _wvRcRegisterViewMenu(): void {
        const p = host(this);
        const MM = (Zotero as unknown as { MenuManager?: { registerMenu?: unknown; unregisterMenu?: unknown } }).MenuManager;
        if (!MM || typeof MM.registerMenu !== "function") return;
        p._wvRcUnregisterViewMenu();
        const winOf = (ctx: WvRcMenuCtx): Window | null => {
            try { return ctx.menuElem.ownerDocument.defaultView; }
            catch (e) { return null; }
        };
        // One snapshot per opening of the submenu: every slot reads the same list.
        let snap: { ev: unknown; list: WvRcEntry[] } = { ev: null, list: [] };
        const listFor = (ev: unknown): WvRcEntry[] => {
            if (snap.ev !== ev || !ev) {
                const lp = live();
                snap = { ev, list: lp ? lp._wvRcShown(true) : [] };
            }
            return snap.list;
        };
        const fallback = () => Zotero.getString("pane.collections.library");
        const slot = (i: number) => ({
            menuType: "menuitem",
            onShowing: (ev: unknown, ctx: WvRcMenuCtx) => {
                try {
                    const e = listFor(ev)[i];
                    if (!e) { ctx.setVisible(false); return; }
                    const el = ctx.menuElem;
                    wvDataLabel(el, wvRcEntryLabel(e, fallback()));
                    el.setAttribute("acceltext", wvRcWhen(e.closedAt, Date.now(), Zotero.locale));
                    el.dataset.wvRcId = e.id;
                    ctx.setVisible(true);
                }
                catch (err) { try { ctx.setVisible(false); } catch (e2) {} }
            },
            onCommand: (_ev: unknown, ctx: WvRcMenuCtx) => {
                try {
                    const lp = live();
                    const id = ctx.menuElem.dataset.wvRcId;
                    if (lp && id) void lp._wvRcReopen(id, winOf(ctx));
                }
                catch (err) { Zotero.debug("[Weavero] recently-closed menu err: " + errText(err)); }
            },
        });
        const beforeQuit = () => ({
            menuType: "menuitem",
            l10nID: "weavero-menu-recently-closed-reopen-before-quit",
            onShowing: (_ev: unknown, ctx: WvRcMenuCtx) => {
                try {
                    const lp = live();
                    const n = lp && lp._wvRcDoc ? wvRcClosedBeforeQuit(lp._wvRcDoc).filter((e) => lp._wvRcLive(e)).length : 0;
                    if (n < 2) { ctx.setVisible(false); return; }
                    wvL10n(ctx.menuElem, "weavero-menu-recently-closed-reopen-before-quit", { count: n });
                    ctx.setVisible(true);
                }
                catch (err) { try { ctx.setVisible(false); } catch (e2) {} }
            },
            onCommand: (_ev: unknown, ctx: WvRcMenuCtx) => {
                try { const lp = live(); if (lp) void lp._wvRcReopenBeforeQuit(winOf(ctx)); }
                catch (err) {}
            },
        });
        const sepBeforeQuit = () => ({
            menuType: "separator",
            onShowing: (_ev: unknown, ctx: WvRcMenuCtx) => {
                try {
                    const lp = live();
                    const n = lp && lp._wvRcDoc ? wvRcClosedBeforeQuit(lp._wvRcDoc).filter((e) => lp._wvRcLive(e)).length : 0;
                    ctx.setVisible(n >= 2);
                }
                catch (err) {}
            },
        });
        // MenuManager stamps its keys onto the menu data: each registration gets
        // its own objects.
        const menus = () => {
            const slots: unknown[] = [];
            for (let i = 0; i < WV_RC_CAP; i++) slots.push(slot(i));
            return [
                {
                    menuType: "separator",
                    onShowing: (_ev: unknown, ctx: WvRcMenuCtx) => {
                        try {
                            ctx.menuElem.dataset.wvMenubar = "recently-closed-sep";
                        }
                        catch (e) {}
                    },
                },
                {
                    menuType: "submenu",
                    l10nID: "weavero-menu-view-recently-closed-windows",
                    onShowing: (_ev: unknown, ctx: WvRcMenuCtx) => {
                        try {
                            const lp = live();
                            ctx.menuElem.dataset.wvMenubar = "recently-closed";
                            ctx.setEnabled(!!lp && lp._wvRcShown(true).length > 0);
                        }
                        catch (e) { try { ctx.setEnabled(false); } catch (e2) {} }
                    },
                    menus: [...slots, sepBeforeQuit(), beforeQuit()],
                },
            ];
        };
        const ids: string[] = [];
        const view = menus();
        const regs: Array<[string, string, unknown[]]> = [["weavero-menubar-view-recently-closed", "main/menubar/view", view]];
        if (!wvNativeWindows()) regs.push(["weavero-menubar-reader-view-recently-closed", "reader/menubar/view", menus()]);
        for (const [menuID, target, m] of regs) {
            try {
                const id: unknown = wvMMRegister(MM, { menuID, pluginID: "weavero@mjthoraval", target, menus: m });
                if (typeof id === "string" && id) ids.push(id);
            }
            catch (e) { Zotero.debug("[Weavero] recently-closed menu " + target + " err: " + errText(e)); }
        }
        p._wvRcMenuIDs = ids;
        // The unwrapped menu data, for the spec (a synthetic command never reaches
        // MenuManager's listener: test/menubar-window-entries.spec.js's route).
        p._wvRcMenus = { view };
    }

    _wvRcUnregisterViewMenu(): void {
        const p = host(this);
        const MM = (Zotero as unknown as { MenuManager?: { unregisterMenu?: (key: string) => unknown } }).MenuManager;
        for (const id of (p._wvRcMenuIDs || [])) {
            try { wvMMUnregister(MM, id); }
            catch (e) {}
        }
        p._wvRcMenuIDs = [];
        p._wvRcMenus = null;
    }

    // ---- C: the section of List All Tabs ----------------------------------------

    /** A "Recently Closed" section right above Saved Windows (the plan's C; the
     *  family of Saved Windows and saved groups: collapsed boxes, the documents
     *  inside, ↗ reopens). Rebuilt on every refresh of the panel. */
    _wvRecentlyClosedMenuSection(panel: Element): void {
        const p = host(this);
        try {
            if (!p._wvRcLoaded) {
                p._wvRcLoad().then(() => {
                    try { const lp = live(); if (lp && lp._wvRcShown(false).length) lp._wvRecentlyClosedMenuSection(panel); }
                    catch (e) {}
                }).catch(() => {});
            }
            const doc = panel.ownerDocument;
            const pnl = panel as Element & { _tabsList?: Element; hidePopup?: () => void; refreshList?: () => void };
            const list = pnl._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
            if (!list) return;
            for (const el of Array.from(list.querySelectorAll(".wv-rc-holder"))) el.remove();
            const entries = p._wvRcShown(false);
            if (!entries.length) return;
            p._wvEnsureSavedWindowStyles(doc);
            p._wvRcEnsureStyles(doc);
            // Where Saved Windows go (tabs.ts _wvSavedWindowsMenuSection): the current
            // session's block, else the list; right above them.
            const body = list.querySelector(".wv-cursess-scope > .wv-sess-body");
            const container = body || list;
            const holder = wvHtmlEl(doc, "div") as HTMLElement;
            holder.className = "wv-rc-holder";
            holder.id = "wv-rc-holder";
            const saved = container.querySelector(":scope > .wv-savedwin-holder");
            container.insertBefore(holder, saved || null);
            const hdr = wvHtmlEl(doc, "div") as HTMLElement;
            hdr.className = "wv-savedwin-sechdr wv-rc-sechdr";
            hdr.textContent = wvStr("weavero-recently-closed-header");
            holder.appendChild(hdr);
            hdr.addEventListener("contextmenu", (ev: MouseEvent) => {
                try {
                    ev.preventDefault(); ev.stopPropagation();
                    const lp = live();
                    if (lp) lp._wvRcHeaderMenu(doc, pnl, ev);
                }
                catch (e) {}
            });
            const libName = Zotero.getString("pane.collections.library");
            const now = Date.now();
            p._wvRcSeeded = p._wvRcSeeded || new Set();
            p._wvTabsMenuCollapsedWindows = p._wvTabsMenuCollapsedWindows || new Set();
            for (const e of entries) {
                const sec = p._wvRcSection(e, libName, pnl);
                const kp = "rc|" + e.id;
                // Collapsed by default, once per entry: the twisty's choice then sticks.
                const key = kp + "|" + sec.label;
                if (!p._wvRcSeeded.has(key)) { p._wvRcSeeded.add(key); p._wvTabsMenuCollapsedWindows.add(key); }
                const before = holder.querySelectorAll(".wv-rc-scope").length;
                p._wvTabsMenuRenderSections(doc, holder, panel, [sec],
                    { header: "wv-rc-winhdr", row: "wv-rc-tabrow", lib: "wv-rc-liblbl", scope: "wv-rc-scope wv-savedwin-scope" }, kp);
                const scope = holder.querySelectorAll(".wv-rc-scope")[before] as HTMLElement | undefined;
                if (scope) p._wvRcDecorate(doc, scope, e, pnl, now);
            }
        }
        catch (e) { Zotero.debug("[Weavero] _wvRecentlyClosedMenuSection err: " + errText(e)); }
    }

    _wvRcSection(e: WvRcEntry, libName: string, panel: Element & { hidePopup?: () => void }): WvRcSection {
        const rows: WvRcRow[] = [];
        for (const t of e.tabs) {
            const got = wvTabsMenuItemOf(t.itemID);
            if (!got) continue;
            const item = got === "unloaded" ? null : got;
            const iid = t.itemID, isNote = t.isNote;
            rows.push(Object.assign({},
                item ? { item } : wvTabsMenuUnloadedRow(iid, t.title),
                {
                    title: t.title || (item ? String(item.getDisplayTitle() || "") : ""),
                    // One document, added where Zotero opens it: the entry stays.
                    onClick: () => {
                        try {
                            // The window of this list, not the focused one. A Zotero 10 reader window has
                            // no pane for notes, and Zotero 10's Reader.open takes no window.
                            const own = panel.ownerDocument.defaultView as (Window & { ZoteroPane?: unknown }) | null;
                            const window = own && own.ZoteroPane ? own : undefined;
                            if (isNote) {
                                const mw = (window || Zotero.getMainWindow()) as (Window & { ZoteroPane?: { openNote?(id: number, o: { openInWindow: boolean }): void } }) | null;
                                if (mw && mw.ZoteroPane && mw.ZoteroPane.openNote) mw.ZoteroPane.openNote(iid, { openInWindow: false });
                            }
                            else {
                                (Zotero.Reader as unknown as { open(id: number, loc: null, o: object): unknown }).open(iid, null, { openInWindow: false, allowDuplicate: true, window });
                            }
                        }
                        catch (er) {}
                    },
                }));
        }
        const id = e.id;
        const reopen = () => {
            try { if (panel.hidePopup) panel.hidePopup(); }
            catch (er) {}
            const lp = live();
            if (lp) void lp._wvRcReopen(id, panel.ownerDocument.defaultView);
        };
        return {
            label: wvRcEntryLabel(e, libName),
            tabs: rows,
            kind: e.kind === "reader" ? "reader" : "main",
            iconType: e.kind === "group" ? "none" : undefined,
            // A main window's library row reopens the window, as a saved window's
            // row brings its library forward.
            libraryTab: e.kind === "main" ? { title: libName, iconFullClass: "icon icon-css icon-library tab-icon", onClick: reopen } : null,
        };
    }

    /** The time closed, a group's colour, ↗ and the right-click menu, on a box's header. */
    _wvRcDecorate(doc: Document, scope: HTMLElement, e: WvRcEntry, panel: Element & { hidePopup?: () => void }, now: number): void {
        const p = host(this);
        const hdr = scope.querySelector(".wv-rc-winhdr") as HTMLElement | null;
        if (!hdr) return;
        scope.dataset.wvRcId = e.id;
        if (e.kind === "group") {
            const s = e.stack as WvRcStackEntry;
            const dot = wvHtmlEl(doc, "span") as HTMLElement;
            dot.className = "wv-tgmenu-dot";
            dot.style.background = "transparent";
            const hex = p._tabGroupColorHex ? p._tabGroupColorHex(s && s.color) : "";
            if (hex) dot.style.border = "2px solid " + hex;
            hdr.insertBefore(dot, hdr.firstChild);
        }
        const when = wvHtmlEl(doc, "span", "wv-rc-when", wvRcWhen(e.closedAt, now, Zotero.locale)) as HTMLElement;
        hdr.appendChild(when);
        const btn = wvHtmlEl(doc, "span", "wv-savedwin-reopen", "↗") as HTMLElement;
        btn.setAttribute("title", wvStr("weavero-recently-closed-reopen"));
        const id = e.id;
        btn.addEventListener("click", (ev: MouseEvent) => {
            try {
                ev.stopPropagation(); ev.preventDefault();
                try { if (panel.hidePopup) panel.hidePopup(); }
                catch (er) {}
                const lp = live();
                if (lp) void lp._wvRcReopen(id, doc.defaultView);
            }
            catch (er) {}
        });
        hdr.appendChild(btn);
        hdr.addEventListener("contextmenu", (ev: MouseEvent) => {
            try {
                ev.preventDefault(); ev.stopPropagation();
                const lp = live();
                if (!lp) return;
                const pop = lp._wvRcFreshPopup(doc);
                wvMenuItem(doc, { l10n: { id: "weavero-menu-window-reopen" }, onCommand: () => {
                    try { if (panel.hidePopup) panel.hidePopup(); }
                    catch (er) {}
                    const l2 = live();
                    if (l2) void l2._wvRcReopen(id, doc.defaultView);
                } }, pop);
                wvMenuItem(doc, { l10n: { id: "weavero-menu-recently-closed-remove" }, onCommand: async () => {
                    const l2 = live();
                    if (!l2) return;
                    await l2._wvRcRemoveEntry(id);
                    l2._wvTabsMenuRefreshOpenPanel();
                } }, pop);
                (pop as Element & { openPopupAtScreen(x: number, y: number, ctx: boolean): void }).openPopupAtScreen(ev.screenX, ev.screenY, true);
            }
            catch (er) {}
        });
    }

    /** The section header's right-click: the windows closed before quitting, and
     *  Clear Recently Closed. */
    _wvRcHeaderMenu(doc: Document, panel: Element & { hidePopup?: () => void }, ev: MouseEvent): void {
        const p = host(this);
        const pop = p._wvRcFreshPopup(doc);
        const n = p._wvRcDoc ? wvRcClosedBeforeQuit(p._wvRcDoc).filter((e) => p._wvRcLive(e)).length : 0;
        if (n >= 2) {
            wvMenuItem(doc, { l10n: { id: "weavero-menu-recently-closed-reopen-before-quit", args: { count: n } }, onCommand: () => {
                try { if (panel.hidePopup) panel.hidePopup(); }
                catch (er) {}
                const l2 = live();
                if (l2) void l2._wvRcReopenBeforeQuit(doc.defaultView);
            } }, pop);
        }
        wvMenuItem(doc, { l10n: { id: "weavero-menu-recently-closed-clear" }, onCommand: async () => {
            const l2 = live();
            if (!l2) return;
            await l2._wvRcClear();
            l2._wvTabsMenuRefreshOpenPanel();
        } }, pop);
        (pop as Element & { openPopupAtScreen(x: number, y: number, ctx: boolean): void }).openPopupAtScreen(ev.screenX, ev.screenY, true);
    }

    _wvRcFreshPopup(doc: Document): Element {
        const old = doc.getElementById("wv-rc-context");
        if (old) old.remove();
        const pop = (doc as Document & { createXULElement(n: string): Element }).createXULElement("menupopup");
        pop.id = "wv-rc-context";
        (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
        return pop;
    }

    _wvRcEnsureStyles(doc: Document): void {
        const css = [
            /* The time closed, after the name: muted, like a count. */
            ".wv-rc-when { margin-inline-start: 6px; font-weight: 400; opacity: 0.6; font-size: 0.9em; white-space: nowrap; }",
        ].join("\n");
        const old = doc.getElementById("wv-rc-styles");
        if (old && old.textContent === css) return;
        if (old) old.remove();
        const style = wvHtmlEl(doc, "style") as HTMLElement;
        style.id = "wv-rc-styles";
        style.textContent = css;
        (doc.head || doc.documentElement).appendChild(style);
    }
}

const _recentlyClosedDescriptors = Object.getOwnPropertyDescriptors(_RecentlyClosedMixin.prototype);
delete (_recentlyClosedDescriptors as { constructor?: unknown }).constructor;
export const recentlyClosedMethods = _recentlyClosedDescriptors;

// ---- hooks for the modules that see the closes ------------------------------

/** tabs.ts _wvClosedPush: a reader window or a group went on Weavero's stack. */
export function wvRcOnStackPush(plugin: unknown, entry: unknown): void {
    try { const p = host(plugin); if (typeof p._wvRcRecordStack === "function") p._wvRcRecordStack(entry); }
    catch (e) {}
}

/** tabs.ts _wvClosedReopenLast: Ctrl+Shift+T took an entry off Weavero's stack. */
export function wvRcOnStackTaken(plugin: unknown, entry: unknown): void {
    try {
        const p = host(plugin), s = entry as WvRcStackEntry | null;
        if (s && s.kind === "readerWindow") unnote(p, s.tabs || []);
        if (typeof p._wvRcForgetPayload === "function") p._wvRcForgetPayload(entry);
    }
    catch (e) {}
}

/** window-closing.ts: a Zotero 10 main window unloads. Resolves the live
 *  plugin at the event (the listener outlives a reload). */
export function wvRcOnManagedMainUnload(win: Window): void {
    try { const lp = live(); if (lp) lp._wvRcRecordManagedMain(win); }
    catch (e) {}
}
