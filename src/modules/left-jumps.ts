// Module: left-jumps -- row 1's section jumps, layout D (MJT 2026-12-07, plan
// work/left-pane-toolbar-D-plan-2026-12-07.md, decisions DEC-21).
//
// Row 1 without a view switch (the layout "Button and Section" with the Feeds tab off) shows
// [toggle] | [My Library][Group Libraries][Feeds] ... [Researchers][Bookmarks ▾]: one jump per
// section of Zotero's one collection tree, each shown only while its head row is in the tree
// ("L" + the user library, group-fold's "HG", Zotero's "F1"). The My Library jump takes Home's
// place (MJT ~10:50: "Replace the Home button with the My Library one."), with Zotero's own icon.
// - A plain click is NAVIGATION (MJT ~11:15, "Navigation (Recommended)"): the head row opened if
//   folded, then scrolled to the top of this view's tree (bookmarks.ts _bmPlaceRowTop). It never
//   folds. It SELECTS (MJT 2026-12-07 ~12:15, "Select last viewed (Recommended)", after "it does
//   not select anything in the center pane, so that the center pane stays on the previously
//   selected library"; it supersedes "never selects"): My Library its own row; Feeds its own row,
//   all feeds' items (MJT ~14:40, "Yes, Feeds row"); Group Libraries, whose head Zotero does not
//   select (a 'header' row), the row last viewed in that section in this tree, else the section's
//   first row (_wvLjTarget). "Last viewed" is per tree -- each library view of each window its own -- and
//   never a pref: Zotero's lastViewedFolder is one for every window. No select when the target is
//   already the selected row. The select and the scroll are one step, before the items load (jump-room.ts
//   _wvJrGo, MJT 2026-12-25), and of two quick clicks the last one wins.
// - Alt+click, or the bar's menu, Show Only <X>: a one-shot fold of the other sections. X opened,
//   X's row selected by the plain click's rule (it replaces Q1 (a)'s first group / Feeds row), the
//   others folded -- My Library and Feeds with Zotero's own toggleOpenState (its folds are
//   remembered in Zotero's one setting, Q4 (a)), Group Libraries through group-fold
//   (_wvGfSetFolded, its pref) -- then the jump. Show All Sections opens the three. Of two asked
//   quickly the last one wins (test/jump-one-step.spec.js).
// - No selected state (design 2.9): row 1 never changes with the selection.
// - The icons are the tree's own 16-px drawings (collection-tree/16/{light,dark}), at 16 px in the
//   28-px box (a stated departure from 3.1's 20 px: Zotero has no 20-px drawing of them).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/left-pane-toolbar.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvSetBoolAttr } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvSleep, wvTimeout } from "../lib/timers";
import type { WvJrCalls } from "./jump-room";

declare const Zotero: {
    debug(s: string): void; getString(k: string): string;
    Collections: { get(id: number): { libraryID: number } | false | null | undefined };
    Searches: { get(id: number): { libraryID: number } | false | null | undefined };
    Libraries: { userLibraryID: number; get(id: number): { libraryType?: string } | false | null | undefined };
};

export type WvLjSection = "lib" | "groups" | "feeds";
export const LJ_SECTIONS: WvLjSection[] = ["lib", "groups", "feeds"];

/** A collection tree row, as the jumps read it. */
interface WvLjRow { id?: string; ref?: { libraryID?: number } | null; isGroup?(): boolean; isHeader?(): boolean }

/** The row id last selected in each section, per collections tree (each library view of each window
 *  its own; MJT 2026-12-07 ~12:15). Keyed by the tree: it goes with it. */
const LJ_LAST: WeakMap<object, Partial<Record<WvLjSection, string>>> = new WeakMap();

/** The section's fold or unfold under way in each tree. */
const LJ_STEP: WeakMap<object, Promise<boolean>> = new WeakMap();
const LJ_STEP_MS = 2000;

