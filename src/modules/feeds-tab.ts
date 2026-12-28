// Module: feeds-tab -- Zotero's feeds as a third view of the collections column,
// [Collections][Bookmarks][Feeds] (MJT 2026-12-05: "Please make the feeds as a tab as an
// additional option"; decision note work/feeds-tab-2026-12-05.md, option A).
//
// TRIAL (feeds tab, 1.3.0-lefttabs.4; per library tab, the connector exception and the badge
// children 1.3.0-lefttabs.5): a rough prototype, off by default (Settings, Extras >
// Collections, `weavero.leftTabFeeds`). Every part of it is provisional.
//
// - ONE tree, filtered per tab: the Feeds tab's rule is one more answer of the hidden
//   collections' `_includedInTree` layer ("wv-hid", pane.ts _wvHidApply), which asks
//   `_wvFtExcludes`. Collections tab: the Feeds row and every feed out. Feeds tab: My Library
//   and the groups out (their rows, their special rows and the Group Libraries heading go with
//   them: collectionTree.jsx refresh). The selection stays a real row of the view's own tree,
//   so Zotero's feed features (menus, bold unread, the read timer, the shortcuts, "Add to")
//   keep working.
// - NEVER an empty tree (Zotero then stops at "Please restart Zotero", coll-funnel.ts
//   _wvCfExcludes): the Feeds tab with no feed leaves the tree as it is, hides it by CSS and
//   shows "No feeds yet" (`data-wv-ft-empty`); the Collections tab keeps the feeds when no
//   library row would be left (a hidden My Library and no group).
// - Every pane tree of the window is rebuilt when its rule changes (`_wvFtSync`: each tree
//   remembers the rule its rows were built under, WV_FT_KEY), one reload at a time per tree
//   (the saved-search folders' queue, as the collections funnel does). The Feeds row is forced
//   open in the Feeds tab (a closed one would leave the tab one row).
// - Each tree remembers its last row per tab (WV_FT_ROWS): a switch selects it again, else the
//   Feeds row (Feeds tab) or My Library (Collections tab). The tab itself is the LIBRARY VIEW's
//   (TRIAL, 1.3.0-lefttabs.5; MJT 2026-12-05, question 1 of the note: "Per library tab", not its
//   recommendation): each pane tree takes its own view's rule (bookmarks-pane.ts _wvLtTabOf with
//   the tree's element); Zotero 10 has one view.
// - A user jump to a row of the other tab switches tab first (_wvFtEnsureTab): group-fold.ts's
//   selectItems / selectCollection / selectSearch layers, bookmarks.ts _bmShowInLibrary, the
//   Bookmarks tab's "Current" line, a new feed Zotero will select (group-fold.ts notify), each
//   in the library view the jump lands in. Never Zotero's bare selectLibrary: its fallbacks
//   probe with it. A browser-connector save IS a jump (MJT 2026-12-07, "Switch to Collections
//   (Recommended)"; until 1.3.0-citetab.4 it never switched, the 5 Dec trial's L7): before
//   Zotero's SaveSession.update the session's view goes to the target's tab
//   (_wvFtConnShowTarget, from _wvFtConnWire's layer, given back in _wvFtTeardown); while the
//   update runs the selectItems layer leaves the tab alone, it is already right.
// - The [Feeds] button carries the unread count and an error dot: real children of the button
//   (`.wv-ft-badge`, `.wv-ft-errdot`, aria-hidden; TRIAL, 1.3.0-lefttabs.5), its tooltip says
//   both; refreshed on the 'feed' notifier.
// - Teardown: the option off puts every tree back (the rule answers nothing, the trees are
//   rebuilt); destroy() does the same (`_wvFtTeardown`, from bookmarks-pane.ts
//   _wvBmpTeardown), its notifier observer goes. The strip and the New Feed button are
//   left-tabs.ts's; the Feeds view's own rules -- the empty state, the collections funnel hidden
//   -- are this module's sheet (`wv-ft-style`, FT_CSS), the same for every layout.
// - SINCE THE MERGE INTO `bmlayouts` (2026-12-05): the view switch is the bookmarks layouts'
//   (bm-layouts.ts) -- the tabs layout's strip, the [Collections][Feeds] strip of every other
//   layout. The column's
//   mode is "feeds" on the Feeds view whatever the layout (bookmarks-pane.ts _wvBmpSetMode).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/feeds-tab.spec.js (written UNRUN for 1.3.0-lefttabs.4 and .5; two library views:
// Zotero 11 only), test/bookmarks-pane.spec.js "two library views".

import { wvLivePlugin } from "../lib/live";
import { wvMainWins, wvViewEls, wvLibraryViews } from "../lib/windows";
import { wvHtmlEl, winOf } from "../lib/dom";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvStr } from "../lib/l10n";
import { wvTimeout, wvClearTimeout, wvSleep } from "../lib/timers";
import { wvWrap, wvUnwrap, wvWrapLayers } from "../lib/wrap";
import { wvTabSessionErrText } from "../lib/tab-session";

/** A feed, as this module reads it. */
interface WvFtFeed { libraryID: number; lastCheckError?: unknown }

/** A library, as this module reads it. */
interface WvFtLib { libraryType?: string }

declare const Zotero: {
    debug(s: string): void;
    getString(k: string): string;
    Feeds: { haveFeeds(): boolean; totalUnreadCount(): number; getAll(): WvFtFeed[] };
    Libraries: { userLibraryID: number; get(id: number): WvFtLib | false | null | undefined };
    Items: { get(ids: number[]): Array<{ libraryID: number }> };
    Groups: { getByLibraryID(id: number): unknown };
    Notifier: {
        registerObserver(o: { notify: (event: string, type: string, ids: unknown[]) => void }, types: string[], id: string): string;
        unregisterObserver(id: string): void;
    };
    Server?: { Connector?: { SaveSession?: { prototype: { update?: unknown } } } };
    getActiveZoteroPane(): WvFtViewLike | null;
};

/** An items list (CollectionViewItemTree), as `_wvFtConnShowTarget` reads it: its load. */
interface WvFtItemsView { waitForLoad?(): Promise<unknown> }

/** A library view or a ZoteroPane: its two trees and its collection-selection handler. */
interface WvFtViewLike {
    collectionsView?: WvFtTree | null;
    itemsView?: WvFtItemsView | null;
    onCollectionSelected?(): Promise<unknown>;
}

/** Zotero's connector save session (saveSession.js), as `_wvFtConnShowTarget` reads it: the
 *  library view and pane the save started in (Zotero 11; older sessions may lack both). */
interface WvFtSession {
    _getView?(): WvFtViewLike | null;
    _getPane?(): WvFtViewLike | null;
}

/** A collections-tree row, as this module reads it. */
interface WvFtRow {
    id: string;
    ref?: { libraryID?: number } | null;
    isLibrary(includeGlobal?: boolean): boolean;
    isFeed?(): boolean;
    isFeeds?(): boolean;
}

/** A collections tree (CollectionTree), as this module reads it. */
interface WvFtTree {
    id?: string;
    domEl?: Element | null;
    _rowMap: Record<string, number | undefined>;
    _hiddenFocusedRow?: unknown;
    rowCount: number;
    selection: { focused: number; selectEventsSuppressed: boolean; select(i: number): void };
    tree?: { invalidate(): void } | null;
    getRow(i: number): WvFtRow | null;
    refresh(): Promise<void>;
    selectByID(id: string, ensureRowVisible?: boolean): Promise<boolean>;
    waitForSelect?(): Promise<unknown>;
    isContainerOpen(i: number): boolean;
    isSelectable?(i: number): boolean;
    toggleOpenState(i: number): unknown;
}

