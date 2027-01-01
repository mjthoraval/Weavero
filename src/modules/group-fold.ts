// Module: the "Group Libraries" line of the collections pane folds (MJT
// 2026-11-22: "Also add an icon in front of the Group Libraries lines to make
// it collapsible").
//
// His picks, and how each is met:
//   - Zotero's own twisty in front of the line: the line's row is a header
//     (collectionTree.jsx refresh, ref id "group-libraries-header", row id
//     "HG"), for which Zotero answers isContainerEmpty = true, so renderItem
//     drew a spacer. While the line folds, the hidden-collections wrapper of
//     isContainerEmpty (pane.ts `_wvHidWrapContainerEmpty`) answers false
//     there, and Zotero's renderItem draws its own twisty -- `getCSSIcon
//     ("twisty")`, `open` while shown, its animation (`_lastToggleOpenState
//     Index`), LTR and RTL by Zotero's CSS, `aria-expanded`. Zotero's twisties
//     carry no label or tooltip: neither does this one (no new string).
//   - A click on the twisty (its mouseup calls toggleOpenState, wrapped here)
//     or anywhere on the line (a press then a release on the line: the
//     tree's own listeners, keyed `grpfold:down` / `grpfold:up`) toggles.
//     The line stays unselectable and unfocusable; Left / Right on the rows
//     are Zotero's, unchanged.
//   - Folded, the group rows and everything under them leave `_rows`, as
//     Zotero's _closeContainer does for a container; the heading stays, with
//     the hidden-groups dot and its menu.
//   - A selection inside the groups when the line folds goes to My Library;
//     with My Library hidden (pane.ts hidden collections) the nearest
//     selectable row above the line, else the first one below it (Feeds). With
//     no selectable row outside the groups the line does not fold (no
//     twisty): the tree must keep a selection (requireSelection). Rows of a
//     multi-selection outside the groups stay selected.
//   - Remembered: `weavero.groupLibrariesCollapsed` (prefs-table.ts), a local
//     pref, as Zotero keeps its own open rows in ONE pref for every window
//     (`sourceList.persist`: read when a tree is built, written by any tree on
//     each toggle, the last writer's state for the next tree;
//     collectionTree.jsx constructor and _saveOpenStates). So each tree --
//     each main window, each library tab on Zotero 11 -- keeps its own fold
//     while it lives (a toggle in one window folds nothing elsewhere), and a
//     tree built later (a new window, a new library tab, a restart) takes the
//     last toggle. Only a toggle writes it (the twisty, the line, a drag
//     hovering the line); showing a selection (below) does not.
//   - The collections search: while it filters, Zotero shows every matching
//     group whatever the fold, and draws no twisty on the line (renderItem's
//     `hasChildMatchingFilter`, false for a header); the line folds back when
//     the search clears, unless the user selected a group meanwhile.
//   - A drag hovering the folded line for a second unfolds it, and folds it
//     back when the drag leaves the tree or drops: Zotero's own hover logic
//     (onDragOver -> toggleOpenState, closeContainersExpandedOnDrag), which
//     the line takes now that it is a container.
//   - A group added or removed by sync while folded: the tree's reload keeps
//     it folded (the heading comes or goes with the groups). Zotero's notify
//     reads the row of a deleted group, or of the library a collection or
//     search is added to or restored in, and THROWS when that row is not in
//     the tree (collectionTree.jsx notify / _addSortedRow; getLevel of an
//     undefined index), leaving the tree's select events suppressed: a group
//     deleted while its row is out is a reload here, an add / modify for a
//     library whose row is out is dropped (nothing of it is drawn). Also
//     Weavero's hidden groups and a hidden My Library (pane.ts).
//   - A group or one of its rows selected by other means (Go to Library, a
//     zotero://select link, selectByID / restoreSelection, Weavero's tabs and
//     sessions) unfolds the line first: selectLibrary, expandToCollection and
//     expandLibrary are where Zotero 10 and 11 resolve such a row
//     (selectByID, _expandToID, selectItems).
//   - Every pane tree of a window: a layer on the WINDOW's CollectionTree
//     class (`win.require("zotero/collectionTree")`, each main window its
//     own loader) lays the fold over every rebuild of a tree's rows -- its
//     `_refreshRowMap`, which every refresh calls, one that started before
//     the layer went on too -- from the first: no flash of the groups when a
//     window or a library tab opens after the plugin; it wires the tree there.
//     The table entry also adopts the trees already built. Zotero's other
//     trees (Select Items, Weavero's Collections and Libraries Manager) live
//     in other windows.
//   - Teardown (disable, reload, update): the class and tree layers come off,
//     the listeners go, the folded rows are put back synchronously (the rows
//     taken out, unless something changed meanwhile: then a reload, selection
//     kept by id) and the line gets Zotero's own state back (no twisty, no
//     aria-expanded, isOpen false), Zotero's members back in the virtualized
//     tree's props too (_wvGfSyncProps). Before the hidden collections' teardown
//     (index.ts destroy): its plain refresh would read the selection at the
//     folded indices otherwise.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guards: test/group-libraries-fold.spec.js, test/zz-group-fold-reload.spec.js
// (the hot install: the props, a refresh landing after the new instance wired),
// test/tree-erase-race.spec.js (a refresh that ends after a group or feed erase:
// the dead rows out before the draw, gfDropDeadRows).

import { wvLivePlugin } from "../lib/live";
import { wvWrap, wvUnwrap, wvWrapSettle } from "../lib/wrap";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvMainWins, wvLibraryViews } from "../lib/windows";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvDeadLibraryRows, type WvDeadRowsRow } from "../lib/dead-rows";
import { wvTreeClicksFollow, wvTreeClicksGive, type WvClickTree } from "../lib/tree-click-keep";

declare const Zotero: any;

/** One row of a collection tree, as gfDropDeadRows reads it (CollectionTreeRow). */
interface GfTreeRow { type?: string; level?: number; ref?: { libraryID?: number } | null }

/** Drops from `cv._rows`, in place (the array is the refresh's, other layers key on it), the
 *  rows of a group or feed no longer in Zotero.Libraries: a refresh that nothing awaited
 *  (session apply -> search-folders.ts _wvSfRestore -> _wvSfReload -> _wvGfReloadKeep ->
 *  cv.refresh(), _wvSfRefreshAll, the funnel's and this fold's reloads) read Zotero.Groups /
 *  Zotero.Feeds at its start, and an erase in its awaits (a sync leaving a group, a feed deleted)
 *  left that library's rows in what it assigns. Drawn, a row reads the erased library (library.js
 *  Proxy, "Library (N) has been disabled"), the refresh's catch calls
 *  ZoteroPane.displayErrorMessage() -> Zotero.crash(), and every later window says "Please restart
 *  Zotero" (probe f1403p4, linux-c, 2026-12-20). The rows are those Zotero's own notify drops for
 *  a deleted group or feed (lib/dead-rows.ts). No dead library (every refresh but that one): one
 *  pass over the rows' types, nothing changed. Guard: test/tree-erase-race.spec.js. */
function gfDropDeadRows(cv: { _rows?: GfTreeRow[] }): void {
    const rows = cv && cv._rows;
    if (!Array.isArray(rows) || !rows.length) return;
    let any = false;
    for (const r of rows) { if (r && (r.type === "group" || r.type === "feed")) { any = true; break; } }
    if (!any) return;
    const view: WvDeadRowsRow[] = rows.map((r) => {
        const type = (r && r.type) || "";
        let libraryID: number | null = null;
        // `libraryID` is one of the members the erased library's Proxy still answers.
        if (type === "group" || type === "feed") { try { const id = r.ref && r.ref.libraryID; libraryID = typeof id === "number" ? id : null; } catch (e) {} }
        return { type, level: (r && typeof r.level === "number") ? r.level : 0, libraryID };
    });
    const alive = (id: number): boolean => { try { return !!Zotero.Libraries.exists(id); } catch (e) { return true; } };
    const haveFeeds = (() => { try { return !!Zotero.Feeds.haveFeeds(); } catch (e) { return true; } })();
    const drop = wvDeadLibraryRows(view, alive, haveFeeds);
    if (!drop.length) return;
    for (let k = drop.length - 1; k >= 0; k--) rows.splice(drop[k], 1);
    Zotero.debug("[Weavero] group fold: " + drop.length + " row(s) of an erased library left out of the tree's rows before the draw");
}

const GF_LAYER = "grpfold";
const GF_HEADER = "HG";
const GF_PREF = "weavero.groupLibrariesCollapsed";
// "refresh": 1.2.1-grpfold.1 / .2's layer, taken off too. "selectItems", "selectCollection",
// "selectSearch", "selectTrash": the collections funnel's navigation layers, laid with these
// (coll-funnel.ts _wvCfNavEnter, _wvCfRevealFor; second review 2026-11-28).
// "_expandToID": the feed rows under a closed Feeds row (_wvGfOpenFeedsFor; Zotero 11 only, 10.0.9
// has no such member: 2026-12-07).
const GF_CLASS_MEMBERS = ["_refreshRowMap", "refresh", "selectLibrary", "expandToCollection", "expandLibrary", "notify",
    "selectItems", "selectCollection", "selectSearch", "selectTrash", "setFilter", "_expandToID", "selectByID"];
// Zotero's Feeds row (collectionTree.jsx refresh: `new CollectionTreeRow(this, 'feeds', ...)`, id "F1").
const GF_FEEDS_ROW = "F1";

/** The part of Zotero's CollectionTree that _wvGfOpenFeedsFor reads (2026-12-07). */
interface WvGfFeedsTree {
    _rowMap?: Record<string, number | undefined>;
    _rows?: unknown[];
    isContainerOpen(index: number): boolean;
    toggleOpenState(index: number): unknown;
    _includedInTree?(obj: unknown): boolean;
}

/** The live plugin's Feeds-row opener, as the class layers call it. */
interface WvGfFeedsOpener {
    _wvGfOpenFeedsFor?(cv: unknown, libraryID: unknown): Promise<void>;
}

/** A library as Zotero.Libraries.get answers it (a Feed is one, libraryType "feed"). */
interface WvGfLibrary {
    libraryID: number;
    libraryType?: string;
}

/** A caught error's text for the debug log: its message (duck-typed: an error from another global
 *  fails `instanceof Error`), else "?". */
