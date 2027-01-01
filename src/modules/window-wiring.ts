// Per-main-window wiring, ONE ordered list (survey 2026-10-06, step 7, §3.2).
//
// Two paths wire a main window:
//   - onMainWindowLoad, for a window opened while the plugin runs: every
//     entry, in this order (`_wvWireMainWindow(win, "load")`);
//   - init, for the window that was already open (the boot window, or the
//     focused one on enable / reload): the entries marked `both`
//     (`_wvWireMainWindow(win, "init")`). Init's other open windows still
//     take the load path.
// Until this table, init repeated the `both` entries by hand in about fifteen
// "onMainWindowLoad only fires for new windows" loops, and the two lists
// drifted (the Edit > Undo hook and Ctrl+Y existed only in init until 0.21.7).
//
// `load` entries stay load-only on purpose: plugin-wide re-asserts that init
// performs once itself (context menus, theme classes, sidebar re-inject,
// default attachment), the window-identity system (init refreshes every
// window, readers included), the managed-window adoption (a pending spawn
// belongs to the window being loaded), the plugin-upgrade marker reset and
// style re-inject (init does both first thing), and timers aimed at a window
// restoring its tabs.
//
// ORDER MATTERS: entries run in table order. Known constraint: the restore
// tracing layer wraps `Zotero_Tabs.restoreState` BEFORE the managed-window
// adoption suppresses the native pane restore -- the un-suppress puts back
// whatever it saved, so the reverse order would drop the tracing layer.
//
// `views` entries need `ZoteroPane.itemsView` and `collectionsView`, which a
// window opened mid-session does not have yet when onMainWindowLoad runs
// (2026-10-09, see `_wvWhenPaneViewsReady`); they run in place when the views
// exist, else in order once they do.
//
// UNDO moves into the table, one entry at a time (ADR-0001, docs/adr/; GLOSSARY.md
// "unwire"): an entry declares `unwire` ("auto", or a function for what the
// automatic undo cannot see) or `diesWithWindow` (nothing to undo, and why), and
// `_wvUnwireMainWindow` runs the declared undos in REVERSE table order, at the
// window's close (_wvMainWindowTeardown) and at a disable / reload (destroy()).
// Every wire() runs with its entry as the OWNER of the listeners and wrap layers it
// installs (lib/wire-owner.ts): "auto" removes exactly those. Until the last entry
// moves, the others keep their hand-written undo in destroy(), _wvMainWindowTeardown
// or a plugin-wide teardown, allow-listed in test/window-wiring-table.spec.js.
//
// SWITCH GATING (DEC-42, MJT 2026-12-10 "Yes, later list"; built 2026-12-19): an entry
// that declares `gate` (its feature's switch, src/features.ts) is not wired while that
// switch is off, so a switched-off feature costs nothing; a live change wires or unwires it
// in every main window a task later (wvGateNote -> _wvGateSync). An entry is gated only
// when nothing it installs is used while its switch is off (the census and the per-entry
// reasons: scripts/gating-census.mjs, the branch's REPORT).
//
// Guard: test/window-wiring.spec.js (parity of a second window with the
// first, plus the full recording), test/window-wiring-table.spec.js
// (shape, order constraints, onMainWindowLoad = the table, idempotent init,
// every entry's undo declared) and test/window-unwire.spec.js (each migrated
// entry unwired and wired again on a live window).

import { wvSectionOrderWire } from "../lib/section-order";
import { wvGroupOneWindowWire } from "../lib/group-one-window";
import { PANEL_ID } from "./constants";
import { wvUnlisten, wvListenKeys } from "../lib/listen";
import { wvUnwrap, wvWrapLayers } from "../lib/wrap";
import { wvWireOwnerRun, wvWireOwned, wvWireOwnedTake, wvWireOwnedForget } from "../lib/wire-owner";
import { wvItemsTreeEls, wvLibraryViewHooks, wvMainWins, wvNativeWindows, wvWinType } from "../lib/windows";
import { wvMenuIconsWire } from "../lib/menu";
import { wvTypedLetterWire } from "../lib/row-text";
import { wvTipKeysWire } from "../lib/tip-keys";
import { wvTabSessionHooksOn, wvTabSessionHooksOff, wvTabSessionErrText } from "../lib/tab-session";
import { wvTimeout } from "../lib/timers";
import { WV_OLD_SECTION_KEYS } from "./prefs-table";

declare const Zotero: any;

/** One wiring step for a main window. `p` is the plugin running the table
 *  (for a deferred `views` entry: the live plugin at fire time). */
export interface WvMainWire {
    id: string;
    /** "both": load and init paths; "load": load path only. */
    on: "both" | "load";
    /** Needs both pane views (itemsView, collectionsView). */
    views?: boolean;
    /** Acts on a library view without needing it at wiring time: run again, with
     *  the `views` entries, as each library view loads (_wvLibraryViewActivated). On
     *  11.0-beta.7+ that is the only time such an entry meets a new window's FIRST view
     *  too: onMainWindowLoad comes before any view (zotero#6101), so an entry that reads
     *  the view's elements or trees and returns without them needs this or `views`. */
    perView?: boolean;
    /** Skipped on a Zotero with its own windows (wvNativeWindows): Zotero does
     *  this itself. Only with a twin read in zotero#6035; guard
     *  test/native-windows.spec.js lists them. */
    nativeOff?: boolean;
    wire(p: any, win: any): void;
    /** Its undo on one window (ADR-0001). "auto": the listeners (wvListen) and wrap
     *  layers (wvWrap) its wire() installed on that window come off, as recorded
     *  while it ran (lib/wire-owner.ts). A function: its own undo, for what that
     *  record cannot see (state of its own, plain listeners, hand-made wraps); the
     *  recorded listeners and layers still come off after it. Run at the window's
     *  close and at a disable or reload, whatever `on`, `views` and `nativeOff` say:
     *  an undo takes off only what is there. */
    unwire?: "auto" | ((p: any, win: any) => void);
    /** Nothing to unwire, and why (GLOSSARY.md "dies with its window"). */
    diesWithWindow?: string;
    /** The unwire is skipped while Zotero quits (`Services.startup.shuttingDown`):
     *  an undo that only a disable needs, and that would hold up the session save. */
    skipOnShutdown?: boolean;
    /** The unwire is skipped at the WINDOW's close (it still runs at a disable or
     *  reload), and why: something Zotero's own close reads after it has told
     *  plugins (the window dies with the wrap anyway). */
    keepAtClose?: string;
    /** Switch gating (DEC-42): the prefs-table key of the switch of the feature this entry
     *  belongs to (src/features.ts: the feature's `master`, or the master of the feature it
     *  is `partOf`). While the switch is off the entry is not wired -- not at a window's
     *  load, not at init, not for a library view -- so a switched-off feature installs
     *  nothing. Switched off later: its undo runs in every main window at once; on again:
     *  wired at once (a `both` entry; a `load` entry waits for the next window that opens).
     *  The switch reads as `_wvPref(gate)` and its row's own gates (gateOpen below). Needs
     *  an `unwire`. Guards: test/unit/wire-gates.unit.ts (the key is the registry's switch
     *  for the entry), test/window-gate.spec.js (off, on, off again on a live window). */
    gate?: string;
    /** A gated entry whose wiring only shows at Zotero's next render (a wrap on a
     *  renderer): what to draw again once a live switch-on has wired it, in that window.
     *  The feature's own pref observer runs in the change, a task BEFORE the gate pass,
     *  while nothing is wired yet. Not run at a window's load (Zotero renders then). */
    gateRedraw?: WvMainWire["wire"];
}

/** A library view as the per-view hooks read it (elements/libraryView.js). */
interface WvLibView {
    loaded?: boolean;
    _destroyed?: boolean;
    itemsView?: { id?: string } | null;
    collectionsView?: unknown;
    _wvViewWireTag?: string;
}

/** A main window as the per-view hooks read it. */
interface WvViewWin {
    closed?: boolean;
    document: Document;
    ZoteroPane?: { libraryView?: WvLibView | null } | null;
    setTimeout(fn: () => void, ms: number): number;
}

const live = (): any => {
    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
    return p && !p._wvDestroyed ? p : null;
};

// ---- Switch gating (DEC-42) ----
// Per main window wired by this instance: the gated entries NOT wired there now. Created by
// every pass of _wvWireMainWindow, so a window without one was never wired by this instance
// (a live switch leaves it to its own wiring, which reads the switch). Keyed weakly: a
// closed window goes with it.
const GATE_OFF = new WeakMap<object, Set<string>>();
// A gated `views` / `perView` entry switched on in a window is wired for the view on
// screen; the window's other library views (Zotero 11, zotero#6035) get it when they come on
// screen: each switch-on moves the window's number, and _wvLibraryViewActivated wires a
// view whose number is behind it.
const GATE_GEN = new WeakMap<object, number>();
const VIEW_GEN = new WeakMap<object, number>();
// The pref names changed since the last gate pass (one pass a task: Settings' group boxes
// write their switches one by one).
let gatePending: Set<string> | null = null;
const PREF_ROOT = "extensions.zotero.weavero.";

/** The plugin as the gate reads it. */
interface WvGateHost {
    _wvPref(key: string): boolean;
    _wvPrefGateKeys?(key: string): string[];
}

/** The plugin as the gate pass drives it. */
interface WvGateSyncHost extends WvGateHost {
    _wvDestroyed?: boolean;
    _wvCollectionTreeShown(win: unknown): boolean;
    _wvWhenPaneViewsReady(win: unknown, fn: (lp: WvGateHost) => void): void;
}

function gateOffOf(win: object): Set<string> {
    let s = GATE_OFF.get(win);
    if (!s) { s = new Set<string>(); GATE_OFF.set(win, s); }
    return s;
}

/** The pref keys a gate reads: the switch, then its row's masters and gates (closed,
 *  prefs-table.ts _wvPrefGateKeys) -- without the 1.3.x section switches, which nothing
 *  reads any more (WV_OLD_SECTION_KEYS), and the getters the table cannot name ("?"). A
 *  token "a|b" is any one of them. */
function gateKeys(p: WvGateHost, key: string): string[] {
    let more: string[] = [];
    try { if (typeof p._wvPrefGateKeys === "function") more = p._wvPrefGateKeys(key) || []; } catch (e) { /* the switch alone */ }
    return [key].concat(more.filter((k) => !k.startsWith("?") && !WV_OLD_SECTION_KEYS.includes(k)));
}

/** The switch `key` and every gate above it are on. Unreadable: on, as before gating. */
function gateOpen(p: WvGateHost, key: string): boolean {
    try {
        for (const k of gateKeys(p, key)) {
            if (!k.split("|").some((a) => !WV_OLD_SECTION_KEYS.includes(a) && p._wvPref(a))) return false;
        }
        return true;
    }
    catch (e) { return true; }
}