/** A main window, as this module reads it. */
interface WvFtWin { closed?: boolean; document: Document }

/** The tab a tree's rows are built for: "off" (no rule), "coll" (no feeds), "feeds" (feeds
 *  only), "none" (the Feeds tab with no feed: no rule, the tree hidden by CSS). */
type WvFtKey = "off" | "coll" | "feeds" | "none";

/** The plugin, as this module calls it. */
interface WvFtHost {
    _wvWireTag(): string;
    _wvPref(key: string): boolean;
    _wvLtTabOf(win: WvFtWin, node?: unknown): string;
    _wvBmpSetTab(win: WvFtWin, tab: string, node?: unknown): void;
    _wvBmpTreeOf(win: WvFtWin, node: unknown): WvFtTree | null;
    _wvBmpScrollSync(win: WvFtWin): void;
    _wvGfTreesOf(win: WvFtWin): WvFtTree[];
    _wvGfIsPaneTree(cv: WvFtTree): boolean;
    _wvSfReload?(cv: WvFtTree, run: (t: WvFtTree) => Promise<void>): Promise<void>;
    _wvGfOwnSelect?(cv: WvFtTree): { t: number } | null;
    _wvGfReleaseSelect?(cv: WvFtTree, own?: { t: number } | null): void;
    _wvGfReleaseSelectWait?(cv: WvFtTree, own: { t: number } | null | undefined, why: string): Promise<void>;
    _wvHidIsHidden?(o: unknown, win: WvFtWin): boolean;
    _wvCfTreeLibs(): number[];
    _wvCfClassify(o: unknown): { kind: string; libraryID?: number } | null;
    _wvFtDown?: boolean;
    _wvDestroyed?: boolean;
    _wvFtRevive(): void;
    _wvFtObsID?: string | null;
    _wvFtBadgePending?: boolean;
    _wvFtHadFeeds?: boolean;
    _wvFtConnDepth?: number;
    _wvFtOn(): boolean;
    _wvFtWant(win: WvFtWin, cv?: WvFtTree | null): WvFtKey;
    _wvFtLibsShown(win: WvFtWin): boolean;
    _wvFtTrees(win: WvFtWin): WvFtTree[];
    _wvFtSync(win: WvFtWin, opts?: { skip?: WvFtTree | null }): Promise<void>;
    _wvFtPending(win: WvFtWin): Promise<void> | null;
    _wvFtSyncNow(win: WvFtWin): Promise<void>;
    _wvFtSyncRun(win: WvFtWin): Promise<void>;
    _wvFtReload(cv: WvFtTree, win: WvFtWin, want: WvFtKey): Promise<void>;
    _wvFtRemember(cv: WvFtTree): void;
    _wvFtDecorate(win: WvFtWin): void;
    _wvFtEnsureTab(cv: WvFtTree | null, tab: string, opts?: { skip?: WvFtTree | null }): Promise<void>;
    _wvFtConnWire(): void;
    _wvFtConnShowTarget(session: unknown, targetID: unknown): Promise<void>;
    _wvFtIsFeedLib(libraryID: unknown): boolean;
    _wvFtTabForRowID(rowID: unknown): string;
    _wvFtBadgeAll(): void;
}

const FT_PREF = "leftTabFeeds";
const FT_EMPTY_CLS = "wv-ft-empty";
const COLL_PANE = "zotero-collections-pane";

/** Per tree: the rule its rows were last built under. */
const WV_FT_KEY: WeakMap<object, WvFtKey> = new WeakMap();
// _wvFtBeforeSelectID: the bound on its wait for the select event of the switch's release, and
// how often the bound (not the event) ended the wait -- 0 in a healthy run (the suite reads it).
const WV_FT_SEL_WAIT_MS = 15000;
const wvFtSelWait = { waits: 0, bound: 0 };

/** The view that owns collections tree `cv` -- its collection select and its items view: the
 *  library view (one per library tab on zotero#6035), else the window's ZoteroPane (Zotero 9/10). */
interface WvFtItemsView { waitForLoad?(): Promise<unknown> }
interface WvFtViewOwner { collectionsView?: unknown; itemsView?: WvFtItemsView | null; onCollectionSelected?(): Promise<unknown> }
export function ftViewOwnerOf(win: object, cv: object): WvFtViewOwner | null {
    try {
        for (const lv of wvLibraryViews(win as WvFtWin) as WvFtViewOwner[]) {
            if (lv && lv.collectionsView === cv) return lv;
        }
        const zp = (win as unknown as { ZoteroPane?: WvFtViewOwner }).ZoteroPane;
        return zp && zp.collectionsView === cv ? zp : null;
    }
    catch (e) { return null; }
}
/** Per tree: its last row in each tab (a row id). Question 1 of the note: each library view
 *  remembers its own. */
const WV_FT_ROWS: WeakMap<object, { coll?: string; feeds?: string }> = new WeakMap();
/** Per tree: the rule the tree layer answers now (set synchronously at each change, read by
 *  `_wvFtExcludes` for every object of every refresh). Per tree since 1.3.0-lefttabs.5 (each
 *  library view its own tab). */
const WV_FT_RULE: WeakMap<object, WvFtKey> = new WeakMap();
/** Per tree: its tab while its view's Bookmarks tab hides it (its rows stay as they were: a
 *  switch to Bookmarks moves no selection). */
const WV_FT_TREE_TAB: WeakMap<object, "coll" | "feeds"> = new WeakMap();
/** The wrap layer on Zotero's connector save session (`_wvFtConnWire`). */
const FT_CONN_LAYER = "feedstab:conn";
/** The longest a connector save waits for the tab switch before Zotero's update goes on
 *  (`_wvFtConnShowTarget`; a rebuild normally takes well under a second). */
const FT_CONN_WAIT_MS = 3000;
/** Per window: the sync in flight (syncs run one after the other). */
const WV_FT_JOB: WeakMap<object, Promise<void>> = new WeakMap();
/** Per window: a tree Zotero rebuilds itself (a feed add: its notify reloads), marked only. */
const WV_FT_SKIP: WeakMap<object, WvFtTree> = new WeakMap();
/** The windows whose sync runs now (`_wvFtSyncNow`): every select in its rebuilds -- Zotero's
 *  refresh putting the row it had back, `_wvFtReload`'s candidates -- is the switch's own, never a
 *  jump (`_wvFtBeforeSelectID`). Syncs of one window run one after the other (WV_FT_JOB). */
const WV_FT_IN_SYNC: WeakSet<object> = new WeakSet();

/** The trees whose rows are being rebuilt now, up to the row the rebuild selects (`_wvFtReload`):
 *  what the user presses there is a row on its way out. */
const WV_FT_BUILDING: WeakSet<object> = new WeakSet();
/** Per tree: the target of the connector save under way that the user's own press replaced
 *  (`_wvFtConnShowTarget`): the select of that id Zotero's update makes next is left out. */
const WV_FT_CONN_KEEP: WeakMap<object, string> = new WeakMap();