/** One fold or unfold on `cv` at a time, in the order asked: Zotero marks a section open only when its rows are
 *  in (collectionTree.jsx toggleOpenState), so one asked meanwhile would read the state before. At once when
 *  none is under way; a step Zotero never ends is not waited for longer than LJ_STEP_MS. `run` never throws. */
async function wvLjStep(cv: object, run: () => Promise<boolean>): Promise<boolean> {
    const before = LJ_STEP.get(cv);
    const mine = before !== undefined ? Promise.race([before, wvSleep(LJ_STEP_MS)]).then(run) : run();
    LJ_STEP.set(cv, mine);
    try { return await mine; }
    finally { if (LJ_STEP.get(cv) === mine) LJ_STEP.delete(cv); }
}

/** The section a collection tree row belongs to; null for a head row or a row of none. */
export function wvLjSectionOfRow(row: WvLjRow | null | undefined): WvLjSection | null {
    try {
        if (!row || (typeof row.isHeader === "function" && row.isHeader())) return null;
        const lid = row.ref ? row.ref.libraryID : undefined;
        if (typeof lid !== "number") return null;
        if (lid === Zotero.Libraries.userLibraryID) return "lib";
        const lib = Zotero.Libraries.get(lid);
        const t = lib ? lib.libraryType : undefined;
        return t === "group" ? "groups" : t === "feed" ? "feeds" : null;
    }
    catch (e) { return null; }
}

/** The library of a collection tree row id ("L3", "C12", "S4", "U3", ...); null when it names none here. */
function wvLjLibraryOfRowID(id: string): number | null {
    const n = parseInt(id.slice(1), 10);
    if (!Number.isFinite(n)) return null;
    const o = id[0] === "C" ? Zotero.Collections.get(n) : id[0] === "S" ? Zotero.Searches.get(n) : { libraryID: n };
    return o && typeof o.libraryID === "number" ? o.libraryID : null;
}

/** A view's collection tree, as the jumps use it (collectionTree.jsx). */
export interface WvLjCv {
    _rowMap?: Record<string, number>;
    _rows?: WvLjRow[];
    _isFilterEmpty?(): boolean;
    getRowIndexByID?(id: string): number | false | null;
    isContainer?(i: number): boolean;
    isContainerOpen?(i: number): boolean;
    isContainerEmpty?(i: number): boolean;
    toggleOpenState?(i: number): unknown;
    getRow?(i: number): WvLjRow | null | undefined;
    selectByID?(id: string, ensureRowVisible?: boolean): Promise<boolean>;
    selection?: { focused?: number; select?(i: number): unknown } | null;
    domEl?: Element | null;
}

interface WvLjWin { document: Document; closed?: boolean; setTimeout?(f: () => void, ms: number): unknown }

/** The plugin, as this module calls it. */
interface WvLjHost {
    _wvWireTag(): string;
    _wvBmpTreeOf(win: WvLjWin, node: Element): WvLjCv | null;
    _bmPlaceRowTop(cv: WvLjCv | null | undefined, rowID: string, win: WvLjWin | null | undefined): void;
    _wvGfSetFolded?(cv: unknown, folded: boolean, persist: boolean): Promise<boolean>;
    _wvLjRowID(section: WvLjSection): string;
    _wvLjSync(lbar: Element, cv: WvLjCv | null): void;
    _wvTbPinFit?(lbar: Element): void;
    _wvLjOpen(cv: WvLjCv, section: WvLjSection): Promise<boolean>;
    _wvLjFold(cv: WvLjCv, section: WvLjSection): Promise<boolean>;
    _wvLjJump(win: WvLjWin, colPane: Element, section: WvLjSection): Promise<void>;
    _wvLjTarget(cv: WvLjCv, section: WvLjSection, own?: boolean): Promise<string | null>;
    _wvLjNote(cv: WvLjCv | null | undefined): void;
    _wvJrSay: WvJrCalls["_wvJrSay"];
    _wvJrReach: WvJrCalls["_wvJrReach"];
    _wvJrStill: WvJrCalls["_wvJrStill"];
    _wvJrGo: WvJrCalls["_wvJrGo"];
    _wvLjShowOnly(win: WvLjWin, colPane: Element, section: WvLjSection): Promise<void>;
    _wvLjShowAll(win: WvLjWin, colPane: Element): Promise<void>;
}