const entryOn = (p: WvGateHost, e: WvMainWire): boolean => !e.gate || gateOpen(p, e.gate);

/** The pref observer heard `data` (a full pref name, index.ts _wvInitPrefObserver): a gate
 *  pass a task later, once for every change of that task. Calls no plugin method here: the
 *  observer's characterization (test/prefs-observer.spec.js) records what one change calls. */
export function wvGateNote(data: string): void {
    if (typeof data !== "string" || !data.startsWith(PREF_ROOT)) return;
    if (gatePending) { gatePending.add(data.slice(PREF_ROOT.length)); return; }
    gatePending = new Set([data.slice(PREF_ROOT.length)]);
    wvTimeout(() => {
        const keys = gatePending;
        gatePending = null;
        try {
            const lp = live();
            if (lp && keys && typeof lp._wvGateSync === "function") lp._wvGateSync(keys);
        }
        catch (e) { Zotero.debug("[Weavero] gate pass err: " + wvTabSessionErrText(e)); }
    }, 0);
}

/** Entry `e`'s wire() on `win`, as the owner of what it installs (lib/wire-owner.ts).
 *  Every path that wires a main-window entry comes through here. */
function wireEntry(p: any, win: any, e: WvMainWire): void {
    const s = Date.now();
    try { wvWireOwnerRun(win, e.id, () => e.wire(p, win)); }
    finally {
        // The init timing log (index.ts init): entries of 1 ms or more, capped.
        const ms = Date.now() - s;
        const t = p && p._wvInitTimes;
        if (ms >= 1 && Array.isArray(t) && t.length < 2000) t.push(["wire " + e.id, ms]);
    }
}

/** Entry `e`'s undo on `win` (ADR-0001): its own unwire if it has one, then the
 *  listeners and layers recorded as its own on that window, newest first -- each
 *  only while it still carries the tag it went on under (another instance's is
 *  never touched). Throws what the entry's own unwire threw, after the rest. */
function unwireEntry(p: any, win: any, e: WvMainWire): void {
    let failed: any = null;
    if (typeof e.unwire === "function") {
        try { e.unwire(p, win); } catch (err) { failed = err; }
    }
    const recs = wvWireOwnedTake(win, e.id);
    for (let i = recs.length - 1; i >= 0; i--) {
        const r = recs[i];
        if (!r.target) continue;   // not this window's (a label only)
        try {
            if (r.kind === "listen") {
                const cur = wvListenKeys(r.target).find((k) => k.key === r.key);
                if (cur && cur.tag === r.tag) wvUnlisten(r.target, r.key);
            }
            else if (r.layer && wvWrapLayers(r.target, r.key).some((l) => l.layer === r.layer && l.tag === r.tag)) {
                wvUnwrap(r.target, r.key, r.layer);
            }
        }
        catch (err) { if (!failed) failed = err; }
    }
    if (failed) throw failed;
}

