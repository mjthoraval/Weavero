// Module: where a document is open, on the buttons that open it (MJT
// 2026-12-05: "The buttons to open the reference, or other similar buttons to
// open a tab, should show the information whether this tab is already opened in
// the UI or not, and make it easy to reach that tab, instead of opening a new
// one"). Design: work/open-state-2026-12-05.md; the pure part (which button is
// marked, which place a click reaches, the tooltip's words) is lib/open-state.ts.
//
//   _wvOpenPlaces   where a document is open, across every main window (loaded
//                   tabs and unloaded ones, the side beside this paper) and, on
//                   Zotero 10, its reader windows
//   _wvOpenReach    one place reached as Zotero's ReaderTab.reveal() reaches a
//                   tab (xpcom/reader.js 2331-2339): the tab selected, its window
//                   focused -- an unloaded tab loads as it is selected
//   _wvOpenReachFor the place a button's click reaches, reached; null when the
//                   document is not open (the caller's own open then)
//   _wvOpenOtherWindow  New Window's click, one for every surface: the document's
//                   other window reached, else a new window, always
//   _wvOpenReaderWindow  the same, open or not, for who needs the reader it gives
//   _wvOpenMark     a button marked: `data-wv-open` ("here" / "beside" /
//                   "window"), Zotero's "selected" look in each surface's CSS,
//                   its tooltip and accessible name saying where the click goes
//
// Live: ONE `tab` notifier observer (add / close / select / load, tabs.js 1003,
// 1190, 1638, 1711) runs one coalesced pass over every element marked for
// watching (`data-wv-open-watch`) in the main windows' documents and the readers'
// pages. No element registry: a menu or popup gone leaves nothing behind. On
// Zotero 10 a reader window opens and closes with no tab event: ONE
// window-mediator listener asks for the same pass then (_wvOpenStateWatchWindows).
// Their give-back is in destroy() (_wvOpenStateDestroy).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvOpenPick, wvOpenSplitPick, wvOpenMarkOf, wvOpenMarkAttr, wvOpenTipArgs, wvOpenPlaceName, wvOpenRenameNext, wvOpenScheduleReplaces, WvOpenAct, WvOpenPlace } from "../lib/open-state";
import { wvMainWins, wvNativeWindows, wvWindowDocs, wvWindowPutAway, wvWinType } from "../lib/windows";
import { wvLivePlugin } from "../lib/live";
import { wvOpenedInstance } from "../lib/compat";
import { wvTimeout, wvClearTimeout, wvSleep } from "../lib/timers";
import { wvStr } from "../lib/l10n";
import { wvBoolAttrOn, wvWhenWindowLoaded } from "../lib/dom";

/** A tab of Zotero_Tabs, the fields read here. */
interface OsTab { id: string; type?: string; title?: string; data?: { itemID?: number } }
/** A window, main or reader, the fields read here. */
interface OsWin {
    closed?: boolean;
    document: Document;
    Zotero_Tabs?: { _tabs: OsTab[]; selectedID: string; select(id: string, reopening?: boolean, options?: object): void };
    ZoteroPane?: { lastActivated?: number };
    docShell?: { outerWindowID?: number };
    windowUtils?: { outerWindowID?: number };
    /** Weavero's strip in a Zotero 10 reader window (reader.ts _wvWTState). */
    _wvWT?: { tabs?: OsStripTab[]; activeId?: string | null } | null;
    focus(): void;
}
/** A tab of a reader window's strip, the fields read here. */
interface OsStripTab { id: string; itemID?: number; reader?: OsReader | null }
/** A reader of Zotero.Reader._readers, the fields read here. */
interface OsReader { itemID?: number; tabID?: string; _title?: string; _window?: OsWin; _iframeWindow?: { document?: Document } | null; navigate?(loc: unknown): void }
/** A split of tab-split.ts, the fields read here. */
interface OsSplit { left: string; right?: string | null; picker?: boolean }
/** An item, the members read here. */
interface OsItem {
    id: number;
    libraryID?: number;
    parentItemID?: number | false;
    itemType?: string;
    attachmentFilename?: string;
    getDisplayTitle?(): string;
    isNote?(): boolean;
    isAttachment?(): boolean;
    isAnnotation?(): boolean;
    isRegularItem?(): boolean;
}
/** The plugin's members this module calls (other bundles' methods). */
interface OsPlugin {
    _wvDestroyed?: boolean;
    _wvWireTag(): string;
    _wvTabSplitOn?(): boolean;
    _wvTabSplitShownOf?(win: OsWin, id: string): OsSplit | null;
    _wvOpenSourceTab?(win: OsWin, from?: unknown): string | null;
    _wvOpenActWin?(from?: unknown): OsWin | null;
    _wvWindowCustomTitle?(w: OsWin): string | null;
    _wvWindowDefaultName?(w: OsWin): string;
    _wvWTSwitch?(w: OsWin, id: string, opts?: { fetch?: boolean }): void;
    _wvOpenDupReader(reader: { itemID: number }, location: unknown): Promise<unknown>;
    _wvAnnForwardKey(lib: number, key: string): Promise<string | null>;
    _wvLandMs: number;
    _wvOpenSeveralUsable?(item: unknown): { id: number } | null;
    _wvOpenStateTimer?: unknown;
    _wvOpenStateTimerSoft?: boolean;
    _wvOpenStateWm?: OsWmListener | null;
    _wvOpenStateInPass?: boolean;
    _wvOpenStateUnnamed?: boolean;
    _wvOpenStateUnnamedTries?: number;
    _wvOpenMarkEl(el: Element, cache?: Map<string, WvOpenPlace[]>): void;
    _wvOpenStateRefresh(): void;
    _wvOpenStateSchedule(ms?: number, soft?: boolean): void;
}

/** What another module calls for a New Window that needs its reader. */
export interface WvOpenWindows { _wvOpenReaderWindow(host: unknown, itemID: number, location?: unknown): Promise<unknown> }

