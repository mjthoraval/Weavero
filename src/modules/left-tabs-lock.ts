// Module: left-tabs-lock -- a left-pane tab LOCKED in a part of the collections column of its own
// (plan work/left-tabs-lock-plan-2026-12-06.md, step 3; MJT 2026-12-06, "the ability to lock a tab, in
// a similar way as in the item pane, so that I can see each tab in a fixed part of the collection
// pane (with controllable size)"; intake: "Top/Bottom + drag", "Nothing locked", phasing "Bookmarks
// lock first", a part's tools "Header: search+funnel", scope "Same everywhere").
//
// PHASE 1: Bookmarks only. Collections and Feeds need a second collection tree (phase 2, spike S1).
//
// - The locks: `weavero.leftTabLock`, pane-lock.ts's form ('["top:bookmarks"]' / '["bookmarks"]'), one
//   for every window, local; their heights `weavero.leftTabLock.heights` ({ view: px }). Pure logic:
//   lib/left-tab-lock.ts. Both prefs are watched with the strip's order (bookmarks-pane.ts
//   `_wvBmpPrefObs`): a change wires every window again.
// - The part: the shared list host (bookmarks-pane.ts `.wv-bmpane`) moved INTO the tree's container
//   -- the dock layout's place A (bm-layout-dock.ts, spike D0): the tags splitter keeps its two
//   neighbours, so dragging it trades the Tag Selector against the tree and the part together, and
//   a bottom part keeps the splitter's grab band free (--wv-ltk-band, the dock's --wv-dk-band).
//   First in the container (Lock at Top) or last (Lock at Bottom); the tree takes the rest (the
//   container is a flex column, its tree `flex: 1`).
// - Its header: the view's icon and name, the padlock (a click unlocks: pane-lock's header button,
//   its message), the list's magnifier and funnel at its end (bm-layout-tabs.ts searchBox). "+",
//   New Folder and Sort in the header's right-click menu, with the locks (MJT's answer to question
//   2); the tools' row 1 is drawn into a hidden box of the header, so the shared tools keep one
//   place each (bm-layout-tabs.ts toolsBox).
// - The divider: the part's inner edge, a 5-px band (pane-lock PL_BAND), not a XUL splitter
//   (src-ts-ui.md "Decorating a XUL splitter"); a drag sizes the part, its height kept on release.
// - The fit: lib/lock-fit.ts (pane-lock's), the tree's floor as the room kept (the dock's
//   DK_TREE_MIN); a column too short for the part's floor folds it to its header (29 Nov, "Narrow
//   panes"), the lock kept. A ResizeObserver on the container fits again.
// - The active view is never a locked one (bookmarks-pane.ts `_wvLtTabOf`); a click on a locked
//   tab's button flashes its part (`_wvBmpSetTab`). The badge: the one padlock (design skill §2.6,
//   tab-split-dock.ts WV_LOCK_ICON_*) at the button's top or bottom end, as the item pane's side
//   navigation marks a locked section (pane-lock.ts PL_SN / PL_SN_TOP).
// - Teardown: bm-layout-tabs.ts unmount (`_wvLtkUnmount`), left-tabs.ts `_wvLtRemove` (the menu).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/left-tabs-lock.spec.js; test/unit/left-tab-lock.unit.ts.

import { wvLivePlugin } from "../lib/live";
import { wvHtmlEl, wvPopupHost, wvSetBoolAttr } from "../lib/dom";
import { wvL10n, wvStr } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvViewEls } from "../lib/windows";
import { wvMenuItem } from "../lib/menu";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvLockFit } from "../lib/lock-fit";
import {
    wvLtLockParse, wvLtLockString, wvLtLockSet, wvLtLockHeights, wvLtLockHeightsString,
} from "../lib/left-tab-lock";
import type { WvLtLockPos, WvLtLocks } from "../lib/left-tab-lock";
import { WV_LOCK_ICON_DARK, WV_LOCK_ICON_LIGHT } from "./tab-split-dock";
import { WV_BMSEC_DEF_H } from "./bm-section";

declare const Zotero: {
    debug(s: string): void; logError(e: unknown): void;
    Prefs: { get(k: string): unknown; set(k: string, v: string): void; clear(k: string): void };
};

/** A main window, as this module reads it. */
interface WvLtkWin {
    document: Document;
    closed?: boolean;
    ResizeObserver: typeof ResizeObserver;
    setTimeout(cb: () => void, ms: number): number;
}

interface WvLtkPopup extends Element {
    openPopupAtScreen(x: number, y: number, isContextMenu: boolean): void;
    hidePopup(): void;
}