const live = (): WvFtHost | null => wvLivePlugin();

/** `cv`'s rows are not yet those its rule asks for, or its window's rebuild has not ended. */
function ftUnderWay(win: WvFtWin, cv: WvFtTree): boolean {
    const rule = WV_FT_RULE.get(cv);
    return WV_FT_IN_SYNC.has(win) || (rule !== undefined && rule !== (WV_FT_KEY.get(cv) || "off"));
}

/** The user's hand on `cv` from now on: `took()` is true once a row of its new rows was pressed
 *  (a twisty only opens a row) or a key was pressed in it (Shift, Ctrl, Alt, Meta alone are none).
 *  Zotero's tree selects at mousedown and mouseup on the row and at keydown
 *  (virtualized-table.jsx). `done()` always, at the end of the wait. */
function ftHandOn(cv: WvFtTree): { took(): boolean; done(): void } {
    const el = cv.domEl || null;
    let took = false;
    const on = (ev: Event) => {
        try {
            if (WV_FT_BUILDING.has(cv) || WV_FT_RULE.get(cv) !== WV_FT_KEY.get(cv)) return;
            if (ev.type === "keydown") {
                if (["Shift", "Control", "Alt", "Meta"].includes((ev as KeyboardEvent).key)) return;
            }
            else {
                const t = ev.target as Element | null;
                if (!t || !t.closest || !t.closest(".row") || t.closest(".twisty")) return;
            }
            took = true;
        } catch (e) { Zotero.debug("[Weavero] feeds tab: press not read: " + wvTabSessionErrText(e)); }
    };
    if (el) for (const n of ["mousedown", "keydown"]) el.addEventListener(n, on, true);
    return {
        took: () => took,
        done: () => {
            if (el) for (const n of ["mousedown", "keydown"]) {
                try { el.removeEventListener(n, on, true); } catch (e) {}   // ignored: the tree's window closed, its listeners went with it
            }
        },
    };
}

/** The library view a connector save session holds: its own view (Zotero 11 `_getView`), else
 *  its pane, else the active pane (Zotero 9/10 sessions may have neither method). */
function ftSessionView(s: WvFtSession | null): WvFtViewLike | null {
    const tries: Array<() => WvFtViewLike | null | undefined> = [
        () => (s && typeof s._getView === "function" ? s._getView() : null),
        () => (s && typeof s._getPane === "function" ? s._getPane() : null),
        () => Zotero.getActiveZoteroPane(),
    ];
    for (const f of tries) {
        try { const v = f(); if (v && v.collectionsView) return v; } catch (e) {}
    }
    return null;
}

/** The items list of `view` on the collection row now selected, loaded: Zotero's own sequence
 *  (libraryView.js restoreState, "Let any queued collection selection finish"): its serial
 *  `onCollectionSelected` (Zotero 11 libraryView, Zotero 9/10 ZoteroPane) -- after the one in
 *  flight, or doing its work when the select event is still to come -- then the items list's
 *  `waitForLoad`. Its `waitForLoad` alone is not enough: setCollectionTreeRows names the new row
 *  before it makes the new load promise (collectionViewItemTree.jsx 303 vs 334, an await
 *  between), and in that window `waitForLoad` hands back the last load's, resolved. */
export async function ftItemsSettled(view: WvFtViewOwner): Promise<void> {
    try { if (typeof view.onCollectionSelected === "function") await view.onCollectionSelected(); } catch (e) {}
    try { const iv = view.itemsView; if (iv && typeof iv.waitForLoad === "function") await iv.waitForLoad(); } catch (e) {}
}

/** Zotero has a feed (a throw reads "yes": a rebuild is never skipped on a doubt). */
function ftHaveFeeds(): boolean {
    try { return Zotero.Feeds.haveFeeds(); } catch (e) { return true; }
}

const FT_BADGE_CLS = "wv-ft-badge";
const FT_DOT_CLS = "wv-ft-errdot";
const FT_STYLE_ID = "wv-ft-style";
/** The view switch's [Feeds] buttons: the strip's (left-tabs.ts). */
const FT_BTNS = ".wv-lt-strip > .wv-lt-tab-feeds";

// The Feeds view's own rules, the same in every layout (moved from left-tabs.ts LT_CSS at the merge
// into bmlayouts, 2026-12-05). Keyed on the column's mode, its id by prefix (Zotero 11 suffixes it).
// - No feed: "No feeds yet" in the tree's place (the tree is left whole: an empty one stops Zotero
//   at "Please restart Zotero").
// - The collections funnel acts on the collections: hidden (never moved), out-ranking its shown
//   rules (left-tabs.ts LT_CSS 2,1,1 !important; this 1,4,0 !important).
const FT_COL = '[id^="zotero-collections-pane"]';
const FT_FEEDS = FT_COL + '[data-wv-bmp-mode="feeds"]';
const FT_CSS = `
${FT_COL} > .wv-ft-empty { display: none; }
${FT_FEEDS}[data-wv-ft-empty="true"] > .wv-ft-empty { display: flex; flex: 1 1 auto; align-items: center; justify-content: center;
    padding: 12px; text-align: center; color: var(--fill-secondary); }
${FT_FEEDS}[data-wv-ft-empty="true"] > [id^="zotero-collections-tree-container"] { display: none !important; }
${FT_FEEDS} [id^="zotero-collections-toolbar"] > .wv-cf-tb-button:not(#wv-none) { display: none !important; }
`;

/** One mark child of the [Feeds] button: `text` null takes it out, a string puts it in with
 *  that text (the dot: ""). aria-hidden: the button's tooltip and name carry the meaning. */
function ftMark(doc: Document, btn: Element, cls: string, text: string | null) {
    let el = btn.querySelector(":scope > ." + cls);
    if (text === null) { if (el) el.remove(); return; }
    if (!el) {
        el = wvHtmlEl(doc, "span", cls, undefined, btn) as Element;
        el.setAttribute("aria-hidden", "true");
    }
    if (el.textContent !== text) el.textContent = text;
}

class _FeedsTabMixin {
    // ---- on / off ----

    /** On under Extras and its own setting, until the teardown. */
    _wvFtOn(this: WvFtHost): boolean {
        try { return !this._wvFtDown && !!this._wvPref(FT_PREF); } catch (e) { return false; }
    }

    /** The rule tree `cv` of `win` should be built under now: its own library view's tab (TRIAL,
     *  per library tab, 1.3.0-lefttabs.5). No tree given: the window's active one. */
    _wvFtWant(this: WvFtHost, win: WvFtWin, cv?: WvFtTree | null): WvFtKey {
        try {
            if (!win || win.closed || !this._wvFtOn()) return "off";
            const tree = cv || this._wvBmpTreeOf(win, null);
            const tab = this._wvLtTabOf(win, tree && tree.domEl ? tree.domEl : undefined);
            let t: "coll" | "feeds";
            if (tab === "feeds" || tab === "collections") {
                t = tab === "feeds" ? "feeds" : "coll";
                if (tree) WV_FT_TREE_TAB.set(tree, t);
            }
            else t = (tree && WV_FT_TREE_TAB.get(tree)) || "coll";
            if (t === "coll") return "coll";
            return Zotero.Feeds.haveFeeds() ? "feeds" : "none";
        } catch (e) { return "off"; }
    }