/** The jumps' box on row 1 (`.wv-lt-jumps`), right after the divider. */
export const LJ_BOX_CLS = "wv-lt-jumps";
const LJ_ICON = (s: WvLjSection, theme: "light" | "dark") =>
    "chrome://zotero/skin/collection-tree/16/" + theme + "/" + (s === "lib" ? "library" : s === "groups" ? "groups" : "feed-library") + ".svg";

/** Row 1's jump rules (appended to left-tabs.ts LT_CSS). The divider, hidden by LT_CSS with a single
 *  view, comes back with the jumps; Home goes (the My Library jump is its place in D). */
export const LJ_CSS = `
.wv-lt-bar[data-wv-lt-single][data-wv-lt-jumps] > .wv-lt-div { display: block; }
.wv-lt-bar[data-wv-lt-jumps] > toolbarbutton.wv-lt-home { display: none; }
.wv-lt-bar:not([data-wv-lt-jumps]) > .${LJ_BOX_CLS} { display: none; }
.wv-lt-bar > .${LJ_BOX_CLS} { display: flex; flex: none; height: 28px; align-items: center; }
.wv-lt-bar .${LJ_BOX_CLS} > toolbarbutton.wv-lt-jump[hidden] { display: none; }
.wv-lt-bar .${LJ_BOX_CLS} > toolbarbutton.wv-lt-jump > .toolbarbutton-icon { width: 16px; height: 16px; }
${LJ_SECTIONS.map((s) => `.wv-lt-bar .${LJ_BOX_CLS} > toolbarbutton.wv-lt-jump-${s} { list-style-image: url("${LJ_ICON(s, "light")}"); }`).join("\n")}
/* The narrowest pane (plan §2, DEC-20): Researchers yields first, hidden rather than clipped once the row's
   buttons need its room: toggle 28 + divider 9 + the pins shown, 28 each + Researchers 28 + Bookmarks ▾ 40.
   left-pins.ts _wvTbPinFit decides it from the pins really shown. A fixed 188.5-px rule here counted three
   jumps always: without a feed there are two, and at Zotero's default 200-px pane (184 px of row) the
   button was missing beside 23 px of free room (G-20261220-7). Never a size container: lib/page-away.ts. */
#zotero-collections-pane > toolbar.wv-lt-bar[data-wv-lt-jumps] { contain: inline-size; }
@media (prefers-color-scheme: dark) {
${LJ_SECTIONS.map((s) => `  .wv-lt-bar .${LJ_BOX_CLS} > toolbarbutton.wv-lt-jump-${s} { list-style-image: url("${LJ_ICON(s, "dark")}"); }`).join("\n")}
}
`;

/** Zotero's own name of a section ("My Library", "Group Libraries", "Feeds"). */
export function wvLjName(s: WvLjSection): string {
    const key = s === "lib" ? "pane.collections.library" : s === "groups" ? "pane.collections.groupLibraries" : "pane.collections.feedLibraries";
    try { return Zotero.getString(key); } catch (e) { return ""; }
}

/** The section a jump button is for, or null. */
export function wvLjSectionOf(el: Element | null): WvLjSection | null {
    const s = el ? el.getAttribute("data-wv-lt-jump") : null;
    return s === "lib" || s === "groups" || s === "feeds" ? s : null;
}