function gfErrText(e: unknown): string {
    try {
        const m = e && typeof e === "object" ? (e as { message?: unknown }).message : e;
        return typeof m === "string" || typeof m === "number" ? String(m) : "?";
    } catch (x) { return "?"; }
}
// toggleOpenState is a class field: each tree's own property.
const GF_TREE_MEMBERS = ["toggleOpenState"];

interface WvGfState {
    /** This tree's fold, as the user left it. */
    collapsed: boolean;
    /** The rows the last fold took out, for a synchronous teardown. */
    stash: any[] | null;
    /** A notification arrived while folded: the stash may be stale. */
    dirty: boolean;
    /** An unfold in flight. */
    busy: Promise<boolean> | null;
    /** A primary press on the line (ms), for the click on release. */
    press: number;
    /** How the tree was first folded: at its first refresh (the class layer,
     *  never drawn open) or adopted once built. */
    born: string;
    /** Adopted before its first refresh had finished (Zotero 11 tells
     *  plugins of a window when its view has mounted, while the tree's first
     *  refresh still runs): that refresh is still the class layer's. */
    adopting: boolean;
    /** The `_rows` array the fold was last laid on: another one is a rebuild. */
    rows: any[] | null;
}

// Per tree, keyed by the tree (window-wiring.spec.js records expandos).
const WV_GF: WeakMap<any, WvGfState> = new WeakMap();

// _wvGfReloadKeep: the reloads running on a tree's selection now, each told of a row selected
// meanwhile, through one layer on that selection's select / toggleSelect while any runs.
const GF_KEEP_LAYER = "grpfold-keep";
const GF_KEEP_MEMBERS = ["select", "toggleSelect"];
const GF_SEL_WATCH: WeakMap<object, Set<() => void>> = new WeakMap();
// _wvGfReloadKeep: how many reloads run on a tree's selection now (the last one lets its select
// events through again), each with its start: one older than GF_ZOP_HOLD_MS counts as dead, else a
// reload that never ends left every later one "not the last", and the events held for good.
const GF_RELOADS: WeakMap<object, Set<WvGfZopOp>> = new WeakMap();
/** The select waits after a release (_wvGfReleaseSelectWait), counted for _wvGfSelWaitStats. */
const GF_SEL_WAIT = { waits: 0, capped: 0, maxMs: 0 };

// Zotero's own operations on a tree that release its select events at their end and wait
// for the event of that release, per tree: how many run, and a release of Weavero's held
// back meanwhile (_wvGfReleaseSelect). Zotero's setFilter and notify suppress the events
// (refresh() leaves them suppressed), work across awaits, then register `waitForSelect()`
// and set `selectEventsSuppressed = false` -- whose setter fires the select event only when
// the flag CHANGES (virtualized-table.jsx). A Weavero reload that had suppressed the events
// itself (the owner pattern of _wvGfReloadKeep, coll-funnel.ts _wvCfReloadKeep, pane.ts
// _wvHidRefreshWin) and released them inside that window -- its select event already
// emitted when Zotero registers its wait -- left Zotero's release a no-op: no event, and its
// promise waits for the tree's NEXT select event (a click, any later flip of the flag); a
// waiting notify holds the Notifier's trigger and whatever awaits it meanwhile. NOT the
// cause of gfB1 Z11's hang (2026-12-05, coll-funnel.spec.js "AND with the collections
// search", every later test on its "zqs"): the funnel's next reloads flipped the flag and
// would have ended such a wait; nothing in that run resumed (review of 3c774b32, B1). The
// spec's failure probe records what did block there.
// The hold is BOUNDED: an operation of Zotero's running for GF_ZOP_HOLD_MS or more counts as
// dead (one that never settles: a hang elsewhere, a setFilter whose own release was lost), and
// a release held for it is given at that bound. Unbounded, one hung promise kept every later
// Weavero reload's release held for good, and clicks on a collection reached the items list no
// more (review of 7fb5ea4e, 2026-12-05). The bound assumes (not measured) that a live setFilter /
// notify ends well within it; one that runs longer gets the release inside it, as before the hold.
const GF_ZOP_HOLD_MS = 10000;

/** The part of Zotero's CollectionTree the hold reads and writes. */
interface WvGfTree {
    selection: { selectEventsSuppressed: boolean };
}

/** One of Zotero's operations under way on a tree: when it started (ms). */
interface WvGfZopOp {
    t: number;
}

interface WvGfZop {
    /** Zotero's operations under way on the tree. */
    ops: Set<WvGfZopOp>;
    /** Weavero's reloads under way on the tree that release its select events at their end
     *  (_wvGfOwnSelect): a held release is theirs to give while one runs (gfZopPay). */
    own: Set<WvGfZopOp>;
    /** A release of Weavero's held back while they run. */
    owed: boolean;
    /** The bound's timer while a release is held (`wvTimeout`), else null. */
    timer: unknown;
}

const WV_GF_ZOP: WeakMap<WvGfTree, WvGfZop> = new WeakMap();

/** The tree's record, made on first use. */
function gfZopOf(cv: WvGfTree): WvGfZop {
    let z = WV_GF_ZOP.get(cv);
    if (!z) { z = { ops: new Set(), own: new Set(), owed: false, timer: null }; WV_GF_ZOP.set(cv, z); }
    return z;
}

/** The start of the newest token of `set` still inside the bound, -1 when none is. */
function gfZopNewestLive(set: Set<WvGfZopOp>, now: number): number {
    let newest = -1;
    for (const op of set) if (now - op.t < GF_ZOP_HOLD_MS && op.t > newest) newest = op.t;
    return newest;
}

/** The record dropped once nothing runs and nothing is owed; tokens past the bound pruned. */
function gfZopTidy(cv: WvGfTree, z: WvGfZop) {
    const now = Date.now();
    for (const op of z.own) if (now - op.t >= GF_ZOP_HOLD_MS) z.own.delete(op);
    if (z.ops.size || z.own.size || z.owed) return;
    wvClearTimeout(z.timer);
    z.timer = null;
    if (WV_GF_ZOP.get(cv) === z) WV_GF_ZOP.delete(cv);
}

/** Weavero's held-back release given: the events back on if they are still suppressed (Zotero's
 *  own release went first otherwise) -- unless another reload of Weavero's has started on the
 *  tree since: the suppression is then that reload's, mid-rebuild, and its own release is the
 *  one to give (review of 3c774b32, S3, 2026-12-05: setFilter's tail ran, a new reload
 *  suppressed, and the old debt released the events under it -- its restoreSelection ran with
 *  the events live, the items list saw the rows in between). */
function gfZopPay(cv: WvGfTree, z: WvGfZop) {
    z.owed = false;
    wvClearTimeout(z.timer);
    z.timer = null;
    if (gfZopNewestLive(z.own, Date.now()) >= 0) return;
    wvTreeClicksGive(cv as unknown as WvClickTree);
    if (cv.selection && cv.selection.selectEventsSuppressed) cv.selection.selectEventsSuppressed = false;
}

/** The start of the newest token still inside the bound, Zotero's operations and Weavero's
 *  reloads together: what a held release waits for. -1 when none is. */
function gfZopNewestHolder(z: WvGfZop, now: number): number {
    return Math.max(gfZopNewestLive(z.ops, now), gfZopNewestLive(z.own, now));
}

/** The bound of a held release: when the newest holder still inside it -- one of Zotero's
 *  operations, or another reload of Weavero's (_wvGfReleaseSelect: the last one releases) --
 *  passes GF_ZOP_HOLD_MS, the release is given and the holders it waited for are dropped as
 *  dead. Armed only while a release is owed, so it outlives a disable by GF_ZOP_HOLD_MS at most
 *  and only flips Zotero's own flag (the give-back of the hold, not a Weavero action). */
function gfZopArm(cv: WvGfTree, z: WvGfZop) {
    if (z.timer != null) return;
    const newest = gfZopNewestHolder(z, Date.now());
    if (newest < 0) return;
    z.timer = wvTimeout(() => {
        try {
            z.timer = null;
            if (!z.owed) return;
            if (gfZopNewestHolder(z, Date.now()) >= 0) { gfZopArm(cv, z); return; }
            Zotero.debug("[Weavero] group fold: Zotero's setFilter / notify, or a reload of Weavero's, still running on a tree after " + GF_ZOP_HOLD_MS + " ms: the held release given");
            z.ops.clear();
            z.own.clear();
            gfZopPay(cv, z);
            gfZopTidy(cv, z);
        } catch (e) {}
    }, Math.max(50, newest + GF_ZOP_HOLD_MS - Date.now()));
}

/** One of Zotero's operations on `cv` starts: its token, for gfZopLeave. */
function gfZopEnter(cv: WvGfTree): WvGfZopOp | null {
    try {
        const op = { t: Date.now() };
        gfZopOf(cv).ops.add(op);
        return op;
    } catch (e) { return null; }
}

/** One of Zotero's operations on `cv` ended: once none inside the bound runs, Weavero's
 *  held-back release is given -- unless a reload of Weavero's still runs: its own release,
 *  the last, gives it (_wvGfReleaseSelect), and the debt stays owed under the bound until then. */
function gfZopLeave(cv: WvGfTree, op: WvGfZopOp | null) {
    try {
        const z = WV_GF_ZOP.get(cv);
        if (!z) return;
        if (op) z.ops.delete(op);
        if (z.owed && gfZopNewestHolder(z, Date.now()) < 0) gfZopPay(cv, z);
        gfZopTidy(cv, z);
    } catch (e) {}
}

class _GroupFoldMixin {
    // ---- what folds ----

    /** The fold runs under Extras, as the rest of the collections pane's
     *  aids and the hidden collections. */
    _wvGfOn(): boolean {
        try { return !!(this as any)._wvHidOn(); } catch (e) { return false; }
    }

    _wvGfPrefCollapsed(): boolean {
        try { return Zotero.Prefs.get(GF_PREF) === true; } catch (e) { return false; }
    }

    /** A library view's collections tree: a CollectionTree of a main window
     *  whose host sits in a collections pane (the ids carry a library tab's
     *  suffix on a Zotero with its own windows). */
    _wvGfIsPaneTree(cv: any): boolean {
        try {
            if (!cv || typeof cv.getRow !== "function" || !cv.domEl || !Array.isArray(cv._rows)) return false;
            if (!String(cv.id || "").startsWith("collection-tree")) return false;
            return !!(cv.domEl.closest && cv.domEl.closest("[id^='zotero-collections-pane']"));
        } catch (e) { return false; }
    }