/** The plugin, as this module calls it. */
interface WvLtkHost {
    _wvWireTag(): string;
    _wvLtViews(): string[];
    _wvBmpOn(): boolean;
    _wvBmLayoutOn(): boolean;
    _wvBmLayout(): { id: string; viewSwitch?: string };
    _wvBmSecState(win: unknown): { shown: boolean; top: boolean; folded: boolean; h: number };
    _wvBmSecSet(win: unknown, patch: { shown?: boolean; top?: boolean; folded?: boolean; h?: number }): void;
    _wvBmSecLock(win: unknown, pos: WvLtLockPos | ""): void;
    _wvBmpEnsure(win: WvLtkWin, colPane: Element, before?: Element | null, parent?: Element | null): Element | null;
    _wvBmpHostOf(colPane: Element): Element | null;
    _wvBmpTreeBox(colPane: Element): Element | null;
    _wvBmpRender(win: WvLtkWin, force?: boolean, forceTools?: boolean): void;
    _wvBmpDragOver(row: Element | null, e: Event, list: Element | null): boolean;
    _wvBmpDrop(row: Element | null, e: Event, list: Element | null): Promise<boolean>;
    _wvBmpClearDrop(list: Element | null): void;
    _wvLtTools(colPane: Element): Element | null;
    _wvLtSearchBox(colPane: Element): Element | null;
    _bmAppendAddBookmarkSubmenu(doc: Document, menu: Element, win: WvLtkWin): void;
    _bmPromptName(win: WvLtkWin, prompt: string, def: string): string | null;
    _bmAddFolder(name: string): Promise<unknown>;
    _bmApplyLibrarySort(win: WvLtkWin, field?: string, dir?: "asc" | "desc"): void;
    _wvReaderBmSortMode(scope: string): string;
    _wvReaderBmSortDir(scope: string): string;
    _bmEmptyContextMenu(win: WvLtkWin, x: number, y: number): void;
    // this file's own, called from one another and from listeners
    _wvLtkLocks(): WvLtLocks;
    _wvLtkSec(): boolean;
    _wvLtkPos(win: WvLtkWin): WvLtLockPos | "";
    _wvLtkSet(view: string, pos: WvLtLockPos | ""): void;
    _wvLtkSetPos(win: WvLtkWin, pos: WvLtLockPos | ""): void;
    _wvLtkUnlockPart(win: WvLtkWin): void;
    _wvLtkHeight(view: string): number;
    _wvLtkFit(win: WvLtkWin, colPane: Element): void;
    _wvLtkFitNow(win: WvLtkWin): void;
    _wvLtkStrip(colPane: Element): void;
    _wvLtkHeadMenu(win: WvLtkWin, colPane: Element, e: MouseEvent): void;
    _wvLtkPress(win: WvLtkWin, colPane: Element, e: MouseEvent): void;
    _wvLtkDragTo(win: WvLtkWin, y: number): void;
    _wvLtkDragEnd(win: WvLtkWin): void;
    _wvLtkFold(win: WvLtkWin, colPane: Element): void;
}

const live = (): WvLtkHost | null => wvLivePlugin() as WvLtkHost | null;

export const WV_LTK_LOCK_PREF = "weavero.leftTabLock";
export const WV_LTK_HEIGHTS_PREF = "weavero.leftTabLock.heights";
/** The views lockable in phase 1. */
const LTK_PHASE1: readonly string[] = ["bookmarks"];
/** On the column: where its part is locked ("top" / "bottom"). */
const LTK_ATTR = "data-wv-ltk";
const LTK_PART = "wv-ltk-part";
const LTK_TOP = "wv-ltk-top";
const LTK_FOLDED = "wv-ltk-folded";
const LTK_FLASH = "wv-ltk-flash";
const LTK_MENU_ID = "wv-ltk-menu";
/** A part's height until the user drags its divider (px): the dock's default. */
const LTK_DEF_H = WV_BMSEC_DEF_H;
/** The least height of an open part (the dock's DK_MIN_H): below it, the part folds. */
const LTK_FLOOR = 72;
/** The room kept for the tree: two rows (the dock's DK_TREE_MIN). */
const LTK_ROOM = 48;
/** The Tag Selector's grab band under a bottom part, at its widest (bm-layout-dock.ts). */
const LTK_TAGS_BAND = 7;

/** A drag of a divider in progress, per window. */
const LTK_DRAG: WeakMap<object, { colPane: Element; y0: number; h0: number; top: boolean; h: number }> = new WeakMap();
/** The container's size watch, per column. */
const LTK_RO: WeakMap<Element, { ro: ResizeObserver; tag: string }> = new WeakMap();
/** The columns whose part the user folded with its twisty (for the window's life). */
const LTK_USER_FOLD: WeakSet<Element> = new WeakSet();