    /** Whether the hidden collections' `_includedInTree` layer (pane.ts _wvHidApply) leaves
     *  `object` out of tree `cv` of `win` for the Feeds tab's rule. Asked for every object of
     *  every refresh: the tree's rule is read from its cache. */
    _wvFtExcludes(this: WvFtHost, object: unknown, cv: unknown, win: WvFtWin): boolean {
        try {
            if (this._wvFtDown || !cv || typeof cv !== "object") return false;
            let k = WV_FT_RULE.get(cv);
            if (!k) { k = this._wvFtWant(win, cv as WvFtTree); WV_FT_RULE.set(cv, k); }
            if (k === "off" || k === "none") return false;
            const c = this._wvCfClassify(object);
            if (!c) return false;
            // Libraries leave the tree only while a feed exists. The cached rule lags ~200 ms behind the
            // last feed's removal (_wvFtBadgeAll's timer moves it to "none"), and a refresh in between
            // (group-fold.ts notify, "feed" "delete" -> _wvGfReloadKeep) built a tree with NO row:
            // getRow(focused) undefined, Zotero.crash() (2026-12-07). Guard: test/feeds-tab-last-feed.spec.js.
            if (k === "feeds") return c.kind === "library" && ftHaveFeeds();
            // The Collections tab: the feeds go, unless no library row would be left.
            return (c.kind === "feeds" || c.kind === "feed") && this._wvFtLibsShown(win);
        } catch (e) { return false; }
    }

    /** A library row is left in `win`'s tree (one the hidden collections do not hide; the
     *  collections funnel keeps one of its own: coll-funnel.ts _wvCfIsAnchor). */
    _wvFtLibsShown(this: WvFtHost, win: WvFtWin): boolean {
        try {
            for (const id of this._wvCfTreeLibs()) {
                const o = id === Zotero.Libraries.userLibraryID ? { libraryID: id } : Zotero.Groups.getByLibraryID(id);
                if (!o) continue;
                if (typeof this._wvHidIsHidden === "function" && this._wvHidIsHidden(o, win)) continue;
                return true;
            }
        } catch (e) { return true; }
        return false;
    }

    /** A library id names a feed. */
    _wvFtIsFeedLib(libraryID: unknown): boolean {
        try {
            const lib = typeof libraryID === "number" ? Zotero.Libraries.get(libraryID) : null;
            return !!lib && lib.libraryType === "feed";
        } catch (e) { return false; }
    }

    /** The tab a collections-tree row id belongs to: "feeds" for the Feeds row ("F1") and a
     *  feed ("L<feed library>"), else "collections". */
    _wvFtTabForRowID(this: WvFtHost, rowID: unknown): string {
        const id = typeof rowID === "string" ? rowID : typeof rowID === "number" ? String(rowID) : "";
        if (id === "F1") return "feeds";
        const m = /^L(\d+)$/.exec(id);
        if (m && this._wvFtIsFeedLib(parseInt(m[1], 10))) return "feeds";
        return "collections";
    }

    // ---- the trees ----

    /** `win`'s pane trees that carry the hidden collections' layer (the rule rides it). */
    _wvFtTrees(this: WvFtHost, win: WvFtWin): WvFtTree[] {
        const out: WvFtTree[] = [];
        try {
            for (const cv of this._wvGfTreesOf(win)) {
                if (!this._wvGfIsPaneTree(cv)) continue;
                if (!wvWrapLayers(cv, "_includedInTree").some((l) => l.layer === "wv-hid")) continue;
                out.push(cv);
            }
        } catch (e) {}
        return out;
    }

    /** `win`'s trees put under the rule its state asks for: the rule's cache set at once (a
     *  refresh starting now reads it), the trees rebuilt after the syncs before this one.
     *  `opts.skip`: a tree Zotero rebuilds itself, only marked. Called at every change of the
     *  window's tab (bookmarks-pane.ts _wvBmpApplyWin), of the setting (_wvBmpWire), of the
     *  feeds (the notifier), when a view's tree gets the layer (pane.ts _wvHidApply). */
    _wvFtSync(this: WvFtHost, win: WvFtWin, opts?: { skip?: WvFtTree | null }): Promise<void> {
        try {
            if (!win || win.closed) return Promise.resolve();
            for (const cv of this._wvFtTrees(win)) WV_FT_RULE.set(cv, this._wvFtWant(win, cv));
            if (opts && opts.skip) WV_FT_SKIP.set(win, opts.skip);
            const prev = WV_FT_JOB.get(win) ?? Promise.resolve();
            const job = prev.then(() => {
                const p = live() || (this._wvFtDown ? this : null);
                return p ? p._wvFtSyncNow(win) : undefined;
            }).catch((e: unknown) => { Zotero.debug("[Weavero] feeds tab: sync err: " + wvTabSessionErrText(e)); });
            WV_FT_JOB.set(win, job);
            return job;
        } catch (e) { return Promise.resolve(); }
    }

    /** `win`'s last queued rebuild (it may have settled), or null: group-fold.ts _wvGfReloadKeep
     *  lets it land before its own reload, and selects again when another one came meanwhile
     *  (both rebuild the tree and select a row of their own). */
    _wvFtPending(this: WvFtHost, win: WvFtWin): Promise<void> | null {
        try { return (win && WV_FT_JOB.get(win)) || null; } catch (e) { return null; }
    }

    async _wvFtSyncNow(this: WvFtHost, win: WvFtWin): Promise<void> {
        if (!win || win.closed) return;
        WV_FT_IN_SYNC.add(win);
        try { await this._wvFtSyncRun(win); }
        finally { WV_FT_IN_SYNC.delete(win); }
    }

    async _wvFtSyncRun(this: WvFtHost, win: WvFtWin): Promise<void> {
        const skip = WV_FT_SKIP.get(win) || null;
        WV_FT_SKIP.delete(win);
        const jobs: Promise<void>[] = [];
        for (const cv of this._wvFtTrees(win)) {
            // Each tree its own view's rule (TRIAL, per library tab, 1.3.0-lefttabs.5).
            const want = this._wvFtWant(win, cv);
            WV_FT_RULE.set(cv, want);
            const had = WV_FT_KEY.get(cv) || "off";
            if (had === want) continue;
            if (cv === skip) { this._wvFtRemember(cv); WV_FT_KEY.set(cv, want); continue; }
            // With no feed, "off", "coll" and "none" build the same rows (no Feeds row, no feed
            // to leave out): no rebuild, only the key. A rebuild there moved the tree for
            // nothing: its selectByID(..., true) scrolls to the selected row (collectionTree.jsx
            // selectLibrary -> ensureRowIsVisible -> windowed-list.js scrollToRow), so the
            // Collections tab came back from an empty Feeds tab at My Library, not where it was
            // scrolled (bmlT3, 2026-12-05: offset 0 for 1260, both Zoteros). Guard:
            // bm-layout-scroll.spec.js "Feeds (leftTabFeeds on, no feed)".
            if (had !== "feeds" && want !== "feeds" && !ftHaveFeeds()) { this._wvFtRemember(cv); WV_FT_KEY.set(cv, want); continue; }
            const run = (t: WvFtTree): Promise<void> => { const p = live() || this; return p._wvFtReload(t, win, want); };
            try { jobs.push(typeof this._wvSfReload === "function" && !this._wvFtDown ? this._wvSfReload(cv, run) : run(cv)); } catch (e) {}
        }
        await Promise.all(jobs);
        try { this._wvFtDecorate(win); } catch (e) {}
        // A tree rebuilt while its view hid it (the Bookmarks tab, "No feeds yet") is laid out
        // again at its view's show: its body back on its windowed list's offset then
        // (bookmarks-pane.ts _wvBmpScrollSync; MJT 2026-12-05, the blank tree).
        if (jobs.length) { try { const p = live() || this; p._wvBmpScrollSync(win); } catch (e) {} }
    }