declare const Zotero: {
    debug(s: string): void;
    getString(name: string): string;
    locale?: string;
    getMainWindow(): OsWin | null;
    Items: { get(id: number): OsItem | false | null; getByLibraryAndKey(lib: number, key: string): OsItem | false | null };
    ItemTypes: { getLocalizedString(type: string | number): string };
    Reader: { open(id: number, loc: unknown, o: { openInWindow: boolean; allowDuplicate?: boolean }): Promise<unknown>; getByTabID(id: string): OsReader | null; _readers?: OsReader[] };
    Utilities?: { Internal?: { renderItemTitle?(title: string): string } };
    Notifier: {
        registerObserver(o: { notify: (event: string, type: string, ids: unknown[], extra?: unknown) => void }, types: string[], id: string, priority?: number): string;
        unregisterObserver(id: string): void;
    };
};
declare const Services: {
    focus: { activeWindow: unknown };
    wm: {
        getMostRecentWindow(type: string | null): unknown;
        getEnumerator(type: string | null): { hasMoreElements(): boolean; getNext(): unknown };
        addListener(l: OsWmListener): void;
        removeListener(l: OsWmListener): void;
    };
};
/** A window-mediator listener; `xul` is the window's nsIAppWindow. */
interface OsWmListener {
    onOpenWindow(xul: { docShell?: { domWindow?: unknown } } | null): void;
    onCloseWindow(xul: { docShell?: { domWindow?: unknown } } | null): void;
}

const XUL_NS = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";
/** How long the pass waits after a tab event, to take a burst of them at once
 *  (a restore adds dozens of tabs). */
const PASS_MS = 50;
/** A reader window's close: the pass waits until the window has left the
 *  window list and Zotero's reader list, as a main window's does (index.ts
 *  _wvMainWindowTeardown). */
const CLOSE_MS = 300;
/** A place still without its own name (placeName): one more pass this much
 *  later, at most WV_OPEN_RENAME_TRIES passes in a row (lib/open-state.ts
 *  wvOpenRenameNext). Zotero's rename() of a new tab sends no event (tabs.js
 *  rename: `tab.title = title; this._update()`), so without it a tooltip kept the
 *  fallback name until the next tab event. */
const RENAME_MS = 200;
/** The attributes a watched element carries, read again by every pass. */
const A_WATCH = "data-wv-open-watch", A_ITEM = "data-wv-open-item", A_ACT = "data-wv-open-act", A_FROM = "data-wv-open-from";
/** The mark, and the note that the tooltip is the mark's (put back when it goes). */
const A_MARK = "data-wv-open", A_TIPPED = "data-wv-open-tipped";

/** The tab of reader window `w`'s strip holding document `itemID`, or null.
 *  This window's own: _wvWTFindTabForItem answers the first reader window
 *  holding it, and with the document in two reader windows a reach took the
 *  other window's tab (review 2026-12-06, nit). */
function stripTabOf(w: OsWin, itemID: number): OsStripTab | null {
    try {
        const st = w._wvWT;
        const tabs = st && st.tabs;
        return (tabs && tabs.find((t) => !!t && t.itemID === itemID)) || null;
    } catch (e) { return null; }
}

function errText(e: unknown): string {
    return e instanceof Error ? e.message : String(e as string);
}

/** Every open window, those put away left out. */
function openWins(): OsWin[] {
    const wins: OsWin[] = [];
    for (const en = Services.wm.getEnumerator(null); en.hasMoreElements();) {
        const w = en.getNext() as OsWin | null;
        if (isOpen(w)) wins.push(w);
    }
    return wins;
}

function isOpen(w: OsWin | null | undefined): w is OsWin {
    try { return !!w && !w.closed && !wvWindowPutAway(w); }
    catch (e) { return false; }   // ignored: a dead object, the window has gone
}

/** Whether a window shows document `itemID` now, as a tab, a reader or a note window. */
function shownNow(): (itemID: number) => boolean {
    const wins = openWins(), shown = new Set<unknown>();
    for (const w of wins) for (const id of wvWindowDocs(w)) shown.add(id);
    for (const r of Zotero.Reader._readers || []) if (r && isOpen(r._window as OsWin)) shown.add(r.itemID);
    return (itemID) => shown.has(itemID) || wins.some((w) => (w as { name?: string }).name === "zotero-note-" + itemID);
}

/** The second half of a move that closes here and opens there: `docs` left reader window `win`, their tabs closed without a
 *  trace (reader.ts _wvWTCloseTab, `noHistory`). `opening` runs after `ms`, for what the closing writes to land first. Those
 *  that no window shows once it is over are closed ones after all: in `win`'s Reopen Closed Tab, or, when it went with its
 *  last tab, a closed window of them. On the plugin's clock: the target may close meanwhile.
 *  Resolves when the opening is over, or after 30 s. Guard: test/reader-window-tab-moves.spec.js. */
export async function wvMoveOpened(plugin: object, win: unknown, docs: Array<{ itemID: number; isNote: boolean }>, opening: () => unknown, ms = 150): Promise<void> {
    type Win = OsWin & { _wvWTClosed?: Array<{ itemID: number }> };
    const p = plugin as { _wvDestroyed?: boolean; _wvQuitting?: boolean; _wvClosedPush(entry: object): void };
    const after = async () => {
        await wvSleep(1000);   // a window that opens says a moment later what it holds
        if (p._wvDestroyed || p._wvQuitting) return;
        const shown = shownNow(), lost = docs.filter((d) => !shown(d.itemID) && Zotero.Items.get(d.itemID));
        if (!lost.length) return;
        Zotero.debug("[Weavero] a move opened nothing for " + lost.map((d) => d.itemID).join() + ": listed as closed");
        const from = win as Win;
        if (isOpen(from) && from._wvWT) (from._wvWTClosed || (from._wvWTClosed = [])).push(...lost.map((d) => ({ itemID: d.itemID })));
        else p._wvClosedPush({ kind: "readerWindow", tabs: lost.map((d) => ({ itemID: d.itemID, isNote: d.isNote, id: null, grp: null })), groupIds: [], name: "" });
    };
    await wvSleep(ms);
    try { await Promise.race([opening(), wvSleep(30000)]); }   // one that never ends, or a main window that never comes
    catch (e) { Zotero.debug("[Weavero] a move's opening err: " + errText(e)); }
    after().catch((e: unknown) => { Zotero.debug("[Weavero] wvMoveOpened err: " + errText(e)); });
}