const COL = "#zotero-collections-pane";
const PART = `${COL} .wv-bmpane.${LTK_PART}`;
/** The buttons that carry the padlock: a locked tab of the strip, the section's Bookmarks ▾ button. */
const LTK_BADGED = ":is(.wv-lt-strip > toolbarbutton.wv-lt-tab, .wv-lt-bar > toolbarbutton.wv-bm-tb-button)";
/** The sheet's part: left-tabs.ts LT_CSS carries it (the lock exists only with the strip). */
export const LTK_CSS = `
${COL}[${LTK_ATTR}] { --wv-ltk-band: 4px; }
[zoteroUIDensity="comfortable"] ${COL}[${LTK_ATTR}] { --wv-ltk-band: 7px; }
${COL}[${LTK_ATTR}]:has(> [id^="zotero-tags-splitter"][state="collapsed"]) { --wv-ltk-band: 0px; }
${COL}[${LTK_ATTR}="top"] > .wv-bmpane.${LTK_PART}.${LTK_TOP} { display: flex !important; }
${PART} { flex: none; display: flex; flex-direction: column; min-height: 0; overflow: clip; box-sizing: border-box; }
${COL}[${LTK_ATTR}="bottom"] .wv-bmpane.${LTK_PART} { margin-bottom: var(--wv-ltk-band); }
${COL}[${LTK_ATTR}] :is(#zotero-collections-tree, .zotero-collections-tree) { min-height: ${LTK_ROOM}px; }
/* The head carries the name: the list's own label row goes (the maintainer on dev.338: "Why bookmarks is repeated
   twice?"). It stays in the Bookmarks tab, where it tells the list from "Current". */
${PART} > .wv-bmp-list .wv-bm-reader-grouphead { display: none; }
${PART} > .wv-ltk-band { flex: none; height: 4px; cursor: ns-resize;
    background: linear-gradient(var(--fill-tertiary), var(--fill-tertiary)) center / 24px 2px no-repeat; }
${PART}:not(.${LTK_TOP}) > .wv-ltk-band { border-top: 1px solid var(--color-panedivider, var(--fill-quinary)); }
${PART}.${LTK_TOP} > .wv-ltk-band { border-bottom: 1px solid var(--color-panedivider, var(--fill-quinary)); }
${PART} > .wv-ltk-head { flex: none; display: flex; align-items: center; gap: 4px; min-width: 0; height: 28px; min-height: 28px; box-sizing: border-box;
    padding-inline: 8px 4px; contain: inline-size; }
${PART} > .wv-ltk-head > .wv-ltk-icon { flex: none; width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity, stroke;
    fill: var(--fill-secondary); }
${PART} > .wv-ltk-head > .wv-ltk-name { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    font-weight: 600; }
${PART} > .wv-ltk-head > toolbarbutton { flex: none; width: 20px; height: 20px; min-width: 20px; padding: 2px; margin: 0;
    justify-content: center; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
${PART} > .wv-ltk-head > toolbarbutton > .toolbarbutton-text { display: none; }
${PART} > .wv-ltk-head > toolbarbutton.wv-ltk-padlock { list-style-image: url("${WV_LOCK_ICON_LIGHT}"); }
${PART} > .wv-ltk-head > toolbarbutton.wv-ltk-twisty { list-style-image: url("chrome://zotero/skin/16/universal/chevron-12.svg"); }
${PART} > .wv-ltk-head > toolbarbutton.wv-ltk-twisty > .toolbarbutton-icon { width: 12px; height: 12px; transition: transform .1s; }
${PART}.${LTK_FOLDED} > .wv-ltk-head > toolbarbutton.wv-ltk-twisty > .toolbarbutton-icon { transform: rotate(-90deg); }
${PART}.${LTK_FOLDED} > .wv-ltk-head > toolbarbutton.wv-ltk-twisty:-moz-locale-dir(rtl) > .toolbarbutton-icon { transform: rotate(90deg); }
${PART} > .wv-ltk-head > .wv-ltk-search { flex: none; display: flex; align-items: center; margin-inline-start: auto; }
${PART} > .wv-ltk-head > .wv-ltk-search > .wv-bm-actions { display: flex; align-items: center; gap: 0; padding: 0; }
${PART} > .wv-ltk-head > .wv-ltk-tools { display: none !important; }
${PART}.${LTK_FOLDED} { height: auto !important; }
${PART}.${LTK_FOLDED} > :not(.wv-ltk-head) { display: none !important; }
@keyframes wv-ltk-pulse { 0%, 100% { background-color: transparent; } 30% { background-color: color-mix(in srgb, var(--color-accent) 25%, transparent); } }
${PART}.${LTK_FLASH} > .wv-ltk-head { animation: wv-ltk-pulse .6s ease; }
${COL} .wv-ltk-dragging, ${COL} .wv-ltk-dragging * { cursor: ns-resize !important; }
${LTK_BADGED}[${LTK_ATTR}] { position: relative; }
${LTK_BADGED} > .wv-ltk-badge { position: absolute; inset-inline-end: 1px;
    width: 12px; height: 12px; pointer-events: none; border-radius: 50%;
    background: var(--material-sidepane) url("${WV_LOCK_ICON_LIGHT}") center / 12px 12px no-repeat; }
/* A button with a ▾ after its icon: the padlock at the same place on the ICON as in the strip (its 28-px box, 1 px from the
   end: 15 px from the start), never on the ▾ (the maintainer on dev.338: "The lock should be on the icon, not the down arrow"). */
.wv-lt-bar > toolbarbutton.wv-bm-tb-button.wv-bm-tb-row1 > .wv-ltk-badge { inset-inline: 15px auto; }
${LTK_BADGED}[${LTK_ATTR}="top"] > .wv-ltk-badge { top: 1px; }
${LTK_BADGED}[${LTK_ATTR}="bottom"] > .wv-ltk-badge { bottom: 1px; }
:is(#wv-lt-menu, #${LTK_MENU_ID}) > menuitem.wv-ltk-mi-padlock { list-style-image: url("${WV_LOCK_ICON_LIGHT}"); --menuitem-icon: url("${WV_LOCK_ICON_LIGHT}"); }
@media (prefers-color-scheme: dark) {
  ${PART} > .wv-ltk-head > toolbarbutton.wv-ltk-padlock { list-style-image: url("${WV_LOCK_ICON_DARK}"); }
  ${LTK_BADGED} > .wv-ltk-badge { background-image: url("${WV_LOCK_ICON_DARK}"); }
  :is(#wv-lt-menu, #${LTK_MENU_ID}) > menuitem.wv-ltk-mi-padlock { list-style-image: url("${WV_LOCK_ICON_DARK}"); --menuitem-icon: url("${WV_LOCK_ICON_DARK}"); }
}
`;

class _LeftTabsLockMixin {
    /** The locks that act now: phase 1's views, in the tabs layout (its strip), on views that are on. */
    _wvLtkLocks(this: WvLtkHost): WvLtLocks {
        const out: WvLtLocks = {};
        try {
            const all = wvLtLockParse(Zotero.Prefs.get(WV_LTK_LOCK_PREF));
            if (!Object.keys(all).length) return out;
            if (!this._wvBmLayoutOn() || this._wvBmLayout().viewSwitch !== "strip" || !this._wvBmpOn()) return out;
            const views = this._wvLtViews();
            for (const v of LTK_PHASE1) if (all[v] && views.includes(v)) out[v] = all[v];
        } catch (e) {}
        return out;
    }

    /** The part is the Bookmarks SECTION of the layout "Button and Section" (bm-layout-button.ts):
     *  its place, height and fold are the window's (bm-section.ts); its padlock, its head's menu and
     *  the ▾ button's badge are the lock's (citetab.14), acting on the window's section
     *  (`_wvLtkSetPos`). Else it is the tabs layout's lock. */
    _wvLtkSec(this: WvLtkHost): boolean {
        try { return this._wvBmLayoutOn() && this._wvBmLayout().id === "button" && this._wvBmpOn(); } catch (e) { return false; }
    }

