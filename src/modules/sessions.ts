import { wvInjectStyle } from "../lib/style";
import { WV_PP_ICON_CSS } from "./people";
import { WV_SG_ICON_CSS } from "./suggested";
import { WV_LO_ICON_CSS } from "./libover";
import { WV_SESSION_AMBER_RGB } from "./constants";
import { wvStoreWrite, wvStoreRead } from "../lib/store";
import { wvUnsavedAfter, wvUnsavedNotice, wvUnsavedOver } from "../lib/unsaved";
import { wvTimeout, wvClearTimeout, wvSleep } from "../lib/timers";
import { wvTabItemRef } from "../lib/load-items";
import { wvOnlyTabType, wvRestoreRunning, wvSessionRestoreDone, wvZoteroSession } from "../lib/tab-session";
import { wvNoticeClose } from "../lib/notice";
import type { WvWTSavedTab, WvWTEntry, WvWTKeptWindow } from "./reader";
import { wvMenuItem } from "../lib/menu";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvIsLibraryTabID, wvMainItemsOpen, wvMainWins, wvNativeWindows, wvOpenLibraryView, wvLastMainWindow, wvSelectLibraryTab, wvWindowDocs, wvWindowLeaving, wvWindowPutAway, wvZoteroPinsTabs } from "../lib/windows";
import { wvL10n, wvStr, wvDataLabel } from "../lib/l10n";
import { wvTabsMenuItemOf, wvTabsMenuUnloadedRow } from "../lib/tabs-rows";
import { wvLivePlugin } from "../lib/live";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvSessionTargets, wvSessionMovableIds, wvSessionAppendRecords, wvSessionUndoAppend } from "../lib/session-move";
import type { WvSessionEntry, WvSessionTargetOptions, WvMoveTabInfo, WvSessionRecord, WvSessionTabRecord, WvSessionWindowRecord } from "../lib/session-move";
import type { WvWindowStoreHold } from "../lib/windows";
import { wvSavedIsDoc, wvSavedTabKeyed, type WvSavedDocTab } from "../lib/saved-windows";
import { wvStartRepairOn, wvStartRepairOver, wvWithOwedTabs } from "../lib/start-repair";
import { wvKeepGroupsKnown, wvKeepId, wvKeepNothing, wvKeepSame, type WvKeepGroup, type WvKeepSession } from "../lib/session-keep";

// Module: named TAB SESSIONS — capture the set of open tabs across all main
// windows into a NAMED session, and switch between sessions (close the current
// reader/note tabs, reopen the saved set).
//
// Distinct from the internal `_wvWindowStore*` plumbing in modules/tabs.ts
// (file `weavero/windows.json`), which persists Weavero's OWN auxiliary windows
// (dev main windows + reader windows) so they reopen across a restart. That one
// is plumbing; THIS is the user-facing feature the "switch between sets of tabs"
// request asked for. The methods here use the `_wvTabSession*` prefix and a
// separate store file (`weavero/tab-sessions.json`).
//
// Storage doc captures the full window TOPOLOGY:
//   { version: 1, sessions: [ { id, name, created, modified,
//       windows: [ { kind: "main"|"reader",
//           tabs: [ { type:"reader"|"note", title, libraryID, itemKey,
//                     location, selected, pinned? } ],
//           geom?,                                // _wvWindowGeom shape (2026-07-15)
//           collection?, columnPrefs? } ] } ] }   // main windows only
// Every main window and every reader window is one `windows` entry, in order.
// A main window also carries `collection` (the selected library/collection
// tree-row id, e.g. "L1"/"C123") and `columnPrefs` (the items-tree column
// layout + sort — Zotero's per-dataKey `_columnPrefs`).
// `location` is { pageIndex } for PDFs — informational + lets a restored session
// win over the live last-page if the doc was moved elsewhere meanwhile.
// EPUB/snapshot/note records carry no location; reopening returns them to
// Zotero's own remembered position automatically. Legacy flat-`tabs` sessions
// are migrated to one main window on load. Mirrors the bookmarks file-store:
// atomic serialized writes, corrupt-file backup, cached in-memory doc so the
// menu can read the list synchronously.
//
// Restore semantics (user-chosen): SWITCH = record the current workspace in
// its session (with none current, as a session of its own: lib/session-keep.ts),
// tear down the current workspace (close every reader/note tab in every main window + close every
// reader window), then RECONSTRUCT the saved topology — the primary main window
// in place, extra main windows via the dev-window spawn queue, and reader
// windows via Zotero.Reader.open(openInWindow) + the `_wvWTRestoreMap` augment
// path (the same machinery startup restore uses).
//
// UI: a "Sessions" section in the "List all tabs" dropdown panel (mirrors the
// Tab Groups section) — a "+ New session" row (fresh empty workspace; the
// current session stays in the list), the current session's header, then one
// row per saved session (left-click switches, right-click renames/deletes).
// There is no explicit Save/Overwrite: the current session always holds the
// live tabs (tracking flushes them). Rendered by `_wvTabSessionsMenuSection`,
// hooked into the panel-refresh path in tabs.ts.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

declare const Zotero: any;
declare const Services: any;
declare const PathUtils: any;
declare const IOUtils: any;
/** Reserved id for the automatic session: what was open when no session was current yet. Never written over. */
const WV_TABSESSION_AUTOSAVE_ID = "__wv_autosave__";

/** Orders for the saved-session list (pref `weavero.sessionSort`, MJT
 *  2026-09-29). "created" is the default: the stored (creation) order, newest
 *  first -- the list was oldest first, the bare stored order, until then. */
const WV_TABSESSION_SORTS: Array<{ id: string }> = [
    { id: "created" },
    { id: "name" },
    { id: "lastUsed" },
];
const WV_TABSESSION_SORT_DEFAULT = "created";

// ---- Move Tab > Move to Session: what the move reads of Zotero's objects ----

/** A main-window tab (Zotero_Tabs._tabs) or a Weavero reader-window tab
 *  (`_wvWT.tabs`, Zotero 9/10): the fields the move reads. */
interface WvMvTab {
    id: string;
    type?: string;
    title?: string;
    pinned?: boolean;
    movable?: boolean;
    itemID?: number;
    data?: { itemID?: number };
}

interface WvMvTabs {
    _tabs: WvMvTab[];
    _history?: unknown[];
    close(ids: string[], opts?: { skipHistory?: boolean; skipFocus?: boolean }): void;
}

/** The window a Move to Session acts on: a main window, or a Weavero reader
 *  window (Zotero 9/10). */
interface WvMvWin {
    closed?: boolean;
    Zotero_Tabs?: WvMvTabs;
    _wvWT?: { tabs: WvMvTab[]; activeId?: string };
}

/** The document calls the session menus make (a chrome document). */
interface WvMvDoc {
    createXULElement(name: string): Element;
    getElementById(id: string): Element | null;
}

/** What a Move to Session did: `refused` names why nothing moved ("" = it ran). */
export interface WvMoveToSessionResult { moved: number; skipped: number; refused: string }

/** One tab on its way out: its live tab and the record it leaves in the target. */
interface WvMvMoving { tab: WvMvTab; rec: WvSessionTabRecord }

class _TabSessionsMixin {
    [k: string]: any;

    // ---- Enable gate -------------------------------------------------------

    /** On unless explicitly disabled; cascades from the Tabs-and-Windows
     *  master toggle so it disappears with the rest of that section. */
    _wvGetEnableTabSessions() {
        try {
            if (!(this as any)._getTabsAndWindowsMaster()) return false;
            const v = Zotero.Prefs.get("weavero.enableTabSessions");
            return v === undefined ? true : !!v;
        } catch (e) { return true; }
    }

    // ---- File-backed store -------------------------------------------------

    _wvTabSessionDir() {
        return PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    }

    _wvTabSessionPath() {
        return PathUtils.join(this._wvTabSessionDir(), "tab-sessions.json");
    }

    _wvTabSessionNormalize(doc: any) {
        if (!doc || typeof doc !== "object" || !Array.isArray(doc.sessions)) {
            return { version: 1, sessions: [] };
        }
        doc.version = 1;
        doc.sessions = doc.sessions
            .filter((s: any) => s && typeof s === "object" && typeof s.id === "string")
            .map((s: any) => {
                // Canonicalize to the window-topology shape. Legacy sessions
                // carried a flat `tabs` array → one main window.
                if (!Array.isArray(s.windows)) {
                    s.windows = [{ kind: "main", tabs: Array.isArray(s.tabs) ? s.tabs : [] }];
                }
                delete s.tabs;
                return s;
            });
        return doc;
    }

    /** Load tab-sessions.json into `_wvTabSessionDoc` once (cached promise).
     *  Missing → fresh; corrupt → backed up to `*.corrupt-<ts>` + start
     *  clean; UNREADABLE (a lock, antivirus, sync) → kept, and the store is
     *  read-only this session -- one catch used to move it aside and the
     *  auto-save slot then overwrote the user's sessions with an empty file
     *  (lib/store.ts, survey 2026-10-06 §3.4). */
    _wvTabSessionInit() {
        if (this._wvTabSessionInitPromise) return this._wvTabSessionInitPromise;
        this._wvTabSessionInitPromise = (async () => {
            const path = this._wvTabSessionPath();
            const r = await wvStoreRead(path, { guard: true });
            if (r.status === "ok") {
                // JSON, with no list of sessions in it: a copy first, as the saved windows (tabs.ts
                // _wvSavedWindowsInit); no copy, read-only (review j7-upgrade 7, 2026-12-24).
                const odd = !r.doc || !Array.isArray(r.doc.sessions), kept = odd && await this._bmSetAside(path);
                if (odd && !kept) this._wvTabSessionReadOnly = true;
                try { this._wvTabSessionDoc = this._wvTabSessionNormalize(r.doc); if (kept) void this._wvTabSessionPersist(true); }
                catch (e) {
                    const bak = path + ".corrupt-" + Date.now();
                    try { await IOUtils.move(path, bak); } catch (_) { this._wvTabSessionReadOnly = true; }   // still there: never written over
                    Zotero.debug("[Weavero] tab-sessions.json unreadable, backed up to " + bak + ": " + e);
                    this._wvTabSessionDoc = { version: 1, sessions: [] };
                }
            }
            else {
                if (r.status === "io-error") {
                    Zotero.debug("[Weavero] tab-sessions.json could not be read (kept; store is READ-ONLY this session): " + r.error);
                    this._wvTabSessionReadOnly = true;
                }
                this._wvTabSessionDoc = { version: 1, sessions: [] };
            }
            // The session bookmarks drawn before the load were "cannot tell": redraw them.
            try { this._wvSessBmSessionsChanged(); } catch (e) {}
            return this._wvTabSessionDoc;
        })();
        return this._wvTabSessionInitPromise;
    }

    /** Synchronous read of the in-memory list (empty until init resolves). */
    _wvTabSessionList() {
        return (this._wvTabSessionDoc && this._wvTabSessionDoc.sessions) || [];
    }

    /** The user-visible sessions (the auto-save slot is rendered separately). */
    _wvTabSessionNamedList() {
        return this._wvTabSessionList().filter((s: any) => s.id !== WV_TABSESSION_AUTOSAVE_ID);
    }

    // ---- Sort order of the saved-session list ------------------------------

    _wvTabSessionSortMode(): string {
        let v: any = WV_TABSESSION_SORT_DEFAULT;
        try { v = Zotero.Prefs.get("weavero.sessionSort"); } catch (e) {}
        return WV_TABSESSION_SORTS.some(o => o.id === v) ? v : WV_TABSESSION_SORT_DEFAULT;
    }

    /** A sort's name (weavero.ftl weavero-menu-session-sort, $sort). */
    _wvTabSessionSortLabel(mode: string): string {
        const o = WV_TABSESSION_SORTS.find(x => x.id === mode);
        return o ? wvStr("weavero-menu-session-sort", { sort: o.id }) : String(mode);
    }