/** Row 1's jumps box for `lbar` (built once per instance, cached by class): the Bookmarks Toolbar's
 *  box (MJT 2026-12-07 ~14:50, Q1 "A: default pins"). The three jumps are DEFAULT ENTRIES of the
 *  toolbar folder, drawn with the user's pins by left-pins.ts _wvTbPinSync, each a toolbarbutton
 *  `.wv-lt-jump.wv-lt-jump-<section>` with this module's icons, sync and menu entries. */
export function wvLjBuild(win: WvLjWin, _colPane: Element, sfx: string, tag: string): Element {
    const doc = win.document;
    const box = doc.createXULElement("hbox");
    box.className = LJ_BOX_CLS + " wv-lt-pins";
    box.id = "wv-lt-jumps" + sfx;
    box.setAttribute("data-wv-tag", tag);
    return box;
}

/** The one-time switch to layout D is done (Q3 (a), MJT 2026-12-07 ~10:55). */
const LJ_MIGRATED = "weavero.leftPaneD.migrated";
const LJ_FEEDS_TAB = "weavero.leftTabFeeds";

/** The funnel's state, as the migration reads and writes it (coll-funnel.ts). */
interface WvLjCfState { kinds: { inc: string[]; exc: string[] } }
/** The plugin, as the migration calls it (pane.ts hidden collections, coll-funnel.ts). */
interface WvLjMigrator {
    _wvHidSectionHidden?(win: unknown, which: string): boolean;
    _wvHidShow?(win: unknown, libraryID: number | null, keys: string[] | null, groups?: number[] | null, libs?: number[] | null, sections?: string[] | null): Promise<void>;
    _wvCfState?(win: unknown): WvLjCfState;
    _wvCfSetState?(win: unknown, st: WvLjCfState): Promise<void>;
    _wvCfDefault?(): WvLjCfState;
    _wvCfSetDefault?(st: WvLjCfState): void;
    _wvCfCapture?(win: unknown): unknown;
    _wvCfFeedsHideSeq?(win?: object | null): number;
    _wvHidFeedsHideSeq?(win?: object | null): number;
}

/** The counts after the first pass, for the late one: of the Feeds section's hides (pane.ts
 *  _wvHidFeedsHideSeq) and of the writes that put the Feeds chip on (coll-funnel.ts _wvCfFeedsHideSeq)
 *  -- a user's or a spec's; a restore clears a window's number. A window whose number is higher hid
 *  Feeds itself since, after any restore. */
interface WvLjFirstPass { hidSeq: number; cfSeq: number }

/** The Feeds hiding that lay dormant under the Feeds tab (pane.ts:3459, coll-funnel.ts:617: kept "for
 *  when the tab goes") dropped in `win`: the Feeds section shown again, the funnel's Feeds chip
 *  cleared. Without it, D would wake it up and Feeds would vanish with no Feeds jump (plan §10).
 *  The late pass (`first` given) takes back only what a restore put there, never a hiding the user
 *  (or a spec) set after the first pass: until 2026-12-08 it cleared a Feeds chip set within 15 s
 *  of the first 1.3.0 start (coll-funnel.spec.js :599 / :623 on Windows, the cfset caller probe). */
function ljDropFeedsHiding(p: WvLjMigrator, win: { closed?: boolean } | null, first?: WvLjFirstPass | null) {
    if (!win || win.closed) return;
    try {
        const userHid = !!first && !!p._wvHidFeedsHideSeq && p._wvHidFeedsHideSeq(win) > first.hidSeq;
        if (!userHid && p._wvHidSectionHidden && p._wvHidShow && p._wvHidSectionHidden(win, "feeds")) {
            Zotero.debug("[Weavero] left pane D: the Feeds section shown again (its hiding lay dormant under the Feeds tab)");
            p._wvHidShow(win, null, null, null, null, ["feeds"]).catch(() => {});
        }
    } catch (e) {}
    try {
        // A window following the default holds no hiding of its own (the migration cleared the
        // default's; a Feeds chip there since is the user's Use as Default), and a window whose
        // funnel the user set after the first pass keeps it.
        const own = p._wvCfCapture ? p._wvCfCapture(win) !== undefined : true;
        const userSet = !!first && !!p._wvCfFeedsHideSeq && p._wvCfFeedsHideSeq(win) > first.cfSeq;
        const st = own && !userSet && p._wvCfState ? p._wvCfState(win) : null;
        if (st && p._wvCfSetState && st.kinds.exc.includes("feeds")) {
            Zotero.debug("[Weavero] left pane D: the funnel's Feeds chip cleared in a window (dormant under the Feeds tab)");
            p._wvCfSetState(win, Object.assign({}, st, { kinds: { inc: st.kinds.inc, exc: st.kinds.exc.filter((k) => k !== "feeds") } })).catch(() => {});
        }
    } catch (e) {}
}