    /** Where `win`'s part is ("" none): the section's place, or the lock of Bookmarks. */
    _wvLtkPos(this: WvLtkHost, win: WvLtkWin): WvLtLockPos | "" {
        try {
            if (this._wvLtkSec()) {
                const st = this._wvBmSecState(win);
                return st.shown ? (st.top ? "top" : "bottom") : "";
            }
            return this._wvLtkLocks().bookmarks || "";
        } catch (e) { return ""; }
    }

    /** Bookmarks' part at `pos` ("" unlocks) from `win`: the section, this window's (shown at the top
     *  or the bottom, or hidden); the tabs layout's lock, every window's. */
    _wvLtkSetPos(this: WvLtkHost, win: WvLtkWin, pos: WvLtLockPos | "") {
        try {
            if (this._wvLtkSec()) this._wvBmSecLock(win, pos);
            else this._wvLtkSet("bookmarks", pos);
        } catch (e) {}
    }

    /** The head's padlock. */
    _wvLtkUnlockPart(this: WvLtkHost, win: WvLtkWin) {
        this._wvLtkSetPos(win, "");
    }

    /** `view` locked at `pos` ("" unlocks), for every window (the pref's observer wires them). */
    _wvLtkSet(this: WvLtkHost, view: string, pos: WvLtLockPos | "") {
        try {
            const s = wvLtLockString(wvLtLockSet(wvLtLockParse(Zotero.Prefs.get(WV_LTK_LOCK_PREF)), view, pos), this._wvLtViews());
            if (s) Zotero.Prefs.set(WV_LTK_LOCK_PREF, s);
            else Zotero.Prefs.clear(WV_LTK_LOCK_PREF);
        } catch (e) { Zotero.debug("[Weavero] left tabs lock: set err: " + wvTabSessionErrText(e)); }
    }

    _wvLtkHeight(view: string): number {
        try { return wvLtLockHeights(Zotero.Prefs.get(WV_LTK_HEIGHTS_PREF))[view] || LTK_DEF_H; } catch (e) { return LTK_DEF_H; }
    }

    _wvLtkSetHeight(view: string, h: number) {
        try {
            const m = wvLtLockHeights(Zotero.Prefs.get(WV_LTK_HEIGHTS_PREF));
            const v = Math.round(h);
            if (!(v > 0) || m[view] === v) return;
            m[view] = v;
            Zotero.Prefs.set(WV_LTK_HEIGHTS_PREF, wvLtLockHeightsString(m));
        } catch (e) {}
    }

    /** The tabs layout's mount (bm-layout-tabs.ts): with Bookmarks locked, the list host in the tree's
     *  container, first or last, and returned; else null, the host freed of the part (the layout then
     *  puts it back above the tree). */
    _wvLtkMount(this: WvLtkHost, win: WvLtkWin, colPane: Element): Element | null {
        try {
            const pos = this._wvLtkPos(win);
            const sec = this._wvLtkSec();
            const kind = sec ? "section" : "lock";
            const tb = this._wvBmpTreeBox(colPane);
            if (!pos || !tb) { this._wvLtkStrip(colPane); return null; }
            // At the top: a child of the column, between row 1's bar and Zotero's toolbar, so that
            // row 2 stays right above the list it acts on (MJT 2026-12-06, the header redesign,
            // §2.1). At the bottom: the tree's container's last child (place A: the tags splitter's
            // grab band stays free).
            const ztb = colPane.querySelector(":scope > [id^='zotero-toolbar-collection-tree']");
            const top = pos === "top" && !!ztb;
            const host = top ? this._wvBmpEnsure(win, colPane, ztb, colPane) : this._wvBmpEnsure(win, colPane, null, tb);
            if (!host) return null;
            host.classList.add(LTK_PART);
            host.classList.toggle(LTK_TOP, pos === "top");
            const doc = win.document;
            const tag = this._wvWireTag();
            // The header: first (after the band of a bottom part).
            let head = host.querySelector(":scope > .wv-ltk-head");
            if (head && (head.getAttribute("data-wv-tag") !== tag || head.getAttribute("data-wv-kind") !== kind)) { head.remove(); head = null; }
            if (!head) {
                const h: HTMLElement = wvHtmlEl(doc, "div", "wv-ltk-head");
                h.setAttribute("data-wv-tag", tag);
                h.setAttribute("data-wv-kind", kind);
                // The view's strip icon (left-tabs.ts LT_CSS draws it: `image.wv-ltk-icon`).
                const icon = doc.createXULElement("image");
                icon.className = "wv-ltk-icon";
                h.appendChild(icon);
                wvHtmlEl(doc, "span", "wv-ltk-name", wvStr("weavero-bm-title"), h);
                // The part's tools, then the padlock, then Zotero's twisty: the order of Weavero's
                // locked item-pane sections (pane-lock.ts), the design's §2.1.
                wvHtmlEl(doc, "div", "wv-ltk-search", undefined, h);
                wvHtmlEl(doc, "div", "wv-ltk-tools", undefined, h);
                // The padlock: a click unlocks -- the tabs layout's lock goes; the section, a lock too
                // since citetab.14 (DEC-21 amended 2026-12-07 21:3x), is hidden.
                const lock = doc.createXULElement("toolbarbutton");
                lock.className = "zotero-tb-button wv-ltk-padlock";
                wvL10n(lock, "weavero-panelock-button-unlock");
                lock.addEventListener("command", () => { try { const p = live(); if (p) p._wvLtkUnlockPart(win); } catch (e) {} });
                h.appendChild(lock);
                const tw = doc.createXULElement("toolbarbutton");
                tw.className = "zotero-tb-button wv-ltk-twisty";
                tw.addEventListener("command", () => { try { const p = live(); if (p) p._wvLtkFold(win, colPane); } catch (e) {} });
                h.appendChild(tw);
                h.addEventListener("contextmenu", (ev: Event) => {
                    try { const p = live(); if (p) p._wvLtkHeadMenu(win, colPane, ev as MouseEvent); } catch (e) {}
                });
                // A drop on the head goes to the list's end, as on the label row it replaces: with rows down to
                // the bottom, the list has no other empty part to drop on.
                const listOf = () => h.parentElement ? h.parentElement.querySelector(":scope > .wv-bmp-list") : null;
                h.addEventListener("dragover", (ev: Event) => { const p = live(); if (p) p._wvBmpDragOver(null, ev, listOf()); });
                h.addEventListener("drop", (ev: Event) => { const p = live(); if (p) p._wvBmpDrop(null, ev, listOf()).catch((e: unknown) => { Zotero.logError(e); }); });
                h.addEventListener("dragleave", (ev: Event) => {
                    const p = live(), to = (ev as DragEvent).relatedTarget as Node | null;
                    if (p && !(to && h.contains(to))) p._wvBmpClearDrop(listOf());
                });
                head = h;
            }
            let band = host.querySelector(":scope > .wv-ltk-band");
            if (band && band.getAttribute("data-wv-tag") !== tag) { band.remove(); band = null; }
            if (!band) {
                const b: HTMLElement = wvHtmlEl(doc, "div", "wv-ltk-band");
                b.setAttribute("data-wv-tag", tag);
                b.setAttribute("aria-hidden", "true");
                b.addEventListener("mousedown", (ev: Event) => {
                    try { const p = live(); if (p) p._wvLtkPress(win, colPane, ev as MouseEvent); } catch (e) {}
                });
                band = b;
            }
            // Bottom: [band][head][the list's own children]; top: [head][...][band].
            if (pos === "top") {
                if (host.firstElementChild !== head) host.insertBefore(head, host.firstElementChild);
                if (host.lastElementChild !== band) host.appendChild(band);
            }
            else {
                if (host.firstElementChild !== band) host.insertBefore(band, host.firstElementChild);
                if (band.nextElementSibling !== head) band.after(head);
            }
            return host;
        } catch (e) { Zotero.debug("[Weavero] left tabs lock: mount err: " + wvTabSessionErrText(e)); return null; }
    }