/** The same, not waited for. */
export function wvMoveOpen(...a: Parameters<typeof wvMoveOpened>): void {
    wvMoveOpened(...a).catch((e: unknown) => { Zotero.debug("[Weavero] wvMoveOpen err: " + errText(e)); });
}

/** A window's key: its outer window id; a reader window's or a main window's
 *  place in its list when that cannot be read. Never the window itself. */
function winKey(w: OsWin, fallback: string): string {
    try { const id = w.docShell && w.docShell.outerWindowID; if (id) return String(id); } catch (e) {}
    try { const id = w.windowUtils && w.windowUtils.outerWindowID; if (id) return String(id); } catch (e) {}
    return fallback;
}

/** The open reader windows (Zotero 10; Zotero 11 has none: its readers are
 *  tabs of main windows): the window mediator's, then each window of Zotero's
 *  own ReaderWindows not listed there yet. A ReaderWindow is in
 *  `Zotero.Reader._readers`, its `_window` set, the moment `Reader.open` makes
 *  it (reader.js 10.0.9, ReaderWindow's constructor: `win.open(reader.xhtml)`),
 *  while the mediator lists it as "zotero:reader" only once reader.xhtml has
 *  loaded (src-ts-windows.md, "Is this document open in a reader window?").
 *  A main window (a reader tab's `_window`) is never one. */
function readerWins(): OsWin[] {
    const out: OsWin[] = [];
    try {
        const en = Services.wm.getEnumerator("zotero:reader");
        while (en.hasMoreElements()) {
            const w = en.getNext() as OsWin | null;
            if (w && !w.closed) out.push(w);
        }
    } catch (e) {}
    try {
        const mains = wvMainWins() as OsWin[];
        for (const r of Zotero.Reader._readers || []) {
            const w = r && r._window;
            if (!w || w.closed || out.indexOf(w) >= 0 || mains.indexOf(w) >= 0) continue;
            let tabbed = false;
            try { tabbed = !!w.Zotero_Tabs; } catch (e) {}
            if (!tabbed) out.push(w);
        }
    } catch (e) {}
    return out;
}

/** A READER's title as Zotero draws it, its markup tags out: a reader tab (the tab
 *  bar renders only those, tabs.js `renderTitle: tabContentType === 'reader'` ->
 *  tabBar.jsx, main and 10.0) and a Zotero 10 reader window
 *  (ReaderWindow._setTitleValue) go through Utilities.Internal.renderItemTitle. A
 *  note tab's title is drawn raw (placeName). */
function rendered(s: unknown): string {
    const raw = typeof s === "string" ? s : "";
    if (!raw) return "";
    try {
        const U = Zotero.Utilities && Zotero.Utilities.Internal;
        if (U && typeof U.renderItemTitle === "function") return String(U.renderItemTitle(raw));
    } catch (e) {}
    return raw;
}

/** The name of a place showing document `itemID`, ONE rule for a tab and a Zotero
 *  10 reader window (lib/open-state.ts wvOpenPlaceName): its own name (`own`: the
 *  tab's title; the reader's `_title` for a reader window), else -- Zotero has not
 *  named it yet -- the reader's `_title` (ReaderInstance.updateTitle:
 *  `item.getTabTitle()`, what Zotero's rename will write too), the window's
 *  document title (a reader window), the item's own title, its file name, and its
 *  item type's name (Zotero's word; `kind` when the item cannot be read), which
 *  always says something: the words never read “”. Zotero adds a reader tab with
 *  title '' and names it by a rename() it does not await (tabs.js add, 10.0 and
 *  11), and a reader's `_title` is '' until updateTitle's await lands
 *  (xpcom/reader.js). Synchronous: getTabTitle() itself awaits
 *  getBestAttachment(), a DB query.
 *  Drawn as Zotero draws it: a reader's title rendered (`rendered`), a note tab's
 *  raw -- Zotero renders only reader tabs' titles (tabs.js renderTitle). A note
 *  with no title of its own is named as Zotero's note getTitle hook names its tab
 *  (tabs.js, main and 10.0: `Zotero.getString("item-title-empty-note")`, in
 *  zotero.ftl on both), before the item type's name. */
function placeName(itemID: number, kind: "attachment" | "note", own: unknown, readerTitle: unknown, docTitle: string): { title: string; named: boolean } {
    const note = kind === "note";
    const shown = (s: unknown): string => (note ? (typeof s === "string" ? s : "") : rendered(s));
    const o = shown(own);
    if (o.trim()) return wvOpenPlaceName(o, []);
    const fb: string[] = [shown(readerTitle), docTitle];
    let item: OsItem | null = null;
    try { item = Zotero.Items.get(Number(itemID)) || null; } catch (e) {}
    try { fb.push(shown(item && typeof item.getDisplayTitle === "function" ? item.getDisplayTitle() : "")); } catch (e) {}
    if (note) {
        try { fb.push(String(Zotero.getString("item-title-empty-note") || "")); } catch (e) {}
    }
    else {
        try { fb.push(String((item && item.attachmentFilename) || "")); } catch (e) {}
    }
    try { fb.push(String(Zotero.ItemTypes.getLocalizedString((item && item.itemType) || kind) || "")); } catch (e) {}
    return wvOpenPlaceName(o, fb);
}

/** A button's own words, back when its mark goes: the reference buttons' message. */
function ownTip(act: string): string {
    return wvStr("weavero-refs-act-" + act, null, "title");
}