    /** `cv`'s focused row remembered for its tab (a feed or the Feeds row: Feeds; anything
     *  else: Collections). */
    _wvFtRemember(this: WvFtHost, cv: WvFtTree) {
        try {
            const r = cv.getRow(cv.selection.focused);
            if (!r || r === cv._hiddenFocusedRow || !r.id) return;
            let mem = WV_FT_ROWS.get(cv);
            if (!mem) { mem = {}; WV_FT_ROWS.set(cv, mem); }
            if (this._wvFtTabForRowID(r.id) === "feeds") mem.feeds = r.id;
            else mem.coll = r.id;
        } catch (e) {}
    }

    /** One tree rebuilt under `want`, then a row selected: the tab's remembered row, the row
     *  that was selected (still there when the rule went off), the Feeds row or My Library,
     *  else the first library row. Never Zotero's selectLibrary on a row that is not there: the
     *  collections funnel takes a miss there for a navigation (group-fold.ts). */
    async _wvFtReload(this: WvFtHost, cv: WvFtTree, _win: WvFtWin, want: WvFtKey): Promise<void> {
        // A reload of Weavero's that releases the select events at its end: registered with the
        // fold's hold while it runs, and released through it (group-fold.ts WV_GF_ZOP), as
        // _wvGfReloadKeep and coll-funnel.ts _wvCfReloadKeep are. Released directly, inside a
        // setFilter / notify of Zotero's own on the tree, it left Zotero's release a no-op (no
        // select event, its wait held until the tree's next one), and with no token of its own a
        // release owed to an earlier reload was paid in the middle of this rebuild (review of the
        // dev.124 merge, 2026-12-06: bmlayouts' Feeds tab came after gatefix123). Always the
        // owner, as _wvGfReloadKeep: a reload that left the release to another one left the
        // events held (97724f8c). The disable path (_wvFtDown) releases at once: a held release
        // is given by a Weavero timer that dies with the plugin's scope (pane.ts _wvHidTeardown, N3).
        const down = !!(this._wvFtDown || this._wvDestroyed);
        const own = !down && typeof this._wvGfOwnSelect === "function" ? this._wvGfOwnSelect(cv) : null;
        try { cv.selection.selectEventsSuppressed = true; } catch (e) {}
        try {
            this._wvFtRemember(cv);
            const fr = cv.getRow(cv.selection.focused);
            const cur = fr && fr !== cv._hiddenFocusedRow ? fr.id : null;
            const mem = WV_FT_ROWS.get(cv) || {};
            WV_FT_BUILDING.add(cv);
            WV_FT_KEY.set(cv, want);
            await cv.refresh();
            // TRIAL (feeds tab, 1.3.0-lefttabs.4): the Feeds row forced open in the Feeds tab
            // (the note's L13: a closed one leaves the tab one row). Zotero saves the open state.
            if (want === "feeds") {
                const i = cv._rowMap["F1"];
                if (typeof i === "number" && !cv.isContainerOpen(i)) { try { await cv.toggleOpenState(i); } catch (e) {} }
            }
            const cands: Array<string | null | undefined> = want === "feeds" ? [mem.feeds, cur, "F1"]
                : want === "coll" ? [mem.coll, cur, "L" + Zotero.Libraries.userLibraryID]
                : [cur];
            let ok = false;
            for (const id of cands) {
                if (!id) continue;
                if ((id[0] === "L" || id === "F1") && cv._rowMap[id] === undefined) continue;
                try { ok = !!(await cv.selectByID(id, true)); } catch (e) { ok = false; }
                if (ok) break;
            }
            if (!ok) {
                for (let i = 0; i < cv.rowCount; i++) {
                    const r = cv.getRow(i);
                    if (r && r !== cv._hiddenFocusedRow && typeof r.isLibrary === "function" && r.isLibrary(true)) { cv.selection.select(i); ok = true; break; }
                }
            }
            if (cv.tree) cv.tree.invalidate();
        }
        catch (e) { Zotero.debug("[Weavero] feeds tab: reload err: " + wvTabSessionErrText(e)); }
        finally { WV_FT_BUILDING.delete(cv); }
        // Released, then the select it fires waited for (group-fold.ts _wvGfReleaseSelectWait): the
        // items view's load of the row selected here ends before this reload does. Until 2026-12-07
        // it returned with that load in flight; the feed it showed, erased at once, crashed Zotero.
        try {
            if (!down && typeof this._wvGfReleaseSelectWait === "function") await this._wvGfReleaseSelectWait(cv, own, "Feeds tab reload");
            else if (!down && typeof this._wvGfReleaseSelect === "function") this._wvGfReleaseSelect(cv, own);
            else cv.selection.selectEventsSuppressed = false;
        } catch (e) {}
    }

    /** A user jump to a row of `tab` ("feeds" or "collections") in tree `cv`: the library view
     *  that holds `cv` switched to that tab first (TRIAL, per library tab, 1.3.0-lefttabs.5:
     *  until lefttabs.4 the whole window), its tree rebuilt before the jump selects. Nothing
     *  when the option is off or the view is on that tab. */
    async _wvFtEnsureTab(this: WvFtHost, cv: WvFtTree | null, tab: string, opts?: { skip?: WvFtTree | null }): Promise<void> {
        try {
            const node = cv && cv.domEl ? cv.domEl : null;
            const win: WvFtWin | null = node ? winOf(node) : null;
            if (!cv || !node || !win || win.closed || !this._wvFtOn()) return;
            const want = tab === "feeds" ? "feeds" : "collections";
            const cur = this._wvLtTabOf(win, node);
            if (cur === want) return;
            if (opts && opts.skip) WV_FT_SKIP.set(win, opts.skip);
            // On the Bookmarks tab the view stays there, as before the Feeds tab: only its hidden
            // tree takes the rule the jump needs (TRIAL, 1.3.0-lefttabs.4).
            if (cur === "bookmarks") {
                const t = want === "feeds" ? "feeds" : "coll";
                if (WV_FT_TREE_TAB.get(cv) === t) return;
                WV_FT_TREE_TAB.set(cv, t);
            }
            else this._wvBmpSetTab(win, want, node);
            await this._wvFtSync(win);
        } catch (e) { Zotero.debug("[Weavero] feeds tab: ensure err: " + wvTabSessionErrText(e)); }
    }