    _wvGfStateOf(cv: any, create = false, born = ""): WvGfState | null {
        let st = WV_GF.get(cv) || null;
        if (!st && create) {
            st = { collapsed: this._wvGfPrefCollapsed(), stash: null, dirty: false, busy: null, press: 0, born, adopting: false, rows: null };
            WV_GF.set(cv, st);
        }
        return st;
    }

    _wvGfFilterEmpty(cv: any): boolean {
        try { return typeof cv._isFilterEmpty === "function" ? !!cv._isFilterEmpty() : true; } catch (e) { return true; }
    }

    /** The line's index, -1 when the tree has none (no group shown). */
    _wvGfHeaderIndex(cv: any): number {
        try {
            const i = cv && cv._rowMap ? cv._rowMap[GF_HEADER] : undefined;
            return typeof i === "number" && cv._rows[i] ? i : -1;
        } catch (e) { return -1; }
    }

    /** The first row after the line's groups (= h + 1 when folded). */
    _wvGfBlockEnd(cv: any, h: number): number {
        const rows = cv._rows;
        const lvl = rows[h].level;
        let e = h + 1;
        while (e < rows.length && rows[e] && rows[e].level > lvl) e++;
        return e;
    }

    /** Some row outside the groups can take the selection. */
    _wvGfCanCollapseAt(cv: any, h: number): boolean {
        try {
            const e = this._wvGfBlockEnd(cv, h);
            for (let i = 0; i < cv._rows.length; i++) {
                if (i > h && i < e) continue;
                if (cv.isSelectable(i)) return true;
            }
        } catch (e) {}
        return false;
    }

    /** Row `index` is the line and folds here: a pane tree, Extras on, no
     *  collections search, and folded -- or open with a row outside the
     *  groups for the selection. Read by renderItem (through
     *  isContainerEmpty), the tree's toggle, the line's click and the pinned
     *  parents (pane.ts). */
    _wvGfIsFoldHeader(cv: any, index: any): boolean {
        try {
            // The row first: isContainerEmpty asks for every row it finds empty.
            if (!WV_GF.get(cv)) return false;
            const r = cv.getRow(index);
            if (!r || r.id !== GF_HEADER) return false;
            if (!this._wvGfOn() || !this._wvGfFilterEmpty(cv)) return false;
            // Nothing under it: folded -- or the header Zotero leaves behind
            // when the last group's row is deleted (notify removes the group's
            // rows, not the header, until the next refresh): no twisty there.
            if (this._wvGfBlockEnd(cv, index) === index + 1) return this._wvGfHasShownGroups(cv);
            return this._wvGfCanCollapseAt(cv, index);
        } catch (e) { return false; }
    }

    /** Some group library would show in this tree. */
    _wvGfHasShownGroups(cv: any): boolean {
        try { return Zotero.Groups.getAll().some((g: any) => !!cv._includedInTree(g)); } catch (e) { return false; }
    }

    /** A selected or focused row is among the line's groups. */
    _wvGfSelectionInBlock(cv: any): boolean {
        try {
            const h = this._wvGfHeaderIndex(cv);
            if (h < 0) return false;
            const e = this._wvGfBlockEnd(cv, h);
            const sel = cv.selection;
            if (!sel || !sel.selected || typeof sel.selected[Symbol.iterator] !== "function") return false;
            for (const i of sel.selected) if (i > h && i < e) return true;
            return sel.focused > h && sel.focused < e;
        } catch (e) { return false; }
    }

    /** Group `libraryID`'s row is out of `cv` because the line is folded: the heading there with
     *  nothing under it. Its unfold builds the groups again from the tree's rules when a
     *  notification came meanwhile (`dirty`). The collections funnel asks (coll-funnel.ts
     *  _wvCfLeftOut: nothing of its own to rebuild then; second review 2026-11-28, 2). */
    _wvGfFoldedAway(cv: any, libraryID: any): boolean {
        try {
            if (!WV_GF.get(cv)) return false;
            const lib: any = Zotero.Libraries.get(libraryID);
            if (!lib || lib.libraryType !== "group") return false;
            const h = this._wvGfHeaderIndex(cv);
            return h >= 0 && this._wvGfBlockEnd(cv, h) === h + 1;
        } catch (e) { return false; }
    }

    /** A group library this tree shows (Weavero's hidden groups are not). */
    _wvGfIsShownGroupLibrary(cv: any, libraryID: any): boolean {
        try {
            const lib: any = Zotero.Libraries.get(libraryID);
            if (!lib || lib.libraryType !== "group") return false;
            const g: any = Zotero.Groups.getByLibraryID(libraryID);
            return !!g && !!cv._includedInTree(g);
        } catch (e) { return false; }
    }

    // ---- the rows ----

    _wvGfPaint(cv: any, h: number, animate: boolean) {
        try {
            if (animate) cv._lastToggleOpenStateIndex = h;
            if (cv.tree) cv.tree.invalidate();
        } catch (e) {}
        finally { if (animate) { try { cv._lastToggleOpenStateIndex = null; } catch (e) {} } }
    }

    /** Zotero sets `aria-expanded` on a row it finds not empty and never
     *  removes it: the line's element keeps it once the fold is off. */
    _wvGfClearAria(cv: any) {
        try {
            const h = this._wvGfHeaderIndex(cv);
            if (h < 0 || !cv.domEl) return;
            const el = cv.domEl.ownerDocument.getElementById(cv.id + "-row-" + h);
            if (el && el.hasAttribute("aria-expanded")) el.removeAttribute("aria-expanded");
        } catch (e) {}
    }

    /** Where a selection inside the groups goes: My Library, else the nearest
     *  selectable row above the line, else the first one below the groups;
     *  -1 when none. Indices before the fold. */
    _wvGfFallbackRow(cv: any, h: number, e: number): number {
        try {
            const my = cv._rowMap ? cv._rowMap["L" + Zotero.Libraries.userLibraryID] : undefined;
            if (typeof my === "number" && !(my > h && my < e) && cv.isSelectable(my)) return my;
            for (let i = h - 1; i >= 0; i--) if (cv.isSelectable(i)) return i;
            for (let i = e; i < cv._rows.length; i++) if (cv.isSelectable(i)) return i;
        } catch (err) {}
        return -1;
    }

    /** Take the groups out of the tree, as Zotero's _closeContainer does for
     *  a container. `withSelection`: the tree's selection is live (a toggle),
     *  not one a refresh's caller is about to restore by id. Returns false
     *  when it did not fold (no row outside the groups to select). */
    _wvGfFold(cv: any, withSelection: boolean, paint: boolean, animate: boolean): boolean {
        const st = this._wvGfStateOf(cv, true) as WvGfState;
        const h = this._wvGfHeaderIndex(cv);
        if (h < 0) return false;
        const rows = cv._rows;
        const e = this._wvGfBlockEnd(cv, h);
        const n = e - h - 1;
        if (n <= 0) {
            rows[h].isOpen = false;
            if (paint) this._wvGfPaint(cv, h, animate);
            return true;
        }
        const inB = (i: number) => i > h && i < e;
        const remap = (i: number) => (i >= e ? i - n : i);
        const sel = withSelection ? cv.selection : null;
        const live = !!(sel && sel.selected && typeof sel.selected.clear === "function");
        let selected: number[] = [];
        let lost = false;
        let target = -1;
        if (live) {
            selected = Array.from(sel.selected as Iterable<number>);
            lost = selected.some(inB) || inB(sel.focused);
            if (lost && !selected.some((i) => !inB(i))) {
                target = this._wvGfFallbackRow(cv, h, e);
                if (target < 0) return false;
            }
        }
        const stash = rows.splice(h + 1, n);
        rows[h].isOpen = false;
        st.stash = stash;
        st.dirty = false;
        try { cv._refreshRowMap(); } catch (err) {}
        if (!live) {
            if (paint) this._wvGfPaint(cv, h, animate);
            return true;
        }
        const keep = selected.filter((i) => !inB(i)).map(remap);
        if (!lost) {
            // Nothing selected among the groups: the indices below them move
            // up, silently (no select event, the items list stays).
            sel.selected.clear();
            for (const i of keep) sel.selected.add(i);
            sel.focused = remap(sel.focused);
            sel.pivot = inB(sel.pivot) ? sel.focused : remap(sel.pivot);
            if (paint) this._wvGfPaint(cv, h, animate);
            return true;
        }
        const list = keep.length ? keep : [remap(target)];
        const owner = !sel.selectEventsSuppressed;
        if (owner) sel.selectEventsSuppressed = true;
        sel.selected.clear();
        for (const i of list) sel.selected.add(i);
        sel.focused = list[0];
        sel.pivot = list[0];
        if (paint) this._wvGfPaint(cv, h, animate);
        try { cv.ensureRowIsVisible(list[0]); } catch (err) {}
        // One select event: the items list follows the new row.
        if (owner) sel.selectEventsSuppressed = false;
        return true;
    }