export const WV_MAIN_WIRES: WvMainWire[] = [
    // Each main window follows the theme for itself (index.ts _wvUiThemeWatch). First: before what reads the theme.
    { id: "theme-watch", on: "load", unwire: (p, win) => { p._wvUiThemeUnwatch(win); }, wire: (p, win) => { p._wvUiThemeWatch(win); },
        keepAtClose: "the close lets it go itself (_wvMainWindowTeardown)" },
    // Issue #35 (macOS Dock reopen): a main window created MID-SESSION
    // restores its tabs outside the startup guard-lift pipeline, and nothing
    // re-applied the group visuals there -- tabs knew their group ("Remove
    // from Tab Group" showed) but chips never rendered. Idempotent re-applies
    // on a widening schedule: the claim pass re-stamps members from the
    // preserved shadow as tabs arrive.
    { id: "tab-groups-reapply", on: "load", wire: (p, win) => {
        for (const ms of [2000, 5000, 15000]) {
            win.setTimeout(() => {
                try {
                    if (p._wvDestroyed || win.closed) return;
                    p._applyTabGroups(win);
                } catch (e) {}
            }, ms);
        }
    } },
    // Ctrl+Shift+T -> reopen last closed reader window / group (falls through
    // to Zotero's native tab-undo when Weavero's stack is empty).
    { id: "reopen-closed-shortcut", on: "both", unwire: "auto", wire: (p, win) => p._wvWireReopenClosedShortcut(win) },
    // Catch `zotero://open...&wvpos=...` arriving from OUTSIDE Zotero:
    // commandLineHandler routes those to ZoteroPane.loadURI, which Weavero's
    // own link surfaces bypass entirely.
    // A hand-made wrap of ZoteroPane.loadURI (url.ts): its own undo puts the native back.
    { id: "loaduri-hook", on: "both", unwire: (p, win) => p._wvUnwireLoadURIHook(win), wire: (p, win) => p._wvWireLoadURIHook(win) },
    // Auto-default marker: the ItemTree class is per-window, so a NEW
    // window's renderer needs its own patch.
    { id: "defatt-marker", on: "both", views: true, wire: (p) => p._wvWireDefattMarker() },
    // Session-save hardening: base types for -loading tabs.
    // Kept through the window's close: Zotero 11.0-beta.7 (zotero#6101) calls
    // onMainWindowUnload INSIDE ZoteroPane.destroy(), BEFORE destroy() reads the
    // window's state for the session (zoteroPane.js destroy: the hook, then
    // `this.getState()`). Unwired there, the People tab went into Zotero's session
    // and the next start lost every tab after it (MJT, 2026-12-03, 29 tabs).
    // Then the Researchers tab a plugin reload recorded comes back at once (people.ts
    // _wvPeopleTabsFilterOn; it waits for this filter).
    { id: "tabs-getstate", on: "both", unwire: "auto",
        wire: (p, win) => { p._wvPatchTabsGetState(win); try { p._wvPeopleTabsFilterOn(win); p._wvSgTagMenu(win); p._wvSgRestoreSoon(0); p._wvLoRestoreSoon(0); } catch (e) {} },
        keepAtClose: "ZoteroPane.destroy() saves the window's tabs after the unload hook (zotero#6101)" },
    // Zotero's restoreState hook for Weavero's tab types (lib/tab-session.ts): a session
    // file that already holds a People tab restores every other tab (Zotero's loop ended
    // at it, MJT 2026-12-03). Also put on as the window's DOM exists
    // (tabs.ts _wvWireEarlyRestoreTracing), before Zotero restores the window's tabs.
    // And the undoClose hook: Ctrl+Shift+T reopens a closed Researchers tab (people.ts
    // _wvPeopleTabReopen), Suggested tab (suggested.ts _wvSgReopen) or Library Overview tab (libover.ts _wvLoReopen; through the live
    // plugin; GUI exploration A3, 2026-12-13).
    // And those that take these tabs to another window (page-tabs.ts _wvPtHooks).
    { id: "tab-session-hooks", on: "both", unwire: (_p, win) => wvTabSessionHooksOff(win),
        wire: (p, win) => {
            wvTabSessionHooksOn(win, p._wvWireTag(), (w: unknown, index: number, type: string) => {
                const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                if (type === "wvlibover") return lp && typeof lp._wvLoReopen === "function" ? lp._wvLoReopen(w, index) : Promise.resolve(false);
                if (type === "wvsuggested") return lp && typeof lp._wvSgReopen === "function" ? lp._wvSgReopen(w, index) : Promise.resolve(false);
                return lp && typeof lp._wvPeopleTabReopen === "function" ? lp._wvPeopleTabReopen(w, index) : Promise.resolve(false);
            }, p._wvPtHooks(win));
        } },
    // Multi-main-window fix: ignore other windows' tab-select notifier events
    // in this window's <item-details> (they froze the pane).
    { id: "itemdetails-tabselect", on: "both", nativeOff: true, wire: (p, win) => p._wvPatchItemDetailsTabSelect(win) },
    // Weavero's sections whose redraw Zotero put aside while their tab was hidden, drawn
    // when it is selected again. After the entry above: its patch is under this layer.
    // Per view too: Zotero defines <item-details> when the first one is made, on
    // 11.0-beta.7 after onMainWindowLoad.
    { id: "owed-sections", on: "both", perView: true, unwire: "auto", wire: (p, win) => p._wvWireOwedSections(win) },
    // The item pane's sections put in order with the fewest moves (lib/section-order.ts; installs nothing on a Zotero whose code differs). Per view: as the line above.
    { id: "section-order", on: "both", perView: true, unwire: "auto", wire: (p, win) => wvSectionOrderWire(win, p._wvWireTag()) },
    // Window-type glyph in the OS title (opt-in) + per-window taskbar icon
    // (Windows; Chrome-profile-style badge). Init: _wvRefreshTitleGlyphs /
    // _wvRefreshWindowIcons over every window.
    { id: "title-glyph", on: "load", wire: (p, win) => p._wvApplyTitleGlyph(win) },
    { id: "window-icon", on: "load", wire: (p, win) => p._wvApplyWindowIcon(win) },
    // Ctrl+T -> "open a library item" picker (reader windows wire theirs at
    // strip build).
    // A plain keydown listener kept on the window (pane.ts `_wvMainNewTabKeyH`): its own undo.
    { id: "new-tab-shortcut", on: "both", nativeOff: true, unwire: (p, win) => p._wvUnwireMainNewTabShortcut(win), wire: (p, win) => p._wvWireMainNewTabShortcut(win) },
    // Gated (DEC-42): its key handler did nothing with the switch off (_wvMultiMainOn).
    { id: "new-window-shortcut", on: "both", nativeOff: true, gate: "newMainWindow", unwire: "auto", wire: (p, win) => p._wvWireNewWindowShortcut(win) },
    // Ctrl/Cmd+Enter in the items list: the selected item beside (open-where.ts).
    { id: "open-beside-key", on: "both", unwire: "auto", wire: (p, win) => p._wvWireOpenBesideKey(win) },
    // On a Zotero with its own windows too (the port, MJT 2026-11-07): there
    // Shift+click is Zotero's, the rest of the routes Weavero's.
    { id: "advsearch-new-window", on: "both", wire: (p, win) => p._wvWireAdvSearchNewWindow(win) },
    { id: "collections-pane-toggle", on: "both", perView: true, wire: (p, win) => p._wvApplyCollectionsPaneToggle(win) },
    // Feeds (feeds.ts): the items view's sort answers in a feed view -- the
    // Relevance column first, a clicked column kept -- hence `views`; each
    // further library tab has its own view.
    { id: "feeds-sort", on: "both", views: true, perView: true, wire: (p, win) => p._wvFdWireView(win) },
    // Feeds (feeds-graphical.ts): the window's Abstract section draws a feed
    // abstract without the pictures the Graphical Abstract section shows (its
    // abstract-box class, one per window).
    { id: "feeds-graphical", on: "both", wire: (p, win) => p._wvGaWire(win) },
    // Multi-line titles: each window's items tree, hence `views`.
    { id: "title-lines", on: "both", views: true, wire: (p, win) => p._wvApplyTitleLines(win) },
    // Expanding a row at the bottom shows its children (expand-scroll.ts): each
    // window's items trees, hence `views`.
    // Gated (DEC-42): its layer passed every toggle through with the switch off.
    { id: "expand-scroll", on: "both", views: true, gate: "expandScroll",
        unwire: (p, win) => p._wvRemoveExpandScroll(win), wire: (p, win) => p._wvApplyExpandScroll(win) },
    // WV-TEMP-LETTER: a letter typed in the items list no longer builds every row whole
    // (lib/row-text.ts; installs nothing once Zotero's row functions read otherwise).
    { id: "typed-letter", on: "both", views: true, unwire: "auto", wire: (p, win) => wvTypedLetterWire(win, p._wvWireTag()) },
    // The Tag Selector's handle (issue #58): its filter mark follows the
    // items view's refresh signal, hence `views`.
    { id: "tag-selector-handle", on: "both", views: true, wire: (p, win) => p._wvApplyTagSelectorHandle(win) },
    // Each window's own Tag Selector class, handed back to the shared
    // `Zotero.TagSelector` when the window that owns it closes (onMainWindowUnload;
    // a Zotero bug with more than one main window, 2026-10-17).
    { id: "tag-selector-class", on: "both", nativeOff: true, wire: (p, win) => p._wvTagSelectorClassKeep(win) },
    // WV-TEMP-134330: the Tag Selector scoped to the rows the items view
    // shows, until Zotero's setTagScope does it itself (then it installs nothing).
    { id: "tag-scope-rows", on: "both", perView: true, wire: (p, win) => p._wvWireTagScopeRowsFix(win) },
    // WV-TEMP-134317: View > Layout shows the Tag Selector again with the tags the list
    // is still filtered by selected (upstream register #30; upstream-fixes.ts; installs
    // nothing once toggleTagSelector clears or keeps them). `views`: on a Zotero with
    // library views its gate reads the view's own toggleTagSelector.
    { id: "tag-reshow", on: "both", views: true, wire: (p, win) => p._wvWireTagReshowFix(win) },
    // WV-TEMP-134361: the collection whose id equals its library's id may be
    // dropped on the library row (upstream register #35; installs nothing once
    // Zotero compares the dragged id against collection rows only).
    { id: "collection-drop-lib", on: "both", perView: true, wire: (p, win) => p._wvWireCollectionDropFix(win) },
    // WV-TEMP-133075: the item pane jumps after an Info edit when the focus moves to a
    // field near its bottom edge (upstream-fixes.ts; installs nothing once the Info
    // box's render no longer restores the focus inside its block layout).
    { id: "pane-jump", on: "both", wire: (p, win) => p._wvWirePaneJumpFix(win) },
    // WV-TEMP-INFOROWS (#92): plugins' Info rows lost when the Info section moves
    // (upstream-fixes.ts; installs nothing once Zotero's Info box resets its mark).
    { id: "info-rows", on: "both", unwire: "auto", wire: (p, win) => p._wvWireInfoRowsFix(win) },
    // Researchers' authors marked in the Info section (people-cmark.ts).
    // Gated (DEC-42): with Researchers off, its layer on the window's info-box class ran on
    // every Info render, and its two capture listeners heard every click of the window.
    { id: "people-cmark", on: "both", gate: "enablePeople", unwire: (p, win) => p._wvPpCmarkUnwire(win), wire: (p, win) => p._wvPpCmarkWire(win) },
    // WV-TEMP-134893 (upstream-fixes.ts): a feed abstract blank after the item
    // pane's sections moved; the window's abstract-box prototype.
    { id: "feed-abstract", on: "both", wire: (p, win) => p._wvWireFeedAbstractFix(win) },
    // WV-TEMP-134893b (upstream-fixes.ts): a feed abstract blank for good after the
    // sections moved while its browser loaded; each Abstract section takes Weavero's copy
    // of its wait (installs nothing once Zotero's own wait ends on a removed browser).
    { id: "feed-abstract-load", on: "both", wire: (p, win) => p._wvWireFeedLoadFix(win) },
    // WV-TEMP-134893c (upstream-fixes.ts): a feed abstract blank when its item is shown
    // again after a regular item discarded its browser out of view.
    { id: "feed-abstract-discard", on: "both", unwire: (p, win) => p._wvUnwireFeedDiscardFix(win), wire: (p, win) => p._wvWireFeedDiscardFix(win) },
    // WV-TEMP-FEEDHEAD (upstream-fixes.ts): no Zotero crash when the item pane renders a
    // feed item under a non-feed row (a refresh landing across a collection switch); the
    // window's item-pane prototype.
    { id: "feed-head", on: "both", wire: (p, win) => p._wvWireFeedHeadFix(win) },
    // WV-TEMP-MENUSQ (upstream-fixes.ts): Zotero's collection menu draws empty squares
    // for Open in New Tab / New Window and Mark Feed as Read; one sheet per window.
    { id: "menu-squares", on: "both", unwire: (p, win) => p._wvUnwireMenuSquaresFix(win), wire: (p, win) => p._wvWireMenuSquaresFix(win) },
    // WV-TEMP-INTROCRASH (upstream-fixes.ts): Zotero 10 crashes when a main window closes
    // while its items list loads over an empty library -- the intro text written into the
    // closed window. Each window's own items-list class (one loader per window); Zotero 10
    // and older only.
    { id: "intro-crash", on: "both", wire: (p, win) => p._wvWireIntroCrashFix(win) },
    // In a feed view, the Advanced Search's field menus offer only the conditions a feed
    // item can match (advsearch-feed.ts, MJT 2026-11-22); the window's zoterosearchcondition
    // class (one per window; every library tab's rows). perView: a class that came late
    // is found as a view loads.
    { id: "adv-search-feed", on: "both", perView: true, wire: (p, win) => p._wvAdvFeedWire(win) },
    // WV-TEMP-114534 (upstream-fixes.ts): with no item selected in a feed or the Feeds
    // row, the side navigation lists only a feed item's sections; the window's
    // item-pane-sidenav and item-pane classes (one per window, every library tab's pane).
    // Before "item-count-breakdown" or after it alike: that one wraps the pane's
    // setItemPaneMessage, this one its renderMessage.
    { id: "sidenav-feed", on: "both", wire: (p, win) => p._wvWireSidenavFeedFix(win) },
    // WV-TEMP-SIDEPRESS (upstream-fixes.ts): a press on a side navigation's icon moves
    // nothing in the pane; the window's item-pane-sidenav elements, the later ones too.
    { id: "sidenav-press", on: "both", unwire: (p, win) => p._wvUnwireSidenavPressFix(win), wire: (p, win) => p._wvWireSidenavPressFix(win) },
    // WV-TEMP-124063: an annotation the reader shows read-only (stored in the PDF, or
    // of an attachment the user may not edit) cannot be deleted from the items list
    // (upstream-fixes.ts; installs nothing once canDeleteSelectedItems checks it).
    { id: "ext-ann-delete", on: "both", wire: (p, win) => p._wvWireExtAnnDeleteFix(win) },
    // WV-TEMP-99239: after Delete Page in the reader, the PDF is indexed again, so its
    // page count and searchable words match the file (upstream-fixes.ts; a wrap of the
    // Zotero.PDFWorker singleton -- idempotent per instance, so any window wires it --
    // installs nothing once deletePages updates the full-text record itself).
    { id: "page-count", on: "both", wire: (p) => p._wvWirePageCountFix() },
    // Weavero's item-pane sections right after Zotero's own, before other plugins',
    // when the window's saved section order does not hold them yet (backlinks.ts
    // _wvSidenavPlaceOurs; MJT 2026-11-19). The user's own order wins after that.
    { id: "sidenav-place", on: "both", wire: (p, win) => p._wvSidenavPlaceSoon(win) },
    // Weavero's Fluent file into the window (the Backlinks section's header
    // and sidenav are l10n ids; issue #60). `refresh`: replace a link an older
    // build left behind (a stale link blanks the window's strings).
    { id: "backlinks-ftl", on: "both", wire: (p, win) => p._wvBlEnsureFtl(win, true) },
    // WV-TEMP-6023: an expanded row stays where it was (zotero/zotero#6023,
    // PR #6049 mirrored; upstream register #24; installs nothing once
    // Zotero's own scroll save changes).
    { id: "tree-scroll-anchor", on: "both", views: true, wire: (p, win) => p._wvWireTreeScrollAnchorFix(win) },
    // WV-TEMP-REG37: a window that cannot show the pinned section no longer
    // clears the pin for every window (upstream register #37).
    { id: "pin-defer", on: "both", views: true, wire: (p, win) => p._wvWirePinDeferFix(win) },
    // WV-TEMP-131000: an item pane scrolled to its bottom stops there instead
    // of creeping down 1 px per scroll event (upstream register #40; installs
    // nothing once Zotero's scroll handler stops adding the integer
    // clientHeight). The context panes created later: the pane observer.
    // perView (this and the item-pane entries below): a library tab opened later
    // has its own item pane on a Zotero with its own windows (zotero#6035).
    { id: "item-pane-creep", on: "both", perView: true, wire: (p, win) => p._wvWireItemPaneCreepFix(win) },
    // WV-TEMP-134490: a preview page that loads after Zotero's one-second
    // cutoff is fitted when it arrives (upstream register #42; installs
    // nothing once ReaderPreview._open waits for the document). Before
    // stale-preview: this one wraps the element class, that one instances.
    { id: "preview-fit", on: "both", perView: true, wire: (p, win) => p._wvWirePreviewFitFix(win) },
    // WV-TEMP-REG41: the Attachments section hides the previous item's
    // preview and rows until it has drawn the new item's (upstream register
    // #41; installs nothing once Zotero's sync render() touches them). The
    // context panes created later: the pane observer.
    { id: "stale-preview", on: "both", perView: true, wire: (p, win) => p._wvWireStalePreviewFix(win) },
    // WV-TEMP-134569: the pinned section stays at the top while a section
    // above it changes height (upstream register #43 / #44, forum 113626's
    // resize; installs nothing once Zotero's item pane watches its sections'
    // sizes). The context panes created later: the pane observer.
    { id: "pin-anchor", on: "both", perView: true, wire: (p, win) => p._wvWirePinAnchorFix(win) },
    // Pinned section headers in the item pane (Extras; 2026-11-03).
    { id: "sticky-heads", on: "both", perView: true, wire: (p, win) => p._wvApplyItemPaneStickyHeads(win) },
    // A section locked at the bottom of the item pane (pane-lock.ts, MJT 2026-11-22):
    // the padlocks, the side navigation's entries, the per-view lock. The reader
    // tabs' context panes created later: the pane observer.
    { id: "pane-lock", on: "both", perView: true, wire: (p, win) => p._wvPaneLockWire(win) },
    // The pinned section and open sections per main window (the first keeps
    // Zotero's own settings; pane.ts _wvWireWindowPanePrefs). The managed
    // init wires a new window itself; this entry covers a reload.
    { id: "window-pane-prefs", on: "both", views: true, nativeOff: true, wire: (p, win) => p._wvWireWindowPanePrefs(win) },
    // WV-TEMP-133039: Zotero 896a3f829's stuck drop-row clear, backported
    // until a Zotero carries it (then it installs nothing).
    { id: "stuck-drop-row", on: "both", views: true, wire: (p, win) => p._wvWireStuckDropRowFix(win) },
    { id: "pane-drag-no-collapse", on: "both", perView: true, wire: (p, win) => p._wvApplyPaneDragNoCollapse(win) },
    { id: "collections-tree-aids", on: "both", views: true, wire: (p, win) => p._wvApplyCollectionsTreeAids(win) },
    // Hidden collections: per window (the store loads once, then refreshes
    // every window that has something hidden). Retries on its own until the
    // collections tree exists.
    { id: "hidden-collections", on: "both", perView: true, wire: (p, win) => { p._wvHidApply(win); p._wvHidLoad(); } },
    // The Group Libraries line folds (group-fold.ts): a layer on the window's
    // CollectionTree class, so a tree built later folds from its first refresh
    // (no `views`: on Zotero 9/10 this runs before the pane's trees exist),
    // and the trees already there; each further library tab's on its view.
    { id: "group-fold", on: "both", perView: true, wire: (p, win) => p._wvGfWire(win) },
    // Folders for saved searches (search-folders.ts): a layer on the window's
    // CollectionTree class regroups a library's saved searches under folders Weavero
    // keeps; each pane tree's folder toggle, clicks and right-click; the collection
    // menu's Move to Folder.
    { id: "search-folders", on: "both", perView: true, wire: (p, win) => p._wvSfWire(win) },
    // The bookmarks layout of the collections column (bm-layouts.ts, a trial switched in
    // Settings): the shown layout's parts and the shared list (bookmarks-pane.ts) in each
    // library view's column, the window's state on them; a change of layout places the
    // Bookmarks and Researchers buttons again.
    // `views`: the column is a library view's; each further library tab builds its own.
    { id: "bookmarks-layout", on: "both", views: true, perView: true, wire: (p, win) => p._wvBmLayoutWire(win) },
    // The funnel above the collections pane (coll-funnel.ts): its sheet, a button in each library
    // view's collections toolbar; no layer of its own: the rows it takes out go through the hidden
    // collections' `wv-hid` layers (entry "hidden-collections"), its marks through the Group
    // Libraries fold's class layer (entry "group-fold").
    // `views`: the toolbar is a library view's; each further library tab gets its button. Its
    // undo gives every tree its rows back -- not while Zotero quits.
    { id: "coll-funnel", on: "both", views: true, perView: true, skipOnShutdown: true, gate: "collectionsFunnel",
        unwire: (p, win) => { p._wvCfUnwireWin(win); }, wire: (p, win) => p._wvCfWire(win) },
    // The open Collections and Libraries Managers name their window once
    // there are several: a window opening changes the count (the title is
    // re-read). Load-only: init's window was open already. (Lived in
    // onMainWindowLoad beside the table from dev.112 to dev.117; the table
    // spec caught it in the release gate, 2026-10-21.)
    { id: "hid-mgr-titles", on: "load", wire: (p) => p._wvHidMgrRefreshTitles() },
    // Legacy by-position window titles -> each window's own state, once,
    // after the startup restore has rebuilt the windows.
    { id: "title-migration", on: "load", wire: (p, win) => {
        if (!p._wvTitleMigrationArmed && !Zotero.Prefs.get("weavero.windowTitlesMigrated", true)) {
            p._wvTitleMigrationArmed = true;
            win.setTimeout(() => { try { const lp = live(); if (lp) lp._wvMigrateIndexTitles(); } catch (e) {} }, 20000);
        }
    } },
    { id: "collections-search-toggle", on: "both", perView: true, wire: (p, win) => p._wvWireCollectionsSearchToggle(win) },
    { id: "collection-tree-gestures", on: "both", perView: true, wire: (p, win) => p._wvWireCollectionTreeGestures(win) },
    { id: "menu-ghost-workaround", on: "both", wire: (p, win) => p._wvWireMenuGhostWorkaround(win) },
    // Weavero's menu icons load at once: Firefox 153's lazy menu icons can stay
    // blank in a popup (lib/menu.ts wvMenuImage, Mozilla bug 2084270; MJT
    // 2026-12-02). Guard: test/menu-icons-eager.spec.js.
    { id: "menu-icons-eager", on: "both", unwire: "auto", wire: (p, win) => wvMenuIconsWire(win, p._wvWireTag()) },
    // The shortcut in the tooltips of Zotero's reader toolbar (lib/tip-keys.ts).
    { id: "reader-tip-keys", on: "both", unwire: "auto", wire: (p, win) => wvTipKeysWire(win, p._wvWireTag()) },
    // Zotero's progress window (Find Full Text, Retrieve Metadata) opens from whichever main
    // window was focused last: each one carries the layer (progress-window.ts).
    // Gated (DEC-42): with the setting off its layer passed every openDialog through. A
    // progress window it opened keeps its own layer and handlers (they read the setting).
    { id: "progress-window", on: "both", gate: "progressWindowButtons", unwire: "auto", wire: (p, win) => p._wvWireProgressWindow(win) },
    // Gated (DEC-42): its capture keydown listener heard every key of the window with the
    // setting off. A hand-wired listener (not wvListen): the document's own unwire takes it off.
    { id: "reader-find-key", on: "both", gate: "readerCtrlF", unwire: (_p, win) => { const d = win && win.document; if (d && d._wvReaderFindUnwire) d._wvReaderFindUnwire(); }, wire: (p, win) => p._wvWireReaderFindKey(win) },
    // WV-TEMP-134355: a lost lookup-engine icon is downloaded again when the
    // user first opens the Locate menu, never at startup.
    { id: "locate-icons-first-use", on: "both", unwire: "auto", wire: (p, win) => p._wvWireLocateIconsFirstUse(win) },
    { id: "column-picker-mark", on: "both", unwire: "auto", wire: (p, win) => p._wvWireColumnPickerMark(win) },
    // A hand-made wrap of the window's XULPopupElement.prototype (macOS): its own undo.
    { id: "column-picker-native-fix", on: "both", unwire: (p, win) => p._wvUnwireColumnPickerNativeFix(win), wire: (p, win) => p._wvWireColumnPickerNativeFix(win) },
    { id: "items-cross-window-drop", on: "both", nativeOff: true, unwire: "auto", wire: (p, win) => p._wvWireItemsCrossWindowDrop(win) },
    // Edit > Undo hook + the reader's Ctrl+Y (until 0.21.7 only the init loop
    // wired them: a window opened later had neither).
    { id: "edit-undo-menu", on: "both", wire: (p, win) => p._wvWireEditUndoMenu(win) },
    // View -> Layout follows the tab (zotero#2814): the reader's panes in a
    // reader / note tab, Zotero's library items there hidden.
    // Gated (DEC-42): with the setting off its four hidden items and the popup's listeners
    // stayed in View > Layout. The reader-window table's entry is not gated.
    { id: "layout-menu", on: "both", gate: "readerLayoutMenu", unwire: (p, win) => p._wvUnwireLayoutMenu(win), wire: (p, win) => p._wvWireLayoutMenu(win) },
    // Per-window taskbar identity (pref-gated, default off). Init:
    // _wvRefreshWindowTaskbarIdentities.
    { id: "taskbar-identity", on: "load", wire: (p, win) => p._wvApplyWindowTaskbarIdentity(win) },
    // Taskbar badge via the poison ledger (NEVER the raw apply: it bypasses
    // the settle gate and the leak bookkeeping -- this call was the
    // unexplained gate-bypassing set in the 2026-07-14 boot log). Init:
    // _wvRefreshTaskbarOverlays.
    { id: "overlay-badge", on: "load", wire: (p, win) => p._wvOvSetBadge(win, "main-window-load") },
    { id: "overlay-focus-follow", on: "load", wire: (p, win) => p._wvWireOverlayFocusFollow(win) },
    // Restore breadcrumbs: log restoreState inputs/outputs + early closes.
    // BEFORE managed-window (see ORDER MATTERS above).
    // The window by its place, never its name (a custom window title is the user's).
    { id: "restore-trace-mark", on: "load", wire: (p, win) => p._wvTrace("onMainWindowLoad: main window #" + (p._wvWindowIndex ? p._wvWindowIndex(win) + 1 : "?")) },
    { id: "restore-tracing", on: "both", wire: (p, win) => p._wvWireRestoreTracing(win) },
    { id: "managed-window", on: "load", nativeOff: true, wire: (p, win) => p._wvAdoptPendingDevWindow(win) },
    // What the file of the windows gets of this one as it closes (window-closing.ts).
    { id: "window-closing", on: "both", nativeOff: true, unwire: "auto", wire: (p, win) => p._wvWindowClosingWire(win) },
    // Scope this window's context pane to its OWN tabs, so a reader-tab select
    // in another window can't show its item pane here (applies to every main
    // window -- the anchor leaks too; no-op single-window).
    { id: "context-pane-guard", on: "both", nativeOff: true, wire: (p, win) => p._wvGuardContextPaneCrossWindow(win) },
    // Stop a new collection from stealing the selection in every window (only
    // the acting window should follow it). Zotero 11 does it itself: the window used last.
    { id: "collection-select-guard", on: "both", views: true, nativeOff: true, wire: (p, win) => p._wvGuardCollectionSelectCrossWindow(win) },
    // Re-evaluate the anchor dot on every window (count changed -> a newly-
    // opened 2nd window reveals the dot on the anchor).
    { id: "main-window-indicators", on: "load", wire: (p) => p._wvUpdateAllMainWindowIndicators() },
    // A previous instance's handlers on THIS window (the other main windows
    // keep theirs, #17), its URL-title restorer on the items tree (defends
    // against Zotero's overflow handler stripping our title; see
    // `_setupTreeClickDelegate`), its DOM markers (plugin-upgrade recovery:
    // `data-wv-related-rendered` / `data-wv-ctx-wired` left on related-box
    // rows made the new code skip them, their handlers tied to dead
    // closures), its leftover popup panel. Init does the same for the boot
    // window first thing.
    { id: "previous-instance-teardown", on: "load", wire: (p, win) => {
        p._teardownTreeClickDelegate(win);
        p._teardownItemsListContextMenu();
        p._teardownCollectionsContextMenu(win);
        p._teardownTabsMenuLibrarySort(win);
        p._teardownLibrariesBoxHighlight(win);
        p._teardownPaneObserver(win);
        try {
            const doc = win && win.document;
            for (const tree of (doc ? wvItemsTreeEls(doc) : [])) {
                wvUnlisten(tree, "urlTitle:mouseover");
                if (tree._wvUrlTitleListener) {   // builds before the keyed wiring
                    tree.removeEventListener("mouseover", tree._wvUrlTitleListener);
                    delete tree._wvUrlTitleListener;
                }
            }
        } catch (e) {}
        try { p._resetStaleMarkers(win && win.document); } catch (e) {}
        try {
            const oldPanel = win && win.document && win.document.getElementById(PANEL_ID);
            if (oldPanel) oldPanel.remove();
        } catch (e) {}
    } },
    // Inject into THIS window's document -- `injectStyles()` targets
    // `Zotero.getMainWindow()` (the most-recently-focused window), which is
    // wrong for a BACKGROUND window: the focused window got the styles twice
    // and this one got none.
    { id: "styles", on: "load", wire: (p, win) => {
        try { p.injectStylesInto(win && win.document); }
        catch (e) { p.injectStyles(); }
    } },
    // perView: each library tab's tree gets the marking observer and the tooltip
    // (zotero#6035; until 2026-11-07 only the window's first tab had them).
    { id: "tree-click-delegate", on: "both", perView: true, wire: (p, win) => p._setupTreeClickDelegate(win) },
    // Weavero's tooltip on a cut count cell: the 500 ms / hide-on-move /
    // show-again rule, in the numbers' colours (count-popups.ts).
    { id: "count-tooltip", on: "both", perView: true, wire: (p, win) => p._wvWireCountTip(win) },
    { id: "items-list-context-menu", on: "load", wire: (p) => p._setupItemsListContextMenu() },
    { id: "collections-context-menu", on: "load", wire: (p) => p._setupCollectionsContextMenu() },
    { id: "tab-external-repositioner", on: "both", wire: (p, win) => p._setupTabExternalRepositioner(win) },
    // Split view: two tabs side by side (tab-split.ts): the style, the layer,
    // Zotero's unload check and context-pane handler, the splits of a restart.
    { id: "tab-split", on: "both", wire: (p, win) => p._wvTabSplitWire(win) },
    { id: "multi-open-consolidation", on: "both", wire: (p, win) => p._wvSetupMultiOpenConsolidation(win) },
    { id: "bookmarks-toolbar-button", on: "both", perView: true, wire: (p, win) => {
        if (p._getEnableLibraryBookmarks()) p._setupBookmarksToolbarButton(win);
    } },
    // The Researchers button after Bookmarks in the collections toolbar (people-toolbar.ts,
    // MJT 2026-11-27). `views`: a window opened mid-session gets its toolbar with its library
    // view; `perView`: each library tab has a toolbar of its own (zotero#6035). Its undo
    // takes the buttons and their menu away (the listeners are on the buttons).
    { id: "people-toolbar-button", on: "both", views: true, perView: true, gate: "enablePeople",
        unwire: (p, win) => p._wvPpTbRemove(win), wire: (p, win) => p._wvPpTbWire(win) },
    // The Suggested button beside it (suggested-toolbar.ts, MJT 2026-12-26 11:20), in the same way.
    { id: "suggested-toolbar-button", on: "both", views: true, perView: true, gate: "suggestedTab",
        unwire: (p, win) => p._wvSgTbRemove(win), wire: (p, win) => p._wvSgTbWire(win) },
    { id: "pane-observer", on: "both", wire: (p, win) => p._setupPaneObserver(win) },
    // The default attachment in the item pane (attachments.ts, MJT
    // 2026-11-19): the right-click on an Attachments / Notes row, the
    // window's Attachments class ordering the default first, the marks drawn
    // so far (the pane observer above draws the rest).
    // Gated (DEC-42): with the feature off, its contextmenu listener heard every right-click
    // of the window and its layer ran on every Attachments render.
    // Switched on live, Zotero draws the sections again for the order (gateRedraw).
    { id: "defpane", on: "both", gate: "enableDefaultChild", unwire: (p, win) => p._wvDefPaneUnwire(win), gateRedraw: (p, win) => p._wvDefPaneRefresh(win), wire: (p, win) => p._wvDefPaneWire(win) },
    // Merging duplicates: the newest item first and the master (merge-order.ts,
    // WV-TEMP-3884; MJT 2026-12-03). A layer on the window's own merge pane class;
    // perView: Zotero 11 defines it with the window's first library view. Its undo
    // puts an open merge back in Zotero's order, then the layer comes off.
    { id: "merge-newest", on: "both", perView: true, gate: "mergeNewestFirst", unwire: (p, win) => p._wvMergeOrderUnwire(win), wire: (p, win) => p._wvMergeOrderWire(win),
        keepAtClose: "the class dies with its window; reordering a pane of a closing window is wasted work (Zotero 11 runs the unload inside ZoteroPane.destroy())" },
    // The Abstract section's first four lines, then More (abstract-lines.ts): a layer on the window's own abstract box
    // class (perView as merge-newest), its sheet, two listeners.
    { id: "abstract-lines", on: "both", perView: true, gate: "abstractFourLines", unwire: (p, win) => p._wvAbs4Unwire(win), wire: (p, win) => p._wvAbs4Wire(win) },
    // Not Duplicates (nondup.ts, MJT 2026-12-04): the button beside Zotero's Merge
    // button, a layer on the window's own merge pane class (perView as merge-newest).
    { id: "nondup-pane", on: "both", perView: true, unwire: (p, win) => p._wvNdPaneUnwire(win), wire: (p, win) => p._wvNdPaneWire(win),
        keepAtClose: "the class dies with its window (as merge-newest)" },
    // perView: the bar, the button and the tree observer go into a library view. On
    // 11.0-beta.7 a new window has none yet at onMainWindowLoad, and nothing called this
    // again: no window opened there had the filter (2026-12-03). One bar per window: a
    // further view finds it there and _wvFilterViewShown moves it.
    { id: "items-list-filter", on: "both", perView: true, wire: (p, win) => p._setupItemsListFilter(win) },
    // The view half again once the view exists (the panel's wv-filter-bar
    // guard stops a second _setupItemsListFilter before it).
    { id: "items-list-filter-view", on: "both", views: true, wire: (p, win) => p._wvWireItemsFilterView(win) },
    // WV-TEMP-132551: an expand or collapse in the items list redraws "N items in this
    // view" (upstream register #1; upstream-fixes.ts; installs nothing once the row
    // provider's toggles redraw it themselves). Every library view's, each further
    // library tab too (perView). After the filter's view half: its manual-expand layer
    // on toggleOpenState stays the inner one.
    { id: "row-count-redraw", on: "both", views: true, perView: true, wire: (p, win) => p._wvWireRowCountFix(win) },
    { id: "tabs-menu-library-sort", on: "both", wire: (p, win) => p._setupTabsMenuLibrarySort(win) },
    { id: "libraries-box-highlight", on: "both", wire: (p, win) => p._setupLibrariesBoxHighlight(win) },
    // Re-apply CSS-class state (these set classes on root.documentElement).
    { id: "root-classes", on: "load", wire: (p, win) => {
        p._applyInlineLinksPref(p._getInlineLinks(), win);
        p._applyUIThemeClass();
    } },
    // Compact-title-bar mode if the pref is on (default off). Runs after the
    // window is fully laid out so the buttonbox move doesn't race against
    // Zotero's own titlebar init. Idempotent (early-returns on a stash).
    { id: "compact-title-bar", on: "both", wire: (p, win) => {
        if (p._getCompactTitleBarMain()) p._applyCompactTitleBar(win);
    } },
    // Right-click on the maximize button: maximize across monitors
    // (modules/max-span.ts). Zotero's caption buttons, wherever they sit.
    { id: "max-span", on: "both", wire: (p, win) => p._wvMaxSpanWire(win) },
    // Refresh sidebar icons across any open readers. The
    // renderSidebarAnnotationHeader event won't re-fire for rows that were
    // already mounted before the plugin (re-)started.
    { id: "reinject-sidebars", on: "load", wire: (p) => p._reinjectAllSidebars() },
    // Deferred note-editor sweeps for THIS window: a restored managed
    // window's editors (note tab + context pane) finish loading well after
    // the boot sweeps ran, and nothing event-driven covers the context-pane
    // editor -- they sat unwired (native blue links) until some later sweep
    // happened by. Two delayed passes bracket the restore window.
    { id: "note-editor-sweeps", on: "load", wire: (_p, win) => {
        for (const d of [3000, 10000]) {
            win.setTimeout(() => { try { const lp = live(); if (lp) lp._processNoteEditors(win.document); } catch (e) {} }, d);
        }
    } },
    // Default-child override: patches Zotero.Item.prototype.getBestAttachment
    // (version-stamped, so per-window calls are free and a reload re-wires
    // cleanly). See modules/attachments.ts.
    { id: "default-attachment", on: "load", wire: (p) => p._wvWireDefaultAttachment() },
    { id: "default-child-menu", on: "load", wire: (p, win) => p._wvWireDefaultChildMenu(win) },
    // The pending Default Attachment import question, for a window that loads
    // after startup. It waits for this start's detection first: on Zotero 11
    // the boot window can load while detection still runs. The pref is only
    // cleared once the user answers, or detection finds nothing to ask.
    { id: "legacy-prompt", on: "load", wire: (p, win) => p._wvShowLegacyPrompt(win) },
    // Re-assert the getBestAttachment override after other plugins have had
    // time to load: PikaPei/zotero-default-attachment patches the same
    // method, and the LAST wrapper wins. A no-op when already outermost.
    { id: "default-attachment-reassert", on: "load", wire: (_p, win) => {
        for (const d of [3000, 10000]) {
            win.setTimeout(() => { try { const lp = live(); if (lp) lp._wvWireDefaultAttachment(); } catch (e) {} }, d);
        }
    } },
    // Tiered item-pane count. Wraps the item pane's message setter, so it
    // must be per-window and re-hooked on reload.
    // Gated (DEC-42): with the setting off its wraps still ran on every item-pane message.
    // Switched on live, the message on screen is drawn again once wrapped (gateRedraw).
    { id: "item-count-breakdown", on: "both", perView: true, gate: "itemCountBreakdown", unwire: (p, win) => p._wvUnwireItemCountBreakdown(win), gateRedraw: (p, win) => p._wvCountMessageRedraw(win), wire: (p, win) => p._wvWireItemCountBreakdown(win) },
    // The lists of a collection or several selected items, under the item pane's message
    // (set-lists.ts); after the count above, whose wraps stay inside.
    { id: "set-lists", on: "both", perView: true, gate: "referencesSetLists", unwire: (p, win) => p._wvSlUnwire(win), wire: (p, win) => p._wvSlWire(win) },
    // Issue #29: only let close-automation see a document's LAST view.
    { id: "last-view-close-guard", on: "both", unwire: "auto", wire: (p, win) => p._wvWireLastViewCloseGuard(win) },
    // A document of a tab group moved alone to another window leaves the group (lib/group-one-window.ts).
    { id: "tab-group-one-window", on: "both", unwire: "auto", wire: (p, win) => wvGroupOneWindowWire(win, p._wvWireTag()) },
    // Quick-copy shortcuts honour the tab multi-selection. A hand-made wrap of
    // ZoteroPane.copySelectedItemsToClipboard (pane.ts): its own undo.
    { id: "quick-copy-multi-tab", on: "both", unwire: (p, win) => p._wvUnwireQuickCopyMultiTab(win), wire: (p, win) => p._wvWireQuickCopyMultiTab(win) },
];