    /** group-fold.ts's selectItems layer, before Zotero's: the items' library decides the tab
     *  (a feed's items: Feeds; a library's: Collections) of the view that holds `cv`. Nothing
     *  during a browser-connector save: saveSession.js `update` ends with
     *  `view.selectItems([item.id])` (libraryView.js selectItems -> collectionsView.selectItems),
     *  and `_wvFtConnShowTarget` has put the session's view on the target's tab before the
     *  update started (MJT 2026-12-07). */
    async _wvFtBeforeSelectItems(this: WvFtHost, cv: WvFtTree, itemIDs: unknown): Promise<void> {
        try {
            if (!this._wvFtOn() || !Array.isArray(itemIDs) || !itemIDs.length) return;
            if ((this._wvFtConnDepth || 0) > 0) return;
            const items = Zotero.Items.get(itemIDs.filter((x) => typeof x === "number") as number[]);
            if (!items || !items.length) return;
            await this._wvFtEnsureTab(cv, this._wvFtIsFeedLib(items[0].libraryID) ? "feeds" : "collections");
        } catch (e) {}
    }

    /** group-fold.ts's selectByID layer, before Zotero's: a row the tree's current rule leaves out
     *  -- a library-side row on the Feeds tab, the Feeds row or a feed on the Collections tab (where
     *  `_wvFtExcludes` leaves them out: only while a library row is shown) -- selected by ANYONE
     *  (Zotero, another plugin, a spec, Weavero) switches the view to the tab that shows it first,
     *  as the jumps above do (MJT 2026-12-06, "Selecting a hidden row switches tab"). Until
     *  feedsel a plain `selectByID("L1")` on the Feeds tab never reached My Library: the
     *  merge-tier cascade of devline 347a5769, "fixture: the row L1 selected: expected 'L2'".
     *  Not during the window's own sync (its rebuild's selects, WV_FT_IN_SYNC: a switch back
     *  there would undo the switch and wait on itself), nor during a browser-connector save
     *  (saveSession.js update selects its target by id: Zotero's follow-up, not the user's jump).
     *  Zotero's bare selectLibrary is left alone: the fallbacks probe with it. Guard:
     *  test/feeds-tab-select.spec.js.
     *  Answers true when the select must be left out: the switch takes up to seconds (the items
     *  view's load), and what the user chose meanwhile -- a row pressed, a key in the tree, another
     *  tab -- is newer than the jump (feedsave142, 2026-12-25: the jump of a connector save's
     *  getSaveTarget took the row back from under the hand, 62 to 2325 ms after the save). */
    async _wvFtBeforeSelectID(this: WvFtHost, cv: WvFtTree, rowID: unknown): Promise<boolean> {
        let hand: { took(): boolean; done(): void } | null = null;
        try {
            if (!this._wvFtOn() || !cv || typeof rowID !== "string" || !rowID) return false;
            if ((this._wvFtConnDepth || 0) > 0) {
                if (WV_FT_CONN_KEEP.get(cv) !== rowID) return false;
                WV_FT_CONN_KEEP.delete(cv);
                return true;
            }
            const node = cv.domEl;
            const win: WvFtWin | null = node ? winOf(node) : null;
            if (!win || win.closed || WV_FT_IN_SYNC.has(win)) return false;
            const k = WV_FT_RULE.get(cv) || this._wvFtWant(win, cv);
            const t = this._wvFtTabForRowID(rowID);
            const hidden = k === "feeds" ? t === "collections"
                : k === "coll" ? t === "feeds" && this._wvFtLibsShown(win)
                : false;
            if (!hidden) return false;
            hand = ftHandOn(cv);
            const other = () => { const now = this._wvLtTabOf(win, node); return now !== t && now !== "bookmarks"; };
            // Zotero's selectByID returns once the items view shows the row: selectWait awaits the
            // tree's 'select', which libraryTree.js _onSelectionChange runs after onSelectionChange
            // (the items view's load). The switch's rebuild (_wvFtReload) selects the row with the
            // events suppressed and releases them without waiting, so the selectWait that follows
            // found the row already selected and returned at once -- the caller read the previous
            // row's items view (feedsel cause A, 2026-12-06: feeds.spec.js feeds-3 and "Why
            // relevant", Zotero 11 and 10). So wait here for the release's own 'select', armed
            // before the switch.
            // It always comes when the switch rebuilt the tree (WV_FT_KEY changed): the rebuild
            // set selectEventsSuppressed to true, and its release flips it back, which fires the
            // selection change whatever the row -- the same row included (virtualized-table.jsx
            // `set selectEventsSuppressed` -> _updateTree -> onSelectionChange, main and 10.0.10).
            // A release the fold holds (group-fold.ts WV_GF_ZOP) comes when Zotero's own operation
            // ends, at most GF_ZOP_HOLD_MS later. No rebuild (the view already on that tab, a
            // Bookmarks-tab tree already on that rule): no wait. The bound is only a safety net;
            // wvFtSelWait.bound counts the waits it ended (guard: feeds-tab-select.spec.js).
            const before = WV_FT_KEY.get(cv);
            const sel = typeof cv.waitForSelect === "function" ? cv.waitForSelect() : null;
            await this._wvFtEnsureTab(cv, t);
            if (sel === null || WV_FT_KEY.get(cv) === before) return hand.took() || other();
            wvFtSelWait.waits++;
            // Then the view's collection select and its items view's load, as Zotero does after a
            // selection it did not await (libraryView.js 1127-1129, 11 and 10.0.10's zoteroPane.js:
            // `await this.onCollectionSelected(); await this.itemsView.waitForLoad();`). The select
            // event alone is not enough, nor waitForLoad() after it: at that event the items view
            // already named My Library (L1) with 0 rows while waitForLoad() was settled
            // (feedsel probe 2026-12-06, Zotero 11) -- setCollectionTreeRows sets the rows, awaits
            // setId, and only then opens the new load (collectionViewItemTree.jsx 303-334,
            // itemTree.jsx 1193). onCollectionSelected is Zotero.serial: the call queues behind a
            // select still being shown, and returns at once when none is ("hasn't changed").
            // With both waits, the row's items are there at the end of the call (guard green on 11
            // and 10.0.10). One bound for all three waits.
            const end = Date.now() + WV_FT_SEL_WAIT_MS;
            let bound = false;
            const upTo = (p: Promise<unknown>) => Promise.race([p.then(() => true, () => true),
                wvSleep(Math.max(0, end - Date.now())).then(() => false)]);
            if (!(await upTo(sel))) bound = true;
            else {
                const own = ftViewOwnerOf(win, cv);
                const iv = own ? own.itemsView || null : null;
                if (own && typeof own.onCollectionSelected === "function" && !(await upTo(own.onCollectionSelected()))) bound = true;
                if (!bound && iv && typeof iv.waitForLoad === "function" && !(await upTo(iv.waitForLoad()))) bound = true;
            }
            if (bound) {
                wvFtSelWait.bound++;
                Zotero.debug("[Weavero] feeds tab: no select event or items-view load within " + WV_FT_SEL_WAIT_MS + " ms after the switch to " + t);
            }
            return hand.took() || other();
        } catch (e) { return false; }
        finally { if (hand) hand.done(); }
    }

    /** How many selects _wvFtBeforeSelectID waited for after a switch, and how many of those
     *  waits its bound ended instead of the select event and the items view's load (the
     *  suite's check: always 0). */
    _wvFtSelWaitStats(this: WvFtHost): { waits: number; bound: number } {
        return { waits: wvFtSelWait.waits, bound: wvFtSelWait.bound };
    }

    /** group-fold.ts's selectCollection / selectSearch layers, before Zotero's: the Collections
     *  tab. */
    async _wvFtBeforeNav(this: WvFtHost, cv: WvFtTree): Promise<void> {
        try {
            if (!this._wvFtOn()) return;
            await this._wvFtEnsureTab(cv, "collections");
        } catch (e) {}
    }