    /** The host back to a plain list (no part): header, band, classes, height. */
    _wvLtkStrip(this: WvLtkHost, colPane: Element) {
        try {
            const host = this._wvBmpHostOf(colPane) as (Element & ElementCSSInlineStyle) | null;
            if (!host) return;
            for (const el of Array.from(host.querySelectorAll(":scope > :is(.wv-ltk-head, .wv-ltk-band)"))) el.remove();
            host.classList.remove(LTK_PART, LTK_TOP, LTK_FOLDED, LTK_FLASH);
            if (host.style.height) host.style.removeProperty("height");
        } catch (e) {}
    }

    /** The tabs layout's apply, after the strip: the column's mark, the badges, the fit, the watch. */
    _wvLtkApply(this: WvLtkHost, win: WvLtkWin, colPane: Element) {
        try {
            const locks = this._wvLtkLocks();
            const pos = this._wvLtkPos(win);
            const was = colPane.getAttribute(LTK_ATTR) || "";
            if (was !== pos) {
                if (pos) colPane.setAttribute(LTK_ATTR, pos);
                else colPane.removeAttribute(LTK_ATTR);
                // The list's tools move between the toolbar's row 2 and the header: the box they leave
                // is emptied, so the render draws them in the one they go to.
                for (const box of [this._wvLtTools(colPane), this._wvLtSearchBox(colPane)]) {
                    if (box) while (box.firstChild) box.firstChild.remove();
                }
            }
            const strip = colPane.querySelector(":scope > .wv-lt-bar > .wv-lt-strip");
            if (strip) {
                for (const b of Array.from(strip.querySelectorAll(":scope > .wv-lt-tab"))) {
                    const v = b.getAttribute("data-wv-lt-tab") || "";
                    const at = locks[v] || "";
                    let badge = b.querySelector(":scope > .wv-ltk-badge");
                    if (!at) {
                        if (b.hasAttribute(LTK_ATTR)) b.removeAttribute(LTK_ATTR);
                        if (badge) badge.remove();
                        continue;
                    }
                    if (b.getAttribute(LTK_ATTR) !== at) b.setAttribute(LTK_ATTR, at);
                    if (!badge) { badge = wvHtmlEl(win.document, "div", "wv-ltk-badge", undefined, b) as Element; badge.setAttribute("aria-hidden", "true"); }
                }
            }
            // The section: the one padlock at the Bookmarks ▾ button's top or bottom end, as a locked
            // tab's (citetab.14; MJT, "with similar icons, both top and bottom").
            const bmb = colPane.querySelector(":scope > .wv-lt-bar > .wv-bm-tb-button");
            if (bmb) {
                const at = this._wvLtkSec() ? pos : "";
                let badge = bmb.querySelector(":scope > .wv-ltk-badge");
                if (!at) {
                    if (bmb.hasAttribute(LTK_ATTR)) bmb.removeAttribute(LTK_ATTR);
                    if (badge) badge.remove();
                }
                else {
                    if (bmb.getAttribute(LTK_ATTR) !== at) bmb.setAttribute(LTK_ATTR, at);
                    if (!badge) { badge = wvHtmlEl(win.document, "div", "wv-ltk-badge", undefined, bmb) as Element; badge.setAttribute("aria-hidden", "true"); }
                }
            }
            const tb = this._wvBmpTreeBox(colPane);
            const tag = this._wvWireTag();
            const w = LTK_RO.get(colPane);
            if (!pos || !tb) {
                if (w) { try { w.ro.disconnect(); } catch (e) {} LTK_RO.delete(colPane); }
                return;
            }
            if (!w || w.tag !== tag) {
                if (w) { try { w.ro.disconnect(); } catch (e) {} }
                const ro = new win.ResizeObserver(() => {
                    try { const p = live(); if (p && !win.closed) p._wvLtkFit(win, colPane); } catch (e) {}
                });
                ro.observe(tb);
                LTK_RO.set(colPane, { ro, tag });
            }
            this._wvLtkFit(win, colPane);
        } catch (e) { Zotero.debug("[Weavero] left tabs lock: apply err: " + wvTabSessionErrText(e)); }
    }