// Standalone READER windows (`zotero:reader`), the same idea (wiring slice 2,
// 2026-10-12). Three paths wire one:
//   - "render": the reader's renderToolbar event (`_toolbarHandlerImpl`),
//     fired on the window's first render and again on re-renders, so every
//     entry is idempotent;
//   - "init": a window already open when the plugin starts (enable, reload,
//     update);
//   - "pref": the "Hide title bar" toggle for reader windows.
// Each path used to call its own subset, and they disagreed (first recording
// of test/zz-reader-window-wiring.spec.js): with the title bar kept, a reload
// left the window without the Edit > Undo hook, Ctrl+Y and the Move to Tab
// button, a live toggle-off left it without the first two, and a window
// OPENED that way had no window identity (taskbar icon, overlay badge) until
// a reload gave it one.
//
// ORDER MATTERS: the strip's teardown (option off) unwires Edit > Undo and
// Ctrl+Y, so "edit-undo-menu" runs after "tab-strip".
//
// `anyReader` entries run for every reader the window renders (a re-homed
// reader carries a synthetic tabID); the others for the window's own native
// reader only.
//
// Window identity is "render" only: init refreshes identity plugin-wide for
// every window (_wvRefreshWindowIcons and co.), as for main windows.
//
// Note windows (`zotero:note`) have one wiring step, _ensureNoteWindowTabStrip,
// run by the note-window watcher (open and init) and by the same pref
// observer; the recording finds the three paths in agreement.
//
// Guard: test/zz-reader-window-wiring.spec.js (each window after open, plugin
// reload and live toggle: the paths agree, plus the full recording) and
// test/window-wiring-table.spec.js (shape, order, the render handler = the
// table).