class _LeftJumpsMixin {
    /** Once per profile (Q3 (a), MJT 2026-12-07 ~10:55, "Switch once (Recommended)"): every
     *  profile moves to layout D at this build -- a Feeds tab set by hand (`leftTabFeeds` true) is
     *  cleared to the new default (off), Settings brings it back -- and the Feeds hiding that lay
     *  dormant under the tab is dropped: in the funnel's default now, in each main window open now
     *  and again after the windows' restore (a cold start has none yet). Logged. */
    _wvLjMigrateOnce(this: WvLjMigrator) {
        try {
            const P = Zotero as unknown as { Prefs: { get(k: string): unknown; set(k: string, v: boolean): void; clear(k: string): void }; getMainWindows(): { closed?: boolean }[] };
            if (P.Prefs.get(LJ_MIGRATED) === true) return;
            P.Prefs.set(LJ_MIGRATED, true);
            if (P.Prefs.get(LJ_FEEDS_TAB) === true) {
                P.Prefs.clear(LJ_FEEDS_TAB);
                Zotero.debug("[Weavero] left pane D: the Feeds tab (leftTabFeeds) cleared to the default, once");
            }
            try {
                const d = this._wvCfDefault ? this._wvCfDefault() : null;
                if (d && this._wvCfSetDefault && d.kinds.exc.includes("feeds")) {
                    this._wvCfSetDefault(Object.assign({}, d, { kinds: { inc: d.kinds.inc, exc: d.kinds.exc.filter((k) => k !== "feeds") } }));
                    Zotero.debug("[Weavero] left pane D: the funnel default's Feeds chip cleared");
                }
            } catch (e) {}
            const armedBy = wvLivePlugin();
            const sweep = (first: WvLjFirstPass | null) => {
                try {
                    const p = wvLivePlugin() as WvLjMigrator | null;
                    // A reload since: the new instance's counts start again at 0 and cannot be
                    // compared with `first`; the windows were restored before it (review 2026-12-08).
                    if (first && p !== armedBy) { Zotero.debug("[Weavero] left pane D: late pass skipped (a reload since the migration)"); return; }
                    if (p) for (const w of P.getMainWindows()) ljDropFeedsHiding(p, w, first);
                } catch (e) {}
            };
            sweep(null);
            // The counts after the first pass (its own writes are counted at the call, before any
            // await), so that the late pass tells a restore from a user's hiding.
            const first: WvLjFirstPass = { hidSeq: 0, cfSeq: 0 };
            try {
                const p = wvLivePlugin() as WvLjMigrator | null;
                first.cfSeq = p && p._wvCfFeedsHideSeq ? p._wvCfFeedsHideSeq(null) : 0;
                first.hidSeq = p && p._wvHidFeedsHideSeq ? p._wvHidFeedsHideSeq(null) : 0;
            } catch (e) {}
            // Once more after the windows' own restore (sessions put their saved hiding back); one
            // late pass only, and it takes back only what a restore put there.
            wvTimeout(() => sweep(first), 15000);
        } catch (e) { Zotero.debug("[Weavero] left pane D: migration err: " + wvTabSessionErrText(e)); }
    }