    /** Put the groups back after the line: the rows the fold took out when
     *  nothing changed since, else built as refresh builds them (each group,
     *  then Zotero's _expandRow for its rows, the group's own open state
     *  kept). `open`: the line's state after (false: Zotero's own, the fold
     *  off). Selected rows below the groups move down silently. */
    _wvGfUnfold(cv: any, animate: boolean, open: boolean): Promise<boolean> {
        const st = this._wvGfStateOf(cv);
        if (st && st.busy) return st.busy;
        const P: any = this;
        const job = (async (): Promise<boolean> => {
            try {
                const h0 = P._wvGfHeaderIndex(cv);
                if (h0 < 0) return false;
                if (P._wvGfBlockEnd(cv, h0) > h0 + 1) {
                    cv._rows[h0].isOpen = open;
                    P._wvGfPaint(cv, h0, false);
                    return true;
                }
                let built: any[] = [];
                if (st && st.stash && st.stash.length && !st.dirty) built = st.stash;
                else {
                    const Row: any = (Zotero as any).CollectionTreeRow;
                    for (const g of Zotero.Groups.getAll()) {
                        let inc = false;
                        try { inc = !!cv._includedInTree(g); } catch (e) {}
                        if (!inc) continue;
                        built.push(new Row(cv, "group", g, 1));
                        try { await cv._expandRow(built, built.length - 1); } catch (e) {}
                    }
                }
                // A refresh may have rebuilt the tree meanwhile: its own rule
                // then applied; only the line's state is left.
                const h = P._wvGfHeaderIndex(cv);
                if (h < 0) return false;
                if (P._wvGfBlockEnd(cv, h) > h + 1) {
                    cv._rows[h].isOpen = open;
                    P._wvGfPaint(cv, h, false);
                    return true;
                }
                const k = built.length;
                cv._rows.splice(h + 1, 0, ...built);
                cv._rows[h].isOpen = open;
                if (st) { st.stash = null; st.dirty = false; }
                const sel = cv.selection;
                if (k && sel && sel.selected && typeof sel.selected.clear === "function") {
                    const moved = Array.from(sel.selected as Iterable<number>).map((i) => (i > h ? i + k : i));
                    sel.selected.clear();
                    for (const i of moved) sel.selected.add(i);
                    if (sel.focused > h) sel.focused += k;
                    if (sel.pivot > h) sel.pivot += k;
                }
                try { cv._refreshRowMap(); } catch (e) {}
                P._wvGfPaint(cv, h, animate);
                return true;
            }
            catch (e) {
                Zotero.debug("[Weavero] group fold: unfold err: " + e);
                return false;
            }
        })();
        if (st) {
            st.busy = job;
            job.then(() => { if (st.busy === job) st.busy = null; }, () => { if (st.busy === job) st.busy = null; });
        }
        return job;
    }

    /** The user's toggle: the twisty, the line, a drag hovering it (Zotero's
     *  toggleOpenState). Writes the remembered state. */
    async _wvGfToggle(cv: any, persist: boolean): Promise<void> {
        try {
            const st = this._wvGfStateOf(cv);
            if (!st) return;
            if (st.busy) { try { await st.busy; } catch (e) {} }
            const h = this._wvGfHeaderIndex(cv);
            if (h < 0 || !this._wvGfIsFoldHeader(cv, h)) return;
            if (this._wvGfBlockEnd(cv, h) > h + 1) {
                if (!this._wvGfFold(cv, true, true, true)) return;
                st.collapsed = true;
            }
            else {
                if (!(await this._wvGfUnfold(cv, true, true))) return;
                st.collapsed = false;
            }
            if (persist) { try { Zotero.Prefs.set(GF_PREF, st.collapsed); } catch (e) {} }
        } catch (e) { Zotero.debug("[Weavero] group fold: toggle err: " + e); }
    }

    /** The line folded (`folded` true) or open, explicitly -- never a toggle: nothing done when it
     *  is already so. For the left pane's Show Only / Show All Sections (left-pane-toolbar-D plan
     *  §6, 2026-12-07), where a toggle would open a line the user had folded. `persist`: write the
     *  remembered state, as the user's toggle does. True when the line ends in the wanted state;
     *  false on a refusal, logged: no line (no group shown), not foldable here (a collections search
     *  under way, Extras off, a tree not taken over yet: _wvGfIsFoldHeader), or no row outside the
     *  groups to take the selection (_wvGfCanCollapseAt). Waits for an unfold in flight. */
    async _wvGfSetFolded(cv: unknown, folded: boolean, persist: boolean): Promise<boolean> {
        try {
            const st = this._wvGfStateOf(cv);
            if (!st) { Zotero.debug("[Weavero] group fold: set " + folded + " refused: tree not taken over"); return false; }
            if (st.busy !== null) { try { await st.busy; } catch (e) {} }
            const h = this._wvGfHeaderIndex(cv);
            if (h < 0) { Zotero.debug("[Weavero] group fold: set " + folded + " refused: no Group Libraries line"); return false; }
            // Open and meant to stay open: true before the foldability test, which answers false for
            // an open line with no row outside the groups (and with Extras off, where the line is
            // Zotero's, always open). Not while a collections search shows the groups of a folded
            // line (`collapsed` kept): that fold returns when the search clears, so it is refused.
            if (!folded && this._wvGfBlockEnd(cv, h) > h + 1 && !st.collapsed) return true;
            if (!this._wvGfIsFoldHeader(cv, h)) {
                Zotero.debug("[Weavero] group fold: set " + folded + " refused: the line does not fold here (collections search, Extras off, or no row outside the groups)");
                return false;
            }
            const open = this._wvGfBlockEnd(cv, h) > h + 1;
            if (open === !folded) return true;
            if (folded) {
                // _wvGfIsFoldHeader asked it already for an open line; asked again so the refusal
                // has its own reason in the log.
                if (!this._wvGfCanCollapseAt(cv, h)) { Zotero.debug("[Weavero] group fold: set true refused: no row outside the groups to select"); return false; }
                if (!this._wvGfFold(cv, true, true, true)) { Zotero.debug("[Weavero] group fold: set true refused: the fold found no row for the selection"); return false; }
                st.collapsed = true;
            }
            else {
                if (!(await this._wvGfUnfold(cv, true, true))) { Zotero.debug("[Weavero] group fold: set false refused: the unfold failed"); return false; }
                st.collapsed = false;
            }
            if (persist) { try { Zotero.Prefs.set(GF_PREF, st.collapsed); } catch (e) {} }
            return true;
        } catch (e) { Zotero.debug("[Weavero] group fold: set err: " + gfErrText(e)); return false; }
    }

    /** A feed's row is about to be looked up (selectLibrary, Zotero 11's _expandToID): open the
     *  Feeds row first when it is closed. Zotero's selectLibrary finds only rows on screen
     *  (collectionTree.jsx: getRowIndexByID), and no path of Zotero's opens "F1" first, so a feed
     *  under a folded Feeds row is never selected -- startup restore, a library tab's restore, Add
     *  Feed's select, restoreSelection (left-pane-toolbar-D plan, fact c, 2026-12-07). WV-TEMP until
     *  upstream fixes it (register: zotero-upstream-bugs.md). Opened through Zotero's own
     *  toggleOpenState (a toggle: tested first), which writes `sourceList.persist` as
     *  expandToCollection does for a library. Nothing for a library that is not a feed, a feed
     *  this tree leaves out (a hidden feed stays unreachable, as any hidden row), or a tree with no
     *  Feeds row (Hide the Feeds section, the Feeds tab's Collections tab). */
    async _wvGfOpenFeedsFor(cv: WvGfFeedsTree | null, libraryID: unknown): Promise<void> {
        try {
            if (libraryID == null || !cv || !cv._rowMap || !Array.isArray(cv._rows) || typeof cv.toggleOpenState !== "function") return;
            const lib = (Zotero.Libraries.get(libraryID) || null) as WvGfLibrary | null;
            if (!lib || lib.libraryType !== "feed") return;
            const f = cv._rowMap[GF_FEEDS_ROW];
            if (typeof f !== "number" || !cv._rows[f]) return;
            if (cv._rowMap["L" + lib.libraryID] !== undefined) return;
            if (cv.isContainerOpen(f)) return;
            try { if (typeof cv._includedInTree === "function" && !cv._includedInTree(lib)) return; } catch (e) {}
            Zotero.debug("[Weavero] group fold: feed " + lib.libraryID + " asked for under a closed Feeds row: opened first");
            await cv.toggleOpenState(f);
        } catch (e) { Zotero.debug("[Weavero] group fold: feeds open err: " + gfErrText(e)); }
    }

    /** A group (or a row of one) is about to be selected: unfold so the
     *  selection shows. Not remembered: the user did not fold or unfold. */
    async _wvGfRevealFor(cv: any, kind: string, arg: any): Promise<void> {
        try {
            const st = WV_GF.get(cv);
            if (!st || !this._wvGfFilterEmpty(cv)) return;
            const h = this._wvGfHeaderIndex(cv);
            if (h < 0 || this._wvGfBlockEnd(cv, h) > h + 1) return;
            let libs: any[] = [];
            if (kind === "library") libs = [arg === undefined ? Zotero.Libraries.userLibraryID : arg];
            else if (kind === "collection") {
                const c: any = Zotero.Collections.get(arg);
                if (c && cv._includedInTree(c)) libs = [c.libraryID];
            }
            else if (kind === "libraries") libs = ([] as any[]).concat(arg);
            if (!libs.some((id) => this._wvGfIsShownGroupLibrary(cv, id))) return;
            if (await this._wvGfUnfold(cv, false, true)) st.collapsed = false;
        } catch (e) { Zotero.debug("[Weavero] group fold: reveal err: " + e); }
    }

    /** The tree's rows were rebuilt -- Zotero's refresh assigns a new `_rows`
     *  and calls `_refreshRowMap` (the class layer sees it there). ANY refresh,
     *  one this instance's layers never saw included: the previous
     *  instance's teardown leaves the hidden collections' plain refresh
     *  running, and it landed after this instance had adopted the tree and
     *  drawn the line open -- fresh rows, the header's isOpen false, a closed
     *  twisty over open groups (citations.36 on MJT's 11.0-beta.5, 23 groups,
     *  2026-11-22). So here: wire the tree, lay the fold over the fresh rows,
     *  put the selection back on the rows it was on in the previous rows
     *  (a caller that restores it by id does that again), and redraw.
     *  A selected row among the groups keeps the line open (this tree's
     *  state with it). `prev`: the rows before, null for a tree seen first. */
    _wvGfRowsReplaced(cv: any, prev: any[] | null) {
        try {
            if (!this._wvGfIsPaneTree(cv)) return;
            const st = this._wvGfStateOf(cv, true, "refresh") as WvGfState;
            st.rows = cv._rows;
            if (st.adopting) st.born = "refresh";
            this._wvGfWireTree(cv);
            const h = this._wvGfHeaderIndex(cv);
            if (h < 0) { st.stash = null; return; }
            // The selection, as rows of the previous layout.
            const sel = cv.selection;
            const live = !!(sel && sel.selected && typeof sel.selected.clear === "function");
            const idOf = (i: any) => { try { const r = prev && prev[i]; return r ? r.id : null; } catch (e) { return null; } };
            const ids: string[] = live ? (Array.from(sel.selected as Iterable<number>).map(idOf).filter(Boolean) as string[]) : [];
            const focusedID = live ? idOf(sel.focused) : null;
            const pivotID = live ? idOf(sel.pivot) : null;
            const e0 = this._wvGfBlockEnd(cv, h);
            const inGroups = (id: any) => { const i = cv._rowMap[id]; return typeof i === "number" && i > h && i < e0; };
            const on = this._wvGfOn() && this._wvGfFilterEmpty(cv);
            if (on && st.collapsed && (ids.some(inGroups) || (focusedID && inGroups(focusedID)))) st.collapsed = false;
            if (on && st.collapsed && this._wvGfCanCollapseAt(cv, h)) this._wvGfFold(cv, false, false, false);
            else {
                if (on && st.collapsed) st.collapsed = false;   // nothing else to select: open
                cv._rows[h].isOpen = on && e0 > h + 1;
                st.stash = null;
            }
            if (ids.length) {
                const at = ids.map((id) => cv._rowMap[id]).filter((i: any) => typeof i === "number");
                if (at.length) {
                    sel.selected.clear();
                    for (const i of at) sel.selected.add(i);
                    const f = focusedID != null ? cv._rowMap[focusedID] : undefined;
                    sel.focused = typeof f === "number" ? f : at[0];
                    const pv = pivotID != null ? cv._rowMap[pivotID] : undefined;
                    sel.pivot = typeof pv === "number" ? pv : sel.focused;
                }
            }
            if (cv.tree) cv.tree.invalidate();
        } catch (e) { Zotero.debug("[Weavero] group fold: rows err: " + e); }
    }