export type WvReaderWirePath = "render" | "init" | "pref";

/** One wiring step for a standalone reader window `win`; `r` is the reader
 *  the path is wiring for. */
export interface WvReaderWire {
    id: string;
    on: WvReaderWirePath[];
    anyReader?: boolean;
    wire(p: any, win: any, r: any): void;
}

export const WV_READER_WIRES: WvReaderWire[] = [
    // weavero.ftl into the window: Zotero's MenuManager labels Weavero's
    // reader/menubar/file entries by data-l10n-id there (pane.ts
    // _wvRegisterMenubarWindowEntries). Elements Weavero labels itself link
    // the file on demand (lib/l10n.ts wvL10n); destroy() unlinks it from
    // every window (_wvBlDestroy).
    { id: "ftl", on: ["render", "init"], anyReader: true, wire: (p, win) => p._wvBlEnsureFtl(win) },
    // Splice this window's dead readers out of Zotero.Reader._readers when it
    // closes (a dead entry wedges Reader.open and Session.save).
    { id: "readers-cleanup", on: ["render", "init"], anyReader: true, wire: (p, win) => p._wvWireReaderWindowReadersCleanup(win) },
    { id: "reopen-closed-shortcut", on: ["render", "init"], anyReader: true, wire: (p, win) => p._wvWireReopenClosedShortcut(win) },
    // Weavero's menu icons load at once (lib/menu.ts wvMenuImage; the main
    // table's "menu-icons-eager").
    { id: "menu-icons-eager", on: ["render", "init", "pref"], anyReader: true, wire: (p, win) => wvMenuIconsWire(win, p._wvWireTag()) },
    { id: "reader-tip-keys", on: ["render", "init"], anyReader: true, wire: (p, win) => wvTipKeysWire(win, p._wvWireTag()) },
    // Ctrl+N (new main window) whatever the title-bar option: it came only
    // with the strip (MJT 2026-10-13, survey §3.5).
    { id: "new-window-shortcut", on: ["render", "init"], anyReader: true, wire: (p, win) => p._wvWireNewWindowShortcut(win) },
    // Uninit the window's mounted (non-native) readers when it closes. Also
    // wired when a tab mounts; here so a reload re-wires it.
    { id: "wt-teardown", on: ["render", "init"], anyReader: true, wire: (p, win) => p._wvWTWireWindowTeardown(win) },
    // A note tab whose editor left the window (a chrome strip took its `wv-`
    // id) gets a new one: the tab model outlives the instance, nothing else
    // mounts it again (dev.99 triage, 2026-11-27).
    { id: "wt-note-remount", on: ["init"], anyReader: true, wire: (p, win) => p._wvWTRemountDetachedNotes(win) },
    // Title bar -> tab strip + hidden menu bar, or both torn down when the
    // option is off.
    { id: "tab-strip", on: ["render", "init", "pref"], wire: (p, _win, r) => p._ensureReaderWindowTabStrip(r) },
    // AFTER the strip (see ORDER MATTERS).
    { id: "edit-undo-menu", on: ["render", "init", "pref"], wire: (p, win) => p._wvWireEditUndoMenu(win) },
    // A Layout submenu of its own at the end of the window's View menu
    // (zotero#2814): Sidebar, Context Pane (while the item pane below
    // exists), Colour and Tag Selector.
    { id: "layout-menu", on: ["render", "init"], anyReader: true, wire: (p, win) => p._wvWireLayoutMenu(win) },
    { id: "item-pane", on: ["render", "init"], wire: (p, _win, r) => p._ensureReaderWindowItemPane(r) },
    // WV-TEMP-INFOROWS (#92): the item pane above has its own Info box class (the window's
    // registry); upstream-fixes.ts.
    { id: "info-rows", on: ["render", "init"], wire: (p, win) => p._wvWireInfoRowsFix(win) },
    // The item pane above has its own abstract box class too (abstract-lines.ts, which reads its setting).
    { id: "abstract-lines", on: ["render", "init"], wire: (p, win) => p._wvAbs4Wire(win) },
    // WV-TEMP-SIDEPRESS: the item pane above has its own side navigation; upstream-fixes.ts.
    { id: "sidenav-press", on: ["render", "init"], wire: (p, win) => p._wvWireSidenavPressFix(win) },
    // The render path appends the button through the event's own `append`
    // (_toolbarHandlerImpl); the other paths add or remove it in the page.
    { id: "move-to-tab-button", on: ["init", "pref"], wire: (p, _win, r) => p._wvSyncReaderMoveButton(r) },
    { id: "window-identity", on: ["render"], wire: (p, win) => p._wvWireReaderWindowIdentity(win) },
];