    /** A section's head row id in Zotero's collection tree. */
    _wvLjRowID(section: WvLjSection): string {
        return section === "lib" ? "L" + Zotero.Libraries.userLibraryID : section === "groups" ? "HG" : "F1";
    }

    /** Each jump shown while its head row is in the tree. Not during a collections search (Zotero
     *  leaves out the rows that do not match, the sections exist all the same): row 1 never changes
     *  with what the tree shows (design 3.8). */
    _wvLjSync(this: WvLjHost, lbar: Element, cv: WvLjCv | null) {
        try {
            if (!cv || !cv._rowMap) return;
            if (typeof cv._isFilterEmpty === "function" && !cv._isFilterEmpty()) return;
            for (const s of LJ_SECTIONS) {
                const b = lbar.querySelector(".wv-lt-jump-" + s);
                if (!b) continue;
                const on = typeof cv._rowMap[this._wvLjRowID(s)] === "number";
                if (b.hasAttribute("hidden") === on) wvSetBoolAttr(b, "hidden", !on);
            }
        } catch (e) {}
    }

    /** The rows of `cv` changed (coll-funnel.ts _wvCfRowsChanged, on every _refreshRowMap): its
     *  row 1's jumps follow. */
    _wvLjRowsChanged(this: WvLjHost, cv: WvLjCv | null) {
        try {
            const el = cv && cv.domEl;
            const colPane = el && typeof el.closest === "function" ? el.closest("[id^='zotero-collections-pane']") : null;
            const lbar = colPane ? colPane.querySelector(":scope > .wv-lt-bar[data-wv-lt-jumps]") : null;
            if (lbar) {
                this._wvLjSync(lbar, cv);
                // A jump gone or back changes the room left on the row, not its width: no resize tells.
                if (this._wvTbPinFit) this._wvTbPinFit(lbar);
            }
        } catch (e) {}
    }

    /** `section` open in `cv` (explicit, never a toggle). True when it ends open. */
    async _wvLjOpen(this: WvLjHost, cv: WvLjCv, section: WvLjSection): Promise<boolean> {
        return wvLjStep(cv, async () => {
            try {
                if (section === "groups") return typeof this._wvGfSetFolded === "function" ? await this._wvGfSetFolded(cv, false, true) : true;
                const i = cv._rowMap ? cv._rowMap[this._wvLjRowID(section)] : undefined;
                if (typeof i !== "number" || typeof cv.toggleOpenState !== "function") return false;
                if (cv.isContainer && cv.isContainer(i) && cv.isContainerOpen && !cv.isContainerOpen(i)
                    && !(cv.isContainerEmpty && cv.isContainerEmpty(i))) await cv.toggleOpenState(i);
                return true;
            } catch (e) { Zotero.debug("[Weavero] left jumps: open err: " + wvTabSessionErrText(e)); return false; }
        });
    }

    /** `section` folded in `cv` (explicit). A My Library with no collection cannot fold (Zotero's
     *  toggle does nothing on an empty container): tolerated. */
    async _wvLjFold(this: WvLjHost, cv: WvLjCv, section: WvLjSection): Promise<boolean> {
        return wvLjStep(cv, async () => {
            try {
                if (section === "groups") return typeof this._wvGfSetFolded === "function" ? await this._wvGfSetFolded(cv, true, true) : false;
                const i = cv._rowMap ? cv._rowMap[this._wvLjRowID(section)] : undefined;
                if (typeof i !== "number" || typeof cv.toggleOpenState !== "function") return false;
                if (cv.isContainerOpen && cv.isContainerOpen(i) && !(cv.isContainerEmpty && cv.isContainerEmpty(i))) await cv.toggleOpenState(i);
                return true;
            } catch (e) { Zotero.debug("[Weavero] left jumps: fold err: " + wvTabSessionErrText(e)); return false; }
        });
    }