class _OpenStateMixin {
    /** The document a button opens for item `id`: the item itself for an
     *  attachment or a note, an annotation's file, a regular item's document as
     *  "Open in New Tab" picks it (open-where.ts _wvOpenSeveralUsable: the
     *  default attachment first, then Zotero's best). Synchronous, from the
     *  loaded items; null when none. */
    _wvOpenTargetOf(id: number): number | null {
        const P = this as unknown as OsPlugin;
        try {
            const it = Zotero.Items.get(Number(id));
            if (!it) return null;
            if ((it.isNote && it.isNote()) || (it.isAttachment && it.isAttachment())) return it.id;
            if (it.isAnnotation && it.isAnnotation()) return it.parentItemID ? Number(it.parentItemID) : null;
            const u = typeof P._wvOpenSeveralUsable === "function" ? P._wvOpenSeveralUsable(it) : null;
            return u ? u.id : null;
        } catch (e) { return null; }
    }

    /** Where document `itemID` is open, seen from tab `fromTab` of `host` (the
     *  window holding the button; its selected tab when none is named): every
     *  reader or note tab of it in every main window, loaded or not, in each
     *  window's tab order (host first), then on Zotero 10 each reader window
     *  holding it. */
    _wvOpenPlaces(host: OsWin | null, itemID: number, fromTab?: string | null): WvOpenPlace[] {
        const P = this as unknown as OsPlugin;
        const out: WvOpenPlace[] = [];
        if (!itemID) return out;
        let unnamed = false;
        try {
            const Z = host && host.Zotero_Tabs;
            const src = fromTab || (Z ? Z.selectedID : null);
            let shown: OsSplit | null = null;
            try {
                if (host && src && P._wvTabSplitOn && P._wvTabSplitOn() && typeof P._wvTabSplitShownOf === "function") shown = P._wvTabSplitShownOf(host, src);
            } catch (e) {}
            const recent = Services.wm.getMostRecentWindow(null);
            const mains = (wvMainWins() as OsWin[]).slice();
            if (host) mains.sort((a, b) => (a === host ? -1 : 0) - (b === host ? -1 : 0));
            mains.forEach((w, wi) => {
                const T = w && !w.closed ? w.Zotero_Tabs : null;
                if (!T) return;
                const here = w === host;
                const key = winKey(w, "m" + wi);
                let la = 0;
                try { la = Number(w.ZoteroPane && w.ZoteroPane.lastActivated) || 0; } catch (e) {}
                if (w === recent) la = Math.max(la, Date.now());
                let name: string | null = null;
                const nameOf = () => {
                    if (name == null) {
                        try { name = (P._wvWindowCustomTitle && P._wvWindowCustomTitle(w)) || (P._wvWindowDefaultName ? P._wvWindowDefaultName(w) : ""); }
                        catch (e) { name = ""; }
                    }
                    return name || "";
                };
                T._tabs.forEach((t, i) => {
                    if (!t || !t.data || t.data.itemID !== itemID) return;
                    const type = String(t.type || "");
                    if (!/^(reader|note)/.test(type)) return;
                    let loaded = !type.endsWith("-unloaded");
                    if (loaded && type.startsWith("reader")) { try { loaded = !!Zotero.Reader.getByTabID(t.id); } catch (e) { loaded = false; } }
                    const beside = here && !!shown && !shown.picker && t.id !== src && (shown.left === t.id || shown.right === t.id);
                    // A tab Zotero has not named yet (tabs.js add -> rename, not awaited)
                    // takes the name it is about to get, or the document's own (placeName).
                    let rTitle: unknown = "";
                    if (!t.title && loaded && type.startsWith("reader")) { try { const r = Zotero.Reader.getByTabID(t.id); rTitle = r ? r._title : ""; } catch (e) {} }
                    const n = placeName(itemID, type.startsWith("note") ? "note" : "attachment", t.title, rTitle, "");
                    if (!n.named) unnamed = true;
                    out.push({ itemID, winKey: key, tabID: t.id, title: n.title, winName: nameOf(), loaded,
                        selected: T.selectedID === t.id, beside, here, lastActivated: la, order: i });
                });
            });
            // Zotero 10's reader windows: Zotero's own (a ReaderWindow in _readers, its
            // window no main one -- reader.ts _wvPickNoteDeckAnchor) and the documents
            // Weavero's strip holds there (stripTabOf).
            if (!wvNativeWindows()) {
                readerWins().forEach((w, wi) => {
                    let rd: OsReader | null = null;
                    try { rd = (Zotero.Reader._readers || []).find((r) => !!r && r.itemID === itemID && r._window === w) || null; } catch (e) {}
                    let holds = !!rd;
                    if (!holds) holds = !!stripTabOf(w, itemID);
                    if (!holds) return;
                    // Its name in the tooltip ("Go to its reader window, <name>"). Before
                    // reader.xhtml has loaded the window has no windowtype, and the
                    // default name took it for a main window ("Window ?"): a reader
                    // window's name then; the load's own pass names it in full
                    // (_wvOpenStateWatchWindows; review 2026-12-05, nit 4).
                    let name = "";
                    try {
                        if (wvWinType(w) !== "zotero:reader") name = wvStr("weavero-window-reader-default-name", null, null);
                        else name = (P._wvWindowCustomTitle && P._wvWindowCustomTitle(w)) || (P._wvWindowDefaultName ? P._wvWindowDefaultName(w) : "");
                    } catch (e) {}
                    // The title Zotero gives the window: the reader's `_title`
                    // (updateTitle: `getTabTitle()`), which ReaderWindow._setTitleValue
                    // writes into the document as renderItemTitle(title) (reader.js
                    // 10.0.9). Read from the reader first: until reader.xhtml has
                    // loaded the window holds about:blank, whose title is "", and a
                    // tooltip built then named nothing (review 2026-12-05, nit 4).
                    // Then the document's title, then the item's (placeName, the
                    // tabs' rule).
                    let docTitle = "";
                    try { docTitle = String(w.document.title || ""); } catch (e) {}
                    let own: unknown = "";
                    try { own = rd ? rd._title : ""; } catch (e) {}
                    // No follow-up pass for it: its words name the window, not this
                    // title (wvOpenTipArgs), and its load has a pass of its own.
                    const n = placeName(itemID, "attachment", own, "", docTitle);
                    out.push({ itemID, winKey: winKey(w, "r" + wi), tabID: null, title: n.title, winName: name, loaded: true,
                        selected: true, beside: false, here: w === host, lastActivated: w === recent ? Date.now() : 0, order: 0 });
                });
            }
        } catch (e) { Zotero.debug("[Weavero] _wvOpenPlaces err: " + errText(e)); }
        if (unnamed) {
            // A tab named by its fallback: read it again once Zotero's rename has
            // landed (RENAME_MS). Inside a pass the pass itself asks for the next
            // one (_wvOpenStateRefresh, bounded); a button built or clicked now
            // starts a fresh run of them. A retry never displaces a pass already
            // pending (wvOpenScheduleReplaces).
            P._wvOpenStateUnnamed = true;
            if (!P._wvOpenStateInPass) {
                P._wvOpenStateUnnamedTries = 0;
                P._wvOpenStateSchedule(RENAME_MS, true);
            }
        }
        return out;
    }