    /** The rows to the tree's state now (adoption, Extras switched): folded
     *  while the fold is on and the tree's state says so -- unless a group
     *  row is selected, which keeps the line open -- else every group shown. */
    _wvGfSync(cv: any, animate: boolean): Promise<any> | void {
        try {
            const st = WV_GF.get(cv);
            if (!st) return;
            // The rows this lays the fold on (a later rebuild: _wvGfRowsReplaced).
            st.rows = cv._rows;
            const h = this._wvGfHeaderIndex(cv);
            if (h < 0) { st.stash = null; return; }
            const on = this._wvGfOn() && this._wvGfFilterEmpty(cv);
            const shown = this._wvGfBlockEnd(cv, h) > h + 1;
            if (shown) {
                if (on && st.collapsed) {
                    if (!this._wvGfSelectionInBlock(cv) && this._wvGfFold(cv, true, true, animate)) return;
                    st.collapsed = false;
                }
                const want = on;
                if (!!cv._rows[h].isOpen !== want) { cv._rows[h].isOpen = want; this._wvGfPaint(cv, h, false); }
                if (!this._wvGfOn()) this._wvGfClearAria(cv);
                return;
            }
            if (on && st.collapsed) return;
            return this._wvGfUnfold(cv, animate, on).then(() => { if (!this._wvGfOn()) this._wvGfClearAria(cv); });
        } catch (e) { Zotero.debug("[Weavero] group fold: sync err: " + e); }
    }

    async _wvGfSyncAll() {
        for (const w of wvMainWins()) {
            for (const cv of this._wvGfTreesOf(w)) {
                try { await this._wvGfSync(cv, false); } catch (e) {}
            }
        }
    }