    /** `cv`'s selection changed: the row it shows becomes its section's last viewed in that tree.
     *  Called from the tree's select binding Weavero already holds while the jumps can exist
     *  (bookmarks-pane.ts _wvBmpWatchTrees: row 1 is the layout "Button and Section"'s, which needs
     *  the library bookmarks on), and from each jump before it selects. */
    _wvLjNote(cv: WvLjCv | null | undefined) {
        try {
            if (!cv || !cv.selection || typeof cv.getRow !== "function") return;
            const i = cv.selection.focused;
            const row = typeof i === "number" && i >= 0 ? cv.getRow(i) : null;
            const s = wvLjSectionOfRow(row);
            if (!s || !row || !row.id) return;
            let rec = LJ_LAST.get(cv);
            if (!rec) { rec = {}; LJ_LAST.set(cv, rec); }
            rec[s] = String(row.id);
        } catch (e) {}
    }

    /** The row a jump to `section` selects in `cv` (opened already), what is folded above it opened: My
     *  Library its own row; with `own` (a plain click), Feeds its own row too (MJT ~14:40, "Yes, Feeds
     *  row"); otherwise Group Libraries and Feeds the row last viewed there in this tree, else the
     *  section's first row (a remembered row gone, hidden or out of the tree). Group Libraries has no row
     *  of its own to select (its head is a 'header'). Null: none. Selects nothing. */
    async _wvLjTarget(this: WvLjHost, cv: WvLjCv, section: WvLjSection, own?: boolean): Promise<string | null> {
        try {
            if (!cv._rowMap || !cv.selection) return null;
            this._wvLjNote(cv);
            const head = this._wvLjRowID(section);
            if (section === "lib" || (own && section === "feeds")) return typeof cv._rowMap[head] === "number" ? head : null;
            const rec = LJ_LAST.get(cv);
            const last = (rec && rec[section]) || null;
            if (last && (await this._wvJrReach(cv, last, wvLjLibraryOfRowID(last)))) return last;
            const at = cv._rowMap[head];
            const first = typeof at === "number" && typeof cv.getRow === "function" ? cv.getRow(at + 1) : null;
            return first && first.id && wvLjSectionOfRow(first) === section ? String(first.id) : null;
        } catch (e) { Zotero.debug("[Weavero] left jumps: target err: " + wvTabSessionErrText(e)); return null; }
    }

    /** A jump's plain click: the section opened if folded, a row of it selected (_wvLjTarget) and its head row
     *  at the top of this view's tree (jump-room.ts: also when the list ends early), in one step. Never folds. */
    async _wvLjJump(this: WvLjHost, win: WvLjWin, colPane: Element, section: WvLjSection): Promise<void> {
        let free = () => {};
        try {
            const cv = this._wvBmpTreeOf(win, colPane);
            if (!cv) return;
            const newest = this._wvJrSay(cv);
            free = this._wvJrStill(cv, this._wvLjRowID(section));
            await this._wvLjOpen(cv, section);
            const row = newest() ? await this._wvLjTarget(cv, section, true) : null;
            if (!newest()) return;
            const head = this._wvLjRowID(section);
            if (!row || !(await this._wvJrGo(cv, row, head, win, newest))) this._bmPlaceRowTop(cv, head, win);
        } catch (e) { Zotero.debug("[Weavero] left jumps: jump err: " + wvTabSessionErrText(e)); }
        finally { free(); }   // nothing any more when the jump took it over
    }