class _WindowWiringMixin {
    /** The table, for test/window-wiring-table.spec.js. */
    _wvMainWires(): WvMainWire[] { return WV_MAIN_WIRES; }

    /** Run the wiring table for main window `win` ("load": every entry, for
     *  a window opened while the plugin runs; "init": the `both` entries,
     *  for a window that was already open). Each entry is isolated: one
     *  throwing must not skip the rest. */
    _wvWireMainWindow(win: any, path: "load" | "init") {
        if (!win || win.closed) return;
        const p: any = this;
        // Never for a destroyed instance. Init and the window listeners
        // reach here after awaits and timers, and a reload that lands
        // in between (an install, then an immediate reload) let the dead
        // instance wire the window anyway: its keyed listeners were refused
        // (dead tag), its plain ones -- the items context menu, the Copy
        // Link menu -- stayed for the session (live audit, 2026-10-13).
        if (p._wvDestroyed) return;
        const ZP: any = win.ZoteroPane;
        const viewsNow = !!(ZP && ZP.itemsView && ZP.collectionsView && this._wvCollectionTreeShown(win));
        const later: WvMainWire[] = [];
        const native = wvNativeWindows();
        // This pass wires the view on screen: _wvLibraryViewActivated is for the others.
        // A view still loading (libraryView.js load sets `loaded` after its trees) stays
        // unstamped: the entries that read its elements may have found none yet, and its
        // onLibraryViewLoad then runs the table for it. Stamped, the activation skipped it
        // (review of paneviews, 2026-12-05).
        const stampView = () => {
            try {
                if (ZP && ZP.libraryView && ZP.libraryView.loaded !== false) {
                    ZP.libraryView._wvViewWireTag = p._wvWireTag();
                    VIEW_GEN.set(ZP.libraryView, GATE_GEN.get(win) || 0);
                }
            } catch (e) {}
        };
        if (viewsNow) stampView();
        // Switch gating (DEC-42): what this pass leaves out for a switch that is off.
        const off = gateOffOf(win);
        for (const e of WV_MAIN_WIRES) {
            if (p._wvDestroyed) return;
            if (path === "init" && e.on !== "both") continue;
            if (native && e.nativeOff) continue;
            if (e.gate) {
                if (!entryOn(p, e)) { off.add(e.id); continue; }
                off.delete(e.id);
            }
            if (e.views && !viewsNow) { later.push(e); continue; }
            try { wireEntry(p, win, e); }
            catch (err) { Zotero.debug("[Weavero] wire " + e.id + " err: " + err); }
        }
        // Zotero 11.0-beta.7+ (zotero#6101) calls onMainWindowLoad BEFORE the window's
        // tabs open, so no view is there yet, and tells plugins of each library view
        // once it has loaded: onLibraryViewLoad wires it (_wvLibraryViewLoaded). Until
        // then the `views` entries were dropped here and only the 10-s poll after a tab
        // switch made up for them (2026-12-03). A view already loaded (init, reload)
        // still waits here.
        const viewHookComes = wvLibraryViewHooks() && !(ZP && ZP.libraryView && ZP.libraryView.loaded);
        // Betas 4-6, no library view: nothing to wait for. Zotero runs
        // onMainWindowLoad, and with it this table, when one loads (_wvWinStateOpened).
        if (later.length && !viewHookComes && !(native && ZP && !ZP.libraryView)) {
            p._wvWhenPaneViewsReady(win, (lp: any) => {
                stampView();
                for (const e of later) {
                    // The switch as it is now: it may have changed while the views loaded.
                    if (e.gate && !entryOn(lp, e)) { gateOffOf(win).add(e.id); continue; }
                    try { wireEntry(lp, win, e); }
                    catch (err) { Zotero.debug("[Weavero] wire " + e.id + " (views) err: " + err); }
                }
            });
        }
    }