    /** A group deleted while its row is out of the tree: a reload, the
     *  selection kept by id (Zotero's notify would throw, see the header). */
    async _wvGfReloadKeep(cv: any, opts?: { settleFeeds?: boolean; notify?: boolean }): Promise<void> {
        // `settleFeeds` (the teardown): the Feeds tab's rebuild of this window's trees (feeds-tab.ts
        // _wvFtSync, queued per window) rebuilds the rows and selects a row of its own -- one queued
        // now lands first, so the selection read below is the one the user sees, and one queued
        // while this reload runs is followed by the kept row again (pre-merge review d, 2026-12-06:
        // with the Feeds tab on by default the teardown's reload ended on My Library now and then).
        // Not from Zotero's notify (the layer below): the notifier awaits its observers in turn.
        const ft = this as unknown as { _wvFtPending?: (w: unknown) => Promise<void> | null };
        const win = (() => { try { return opts && opts.settleFeeds && cv.domEl ? cv.domEl.ownerDocument.defaultView : null; } catch (e) { return null; } })();
        const pending = () => { try { return win && typeof ft._wvFtPending === "function" ? ft._wvFtPending(win) : null; } catch (e) { return null; } };
        try { const j = pending(); if (j !== null) await j; } catch (e) {}
        const sel = cv.selection;
        // The selection by row id, read against the rows the tree holds at that moment.
        const read = (): { ids: string[]; focusedID: string | null } => {
            const out: { ids: string[]; focusedID: string | null } = { ids: [], focusedID: null };
            try {
                out.ids = Array.from((sel.selected || []) as Iterable<number>).map((i) => { const r = cv.getRow(i); return r && r.id; }).filter(Boolean);
                const fr = cv.getRow(sel.focused);
                out.focusedID = fr && fr !== cv._hiddenFocusedRow ? fr.id : null;
            } catch (e) {}
            return out;
        };
        let { ids, focusedID } = read();
        // A row selected while the refresh below runs (a click, a navigation's selectByID, another
        // reload's restore) is newer than the selection read here: that one is kept. Pre-merge review
        // d, 2026-12-06: a reload queued by the saved-search folders (search-folders.ts _wvSfReload)
        // read My Library, a collection was selected during its refresh, and its restore put My
        // Library back 50-100 ms later (Zotero 10 through selectByID, Zotero 11 through
        // restoreSelection; group-libraries-fold.spec.js's teardown test, 2 runs of 4).
        let late: { ids: string[]; focusedID: string | null } | null = null;
        const onSel = () => { late = read(); };
        const watch = (on: boolean) => {
            try {
                let set = GF_SEL_WATCH.get(sel);
                if (on) {
                    if (!set) { set = new Set(); GF_SEL_WATCH.set(sel, set); }
                    set.add(onSel);
                    const tag = (this as unknown as { _wvWireTag(): string })._wvWireTag();
                    for (const m of GF_KEEP_MEMBERS) {
                        wvWrap(sel, m, GF_KEEP_LAYER, tag, (orig: (...a: unknown[]) => unknown) => function (this: object, ...args: unknown[]): unknown {
                            const r = orig.apply(this, args);
                            try { const s = GF_SEL_WATCH.get(this); if (s) for (const f of Array.from(s)) f(); } catch (e) {}
                            return r;
                        });
                    }
                }
                else if (set) {
                    set.delete(onSel);
                    if (!set.size) {
                        GF_SEL_WATCH.delete(sel);
                        for (const m of GF_KEEP_MEMBERS) wvUnwrap(sel, m, GF_KEEP_LAYER);
                    }
                }
            } catch (e) {}
        };
        const jobBefore = pending();
        // Select events held while the tree is rebuilt; the LAST of this tree's reloads to end lets
        // them through again. Zotero's refresh ends with them held (collectionTree.jsx refresh:
        // "selectEventsSuppressed = true"; its callers let them go), so a reload that found them
        // held by another one, and let that one let them go, left them held if it refreshed after
        // the other had ended -- the likely cause of "the last group leaving ... the tree hears
        // selections" (4 runs of 8 on 2704abb7, ★ Weavero 2's linux-a runs; not seen at the source).
        const mine: WvGfZopOp = { t: Date.now() };
        const running = GF_RELOADS.get(sel) || new Set<WvGfZopOp>();
        GF_RELOADS.set(sel, running.add(mine));
        // Registered as a reload of Weavero's while it runs (gatefix123, review of 3c774b32, S3): a
        // release held for an earlier reload is not paid under it -- its own is the one given.
        const own = this._wvGfOwnSelect(cv);
        sel.selectEventsSuppressed = true;
        try {
            watch(true);
            try { await cv.refresh(); }
            finally { watch(false); }
            const newer = late as { ids: string[]; focusedID: string | null } | null;
            if (newer !== null && newer.ids.length) {
                Zotero.debug("[Weavero] group fold: reload keeps the row selected meanwhile (" + (newer.focusedID || "?") + ", not " + (focusedID || "none") + ")");
                ids = newer.ids;
                focusedID = newer.focusedID;
            }
            let ok: any = false;
            if (typeof cv.restoreSelection === "function" && ids.length) {
                try { ok = await cv.restoreSelection(ids, { focusedID }); } catch (e) {}
            }
            // Zotero 10 has no restoreSelection (zotero#6035, Zotero 11), and getRowIndexByID sees
            // shown rows only: selectByID expands to the row (src-ts-windows.md, getRowIndexByID).
            if (!ok && focusedID) {
                try { ok = await cv.selectByID(focusedID, false); } catch (e) {}
            }
            if (!ok) {
                Zotero.debug("[Weavero] group fold: reload kept no selection (" + (focusedID || "none") + "): My Library");
                try { ok = await cv.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
            }
            if (!ok) {
                for (let i = 0; i < cv._rows.length; i++) { if (cv.isSelectable(i)) { cv.selection.select(i); break; } }
            }
            if (cv.tree) cv.tree.invalidate();
            try { if (typeof cv.forceUpdate === "function") cv.forceUpdate(); } catch (e) {}
        }
        catch (e) { Zotero.debug("[Weavero] group fold: reload err: " + e); }
        // In place of Zotero's notify (`opts.notify`): the select its release fires is waited for, as
        // that notify does (collectionTree.jsx, the end of notify: waitForSelect, then the release;
        // _wvGfReleaseSelectWait).
        let wait = false;
        try {
            running.delete(mine);
            if (gfZopNewestLive(running, Date.now()) >= 0) {
                // Not the last: no release, its token only goes (the last one's release is given).
                try { const z = WV_GF_ZOP.get(cv); if (z && own) { z.own.delete(own); gfZopTidy(cv, z); } } catch (e) {}
            }
            else {
                running.clear();
                // The release goes through the hold: held while one of Zotero's own setFilter /
                // notify runs on the tree, so that Zotero's release is the one that fires.
                if (opts && opts.notify) wait = true;
                else this._wvGfReleaseSelect(cv, own);
            }
        }
        catch (e) {}
        if (wait) await this._wvGfReleaseSelectWait(cv, own, "notify reload");
        // A Feeds tab rebuild queued while this one ran selected after it: the kept row again.
        try {
            const j = pending();
            if (j !== null && j !== jobBefore && focusedID) {
                await j;
                const fr = cv.getRow(cv.selection.focused);
                if (!fr || fr.id !== focusedID) await cv.selectByID(focusedID, false);
            }
        } catch (e) {}
    }

    /** The select waits after a release so far (_wvGfReleaseSelectWait): how many, how many
     *  reached the cap, the longest in ms. For the suite and a probe. */
    _wvGfSelWaitStats(): { waits: number; capped: number; maxMs: number } {
        return { waits: GF_SEL_WAIT.waits, capped: GF_SEL_WAIT.capped, maxMs: GF_SEL_WAIT.maxMs };
    }

    /** How many of _wvGfReloadKeep's reloads run on tree `cv` now (the suite's messages). */
    _wvGfReloadsRunning(cv: { selection?: object } | null): number {
        try {
            const now = Date.now(), set = cv && cv.selection && GF_RELOADS.get(cv.selection);
            return set ? Array.from(set).filter((op) => now - op.t < GF_ZOP_HOLD_MS).length : 0;
        } catch (e) { return 0; }
    }

    /** A reload of Weavero's that will release tree `cv`'s select events at its end starts:
     *  its token, handed back to _wvGfReleaseSelect. While it runs, a release held for an
     *  earlier reload is not given (gfZopPay): the suppression is this one's. Bounded as
     *  Zotero's operations (GF_ZOP_HOLD_MS): a reload that never ends stops counting. */
    _wvGfOwnSelect(cv: WvGfTree): WvGfZopOp | null {
        try {
            const op = { t: Date.now() };
            gfZopOf(cv).own.add(op);
            // The clicks the tree ignores from here to the release are given back to it there.
            wvTreeClicksFollow(cv as unknown as WvClickTree, (this as unknown as { _wvWireTag(): string })._wvWireTag());
            return op;
        } catch (e) { return null; }
    }

    /** The end of a Weavero reload of tree `cv` that suppressed its select events: released
     *  now -- or held while another holder runs on the tree, and given by the last of them:
     *  another reload of Weavero's (its own release, here), or one of Zotero's own setFilter /
     *  notify (so that its release is the one that fires, WV_GF_ZOP). At most GF_ZOP_HOLD_MS
     *  after the newest holder started (gfZopArm). Every reload of Weavero's that re-enables
     *  the events after an await goes through here, with the token _wvGfOwnSelect gave it.
     *  "The last holder releases" (review of the dev.124 merge, 347a5769, 2026-12-06): the
     *  first of two overlapping reloads released the events directly while the other was
     *  mid-rebuild (its restoreSelection with the events live), and a funnel reload that found
     *  them held took no token, refreshed after the other's release -- Zotero's refresh leaves
     *  them suppressed -- and left them so: clicks on a collection no longer reached the items
     *  list. Guard: coll-funnel.spec.js "overlapping fold and funnel reloads". */
    _wvGfReleaseSelect(cv: WvGfTree, own?: WvGfZopOp | null) {
        try {
            const z = WV_GF_ZOP.get(cv);
            if (z && own) z.own.delete(own);
            if (z && gfZopNewestHolder(z, Date.now()) >= 0) { z.owed = true; gfZopArm(cv, z); return; }
            if (z) {
                // The last holder: a debt held for an earlier one is this release too.
                z.owed = false;
                wvClearTimeout(z.timer);
                z.timer = null;
                gfZopTidy(cv, z);
            }
            wvTreeClicksGive(cv as unknown as WvClickTree);
            cv.selection.selectEventsSuppressed = false;
        } catch (e) {}
    }

    /** _wvGfReleaseSelect, then the select that release fires, waited for -- as Zotero's own
     *  selectWait and notify do (collectionTree.jsx: waitForSelect armed, the events released,
     *  the promise awaited). The select runs the pane's onCollectionSelected to its end, the items
     *  view's load of the new row included (libraryTree.js _onSelectionChange): a caller that goes
     *  on before it leaves that load in flight. The Feeds tab's reload (_wvFtReload) returned with
     *  the items view still loading the feed it had selected; the feed erased at once, the load
     *  ended behind the erase's transaction on a disabled feed -- itemSelected, "Feed N has been
     *  disabled", Zotero.crash() (2026-12-07; guard test/feeds-tab-last-feed.spec.js). And a
     *  reload in place of Zotero's notify let the notifier's next observer meet the items view on
     *  a row that is gone. No wait when the release is held for one of Zotero's own operations
     *  (its release fires then, and it waits); bounded by GF_ZOP_HOLD_MS, a give-up counted
     *  (_wvGfSelWaitStats) and logged. */
    async _wvGfReleaseSelectWait(cv: WvGfTree, own: WvGfZopOp | null | undefined, why: string): Promise<void> {
        let selWait: Promise<unknown> | null = null;
        try {
            const c = cv as unknown as { waitForSelect?: () => Promise<unknown> };
            if (cv.selection && cv.selection.selectEventsSuppressed && typeof c.waitForSelect === "function") selWait = c.waitForSelect();
        }
        catch (e) { selWait = null; }
        this._wvGfReleaseSelect(cv, own);
        try { if (cv.selection && cv.selection.selectEventsSuppressed) selWait = null; } catch (e) { selWait = null; }
        if (selWait === null) return;
        let t: unknown = null;
        const t0 = Date.now();
        const cap = { hit: false };
        try { await Promise.race([selWait, new Promise<void>((res) => { t = wvTimeout(() => { cap.hit = true; res(); }, GF_ZOP_HOLD_MS); })]); }
        catch (e) {}
        finally { wvClearTimeout(t); }
        const ms = Date.now() - t0;
        GF_SEL_WAIT.waits++;
        if (ms > GF_SEL_WAIT.maxMs) GF_SEL_WAIT.maxMs = ms;
        if (cap.hit) {
            GF_SEL_WAIT.capped++;
            Zotero.debug("[Weavero] group fold: no select " + GF_ZOP_HOLD_MS + " ms after a " + why + "'s release: the wait gave up");
        }
    }

    /** What the hold holds on tree `cv`, for a failure's message (coll-funnel.spec.js): Zotero's
     *  operations under way (inside the bound, and past it), Weavero's reloads under way, a
     *  release owed, its timer armed. */
    _wvGfZopDiag(cv: WvGfTree): { ops: number; deadOps: number; own: number; owed: boolean; timer: boolean } | null {
        try {
            const z = WV_GF_ZOP.get(cv);
            if (!z) return null;
            const now = Date.now();
            let live = 0, own = 0;
            for (const op of z.ops) if (now - op.t < GF_ZOP_HOLD_MS) live++;
            for (const op of z.own) if (now - op.t < GF_ZOP_HOLD_MS) own++;
            return { ops: live, deadOps: z.ops.size - live, own, owed: z.owed, timer: z.timer != null };
        } catch (e) { return null; }
    }

    /** The library row an added / modified collection or search goes under is
     *  in the tree (else Zotero's _addSortedRow throws). Unknown: yes. */
    _wvGfLibraryRowShown(cv: any, type: string, id: any): boolean {
        try {
            const o: any = type === "collection" ? Zotero.Collections.get(id) : Zotero.Searches.get(id);
            if (!o || o.libraryID == null) return true;
            return cv._rowMap["L" + o.libraryID] !== undefined;
        } catch (e) { return true; }
    }

    /** A feed deleted whose row Zotero's notify would read out of the tree, or the last one
     *  where the Feeds row has no separator before it (Zotero removes the row before it):
     *  collectionTree.jsx notify, `getLevel(undefined)` / `_removeRow(-1)`. TRIAL (feeds tab,
     *  1.3.0-lefttabs.4). */
    _wvGfFeedRowMissing(cv: { _rowMap: Record<string, number | undefined> }, ids: Array<number | string>, extraData: Record<string, { libraryID?: number } | undefined> | null): boolean {
        try {
            const missing = ids.some((id) => {
                const lib = extraData && extraData[String(id)] && extraData[String(id)]!.libraryID;
                return lib != null && cv._rowMap["L" + lib] === undefined;
            });
            if (missing) return true;
            const f1 = cv._rowMap["F1"];
            return !Zotero.Feeds.haveFeeds() && (f1 === undefined || f1 === 0);
        } catch (e) { return false; }
    }

    _wvGfGroupRowMissing(cv: any, ids: any[], extraData: any): boolean {
        try {
            return ids.some((id) => {
                const lib = extraData && extraData[id] && extraData[id].libraryID;
                return lib != null && cv._rowMap["L" + lib] === undefined;
            });
        } catch (e) { return false; }
    }

    // ---- wiring ----

    /** The window's CollectionTree class: every tree of the window refreshes
     *  through it, the first refresh of a new one included. */
    _wvGfWrapClass(proto: any, tag: string) {
        // 1.2.1-grpfold.1 and .2 laid the fold after `refresh`: a refresh
        // already running when the layer went on (the previous instance's)
        // passed it by (see _wvGfRowsReplaced). That layer goes.
        wvUnwrap(proto, "refresh", GF_LAYER);
        // Every rebuild of the rows: refresh assigns `_rows`, then calls this
        // through the instance (a lookup at call time, so a refresh that
        // started before the layer lands through it too).
        wvWrap(proto, "_refreshRowMap", GF_LAYER, tag, (orig: any) => function (this: any) {
            // The rows of a group or feed erased while a refresh was building them, out BEFORE
            // Zotero maps and draws them: drawn, they read the erased library and the refresh's
            // catch calls Zotero.crash() (T6 gfrace, 2026-12-20; gfDropDeadRows).
            try { gfDropDeadRows(this); } catch (e) {}
            const r = orig.apply(this, arguments);
            try {
                const p: any = wvLivePlugin();
                if (p) {
                    const st = WV_GF.get(this);
                    const prev = st ? st.rows : null;
                    if (!st || prev !== this._rows) {
                        if (st) st.rows = this._rows;
                        p._wvGfRowsReplaced(this, prev);
                    }
                }
            } catch (e) {}
            // The collections funnel's marks (coll-funnel.ts: its "Nothing matches" message
            // follows the row count) at every change of the rows, in place ones included:
            // through this layer, never a second one of its own on the class.
            try { const p: any = wvLivePlugin(); if (p && typeof p._wvCfRowsChanged === "function") p._wvCfRowsChanged(this); } catch (e) {}
            return r;
        });
        const reveal = (member: string, kind: string) => wvWrap(proto, member, GF_LAYER, tag, (orig: any) => async function (this: any) {
            try { const p: any = wvLivePlugin(); if (p) await p._wvGfRevealFor(this, kind, arguments[0]); } catch (e) {}
            // A feed under a closed Feeds row: "F1" opened BEFORE the original looks the row up,
            // so the funnel's fallback below never reads that miss as a library left out
            // (_wvGfOpenFeedsFor, 2026-12-07). Zotero 10 and 11: selectByID("L...") comes here.
            if (kind === "library") {
                try { const p = wvLivePlugin() as WvGfFeedsOpener | null; if (p && typeof p._wvGfOpenFeedsFor === "function") await p._wvGfOpenFeedsFor(this, arguments[0]); } catch (e) {}
            }
            const r = await orig.apply(this, arguments);
            // A library the collections funnel left out of this tree, asked for by a navigation
            // (zotero://select links and Show Item in Library come through selectItems, below):
            // shown while it is selected (coll-funnel.ts _wvCfRevealLibrary; review 2026-11-28,
            // C). Never for a bare selectLibrary: the fallbacks probe with it (second review, 1).
            if (r === false && kind === "library") {
                try { const p: any = wvLivePlugin(); if (p && typeof p._wvCfRevealLibrary === "function") return await p._wvCfRevealLibrary(this, arguments[0]); } catch (e) {}
            }
            return r;
        });
        reveal("selectLibrary", "library");
        reveal("expandToCollection", "collection");
        reveal("expandLibrary", "libraries");
        // Zotero 11's _expandToID (restoreSelection, selectByID for every id but "L") answers
        // `getRowIndexByID` for an "L" id without expanding anything: a feed under a closed Feeds
        // row read as absent (restoreSelection after a reload, a library tab's restore). Zotero
        // 10.0.9 has no such member: wvWrap leaves it (2026-12-07, mirror tags 10.0.9 / main).
        if (typeof proto._expandToID === "function") {
            wvWrap(proto, "_expandToID", GF_LAYER, tag, (orig: (...a: unknown[]) => unknown) => async function (this: unknown, ...args: unknown[]): Promise<unknown> {
                try {
                    const id = args[0];
                    const s = typeof id === "string" || typeof id === "number" ? String(id) : "";
                    if (s[0] === "L") {
                        const p = wvLivePlugin() as WvGfFeedsOpener | null;
                        if (p && typeof p._wvGfOpenFeedsFor === "function") await p._wvGfOpenFeedsFor(this, parseInt(s.slice(1), 10));
                    }
                } catch (e) {}
                return orig.apply(this, args);
            });
        }
        // Zotero's selectItems -- a zotero://select link to an item, Show Item in Library, a new
        // item shown: the navigation during which the funnel shows a library it left out
        // (coll-funnel.ts _wvCfNavEnter; second review 2026-11-28, 1).
        wvWrap(proto, "selectItems", GF_LAYER, tag, (orig: any) => async function (this: any, itemIDs: any) {
            let leave: any = null;
            // TRIAL (feeds tab, 1.3.0-lefttabs.4): a user jump to items of the other tab -- Show in
            // Library from a feed item, Show in Feed, a link -- switches the column's tab first
            // (feeds-tab.ts). The tab comes from the items' library.
            try { const p0 = wvLivePlugin(); if (p0 && typeof p0._wvFtBeforeSelectItems === "function") await p0._wvFtBeforeSelectItems(this, itemIDs); } catch (e) {}
            try {
                const p: any = wvLivePlugin();
                if (p && typeof p._wvCfNavEnter === "function") leave = p._wvCfNavEnter(this, p._wvCfItemLibs(itemIDs));
            } catch (e) {}
            try { return await orig.apply(this, arguments); }
            finally { if (leave) { try { leave(); } catch (e) {} } }
        });
        // A collection, saved search or Trash asked for by a navigation -- Zotero calls the first
        // two only for a zotero://select link (ZoteroProtocolHandler.mjs) and a sync conflict's
        // object, selectTrash from selectItems for a trashed item; Weavero for its links and
        // bookmark clicks -- that the collections funnel left out: shown while it is selected
        // (coll-funnel.ts _wvCfRevealFor; second review 2026-11-28, 3, 4, 6, 7).
        const navTo = (member: string, kind: string) => wvWrap(proto, member, GF_LAYER, tag, (orig: any) => async function (this: any) {
            // TRIAL (feeds tab, 1.3.0-lefttabs.4): a collection or saved search asked for from the
            // Feeds tab -- the Collections tab first (feeds-tab.ts). The Trash comes from
            // selectItems, which switched already.
            if (kind === "collection" || kind === "search") {
                try { const p0 = wvLivePlugin(); if (p0 && typeof p0._wvFtBeforeNav === "function") await p0._wvFtBeforeNav(this); } catch (e) {}
            }
            const r = await orig.apply(this, arguments);
            if (r === false) {
                try { const p: any = wvLivePlugin(); if (p && typeof p._wvCfRevealFor === "function") return await p._wvCfRevealFor(this, kind, arguments[0]); } catch (e) {}
            }
            return r;
        });
        navTo("selectCollection", "collection");
        navTo("selectSearch", "search");
        navTo("selectTrash", "trash");
        // Any select of a row by its id -- Zotero's own (a notify's new row, a refresh putting its
        // row back), another plugin's, a spec's: a row the column's current tab leaves out switches
        // the view to the tab that shows it first (feeds-tab.ts _wvFtBeforeSelectID; MJT 2026-12-06,
        // "Selecting a hidden row switches tab"). One layer of the set, stacked with the saved-search
        // folders' on the same member (search-folders.ts SF_LAYER) through wvWrap.
        // The user chose another row while the switch was made: the late select is left out, and
        // answered true, so that no caller falls back to a select of its own.
        wvWrap(proto, "selectByID", GF_LAYER, tag, (orig: any) => async function (this: any, id: any) {
            try { const p0 = wvLivePlugin(); if (p0 && typeof p0._wvFtBeforeSelectID === "function" && await p0._wvFtBeforeSelectID(this, id)) return true; } catch (e) {}
            return orig.apply(this, arguments);
        });
        // The notifications a row out of the tree would break (see the header).
        // On the class, under the collection select guard's layer of each
        // pane's tree (tabs.ts, which puts this one first): two layers of one
        // tree's own notify came in either order, by timing.
        wvWrap(proto, "notify", GF_LAYER, tag, (orig: any) => async function (this: any, action: any, type: any, ids: any, extraData: any) {
            const rest = Array.prototype.slice.call(arguments, 3);
            let list = ids;
            try {
                const p: any = wvLivePlugin();
                const st = WV_GF.get(this);
                // The collections funnel first (coll-funnel.ts _wvCfNotifyIds; review 2026-11-28,
                // B and H): an added row it hides never reaches Zotero, whose notify would move the
                // selection over the row it did not add; a library it left out is asked again.
                if (p && Array.isArray(list) && list.length && (type === "collection" || type === "search") && typeof p._wvCfNotifyIds === "function") {
                    list = p._wvCfNotifyIds(this, action, type, list, extraData);
                    if (!list.length) return;
                }
                if (p && st && Array.isArray(list) && list.length) {
                    if (st.collapsed) st.dirty = true;
                    if (type === "group" && action === "delete" && p._wvGfGroupRowMissing(this, list, extraData)) {
                        return await p._wvGfReloadKeep(this, { notify: true });
                    }
                    if ((type === "collection" || type === "search") && (action === "add" || action === "modify") && p._wvGfFilterEmpty(this)) {
                        const shown = list.filter((id: any) => p._wvGfLibraryRowShown(this, type, id));
                        if (shown.length !== list.length) {
                            if (!shown.length) return;
                            list = shown;
                        }
                    }
                }
                // TRIAL (feeds tab, 1.3.0-lefttabs.4; the note's L10): the rows the column's Feeds
                // tab leaves out (feeds-tab.ts) -- and the hidden Feeds rows of before -- on every
                // pane tree, fold state or not, a filter text or not.
                if (p && Array.isArray(list) && list.length && this._rowMap) {
                    // (a)/(b) A feed deleted while its row is out (the Collections tab), or the last
                    // feed while the Feeds row has no separator before it (the Feeds tab).
                    if (type === "feed" && action === "delete" && p._wvGfFeedRowMissing(this, list, extraData)) return await p._wvGfReloadKeep(this, { notify: true });
                    // (d) A group deleted while its row is out (the Feeds tab).
                    if (type === "group" && action === "delete" && p._wvGfGroupRowMissing(this, list, extraData)) return await p._wvGfReloadKeep(this, { notify: true });
                    // (c) A collection or saved search added, changed or restored for a library whose
                    // row is out (the Feeds tab).
                    if ((type === "collection" || type === "search") && (action === "add" || action === "modify")) {
                        const shown = list.filter((id: unknown) => p._wvGfLibraryRowShown(this, type, id));
                        if (shown.length !== list.length) {
                            // A filter text: its matches may bring a library row in -- rebuilt.
                            if (!p._wvGfFilterEmpty(this)) return await p._wvGfReloadKeep(this, { notify: true });
                            if (!shown.length) return;
                            list = shown;
                        }
                    }
                    // A feed added alone, which Zotero selects in the active window's tree
                    // (collectionTree.jsx notify): that window on its Feeds tab first.
                    if (type === "feed" && action === "add" && list.length === 1 && typeof p._wvFtEnsureTab === "function") {
                        const skip = !!(extraData && extraData[list[0]] && extraData[list[0]].skipSelect);
                        const ZP = typeof Zotero.getActiveZoteroPane === "function" ? Zotero.getActiveZoteroPane() : null;
                        if (!skip && ZP && ZP.collectionsView === this && this.domEl) await p._wvFtEnsureTab(this, "feeds", { skip: this });
                    }
                }
            } catch (e) {}
            // Zotero's notify counted while it runs (WV_GF_ZOP): it releases the select events
            // at its end and waits for that event.
            const zop = gfZopEnter(this);
            try { return await (list === ids ? orig.apply(this, arguments) : orig.call(this, action, type, list, ...rest)); }
            finally { gfZopLeave(this, zop); }
        });
        // Zotero's collections search (libraryView's input handler, Weavero's "Filter
        // collections" box): counted while it runs, as notify (WV_GF_ZOP).
        wvWrap(proto, "setFilter", GF_LAYER, tag, (orig) => async function (this: WvGfTree) {
            const zop = gfZopEnter(this);
            try { return await orig.apply(this, arguments); }
            finally { gfZopLeave(this, zop); }
        });
    }

    /** One pane tree: the line's toggle (Zotero's twisty and drag hover call
     *  toggleOpenState, a class field of each tree), the click on the line,
     *  the heading's isContainerEmpty answer. Idempotent (stamped layers and
     *  keys); run at every refresh. */
    _wvGfWireTree(cv: any) {
        const P: any = this;
        const tag = P._wvWireTag();
        // The hidden collections' layer (pane.ts), idempotent under this tag. Until
        // 2026-11-27 it was written again from Zotero's own whenever the slot was not
        // this instance's wrapper -- at every refresh: another plugin's isContainerEmpty
        // over it (Saved Search Folders 1.1) was dropped, its folders drew no twisty (F1).
        try { P._wvHidWrapContainerEmpty(cv, tag); } catch (e) {}
        // An own property of each tree (a class field): restored at teardown.
        wvWrap(cv, "toggleOpenState", GF_LAYER, tag, (orig: any) => function (this: any, index: any) {
            try { const p: any = wvLivePlugin(); if (p && p._wvGfIsFoldHeader(cv, index)) return p._wvGfToggle(cv, true); } catch (e) {}
            return orig.apply(this, arguments);
        });
        // Every layer of Weavero's on this tree: this instance's stub back where
        // another plugin's shutdown put an older one back -- after a Weavero reload, the
        // previous instance's (lib/wrap.ts wvWrapSettle, 2026-11-27, F3). Its rebuild
        // refreshes the tree, which lands here.
        try { wvWrapSettle(cv); } catch (e) {}
        this._wvGfSyncProps(cv);
        const el = cv.domEl;
        if (!el) return;
        const rowAt = (target: any): number => {
            try {
                const row = target && target.closest ? target.closest(".row") : null;
                const pre = String(cv.id) + "-row-";
                const id = row ? String(row.id || "") : "";
                if (!id.startsWith(pre)) return -1;
                const i = parseInt(id.slice(pre.length), 10);
                return isNaN(i) ? -1 : i;
            } catch (e) { return -1; }
        };
        // The line is not selectable: Zotero's row handlers do nothing there.
        // A press then a release on the line is a click on it. The twisty's own
        // mousedown and mouseup stop there (renderItem), so a click on the
        // twisty toggles once, through toggleOpenState.
        wvListen(el, "grpfold:down", "mousedown", (e: any) => {
            try {
                const p: any = wvLivePlugin();
                const st = WV_GF.get(cv);
                if (!p || !st) return;
                st.press = 0;
                if (e.button !== 0 || (Zotero.isMac && e.ctrlKey)) return;
                const i = rowAt(e.target);
                if (i >= 0 && p._wvGfIsFoldHeader(cv, i)) st.press = Date.now();
            } catch (err) {}
        }, false, tag);
        wvListen(el, "grpfold:up", "mouseup", (e: any) => {
            try {
                const p: any = wvLivePlugin();
                const st = WV_GF.get(cv);
                if (!p || !st || !st.press) return;
                const t = st.press;
                st.press = 0;
                if (e.button !== 0 || Date.now() - t > 3000) return;
                const i = rowAt(e.target);
                if (i >= 0 && p._wvGfIsFoldHeader(cv, i)) p._wvGfToggle(cv, true);
            } catch (err) {}
        }, false, tag);
    }

    /** The virtualized tree draws each row's twisty, aria-expanded and the
     *  twisty's own click from its PROPS -- `isContainerEmpty`,
     *  `isContainerOpen`, `onToggleOpenState` -- which CollectionTree.render
     *  passes as they were at its last render (virtualized-table.jsx
     *  VirtualizedTree _addIndentAndTwisty / _setRowAria / toggleOpenState;
     *  Zotero 10 and 11). A wrap of the tree's own member reaches them only at
     *  its next render: after a hot install over a built tree no render came,
     *  the props kept the previous build's isContainerEmpty and the line drew
     *  a spacer (citations.35 on MJT's 11.0-beta.5, 2026-11-22; the runner's
     *  tree had re-rendered on a group notification). Re-render when they
     *  differ, then redraw the rows; teardown does the same, so no Weavero
     *  function stays in the props. */
    _wvGfSyncProps(cv: any) {
        try {
            const props = cv && cv.tree && cv.tree.props;
            if (!props || typeof cv.forceUpdate !== "function") return;
            if (props.isContainerEmpty === cv.isContainerEmpty && props.onToggleOpenState === cv.toggleOpenState) return;
            cv.forceUpdate(() => { try { if (cv.tree) cv.tree.invalidate(); } catch (e) {} });
        } catch (e) { Zotero.debug("[Weavero] group fold: props err: " + e); }
    }

    /** Every pane tree of `win`: each library view's on a Zotero with its own
     *  windows, else the pane's. */
    _wvGfTreesOf(win: any): any[] {
        const out: any[] = [];
        const add = (cv: any) => { if (cv && typeof cv.getRow === "function" && !out.includes(cv)) out.push(cv); };
        for (const v of wvLibraryViews(win)) { try { add(v.collectionsView); } catch (e) {} }
        try { add(win && win.ZoteroPane && win.ZoteroPane.collectionsView); } catch (e) {}
        return out;
    }

    /** A tree built before the class layer (an enable, a reload, the window
     *  open at startup): wired, then folded per its state once loaded. */
    _wvGfAdopt(cv: any) {
        try {
            if (!this._wvGfIsPaneTree(cv)) return;
            const st = this._wvGfStateOf(cv, true, "adopt") as WvGfState;
            this._wvGfWireTree(cv);
            st.adopting = true;
            const after = () => {
                st.adopting = false;
                const p: any = wvLivePlugin();
                if (p) p._wvGfSync(cv, false);
            };
            let w: any = null;
            try { w = typeof cv.waitForLoad === "function" ? cv.waitForLoad() : null; } catch (e) {}
            if (w && typeof w.then === "function") w.then(after, () => {});
            else after();
        } catch (e) { Zotero.debug("[Weavero] group fold: adopt err: " + e); }
    }

    /** The class layer on main window `win` (its own loader's CollectionTree).
     *  Also from the early window listener (tabs.ts _wvWireEarlyRestoreTracing,
     *  a main window's DOMContentLoaded): before its pane builds a tree, so
     *  the first refresh folds -- on Zotero 11 onMainWindowLoad comes only
     *  once the window's first library view has loaded. */
    _wvGfWrapWindowClass(win: any) {
        try {
            if (!win || win.closed || typeof win.require !== "function") return;
            const CT: any = win.require("zotero/collectionTree");
            if (CT && CT.prototype && typeof CT.prototype.refresh === "function") this._wvGfWrapClass(CT.prototype, (this as any)._wvWireTag());
        } catch (e) { Zotero.debug("[Weavero] group fold: class layer err: " + e); }
    }

    /** Wiring-table entry "group-fold": the window's class layer, then the
     *  trees already there (each library tab's on its activation, perView). */
    _wvGfWire(win: any) {
        try {
            if (!win || win.closed) return;
            this._wvGfWrapWindowClass(win);
            for (const cv of this._wvGfTreesOf(win)) this._wvGfAdopt(cv);
        } catch (e) { Zotero.debug("[Weavero] _wvGfWire err: " + e); }
    }

    /** destroy(): every layer and listener off, the folded rows back, the
     *  line as Zotero draws it. Synchronous but for a tree whose rows changed
     *  while folded (a reload, the selection kept by id): the promise. */
    _wvGfTeardown(): Promise<any> {
        const jobs: Promise<any>[] = [];
        for (const w of wvMainWins()) {
            try {
                const CT: any = typeof w.require === "function" ? w.require("zotero/collectionTree") : null;
                if (CT && CT.prototype) for (const m of GF_CLASS_MEMBERS) wvUnwrap(CT.prototype, m, GF_LAYER);
            } catch (e) {}
            for (const cv of this._wvGfTreesOf(w)) {
                try {
                    for (const m of GF_TREE_MEMBERS) wvUnwrap(cv, m, GF_LAYER);
                    if (cv.domEl) { wvUnlisten(cv.domEl, "grpfold:down"); wvUnlisten(cv.domEl, "grpfold:up"); }
                    // The heading's isContainerEmpty answer rides the hidden
                    // collections' wrapper, which this wiring puts on every
                    // library tab's tree; the hidden collections' own teardown
                    // reaches the tab on screen only.
                    try { (this as any)._wvHidUnwrapContainerEmpty(cv); } catch (e) {}
                    // Zotero's own members back in the virtualized tree's props.
                    this._wvGfSyncProps(cv);
                    const st = WV_GF.get(cv);
                    WV_GF.delete(cv);
                    const h = this._wvGfHeaderIndex(cv);
                    if (h < 0) continue;
                    let whole = this._wvGfBlockEnd(cv, h) > h + 1;
                    if (!whole && st && st.stash && st.stash.length) {
                        const k = st.stash.length;
                        cv._rows.splice(h + 1, 0, ...st.stash);
                        const sel = cv.selection;
                        if (sel && sel.selected && typeof sel.selected.clear === "function") {
                            const moved = Array.from(sel.selected as Iterable<number>).map((i) => (i > h ? i + k : i));
                            sel.selected.clear();
                            for (const i of moved) sel.selected.add(i);
                            if (sel.focused > h) sel.focused += k;
                            if (sel.pivot > h) sel.pivot += k;
                        }
                        try { cv._refreshRowMap(); } catch (e) {}
                        whole = true;
                    }
                    cv._rows[h].isOpen = false;
                    if (cv.tree) cv.tree.invalidate();
                    this._wvGfClearAria(cv);
                    if (!whole || (st && st.dirty)) jobs.push(this._wvGfReloadKeep(cv, { settleFeeds: true }).then(() => this._wvGfClearAria(cv)));
                } catch (e) { Zotero.debug("[Weavero] group fold: teardown err: " + e); }
            }
        }
        return Promise.all(jobs).catch(() => {});
    }
}

const _gfDescriptors = Object.getOwnPropertyDescriptors(_GroupFoldMixin.prototype);
delete (_gfDescriptors as any).constructor;
export const groupFoldMethods = _gfDescriptors;