    /** The window a place's key names, or null when it has closed. */
    _wvOpenWinOfKey(key: string): OsWin | null {
        const mains = wvMainWins() as OsWin[];
        for (let i = 0; i < mains.length; i++) if (mains[i] && !mains[i].closed && winKey(mains[i], "m" + i) === key) return mains[i];
        const rws = readerWins();
        for (let i = 0; i < rws.length; i++) if (winKey(rws[i], "r" + i) === key) return rws[i];
        return null;
    }

    /** `place` reached, at `location` when given: its tab selected (an unloaded one
     *  loads there, Zotero_Tabs.select's own option; a loaded one is taken there),
     *  its window focused when it is not the active one -- the steps of Zotero's
     *  ReaderTab.reveal() (xpcom/reader.js 2331-2339). A Zotero 10 reader window:
     *  focused, its strip's tab of the document selected. False when the place is
     *  gone. */
    async _wvOpenReach(place: WvOpenPlace, location?: unknown): Promise<boolean> {
        const P = this as unknown as OsPlugin;
        try {
            const w = this._wvOpenWinOfKey(place.winKey);
            if (!w || w.closed) return false;
            if (place.tabID) {
                const T = w.Zotero_Tabs;
                const t = T ? T._tabs.find((x) => !!x && x.id === place.tabID) : null;
                if (!T || !t) return false;
                const unloaded = String(t.type || "").endsWith("-unloaded");
                if (T.selectedID !== t.id || (location && unloaded)) T.select(t.id, false, (location && unloaded) ? { location } : {});
                if (location && !unloaded) {
                    try { const r = Zotero.Reader.getByTabID(t.id); if (r && typeof r.navigate === "function") r.navigate(location); } catch (e) {}
                }
            }
            else {
                const st = stripTabOf(w, place.itemID);
                if (st && P._wvWTSwitch) P._wvWTSwitch(w, st.id, { fetch: true });
            }
            try { if (Services.focus.activeWindow !== w) w.focus(); } catch (e) {}
            return true;
        } catch (e) { Zotero.debug("[Weavero] _wvOpenReach err: " + errText(e)); return false; }
    }

    /** The reader showing a Zotero 10 reader-window `place` (no tab of a main
     *  window), or null while there is none yet: its strip tab's reader (a tab
     *  the reach just switched to is realized then, reader.ts _wvWTSwitch), else
     *  Zotero's ReaderWindow of the document in that window (the `rd` of
     *  _wvOpenPlaces). For a landing there, as a tab's reader takes one
     *  (cited-by.ts _wvCbOpenAt; review 2026-12-06). */
    _wvOpenReaderAt(place: WvOpenPlace): OsReader | null {
        try {
            if (place.tabID) return null;
            const w = this._wvOpenWinOfKey(place.winKey);
            if (!w || w.closed) return null;
            const st = stripTabOf(w, place.itemID);
            if (st && st.reader) return st.reader;
            return (Zotero.Reader._readers || []).find((r) => !!r && r.itemID === place.itemID && r._window === w) || null;
        } catch (e) { Zotero.debug("[Weavero] _wvOpenReaderAt err: " + errText(e)); return null; }
    }

    /** `act`'s click on document `itemID` from `host` (tab `fromTab`): the place it
     *  reaches (lib/open-state.ts wvOpenPick), reached. The place, or null when
     *  the document is not open (or the place went) -- the caller's own open then. */
    async _wvOpenReachFor(host: OsWin | null, itemID: number, act: WvOpenAct, location?: unknown, fromTab?: string | null): Promise<WvOpenPlace | null> {
        try {
            const pick = wvOpenPick(this._wvOpenPlaces(host, itemID, fromTab), act);
            if (!pick) return null;
            return (await this._wvOpenReach(pick, location)) ? pick : null;
        } catch (e) { Zotero.debug("[Weavero] _wvOpenReachFor err: " + errText(e)); return null; }
    }

    /** New Window on document `itemID`, already open, from `host`: ONE path for every New Window button, entry and
     *  Shift+click of Weavero (open-where.ts _wvOpenSpecWhere, _wvOpenReaderWindow). Open in another window: that window
     *  reached, as a button's mark and words say. Open in this window only: a second window with it, at the place asked,
     *  the tab left as it is (MJT 2026-12-26: "This should open in a new window. Why is it opening in a tab?") -- through
     *  _wvOpenDupReader, since Zotero 11's `openInWindow` hands back any open tab of the item (src-ts-windows.md). `host`
     *  the document's own reader window: Zotero 10 has one of them per document (reader.js `r instanceof ReaderWindow`), so
     *  a main window's tab, as for a Shift+click on a link (reader.ts _wvOpenInDupWindow). Null:
     *  open nowhere, the caller's own open. `reader()`: its reader, once it is there. */
    async _wvOpenOtherWindow(host: OsWin | null, itemID: number, location?: unknown): Promise<{ reader(): Promise<OsReader | null> } | null> {
        const P = this as unknown as OsPlugin;
        const places = this._wvOpenPlaces(host || Zotero.getMainWindow(), itemID);
        if (!places.length) return null;
        const loc = await this._wvOpenLocNow(itemID, location), pick = wvOpenPick(places, "window");
        if (pick && await this._wvOpenReach(pick, loc)) {
            const now = () => (pick.tabID ? Zotero.Reader.getByTabID(pick.tabID) : this._wvOpenReaderAt(pick));
            const reader = async (): Promise<OsReader | null> => {
                for (const end = Date.now() + P._wvLandMs; ; await wvSleep(100)) {
                    const r = now();
                    if (r || P._wvDestroyed || Date.now() >= end) return r;
                }
            };
            // A Zotero 10 reader window is raised where it was: taken to the place asked.
            if (loc && !pick.tabID) void reader().then((r) => { if (r && r.navigate) r.navigate(loc); }).catch((e) => Zotero.debug("[Weavero] _wvOpenOtherWindow err: " + errText(e)));
            return { reader };
        }
        // By its class, as Zotero's own test: a reader window has a Zotero_Tabs too, once loaded.
        const own = !!host && (Zotero.Reader._readers || []).some((r) => !!r && r.itemID === itemID && r._window === host && r.constructor.name === "ReaderWindow");
        const dup = wvOpenedInstance(await (own ? Zotero.Reader.open(itemID, loc || null, { openInWindow: false, allowDuplicate: true }) : P._wvOpenDupReader({ itemID }, loc || null))) as OsReader | null;
        if (own && dup && dup._window) dup._window.focus();
        return dup ? { reader: () => Promise.resolve(dup) } : null;
    }