    /** Everything of the lock off `colPane` (the tabs layout's unmount; idempotent). */
    _wvLtkUnmount(this: WvLtkHost, colPane: Element) {
        try {
            const w = LTK_RO.get(colPane);
            if (w) { try { w.ro.disconnect(); } catch (e) {} LTK_RO.delete(colPane); }
            this._wvLtkStrip(colPane);
            colPane.removeAttribute(LTK_ATTR);
            for (const el of Array.from(colPane.querySelectorAll(".wv-ltk-badge"))) el.remove();
            for (const el of Array.from(colPane.querySelectorAll(":is(.wv-lt-tab, .wv-bm-tb-button)[" + LTK_ATTR + "]"))) el.removeAttribute(LTK_ATTR);
        } catch (e) {}
    }

    /** The boxes the list's tools go to while Bookmarks is locked (bm-layout-tabs.ts): row 1, hidden
     *  ("+", New Folder and Sort are in the header's menu), and the magnifier and funnel. */
    _wvLtkToolsBox(this: WvLtkHost, colPane: Element): Element | null {
        try { return colPane.hasAttribute(LTK_ATTR) ? colPane.querySelector(".wv-bmpane > .wv-ltk-head > .wv-ltk-tools") : null; } catch (e) { return null; }
    }

    _wvLtkSearchBox(this: WvLtkHost, colPane: Element): Element | null {
        try { return colPane.hasAttribute(LTK_ATTR) ? colPane.querySelector(".wv-bmpane > .wv-ltk-head > .wv-ltk-search") : null; } catch (e) { return null; }
    }

    /** Every locked column of `win` fitted now (the suite, a pref change). */
    _wvLtkFitNow(this: WvLtkHost, win: WvLtkWin) {
        for (const colPane of wvViewEls(win.document, "zotero-collections-pane") as Element[]) {
            if (colPane.hasAttribute(LTK_ATTR)) this._wvLtkFit(win, colPane);
        }
    }

    /** The part's height in its column: the remembered one, fitted (lib/lock-fit.ts) to the container
     *  less the tree's room; folded to its header when even the floor does not fit. Reads first,
     *  writes last (src-ts-dom.md). */
    _wvLtkFit(this: WvLtkHost, win: WvLtkWin, colPane: Element) {
        try {
            const host = this._wvBmpHostOf(colPane) as (HTMLElement | null);
            const tb = this._wvBmpTreeBox(colPane);
            const pos = colPane.getAttribute(LTK_ATTR);
            if (!host || !tb || !pos || !host.classList.contains(LTK_PART)) return;
            // A top part is the column's child beside the tree's container: the two share the
            // container's height plus the part's own.
            const outside = host.parentElement === colPane;
            const ch = tb.getBoundingClientRect().height + (outside ? host.getBoundingClientRect().height : 0) - (pos === "bottom" ? LTK_TAGS_BAND : 0);
            const drag = LTK_DRAG.get(win);
            const dragged = drag && drag.colPane === colPane;
            const sec = this._wvLtkSec() ? this._wvBmSecState(win) : null;
            // Folded by its twisty (the section: the window's state; the lock: for the window's
            // life), or for want of room (never kept).
            const fold = (sec ? sec.folded : LTK_USER_FOLD.has(colPane)) || ch - LTK_ROOM < LTK_FLOOR;
            let h = 0;
            if (!fold) {
                h = wvLockFit({
                    container: ch, room: LTK_ROOM, floor: LTK_FLOOR,
                    parts: [{ want: sec ? (sec.h > 0 ? sec.h : LTK_DEF_H) : this._wvLtkHeight("bookmarks") }],
                    dragged: dragged ? 0 : null, dragH: dragged && drag ? drag.h : null,
                })[0];
            }
            if (host.classList.contains(LTK_FOLDED) !== fold) host.classList.toggle(LTK_FOLDED, fold);
            const tw = host.querySelector(":scope > .wv-ltk-head > .wv-ltk-twisty");
            if (tw) {
                const tip = wvStr(fold ? "weavero-ltk-expand" : "weavero-ltk-collapse");
                if (tw.getAttribute("tooltiptext") !== tip) { tw.setAttribute("tooltiptext", tip); tw.setAttribute("aria-label", tip); }
                const ex = fold ? "false" : "true";
                if (tw.getAttribute("aria-expanded") !== ex) tw.setAttribute("aria-expanded", ex);
            }
            const want = fold ? "" : h + "px";
            if (host.style.height !== want) {
                if (want) host.style.height = want;
                else host.style.removeProperty("height");
            }
        } catch (e) {}
    }

    /** The head's twisty: the part folded to its head, or open again. */
    _wvLtkFold(this: WvLtkHost, win: WvLtkWin, colPane: Element) {
        try {
            if (this._wvLtkSec()) { this._wvBmSecSet(win, { folded: !this._wvBmSecState(win).folded }); return; }
            if (LTK_USER_FOLD.has(colPane)) LTK_USER_FOLD.delete(colPane);
            else LTK_USER_FOLD.add(colPane);
            this._wvLtkFit(win, colPane);
        } catch (e) {}
    }