    /** Unwire main window `win` (ADR-0001): every entry that declares its undo, in
     *  REVERSE table order, each on its own (one throwing must not skip the rest);
     *  then the window's ownership records go, those of an entry left on aside (its
     *  layer is still there: a disable while the window closes takes it off by them;
     *  guard test/people-tab-session.spec.js). At the window's close
     *  (_wvMainWindowTeardown) and at a disable or reload (destroy()). `shutdown`:
     *  Zotero is quitting, so `skipOnShutdown` entries are left alone. `close`: the
     *  window itself is closing, so `keepAtClose` entries are left on it. The entries
     *  not migrated yet keep their hand-written undo, beside this call. */
    _wvUnwireMainWindow(win: any, opts?: { shutdown?: boolean; close?: boolean }) {
        if (!win) return;
        const p: any = this;
        const kept = new Set<string>();
        try {
            for (let i = WV_MAIN_WIRES.length - 1; i >= 0; i--) {
                const e = WV_MAIN_WIRES[i];
                if (!e.unwire) continue;
                if (e.skipOnShutdown && opts && opts.shutdown) continue;
                if (e.keepAtClose && opts && opts.close) { kept.add(e.id); continue; }
                try { unwireEntry(p, win, e); }
                catch (err) { Zotero.debug("[Weavero] unwire " + e.id + " err: " + err); }
            }
        }
        finally { wvWireOwnedForget(win, kept); }
    }

    /** Unwire entry `id` alone on `win` (test/window-unwire.spec.js). False when
     *  the entry declares no undo. */
    _wvUnwireMainEntry(win: any, id: string): boolean {
        const e = WV_MAIN_WIRES.find((x) => x.id === id);
        if (!e || !e.unwire || !win) return false;
        unwireEntry(this, win, e);
        return true;
    }

    /** Wire entry `id` alone on `win`, as the table does -- never a `nativeOff`
     *  entry on a Zotero with its own windows (test/window-unwire.spec.js). */
    _wvWireMainEntry(win: any, id: string): boolean {
        const e = WV_MAIN_WIRES.find((x) => x.id === id);
        if (!e || !win || win.closed || (this as any)._wvDestroyed) return false;
        if (e.nativeOff && wvNativeWindows()) return false;
        const off = GATE_OFF.get(win);
        if (off) off.delete(e.id);
        wireEntry(this, win, e);
        return true;
    }

    /** The gated entries not wired in `win` now (switch gating; for
     *  test/window-gate.spec.js). Null: a window this instance never wired. */
    _wvGateOff(win: object | null): string[] | null {
        const s = win ? GATE_OFF.get(win) : undefined;
        return s ? [...s].sort() : null;
    }

    /** Whether gated entry `id`'s switch is on (false for an unknown or ungated id). */
    _wvGateOpen(id: string): boolean {
        const e = WV_MAIN_WIRES.find((x) => x.id === id);
        return !!(e && e.gate) && gateOpen(this as unknown as WvGateHost, e.gate);
    }

    /** The gate pass (DEC-42): Weavero prefs `keys` changed (wvGateNote, a task after the
     *  change). For every main window this instance wired, a gated entry whose switch went
     *  off is unwired (newest entry first, as _wvUnwireMainWindow), one whose switch came
     *  on is wired (table order; `both` entries only, a `load` one waits for the next
     *  window). Each entry and window on its own: one throwing must not skip the rest. */
    _wvGateSync(keys: Set<string>) {
        const p = this as unknown as WvGateSyncHost;
        if (p._wvDestroyed || !keys || !keys.size) return;
        const gated = WV_MAIN_WIRES.filter((e) => e.gate && gateKeys(p, e.gate).some((k) => k.split("|").some((a) => keys.has(a))));
        if (!gated.length) return;
        const native = wvNativeWindows();
        const say = (what: string, err: unknown) => Zotero.debug("[Weavero] gate " + what + " err: " + wvTabSessionErrText(err));
        for (const win of wvMainWins()) {
            try {
                const off = win && !win.closed ? GATE_OFF.get(win) : undefined;
                if (!off) continue;
                for (let i = gated.length - 1; i >= 0; i--) {
                    const e = gated[i];
                    if (off.has(e.id) || entryOn(p, e)) continue;
                    off.add(e.id);
                    if (!e.unwire) continue;
                    try { unwireEntry(p, win, e); }
                    catch (err) { say("unwire " + e.id, err); }
                }
                let views = false;
                for (const e of gated) {
                    if (!off.has(e.id) || !entryOn(p, e)) continue;
                    if (e.on !== "both" || (native && e.nativeOff)) continue;
                    off.delete(e.id);
                    if (e.views || e.perView) views = true;
                    const ZP = win.ZoteroPane;
                    if (e.views && !(ZP && ZP.itemsView && ZP.collectionsView && p._wvCollectionTreeShown(win))) {
                        p._wvWhenPaneViewsReady(win, (lp: WvGateHost) => {
                            const o = GATE_OFF.get(win);
                            if (o && o.has(e.id)) return;
                            if (!entryOn(lp, e)) return;
                            try { wireEntry(lp, win, e); if (e.gateRedraw) e.gateRedraw(lp, win); }
                            catch (err) { say("wire " + e.id + " (views)", err); }
                        });
                        continue;
                    }
                    try { wireEntry(p, win, e); if (e.gateRedraw) e.gateRedraw(p, win); }
                    catch (err) { say("wire " + e.id, err); }
                }
                if (views) {
                    // The view on screen has them now; the window's other views when shown.
                    const gen = (GATE_GEN.get(win) || 0) + 1;
                    GATE_GEN.set(win, gen);
                    try { if (win.ZoteroPane && win.ZoteroPane.libraryView) VIEW_GEN.set(win.ZoteroPane.libraryView, gen); } catch (e) { /* no view */ }
                }
            }
            catch (err) { say("pass (window)", err); }
        }
    }

    /** What entry `id` installed on `win`, as recorded (lib/wire-owner.ts; for
     *  test/window-unwire.spec.js). */
    _wvMainWireOwned(win: any, id: string) { return wvWireOwned(win, id); }

    /** The reader-window table, for test/window-wiring-table.spec.js. */
    _wvReaderWires(): WvReaderWire[] { return WV_READER_WIRES; }