    /** Document `itemID` in a window that is not `host`, at `location`: its reader, null when none came. */
    async _wvOpenReaderWindow(host: OsWin | null, itemID: number, location?: unknown): Promise<OsReader | null> {
        const other = await this._wvOpenOtherWindow(host, itemID, location);
        if (other) return other.reader();
        return wvOpenedInstance(await Zotero.Reader.open(itemID, location || null, { openInWindow: true })) as OsReader | null;
    }

    /** `location`, an annotation a conversion replaced named by its new key, as index.ts's Reader.open does (issue #64). */
    async _wvOpenLocNow(itemID: number, location: unknown): Promise<unknown> {
        const loc = location as { annotationID?: string } | null | undefined, key = loc && loc.annotationID;
        if (!key) return location;
        const it = Zotero.Items.get(itemID), lib = it && it.libraryID;
        if (!lib || Zotero.Items.getByLibraryAndKey(lib, key)) return location;
        const k = await (this as unknown as OsPlugin)._wvAnnForwardKey(lib, key);
        return k ? { ...loc, annotationID: k } : location;
    }

    /** The tab of `win` Split's click lays beside tab `fromTab` for document
     *  `itemID` (open-where.ts _wvOpenBeside), or null (none: a tab is opened) --
     *  the one its tooltip names (lib/open-state.ts wvOpenSplitPick, both). */
    _wvOpenSplitTab(win: OsWin | null, itemID: number, fromTab?: string | null): string | null {
        try {
            const p = wvOpenSplitPick(this._wvOpenPlaces(win, itemID, fromTab), fromTab);
            return p ? p.tabID : null;
        } catch (e) { Zotero.debug("[Weavero] _wvOpenSplitTab err: " + errText(e)); return null; }
    }

    /** The tooltip of `act`'s button while its document is open at `places`, or
     *  null for the button's own words: what the click reaches, then on a second
     *  line the other windows it is open in. `fromTab`: the paper's tab, which
     *  Split never takes. */
    _wvOpenTipText(places: WvOpenPlace[], act: WvOpenAct, fromTab?: string | null): string | null {
        const t = wvOpenTipArgs(places, act, fromTab);
        if (!t) return null;
        let s = wvStr(t.id, t.args, null);
        if (t.also.length) {
            const names = t.also.map((p) => (p.here ? wvStr("weavero-open-this-window", null, null) : p.winName)).filter((x) => !!x);
            let list = names.join(", ");
            try { list = new Intl.ListFormat(Zotero.locale || undefined, { type: "conjunction" }).format(names); } catch (e) {}
            if (names.length) s += "\n" + wvStr("weavero-open-also", { places: list }, null);
        }
        return s;
    }

    /** Button `el` -- the reference menu's or a row's Tab, Split or Window --
     *  watched and marked for the document item `itemID` opens (a regular item
     *  stands for its document, `_wvOpenTargetOf`), seen from tab `fromTab` (the
     *  tab of the paper the button belongs to; the host's selected tab when not
     *  given). `cache`: one Map for the buttons of a row, whose document is then looked up once. Every pass of the
     *  observer marks it again. */
    _wvOpenMark(el: Element | null, act: WvOpenAct, itemID: number, fromTab?: string | null, cache?: Map<string, WvOpenPlace[]>) {
        try {
            if (!el || !itemID) return;
            el.setAttribute(A_WATCH, "");
            el.setAttribute(A_ITEM, String(itemID));
            el.setAttribute(A_ACT, act);
            if (fromTab) el.setAttribute(A_FROM, fromTab);
            else el.removeAttribute(A_FROM);
            (this as unknown as OsPlugin)._wvOpenMarkEl(el, cache);
        } catch (e) { Zotero.debug("[Weavero] _wvOpenMark err: " + errText(e)); }
    }