    // ---- what the column shows ----

    /** `win`'s Feeds-tab marks: the empty state (no feed) and the [Feeds] buttons' count and
     *  error dot. */
    _wvFtDecorate(this: WvFtHost, win: WvFtWin) {
        try {
            if (!win || win.closed) return;
            const doc = win.document;
            const on = this._wvFtOn();
            if (on) wvInjectStyle(doc, FT_STYLE_ID, FT_CSS);
            else wvRemoveStyle(doc, FT_STYLE_ID);
            let unread = 0, failing = 0;
            if (on) {
                try { unread = Zotero.Feeds.totalUnreadCount() || 0; } catch (e) {}
                try { failing = Zotero.Feeds.getAll().filter((f) => !!f.lastCheckError).length; } catch (e) {}
            }
            for (const colPane of wvViewEls(doc, COLL_PANE) as Element[]) {
                // The empty state: "No feeds yet", the tree hidden by the sheet (FT_CSS).
                let box = colPane.querySelector(":scope > ." + FT_EMPTY_CLS);
                if (on) {
                    if (!box) {
                        const tb = colPane.querySelector(":scope > [id^='zotero-collections-tree-container']");
                        if (tb) {
                            const sfx = String(colPane.id || "").slice(COLL_PANE.length);
                            box = wvHtmlEl(doc, "div", FT_EMPTY_CLS, wvStr("weavero-lt-feeds-empty", null, null));
                            (box as Element).id = "wv-ft-empty" + sfx;
                            colPane.insertBefore(box as Element, tb);
                        }
                    }
                }
                else if (box) { box.remove(); box = null; }
                // Empty for this view's own rule (TRIAL, per library tab, 1.3.0-lefttabs.5).
                const empty = on && this._wvFtWant(win, this._wvBmpTreeOf(win, colPane)) === "none";
                const flag = empty ? "true" : "false";
                // "No feeds yet" gone: the tree it hid shown again where it was scrolled
                // (bookmarks-pane.ts _wvBmpScrollSync).
                if (colPane.getAttribute("data-wv-ft-empty") === "true" && (!on || flag !== "true")) { try { this._wvBmpScrollSync(win); } catch (e) {} }
                if (on && colPane.getAttribute("data-wv-ft-empty") !== flag) colPane.setAttribute("data-wv-ft-empty", flag);
                if (!on && colPane.hasAttribute("data-wv-ft-empty")) colPane.removeAttribute("data-wv-ft-empty");
                // The [Feeds] button: the unread count and the error dot, real children of the
                // button (TRIAL, 1.3.0-lefttabs.5: lefttabs.4's ::after / ::before on the XUL
                // button were never seen to paint), aria-hidden: the button's tooltip and its
                // name say it. The attributes stay as the state, for the specs.
                for (const b of Array.from(colPane.querySelectorAll(FT_BTNS))) {
                    const n = unread > 0 ? String(unread > 999 ? "999+" : unread) : "";
                    if ((b.getAttribute("data-wv-ft-unread") || "") !== n) {
                        if (n) b.setAttribute("data-wv-ft-unread", n);
                        else b.removeAttribute("data-wv-ft-unread");
                    }
                    if (b.hasAttribute("data-wv-ft-error") !== failing > 0) {
                        if (failing > 0) b.setAttribute("data-wv-ft-error", "true");
                        else b.removeAttribute("data-wv-ft-error");
                    }
                    // No count pill, no dot (MJT 2026-12-06, the header redesign, Q3 "Error icon
                    // only"): the count is in the tooltip, and `data-wv-ft-error` turns the tab's
                    // icon into Zotero's feed-error icon (left-tabs.ts LT_CSS). An older build's
                    // marks are taken off.
                    ftMark(doc, b, FT_BADGE_CLS, null);
                    ftMark(doc, b, FT_DOT_CLS, null);
                    const lines = [Zotero.getString("pane.collections.feedLibraries")];
                    if (unread > 0) lines.push(wvStr("weavero-lt-feeds-unread", { count: unread }, null));
                    if (failing > 0) lines.push(wvStr("weavero-lt-feeds-error", { count: failing }, null));
                    const tip = lines.join("\n");
                    if (b.getAttribute("tooltiptext") !== tip) b.setAttribute("tooltiptext", tip);
                }
            }
        } catch (e) { Zotero.debug("[Weavero] feeds tab: decorate err: " + wvTabSessionErrText(e)); }
    }

    /** Every window's marks once for a burst of notifications; a window whose feeds came or
     *  went (the first one added, the last one removed) synced too. */
    _wvFtBadgeAll(this: WvFtHost) {
        if (this._wvFtBadgePending) return;
        this._wvFtBadgePending = true;
        wvTimeout(() => {
            const p = live();
            if (!p) return;
            p._wvFtBadgePending = false;
            let have = false;
            try { have = Zotero.Feeds.haveFeeds(); } catch (e) {}
            const changed = have !== p._wvFtHadFeeds;
            p._wvFtHadFeeds = have;
            for (const w of wvMainWins() as WvFtWin[]) {
                try {
                    if (changed) void p._wvFtSync(w);
                    else p._wvFtDecorate(w);
                } catch (e) {}
            }
        }, 200);
    }

    // ---- watches, teardown ----

    /** The 'feed' notifier (unread counts, a feed added, removed or refreshed), once per
     *  instance; given back in _wvFtTeardown. From bookmarks-pane.ts _wvBmpWatch. */
    _wvFtWatch(this: WvFtHost) {
        this._wvFtRevive();
        this._wvFtConnWire();
        if (this._wvFtObsID) return;
        try { this._wvFtHadFeeds = Zotero.Feeds.haveFeeds(); } catch (e) {}
        try {
            this._wvFtObsID = Zotero.Notifier.registerObserver({
                notify: () => {
                    try { const p = live(); if (p && p._wvFtOn()) p._wvFtBadgeAll(); } catch (e) {}
                },
            }, ["feed"], "wvFeedsTab");
        } catch (e) { this._wvFtObsID = null; }
    }

    /** A teardown is not for life: wiring again on the same instance (bookmarks-pane.ts
     *  `_wvBmpWire`, first; `_wvFtWatch`) takes `_wvFtDown` back, so the Feeds tab follows its
     *  setting again -- unless the instance is destroyed (destroy() raises `_wvDestroyed` before
     *  its `_wvBmpTeardown`, index.ts). Until 2026-12-05 nothing set it back: after a spec's
     *  `_wvBmpTeardown()` + `_wvBmpWire()` the strip had no [Feeds] for the rest of the run
     *  (~15 feeds-tab.spec.js failures, "the [Feeds] button: null"). Guard: feeds-tab.spec.js
     *  "a teardown, then wiring again". */
    _wvFtRevive(this: WvFtHost) {
        if (!this._wvDestroyed) this._wvFtDown = false;
    }