    /** Every open standalone reader window, with the reader the init and
     *  pref paths wire it for: its own (native) reader, or -- a deck window
     *  holding only notes, a window whose native tab was closed -- a STAND-IN
     *  carrying just the window. Every native entry reaches the window
     *  through `r._window`; the page-level ones find no `_iframeWindow` and
     *  skip. Filtering `Zotero.Reader._readers` instead missed those windows
     *  entirely: harmless while each reload left the old instance's listeners
     *  in place, but once destroy() removed them (wiring slice 3) a reload
     *  left a deck window without Ctrl+T, Ctrl+Shift+T, Ctrl+N, its window
     *  controls and its close-time cleanup (2026-10-13). */
    _wvReaderWindowTargets(): Array<{ win: any; r: any }> {
        const out: Array<{ win: any; r: any }> = [];
        try {
            const rs: any[] = (Zotero.Reader as any)._readers || [];
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                if (!w || w.closed) continue;
                const r = rs.find((x: any) => x && !x.tabID && x._window === w);
                out.push({ win: w, r: r || { _window: w, _wvStandIn: true } });
            }
        } catch (e) { Zotero.debug("[Weavero] _wvReaderWindowTargets err: " + e); }
        return out;
    }

    /** Run the reader-window table on `path` for standalone reader window
     *  `win`, reader `r`. `native`: `r` is the window's own reader (no
     *  tabID); false runs only the `anyReader` entries. Each entry is
     *  isolated: one throwing must not skip the rest. */
    _wvWireReaderWindow(win: any, r: any, path: WvReaderWirePath, native = true) {
        if (!win || win.closed || !win.document) return;
        try {
            if (wvWinType(win) !== "zotero:reader") return;
        } catch (e) { return; }
        const p: any = this;
        if (p._wvDestroyed) return;   // as _wvWireMainWindow
        for (const e of WV_READER_WIRES) {
            if (p._wvDestroyed) return;
            if (!e.on.includes(path)) continue;
            if (!native && !e.anyReader) continue;
            try { e.wire(p, win, r); }
            catch (err) { Zotero.debug("[Weavero] reader wire " + e.id + " err: " + err); }
        }
    }

    /** Weavero managed window: a window spawned by the dev "New Main
     *  Window" command (or by session-restore) is tagged `_wvManagedWindow`
     *  -- a Weavero-managed peer, as opposed to the untagged oldest "anchor"
     *  window that Zotero restores natively. The tag (a) hides the "New Main
     *  Window" menu entry inside it and (b) marks it for capture into
     *  Weavero's own store. It then either restores its saved tab group
     *  (startup restore) or starts clean -- library tab only (manual new
     *  window). Zotero 10 saves one pane entry per main window (session.js
     *  save) but restores the FIRST one into every main window that loads
     *  (zoteroPane.js 10.0.8, "Restore pane state"), so a managed window would
     *  mirror the anchor's tabs: `_wvSuppressNativePaneRestore` below swallows
     *  that, and Weavero recreates the window's own tabs itself. Load path
     *  only: a pending spawn belongs to the window being loaded. */
    _wvAdoptPendingDevWindow(this: any, _window: any) {
        try {
            if (this._wvPendingDevWindow && _window && !_window._wvManagedWindow) {
                this._wvPendingDevWindow = false;
                _window._wvManagedWindow = _window._wvSpawned = true;   // the second stays when it becomes the main one
                // Restore case: pull the next queued group. Manual case:
                // queue is empty → group is null → clean start.
                let group: { kind?: string; tabs?: unknown[]; wvMainState?: { collection?: string }; wvWinId?: unknown; geom?: unknown } | null = null;
                if (this._wvDevSpawnQueue && this._wvDevSpawnQueue.length) {
                    group = this._wvDevSpawnQueue.shift();
                    if (group && group.kind === "main-dev" && group.tabs && group.tabs.length) _window._wvDevComing = group;
                }
                // The saved window's collection. Zotero's collection tree
                // selects `lastViewedFolder` when it mounts (collectionTree.jsx
                // makeVisible, not awaited), AFTER this window's restore has
                // applied its state, so the last row viewed in ANY window won
                // over the restored one (2026-10-26, measured: C16 applied,
                // L1 130 ms later). Point the pref at this window's row before
                // the tree reads it; selecting the row sets the same pref
                // anyway (zoteroPane.js), and a row that no longer exists
                // falls back to My Library there.
                try {
                    const coll = group && group.wvMainState && group.wvMainState.collection;
                    if (coll) Zotero.Prefs.set("lastViewedFolder", coll);
                } catch (e) {}
                // Stable per-window id: a restored window carries it in its saved
                // group; a manual new window gets a fresh one. Drives the
                // per-window items-tree column key so layouts persist across
                // restarts (keyed by this id, not a session-scoped counter).
                try {
                    _window._wvWindowId = (group && group.wvWinId != null)
                        ? group.wvWinId : this._wvNextWindowId();
                } catch (e) {}
                // ROOT FIX for fused windows (2026-07-16): swallow the
                // native session mirror before ZoteroPane.init reaches
                // it — this window gets ONLY its own tabs. finish() in
                // _wvInitDevMainWindow unwraps for Weavero's restore.
                try { (this as any)._wvSuppressNativePaneRestore(_window); } catch (e) {}
                this._wvInitDevMainWindow(_window, group);
                // Multi-monitor placement saved at quit. No geometry at
                // all (legacy session entries from before sessions
                // captured it) → maximize rather than leave the tiny
                // default window (user report 2026-07-15).
                try {
                    if (group && group.geom) (this as any)._wvApplyWindowGeom(_window, group.geom);
                    else if (_window.maximize) _window.maximize();
                } catch (e) {}
                // Give this managed window its own items-tree column layout
                // (else it shares/clobbers the primary's via treePrefs.json).
                try { this._wvScheduleApplyPerWindowColumns(_window); } catch (e) {}
                // ...and its own reader/note sidebar state (else it shares the
                // global `sidebarState` pref with every other window).
                try { this._wvApplyPerWindowSidebar(_window); } catch (e) {}
                // ...and its own pane widths (else its serializePersist clobbers
                // the global `pane.persist` with this window's widths at close).
                try { this._wvApplyPerWindowPanePersist(_window); } catch (e) {}
                // Chain the next queued dev window, if any. (We do NOT restore
                // the cleared session pane state here — that re-populated it
                // before the new window read it → the flash. It self-heals on
                // the next Session.save.)
                if (this._wvDevSpawnQueue && this._wvDevSpawnQueue.length) {
                    try { this._wvSpawnNextDevWindow(); } catch (e) {}
                }
            }
        } catch (e) {}
    }

    /** The collections tree is in the document. Its id carries the tab's suffix in
     *  any library view but the first (libraryView.js). */
    _wvCollectionTreeShown(win: any): boolean {
        try {
            const view = win.ZoteroPane && win.ZoteroPane.libraryView;
            if (view) return !!view.querySelector("[id^='collection-tree']");
        } catch (e) {}
        return !!win.document.getElementById("collection-tree");
    }

    /** A library tab came on screen. Zotero makes its view the first time, and betas
     *  4-6 told plugins only about a window's first view, so the wiring the views need
     *  runs here, once a view, and the filter moves to it. On 11.0-beta.7+ a view is
     *  wired when it loads (_wvLibraryViewLoaded); this stays for the view switch. */
    _wvLibraryViewSync(win: any) {
        if (!wvNativeWindows() || !win || win.closed) return;
        const Z = win.Zotero_Tabs, ZP = win.ZoteroPane;
        if (!Z || !ZP || typeof Z.isLibraryTab !== "function" || !Z.isLibraryTab(Z.selectedID)) return;
        let n = 0;
        const tick = () => {
            try {
                const lp = live();
                if (!lp || win.closed || !Z.isLibraryTab(Z.selectedID)) return;
                const view = ZP.getLibraryView(Z.selectedID);
                // The tree's element too: right after the view loads, ItemTree's id still
                // reads "null-tab-..." and the element is not findable, so the per-tab
                // wiring found the first tab's tree alone (traced 2026-11-07).
                const iv = view && view.itemsView;
                if (view && view.loaded && iv && view.collectionsView && ZP.libraryView === view
                        && iv.id && win.document.getElementById(iv.id)) {
                    lp._wvLibraryViewActivated(win, view);
                    return;
                }
                if (++n < 100) win.setTimeout(tick, 100);
            }
            catch (e) { Zotero.debug("[Weavero] _wvLibraryViewSync err: " + e); }
        };
        tick();
    }

    _wvLibraryViewActivated(win: any, view: any) {
        const p: any = this;
        const tag = p._wvWireTag();
        const gen = GATE_GEN.get(win) || 0;
        if (view._wvViewWireTag !== tag) {
            view._wvViewWireTag = tag;
            VIEW_GEN.set(view, gen);
            for (const e of WV_MAIN_WIRES) {
                if (!(e.views || e.perView) || e.nativeOff) continue;
                if (e.gate && !entryOn(p, e)) continue;   // switch gating (DEC-42)
                try { wireEntry(p, win, e); }
                catch (err) { Zotero.debug("[Weavero] wire " + e.id + " (view) err: " + err); }
            }
            try { p._wvInstallCollapseToQuickSearch(win); } catch (e) {}
        }
        else if ((VIEW_GEN.get(view) || 0) !== gen) {
            // A gated entry switched on while this view was behind another (_wvGateSync).
            VIEW_GEN.set(view, gen);
            const off = GATE_OFF.get(win);
            for (const e of WV_MAIN_WIRES) {
                if (!e.gate || !(e.views || e.perView) || e.nativeOff || e.on !== "both") continue;
                if ((off && off.has(e.id)) || !entryOn(p, e)) continue;
                try { wireEntry(p, win, e); }
                catch (err) { Zotero.debug("[Weavero] gate wire " + e.id + " (view) err: " + wvTabSessionErrText(err)); }
            }
        }
        p._wvFilterViewShown(win, view);
        // The hidden collections' dots on the tree now on screen (its rows render as it shows;
        // its own observer follows them after that).
        try { p._wvHidDecorate(win); } catch (e) {}
        // Multi-line titles leave a tab in the back alone: its rows now.
        try { p._wvTlViewShown(win); } catch (e) {}
    }

    /** onLibraryViewLoad (Zotero 11.0-beta.7+, zotero#6101): library view `view` of
     *  `win` has loaded. Wired through the per-view path (_wvLibraryViewActivated,
     *  once a view by its stamp) as soon as it is the window's active view and its
     *  items tree is in the document: right after the load the tree's id still reads
     *  "null-tab-..." (traced 2026-11-07, _wvLibraryViewSync). Bounded, 10 s. A view
     *  that is not the active one (Zotero loads a view when its tab is shown, so this
     *  is rare) is left to the tab-select path, which wires it when it comes on
     *  screen. */
    _wvLibraryViewLoaded(win: WvViewWin | null, view: WvLibView | null) {
        if (!win || !view) return;
        let n = 0;
        const tick = () => {
            try {
                const lp = live();
                if (!lp || win.closed || view._destroyed) return;
                const ZP = win.ZoteroPane;
                const active = ZP ? ZP.libraryView : null;
                if (active && active !== view) return;
                const iv = view.itemsView;
                if (active === view && view.loaded && iv && view.collectionsView && iv.id && win.document.getElementById(iv.id)) {
                    lp._wvLibraryViewActivated(win, view);
                    return;
                }
                if (++n < 100) win.setTimeout(tick, 100);
            }
            catch (e) { Zotero.debug("[Weavero] _wvLibraryViewLoaded err: " + wvTabSessionErrText(e)); }
        };
        tick();
    }

    /** onLibraryViewUnload (Zotero 11.0-beta.7+): view `view` of `win` goes -- a
     *  library tab closed, or its window closing. Every undo in the table is per
     *  WINDOW (ADR-0001) and the window stays with its other views, so nothing of the
     *  table comes off here (the window's own close unwires it, onMainWindowUnload);
     *  what Weavero keeps per view is keyed by the view and goes with it. Only the
     *  view's wire stamp goes, and the two entries that sit on one view with listeners
     *  on the window besides (pane.ts _wvCollectionsViewGone). */
    _wvLibraryViewUnloaded(win: WvViewWin | null, view: WvLibView | null) {
        try { if (view) delete view._wvViewWireTag; } catch (e) {}
        try {
            const lp = live();
            if (lp && win && view) lp._wvCollectionsViewGone(win, view);
        }
        catch (e) { Zotero.debug("[Weavero] _wvLibraryViewUnloaded err: " + wvTabSessionErrText(e)); }
    }

    /** Run `fn(livePlugin)` once main window `win` has BOTH pane views.
     *  Zotero calls onMainWindowLoad at the window's `load` event
     *  (xpcom/plugins.js), while ZoteroPane.init awaits initItemsTree and
     *  then initCollectionsTree before it assigns `itemsView` /
     *  `collectionsView` (zoteroPane.js). Every view wrap in
     *  onMainWindowLoad therefore skipped a window opened mid-session:
     *  no collection-select guard, no collections-tree aids, no
     *  setFilter / changeCollectionTreeRow / selectItems wraps (found
     *  2026-10-09 by test/window-wiring.spec.js). Polls, bounded (~30 s),
     *  and resolves the live plugin at fire time so a reload in between
     *  never runs a dead instance's code. */
    _wvWhenPaneViewsReady(win: any, fn: (lp: any) => void) {
        let n = 0;
        const tick = () => {
            try {
                if (!win || win.closed) return;
                const lp = live();
                if (!lp) return;
                const ZP: any = win.ZoteroPane;
                if (ZP && ZP.itemsView && ZP.collectionsView && lp._wvCollectionTreeShown(win)) {
                    fn(lp);
                    return;
                }
                if (++n < 120) win.setTimeout(tick, 250);
            } catch (e) { Zotero.debug("[Weavero] _wvWhenPaneViewsReady err: " + e); }
        };
        tick();
    }
}

const _windowWiringDescriptors = Object.getOwnPropertyDescriptors(_WindowWiringMixin.prototype);
delete (_windowWiringDescriptors as any).constructor;
export const windowWiringMethods = _windowWiringDescriptors;