    /** Show Only `section` (Alt+click, the bar's menu): it opened, its row selected by the plain
     *  click's rule (_wvLjTarget), the other sections folded, then the jump. One shot: no mode is
     *  kept. The select comes before the folds (a fold moves the selection out of its rows), and
     *  nothing waits for the items before the last fold: the tree is drawn once. A Show Only or Show All
     *  asked since has the word on the folds. */
    async _wvLjShowOnly(this: WvLjHost, win: WvLjWin, colPane: Element, section: WvLjSection): Promise<void> {
        let free = () => {};
        try {
            const cv = this._wvBmpTreeOf(win, colPane);
            if (!cv || !cv._rowMap) return;
            const newest = this._wvJrSay(cv), folds = this._wvJrSay(cv, "folds");
            free = this._wvJrStill(cv, this._wvLjRowID(section));
            await this._wvLjOpen(cv, section);
            const row = newest() ? await this._wvLjTarget(cv, section) : null;
            if (!newest()) return;
            const head = this._wvLjRowID(section);
            const loaded = row ? this._wvJrGo(cv, row, head, win, newest) : null;
            for (const s of LJ_SECTIONS) {
                if (!folds()) break;
                if (s === section || !cv._rowMap || typeof cv._rowMap[this._wvLjRowID(s)] !== "number") continue;
                if (!(await this._wvLjFold(cv, s))) Zotero.debug("[Weavero] left jumps: show only " + section + ": " + s + " left open");
                if (!newest()) return;
            }
            this._bmPlaceRowTop(cv, head, win);
            if (loaded !== null) await loaded;
        } catch (e) { Zotero.debug("[Weavero] left jumps: show only err: " + wvTabSessionErrText(e)); }
        finally { free(); }
    }

    /** Show All Sections: the three opened, each only when closed; no scroll, no selection. Of it and Show
     *  Only, the last asked wins. */
    async _wvLjShowAll(this: WvLjHost, win: WvLjWin, colPane: Element): Promise<void> {
        try {
            const cv = this._wvBmpTreeOf(win, colPane);
            if (!cv || !cv._rowMap) return;
            const folds = this._wvJrSay(cv, "folds");
            for (const s of LJ_SECTIONS) {
                if (!folds()) return;
                if (cv._rowMap && typeof cv._rowMap[this._wvLjRowID(s)] === "number") await this._wvLjOpen(cv, s);
            }
        } catch (e) { Zotero.debug("[Weavero] left jumps: show all err: " + wvTabSessionErrText(e)); }
    }

    /** The bar menu's jump entries, at its head (left-tabs.ts _wvLtMenuFill): Go to / Show Only the
     *  section right-clicked, then Show All Sections; a separator after them. Returns whether any. */
    _wvLjMenuEntries(this: WvLjHost, win: WvLjWin, pop: Element, colPane: Element | null, section: WvLjSection | null): boolean {
        try {
            if (!colPane) return false;
            const doc = win.document;
            const add = (key: string, label: string, run: () => void) => {
                const mi = wvMenuItem(doc, { label, onCommand: () => { try { run(); } catch (e) {} } }, pop);
                mi.id = "wv-lt-mi-jump-" + key;
            };
            if (section) {
                const name = wvLjName(section);
                add("goto", wvStr("weavero-lt-jump-menu-goto", { section: name }), () => {
                    const p = wvLivePlugin() as WvLjHost | null; if (p) p._wvLjJump(win, colPane, section).catch(() => {});
                });
                add("only", wvStr("weavero-lt-jump-menu-only", { section: name }), () => {
                    const p = wvLivePlugin() as WvLjHost | null; if (p) p._wvLjShowOnly(win, colPane, section).catch(() => {});
                });
            }
            add("all", wvStr("weavero-lt-jump-menu-all"), () => {
                const p = wvLivePlugin() as WvLjHost | null; if (p) p._wvLjShowAll(win, colPane).catch(() => {});
            });
            const sep = doc.createXULElement("menuseparator");
            sep.id = "wv-lt-mi-jump-sep";
            pop.appendChild(sep);
            return true;
        } catch (e) { Zotero.debug("[Weavero] left jumps: menu err: " + wvTabSessionErrText(e)); return false; }
    }
}

const _ljDescriptors = Object.getOwnPropertyDescriptors(_LeftJumpsMixin.prototype);
delete (_ljDescriptors as { constructor?: unknown }).constructor;
export const leftJumpsMethods = _ljDescriptors;