    /** A click on a locked view's button: its part flashes (it is already in view). */
    _wvLtkFlash(this: WvLtkHost, win: WvLtkWin, node?: unknown) {
        try {
            const el = node as Element | null | undefined;
            const colPane = el && typeof el.closest === "function" ? el.closest("[id^='zotero-collections-pane']") : null;
            const cols = colPane ? [colPane] : (wvViewEls(win.document, "zotero-collections-pane") as Element[]);
            for (const c of cols) {
                const host = this._wvBmpHostOf(c);
                if (!host || !host.classList.contains(LTK_PART)) continue;
                host.classList.remove(LTK_FLASH);
                host.classList.add(LTK_FLASH);
                win.setTimeout(() => { try { host.classList.remove(LTK_FLASH); } catch (e) {} }, 700);
            }
        } catch (e) {}
    }

    /** The strip menu's lock entries, first (left-tabs.ts _wvLtMenuFill): Lock at Top / Lock at Bottom /
     *  Unlock, each hidden where it does nothing, none on a view phase 1 cannot lock. */
    _wvLtkMenuEntries(this: WvLtkHost, win: WvLtkWin, pop: Element, view: string) {
        const doc = win.document;
        const can = LTK_PHASE1.includes(view) && this._wvBmLayoutOn() && this._wvBmLayout().viewSwitch === "strip" && this._wvBmpOn();
        const at = this._wvLtkLocks()[view] || "";
        const entry = (key: string, l10n: string, pos: WvLtLockPos | "", hidden: boolean) => {
            const mi = wvMenuItem(doc, { l10n: { id: l10n }, cls: "menuitem-iconic wv-ltk-mi-padlock", onCommand: () => { const p = live(); if (p) p._wvLtkSet(view, pos); } }, pop);
            mi.id = "wv-lt-mi-" + key;
            wvSetBoolAttr(mi, "hidden", hidden);
        };
        entry("lock-top", "weavero-panelock-menu-lock-top", "top", !can || at === "top");
        entry("lock", "weavero-panelock-menu-lock", "bottom", !can || at === "bottom");
        entry("unlock", "weavero-panelock-menu-unlock", "", !can || !at);
        const sep = doc.createXULElement("menuseparator");
        sep.id = "wv-lt-mi-locksep";
        wvSetBoolAttr(sep, "hidden", !can);
        pop.appendChild(sep);
    }

    /** Row 1's menu in the layout "Button and Section" (left-tabs.ts _wvLtMenuFill, where the "Bookmarks
     *  Section" check entry was): the section's Lock at Top / Lock at Bottom / Unlock, this window's,
     *  each hidden where it does nothing. */
    _wvLtkSecMenuEntries(this: WvLtkHost, win: WvLtkWin, pop: Element) {
        const doc = win.document;
        const at = this._wvLtkPos(win);
        const entry = (key: string, l10n: string, pos: WvLtLockPos | "") => {
            const mi = wvMenuItem(doc, { l10n: { id: l10n }, cls: "menuitem-iconic wv-ltk-mi-padlock", onCommand: () => { const p = live(); if (p) p._wvLtkSetPos(win, pos); } }, pop);
            mi.id = "wv-lt-mi-bmsec-" + key;
            wvSetBoolAttr(mi, "hidden", at === pos);
        };
        entry("lock-top", "weavero-panelock-menu-lock-top", "top");
        entry("lock", "weavero-panelock-menu-lock", "bottom");
        entry("unlock", "weavero-panelock-menu-unlock", "");
    }

    /** A right-click on a part's header: Add Bookmark, New Folder, the sort, then the locks. */
    _wvLtkHeadMenu(this: WvLtkHost, win: WvLtkWin, _colPane: Element, e: MouseEvent) {
        try {
            e.preventDefault();
            e.stopPropagation();
            const doc = win.document;
            doc.getElementById(LTK_MENU_ID)?.remove();
            const menu = doc.createXULElement("menupopup") as unknown as WvLtkPopup;
            menu.id = LTK_MENU_ID;
            this._bmAppendAddBookmarkSubmenu(doc, menu, win);
            const item = (id: string, l10n: string, run: () => void, opts?: { radio?: boolean; checked?: boolean; disabled?: boolean; cls?: string }) => {
                const mi = wvMenuItem(doc, { l10n: { id: l10n }, cls: opts && opts.cls, onCommand: () => { try { run(); } catch (err) {} } }, menu);
                mi.id = id;
                if (opts && opts.radio) { mi.setAttribute("type", "radio"); wvSetBoolAttr(mi, "checked", !!opts.checked); }
                if (opts && opts.disabled) wvSetBoolAttr(mi, "disabled", true);
                return mi;
            };
            item("wv-ltk-mi-newfolder", "weavero-menu-bm-new-folder", () => {
                const p = live();
                if (!p) return;
                const name = p._bmPromptName(win, wvStr("weavero-bm-prompt-new-folder"), wvStr("weavero-bm-folder-default-name"));
                if (name) p._bmAddFolder(name).then(() => { const lp = live(); if (lp && !win.closed) lp._wvBmpRender(win, true); }).catch(() => {});
            });
            menu.appendChild(doc.createXULElement("menuseparator"));
            const field = this._wvReaderBmSortMode("library");
            const dir = this._wvReaderBmSortDir("library");
            const sort = (f?: string, d?: "asc" | "desc") => { const p = live(); if (p) p._bmApplyLibrarySort(win, f, d); };
            item("wv-ltk-mi-sort-manual", "weavero-menu-bm-sort-manual", () => sort("manual"), { radio: true, checked: field === "manual" });
            item("wv-ltk-mi-sort-name", "weavero-menu-bm-sort-name", () => sort("alpha"), { radio: true, checked: field === "alpha" });
            item("wv-ltk-mi-sort-date", "weavero-menu-bm-sort-date", () => sort("date"), { radio: true, checked: field === "date" });
            const manual = field === "manual";
            item("wv-ltk-mi-sort-asc", "weavero-menu-bm-sort-ascending", () => sort(undefined, "asc"), { radio: true, checked: !manual && dir === "asc", disabled: manual });
            item("wv-ltk-mi-sort-desc", "weavero-menu-bm-sort-descending", () => sort(undefined, "desc"), { radio: true, checked: !manual && dir === "desc", disabled: manual });
            menu.appendChild(doc.createXULElement("menuseparator"));
            // The locks, the section's too (citetab.14: Lock at Top / Lock at Bottom / Unlock where
            // Move to Top / Move to Bottom / Hide Bookmarks Section were), each hidden where it does
            // nothing.
            const at = this._wvLtkPos(win);
            const lockItem = (id: string, l10n: string, pos: WvLtLockPos | "") => {
                const mi = item(id, l10n, () => { const p = live(); if (p) p._wvLtkSetPos(win, pos); }, { cls: "menuitem-iconic wv-ltk-mi-padlock" });
                wvSetBoolAttr(mi, "hidden", at === pos);
            };
            lockItem("wv-ltk-mi-lock-top", "weavero-panelock-menu-lock-top", "top");
            lockItem("wv-ltk-mi-lock", "weavero-panelock-menu-lock", "bottom");
            lockItem("wv-ltk-mi-unlock", "weavero-panelock-menu-unlock", "");
            wvPopupHost(doc).appendChild(menu);
            menu.addEventListener("popuphidden", (ev: Event) => { try { if (ev.target === menu) menu.remove(); } catch (err) {} });
            menu.openPopupAtScreen(e.screenX, e.screenY, true);
        } catch (err) { Zotero.debug("[Weavero] left tabs lock: header menu err: " + wvTabSessionErrText(err)); }
    }