    /** A kind starts in its natural direction; changing kind clears the flag
     *  (a reversed Name order carried over to Created would surprise). */
    _wvTabSessionSetSortMode(mode: string) {
        try {
            if (!WV_TABSESSION_SORTS.some(o => o.id === mode)) return;
            if (mode !== this._wvTabSessionSortMode()) this._wvTabSessionSetSortReverse(false);
            Zotero.Prefs.set("weavero.sessionSort", mode);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionSetSortMode err: " + e); }
    }

    /** "Reverse order" (MJT 2026-09-29): flips the current kind's direction. */
    _wvTabSessionSortReverse(): boolean {
        try { return Zotero.Prefs.get("weavero.sessionSortReverse") === true; } catch (e) { return false; }
    }

    _wvTabSessionSetSortReverse(on: boolean) {
        try { Zotero.Prefs.set("weavero.sessionSortReverse", !!on); }
        catch (e) { Zotero.debug("[Weavero] _wvTabSessionSetSortReverse err: " + e); }
    }

    /** The direction a kind currently runs in, for the arrow chip: "asc" is
     *  oldest first / A to Z / least recent first. Name is naturally
     *  ascending; the two dates are naturally descending (newest / most
     *  recent first, MJT 2026-09-29); the reverse flag flips whichever it is. */
    _wvTabSessionSortDirInfo(mode: string, reverse: boolean): { asc: boolean; arrow: string; label: string } {
        const asc = mode === "name" ? !reverse : !!reverse;
        // weavero.ftl weavero-session-sort-order, $order.
        const orders: any = {
            created: ["oldest", "newest"],
            name: ["az", "za"],
            lastUsed: ["leastRecent", "mostRecent"],
        };
        const pair = orders[mode] || ["ascending", "descending"];
        return { asc, arrow: asc ? "↑" : "↓", label: wvStr("weavero-session-sort-order", { order: asc ? pair[0] : pair[1] }) };
    }

    /** "Last used" = the last time the session was the active one (`lastUsed`,
     *  stamped on activation and on every tracking flush). Sessions from before
     *  the stamp fall back to `modified` (their last flush), then `created`. */
    _wvTabSessionUsedAt(s: any): number {
        const v = s && (s.lastUsed || s.modified || s.created);
        return typeof v === "number" && isFinite(v) ? v : 0;
    }

    /** A session timestamp as Zotero's own Date Added / Modified columns
     *  render it (toLocaleString, comma included); `short` = time only when
     *  the date is today, as the annotations pane's date line. "" when there
     *  is no usable stamp. */
    _wvTabSessionDateLabel(ts: any, short: boolean): string {
        if (typeof ts !== "number" || !isFinite(ts) || ts <= 0) return "";
        try {
            const d = new Date(ts);
            if (short) {
                const now = new Date();
                const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
                if (sameDay) return d.toLocaleTimeString();
            }
            return d.toLocaleString();
        } catch (e) { return ""; }
    }

    /** A sorted COPY of `list`. The stored order is never rewritten: it IS the
     *  creation order (oldest first) and the tie-breaker of the other two
     *  (Array#sort is stable). Created shows it newest first (MJT 2026-09-29);
     *  names compare locale-aware, numeric ("Session 2" before "Session 10")
     *  and case-insensitive; last used is most recent first. `reverse`
     *  (default: the pref) flips the whole result, ties included. */
    _wvTabSessionSorted(list: any[], mode?: string, reverse?: boolean): any[] {
        const out = (list || []).slice();
        const m = mode || this._wvTabSessionSortMode();
        try {
            if (m === "name") {
                let coll: any = null;
                try { coll = new Intl.Collator(Zotero.locale || undefined, { numeric: true, sensitivity: "base" }); } catch (e) {}
                const key = (s: any) => String((s && s.name) || "");
                out.sort((a, b) => coll ? coll.compare(key(a), key(b)) : key(a).localeCompare(key(b)));
            }
            else if (m === "lastUsed") {
                out.sort((a, b) => this._wvTabSessionUsedAt(b) - this._wvTabSessionUsedAt(a));
            }
            else if (m === "created") {
                out.reverse();   // the stored order is oldest first; newest first is the natural view
            }
            if (reverse === undefined ? this._wvTabSessionSortReverse() : !!reverse) out.reverse();
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionSorted err: " + e); }
        return out;
    }

    /** Zotero 11 pins the library tab of a window it opens fresh with no other
     *  main window open (zoteroPane.js openInitialLibraryTab, `pinned:
     *  _isFirstWindow`), and at startup that of a saved session's ONLY main
     *  window, unless it has a pinned tab or the user unpinned that tab
     *  (session.js pinOnlyWindowLibraryTab; pinning since zotero 0883f08887,
     *  11.0-beta.5). Weavero's named sessions get a pin too, ONCE, by MJT's
     *  rule rather than Zotero's (every session's first window, not only a
     *  session of one window): the first time Weavero runs
     *  on a Zotero that pins, each session's first window with a library comes
     *  back with its library tab pinned (`pinHome`); the store then says so
     *  (`zpin`), and every session saved afterwards keeps what the user had
     *  (MJT 2026-11-22: "Apply the pin from Zotero the first time installed.
     *  Then keep the user choice."). Guard: test/session-pins.spec.js. */
    async _wvTabSessionMigrateZoteroPins(): Promise<boolean> {
        const doc = this._wvTabSessionDoc;
        if (!doc || doc.zpin || this._wvTabSessionReadOnly || !wvZoteroPinsTabs()) return false;
        for (const s of doc.sessions || []) {
            const first = (Array.isArray(s.windows) ? s.windows : []).find((w: any) => w && w.kind === "main" && !w.noLibrary);
            if (!first) continue;
            if (Array.isArray(first.libraryTabs) && first.libraryTabs.length) { if (first.libraryTabs[0]) first.libraryTabs[0].pinned = true; }
            else first.pinHome = true;
        }
        doc.zpin = 1;
        await this._wvTabSessionPersist(true);
        return true;
    }

    /** Atomic, serialized write of the current doc to disk (lib/store.ts). A change that is
     *  not saved is said once (lib/unsaved.ts); `silent`: not the user's own, nothing to say. */
    _wvTabSessionPersist(silent?: boolean): Promise<void> {
        if (!this._wvTabSessionDoc) return Promise.resolve();
        if (this._wvTabSessionReadOnly) {
            Zotero.debug("[Weavero] tab-sessions persist skipped: store is read-only (unreadable at load)");
            if (!silent) this._wvTabSessionUnsavedSay();
            return Promise.resolve();
        }
        this._wvTabSessionWriteChain = wvUnsavedAfter(this, "sessions", "weavero-backups-store-sessions", !!silent,
            wvStoreWrite(this._wvTabSessionPath(), this._wvTabSessionDoc, { report: true }));
        // Every session write passes here (the active id, a rename, a delete): the
        // session bookmarks redraw when what they show changed (session-bookmarks.ts).
        try { this._wvSessBmSessionsChanged(); } catch (e) {}
        return this._wvTabSessionWriteChain;
    }

    /** The same write, answering whether it reached the disk: `_wvTabSessionPersist`
     *  resolves whatever happened (wvStoreWrite never rejects, and a read-only store
     *  is skipped silently), so a caller that must not act on a write that failed --
     *  Move to Session closes tabs only once their records are on disk -- asks here.
     *  False for a read-only store. */
    async _wvTabSessionPersistReport(): Promise<boolean> {
        if (!this._wvTabSessionDoc || this._wvTabSessionReadOnly) return false;
        const p = wvStoreWrite(this._wvTabSessionPath(), this._wvTabSessionDoc, { report: true });
        this._wvTabSessionWriteChain = p;
        try { this._wvSessBmSessionsChanged(); } catch (e) {}
        const r = await p;
        if (r && r.ok) wvUnsavedOver(this, "sessions");
        return !!(r && r.ok);
    }

    _wvTabSessionNewId() {
        return "wvts-" + Date.now().toString(36) + "-"
            + Math.floor(Math.random() * 1e6).toString(36);
    }

    /** Default "Session YYYY-MM-DD HH:MM", in the UI language when created
     *  (a stored name: nothing recognises it by its words). */
    _wvTabSessionDefaultName() {
        try {
            const d = new Date();
            const p = (n: number) => String(n).padStart(2, "0");
            return wvStr("weavero-session-default-name", { date: d.getFullYear() + "-" + p(d.getMonth() + 1) + "-"
                + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) });
        } catch (e) { return wvStr("weavero-session-unnamed"); }
    }

    // ---- Capture -----------------------------------------------------------
    // A session captures the full window TOPOLOGY: an ordered `windows` array,
    // each `{ kind: "main"|"reader", tabs: [...] }`. Every main window and every
    // reader window contributes one entry, so reconstruction can recreate the
    // layout. Tab record: { type:"reader"|"note", title, libraryID, itemKey,
    // location, selected, pinned? }.

    /** Build one session tab record from a resolved item. `groupId` is the
     *  tab's Weavero tab-group stamp (so groups are session-specific). */
    _wvTabSessionMakeRecord(base: string, title: any, item: any, selected: boolean, pinned: boolean, groupId?: any) {
        let location: any = null;
        if (base === "reader") {
            try {
                const pi = item.getAttachmentLastPageIndex && item.getAttachmentLastPageIndex();
                if (Number.isInteger(pi)) location = { pageIndex: pi };
            } catch (_) {}
        }
        const rec: any = {
            type: base,
            title: typeof title === "string" ? title : "",
            libraryID: item.libraryID,
            itemKey: item.key,
            location,
            selected: !!selected,
        };
        if (pinned) rec.pinned = true;
        if (groupId) rec.groupId = groupId;
        return rec;
    }

    /** This tab's tab-group stamp, or null. */
    _wvTabSessionTabGroupId(t: any) {
        try {
            return (typeof (this as any)._wvTabGroupStamp === "function")
                ? ((this as any)._wvTabGroupStamp(t) || null) : null;
        } catch (e) { return null; }
    }

    /** A main-window Zotero tab → record (reader/note only), else null. */
    _wvTabSessionRecordFromMainTab(t: any, selID: any) {
        try {
            if (!t || typeof t.type !== "string") return null;
            const base = t.type.replace(/-(unloaded|reloaded|loading)$/, "");
            if (base !== "reader" && base !== "note") return null;
            const itemID = t.data && t.data.itemID;
            if (!itemID) return null;
            const item = wvTabItemRef(itemID);
            if (!item) return null;
            // Pinned too: main-window pins live in the global pin list, and a session
            // recorded none, so a switch away and back lost them (transition test
            // 2026-11-07, on 11.0-beta.3 and on zotero#6035 alike).
            // Where Zotero pins any tab (b08cc35a50) the pin is the tab's own; the
            // restore puts it back through Weavero's store, which the next apply
            // hands to Zotero (_wvApplyZoteroPins).
            let pinned = false;
            try {
                pinned = (typeof t.pinned === "boolean" && wvZoteroPinsTabs())
                    ? t.pinned : !!(this as any)._pinnedTabsHas(item.libraryID, item.key);
            } catch (e) {}
            return this._wvTabSessionMakeRecord(base, t.title, item,
                selID != null && t.id === selID, pinned, this._wvTabSessionTabGroupId(t));
        } catch (e) { return null; }
    }

    /** A Weavero reader-window tab (`_wvWT.tabs`, unloaded ones too) -> record,
     *  else null. Its title is "" (the window's strip keeps none worth saving). */
    _wvTabSessionRecordFromWTTab(t: WvMvTab, selected: boolean) {
        try {
            const iid = t && t.itemID;
            if (iid == null) return null;
            const item = wvTabItemRef(iid);
            if (!item) return null;
            const base = (item.isNote ? item.isNote() : (t as { type?: string }).type === "note") ? "note" : "reader";
            return this._wvTabSessionMakeRecord(base, "", item, selected, !!t.pinned, this._wvTabSessionTabGroupId(t));
        } catch (e) { return null; }
    }

    /** Capture one reader window's tabs. Weavero multi-tab windows expose
     *  `_wvWT.tabs` (covers UNLOADED tabs too); a plain native reader window
     *  falls back to its live `Zotero.Reader._readers` instance. */
    _wvTabSessionCaptureReaderWindow(w: any) {
        const tabs: any[] = [];
        try {
            const st = w && w._wvWT;
            const c = w && this._wvWTComingOf(w);
            if (c) tabs.push(...this._wvTabSessionEntryRecords(c.headID, c.entry));   // its first document still loads
            else if (st && Array.isArray(st.tabs) && st.tabs.length) {
                for (const t of st.tabs) {
                    const rec = this._wvTabSessionRecordFromWTTab(t, st.activeId === t.id);
                    if (rec) tabs.push(rec);
                }
                // Saved tabs still to come back, or that could not (reader.ts _wvWTSavedTabsLoad).
                for (const m of (st.missing || []) as WvWTSavedTab[]) {
                    const rec = this._wvTabSessionRecordFromWTTab({ id: "", itemID: m.itemID, type: m.note ? "note" : "reader", pinned: m.pinned, wvGroupId: m.grp || undefined } as WvMvTab, false);
                    if (rec) tabs.push(rec);
                }
            } else {
                const readers = (Zotero.Reader && Zotero.Reader._readers) || [];
                for (const r of readers) {
                    if (!r || r._window !== w) continue;
                    const iid = r.itemID || (r._item && r._item.id);
                    const item = iid && wvTabItemRef(iid);
                    if (item) {
                        tabs.push(this._wvTabSessionMakeRecord("reader", "", item, true, false));
                    }
                }
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionCaptureReaderWindow err: " + e); }
        // Geometry rides along (2026-07-15): without it every window
        // reconstructed on a session switch opened at the tiny default size.
        let geom: any = null;
        try { geom = this._wvWindowGeom(w); } catch (e) {}
        // And its colour, as a main window's: each switch gave it another (2026-12-26).
        // Guard: test/reader-window-saved-tabs.spec.js.
        const coming = w && this._wvWTComingOf(w);
        const title = this._wvWindowCustomTitle(w);
        return { kind: "reader", tabs, geom, ...(title ? { title } : {}), ...this._wvGlyphFields(w), ...(coming ? this._wvTabSessionEntryColour(coming.entry) : {}) };
    }

    /** The colour a reader window's saved entry carries (tabs.ts _wvGlyphFields), as its record has it. */
    _wvTabSessionEntryColour(entry: { glyph?: unknown; glyphPicked?: unknown }): { glyph?: number; glyphPicked?: true } {
        if (!Number.isInteger(entry.glyph)) return {};
        return { glyph: entry.glyph as number, ...(entry.glyphPicked === true ? { glyphPicked: true as const } : {}) };
    }

    /** The tabs of a reader window's saved entry as records (reader.ts _wvWTTie). */
    _wvTabSessionEntryRecords(headID: number, entry: WvWTEntry) {
        const { all, active } = this._wvWTEntryTabs(headID, entry) as { all: WvWTSavedTab[]; active?: WvWTSavedTab };
        return all.map((t) => this._wvTabSessionRecordFromWTTab({ id: "", itemID: t.itemID, type: t.note ? "note" : "reader", pinned: t.pinned, wvGroupId: t.grp || undefined } as WvMvTab, t === active)).filter(Boolean);
    }

    /** Capture a main window's library-view state: the selected collection/
     *  library tree row, and the items-tree column layout + sort (both live in
     *  the itemsView `_columnPrefs` — per-dataKey hidden/ordinal/width and the
     *  active column's sortDirection). */
    _wvTabSessionCaptureMainState(w: any) {
        const state: any = {};
        try {
            const zp = w && w.ZoteroPane;
            if (!zp) return state;
            // V10: the singular getter still EXISTS but THROWS (Zotero 10
            // developer notes), and the outer catch swallowed it — so tab
            // sessions silently stopped recording the collection scope on
            // v10 (audited 15 Aug 2026). Plural first; singular = v9 path.
            const rows = (typeof zp.getCollectionTreeRows === "function")
                ? zp.getCollectionTreeRows() : null;
            const row = (rows && rows[0])
                || (!rows && zp.getCollectionTreeRow && zp.getCollectionTreeRow());
            if (row && row.id) state.collection = row.id;   // "L1" / "C123" / "S45"
            const iv = zp.itemsView;
            if (iv && iv._getColumnPrefs) {
                const cp = iv._getColumnPrefs();
                if (cp && Object.keys(cp).length) {
                    state.columnPrefs = JSON.parse(JSON.stringify(cp));
                }
            }
            // The window's hidden collections / searches / groups travel
            // with its library view (pane.ts, "Hidden collections").
            const hc = (this as any)._wvHidCapture ? (this as any)._wvHidCapture(w) : undefined;
            if (hc) state.hiddenColl = hc;
            // And which saved-search folders are closed there (search-folders.ts).
            const sf = (this as any)._wvSfCapture ? (this as any)._wvSfCapture(w) : undefined;
            if (sf) state.sfOpen = sf;
            // And its Bookmarks pane: folded, height, Bookmarks only, open folders
            // (bookmarks-pane.ts).
            const bp = (this as any)._wvBmpCapture ? (this as any)._wvBmpCapture(w) : undefined;
            if (bp) state.bmPane = bp;
            // And its collections funnel, when it departs from the default (coll-funnel.ts).
            const cf = (this as any)._wvCfCapture ? (this as any)._wvCfCapture(w) : undefined;
            if (cf) state.collFunnel = cf;
            // And its custom title (tabs.ts, "custom title is part of the
            // window's own saved state").
            const ct = this._wvWindowCustomTitle(w);
            if (ct) state.title = ct;
            // And its own Tags-column automatic-count choice (pane.ts
            // _wvTagsAutoFor; absent = follow Settings).
            const ta = (this as any)._wvTagsAutoCapture ? (this as any)._wvTagsAutoCapture(w) : undefined;
            if (typeof ta === "boolean") state.tagsAuto = ta;
            // And, for a window other than the first, its own pinned section
            // and open / collapsed sections (pane.ts _wvPanePrefsCapture; the
            // first window's ride Zotero's own settings). On a Zotero with its
            // own windows, every window's, "" for no pin.
            const pp = (this as any)._wvPanePrefsCapture ? (this as any)._wvPanePrefsCapture(w) : null;
            if (pp && typeof pp.pinnedPane === "string") state.pinnedPane = pp.pinnedPane;
            if (pp && pp.paneOpen) state.paneOpen = pp.paneOpen;
            // And its colour (tabs.ts _wvGlyphRestore): on an older Zotero this
            // record is what a restart reopens the window from.
            Object.assign(state, (this as any)._wvGlyphFields(w));
            // And its own pane sizes (window-state.ts _wvPaneSizesApply).
            const ps = (this as any)._wvPaneSizesCapture(w);
            if (ps) state.paneSizes = ps;
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionCaptureMainState err: " + e); }
        return state;
    }

    /** What a window's record adds on a Zotero with its own windows: a window
     *  there can hold no library tab, or several. */
    _wvTabSessionLibraryFields(w: any) {
        const out: any = {};
        try {
            if (!wvNativeWindows()) return out;
            const Z: any = w.Zotero_Tabs;
            const all = Z.getState();
            const libs = all.filter((t: any) => String(t.type).startsWith("library"));
            if (!libs.length) out.noLibrary = true;
            // With their places: a second library tab came back next to the first
            // (transition test 2026-11-07). And Zotero's own pin of a library tab
            // (getState `pinned`, zotero 49b48f5d08): a single pinned one is recorded too,
            // and one with its own Show Tab Name choice (`data.wvPinName`, tabs.ts
            // _wvLibTabPinNameSet), which rides in its data like the rest.
            else if (libs.length > 1 || libs.some((t: any) => t.pinned || (t.data && typeof t.data.wvPinName === "boolean"))) out.libraryTabs = libs.map((t: any) => ({ type: "library", title: t.title || "", data: t.data, selected: t.selected, index: all.indexOf(t), pinned: t.pinned ? true : undefined }));
        } catch (e) {}
        return out;
    }

    /** Snapshot the full workspace topology: every main window (with its
     *  collection + column/sort state) + every reader window, in order, each
     *  with its ordered tab records. */
    _wvTabSessionCaptureWindows() {
        const windows: any[] = [];
        try {
            const mainWins = Zotero.getMainWindows().filter((w) => !wvWindowPutAway(w));
            for (let wi = 0; wi < mainWins.length; wi++) {
                const w = mainWins[wi];
                const Z: any = (w as any).Zotero_Tabs;
                if (!Z || !Array.isArray(Z._tabs)) continue;
                let selID: any = null;
                try { selID = Z.selectedID; } catch (_) {}
                const tabs: any[] = [];
                for (const t of wvWithOwedTabs(this._wvStartRepair, w, Z._tabs)) {   // and those the start has still to put back
                    const rec = this._wvTabSessionRecordFromMainTab(t, selID);
                    if (rec) tabs.push(rec);
                }
                // Always keep the first main window (for its collection + column
                // state even with no reader tabs); extra windows only if they
                // hold tabs (don't recreate empty windows). On a Zotero with its own windows
                // one with library tabs only is the user's too, and Zotero's own restart
                // brings it back: a change of session closed it for good (2026-12-27).
                if (tabs.length || wi === 0 || (wvNativeWindows() && Z._tabs.some((t: { id: string }) => wvIsLibraryTabID(t.id)))) {
                    let geom: any = null;
                    try { geom = this._wvWindowGeom(w); } catch (e) {}
                    // Its split views (tab-split.ts), by what each side shows.
                    let splits: any[] = [];
                    try { splits = (this as any)._wvTabSplitRecords(w) || []; } catch (e) {}
                    windows.push({ kind: "main", tabs, geom, ...this._wvTabSessionCaptureMainState(w), ...this._wvTabSessionLibraryFields(w), ...(splits.length ? { splits } : {}) });
                }
            }
            // Extra windows asked for and not open yet (Zotero 9/10): of this workspace too.
            // One that never came was lost from the session (review 2026-12-23).
            for (const q of (this._wvDevSpawnQueue || []) as Array<{ tabs?: Array<{ selected?: boolean }>; geom?: unknown; wvMainState?: object }>) {
                const tabs = ((q && q.tabs) || [])
                    .map((t) => this._wvTabSessionRecordFromMainTab({ ...t, id: "queued" }, t.selected ? "queued" : null))
                    .filter(Boolean);
                if (tabs.length) windows.push({ ...q.wvMainState, kind: "main", tabs, geom: q.geom || null });
            }
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const w = en.getNext();
                const rw = wvWindowPutAway(w) ? null : this._wvTabSessionCaptureReaderWindow(w);
                if (rw && rw.tabs.length) windows.push(rw);
            }
            // Reader windows asked for and not open yet: a change of session that no longer waits for them.
            for (const [k, entry] of Object.entries((this._wvWTRestoreMap || {}) as Record<string, WvWTEntry>)) {
                if (this._wvReaderWindowOwn(Number(k)) || this._wvWTClaimed(Number(k))) continue;
                const tabs = this._wvTabSessionEntryRecords(Number(k), entry);
                // A note's window takes its tabs before its entry goes (reader.ts _wvWindowStoreRestoreOrphanReaderWindows).
                if (tabs.length && tabs[0].type === "note" && windows.some((w) => w.kind === "reader"
                    && tabs.every((t) => (w.tabs as typeof tabs).some((x) => x.libraryID === t.libraryID && x.itemKey === t.itemKey)))) continue;
                if (tabs.length) windows.push({ kind: "reader", tabs, geom: entry.geom || null, ...this._wvTabSessionEntryColour(entry) });
            }
            // Reader windows that did not come back (reader.ts _wvWTWindowWithoutHead).
            for (const k of (this._wvWTKept || []) as WvWTKeptWindow[]) {
                const tabs = k.tabs.map((t) => this._wvTabSessionRecordFromWTTab({ id: "", itemID: t.itemID, type: t.note ? "note" : "reader", pinned: t.pinned, wvGroupId: t.grp || undefined } as WvMvTab, false)).filter(Boolean);
                if (tabs.length) windows.push({ kind: "reader", tabs, geom: k.entry.geom || null, ...this._wvTabSessionEntryColour(k.entry) });
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionCaptureWindows err: " + e); }
        return windows;
    }

    /** Total tab count across a session's windows (handles legacy flat shape). */
    _wvTabSessionCountTabs(s: any) {
        try {
            if (s && Array.isArray(s.windows)) {
                return s.windows.reduce((n: number, w: any) => n + ((w.tabs || []).length), 0);
            }
            return (s && s.tabs ? s.tabs.length : 0);
        } catch (e) { return 0; }
    }

    /** Deep snapshot of the current tab-group definitions, so each session OWNS
     *  its tab groups (active + saved) instead of them carrying across. */
    _wvTabSessionCaptureGroups() {
        try {
            if (typeof (this as any)._tabGroupsGet === "function") {
                return JSON.parse(JSON.stringify((this as any)._tabGroupsGet() || []));
            }
        } catch (e) {}
        return [];
    }

    /** Convert session tab records → Zotero_Tabs.getState() shape (resolving
     *  itemKey→itemID), for `Zotero_Tabs.restoreState` / the dev-window queue.
     *  CRITICAL on Zotero 9/10: `restoreState` uses the array index as each
     *  tab's index and expects the LIBRARY tab at index 0 (its hook just renames
     *  the existing fixed one, tabs.js 10.0.8). Without it the first reader tab
     *  is added at index 0 → throws "'index' should be an integer > 0" and the
     *  entire rebuild aborts (teardown already happened → an emptied window).
     *  So we always prepend it. On Zotero 11 a library record becomes a library
     *  tab of its own (tabs.js restoreState.library), at any index. */
    _wvTabSessionToGetStateTabs(recs: any[], libraryTitle?: string) {
        let lt = libraryTitle;
        if (lt == null) {
            try {
                const Z: any = Zotero.getMainWindow().Zotero_Tabs;
                lt = (Z && Z._tabs[0] && Z._tabs[0].title) || "";
            } catch (e) { lt = ""; }
        }
        // A record lists the window's documents; when none of them was selected, the
        // library tab was. Without it a window Zotero restored had no tab selected at
        // all and opened blank (transition test 2026-11-07, zotero#6035).
        const out: any[] = [{ type: "library", title: lt || "" }];
        for (const rec of (recs || [])) {
            try {
                const id = Zotero.Items.getIDFromLibraryAndKey(rec.libraryID, rec.itemKey);
                if (!id) continue;
                const data: any = { itemID: id };
                // Carry the tab-group stamp in `data` so restoreState round-trips
                // it onto the rebuilt main tab (`data.wvGroupId`).
                if (rec.groupId) data.wvGroupId = rec.groupId;
                out.push({
                    type: rec.type,
                    title: rec.title || "",
                    data,
                    selected: !!rec.selected,
                });
            } catch (e) {}
        }
        if (!out.some((t: any) => t.selected)) out[0].selected = true;
        return out;
    }

    /** Capture the current workspace into a NEW named session and persist. */
    async _wvTabSessionSaveAs(name: string) {
        await this._wvTabSessionInit();
        const now = Date.now();
        const sess = {
            id: this._wvTabSessionNewId(),
            name: name,
            created: now,
            modified: now,
            lastUsed: now,
            windows: this._wvTabSessionCaptureWindows(),
            tabGroups: this._wvTabSessionCaptureGroups(),
        };
        const doc = this._wvTabSessionDoc;
        doc.sessions.push(sess);
        // The end of a switch still to come (_wvTabSessionAllBack) is this one's from now on.
        if (doc.switchingTo && doc.switchingTo === doc.activeSessionId) doc.switchingTo = sess.id;
        // A freshly-saved session becomes the active (tracked) one.
        doc.activeSessionId = sess.id;
        await this._wvTabSessionPersist();
        return sess;
    }

    async _wvTabSessionRename(id: string, name: string) {
        await this._wvTabSessionInit();
        const sess = this._wvTabSessionList().find((s: any) => s.id === id);
        if (!sess) return;
        sess.name = name;
        sess.modified = Date.now();
        await this._wvTabSessionPersist();
    }

    async _wvTabSessionDelete(id: string) {
        await this._wvTabSessionInit();
        const arr = this._wvTabSessionList();
        const i = arr.findIndex((s: any) => s.id === id);
        if (i >= 0) {
            arr.splice(i, 1);
            const doc = this._wvTabSessionDoc;
            // Stop tracking a deleted session. A switch to it under way, or a start's to finish: what is
            // open is no session's. Its mark stayed, nothing was recorded any more, and the next switch
            // closed the open tabs (review j5-sessions 1, 2026-12-23).
            if (doc.activeSessionId === id || doc.switchingTo === id) doc.activeSessionId = null;
            if (doc.switchingTo === id) delete doc.switchingTo;
            await this._wvTabSessionPersist();
        }
    }

    /** Makes a session of what is open, which is no session's: the automatic one the first time, then one of
     *  its own (lib/session-keep.ts). `again`: the one just made, brought up to date (a document opened while it
     *  was written). Returns it, or null when there is nothing to keep or a session already has the same. */
    async _wvTabSessionKeepOpen(again: WvKeepSession | null): Promise<WvKeepSession | null> {
        const windows = this._wvTabSessionCaptureWindows() as WvSessionWindowRecord[], tabGroups = this._wvTabSessionCaptureGroups() as WvKeepGroup[];
        const sessions = this._wvTabSessionDoc.sessions as WvKeepSession[], now = Date.now();
        if (again && sessions.includes(again)) Object.assign(again, { windows, tabGroups, modified: now });
        else {
            if (wvKeepNothing(windows, tabGroups) || wvKeepSame(windows, tabGroups, sessions)) return null;
            const id = wvKeepId(sessions, () => this._wvTabSessionNewId());
            again = Object.assign({ id, name: this._wvTabSessionDefaultName(), created: now, modified: now, lastUsed: now }, { windows, tabGroups });
            if (id === WV_TABSESSION_AUTOSAVE_ID) sessions.unshift(again); else sessions.push(again);
        }
        await this._wvTabSessionPersist();
        return again;
    }

    // ---- Active session (always live) --------------------------------------
    // Exactly one session is "active" — the one you switched to or just saved —
    // and it ALWAYS mirrors the live workspace, re-captured (debounced) whenever
    // a tab or window opens/closes/changes. Every OTHER session stays a frozen
    // snapshot until you switch to it. There is no tracking on/off toggle: the
    // session you're in is live; the rest are snapshots.

    _wvTabSessionGetActiveId() {
        return (this._wvTabSessionDoc && this._wvTabSessionDoc.activeSessionId) || null;
    }

    async _wvTabSessionSetActiveId(id: string | null, keepMark?: boolean) {
        await this._wvTabSessionInit();
        this._wvTabSessionDoc.activeSessionId = id || null;
        if (!keepMark) delete this._wvTabSessionDoc.switchingTo;
        // Becoming active = being used (the "Last used" sort order).
        if (id) {
            const s = this._wvTabSessionList().find((x: any) => x.id === id);
            if (s) s.lastUsed = Date.now();
        }
        await this._wvTabSessionPersist();
    }

    /** Re-capture the workspace into the active session (debounced). No-op when
     *  nothing is active or a switch is mid-flight. Hooked to the tab Notifier,
     *  reader-window changes, and main-window open/close. */
    /** May the live workspace be captured into the active session RIGHT NOW?
     *  Checked when a capture is scheduled AND again when the timer fires
     *  (survey 2026-10-06: the guards ran only at schedule time, so a flush
     *  queued in the 700 ms before a session switch fired mid-teardown and
     *  wrote the half-torn-down topology into the session being LEFT; the
     *  same at quit). */
    _wvTabSessionTrackingAllowed(): boolean {
        try {
            // Sessions disabled → go DORMANT: stop tracking so saved sessions are
            // frozen (never overwritten) and can be recovered when re-enabled.
            if (!this._wvGetEnableTabSessions()) return false;
            if (this._wvTabSessionSwitching) return false;
            // Extra windows still to come (Zotero 10): the same half-built workspace.
            // Their init re-arms the tracking (tabs.ts _wvInitDevMainWindow).
            if (this._wvDevWindowsPending()) return false;
            if (!this._wvTabSessionGetActiveId()) return false;
            // A switch cut short (Zotero closed): the workspace is neither session's yet.
            if (this._wvTabSessionDoc.switchingTo) return false;
            // Half-restored startup or quit-teardown must NOT be captured into
            // the active session — a lossy restore would overwrite the saved
            // session with the degraded workspace (restart-protocol run 2: a
            // lost reader window silently shrank "Main session" 17 → 13 tabs).
            // The workspace settles before the group restore-guard lifts; any
            // churn after that re-triggers tracking normally.
            if ((this as any)._wvTabGroupRestoreGuard) return false;
            if ((this as any)._wvQuitting) return false;
            // The group guard lifts after ~3 s, but reader windows can still be
            // reopening (their entries unconsumed) well past that; a tracking
            // capture in between shrank the active session by the window that
            // had not arrived yet (2026-09-16, two-quick-restarts leg). The
            // reader restore re-arms tracking when it completes.
            if ((this as any)._wvWTRestoreActive) return false;
            // The last windows could not be read at the start, or are being read: they are not
            // closed, and stay in the session's record (tabs.ts _wvWindowStoreRead).
            const h = this as unknown as WvWindowStoreHold;
            if (h._wvWindowStoreUnread || h._wvWindowStoreReading) return false;
            return true;
        } catch (e) { return false; }
    }

    /** Drop a pending (debounced) capture -- called by the destructive paths
     *  (switch, new empty) before they tear the workspace down. */
    _wvTabSessionTrackingCancel() {
        if (this._wvTabSessionTrackTimer) {
            try { clearTimeout(this._wvTabSessionTrackTimer); } catch (e) {}
            this._wvTabSessionTrackTimer = null;
        }
    }

    _wvTabSessionTrackingUpdate() {
        try {
            // An instance that is gone captures nothing more: the sessions are the next one's.
            if (this._wvDestroyed || !this._wvTabSessionTrackingAllowed()) { this._wvTabSessionTrackHeld = 0; return; }
            this._wvTabSessionTrackingCancel();
            this._wvTabSessionTrackTimer = setTimeout(() => {
                this._wvTabSessionTrackTimer = null;
                // Windows or tabs on their way back: once they are there, else the session lost them. 40 s at most (_wvTabSessionHoldEnd).
                if (!this._wvTabSessionComing()) this._wvTabSessionTrackHeld = 0;
                else if (Date.now() - (this._wvTabSessionTrackHeld = this._wvTabSessionTrackHeld || Date.now()) < 40000) { this._wvTabSessionTrackingUpdate(); return; }
                this._wvTabSessionTrackingFlush();
            }, 700);
        } catch (e) {}
    }

    /** Immediately capture the workspace into the active session + persist.
     *  A SCHEDULED flush re-checks the guards; the destructive paths flush
     *  the outgoing workspace deliberately while `_wvTabSessionSwitching` is
     *  already set, so they pass `{ force: true }`. */
    async _wvTabSessionTrackingFlush(opts?: { force?: boolean }) {
        try {
            if (!(opts && opts.force) && !this._wvTabSessionTrackingAllowed()) return;
            await this._wvTabSessionInit();
            const id = this._wvTabSessionGetActiveId();
            if (!id || this._wvTabSessionDoc.switchingTo) return;
            const sess = this._wvTabSessionList().find((s: any) => s.id === id);
            const silent = !(opts && opts.force);   // a scheduled record is no change of the user's: Zotero brings the tabs back itself
            if (!sess) { this._wvTabSessionDoc.activeSessionId = null; await this._wvTabSessionPersist(silent); return; }
            const was = sess.windows;
            sess.windows = this._wvTabSessionCaptureWindows();
            if ((this as unknown as WvWindowStoreHold)._wvWindowStoreUnread) this._wvTabSessionUnreadKept(was, sess.windows);
            sess.tabGroups = this._wvTabSessionCaptureGroups();
            delete sess.tabs;
            sess.modified = Date.now();
            sess.lastUsed = sess.modified;   // still in use
            await this._wvTabSessionPersist(silent);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionTrackingFlush err: " + e); }
    }

    /** In a run whose start could not read the last windows (tabs.ts _wvWindowStoreRead): what the
     *  session had (`was`) and is not open goes on in its new record (`now`). It never came back,
     *  nobody closed it. A tab of the first window goes with that window's. */
    _wvTabSessionUnreadKept(was: WvSessionWindowRecord[] | undefined, now: WvSessionWindowRecord[]) {
        const key = (t: WvSessionTabRecord) => t.libraryID + "/" + t.itemKey;
        const open = new Set(now.flatMap((w) => (w.tabs || []).map(key)));
        const first = now.find((w) => w.kind === "main");
        (was || []).forEach((w, i) => {
            const tabs = (w.tabs || []).filter((t) => t.itemKey && !open.has(key(t))).map((t) => ({ ...t, selected: false }));
            if (!tabs.length) return;
            if (!i && w.kind === "main" && first) first.tabs = (first.tabs || []).concat(tabs);
            else now.push({ ...w, tabs });
        });
    }

    // ---- Session menus and Move Tab > Move to Session ----------------------
    // MJT 2026-12-06 ("Can I add a bookmark to another tabs session" -> "Yes: Move
    // Tab to > session"; plan work/move-tab-to-session-plan-2026-12-06.md). A tab,
    // or the selected tabs, LEAVES this session and lands as the last, unselected
    // tabs of the target session's first window; the target is never the active
    // session (its stored windows mirror the live ones, sessions UI). Q1 "No second
    // copy": a document the target already holds is not recorded twice, the tab
    // still leaves. Q3 "All lists follow your sort": every session menu lists the
    // sessions in the List All Tabs sort (_wvTabSessionMenuTargets).

    /** The sessions a session menu lists, in the List All Tabs sort; the current
     *  session and the auto slot left out unless `opts` places them
     *  (lib/session-move.ts wvSessionTargets; the session-bookmark plan's picker
     *  reuses it with `{ current: "first", auto: "last" }`). */
    _wvTabSessionMenuTargets(opts?: WvSessionTargetOptions): WvSessionEntry[] {
        return wvSessionTargets(this._wvTabSessionList(), this._wvTabSessionGetActiveId(),
            (l: WvSessionEntry[]) => this._wvTabSessionSorted(l), opts);
    }

    /** One plain menuitem per session of `targets` into `popup`: its name, or
     *  "Session" for an unnamed one (as Move Window to); no icon (Zotero's Move
     *  entries have none). `onPick(id)` runs on the command -- resolve the live
     *  plugin in it. The shared builder of every session submenu. `checkedId`:
     *  the entry shown checked (the bookmark picker's current session, plan
     *  session-bookmark §6: marked by its place and a check, no icon). */
    _wvTabSessionMenuFill(doc: WvMvDoc, popup: Element, targets: readonly WvSessionEntry[], onPick: (id: string) => void, checkedId?: string | null): number {
        let n = 0;
        for (const s of targets) {
            if (!s || typeof s.id !== "string") continue;
            const mi = doc.createXULElement("menuitem");
            if (typeof s.name === "string" && s.name) wvDataLabel(mi, s.name);
            else wvL10n(mi, "weavero-menu-session-unnamed");
            mi.setAttribute("data-wv-session-id", s.id);
            if (checkedId && s.id === checkedId) { mi.setAttribute("type", "checkbox"); wvSetBoolAttr(mi, "checked", true); }
            const sid = s.id;
            mi.addEventListener("command", () => { try { onPick(sid); } catch (e) { Zotero.debug("[Weavero] session menu pick err: " + wvTabSessionErrText(e)); } });
            popup.appendChild(mi);
            n++;
        }
        return n;
    }

    /** The tabs of `tabIds` that may leave `win` for another session, in tab-bar
     *  order (lib/session-move.ts wvSessionMovableIds): pinned tabs stay -- found
     *  with `_wvTabIsPinned`, as Weavero's pins on Zotero 9/10 are a global list
     *  that `t.pinned` misses -- and so do the People tab and library tabs. */
    _wvMoveToSessionIds(win: WvMvWin, tabIds: readonly string[], isReader: boolean): string[] {
        try {
            const infos: WvMoveTabInfo[] = [];
            if (isReader) {
                for (const t of ((win && win._wvWT && win._wvWT.tabs) || [])) {
                    infos.push({ id: String(t.id), type: t.type === "note" ? "note" : "reader", pinned: !!t.pinned });
                }
            }
            else {
                for (const t of ((win && win.Zotero_Tabs && win.Zotero_Tabs._tabs) || [])) {
                    if (!t) continue;
                    infos.push({ id: t.id, type: t.type, movable: t.movable, pinned: !!this._wvTabIsPinned(win, t) });
                }
            }
            return wvSessionMovableIds(infos, (tabIds || []).map((x) => String(x)));
        } catch (e) { return []; }
    }

    /** "Move to Session ▸" at the end of a tab's Move Tab submenu `movePopup` (main
     *  window: after Zotero's own Move to New Window on 11, after the new-window
     *  icon row on 9/10; reader window: after its targets). Rebuilt on every
     *  opening; returns the menu, or null when hidden: sessions off, the store not
     *  loaded yet (this opening starts the load, the next one has it), no other
     *  session, or none of `tabIds` may leave. Both elements carry a `wv-` id (the
     *  chrome sweep removes them whole) and `.wv-mv-extra` (the main window's
     *  rebuild pass removes them); the menu is a `<menu>`, never a menuitem, so the
     *  "last direct menuitem" anchor of that pass stays Zotero's own. */
    _wvBuildMoveToSessionMenu(doc: WvMvDoc, movePopup: Element, srcWin: WvMvWin, tabIds: readonly string[], isReader: boolean): Element | null {
        try {
            for (const id of ["wv-mv-session-sep", "wv-mv-session"]) {
                const old = doc.getElementById(id);
                if (old) old.remove();
            }
            if (!this._wvGetEnableTabSessions()) return null;
            if (!this._wvTabSessionDoc) {
                try { this._wvTabSessionInit(); } catch (e) {}
                return null;
            }
            const ids = this._wvMoveToSessionIds(srcWin, tabIds, isReader);
            if (!ids.length) return null;
            const targets = this._wvTabSessionMenuTargets();
            if (!targets.length) return null;
            const sep = doc.createXULElement("menuseparator");
            sep.id = "wv-mv-session-sep";
            sep.classList.add("wv-mv-extra");
            const menu = doc.createXULElement("menu");
            menu.id = "wv-mv-session";
            menu.classList.add("wv-mv-extra");
            wvL10n(menu, "weavero-menu-tab-move-to-session");
            const pop = doc.createXULElement("menupopup");
            pop.id = "wv-mv-session-popup";
            // XUL popup events BUBBLE: this submenu's opening and closing would
            // reach the tab menu's own handlers -- the reader window's rebuilds
            // Move Tab on every popupshowing, tearing this submenu down as it
            // opens. Stopped here, as the reader menu's Copy As does (src-ts-core.md;
            // guard test/menu-bubble-guard.spec.js).
            pop.addEventListener("popupshowing", (ev: Event) => { try { ev.stopPropagation(); } catch (e) {} });
            pop.addEventListener("popuphidden", (ev: Event) => { try { ev.stopPropagation(); } catch (e) {} });
            const win = srcWin;
            const moving = ids.slice();
            this._wvTabSessionMenuFill(doc, pop, targets, (sid: string) => {
                const p = wvLivePlugin();
                if (p) p._wvMoveTabsToSession(win, moving, sid, { isReader });
            });
            menu.appendChild(pop);
            movePopup.appendChild(sep);
            movePopup.appendChild(menu);
            return menu;
        } catch (e) {
            Zotero.debug("[Weavero] _wvBuildMoveToSessionMenu err: " + wvTabSessionErrText(e));
            return null;
        }
    }

    /** Move tabs `tabIds` of `win` into session `sessionId` (never the active
     *  one). Order of work, so that a tab is never lost nor left in two sessions:
     *  1. refused while a switch or another move runs; a read-only store alerts
     *     and closes nothing;
     *  2. records from the live tabs, in tab-bar order (pinned, People and
     *     library tabs stay); on a Zotero with its own windows the last tab of the
     *     ONLY window is refused (its close would close Zotero's last window), as
     *     Move Window to refuses the last main window;
     *  3. appended to the target's first window, written and the write AWAITED
     *     with its outcome; refused -> the records are taken back out of memory
     *     (else the next tracking flush would write them while the tabs are still
     *     here), an alert, nothing closes;
     *  4. only then the tabs leave their groups and close -- with no history:
     *     the document moved, it was not closed (Zotero's Reopen Closed Tab and
     *     Reopen Closed Window, the reader window's own stack, the closed-in-series
     *     buffer), and blind to Actions & Tags' close automation, as every Weavero
     *     move between windows. The active session's tracking then re-captures
     *     this workspace without them. */
    async _wvMoveTabsToSession(win: WvMvWin, tabIds: readonly string[], sessionId: string, opts?: { isReader?: boolean }): Promise<WvMoveToSessionResult> {
        const out: WvMoveToSessionResult = { moved: 0, skipped: 0, refused: "" };
        if (this._wvTabSessionSwitching || this._wvMoveToSessionBusy) { out.refused = "busy"; return out; }
        this._wvMoveToSessionBusy = true;
        // A switch or a New Session asked while this move runs waits for it
        // (_wvMoveToSessionSettled): run during the write, its flush recorded
        // the tab in the session it leaves while the target got it too -- the
        // document in two sessions -- and its teardown left the close step
        // nothing to close (review 2026-12-06).
        let settle: () => void = () => {};
        this._wvMoveToSessionPending = new Promise<void>((r) => { settle = r; });
        try {
            await this._wvTabSessionInit();
            if (this._wvDestroyed || !win || win.closed) { out.refused = "gone"; return out; }
            if (this._wvTabSessionSwitching) { out.refused = "busy"; return out; }
            const isReader = (opts && opts.isReader != null) ? !!opts.isReader : (!!win._wvWT && !win.Zotero_Tabs);
            if (this._wvTabSessionReadOnly) {
                this._wvMoveToSessionAlert(win, "weavero-tab-move-session-read-only");
                out.refused = "read-only";
                return out;
            }
            const sess: WvSessionRecord | undefined = this._wvTabSessionList().find((s: WvSessionEntry) => s && s.id === sessionId);
            if (!sess || sessionId === this._wvTabSessionGetActiveId()) { out.refused = "target"; return out; }
            const ids = this._wvMoveToSessionIds(win, tabIds, isReader);
            const moving: WvMvMoving[] = [];
            const tabs: WvMvTab[] = (isReader ? (win._wvWT && win._wvWT.tabs) : (win.Zotero_Tabs && win.Zotero_Tabs._tabs)) || [];
            for (const t of tabs) {
                if (!t || !ids.includes(String(t.id))) continue;
                const rec: WvSessionTabRecord | null = isReader ? this._wvTabSessionRecordFromWTTab(t, false) : this._wvTabSessionRecordFromMainTab(t, null);
                if (rec) moving.push({ tab: t, rec });
            }
            if (!moving.length) { out.refused = "nothing"; return out; }
            if (!isReader && wvNativeWindows()) {
                const goneIds = new Set(moving.map((m) => String(m.tab.id)));
                const left = tabs.filter((t) => t && !goneIds.has(String(t.id)));
                if (!left.length && wvLastMainWindow(win)) {
                    this._wvMoveToSessionAlert(win, "weavero-tab-move-session-last-window");
                    out.refused = "last-window";
                    return out;
                }
            }
            const res = wvSessionAppendRecords(sess, moving.map((m) => m.rec), { dedupe: true });
            const prevModified = sess.modified;
            sess.modified = Date.now();
            const ok = await this._wvTabSessionPersistReport();
            if (!ok) {
                wvSessionUndoAppend(sess, res);
                sess.modified = prevModified;
                // A tracking flush may have written the doc while this write ran:
                // put the file back in line with memory.
                try { void this._wvTabSessionPersist(true); } catch (e) {}   // the alert below says it
                this._wvMoveToSessionAlert(win, "weavero-tab-move-session-read-only");
                out.refused = "write";
                return out;
            }
            // The target deleted while the write ran: its delete wrote the store
            // after this write, without the records -- closing the tabs now would
            // lose them. They stay; nothing moved.
            if (!this._wvTabSessionList().includes(sess)) { out.refused = "target"; return out; }
            out.skipped = res.skipped.length;
            if (!win.closed) this._wvMoveToSessionClose(win, moving, isReader);
            out.moved = moving.length;
            try { this._wvTabsMenuRefreshOpenPanel(); } catch (e) {}
            return out;
        } catch (e) {
            Zotero.debug("[Weavero] _wvMoveTabsToSession err: " + wvTabSessionErrText(e));
            out.refused = out.refused || "error";
            return out;
        } finally {
            this._wvMoveToSessionBusy = false;
            this._wvMoveToSessionPending = null;
            settle();
        }
    }

    /** Resolves once no Move to Session runs (at once when none does). A switch
     *  and a New Session wait here before they flush and tear down, so a move's
     *  write and close are never cut in two. Bounded: a move held by a prompt
     *  left open does not hold a switch for good. */
    async _wvMoveToSessionSettled(): Promise<void> {
        const p: Promise<void> | null = this._wvMoveToSessionPending || null;
        if (p === null) return;
        await Promise.race([p, wvSleep(15000)]);
    }

    /** Move to Session's alerts (weavero.ftl). `_wvPromptOverride` is the guard
     *  spec's stand-in for Services.prompt (test/move-tab-to-session.spec.js). */
    _wvMoveToSessionAlert(win: WvMvWin, msgId: string) {
        try {
            const ps = this._wvPromptOverride || Services.prompt;
            ps.alert(win, "Weavero", wvStr(msgId));
        } catch (e) { Zotero.debug("[Weavero] Move to Session alert err: " + wvTabSessionErrText(e)); }
    }

    /** Step 4 of `_wvMoveTabsToSession`: the tabs, now recorded in their target,
     *  leave their groups and close without history. A group's membership goes
     *  by the moved tab's own stamp; the group's item-key shadow only when no
     *  other open tab shows the document (a twin left behind keeps its group:
     *  `_wvForgetTabGroupForItem` clears every tab of the item). */
    _wvMoveToSessionClose(win: WvMvWin, moving: readonly WvMvMoving[], isReader: boolean) {
        const goneIds = new Set(moving.map((m) => String(m.tab.id)));
        const itemOf = (t: WvMvTab) => (t && t.data && t.data.itemID != null) ? t.data.itemID : (t ? t.itemID : undefined);
        for (const m of moving) {
            try { if (this._wvTabGroupStamp(m.tab)) this._wvTabGroupSetStamp(m.tab, null); } catch (e) {}
        }
        for (const m of moving) {
            const iid = itemOf(m.tab);
            if (iid == null) continue;
            let twin = false;
            try {
                this._wvTabGroupForEachOpenTab((t: WvMvTab) => {
                    if (!twin && t && !goneIds.has(String(t.id)) && itemOf(t) === iid) twin = true;
                });
            } catch (e) {}
            if (!twin) { try { this._wvForgetTabGroupForItem(iid); } catch (e) {} }
        }
        const ids = moving.map((m) => String(m.tab.id));
        if (isReader) {
            for (const id of ids) {
                try { this._wvWTCloseTab(win, id, { noHistory: true }); } catch (e) {}
            }
            return;
        }
        const Z = win.Zotero_Tabs;
        if (!Z) return;
        try { this._wvBlindAutomationTabClose(ids); } catch (e) {}
        // Zotero 11 takes `skipHistory` (tabs.js close; with it, closing a
        // window's last tab adds no closed window either). Zotero 9/10 has no such
        // option: Weavero trims the history the close pushed, as the split view's
        // follow does (tab-split-follow.ts).
        const hist = Array.isArray(Z._history) ? Z._history.length : -1;
        try { Z.close(ids, { skipHistory: true, skipFocus: true }); }
        catch (e) { Zotero.debug("[Weavero] Move to Session close err: " + wvTabSessionErrText(e)); }
        try { if (hist >= 0 && Array.isArray(Z._history) && Z._history.length > hist) Z._history.length = hist; } catch (e) {}
    }

    // ---- Restore (switch = reconstruct the saved window topology) ----------

    /** Tear down the current workspace: close session-spawned (managed) extra
     *  main windows, close every reader/note tab in the remaining main window(s),
     *  and close every reader window. One window stays (_wvTabSessionKeep) and
     *  is reused as the primary, so a switch never leaves an empty window behind.
     *  Returns it. */
    _wvTabSessionTearDown() {
        const keep = this._wvTabSessionKeep();
        // Extra windows of the session being left that never came: not the next one's.
        // The pending flag stays: a window on its way then opens empty, never as a copy
        // of the first window's tabs (window-wiring.ts _wvAdoptPendingDevWindow).
        this._wvDevSpawnQueue = [];
        this._wvWTKept = []; this._wvWindowClosingForget();   // its record has them; those just closed are not the next one's
        // So it has those still to come, or that still load: not the next session's either.
        this._wvWTRestoreMap = {};
        this._wvWTComing = new Map();
        this._wvWTRestoreMaybeDone();
        // Put away, not closed by the user (`_wvNoClosedPush`): their session has them, so neither Recently
        // Closed nor a quit that follows takes them up. Guards: test/recently-closed-reopen.spec.js and move-tab-to-session.spec.js.
        const left: Window[] = [];
        const putAway = (w: Window) => { left.push(w); try { (w as Window & { _wvNoClosedPush?: boolean })._wvNoClosedPush = true; w.close(); } catch (_) {} };
        try {
            for (const w of Zotero.getMainWindows()) {
                if (w && w !== keep && ((w as any)._wvManagedWindow || wvWindowLeaving(w))) putAway(w);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionTearDown (managed win) err: " + e); }
        try {
            for (const w of Zotero.getMainWindows()) {
                const Z: any = (w as any).Zotero_Tabs;
                if (!Z || !Array.isArray(Z._tabs)) continue;
                // Weavero's own pages (Researchers, Suggested, Library Overview) are in no session: they stay as they are.
                const ids = Z._tabs
                    .filter((t: any) => t && !wvIsLibraryTabID(t.id) && t.type !== "library" && !wvOnlyTabType(t.type))
                    .map((t: any) => t.id);
                try { (this as any)._wvBlindAutomationTabClose(ids); } catch (_) {}
                for (const id of ids) { try { Z.close(id); } catch (_) {} }
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionTearDown (main) err: " + e); }
        try {
            const wins: any[] = [];
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) wins.push(en.getNext());
            for (const w of wins) putAway(w);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionTearDown (reader) err: " + e); }
        this._wvTabSessionLeftStay(left);
        return keep;
    }

    /** The window a change of session keeps, and builds the next session in: the oldest (with a library
     *  view, where Zotero has its own windows), never one on its way out: that one closed with the new
     *  session's tabs once its dialog was answered (review j6-rest 1, 2026-12-23). With no other, its
     *  close is called off: a window like any other again. Guard: test/session-switch-overlap.spec.js. */
    _wvTabSessionKeep(): any {
        const open = wvMainWins().filter((w) => !w.closed), stay = open.filter((w) => !wvWindowLeaving(w));
        const from = stay.length ? stay : open;
        const keep = (wvNativeWindows() && from.find((w) => w.ZoteroPane && w.ZoteroPane.libraryView)) || from[0] || null;
        if (keep && !stay.length) for (const k of ["_wvNoClosedPush", "_wvSavedParkClose", "_wvRecordKept", "_wvRecordLast"]) delete keep[k];
        return keep;
    }

    /** The windows of the session left that may still be open: put away, and closed as soon as they can be.
     *  What waits for them (`_wvTabSessionLeaving`) does not wait for a dialog, which can stay open for hours. */
    _wvTabSessionLeftStay(left: Window[]): void {
        const ms = typeof this._wvTabSessionLeftMs === "number" ? this._wvTabSessionLeftMs : 20000;
        for (const w of left) (w as Window & { _wvNoClosedPush?: boolean })._wvNoClosedPush = true;
        this._wvTabSessionLeaving = left.length ? Promise.race([this._wvTabSessionLeftClose(left, ms), wvSleep(ms + 500)]) : null;
    }

    /** Closes the windows of the session left for good. Zotero ignores close() on a window with a
     *  dialog open (`isInModalState`: a sync error, a password asked): it stayed among those of the
     *  session opened, and was recorded into it (2026-12-23, real runs on Zotero 10; Zotero 11 the same). Asked again until it
     *  closes, for as long as the dialog is there. One that still does not close is an open window
     *  like any other again: what the user opens in it is recorded.
     *  Closed is not gone: Zotero lists a window until its unload, a moment later, and what is saved
     *  meanwhile for the next start can still name it.
     *  One without its marks any more is used again (_wvTabSessionKeep): not closed.
     *  Its close is called off, too, when no other main window is left, and (`had`: the documents it was
     *  recorded with) when it holds another one by then: a tab moved into it went with it, in no record
     *  (review j7-rest 1 and 2, 2026-12-24).
     *  Returns the windows that stay open. */
    async _wvTabSessionLeftClose(wins: Window[], ms: number, had?: Set<unknown>): Promise<Window[]> {
        const isOpen = (w: Window) => { try { return !w.closed; } catch (e) { return false; } };   // gone: a dead object
        const listed = (l: Window[]) => { const there = new Set(Services.wm.getEnumerator(null) as unknown as Iterable<Window>); return l.filter((w) => there.has(w) && wvWindowLeaving(w)); };
        const dialog = (w: Window) => { try { return !!w.windowUtils.isInModalState(); } catch (e) { return false; } };
        const stay: Window[] = [];
        const calledOff = (w: Window) => {
            const more = had && [...wvWindowDocs(w)].some((d) => !had.has(d));
            if (!isOpen(w) || !(more || (!dialog(w) && wvMainWins().includes(w) && wvLastMainWindow(w)))) return false;
            const m = w as Window & { _wvSavedParkClose?: boolean; _wvNoClosedPush?: boolean };
            m._wvSavedParkClose = m._wvNoClosedPush = false;   // at once: it counts for the others
            stay.push(w);
            return true;
        };
        let left = listed(wins), end = Date.now() + ms;
        while (left.length && !this._wvDestroyed) {
            await wvSleep(250);
            left = listed(left).filter((w) => !calledOff(w));
            if (left.some(dialog)) end = Date.now() + ms;
            const last = Date.now() >= end;   // asked once more even so: a busy computer can use the time up between two rounds
            if (wvNativeWindows()) {   // not into Zotero's reopen list; with none to close, a window the user closes meanwhile would be taken out of it
                const now = left.filter((w) => isOpen(w) && !dialog(w));
                if (now.length) await this._wvCloseQuietly(now);
            }
            else for (const w of left) { try { if (!w.closed) w.close(); } catch (e) {} }
            left = listed(left);
            if (last) break;
        }
        left = left.filter(isOpen).concat(stay);
        for (const w of left) (w as Window & { _wvNoClosedPush?: boolean })._wvNoClosedPush = false;
        if (left.length) Zotero.debug("[Weavero] " + left.length + " window(s) put away did not close");
        return left;
    }

    /** Closes `win`, whose tabs are recorded elsewhere now: Move Window to, Save and Close, the last tab of
     *  a reader window moved (`close`: that window's own way). Asked again as the windows a switch leaves
     *  (_wvTabSessionLeftClose), not waited for. One that stays is a window like any other again, and says so:
     *  it was in no record any more, and the command, asked again, did nothing (review j5-sessions 3, 2026-12-23).
     *  `hidden`: in no record meanwhile. Guard: test/window-save-close-kept.spec.js. */
    async _wvWindowPutAwayClose(win: Window, o: { hidden: boolean; close?: () => void }): Promise<void> {
        const w = win as Window & { _wvSavedParkClose?: boolean; _wvNoClosedPush?: boolean; _wvRecordKept?: boolean };
        // A put-away, not a close: neither Reopen Closed Window nor the closed-in-series buffer, which a
        // quit soon after folds back into the open windows (reader.ts unload, window-wiring.ts).
        w._wvSavedParkClose = true;
        const had = wvWindowDocs(w);
        if (o.hidden) w._wvNoClosedPush = true;
        if (wvNativeWindows()) { if (!w.windowUtils.isInModalState()) await this._wvCloseQuietly([w]); }
        else { try { if (o.close) o.close(); else w.close(); } catch (e) {} }
        const ms = typeof this._wvTabSessionLeftMs === "number" ? this._wvTabSessionLeftMs : 20000;
        void this._wvTabSessionLeftClose([w], ms, had).then((left: Window[]) => {
            if (!left.length) return;
            delete w._wvSavedParkClose;
            delete w._wvRecordKept;
            if (this._wvDestroyed) return;
            this._wvToast("", [wvStr("weavero-window-stays-open")], { id: "wv-window-stays-toast", win: w });
            this._wvTabSessionTrackingUpdate();
        }).catch((e: unknown) => { Zotero.debug("[Weavero] put-away window err: " + wvTabSessionErrText(e)); });
    }

    /** The same on a Zotero with its own windows: one window stays, with one
     *  library tab, and everything else goes without landing in Zotero's reopen
     *  list. Returns the window that stayed. */
    async _wvTabSessionTearDownNative() {
        const wins = wvMainWins();
        const keep: any = this._wvTabSessionKeep();
        if (!keep) return null;
        const S: any = Zotero.Session;
        const before = S.getLastClosed ? S.getLastClosed() : null;
        const others = wins.filter((w: any) => w !== keep);
        await this._wvCloseQuietly(others);
        this._wvTabSessionLeftStay(others);
        const Z: any = keep.Zotero_Tabs;
        // The library tab that stays: the window's FIRST, chosen before the unpin
        // below, which puts each unpinned tab after the pins still left (tabs.js
        // setPinned) -- with two pinned library tabs the second became the first,
        // stayed, and the window lost "zotero-pane" (2026-11-27, guard:
        // test/pin-name-library-tabs.spec.js; later specs select that id).
        let home = Z._tabs.find((t: any) => wvIsLibraryTabID(t.id));
        // Zotero keeps a pinned tab from the USER's close only (tabs.js
        // _isClosable; close() itself would close it), but the tab kept would
        // carry its pin into a session without it: unpin them first; the
        // session's own records pin again what they held (_wvTabSessionReconstructNative).
        if (typeof Z.setPinned === "function") {
            for (const t of Z._tabs.slice()) { if (t && t.pinned && !wvOnlyTabType(t.type)) { try { Z.setPinned(t.id, false); } catch (_) {} } }
        }
        if (!home) {
            await wvOpenLibraryView(keep);
            home = Z._tabs.find((t: any) => wvIsLibraryTabID(t.id));
        }
        if (home) Z.select(home.id);
        // Weavero's own pages stay, as in _wvTabSessionTearDown. Guard: test/session-switch-pages.spec.js.
        const ids = Z._tabs.filter((t: any) => t !== home && !wvOnlyTabType(t.type)).map((t: any) => t.id);
        try { (this as any)._wvBlindAutomationTabClose(ids); } catch (_) {}
        for (const id of ids) { try { Z.close(id, { skipHistory: true, skipFocus: true }); } catch (_) {} }
        // A switch is no close to undo: what it took down is the session it left.
        for (let n = 0; S.getLastClosed && n < 100; n++) {
            const last = S.getLastClosed();
            if (!last || last === before) break;
            S.takeLastClosed();
        }
        return keep;
    }

    /** The name of a window in a session that is not open: the one given in the list (`name`), which an
     *  earlier version wrote beside the window's own (`title`), and which a switch then lost (2026-12-26). */
    _wvTabSessionWindowName(rec: Record<string, unknown>): string | undefined {
        for (const n of [rec.name, rec.title]) if (typeof n === "string" && n) return n;
        return undefined;
    }

    /** What a window's record keeps beside its tabs, as the window that takes it reads
     *  it (_wvTabSessionApplyMainState). ONE list for both Zoteros: Zotero 10's own
     *  copy lacked the colour and the pane sizes (review 2026-12-23). */
    _wvTabSessionMainStateOf(rec: Record<string, unknown>): Record<string, unknown> {
        return { collection: rec.collection, columnPrefs: rec.columnPrefs, hiddenColl: rec.hiddenColl, sfOpen: rec.sfOpen, bmPane: rec.bmPane, collFunnel: rec.collFunnel, title: this._wvTabSessionWindowName(rec), tagsAuto: rec.tagsAuto, pinnedPane: rec.pinnedPane, paneOpen: rec.paneOpen,
            glyph: rec.glyph, glyphPicked: rec.glyphPicked, paneSizes: rec.paneSizes };
    }

    /** A session's window as an entry of the plan (lib/windows.ts). */
    _wvTabSessionStoredWindow(rec: any, first: boolean) {
        const tabs = this._wvTabSessionToGetStateTabs(rec.tabs, rec.libraryTitle || "");
        if (rec.kind === "reader" || rec.noLibrary) {
            tabs.shift();
            if (tabs.length && !tabs.some((t: any) => t.selected)) tabs[0].selected = true;
        }
        else if (Array.isArray(rec.libraryTabs) && rec.libraryTabs.length) tabs.splice(0, 1, ...rec.libraryTabs);
        return { kind: first ? "main-anchor" : "main-dev", tabs, geom: rec.geom || null, wvMainState: this._wvTabSessionMainStateOf(rec) };
    }

    /** The tabs of a window of a session that is not open, as the saved window that opens it in the current one
     *  has them. A main window's library tab first: without it Zotero 10 opened the window with none of its
     *  documents (tabs.js `add`: no document in the first place), and they were in neither session any more
     *  (2026-12-26). Without its tab groups, which are the other session's. */
    _wvTabSessionMovedTabs(rec: WvSessionWindowRecord): WvSavedDocTab[] {
        if (rec.kind === "reader") {
            return (rec.tabs || []).flatMap((t) => {
                const itemID = Zotero.Items.getIDFromLibraryAndKey(t.libraryID, t.itemKey);
                return itemID ? [{ itemID, isNote: t.type === "note", title: t.title || "" }] : [];
            });
        }
        const tabs = (wvNativeWindows() ? this._wvTabSessionStoredWindow(rec, false).tabs
            : this._wvTabSessionToGetStateTabs(rec.tabs || [], (rec.libraryTitle as string) || undefined)) as WvSavedDocTab[];
        return tabs.map((t) => (wvSavedIsDoc(t) ? { ...t, data: { itemID: t.data!.itemID } } : t));
    }

    /** Rebuild a session on a Zotero with its own windows: its groups in first,
     *  under the same guard as ever, then everything down but one window, which
     *  takes the session's first window with a library tab, and the others open
     *  through Zotero's own restore, as on the update. */
    async _wvTabSessionReconstructNative(windows: any[], tabGroups?: any[]) {
        const P: any = this;
        const swapGroups = Array.isArray(tabGroups);
        if (swapGroups) {
            try {
                P._tabGroupsSet(JSON.parse(JSON.stringify(tabGroups)));
            } catch (e) { Zotero.debug("[Weavero] reconstruct group-swap err: " + e); }
        }
        const list = (windows || []).filter(Boolean);
        const first = list.find((w: any) => w.kind === "main" && !w.noLibrary) || null;
        const keep: any = await this._wvTabSessionTearDownNative();
        await P._wvWindowsTransfer({
            windows: list.map((w: any) => this._wvTabSessionStoredWindow(w, w === first)),
            focused: { kind: "anchor" },
        }, { focus: true, open: true, into: keep, filled: () => { this._wvTabSessionFirstOpen = wvMainItemsOpen(); } });
        // The window that stayed held another session's own state until now.
        try { await this._wvTabSessionApplyMainState(keep, first || {}); } catch (_) {}
        // Its other library tabs: the fill places documents, a library tab is there.
        try {
            const libs = (first && first.libraryTabs) || [];
            const KZ: any = keep.Zotero_Tabs;
            const pinsAPI = typeof KZ.setPinned === "function";
            // The window that stayed keeps its first library tab, the session's first.
            // Found BEFORE the others join: a pinned one added goes before it while it
            // is unpinned, and the search then took that one for it and left the
            // first unpinned (2026-11-27, two pinned library tabs; guard:
            // test/pin-name-library-tabs.spec.js).
            const home = KZ._tabs.find((x: any) => x && wvIsLibraryTabID(x.id));
            // Its Show Tab Name choice is the session's for it, or none: it still held
            // the one of the session it leaves (tabs.ts _wvLibTabPinNameSet).
            if (home) { try { P._wvLibTabPinNameSet(home, P._wvLibTabPinNameOwn(libs[0] || null)); } catch (_) {} }
            // Zotero's own pin from the session's record (the teardown unpinned it), or
            // the one-time pin of a session saved before Zotero pinned
            // (_wvTabSessionMigrateZoteroPins). First, so the pins keep the saved order.
            if (pinsAPI && home && !home.pinned && ((libs[0] && libs[0].pinned) || (first && first.pinHome))) {
                try { KZ.setPinned(home.id, true); } catch (_) {}
            }
            for (const t of libs.slice(1)) {
                // A copy: from now on the tab's data is its own, not the stored session's.
                const at: any = { type: "library-unloaded", title: t.title || "", data: Object.assign({}, t.data || {}), select: !!t.selected };
                if (Number.isInteger(t.index)) at.index = Math.min(t.index, KZ._tabs.length);
                const r: any = KZ.add(at);
                const nid = r && (r.id || (typeof r === "string" ? r : null));
                if (pinsAPI && t.pinned && nid) { try { KZ.setPinned(nid, true); } catch (_) {} }
            }
        } catch (e) { Zotero.debug("[Weavero] reconstruct library tabs err: " + e); }
        if (swapGroups) {
            try { P._wvTabGroupApplyEverywhere(); } catch (e) {}
        }
    }

    /** Recreate one reader window from a session window entry. Multi-tab windows
     *  reuse Weavero's reader-window augment-restore map (`_wvWTRestoreMap` +
     *  `_wvWTMaybeRestore`, the same path startup restore uses). */
    async _wvTabSessionReconstructReaderWindow(rw: any) {
        try {
            const items = (rw.tabs || [])
                .map((r: any) => ({ id: Zotero.Items.getIDFromLibraryAndKey(r.libraryID, r.itemKey), rec: r }))
                .filter((x: any) => x.id);
            if (!items.length) return;
            const first = items[0];
            const activeIndex = Math.max(0, items.findIndex((x: { rec: { selected?: boolean } }) => x.rec.selected));
            const entry: WvWTEntry = {
                extras: items.slice(1).map((x: any) =>
                    ({ itemID: x.id, pinned: !!x.rec.pinned, grp: x.rec.groupId || null, note: x.rec.type === "note" })),
                activeIndex,
                nativePinned: !!first.rec.pinned, nativeGrp: first.rec.groupId || null,
                order: items.map((x: any) => x.id),
                ...this._wvTabSessionEntryColour(rw),
            };
            const strip = this._getCompactTitleBarReader();
            let gone = false;   // once: an open can still be refused after the limit
            const elsewhere = async () => {
                if (gone) return;
                gone = true;
                entry.geom = rw.geom || null;
                await this._wvWTWindowWithoutHead(first.id, entry);
            };
            // Reader.open opens no note, and no second window for a document.
            if (first.rec.type === "note" || this._wvReaderWindowOwn(first.id)) { await elsewhere(); return; }
            // One document and no strip: nothing would take the entry before the limit.
            if (strip || items.length > 1) {
                this._wvWTRestoreMap = this._wvWTRestoreMap || {};
                this._wvWTRestoreMap[first.id] = entry;
                this._wvWTRestoreActive = true;
            }
            // As the startup's own limit (reader.ts): a window that never takes its
            // entry (its file is gone) would hold the tracking for good. Counted from
            // the end of the open below, which first waits for the document's library:
            // counted from here, a library over 30 s to load cost the window its other
            // tabs (review 2026-12-23). An open that never ends: 5 minutes.
            const timers: Set<unknown> = this._wvTabSessionEntryTimers || (this._wvTabSessionEntryTimers = new Set());
            let handle: unknown = null;
            const stop = () => { if (handle) { wvClearTimeout(handle); timers.delete(handle); handle = null; } };
            const limit = (ms: number) => {
                stop();
                if (this._wvDestroyed) return;
                const h: unknown = wvTimeout(() => {
                    timers.delete(h);
                    this._wvWTEntryLimit(first.id, entry, elsewhere);
                }, ms);
                timers.add(handle = h);
            };
            limit(300000);
            const loc = (first.rec.location && Number.isInteger(first.rec.location.pageIndex))
                ? { pageIndex: first.rec.location.pageIndex } : null;
            const before = new Set();
            try {
                const en = Services.wm.getEnumerator("zotero:reader");
                while (en.hasMoreElements()) before.add(en.getNext());
            } catch (e) {}
            try { await Zotero.Reader.open(first.id, loc, { openInWindow: true, allowDuplicate: true }); }   // a window reopen must not be redirected to a main-window tab copy (2026-09-16)
            catch (e) {
                Zotero.debug("[Weavero] session reader window refused (" + first.id + "): " + wvTabSessionErrText(e));
                stop();
                if (!this._wvDestroyed) await elsewhere();
                return;
            }
            this._wvWTTieHead(first.id);
            limit(typeof this._wvTabSessionEntryMs === "number" ? this._wvTabSessionEntryMs : 30000);
            // Placement (2026-07-15): find the window this open created and
            // restore its saved geometry — without this every reader window
            // reconstructed on a session switch opened at the default size.
            // No saved geometry (legacy session) → maximize instead.
            try {
                let newWin: any = null;
                for (let tries = 0; tries < 20 && !newWin; tries++) {
                    // This document's, once its page is there: one the user opened meanwhile was placed instead (2026-12-26).
                    const own = this._wvReaderWindowOwn(first.id);
                    newWin = own && !before.has(own) && [...Services.wm.getEnumerator("zotero:reader")].includes(own as never) ? own : null;
                    if (!newWin) await (Zotero as any).Promise.delay(150);
                }
                if (newWin) {
                    const name = this._wvTabSessionWindowName(rw);
                    if (name) this._wvWindowSetCustomTitle(newWin, name);
                    // Nothing took the entry (above): its colour here.
                    if (!strip && items.length === 1 && entry.glyph != null) this._wvGlyphRestore(newWin, entry.glyph, entry.glyphPicked === true);
                    if (rw.geom && rw.geom.x != null) (this as any)._wvApplyWindowGeom(newWin, rw.geom);
                    else { try { newWin.maximize(); } catch (e) {} }
                }
            } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionReconstructReaderWindow err: " + e); }
    }

    /** Weavero goes away: the limits above do not run on in the instance that is gone
     *  (index.ts destroy). */
    _wvTabSessionEntryTimersStop() {
        for (const h of (this._wvTabSessionEntryTimers || []) as Set<unknown>) wvClearTimeout(h);
        this._wvTabSessionEntryTimers = null;
    }

    /** Restore a main window's library view: select the saved collection, then
     *  apply the saved items-tree column layout + sort. Verified incantation:
     *  `_storeColumnPrefs` → `_resetColumns` → `sort` (the same path Zotero's own
     *  column picker / sort handlers use; columns + sort both live in the
     *  per-dataKey `_columnPrefs`). */
    async _wvTabSessionApplyMainState(w: any, entry: any) {
        try {
            const zp = w && w.ZoteroPane;
            if (!zp || !entry) return;
            // Hidden set first (absent = nothing hidden: a session switch
            // gives the reused anchor THIS session's set), so the saved
            // collection is selected in the filtered tree.
            try { if ((this as any)._wvHidRestore) await (this as any)._wvHidRestore(w, entry.hiddenColl || null); } catch (_) {}
            // The session's closed saved-search folders (absent = all open), same rule.
            try { if ((this as any)._wvSfRestore) (this as any)._wvSfRestore(w, entry.sfOpen || null); } catch (_) {}
            // The session's Bookmarks pane (absent = the defaults), same rule.
            try { if ((this as any)._wvBmpRestore) (this as any)._wvBmpRestore(w, entry.bmPane || null); } catch (_) {}
            // The session's collections funnel (absent = the default), same rule; before the
            // collection is selected, so it is selected in the filtered tree.
            try { if ((this as any)._wvCfRestore) await (this as any)._wvCfRestore(w, entry.collFunnel || null); } catch (_) {}
            // Custom title, same rule (absent = the default "Window N").
            try {
                const want = this._wvTabSessionWindowName(entry) || "";
                if (((w as any)._wvWindowTitle || "") !== want && (this as any)._wvWindowSetCustomTitle) (this as any)._wvWindowSetCustomTitle(w, want);
            } catch (_) {}
            // The Tags column's automatic count, same rule (absent = follow
            // Settings). No save: the restore itself is what is saved.
            try { if ((this as any)._wvTagsAutoSet) (this as any)._wvTagsAutoSet(w, typeof entry.tagsAuto === "boolean" ? entry.tagsAuto : null, { save: false }); } catch (_) {}
            // Its colour (absent = the one it has).
            try { if (entry.glyph != null) (this as any)._wvGlyphRestore(w, entry.glyph, entry.glyphPicked === true); } catch (_) {}
            // Its own pane sizes (absent = the ones it has).
            try { if (entry.paneSizes) (this as any)._wvPaneSizesApply(w, entry.paneSizes); } catch (_) {}
            // A window other than the first: its own pin (absent = none) and
            // section states (pane.ts _wvPanePrefsApply; the first window keeps
            // Zotero's own settings). On a Zotero with its own windows, any
            // window: Zotero's window settings.
            try { if ((this as any)._wvPanePrefsApply) (this as any)._wvPanePrefsApply(w, entry); } catch (_) {}
            // Collection first — selecting it reloads the items view.
            if (entry.collection && zp.collectionsView
                    && typeof zp.collectionsView.selectByID === "function") {
                try { await zp.collectionsView.selectByID(entry.collection); } catch (_) {}
            }
            if (entry.columnPrefs) {
                const iv: any = zp.itemsView;
                if (iv && typeof iv._storeColumnPrefs === "function"
                        && typeof iv._resetColumns === "function") {
                    try {
                        iv._storeColumnPrefs(JSON.parse(JSON.stringify(entry.columnPrefs)));
                        await iv._resetColumns();
                        try { await iv.sort(); } catch (_) {}
                    } catch (e) { Zotero.debug("[Weavero] apply columnPrefs err: " + e); }
                }
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionApplyMainState err: " + e); }
    }

    /** Rebuild a session's window topology: main windows (primary in place +
     *  extras via the dev-window spawn queue) and reader windows. `tabGroups`
     *  (when present) becomes the global tab-group set for this session — swapped
     *  in BEFORE the tabs are rebuilt (which carry their `wvGroupId` stamps), so
     *  groups are session-specific instead of carrying across. */
    async _wvTabSessionReconstruct(windows: any[], tabGroups?: any[]) {
        const hold = this._wvTabSessionHold = {};
        this._wvTabSessionFirstOpen = null;
        this._wvTabSessionPinsTake(windows);
        if (Array.isArray(tabGroups)) {
            this._wvTabGroupRestoreGuard = true;
            this._wvStartupGuard = false;   // this session's guard now, not the start's
        }
        try {
            await this._wvTabSessionReconstructTabs(windows, tabGroups);
            this._wvTabSessionFirstBack(windows);
        }
        finally {
            void this._wvTabSessionHoldEnd(hold);
            this._wvTabSessionPinsDraw();
        }
    }

    /** Throws when a document of the session's first window did not open. Each part of the rebuild
     *  only logs its errors: the session became the current one without its documents, and was
     *  recorded so (2026-12-26). A document that is gone from the library, or that no tab can show,
     *  is not waited for. What had opened is noted as soon as that window is filled
     *  (_wvTabSessionFirstOpen): a document the user closes while the other windows open did open
     *  (2026-12-27). Guard: test/session-switch-fails.spec.js. */
    _wvTabSessionFirstBack(windows: Array<{ kind?: string; noLibrary?: unknown; tabs?: WvSessionTabRecord[] } | null>) {
        const kindOf = (id: number) => (this as unknown as { _wvItemTabKind(id: number): string | null })._wvItemTabKind(id);
        const native = wvNativeWindows();
        const first = (windows || []).find((w) => w && w.kind === "main" && !(native && w.noLibrary));
        const open = this._wvTabSessionFirstOpen || wvMainItemsOpen();
        const missing = ((first && first.tabs) || []).filter((t) => {
            const id = t && t.itemKey ? Zotero.Items.getIDFromLibraryAndKey(t.libraryID, t.itemKey) : false;
            return !!id && !open.has(id) && !!kindOf(id);
        });
        if (missing.length) throw new Error(missing.length + " document(s) of the session did not open");
    }

    /** A window of a session that is not open, put in the saved windows as `entryId`, opens in the current
     *  session. Its pins join the ones there, and wait for its tabs as a switch's do. */
    async _wvTabSessionReopenPinned(rec: Record<string, unknown>, entryId: string): Promise<void> {
        const hold = this._wvTabSessionHold = {};
        this._wvTabSessionPinsTake([rec], true);
        try { await this._wvSavedWindowReopen(entryId); }
        finally {
            this._wvTabSessionHoldEnd(hold).catch((e) => Zotero.logError(e));
            this._wvTabSessionPinsDraw();
        }
    }

    /** The end of a rebuild, or of one that failed: no tab group is taken for empty, and no pin for
     *  closed, until its windows and tabs are back (_wvTabSessionComing); then both are drawn, and
     *  what no tab came for goes. By that state, not after a time: it was 2.5 s for the groups and
     *  15 s for the pins, each rebuild with its own timers, and a group whose window came later was
     *  deleted, in the session's record too (2026-12-25: two switches in quick succession; one was
     *  enough on Zotero 10). Only the last rebuild started ends it. The 40 s are for a window that
     *  never comes, as in _wvTabSessionAllBack: Zotero 11's list of them has no limit. Weavero turned
     *  off meanwhile: nothing drawn, its marks are off the windows already.
     *  Guard: test/session-switch-overlap.spec.js. */
    async _wvTabSessionHoldEnd(hold: object): Promise<void> {
        const mine = () => this._wvTabSessionHold === hold && !this._wvDestroyed, end = Date.now() + 40000;
        while (mine() && this._wvTabSessionComing() && Date.now() < end) await wvSleep(100);
        if (!mine()) return;
        this._wvTabSessionHold = null;
        if (!this._wvStartupGuard) this._wvTabGroupRestoreGuard = false;
        this._wvTabSessionPinsDraw();
        try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
        this._wvTabSessionTrackingUpdate();   // refused until now
    }

    /** The session's main-window pins become the pin list, before anything closes:
     *  the outgoing session's are saved with it already (the switch flushes it
     *  first). While its tabs come back, a pin whose tab is not open yet is kept
     *  (tabs.ts _applyPinnedTabs reads `_wvTabSessionHold`). */
    _wvTabSessionPinsTake(windows: any[], add = false) {
        const pins: any[] = add ? this._pinnedTabsGet() : [], seen = new Set<string>(pins.map((p) => p.libraryID + ":" + p.itemKey));
        // On a Zotero with its own windows a session's reader window reopens as a window
        // like any other, so its pins join the list too; elsewhere its strip keeps them.
        const native = wvNativeWindows();
        for (const w of windows || []) {
            if (!w || !(w.kind === "main" || (native && w.kind === "reader"))) continue;
            for (const t of w.tabs || []) {
                if (!t || !t.pinned || t.itemKey == null) continue;
                const k = t.libraryID + ":" + t.itemKey;
                if (seen.has(k)) continue;
                seen.add(k);
                pins.push({ libraryID: t.libraryID, itemKey: t.itemKey });
            }
        }
        try { (this as any)._pinnedTabsSet(pins); } catch (e) {}
    }

    /** The pins drawn in every main window. */
    _wvTabSessionPinsDraw() {
        for (const w of wvMainWins()) { try { (this as any)._applyPinnedTabs(w); } catch (e) {} }
    }

    async _wvTabSessionReconstructTabs(windows: any[], tabGroups?: any[]) {
        wvStartRepairOver(this._wvStartRepair);   // the session left is recorded: nothing of it is put back any more
        if (wvNativeWindows()) return this._wvTabSessionReconstructNative(windows, tabGroups);
        const mains = (windows || []).filter((w: any) => w.kind === "main");
        const readers = (windows || []).filter((w: any) => w.kind === "reader");
        try {
            Zotero.debug("[Weavero] session reconstruct: open main windows="
                + Zotero.getMainWindows().length + " (managed="
                + Zotero.getMainWindows().filter((w: any) => w._wvManagedWindow).length
                + "), session main entries=" + mains.length + ", reader entries=" + readers.length);
        } catch (e) {}
        // Swap in the session's tab groups under a restore guard so the apply
        // pass doesn't delete groups whose tabs haven't been re-stamped yet.
        // Legacy sessions (no tabGroups field) leave the current groups alone.
        const swapGroups = Array.isArray(tabGroups);
        if (swapGroups) {
            try {
                (this as any)._tabGroupsSet(JSON.parse(JSON.stringify(tabGroups)));
            } catch (e) { Zotero.debug("[Weavero] reconstruct group-swap err: " + e); }
        }
        const kept = this._wvTabSessionTearDown();
        if (mains.length) {
            // Primary main window = the one that stayed, reused.
            // Teardown left it at the library tab; restoreState re-adds the rest
            // (it honors each record's `selected`), then we restore the library
            // view (collection + columns + sort).
            const primary = kept || Zotero.getMainWindow();
            try {
                const Z: any = primary && (primary as any).Zotero_Tabs;
                if (Z && (mains[0].tabs || []).length && typeof Z.restoreState === "function") {
                    const states = this._wvTabSessionToGetStateTabs(mains[0].tabs); Object.assign(primary as object, { _wvDevComing: { kind: "main-dev", tabs: states, geom: mains[0].geom || null, wvMainState: this._wvTabSessionMainStateOf(mains[0]) } });   // closed meanwhile: window-closing.ts
                    try { await Z.restoreState(states); }
                    catch (e) { Zotero.debug("[Weavero] reconstruct primary err: " + wvTabSessionErrText(e)); }
                    // It stops at the first tab that fails, and passes over an item not loaded yet.
                    await this._wvReaddDroppedTabs(Z, states, { tag: "session" });
                    this._wvTabSessionFirstOpen = wvMainItemsOpen();
                }
            } catch (e) { Zotero.debug("[Weavero] reconstruct primary err: " + e); }
            try { await this._wvTabSessionApplyMainState(primary, mains[0]); } catch (_) {}
            // Extra main windows: queue the rest and spawn them one at a time
            // (the dev-window machinery consumes the queue in onMainWindowLoad).
            const extraGroups = mains.slice(1)
                .filter((m: any) => (m.tabs || []).length)   // skip windows with only a library tab
                .map((m: any) => ({
                    // By its kind the quit's capture knows it: a window still queued then
                    // was in no record, and gone at the next start (review 2026-12-23).
                    kind: "main-dev",
                    tabs: this._wvTabSessionToGetStateTabs(m.tabs),
                    // Carried into the spawned window so it restores its OWN
                    // collection + items-tree columns/sort, not the anchor's.
                    wvMainState: this._wvTabSessionMainStateOf(m),
                    // Placement (2026-07-15) — the spawn path applies it;
                    // entries without one (legacy sessions) get maximized
                    // there instead of the tiny default window.
                    geom: m.geom || null,
                }));
            if (extraGroups.length) {
                try {
                    Zotero.debug("[Weavero] session reconstruct: spawning " + extraGroups.length
                        + " extra main window(s)");
                    this._wvDevSpawnQueue = (this._wvDevSpawnQueue || []).concat(extraGroups);
                    this._wvSpawnNextDevWindow();
                } catch (e) { Zotero.debug("[Weavero] reconstruct extra-main err: " + e); }
            }
        }
        for (const rw of readers) {
            try { await this._wvTabSessionReconstructReaderWindow(rw); } catch (_) {}
        }
        try {
            const st = wvTimeout;
            st(() => {
                try {
                    const wins = Zotero.getMainWindows();
                    const empty = wins.filter((x: any) => {
                        const Z = x.Zotero_Tabs;
                        return Z && Z._tabs.filter((t: any) => t.type !== "library").length === 0;
                    }).length;
                    Zotero.debug("[Weavero] session reconstruct done: main windows="
                        + wins.length + ", empty=" + empty);
                } catch (e) {}
            }, 1800);
        } catch (e) {}
        if (swapGroups) {
            try { (this as any)._wvTabGroupApplyEverywhere(); } catch (e) {}
        }
    }

    /** With a read-only store, the tabs a switch or New Session is about to close are kept
     *  in memory only: said before they are (review 2026-12-23), once until Zotero closes, and
     *  over the window that stays: a PDF's own window, where it can be asked, closes with them.
     *  Guard: test/session-switch-overlap.spec.js. */
    _wvTabSessionUnsavedSay() {
        if (this._wvTabSessionReadOnly) wvUnsavedNotice(this, "sessions", "weavero-sessions-unsaved", "", this._wvTabSessionKeep());
    }

    /** One switch or New Session at a time, in the order asked. A second one started
     *  while the first rebuilt recorded the half-built workspace into the session
     *  being left, whose missing tabs were lost (review 2026-12-23). `behind` says one is
     *  ahead, `before` is its end; `done` lets the next one go and must always run. Guard: test/session-switch-overlap.spec.js. */
    _wvTabSessionTurnTake(): { behind: boolean; before: Promise<void>; done: () => void } {
        const behind = this._wvTabSessionTurn != null;
        const before: Promise<void> = this._wvTabSessionTurn ?? Promise.resolve();
        let end: () => void = () => {};
        const mine = new Promise<void>((r) => { end = r; });
        this._wvTabSessionTurn = mine;
        return { behind, before, done: () => { if (this._wvTabSessionTurn === mine) this._wvTabSessionTurn = null; end(); } };
    }

    /** Whether windows or tabs are still coming back, from the start or from a switch:
     *  Weavero's reader windows and extra windows (Zotero 10), the start as a whole
     *  (index.ts lifts its guard once all is there, 35 s at most), a window being filled,
     *  and the windows Zotero 11 has still to restore. */
    _wvTabSessionComing(): boolean {
        if (this._wvWTRestoreActive || this._wvDevWindowsPending() || this._wvStartupGuard) return true;
        if (wvMainWins().some((w) => wvRestoreRunning(w))) return true;
        const S = wvNativeWindows() ? wvZoteroSession() : null;
        return !!S && typeof S.getPendingPaneStates === "function" && !wvSessionRestoreDone(S);
    }

    /** Waits for the above before a switch or New Session: what is open is then only a
     *  part of the session, and the switch would record that part and close it. Says so
     *  after a second. False when it is not all there after `_wvTabSessionSettleMs`: the
     *  caller then changes nothing, and the user is told. It went on, without recording:
     *  documents opened meanwhile, or whole windows still to open, were in no session
     *  (review 2026-12-23, j4-tabs 1 and 2). Something that never ends does not hold the
     *  sessions for good: asked again a minute after a refusal, it goes through after the wait. The start's last repair: its own time only (lib/start-repair.ts).
     *  Guard: test/session-switch-overlap.spec.js. */
    async _wvTabSessionSettled(): Promise<boolean> {
        const max = typeof this._wvTabSessionSettleMs === "number" ? this._wvTabSessionSettleMs : 20000;
        const t0 = Date.now();
        const say = (id: string, opts: object) => this._wvToast("", [wvStr(id)], { id: "wv-session-wait-toast", ...opts });
        let told = false, box: unknown = null;
        try {
            for (let coming; !this._wvDestroyed && ((coming = this._wvTabSessionComing()) || wvStartRepairOn(this._wvStartRepair));) {
                const now = Date.now();
                if (coming && now - t0 >= max) {
                    if (this._wvTabSessionStuckAt && now - this._wvTabSessionStuckAt > 60000) break;
                    Zotero.debug("[Weavero] session switch: windows or tabs are still coming back after " + max + " ms; nothing is changed");
                    if (!this._wvTabSessionStuckAt) this._wvTabSessionStuckAt = now;
                    say("weavero-session-not-changed", { autoCloseMs: 15000 });
                    box = null;   // replaced
                    return false;
                }
                if (!told && now - t0 >= 1000) {
                    told = true;
                    box = say("weavero-session-coming", { accent: "info" });
                }
                await wvSleep(100);
            }
            this._wvTabSessionStuckAt = 0;
            return true;
        }
        finally { if (box) wvNoticeClose(box); }
    }

    /** A switch or New Session that is not to happen now: tracking goes on. The switch before may have ended
     *  while this one waited, and left its mark to it (_wvTabSessionAllBack): its end is made again. */
    _wvTabSessionStay() {
        this._wvTabSessionSwitching = false;
        const doc = this._wvTabSessionDoc;
        if (doc.switchingTo && doc.switchingTo === doc.activeSessionId && !this._wvTabSessionBacking && !this._wvTabSessionResuming) void this._wvTabSessionAllBack();
        else this._wvTabSessionTrackingUpdate();
    }

    /** The documents that are open, read off the tabs themselves: a capture that fails half-way returns what
     *  it has, and a tab it could not record is missing from it without a word. Windows put away and tabs of
     *  deleted items left out. */
    _wvTabSessionOpenDocs(): string[] {
        const ids: number[] = [];
        for (const w of wvMainWins()) {
            if (wvWindowPutAway(w)) continue;
            for (const t of w.Zotero_Tabs._tabs as Array<{ type?: string; data?: { itemID?: number } }>) {
                if (/^(reader|note)(-|$)/.test(String(t.type)) && t.data && t.data.itemID) ids.push(t.data.itemID);
            }
        }
        for (const w of Services.wm.getEnumerator("zotero:reader") as unknown as Iterable<Window & { _wvWT?: { tabs?: Array<{ itemID?: number }> } }>) {
            if (wvWindowPutAway(w)) continue;
            for (const t of (w._wvWT && w._wvWT.tabs) || []) if (t.itemID) ids.push(t.itemID);
        }
        return ids.map((id) => wvTabItemRef(id)).flatMap((i) => (i ? [i.libraryID + "/" + i.key] : []));
    }

    /** Whether every document that is open, and every tab group, is in a session's record: a switch
     *  replaces both. A saved group has no document open to speak for it (review, 2026-12-26). */
    _wvTabSessionAllKnown(): boolean {
        type W = { tabs?: Array<{ libraryID: number; itemKey: string }> };
        const keys = (l: W[]) => l.flatMap((w) => (w.tabs || []).map((t) => t.libraryID + "/" + t.itemKey));
        const known = new Set((this._wvTabSessionList() as Array<{ windows?: W[]; tabs?: W["tabs"] }>).flatMap((s) => keys(s.windows || [{ tabs: s.tabs }])));
        return keys(this._wvTabSessionCaptureWindows() as W[]).concat(this._wvTabSessionOpenDocs()).every((k) => known.has(k))
            && wvKeepGroupsKnown((this as unknown as { _tabGroupsGet(): WvKeepGroup[] })._tabGroupsGet() || [], this._wvTabSessionList());
    }

    /** Records what is open before a change of session closes it: in the current session, or as a session of
     *  its own when there is none (_wvTabSessionKeepOpen; `kept.own`: the one this change made already). So is
     *  what is in no session after that (a mark left over). A start that finishes a switch records nothing:
     *  what is open is no session's (_wvTabSessionResume). False: something open is in no session. */
    async _wvTabSessionRecordOpen(to: string | null, kept: { own: WvKeepSession | null }): Promise<boolean> {
        try {
            const loose = !this._wvTabSessionDoc.switchingTo, id = this._wvTabSessionGetActiveId();
            if (loose && id && id !== to) await this._wvTabSessionTrackingFlush({ force: true });
            const none = loose && !this._wvTabSessionGetActiveId();
            if (this._wvTabSessionResuming || !(none || !this._wvTabSessionAllKnown())) return this._wvTabSessionAllKnown();
            const had = kept.own;
            kept.own = await this._wvTabSessionKeepOpen(had) || had;
            if (this._wvTabSessionAllKnown()) return true;
            // One that does not hold it all is no use, unless the change before it wrote it already.
            if (kept.own && !had) {
                this._wvTabSessionDoc.sessions = this._wvTabSessionDoc.sessions.filter((s: object) => s !== kept.own);
                kept.own = null;
            }
            return false;
        }
        catch (e) {
            Zotero.debug("[Weavero] session record err: " + wvTabSessionErrText(e));
            return false;
        }
    }

    /** The step before every teardown: what is open is recorded, then the change to session `to` (`made`: New
     *  Session's own, new) is marked as under way, on the disk. False: nothing is changed, the caller closes
     *  nothing, and the user is told. Looked at again after the last write, whatever the marks say: a session
     *  deleted at the wrong moment left one that turned the recording off, and the open tabs were closed all
     *  the same (review j5-sessions 1 and 2, 2026-12-23). Guard: test/session-switch-overlap.spec.js. */
    async _wvTabSessionLeave(to: string, made?: object): Promise<boolean> {
        const doc = this._wvTabSessionDoc, kept: { own: WvKeepSession | null } = { own: null };
        for (let n = 0; n < 3; n++) {
            if (!(await this._wvTabSessionRecordOpen(made ? null : to, kept))) break;
            const active = doc.activeSessionId, mark = doc.switchingTo;
            if (made) { doc.sessions.push(made); doc.activeSessionId = to; }
            // Written before anything closes: when Zotero closes meanwhile, the next start took the
            // half-built workspace for the session being left, and its record was lost (2026-12-23).
            // It finishes the change instead (_wvTabSessionResume).
            doc.switchingTo = to;
            await this._wvTabSessionPersist();
            let known = false;
            try { known = this._wvTabSessionAllKnown(); } catch (e) {}
            if (known) return true;
            // A document opened during that write: once more.
            if (made) doc.sessions = doc.sessions.filter((s: object) => s !== made);
            doc.activeSessionId = active;
            if (mark) doc.switchingTo = mark; else delete doc.switchingTo;
        }
        await this._wvTabSessionPersist(true);
        if (!this._wvTabSessionResuming) this._wvToast("", [wvStr("weavero-session-not-recorded")], { id: "wv-session-wait-toast", autoCloseMs: 15000 });
        return false;
    }

    /** SWITCH to a saved session: preserve the outgoing workspace → reconstruct
     *  the target → make the target the active (tracked) session. */
    async _wvTabSessionSwitch(id: string) {
        const turn = this._wvTabSessionTurnTake();
        try {
            if (turn.behind) {
                await turn.before;
                // Asked twice (a double click): the one before opened it.
                if (this._wvDestroyed || this._wvTabSessionGetActiveId() === id) return;
            }
            await this._wvTabSessionSwitchNow(id);
        }
        finally { turn.done(); }
    }

    /** The switch itself, its turn come (_wvTabSessionSwitch). */
    async _wvTabSessionSwitchNow(id: string) {
        await this._wvTabSessionInit();
        this._wvTabSessionUnsavedSay();
        try { await this._wvTabSessionMigrateZoteroPins(); } catch (e) { Zotero.debug("[Weavero] session pin migration err: " + e); }
        // A Move to Session under way finishes first (its write, then its close).
        // No await from here to the `_wvTabSessionSwitching` flag below, so no move
        // starts in between: a move asked later sees the flag and refuses.
        await this._wvMoveToSessionSettled();
        if (!this._wvTabSessionList().some((s: WvSessionEntry) => s.id === id)) return;
        this._wvTabSessionSwitching = true;   // suppress tracking during teardown/rebuild
        this._wvTabSessionTrackingCancel();   // a pending capture must not fire mid-switch
        let targetWindows: object[] = [];
        try {
            const settled = await this._wvTabSessionSettled();
            if (this._wvDestroyed) return;   // Weavero went away while this waited
            if (!settled) { this._wvTabSessionStay(); return; }
            if (!this._wvTabSessionResuming) this._wvTabSessionMarkDone();
            const sess = this._wvTabSessionList().find((s: any) => s.id === id);
            if (!sess) { this._wvTabSessionStay(); return; }   // deleted while this waited
            // Copy the target topology BEFORE any flush rewrites window objects.
            targetWindows = Array.isArray(sess.windows) ? sess.windows.slice()
                : [{ kind: "main", tabs: (sess.tabs || []) }];   // legacy fallback
            // Snapshot the target's groups too (before any flush rewrites them).
            const targetGroups = Array.isArray(sess.tabGroups)
                ? JSON.parse(JSON.stringify(sess.tabGroups)) : undefined;
            // Preserve the OUTGOING workspace, or close nothing.
            if (!(await this._wvTabSessionLeave(id))) { this._wvTabSessionStay(); return; }
            try { await this._wvTabSessionReconstruct(targetWindows, targetGroups); }
            catch (e) {   // half built: neither session's
                await this._wvTabSessionStaysOpen();
                await this._wvTabSessionLoose();
                this._wvToast("", [wvStr("weavero-session-not-whole")], { id: "wv-session-wait-toast", autoCloseMs: 15000 });
                throw e;
            }
            await this._wvTabSessionStaysOpen();
        } finally {
            this._wvTabSessionSwitching = false;
        }
        // The session's split views, once its tabs are back (tab-split.ts).
        try {
            // Each with its window's fingerprint, so it goes back into that window
            // only (tab-split.ts fingerprintOf); a session saved before 1.0.5-dev.4
            // gets it from its window's record.
            const recs = targetWindows.filter((w: any) => w && w.kind === "main").flatMap((w: any) => {
                if (!Array.isArray(w.splits) || !w.splits.length) return [];
                let fp: string[] | null = null;
                return w.splits.map((s: any) => (Array.isArray(s && s.w) && s.w.length) ? s
                    : Object.assign({}, s, { w: fp || (fp = (this as any)._wvTabSplitFingerprintOfRecord(w)) }));
            });
            (this as any)._wvTabSplitSessionAdopt(recs);
        } catch (e) {}
        // The target — whatever it is, including the auto slot — becomes the
        // active (tracked) session, so the dropdown always marks where you are.
        // Deleted meanwhile: what is open is no session's.
        if (!this._wvTabSessionList().some((s: WvSessionEntry) => s.id === id)) { await this._wvTabSessionLoose(); return; }
        await this._wvTabSessionSetActiveId(id, true);
        // Zotero 10 opens the other windows one after the other, for two seconds and more: not waited for.
        const over = this._wvTabSessionAllBack();
        if (!this._wvTabSessionComing()) await over;
    }

    /** Zotero is closing: this waits, and so ends with it. A quit does not stop a switch, whose
     *  last windows then never opened: it named the session it opened as the current one, and the
     *  next start recorded the windows that were there into it (2026-12-23, real quits). The mark
     *  stays instead (`switchingTo`), and the next start finishes. A quit called off goes on here. */
    async _wvTabSessionStaysOpen(): Promise<void> {
        const closing = () => !!(this as { _wvQuitting?: boolean })._wvQuitting || !!Services.startup.shuttingDown;
        while (closing()) await wvSleep(250);
    }

    /** The last of a switch: its mark goes when every window is back and what the next start opens is
     *  on the disk. Zotero writes its own windows five minutes after the last change (session.js): killed
     *  before, it started with those of the session left, which were then recorded into the one opened
     *  (2026-12-23, real kills). A window that never comes does not hold the sessions for good.
     *  The mark is the current session's, whichever that is by then: saved under another id meanwhile, its
     *  mark follows it. Only the last one started takes it away, or a switch behind sees to it. */
    async _wvTabSessionAllBack(): Promise<void> {
        const doc = this._wvTabSessionDoc, end = Date.now() + 40000, run = {};
        let last = false;
        this._wvTabSessionBacking = run;
        try {
            await this._wvTabSessionLeaving;
            while (this._wvTabSessionComing() && Date.now() < end) await wvSleep(100);
            await this._wvTabSessionStaysOpen();
            await this._wvTabSessionWindowsSave();
        }
        finally {
            last = this._wvTabSessionBacking === run;
            if (last) this._wvTabSessionBacking = null;
        }
        if (!last || this._wvDestroyed || this._wvTabSessionSwitching || doc !== this._wvTabSessionDoc || !doc.switchingTo || doc.switchingTo !== doc.activeSessionId) return;
        delete doc.switchingTo;
        await this._wvTabSessionPersist(true);
        this._wvTabSessionTrackingUpdate();
    }

    /** The windows as they are now, where the next start reads them. */
    async _wvTabSessionWindowsSave(): Promise<void> {
        const P = this as unknown as { _wvWindowStoreSaveSync: () => void; _wvWindowStoreWriteChain?: Promise<unknown>; _wvWindowStoreUnreadOver(): Promise<void> };
        try { await P._wvWindowStoreUnreadOver(); } catch (e) {}
        try { P._wvWindowStoreSaveSync(); await P._wvWindowStoreWriteChain; } catch (e) {}
        try { await Zotero.Session.save(); } catch (e) {}
    }

    /** All its windows are here (_wvTabSessionSettled): the current session's own mark is over. */
    _wvTabSessionMarkDone() {
        const doc = this._wvTabSessionDoc;
        if (doc.switchingTo && doc.switchingTo === doc.activeSessionId) delete doc.switchingTo;
    }

    /** The workspace belongs to no session from now on; every session keeps its record. */
    async _wvTabSessionLoose() {
        this._wvTabSessionDoc.activeSessionId = null;
        delete this._wvTabSessionDoc.switchingTo;
        await this._wvTabSessionPersist(true);
    }

    /** At a start, once its windows are back (index.ts): finishes the switch Zotero closed
     *  in the middle of. Only when all that is open is recorded in a session: anything else
     *  would be closed and lost, so that workspace is left as it is, of no session; looked at again once the
     *  windows still coming are there (_wvTabSessionLeave). Guard: test/session-switch-overlap.spec.js. */
    async _wvTabSessionResume(): Promise<void> {
        try {
            await this._wvTabSessionInit();
            const doc = this._wvTabSessionDoc as { switchingTo?: string; activeSessionId?: string | null } | null;
            const to = doc && doc.switchingTo;
            if (!doc || !to || this._wvTabSessionSwitching || this._wvDestroyed) return;
            const target = this._wvTabSessionList().some((s: WvSessionEntry) => s.id === to);
            if (target && this._wvGetEnableTabSessions() && this._wvTabSessionAllKnown()) {
                Zotero.debug("[Weavero] session switch: Zotero closed in the middle of it; finished now");
                this._wvTabSessionResuming = true;   // the mark is a start's: what is open is no session's to record
                try { await this._wvTabSessionSwitch(to); }
                finally { this._wvTabSessionResuming = false; }
                // Not done after all (windows still on their way, a failure).
                if (doc.switchingTo && !this._wvTabSessionBacking && !this._wvDestroyed) await this._wvTabSessionLoose();
            }
            else await this._wvTabSessionLoose();
        } catch (e) { Zotero.debug("[Weavero] session switch resume err: " + wvTabSessionErrText(e)); }
    }

    // ---- Small UI helpers --------------------------------------------------

    _wvTabSessionTabCountLabel(n: number) {
        return wvStr("weavero-tabs-tab-count", { count: n });
    }

    /** "N windows · M tabs" (windows part omitted when unknown/1-and-
     *  legacy) — sessions show their window count alongside the tab count
     *  (user request 2026-07-13). */
    _wvTabSessionCountsLabel(nWins: number, nTabs: number) {
        const tabs = this._wvTabSessionTabCountLabel(nTabs);
        if (!nWins || nWins < 1) return tabs;
        return wvStr("weavero-window-count", { count: nWins }) + " · " + tabs;
    }

    _wvTabSessionCountWindows(s: any) {
        try { return Array.isArray(s && s.windows) ? s.windows.length : 0; } catch (e) { return 0; }
    }

    /** "New session": preserve the CURRENT workspace in the current session, then
     *  open a FRESH empty workspace (one main window, library tab only) as a new
     *  current session. The session you were in stays saved in the list — nothing
     *  is lost. Destructive (it tears the current windows/tabs down), so the
     *  outgoing session is flushed + persisted BEFORE any teardown, and tracking is
     *  suppressed during the rebuild. */
    async _wvTabSessionNewEmpty(_win: any) {
        const turn = this._wvTabSessionTurnTake();
        try {
            if (turn.behind) { await turn.before; if (this._wvDestroyed) return; }
            await this._wvTabSessionNewEmptyNow();
        }
        finally { turn.done(); }
    }

    /** New Session itself, its turn come (_wvTabSessionNewEmpty). */
    async _wvTabSessionNewEmptyNow() {
        await this._wvTabSessionInit();
        this._wvTabSessionUnsavedSay();
        await this._wvMoveToSessionSettled();   // as _wvTabSessionSwitch: a move under way finishes first
        this._wvTabSessionSwitching = true;   // suppress tracking during teardown/rebuild
        this._wvTabSessionTrackingCancel();
        let made = false;
        try {
            const settled = await this._wvTabSessionSettled();
            if (this._wvDestroyed) return;   // as in _wvTabSessionSwitchNow
            if (!settled) { this._wvTabSessionStay(); return; }
            if (!this._wvTabSessionResuming) this._wvTabSessionMarkDone();
            // The fresh, empty session, the current one once the outgoing workspace is recorded.
            const now = Date.now();
            const sess = {
                id: this._wvTabSessionNewId(),
                name: this._wvTabSessionDefaultName(),
                created: now, modified: now, lastUsed: now,
                windows: [{ kind: "main", tabs: [] }],
                tabGroups: [],
            };
            if (!(await this._wvTabSessionLeave(sess.id, sess))) { this._wvTabSessionStay(); return; }
            // Tear the current windows/tabs down to one empty main window.
            try { await this._wvTabSessionReconstruct(sess.windows, sess.tabGroups); }
            catch (e) { await this._wvTabSessionStaysOpen(); await this._wvTabSessionLoose(); throw e; }
            await this._wvTabSessionStaysOpen();
            made = true;
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionNewEmpty err: " + e); }
        finally { this._wvTabSessionSwitching = false; }
        // Refresh any open tabs-menu so it shows the new current session + list.
        try {
            for (const w of Zotero.getMainWindows()) {
                const panel: any = w.document && w.document.querySelector("#zotero-tabs-menu-panel");
                if (panel && panel.state !== "closed" && typeof panel.refreshList === "function") panel.refreshList();
            }
        } catch (_) {}
        if (made) await this._wvTabSessionAllBack();
    }

    /** Switch to a session — IMMEDIATELY, no confirm dialog. Switching is safe and
     *  automatic now: the session you're leaving is the live current session and
     *  keeps its tabs, so nothing is ever lost. (Name kept for its callers.) */
    _wvTabSessionConfirmSwitch(_win: any, id: string) {
        try {
            const sess = this._wvTabSessionList().find((s: any) => s.id === id);
            if (!sess) return;
            this._wvTabSessionSwitch(id);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionConfirmSwitch err: " + e); }
    }

    _wvTabSessionPromptRename(win: any, id: string) {
        try {
            const sess = this._wvTabSessionList().find((s: any) => s.id === id);
            if (!sess) return;
            const valObj = { value: sess.name || "" };
            const ok = Services.prompt.prompt(win, wvStr("weavero-session-rename-title"),
                wvStr("weavero-session-rename-label"), valObj, null, {});
            if (!ok) return;
            const name = (valObj.value || "").trim();
            if (name) this._wvTabSessionRename(id, name);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionPromptRename err: " + e); }
    }

    /** What is asked before a session is deleted: its saved windows stay (lib/saved-windows.ts), and how many. */
    _wvTabSessionDeleteQuestion(sess: WvSessionEntry): string {
        return wvStr("weavero-session-delete-confirm", { name: typeof sess.name === "string" ? sess.name : "", saved: this._wvTabSessionSavedCount(sess.id) });
    }

    /** How many windows saved with Save and Close Window session `id` has. */
    _wvTabSessionSavedCount(id: string): number {
        const l = (this as unknown as { _wvSavedWindowsList(): Array<{ sessionId?: string | null }> })._wvSavedWindowsList();
        return l.filter((e) => e && e.sessionId === id).length;
    }

    async _wvTabSessionConfirmDelete(win: any, id: string) {
        try {
            const sess = this._wvTabSessionList().find((s: any) => s.id === id);
            if (!sess) return;
            await (this as unknown as { _wvSavedWindowsInit(): Promise<unknown> })._wvSavedWindowsInit();
            const ok = Services.prompt.confirm(win, wvStr("weavero-session-delete-title"), this._wvTabSessionDeleteQuestion(sess));
            if (!ok) return;
            this._wvTabSessionDelete(id);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionConfirmDelete err: " + e); }
    }

    // ---- Tabs-list ("List all tabs" dropdown) integration ------------------
    // The feature lives in the tabs-menu panel, mirroring the "Tab Groups"
    // section (tab-groups.ts `_wvTabsMenuGroupsSection`): a "Sessions" header,
    // a "Save current tabs" row, then one row per saved session. Left-click a
    // session row = switch; right-click = manage popup. Own `wv-sessmenu-*`
    // classes (NOT the group ones) so the styling intent stays clear.

    _wvEnsureTabSessionStyles(doc: any) {
        try {
            const css = [
                // The Researchers tab's icon in another window's rows: people.ts's own rule is
                // only in the windows that opened the tab (G-20261220-9).
                WV_PP_ICON_CSS,
                WV_SG_ICON_CSS,
                WV_LO_ICON_CSS,
                // The dimming sits on the title, not the header, so the sort
                // chips keep full contrast (border pre-dimmed to match).
                ".wv-sessmenu-header {",
                "  margin: 8px 4px 2px; padding: 4px 6px 2px;",
                "  border-top: 1px solid rgba(127,127,127,0.21);",
                "  font-size: 11px; font-weight: 600;",
                "  display: flex; align-items: center; gap: 4px;",
                "}",
                ".wv-sessmenu-header-title { flex: 1 1 auto; opacity: 0.7; }",
                // Sort control: the annotations pane's dropdown chip + direction
                // arrow (reader-panels .wv-outline-src-chip / .wv-ann-sortchip).
                ".wv-sessmenu-sortdrop, .wv-sessmenu-sortdir {",
                "  appearance: none; -moz-appearance: none; flex: 0 0 auto; margin: 0;",
                "  font: inherit; font-size: 10.5px; font-weight: 500; color: inherit;",
                "  background: transparent; border: 1px solid rgba(127,127,127,0.3);",
                "  border-radius: 10px; padding: 1px 7px; cursor: pointer; white-space: nowrap;",
                "}",
                ".wv-sessmenu-sortdrop { display: inline-flex; align-items: center; gap: 4px; }",
                ".wv-sessmenu-sortcaret { font-size: 9px; opacity: 0.8; }",
                ".wv-sessmenu-sortdir { font-weight: 600; padding: 1px 6px; background: rgba(127,127,127,0.18); }",
                ".wv-sessmenu-sortdrop:hover, .wv-sessmenu-sortdir:hover { background: rgba(127,127,127,0.26); }",
                ".wv-sessmenu-row {",
                "  display: flex; align-items: center; gap: 7px;",
                "  padding: 4px 8px; margin: 0 4px; border-radius: 5px; cursor: pointer;",
                "}",
                ".wv-sessmenu-row:hover { background: rgba(127,127,127,0.18); }",
                // Session marker = a stylish \"S\" badge (amber rounded square,
                // italic serif S) — ties to the amber session boxes.
                ".wv-sessmenu-dot {",
                "  width: 15px; height: 15px; flex: 0 0 auto; box-sizing: border-box;",
                "  display: inline-flex; align-items: center; justify-content: center;",
                "  border-radius: 4px; background: rgb(" + WV_SESSION_AMBER_RGB + "); color: #fff;",
                "  font-family: Georgia, 'Times New Roman', serif; font-weight: 700;",
                "  font-style: italic; font-size: 11px; line-height: 1;",
                "}",
                ".wv-sessmenu-glyph {",
                "  width: 12px; height: 12px; flex: 0 0 auto; display: flex;",
                "  align-items: center; justify-content: center;",
                "  font-size: 14px; line-height: 1; opacity: 0.7;",
                "}",
                ".wv-sessmenu-name {",
                "  flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis;",
                "  white-space: nowrap; font-size: 12px;",
                "}",
                ".wv-sessmenu-count { flex: 0 0 auto; font-size: 11px; opacity: 0.6; }",
                // Name over its date (only while sorting on that date).
                ".wv-sessmenu-namebox { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }",
                ".wv-sessmenu-namebox .wv-sessmenu-name { flex: 0 0 auto; }",
                ".wv-sessmenu-date { font-size: 10px; opacity: 0.6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
                ".wv-sessmenu-auto .wv-sessmenu-name { font-style: italic; opacity: 0.8; }",
                // Active session: bold name.
                ".wv-sessmenu-active .wv-sessmenu-name { font-weight: 700; }",
                ".wv-sessmenu-active .wv-sessmenu-count { opacity: 0.85; }",
                // Disclosure twisty + expanded per-tab rows.
                ".wv-sessmenu-twisty {",
                "  width: 20px; flex: 0 0 auto; display: flex; align-items: center;",
                // Bigger, like the window twisties (user request 2026-07-16).
                "  justify-content: center; font-size: 16px; opacity: 0.7; cursor: pointer;",
                "}",
                ".wv-sessmenu-twisty:hover { opacity: 1; }",
                // The expanded session renders IDENTICALLY to the all-windows list
                // (same window/library headers + rows, same alignment) — the
                // session row above + its twisty provide the context, so no extra
                // nesting indent. Library sub-headers align with the native
                // top-level library headers (no indent, just the dim); rows get the
                // shared 18px indent from constants.ts.
                ".wv-tabsmenu-sublib { opacity: 0.75; }",
                // Window-header glyph: a simple window frame (rounded rect + title
                // bar). Same for main and reader windows.
                ".wv-winicon {",
                "  width: 16px; height: 13px; flex: 0 0 auto; box-sizing: border-box;",
                "  border: 1.3px solid currentColor; border-radius: 2px;",
                "  opacity: 0.8; position: relative;",
                "}",
                ".wv-winicon::before {",
                "  content: ''; position: absolute; left: 0; right: 0; top: 0; height: 2.5px;",
                "  background: currentColor; opacity: 0.5;",
                "}",
                // Main windows: replace the full-width title bar with a short blue
                // tab at the top-left (matches the blue-tab data-URI window icon used
                // in the Open-in / Move-Tabs menus). Reader windows keep the plain bar.
                ".wv-winicon-main::before {",
                "  left: 1.5px; right: auto; top: 1px; width: 6px; height: 2.5px;",
                "  border-radius: 1px; background: #4072e5; opacity: 1;",
                "}",
                "@media (prefers-color-scheme: dark) {",
                "  .wv-winicon-main::before { background: #5b9bf8; }",
                "}",
                // Window collapse: a twisty before the window glyph; collapsing hides
                // everything in the window wrapper except its header (the first child).
                ".wv-win-twisty {",
                "  margin-inline-start: auto; width: 18px; flex: 0 0 auto;",
                "  display: inline-flex; align-items: center; justify-content: center;",
                // Bigger, easier click target (user request 2026-07-16 —
                // the 9px glyph was hard to spot and hit).
                "  font-size: 13px; opacity: 0.65;",
                "}",
                ".wv-win-twisty:hover { opacity: 1; }",
                ".wv-winscope.wv-win-collapsed > :not(:first-child) { display: none !important; }",
                // Anchor-window marker: solid Material anchor in the library-tab
                // anchor shade (#3d6fe0 light, lighter #9dbcff dark).
                ".wv-anchor-mark {",
                "  width: 15px; height: 15px; flex: 0 0 auto; margin-inline-start: 5px;",
                "  color: #3d6fe0;",
                "}",
                ".wv-ui-dark .wv-anchor-mark { color: #9dbcff; }",
                // No per-window vertical lines — windows are grouped purely by their
                // header + the indentation below it (the library sub-headers and the
                // 18px row indent from constants.ts). Same for the current window and
                // saved-session windows, so both read with one consistent hierarchy.
                ".wv-winscope { margin: 0 0 6px; }",
                ".wv-winscope:last-child { margin-bottom: 0; }",
                // A session = a full BOX (border on all four sides, rounded). Its
                // title bar (the banner / session row) is the FIRST child and bleeds
                // to the box edges with an amber fill matching the border line, so
                // header + box read as one connected unit (Tab-Stash style). The
                // windows inside the body are grouped by header + indentation (no line).
                ".wv-sessscope {",
                "  border: 1.5px solid rgba(" + WV_SESSION_AMBER_RGB + ",0.7);",
                "  border-radius: 6px; overflow: hidden;",
                "  margin: 4px 6px 6px 2px;",
                "}",
                ".wv-sessscope > .wv-cursess-header,",
                ".wv-sessscope > .wv-sessmenu-row {",
                "  margin: 0; border-radius: 0; padding: 5px 8px;",
                "  background: rgba(" + WV_SESSION_AMBER_RGB + ",0.20);",
                "}",
                ".wv-sessscope > .wv-sessmenu-row:hover { background: rgba(" + WV_SESSION_AMBER_RGB + ",0.32); }",
                // The session body scrolls inside the box when tall, so the title bar
                // stays put and the Sessions list below the box stays reachable.
                // The end padding keeps a row's ✕ clear of the bar: on macOS it lies over the
                // content and grows under the mouse. Border-box: _wvTabsMenuFitListHeight sets
                // max-height from clientHeight, which counts the padding.
                ".wv-sess-body { box-sizing: border-box; padding-block: 5px; padding-inline: 7px 10px;",
                "  max-height: 55vh; overflow-y: auto; scrollbar-width: thin; }",
                // Inside a session, the per-window rails stay neutral (no current).
                ".wv-sessscope .wv-winscope { margin-bottom: 4px; }",
                ".wv-sess-body .wv-winscope:last-child { margin-bottom: 0; }",
                // "Current session" banner at the very top of the panel.
                ".wv-cursess-header {",
                "  display: flex; align-items: center; gap: 7px;",
                "  padding: 5px 8px; margin: 2px 4px 5px; border-radius: 5px;",
                "  background: rgba(127,127,127,0.13); font-size: 12px;",
                "}",
                ".wv-cursess-eyebrow { flex: 0 0 auto; font-size: 10px; font-weight: 600;",
                "  opacity: 0.5; text-transform: uppercase; letter-spacing: 0.3px; }",
                ".wv-cursess-label { flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis;",
                "  white-space: nowrap; font-weight: 700; }",
                ".wv-cursess-unsaved .wv-cursess-label { font-weight: 600; font-style: italic; opacity: 0.8; }",
            ].join("\n");
            // Refreshed when changed, so CSS edits take effect on a plugin
            // reload (the old stylesheet survives the reload otherwise).
            wvInjectStyle(doc, "wv-tab-session-styles", css, doc.documentElement || doc);
        } catch (e) { Zotero.debug("[Weavero] _wvEnsureTabSessionStyles err: " + e); }
    }

    /** Banner at the very TOP of the tabs-menu panel naming the CURRENT session
     *  (the active one), so the live tabs/windows below it are clearly "this
     *  session" — and it isn't also listed in the Sessions section. */
    _wvTabSessionCurrentHeader(panel: any) {
        try {
            const doc = panel.ownerDocument;
            // Main panel → #zotero-tabs-menu-list; reader-window clone → #wv-wtl-list.
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
            if (!list) return;
            for (const el of list.querySelectorAll(".wv-cursess-header")) el.remove();
            if (!this._wvGetEnableTabSessions()) return;
            this._wvEnsureTabSessionStyles(doc);
            const activeId = this._wvTabSessionGetActiveId();
            const sess = activeId ? this._wvTabSessionList().find((s: any) => s.id === activeId) : null;
            const hdr = wvHtmlEl(doc, "div", "wv-cursess-header" + (sess ? " wv-sessmenu-active" : " wv-cursess-unsaved"));
            const dot = wvHtmlEl(doc, "span");
            dot.className = "wv-sessmenu-dot";
            dot.textContent = wvStr("weavero-session-dot");
            hdr.appendChild(dot);
            // Name first, then the "Current session" tag (right-aligned) — mirrors
            // the saved-session rows' name-left / meta-right layout.
            const label = wvHtmlEl(doc, "span");
            label.className = "wv-cursess-label";
            label.textContent = sess ? (sess.name || this._wvTabSessionDefaultName()) : wvStr("weavero-session-current");
            hdr.appendChild(label);
            // Tab count — like the saved-session rows, but a LIVE count of the
            // current workspace (main-window content tabs + reader-window tabs) so
            // it matches the tabs shown in the body below.
            try {
                let n = 0;
                for (const w of Zotero.getMainWindows()) {
                    const Z: any = (w as any).Zotero_Tabs;
                    if (Z && Array.isArray(Z._tabs)) n += Z._tabs.filter((t: any) => t && !wvIsLibraryTabID(t.id) && t.type !== "library").length;
                }
                const en = Services.wm.getEnumerator("zotero:reader");
                while (en.hasMoreElements()) { const w: any = en.getNext(); const st = w._wvWT; if (st && Array.isArray(st.tabs)) n += st.tabs.length; }
                let nw = Zotero.getMainWindows().length;
                const enw = Services.wm.getEnumerator("zotero:reader");
                while (enw.hasMoreElements()) { const w: any = enw.getNext(); if (w._wvWT) nw++; }
                wvHtmlEl(doc, "span", "wv-sessmenu-count", this._wvTabSessionCountsLabel(nw, n), hdr);
            } catch (er) {}
            // No "Current session" eyebrow tag — the top position already
            // says it (user request 2026-07-13).
            // Right-click → rename the current session — the same affordance the
            // saved-session rows have. Nothing to "save": the current session
            // always holds the live tabs (stale "or save" wording removed 2026-09-29).
            const createdFull = sess ? this._wvTabSessionDateLabel(sess.created, false) : "";
            // Only an ACTIVE session can be renamed; with none, no promise
            // and no empty menu (pre-release review 2026-10-05).
            if (sess) {
                hdr.setAttribute("title", wvStr("weavero-session-current-tip")
                    + (createdFull ? "\n" + wvStr("weavero-session-created", { date: createdFull }) : ""));
                hdr.style.cursor = "context-menu";
            }
            hdr.addEventListener("contextmenu", (e: any) => {
                try {
                    e.preventDefault(); e.stopPropagation();
                    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (p) p._wvTabSessionCurrentHeaderContext(doc.defaultView, panel, e);
                } catch (er) {}
            });
            list.insertBefore(hdr, list.firstChild);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionCurrentHeader err: " + e); }
    }

    /** Render the "Sessions" section into the tabs-menu panel's list. Called
     *  from the same refresh hooks as the Tab Groups section (tabs.ts). */
    _wvTabSessionsMenuSection(panel: any) {
        try {
            const doc = panel.ownerDocument;
            const win = doc.defaultView;
            // Main panel → #zotero-tabs-menu-list; reader-window clone → #wv-wtl-list.
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
            if (!list) return;
            for (const el of list.querySelectorAll(
                ".wv-sessmenu-header, .wv-sessmenu-row, .wv-sessmenu-scope")) el.remove();
            if (!this._wvGetEnableTabSessions()) return;
            this._wvEnsureTabSessionStyles(doc);

            const header = wvHtmlEl(doc, "div");
            header.className = "wv-sessmenu-header";
            wvHtmlEl(doc, "span", "wv-sessmenu-header-title", wvStr("weavero-session-header"), header);
            // Sort control at the header's right, the annotations pane's
            // pattern (MJT 2026-09-29, "like the annotations pane"): a
            // dropdown chip naming the kind (menu: Created / Name / Last used)
            // and a direction arrow that flips it. Prefs `weavero.sessionSort`
            // and `sessionSortReverse`, so both hold across restarts.
            const sortMode = this._wvTabSessionSortMode();
            const sortRev = this._wvTabSessionSortReverse();
            const dirInfo = this._wvTabSessionSortDirInfo(sortMode, sortRev);
            const drop = wvHtmlEl(doc, "button", "wv-sessmenu-sortdrop");
            drop.setAttribute("title", wvStr("weavero-session-sort-button"));
            drop.setAttribute("data-wv-sort", sortMode + (sortRev ? " reversed" : ""));
            wvHtmlEl(doc, "span", undefined, this._wvTabSessionSortLabel(sortMode), drop);
            const caret = wvHtmlEl(doc, "span", "wv-sessmenu-sortcaret", "▾");   // ▾
            drop.appendChild(caret);
            drop.addEventListener("click", (e: any) => {
                try {
                    e.preventDefault(); e.stopPropagation();
                    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (p) p._wvTabSessionSortMenuOpen(win, panel, drop);
                } catch (er) {}
            });
            header.appendChild(drop);
            const dir = wvHtmlEl(doc, "button", "wv-sessmenu-sortdir", dirInfo.arrow);
            dir.setAttribute("title", wvStr("weavero-session-sort-direction", { order: dirInfo.label }));
            dir.setAttribute("data-wv-dir", dirInfo.asc ? "asc" : "desc");
            dir.addEventListener("click", (e: any) => {
                try {
                    e.preventDefault(); e.stopPropagation();
                    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (!p) return;
                    p._wvTabSessionSetSortReverse(!p._wvTabSessionSortReverse());
                    p._wvTabSessionsMenuRerender(panel);
                } catch (er) {}
            });
            header.appendChild(dir);
            list.appendChild(header);

            // "New session" action row. The current tabs are always saved in the
            // current session, so this doesn't "save" — it opens a FRESH empty
            // workspace as a new current session; the session you were in stays
            // saved in the list behind you.
            const save = wvHtmlEl(doc, "div", "wv-sessmenu-row");
            save.setAttribute("title", wvStr("weavero-session-new", null, "title"));
            wvHtmlEl(doc, "span", "wv-sessmenu-glyph", "+", save);
            wvHtmlEl(doc, "span", "wv-sessmenu-name", wvStr("weavero-session-new"), save);
            save.addEventListener("click", (e: any) => {
                try {
                    e.stopPropagation();
                    try { panel.hidePopup(); } catch (er) {}
                    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (p) p._wvTabSessionNewEmpty(win);
                } catch (er) {}
            });
            list.appendChild(save);

            const activeId = this._wvTabSessionGetActiveId();
            const expandedSet = this._wvTabSessionExpanded || (this._wvTabSessionExpanded = new Set());
            // Under any filter (typed text or a funnel choice) every session's
            // records are drawn, so the filter reaches them (issue #78, plan H7,
            // Q2 and the funnel-only rule): render-only, the saved twisty state
            // untouched; _wvTmScopes hides the sessions left with no match.
            // "Search All Sessions" unticked: none is drawn for the filter
            // (_wvTmScopes hides them all then).
            const filterOn = !!(this._wvTmFilterOn && this._wvTmFilterOn(list))
                && !!(this._wvTabsSearchAllSessionsOn && this._wvTabsSearchAllSessionsOn());
            // The same words on every row: formatted once per render.
            const dotLetter = wvStr("weavero-session-dot");
            const tipCurrent = wvStr("weavero-session-row-current");
            const tipSwitch = wvStr("weavero-session-row-switch");
            const mkRow = (s: any, autoSlot: boolean) => {
                const isActive = s.id === activeId;
                const n = this._wvTabSessionCountTabs(s);
                // Its body holds its saved windows too (_wvTabSessionRenderTabRows).
                const some = n > 0 || this._wvTabSessionSavedCount(s.id) > 0;
                const expanded = expandedSet.has(s.id) || filterOn;
                const row = wvHtmlEl(doc, "div");
                row.className = "wv-sessmenu-row"
                    + (autoSlot ? " wv-sessmenu-auto" : "")
                    + (isActive ? " wv-sessmenu-active" : "");
                // Tooltip: the action, then when the session was created and
                // last used (MJT 2026-09-29), in Zotero's Date Added format.
                const createdFull = this._wvTabSessionDateLabel(s.created, false);
                const usedFull = this._wvTabSessionDateLabel(this._wvTabSessionUsedAt(s), false);
                row.setAttribute("title", (isActive ? tipCurrent : tipSwitch)
                    + (createdFull ? "\n" + wvStr("weavero-session-created", { date: createdFull }) : "")
                    + (usedFull ? "\n" + wvStr("weavero-session-last-used", { date: usedFull }) : ""));
                const sid = s.id;
                // Disclosure twisty (expand to see the tabs). Empty spacer when it has nothing to show.
                const tw = wvHtmlEl(doc, "span", "wv-sessmenu-twisty");
                if (some) {
                    tw.textContent = expanded ? "▾" : "▸";   // ▾ / ▸
                    tw.setAttribute("title", wvStr("weavero-session-twisty", { state: expanded ? "expanded" : "collapsed" }));
                    tw.addEventListener("click", (e: any) => {
                        try {
                            e.stopPropagation();   // toggle only — don't switch the session
                            const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (!p) return;
                            if (filterOn) {
                                // Under a filter every session is drawn open: fold its
                                // body on screen only, never a re-render (that drew it
                                // unfiltered, and a box the filter opened did not move
                                // while a different stored state was saved). The stored
                                // state follows only for a session the user had opened
                                // (review 2026-12-12; guard tabs-menu-scope-twisty.spec.js).
                                const sbox = tw.closest(".wv-sessmenu-scope");
                                const body = sbox && sbox.querySelector(":scope > .wv-sess-body") as HTMLElement | null;
                                if (!sbox || !body) return;   // its records not drawn yet (the idle pass)
                                const fold = body.style.display !== "none";
                                body.style.display = fold ? "none" : "";
                                // The reader list's keys skip a folded body (reader.ts _wvWTKbdRows).
                                body.classList.toggle("wv-sess-body-folded", fold);
                                tw.textContent = fold ? "▸" : "▾";
                                tw.setAttribute("title", wvStr("weavero-session-twisty", { state: fold ? "collapsed" : "expanded" }));
                                if (!sbox.hasAttribute("data-wv-filter-open")) p._wvTabSessionToggleExpanded(sid);
                                if (p._wvTabsMenuFitListHeight) p._wvTabsMenuFitListHeight(panel);
                                return;
                            }
                            p._wvTabSessionToggleExpanded(sid);
                            p._wvTabSessionsMenuRerender(panel);
                        } catch (er) {}
                    });
                }
                row.appendChild(tw);
                const dot = wvHtmlEl(doc, "span");
                dot.className = "wv-sessmenu-dot";
                dot.textContent = dotLetter;
                row.appendChild(dot);
                const name = wvHtmlEl(doc, "span");
                name.className = "wv-sessmenu-name";
                name.textContent = s.name || wvStr("weavero-session-untitled");
                // Sorting on a date: that date under the name (MJT 2026-09-29),
                // short form (time only when today), as the annotations pane.
                const dateKind = sortMode === "created" || sortMode === "lastUsed" ? sortMode : "";
                const dateShort = dateKind
                    ? this._wvTabSessionDateLabel(sortMode === "created" ? s.created : this._wvTabSessionUsedAt(s), true) : "";
                if (dateShort) {
                    const box = wvHtmlEl(doc, "span", "wv-sessmenu-namebox");
                    box.appendChild(name);
                    const date = wvHtmlEl(doc, "span");
                    date.className = "wv-sessmenu-date";
                    date.textContent = wvStr("weavero-session-date-line", { sort: dateKind, date: dateShort });
                    box.appendChild(date);
                    row.appendChild(box);
                }
                else row.appendChild(name);
                const count = wvHtmlEl(doc, "span");
                count.className = "wv-sessmenu-count";
                const suffix = autoSlot ? " · " + wvStr("weavero-session-auto-tag") : "";
                count.textContent = this._wvTabSessionCountsLabel(this._wvTabSessionCountWindows(s), n) + suffix;
                row.appendChild(count);
                row.addEventListener("click", (e: any) => {
                    try {
                        e.stopPropagation();
                        try { panel.hidePopup(); } catch (er) {}
                        if (isActive) return;   // already the active/current session
                        const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (p) p._wvTabSessionConfirmSwitch(win, sid);
                    } catch (er) {}
                });
                row.addEventListener("contextmenu", (e: any) => {
                    try {
                        e.preventDefault(); e.stopPropagation();
                        const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (p) p._wvTabSessionsMenuContext(win, panel, sid, autoSlot, isActive, e);
                    } catch (er) {}
                });
                // Tab-Stash–style: each session is a BOX whose title bar is the row
                // (inside the box, top), with the expanded tabs in the body below —
                // so the header and its content read as one connected unit.
                const box = wvHtmlEl(doc, "div", "wv-sessscope wv-sessmenu-scope");
                const forFilter = filterOn && !expandedSet.has(s.id);
                if (forFilter) box.setAttribute("data-wv-filter-open", "true");
                box.appendChild(row);
                if (some && forFilter) {
                    // Drawn by the records pass, at idle (plan §15 measure 4): the
                    // live rows come first, a newer keystroke stops a stale pass.
                    box.setAttribute("data-wv-records", "pending");
                    pending.push({ box, sess: s });
                }
                else if (some && expanded) {
                    const body = wvHtmlEl(doc, "div");
                    body.className = "wv-sess-body";
                    this._wvTabSessionRenderTabRows(doc, body, s, panel);
                    box.appendChild(body);
                }
                list.appendChild(box);
            };
            const pending: Array<{ box: HTMLElement; sess: WvSessionEntry }> = [];

            // The active session is shown as the live workspace at the TOP of the
            // panel (the "Current session" header), so it's omitted here to avoid
            // listing it twice.
            for (const s of this._wvTabSessionSorted(this._wvTabSessionNamedList(), sortMode, sortRev)) {
                if (s.id === activeId) continue;
                mkRow(s, false);
            }
            // The auto-save slot is now just a NORMAL session (autoSlot=false): a
            // default name, no "· auto" suffix, full Rename/Delete menu.
            // Shown so you can switch BACK to it after visiting another session — but
            // NOT when it's already the active session (then it's the current-session
            // header at the top, and a list row would be a dead, unclickable
            // duplicate that reads as "switching doesn't work").
            const auto = this._wvTabSessionList().find((s: any) => s.id === WV_TABSESSION_AUTOSAVE_ID);
            if (auto && auto.id !== activeId) mkRow(auto, false);
            if (pending.length && this._wvTmRecordsPass) this._wvTmRecordsPass(panel, pending);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionsMenuSection err: " + e); }
    }

    /** A Sessions-only re-render (a twisty with no filter, the sort chip and
     *  menu): under a filter the filter pass runs again over the whole list,
     *  or the sessions the user had opened came back unfiltered, and with
     *  "Search All Sessions" unticked they were no longer hidden (review
     *  2026-12-12; guard tabs-menu-scope-twisty.spec.js). */
    _wvTabSessionsMenuRerender(panel: Element & { _tabsList?: Element | null }) {
        this._wvTabSessionsMenuSection(panel);
        try {
            const list = panel && (panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list"));
            if (list && this._wvTmFilterOn && this._wvTmFilterOn(list)) this._wvApplyTabsMenuRowFilters(panel);
        }
        catch (e) { Zotero.debug("[Weavero] sessions menu re-render filter err: " + (e as Error).message); }
    }

    _wvTabSessionToggleExpanded(id: string) {
        if (!this._wvTabSessionExpanded) this._wvTabSessionExpanded = new Set();
        if (this._wvTabSessionExpanded.has(id)) this._wvTabSessionExpanded.delete(id);
        else this._wvTabSessionExpanded.add(id);
    }

    /** Display title for a tab record — resolve live from the item (parent
     *  title reads better than an attachment filename), fall back to the
     *  captured title / key. */
    _wvTabSessionTabTitle(rec: any) {
        try {
            const iid = Zotero.Items.getIDFromLibraryAndKey(rec.libraryID, rec.itemKey);
            const item = iid && Zotero.Items.get(iid);
            if (item) {
                try {
                    if (item.parentItem && item.parentItem.getDisplayTitle) {
                        return item.parentItem.getDisplayTitle();
                    }
                } catch (e) {}
                if (item.getDisplayTitle) return item.getDisplayTitle();
            }
        } catch (e) {}
        return rec.title || rec.itemKey || wvStr("weavero-session-tab-untitled");
    }

    /** Render a session's tabs under its row, grouped by window — using the SAME
     *  shared renderer as the all-windows list (so the design + the Sort-by-Library
     *  / annotation-count settings apply identically). Clicking a tab opens it. */
    _wvTabSessionRenderTabRows(doc: any, container: any, sess: any, panel: any) {
        try {
            const windows = sess.windows || [];
            let mainN = 0, readerN = 0;
            const sections: any[] = [];
            for (const w of windows) {
                const recs = w.tabs || [];
                if (!recs.length) continue;
                let def: string;
                if (w.kind === "reader") { readerN++; def = readerN > 1 ? wvStr("weavero-window-reader-default-name-numbered", { number: readerN }) : wvStr("weavero-window-reader-default-name"); }
                else { mainN++; def = wvStr("weavero-window-default-name", { number: mainN }); }
                const label = this._wvTabSessionWindowName(w) || def;
                const tabs: any[] = [];
                for (const rec of recs) {
                    // Per record (lib/tabs-rows.ts): an unloaded library's item is
                    // drawn from its stored title, never the end of the session's body.
                    let id: number | false = false;
                    try { id = Zotero.Items.getIDFromLibraryAndKey(rec.libraryID, rec.itemKey); } catch (e) {}
                    const item = id ? wvTabsMenuItemOf(id) : null;
                    if (!item) continue;
                    const r = rec;
                    tabs.push({
                        ...(item === "unloaded" ? wvTabsMenuUnloadedRow(id, rec.title) : { item }),
                        title: this._wvTabSessionTabTitle(rec),
                        onClick: () => {
                            const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (p) p._wvTabSessionOpenTabRecord(r);
                        },
                    });
                }
                // A "My Library" row ahead of a main window's documents, as the live
                // all-windows list shows its library tab. On Zotero 9/10 every main
                // window has its one fixed library tab (tabs.js 10.0.8, 'zotero-pane'),
                // which the session snapshot doesn't store. On Zotero 11 a window can
                // have none (its record says `noLibrary`, _wvTabSessionLibraryFields)
                // or several -- yet the row is added for every main window record
                // (a known gap, work/TODO.md 2026-11-25). Reader windows have none.
                // Clicking it focuses the library in the first main window.
                let libraryTab: any = null;
                if (w.kind !== "reader") {
                    const live = Zotero.getMainWindows()[0];
                    libraryTab = {
                        title: Zotero.getString("pane.collections.library"),
                        iconFullClass: (((this as any)._wvAnchorLibIconClass(live) || "icon icon-css icon-library") + " tab-icon").replace(/\s+/g, " ").trim(),
                        onClick: () => {
                            try {
                                const mw = Zotero.getMainWindows()[0];
                                if (mw) { mw.focus(); wvSelectLibraryTab(mw); }
                            } catch (e) {}
                        },
                    };
                }
                if (tabs.length) sections.push({ label, libraryTab, tabs, kind: w.kind === "reader" ? "reader" : "main", wvRec: w, wvDef: def });
            }
            // Render the windows (each a left-line scope) straight into `container`
            // — the caller's session box body. The box itself is the session scope.
            if (sections.length) {
                const already = container.querySelectorAll(".wv-sessmenu-winscope").length;
                (this as any)._wvTabsMenuRenderSections(doc, container, panel, sections,
                    { header: "wv-sessmenu-winhdr", row: "wv-sessmenu-tabrow", lib: "wv-sessmenu-liblbl", scope: "wv-sessmenu-winscope" },
                    "sess|" + (sess.id || ""));
                // Right-click menu on each window header (user report
                // 2026-07-17: session windows had NO context menu, unlike
                // active and parked windows): Rename (stored on the session's
                // window record), Move to another session (record-level,
                // stays inactive — parked semantics), Delete from session.
                try {
                    const scopes = [...container.querySelectorAll(".wv-sessmenu-winscope")].slice(already);
                    const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    const refresh = () => {
                        try {
                            if (typeof (panel as any).refreshList === "function") (panel as any).refreshList();
                            else { const lp: any = live(); if (lp) lp._wvRegroupTabsMenu(panel); }
                        } catch (er) {}
                    };
                    scopes.forEach((scope: any, i: number) => {
                        const sec: any = sections[i];
                        if (!sec || !sec.wvRec) return;
                        const hdr = scope.querySelector(".wv-sessmenu-winhdr");
                        if (!hdr) return;
                        hdr.addEventListener("contextmenu", (ev: any) => {
                            try {
                                ev.preventDefault(); ev.stopPropagation();
                                const lp: any = live();
                                if (!lp) return;
                                let pop: any = doc.getElementById("wv-sesswin-context");
                                if (pop) pop.remove();
                                pop = doc.createXULElement("menupopup");
                                pop.id = "wv-sesswin-context";
                                const mk = (l10nID: string, fn: any) => { wvMenuItem(doc, { l10n: { id: l10nID }, onCommand: () => fn() }, pop); };
                                const rec: any = sec.wvRec;
                                mk("weavero-menu-window-rename", () => {
                                    lp._wvShowRenameDialog(doc.defaultView, {
                                        title: wvStr("weavero-window-rename-title"),
                                        name: lp._wvTabSessionWindowName(rec) || "",
                                        placeholder: sec.wvDef,
                                        swatches: [],
                                        onAccept: ({ name }: any) => {
                                            try {
                                                // Both: an earlier version opens the window under `title`.
                                                if (name && name !== sec.wvDef) rec.name = rec.title = name;
                                                else { delete rec.name; delete rec.title; }   // empty/default → back to numbering
                                                const p2: any = live();
                                                if (p2) { p2._wvTabSessionPersist(); refresh(); }
                                            } catch (er2) {}
                                        },
                                    });
                                });
                                try {
                                    // In the List All Tabs sort, as every session menu
                                    // (MJT 2026-12-06: "All lists follow your sort").
                                    // This one keeps the active session: a record moved
                                    // there is spawned live (below).
                                    const others = lp._wvTabSessionSorted((lp._wvTabSessionNamedList ? lp._wvTabSessionNamedList() : [])
                                        .filter((s: WvSessionEntry) => s && s.id !== sess.id));
                                    if (others.length) {
                                        const mv = doc.createXULElement("menu");
                                        wvL10n(mv, "weavero-menu-window-move-to");
                                        const mvPop = doc.createXULElement("menupopup");
                                        for (const s of others) {
                                            const mi = doc.createXULElement("menuitem");
                                            if (s.name) wvDataLabel(mi, s.name);
                                            else wvL10n(mi, "weavero-menu-session-unnamed");
                                            const target = s;
                                            mi.addEventListener("command", async () => {
                                                try {
                                                    const p2: any = live();
                                                    if (!p2) return;
                                                    const activeId = p2._wvTabSessionGetActiveId ? p2._wvTabSessionGetActiveId() : null;
                                                    if ((target.id || null) === activeId) {
                                                        // The ACTIVE session's stored windows are an
                                                        // auto-snapshot MIRROR of the live windows — a
                                                        // record pushed there is invisible in the panel
                                                        // and destroyed by the next snapshot (data loss,
                                                        // user report 2026-07-17). And per the move
                                                        // semantics (2026-07-15/17): a session-snapshot
                                                        // window is an ACTIVE window of its session, so
                                                        // arriving in the active session it becomes a
                                                        // LIVE window now (live→live). Convert the
                                                        // record and spawn it through the saved-window
                                                        // reopen path.
                                                        await p2._wvSavedWindowsInit();
                                                        const isReader = rec.kind === "reader";
                                                        const tabs = p2._wvTabSessionMovedTabs(rec), count = tabs.filter(wvSavedIsDoc).length;
                                                        if (!count) return;   // nothing resolvable — keep the record where it is
                                                        const entryId = "swin-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
                                                        p2._wvSavedWinDoc.windows.push({
                                                            id: entryId,
                                                            name: sec.label, named: !!p2._wvTabSessionWindowName(rec),
                                                            kind: isReader ? "reader" : "main",
                                                            tabs: tabs.map((t: WvSavedDocTab) => wvSavedTabKeyed(t, p2._wvSavedLook())), count,
                                                            geom: rec.geom || null, glyph: rec.glyph != null ? rec.glyph : null,
                                                            wvMainState: p2._wvTabSessionMainStateOf(rec),
                                                            sessionId: activeId, savedAt: Date.now(),
                                                        });
                                                        p2._wvSavedWindowsPersist();
                                                        // Live→live: spawn it now (reopen unparks the
                                                        // entry and opens the window with geometry).
                                                        try { await p2._wvTabSessionReopenPinned(rec, entryId); } catch (er3) {}
                                                    } else {
                                                        target.windows = target.windows || [];
                                                        target.windows.push(rec);
                                                    }
                                                    sess.windows = (sess.windows || []).filter((x: any) => x !== rec);
                                                    p2._wvTabSessionPersist(); refresh();
                                                } catch (er2) {}
                                            });
                                            mvPop.appendChild(mi);
                                        }
                                        mv.appendChild(mvPop);
                                        pop.appendChild(mv);
                                    }
                                } catch (er2) {}
                                mk("weavero-menu-window-delete-from-session", () => {
                                    try {
                                        const n = (rec.tabs || []).length;
                                        const ok = Services.prompt.confirm(doc.defaultView, "Weavero",
                                            wvStr("weavero-session-remove-window-confirm", { count: n, name: sess.name || wvStr("weavero-session-unnamed") }));
                                        if (!ok) return;
                                        sess.windows = (sess.windows || []).filter((x: any) => x !== rec);
                                        const p2: any = live();
                                        if (p2) { p2._wvTabSessionPersist(); refresh(); }
                                    } catch (er2) {}
                                });
                                (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
                                pop.openPopupAtScreen(ev.screenX, ev.screenY, true);
                            } catch (er) {}
                        });
                    });
                } catch (e) {}
            }
            // Saved windows belonging to this session render as parked window
            // boxes below the session's own windows.
            try { (this as any)._wvSavedWindowsRenderInto(doc, container, panel, sess.id, "sess"); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionRenderTabRows err: " + e); }
    }

    /** Open one tab record's document in the current main window (additive —
     *  does NOT switch the session). */
    async _wvTabSessionOpenTabRecord(rec: any) {
        try {
            const id = Zotero.Items.getIDFromLibraryAndKey(rec.libraryID, rec.itemKey);
            if (!id) return;
            if (rec.type === "note") {
                const win = Zotero.getMainWindow();
                if (win && win.ZoteroPane && win.ZoteroPane.openNote) {
                    win.ZoteroPane.openNote(id, { openInWindow: false });
                }
                return;
            }
            const loc = (rec.location && Number.isInteger(rec.location.pageIndex))
                ? { pageIndex: rec.location.pageIndex } : null;
            await Zotero.Reader.open(id, loc, {});
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionOpenTabRecord err: " + e); }
    }

    /** Right-click popup on a session row: Switch / Rename / Delete (the
     *  auto-save slot only offers Switch / Delete; the current session's row
     *  has no Switch). */
    _wvTabSessionsMenuContext(win: any, panel: any, id: string, autoSlot: boolean, isActive: boolean, e: any) {
        try {
            const doc = win.document;
            let pop: any = doc.getElementById("wv-sessmenu-context");
            if (pop) pop.remove();
            pop = doc.createXULElement("menupopup");
            pop.id = "wv-sessmenu-context";
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const mk = (l10nID: string, fn: (p: any) => void) => {
                wvMenuItem(doc, { l10n: { id: l10nID }, onCommand: (ev: any) => {
                    ev.stopPropagation();
                    try { panel.hidePopup(); } catch (er) {}
                    const p: any = live();
                    if (p) fn(p);
                } }, pop);
            };
            if (!isActive) {
                mk("weavero-menu-session-switch", (p: any) => p._wvTabSessionConfirmSwitch(win, id));
            }
            if (!autoSlot) {
                mk("weavero-menu-session-rename", (p: any) => p._wvTabSessionPromptRename(win, id));
            }
            // Bookmark Session / Remove Session Bookmark (session-bookmarks.ts; MJT Q2,
            // 2026-12-06). The auto slot too: bookmarking it gives it an id of its own.
            this._wvSessBmMenuEntry(doc, pop, id, () => { try { panel.hidePopup(); } catch (er) {} });
            pop.appendChild(doc.createXULElement("menuseparator"));
            mk("weavero-menu-session-delete", (p: any) => p._wvTabSessionConfirmDelete(win, id));
            (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
            pop.openPopupAtScreen(e.screenX, e.screenY, true);
        } catch (er) { Zotero.debug("[Weavero] _wvTabSessionsMenuContext err: " + er); }
    }

    /** Right-click popup on the CURRENT-session header. The current session is a
     *  normal session (it always holds the live tabs, with a default name until you
     *  rename it), so the only action is "Rename Session…". Mirrors
     *  _wvTabSessionsMenuContext. */
    _wvTabSessionCurrentHeaderContext(win: any, panel: any, e: any) {
        try {
            const doc = win.document;
            const activeId = this._wvTabSessionGetActiveId();
            let pop: any = doc.getElementById("wv-cursess-context");
            if (pop) pop.remove();
            pop = doc.createXULElement("menupopup");
            pop.id = "wv-cursess-context";
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const mk = (l10nID: string, fn: (p: any) => void) => {
                wvMenuItem(doc, { l10n: { id: l10nID }, onCommand: (ev: any) => {
                    ev.stopPropagation();
                    try { panel.hidePopup(); } catch (er) {}
                    const p: any = live();
                    if (p) fn(p);
                } }, pop);
            };
            if (activeId) {
                mk("weavero-menu-session-rename-current", (p: any) => p._wvTabSessionPromptRename(win, activeId));
            }
            // Bookmark Session: with no active session, the tabs are saved as a new
            // session first, nothing closes (MJT Q3, 2026-12-06).
            this._wvSessBmMenuEntry(doc, pop, activeId || null, () => { try { panel.hidePopup(); } catch (er) {} });
            if (!pop.childElementCount) return;   // nothing to offer: no empty menu
            (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
            pop.openPopupAtScreen(e.screenX, e.screenY, true);
        } catch (er) { Zotero.debug("[Weavero] _wvTabSessionCurrentHeaderContext err: " + er); }
    }

    /** The sort menu behind the Sessions header's dropdown chip: one radio
     *  entry per kind, the current one checked, "(default)" in the default's
     *  acceltext slot (XUL's dimmed right-aligned column -- the HTML menus'
     *  dimmed span has no XUL equivalent). Built apart from opening so the
     *  spec can inspect it without a popup. A pick re-renders the section in
     *  place while the panel is open; otherwise the next open reads the pref. */
    _wvTabSessionSortMenuBuild(doc: any, panel?: any) {
        let pop: any = doc.getElementById("wv-sessmenu-sort");
        if (pop) pop.remove();
        pop = doc.createXULElement("menupopup");
        pop.id = "wv-sessmenu-sort";
        const cur = this._wvTabSessionSortMode();
        for (const o of WV_TABSESSION_SORTS) {
            const mi = doc.createXULElement("menuitem");
            mi.setAttribute("type", "radio");
            mi.setAttribute("name", "wv-sessmenu-sort");
            wvL10n(mi, "weavero-menu-session-sort", { sort: o.id });
            mi.setAttribute("data-wv-sort", o.id);
            if (o.id === WV_TABSESSION_SORT_DEFAULT) mi.setAttribute("acceltext", wvStr("weavero-menu-default-hint", null, null));
            if (o.id === cur) mi.setAttribute("checked", "true");
            mi.addEventListener("command", (ev: any) => {
                try {
                    ev.stopPropagation();
                    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (!p) return;
                    p._wvTabSessionSetSortMode(o.id);
                    if (panel && panel.state === "open") p._wvTabSessionsMenuRerender(panel);
                } catch (er) {}
            });
            pop.appendChild(mi);
        }
        // Direction is the arrow chip next to the dropdown (the annotations
        // pane's pattern), not a menu entry.
        // No submenu here, but the target check stays the rule for menus.
        pop.addEventListener("popuphidden", (ev: any) => { try { if (ev.target === pop) pop.remove(); } catch (er) {} });
        (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
        return pop;
    }

    _wvTabSessionSortMenuOpen(win: any, panel: any, anchor: any) {
        try {
            const pop = this._wvTabSessionSortMenuBuild(win.document, panel);
            pop.openPopup(anchor, "after_end", 0, 2, false, false);
        } catch (e) { Zotero.debug("[Weavero] _wvTabSessionSortMenuOpen err: " + e); }
    }
}

const _tabSessionsDescriptors = Object.getOwnPropertyDescriptors(_TabSessionsMixin.prototype);
delete (_tabSessionsDescriptors as any).constructor;
export const sessionsMethods = _tabSessionsDescriptors;