    /** A browser-connector save shows its target (MJT 2026-12-07; TRIAL 1.3.0-lefttabs.5 to
     *  1.3.0-citetab.4: never switched): a layer on Zotero's
     *  `Zotero.Server.Connector.SaveSession.prototype.update` puts the session's view on the
     *  target's tab first (`_wvFtConnShowTarget`), then counts the update under way
     *  (`_wvFtConnDepth`), during which `_wvFtBeforeSelectItems` does nothing. Every save
     *  endpoint (saveItems, saveSnapshot, import, saveStandaloneAttachment, updateSession) goes
     *  through the update (saveSession.js: `selectByID(targetID)` on the view's tree, then
     *  `view.selectItems([item.id])`); getSaveTarget's unawaited selectByID (server_connector.js)
     *  is left alone, the update's awaited one follows it. Stamped (`_wvWireTag`), given back in
     *  `_wvFtTeardown`. Absent class or method (another Zotero): nothing wrapped. */
    _wvFtConnWire(this: WvFtHost) {
        try {
            const S = Zotero.Server && Zotero.Server.Connector && Zotero.Server.Connector.SaveSession;
            const proto = S && S.prototype;
            if (!proto || typeof proto.update !== "function") return;
            wvWrap(proto, "update", FT_CONN_LAYER, this._wvWireTag(), (orig: (...a: unknown[]) => unknown) => async function (this: unknown, ...args: unknown[]) {
                const p = live();
                if (p) p._wvFtConnDepth = (p._wvFtConnDepth || 0) + 1;
                try {
                    if (p) await p._wvFtConnShowTarget(this, args[0]);
                    return await orig.apply(this, args);
                }
                finally { if (p) p._wvFtConnDepth = Math.max(0, (p._wvFtConnDepth || 0) - 1); }
            });
        } catch (e) { Zotero.debug("[Weavero] feeds tab: connector wrap err: " + wvTabSessionErrText(e)); }
    }

    /** Before Zotero's `SaveSession.update(targetID)`: the library view the save session holds is
     *  put on the tab that has the target's row, so Zotero's own awaited `selectByID(targetID)` and
     *  its `selectItems` of a single saved item (saveSession.js update) find their rows.
     *  MJT 2026-12-07, "Switch to Collections (Recommended)": a browser-Connector save on the Feeds
     *  tab shows the target as plain Zotero does. Until 1.3.0-citetab.4 the tab stayed (the 5 Dec
     *  trial's L7): the Feeds tab has no library row, both selections missed without a word, and MJT
     *  saved the same paper three times (2026-12-06 ~23:01, <tmp>/feeds-verdict.txt). The view is
     *  the session's (`_getView`, else its pane's, else the active pane's: Zotero 9/10 sessions may
     *  have neither), so another library tab or window is left alone (per library tab, 2026-12-05).
     *  The switch is raced against FT_CONN_WAIT_MS: a rebuild that never settles must never hold up
     *  a save. Guard: test/feeds-tab.spec.js "a connector save ...".
     *  The view may name the target's tab already while its rows are still the Feeds tab's: with a
     *  feed selected, getSaveTarget's unawaited jump to My Library (server_connector.js) has just
     *  switched it. That rebuild is waited for too, under the same cap: until 1.4.0-beta.2 the
     *  update went on at once, its select missed, and the save ended on the row the rebuild chose
     *  (feedsave142, 2026-12-25). A row the user presses during the wait stays: the update's own
     *  select of the target is then left out (`_wvFtBeforeSelectID`). */
    async _wvFtConnShowTarget(this: WvFtHost, session: unknown, targetID: unknown): Promise<void> {
        let timer: unknown = null;
        let hand: { took(): boolean; done(): void } | null = null;
        try {
            if (!this._wvFtOn() || typeof targetID !== "string" || !targetID) return;
            const s = session as WvFtSession | null;
            const view = ftSessionView(s);
            const cv = view ? view.collectionsView || null : null;
            if (!view || !cv || !cv.domEl) return;
            WV_FT_CONN_KEEP.delete(cv);
            const win: WvFtWin | null = winOf(cv.domEl);
            if (!win || win.closed) return;
            const tab = this._wvFtTabForRowID(targetID);
            const cur = this._wvLtTabOf(win, cv.domEl);
            // On the tab already, its tree under that tab's rule: nothing to do. (On the Bookmarks
            // tab _wvFtEnsureTab checks the hidden tree's rule itself.)
            if (cur === tab && !ftUnderWay(win, cv)) return;
            hand = ftHandOn(cv);
            const cap = new Promise<void>((res) => { timer = wvTimeout(() => { Zotero.debug("[Weavero] feeds tab: connector save -- tab switch past " + FT_CONN_WAIT_MS + " ms, the save goes on"); res(); }, FT_CONN_WAIT_MS); });
            // Then the items list loaded on the row the switch selected: Zotero's selectByID
            // returns at once for a row already selected (collectionTree.jsx selectWait), and
            // its selectItems then searched an items list still empty -- the one saved item was
            // never selected (2026-12-07, both Zoteros; a probe saw the list name My Library
            // with 0 rows, its rows ~500 ms later).
            const show = async () => {
                await this._wvFtEnsureTab(cv, tab);
                if (ftUnderWay(win, cv)) await this._wvFtPending(win);
                await ftItemsSettled(view);
            };
            await Promise.race([show(), cap]);
            if (hand.took()) WV_FT_CONN_KEEP.set(cv, targetID);
        }
        catch (e) { Zotero.debug("[Weavero] feeds tab: connector show-target err: " + wvTabSessionErrText(e)); }
        finally { if (hand) hand.done(); if (timer) { try { wvClearTimeout(timer); } catch (e) {} } }
    }

    /** destroy(): the rule off, every tree it filtered rebuilt, the marks and the empty state
     *  out, the observer and the connector layer off. From bookmarks-pane.ts _wvBmpTeardown,
     *  before the hidden collections' teardown takes the layer away. */
    _wvFtTeardown(this: WvFtHost) {
        try {
            this._wvFtDown = true;
            if (this._wvFtObsID) { try { Zotero.Notifier.unregisterObserver(this._wvFtObsID); } catch (e) {} }
            this._wvFtObsID = null;
            try {
                const S = Zotero.Server && Zotero.Server.Connector && Zotero.Server.Connector.SaveSession;
                if (S && S.prototype) wvUnwrap(S.prototype, "update", FT_CONN_LAYER);
            } catch (e) {}
            this._wvFtConnDepth = 0;
            for (const w of wvMainWins() as WvFtWin[]) {
                try {
                    for (const cv of this._wvFtTrees(w)) {
                        WV_FT_RULE.set(cv, "off");
                        const had = WV_FT_KEY.get(cv) || "off";
                        if (had !== "off") { const job = this._wvFtReload(cv, w, "off"); job.catch(() => {}); }
                    }
                    this._wvFtDecorate(w);
                    for (const el of Array.from(w.document.querySelectorAll("." + FT_EMPTY_CLS + ", ." + FT_BADGE_CLS + ", ." + FT_DOT_CLS))) el.remove();
                    for (const el of Array.from(w.document.querySelectorAll("[data-wv-ft-empty]"))) el.removeAttribute("data-wv-ft-empty");
                    wvRemoveStyle(w.document, FT_STYLE_ID);
                } catch (e) {}
            }
        } catch (e) { Zotero.debug("[Weavero] feeds tab: teardown err: " + wvTabSessionErrText(e)); }
    }
}

const _ftDescriptors = Object.getOwnPropertyDescriptors(_FeedsTabMixin.prototype);
delete (_ftDescriptors as { constructor?: unknown }).constructor;
export const feedsTabMethods = _ftDescriptors;