    /** Mark one watched element from what is open now. A greyed button (an
     *  external viewer, a file gone: refs.ts wvRefsMarkExternal / refsMarkMissing)
     *  keeps its own tooltip and takes no mark; its accessible name loses the
     *  mark's words. `cache` shares the places between the buttons of one pass.
     *  The host is the window the button's click acts in (open-where.ts
     *  _wvOpenActWin, as refs.ts _wvRefsHostWin): in a Zotero 10 reader window,
     *  Zotero's main window, where its Tab opens. */
    _wvOpenMarkEl(el: Element, cache?: Map<string, WvOpenPlace[]>) {
        const P = this as unknown as OsPlugin;
        try {
            const act = String(el.getAttribute(A_ACT) || "") as WvOpenAct;
            if (act !== "tab" && act !== "split" && act !== "window") return;
            const xul = el.namespaceURI === XUL_NS;
            const tipAttr = xul ? "tooltiptext" : "title";
            const off = el.getAttribute("aria-disabled") === "true" || (xul && wvBoolAttrOn(el, "disabled"));
            let places: WvOpenPlace[] = [];
            let from: string | null = null;
            if (!off) {
                const raw = Number(el.getAttribute(A_ITEM));
                const host = P._wvOpenActWin ? P._wvOpenActWin(el) : null;
                from = el.getAttribute(A_FROM) || (host && P._wvOpenSourceTab ? P._wvOpenSourceTab(host, el) : null);
                if (raw) {
                    // Keyed by the id the button carries: the document a regular item
                    // stands for (_wvOpenTargetOf, _wvOpenSeveralUsable) is looked up
                    // once per pass, not once per button.
                    const k = winKey(host || ({} as OsWin), "?") + "|" + raw + "|" + (from || "");
                    const hit = cache && cache.get(k);
                    if (hit) places = hit;
                    else {
                        const id = this._wvOpenTargetOf(raw);
                        places = id ? this._wvOpenPlaces(host, id, from) : [];
                        if (cache) cache.set(k, places);
                    }
                }
            }
            const mark = wvOpenMarkAttr(wvOpenMarkOf(places), act);
            if (mark) { if (el.getAttribute(A_MARK) !== mark) el.setAttribute(A_MARK, mark); }
            else if (el.hasAttribute(A_MARK)) el.removeAttribute(A_MARK);
            if (off) {
                // The greying's tooltip stays (refs.ts sets it); the mark's words leave the
                // accessible name too -- the button's own, as it was built (a menu entry),
                // or none (a row's button).
                if (el.hasAttribute(A_TIPPED)) {
                    if (xul) el.setAttribute("aria-label", ownTip(act));
                    else el.removeAttribute("aria-label");
                    el.removeAttribute(A_TIPPED);
                }
                return;
            }
            const tip = this._wvOpenTipText(places, act, from);
            if (tip) {
                if (el.getAttribute(tipAttr) !== tip) el.setAttribute(tipAttr, tip);
                if (el.getAttribute("aria-label") !== tip) el.setAttribute("aria-label", tip);
                el.setAttribute(A_TIPPED, "");
            }
            else if (el.hasAttribute(A_TIPPED)) {
                // The mark's words go: the button's own back (a menu entry keeps them as
                // its accessible name too, as it was built; a row's button had none).
                const own = ownTip(act);
                el.setAttribute(tipAttr, own);
                if (xul) el.setAttribute("aria-label", own);
                else el.removeAttribute("aria-label");
                el.removeAttribute(A_TIPPED);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvOpenMarkEl err: " + errText(e)); }
    }

    /** Every watched element under `root`, marked again (a row kept as it was
     *  drawn, refs.ts _wvRefsRowSet). */
    _wvOpenMarkIn(root: Element | Document | null) {
        const P = this as unknown as OsPlugin;
        try {
            if (!root) return;
            const cache = new Map<string, WvOpenPlace[]>();
            for (const el of Array.from(root.querySelectorAll("[" + A_WATCH + "]"))) P._wvOpenMarkEl(el, cache);
        } catch (e) {}
    }

    /** The pass: every watched element of the main windows' documents (the
     *  reference menu, the item pane's sections) and of the readers' pages (the
     *  citation popup), marked again. A tab it found still unnamed (placeName)
     *  asks for one more pass, WV_OPEN_RENAME_TRIES in a row at most
     *  (lib/open-state.ts wvOpenRenameNext): Zotero's rename sends no event. */
    _wvOpenStateRefresh() {
        const P = this as unknown as OsPlugin;
        if (P._wvDestroyed) return;
        P._wvOpenStateUnnamed = false;
        P._wvOpenStateInPass = true;
        try { this._wvOpenStatePass(); }
        finally { P._wvOpenStateInPass = false; }
        try {
            const next = wvOpenRenameNext(P._wvOpenStateUnnamedTries || 0, !!P._wvOpenStateUnnamed);
            P._wvOpenStateUnnamedTries = next.tries;
            if (next.again) P._wvOpenStateSchedule(RENAME_MS, true);
        } catch (e) {}
    }

    /** One pass over every watched element (_wvOpenStateRefresh). */
    _wvOpenStatePass() {
        const P = this as unknown as OsPlugin;
        try {
            const docs: Document[] = [];
            for (const w of wvMainWins() as OsWin[]) { try { if (w && !w.closed && w.document) docs.push(w.document); } catch (e) {} }
            for (const w of readerWins()) { try { if (w.document) docs.push(w.document); } catch (e) {} }
            for (const r of Zotero.Reader._readers || []) {
                // Each in its own try: a dead reader left in the list throws (reader.ts _wvReaderPaneSync).
                try {
                    const d = r && r._iframeWindow && r._iframeWindow.document;
                    if (d && docs.indexOf(d) < 0) docs.push(d);
                } catch (e) {}
            }
            const cache = new Map<string, WvOpenPlace[]>();
            for (const d of docs) {
                let els: Element[] = [];
                try { els = Array.from(d.querySelectorAll("[" + A_WATCH + "]")); } catch (e) {}
                for (const el of els) P._wvOpenMarkEl(el, cache);
            }
        } catch (e) { Zotero.debug("[Weavero] open state pass err: " + errText(e)); }
    }

    /** One pass soon, however many tab events come meanwhile (the sandbox clock:
     *  it outlives any window, and destroy() cancels it on the same clock). `ms`
     *  longer than the usual wait puts the pending pass that much later (a main
     *  window's close: index.ts _wvMainWindowTeardown, once it has left the
     *  window list). `soft`: a rename retry, which gives way to any other pass
     *  asked meanwhile -- that pass is never held back by it (lib/open-state.ts
     *  wvOpenScheduleReplaces). One timer slot; the one replaced is cancelled on
     *  the clock that set it (wvClearTimeout, src-ts-core.md TIMER HOSTS). */
    _wvOpenStateSchedule(ms?: number, soft?: boolean) {
        const P = this as unknown as OsPlugin;
        try {
            if (P._wvDestroyed) return;
            const wait = Math.max(PASS_MS, Number(ms) || 0);
            const pending = P._wvOpenStateTimer ? { soft: !!P._wvOpenStateTimerSoft } : null;
            if (!wvOpenScheduleReplaces(pending, wait, !!soft, PASS_MS)) return;
            if (P._wvOpenStateTimer) wvClearTimeout(P._wvOpenStateTimer);
            P._wvOpenStateTimerSoft = !!soft;
            P._wvOpenStateTimer = wvTimeout(() => {
                P._wvOpenStateTimer = null;
                P._wvOpenStateTimerSoft = false;
                const lp = wvLivePlugin() as unknown as OsPlugin | null;
                if (lp && !lp._wvDestroyed) lp._wvOpenStateRefresh();
            }, wait);
        } catch (e) {}
    }

    /** Zotero 10's reader windows, followed as they open and close: no tab event
     *  comes with either (reader.js 10.0.9: `Reader.open` pushes the ReaderWindow
     *  into `_readers`, its `onClose` only splices it out), so the marks that name
     *  a reader window took the next unrelated tab event (review 2026-12-05,
     *  should-fix 1; src-ts-windows.md, "A mark that follows the WINDOW COUNT ...
     *  is re-evaluated when a main or reader window opens AND when one closes").
     *  Open: a pass at once -- the ReaderWindow is a place from the moment Zotero
     *  makes it, before reader.xhtml loads (readerWins) -- and one more once the
     *  window has loaded. Close: a pass once it has left the lists. One
     *  window-mediator listener per instance, given back in destroy(); each event
     *  resolves the live plugin. Zotero 11's reader windows are main windows,
     *  whose tabs send tab events. */
    _wvOpenStateWatchWindows() {
        const P = this as unknown as OsPlugin;
        try {
            if (P._wvOpenStateWm) { try { Services.wm.removeListener(P._wvOpenStateWm); } catch (e) {} }
            P._wvOpenStateWm = null;
            const tag = P._wvWireTag();
            const live = (): OsPlugin | null => {
                const lp = wvLivePlugin() as unknown as OsPlugin | null;
                return lp && !lp._wvDestroyed && lp._wvWireTag() === tag ? lp : null;
            };
            const listener: OsWmListener = {
                onOpenWindow: (xul) => {
                    try {
                        if (wvNativeWindows()) return;
                        const lp = live();
                        if (!lp) return;
                        lp._wvOpenStateSchedule();
                        const w = xul && xul.docShell ? xul.docShell.domWindow : null;
                        if (!w) return;
                        wvWhenWindowLoaded(w, () => {
                            try {
                                if (wvWinType(w) !== "zotero:reader") return;
                                const lp2 = live();
                                if (lp2) lp2._wvOpenStateSchedule();
                            } catch (e) {}
                        });
                    } catch (e) {}
                },
                onCloseWindow: (xul) => {
                    try {
                        if (wvNativeWindows()) return;
                        const w = xul && xul.docShell ? xul.docShell.domWindow : null;
                        if (!w || wvWinType(w) !== "zotero:reader") return;
                        const lp = live();
                        if (lp) lp._wvOpenStateSchedule(CLOSE_MS);
                    } catch (e) {}
                },
            };
            Services.wm.addListener(listener);
            P._wvOpenStateWm = listener;
        } catch (e) { Zotero.debug("[Weavero] open state window watch err: " + errText(e)); }
    }

    /** init(): the observer of tab events, stamped like every long-lived hook
     *  (src-ts-core.md "Notifier observers": a reload registers it again), and
     *  the watch of Zotero 10's reader windows (_wvOpenStateWatchWindows). */
    _wvOpenStateInit() {
        const P = this as unknown as OsPlugin;
        try { (this as unknown as { _wvOpenStateWatchWindows(): void })._wvOpenStateWatchWindows(); } catch (e) {}
        try {
            const g = Zotero as unknown as { _wvOsObsID?: string; _wvOsObsVer?: string };
            const tag = P._wvWireTag();
            if (g._wvOsObsID) {
                if (g._wvOsObsVer === tag) return;
                try { Zotero.Notifier.unregisterObserver(g._wvOsObsID); } catch (e) {}
                delete g._wvOsObsID;
            }
            g._wvOsObsVer = tag;
            g._wvOsObsID = Zotero.Notifier.registerObserver({
                notify: (event: string) => {
                    try {
                        if (event !== "add" && event !== "close" && event !== "select" && event !== "load") return;
                        const lp = wvLivePlugin() as unknown as OsPlugin | null;
                        if (!lp || lp._wvDestroyed || lp._wvWireTag() !== tag) return;
                        lp._wvOpenStateSchedule();
                    } catch (e) {}
                },
            }, ["tab"], "weavero-openstate");
        } catch (e) { Zotero.debug("[Weavero] open state init err: " + errText(e)); }
    }

    /** destroy(): the observer, the window watch and the pending pass given back.
     *  The marks are attributes on Weavero's own buttons, which their surfaces'
     *  teardown removes. */
    _wvOpenStateDestroy() {
        const P = this as unknown as OsPlugin;
        try { if (P._wvOpenStateWm) Services.wm.removeListener(P._wvOpenStateWm); } catch (e) {}
        P._wvOpenStateWm = null;
        try {
            const g = Zotero as unknown as { _wvOsObsID?: string; _wvOsObsVer?: string };
            if (g._wvOsObsID) { try { Zotero.Notifier.unregisterObserver(g._wvOsObsID); } catch (e) {} }
            delete g._wvOsObsID; delete g._wvOsObsVer;
        } catch (e) {}
        try { if (P._wvOpenStateTimer) wvClearTimeout(P._wvOpenStateTimer); } catch (e) {}
        P._wvOpenStateTimer = null;
        P._wvOpenStateTimerSoft = false;
        P._wvOpenStateUnnamed = false;
        P._wvOpenStateUnnamedTries = 0;
    }
}

const _openStateDescriptors = Object.getOwnPropertyDescriptors(_OpenStateMixin.prototype);
delete (_openStateDescriptors as { constructor?: unknown }).constructor;
export const openStateMethods = _openStateDescriptors;