    // ---- the divider ----

    /** A press on a part's divider starts a drag of its height: the top edge of a bottom part (up:
     *  taller), the bottom edge of a top part (down: taller), as pane-lock's. */
    _wvLtkPress(this: WvLtkHost, win: WvLtkWin, colPane: Element, e: MouseEvent) {
        try {
            if (e.button !== 0) return;
            const host = this._wvBmpHostOf(colPane);
            if (!host || host.classList.contains(LTK_FOLDED)) return;
            e.preventDefault();
            e.stopPropagation();
            const h0 = host.getBoundingClientRect().height;
            LTK_DRAG.set(win, { colPane, y0: e.clientY, h0, top: host.classList.contains(LTK_TOP), h: h0 });
            colPane.classList.add("wv-ltk-dragging");
            const tag = this._wvWireTag();
            wvUnlisten(win, "ltLock:dragMove");
            wvUnlisten(win, "ltLock:dragUp");
            wvListen(win, "ltLock:dragMove", "mousemove", (ev: MouseEvent) => {
                const p = live();
                if (!p) return;
                // The button let go where no mouseup reached the window.
                if (typeof ev.buttons === "number" && !(ev.buttons & 1)) { p._wvLtkDragEnd(win); return; }
                p._wvLtkDragTo(win, ev.clientY);
            }, true, tag);
            wvListen(win, "ltLock:dragUp", "mouseup", (ev: MouseEvent) => {
                const p = live();
                if (!p) return;
                p._wvLtkDragTo(win, ev.clientY);
                p._wvLtkDragEnd(win);
            }, true, tag);
        } catch (err) { Zotero.debug("[Weavero] left tabs lock: press err: " + wvTabSessionErrText(err)); }
    }

    _wvLtkDragTo(this: WvLtkHost, win: WvLtkWin, y: number) {
        const d = LTK_DRAG.get(win);
        if (!d || typeof y !== "number") return;
        d.h = Math.max(1, d.h0 + (d.top ? y - d.y0 : d.y0 - y));
        this._wvLtkFit(win, d.colPane);
    }

    /** What the drag leaves drawn is remembered; every window's part takes it (the pref's observer). */
    _wvLtkDragEnd(win: WvLtkWin) {
        try { wvUnlisten(win, "ltLock:dragMove"); wvUnlisten(win, "ltLock:dragUp"); } catch (e) {}
        const d = LTK_DRAG.get(win);
        LTK_DRAG.delete(win);
        if (!d) return;
        try { d.colPane.classList.remove("wv-ltk-dragging"); } catch (e) {}
        try {
            const host = (this as unknown as WvLtkHost)._wvBmpHostOf(d.colPane) as HTMLElement | null;
            const h = host ? parseFloat(host.style.height) : NaN;
            const self = this as unknown as WvLtkHost & { _wvLtkSetHeight(v: string, h: number): void };
            if (!(h > 0)) return;
            // The section: this window's height (and the last one, for a new window); the lock:
            // every window's.
            if (self._wvLtkSec()) self._wvBmSecSet(win, { h });
            else self._wvLtkSetHeight("bookmarks", h);
        } catch (e) {}
    }

    /** The header menu out of every window (left-tabs.ts _wvLtRemove). */
    _wvLtkRemoveWin(win: WvLtkWin) {
        try { win.document.getElementById(LTK_MENU_ID)?.remove(); } catch (e) {}
        try { wvUnlisten(win, "ltLock:dragMove"); wvUnlisten(win, "ltLock:dragUp"); } catch (e) {}
        LTK_DRAG.delete(win);
    }
}

const _ltkDescriptors = Object.getOwnPropertyDescriptors(_LeftTabsLockMixin.prototype);
delete (_ltkDescriptors as { constructor?: unknown }).constructor;
export const leftTabsLockMethods = _ltkDescriptors;
