// Module: Firefox-style TAB GROUPS for the MAIN window tab bar.
//
// A group is { id, name, color, collapsed, members:[{libraryID, itemKey}] },
// persisted in the `weavero.tabGroups` pref (same item-keyed pattern as
// pinned tabs, so groups survive restarts and re-attach to session-restored
// tabs). Rendering decorates Zotero's React-owned tab strip:
//   - member tabs get `wv-grouped-tab` + a colored underline
//     (inset box-shadow driven by the --wv-group-color CSS var);
//   - a colored, named CHIP (`.wv-tab-group-chip`) is inserted as a
//     sibling before the group's first open tab. React tolerates foreign
//     siblings; the tab-bar MutationObserver (the pinned-tabs one) re-runs
//     `_applyTabGroups` after every React rewrite, and every mutation here
//     is check-before-write so the observer settles instead of looping;
//   - clicking the chip collapses/expands (members display:none);
//     right-clicking it opens the editor panel (rename / recolor /
//     ungroup / close group).
// Group membership is managed from the tab context menu — a Firefox-style
// "Add Tab to Group ▸" submenu (New Group + colored-dot entries per group;
// rebuilt from the live list on every popupshowing) and "Remove from Tab
// Group". v1 is menu-driven — no drag-into-group gestures yet.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvSetBoolAttr, wvHtmlEl } from "../lib/dom";
import { wvOnRealHover } from "../lib/hover";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvSleep, wvTimeout } from "../lib/timers";
import { wvFrontBack, wvFrontNow } from "../lib/front-back";
import { wvLivePlugin } from "../lib/live";
import { wvHoldWholeGroups } from "../lib/group-one-window";
import { wvMenuItem, wvMMRegister, wvMenuImage, wvMMUnregister } from "../lib/menu";
import { wvStoreWrite } from "../lib/store";
import { wvUnsavedPref } from "../lib/unsaved";
import { WvWindowStoreHold, wvFirstDocTab, wvFirstMovableIndex, wvIsFixedLibraryTab, wvIsLibraryTabID, wvLibraryTabPinned, wvMainWins, wvNativeWindows, wvWindowLeaving, wvWinType, wvZoteroPinsTabs, wvSelectOneThatStays } from "../lib/windows";
import { wvAccelAny } from "../lib/keys";
import { WV_NOVA_RING_GRADIENT, WV_NOVA_TAB_SELECTED_LIGHT, WV_NOVA_TAB_SELECTED_DARK, WV_NOVA_PILL_RADIUS } from "./constants";
import { wvL10n, wvStr, wvDataLabel } from "../lib/l10n";
import { wvTabsMenuItemOf, wvTabsMenuUnloadedRow } from "../lib/tabs-rows";
import { wvClosedGroupLast } from "../lib/closed-order";
import { wvRecordClosedGroup, wvCloseGroupTabs, wvCloseGroupDeckTabs } from "../lib/group-close";
import { wvLibrariesToLoad, wvLoadLibraries, wvTabItemRef, WvItemKey } from "../lib/load-items";

/** A surface the tab multi-select runs on: the main window's tab bar
 *  (Zotero's `.tab` nodes + the pinned mirrors, Zotero_Tabs for the active
 *  tab and the order) or the reader window's deck strip (`.wv-window-tab`
 *  nodes, `win._wvWT` for both). The selection lives in `win[key]`, a Set
 *  of string tab IDs; `groupable` keeps Zotero 9/10's fixed library tab out
 *  of the main window's selection (on Zotero 11 a library tab is a tab like
 *  any other, `wvIsFixedLibraryTab`). */
interface WvTabSelModel {
    key: string;
    hit(p: any, e: any): { el: any; id: string } | null;
    active(win: any): string | null;
    ids(win: any): string[];
    elements(win: any): Array<[any, string]>;
    groupable(id: string): boolean;
    /** The tabs of the surface its filter hides, never selected (_wvTabSelSync). */
    hidden?(win: any): string[];
    trace?(p: any, win: any, hit: any, e: any, accel: boolean): void;
}

const WV_TABSEL_MAIN: WvTabSelModel = {
    key: "_wvSelTabIDs",
    hit: (p, e) => p._wvTabMultiSelHit(e),
    active: (win) => (win.Zotero_Tabs && win.Zotero_Tabs.selectedID) || null,
    ids: (win) => ((win.Zotero_Tabs && win.Zotero_Tabs._tabs) || []).map((t: any) => t.id),
    elements: (win) => [
        ...Array.from(win.document.querySelectorAll("#tab-bar-container .tab[data-id]"), (el: any) => [el, el.getAttribute("data-id")] as [any, string]),
        // The pinned mirrors too (a loose pin's visible face).
        ...Array.from(win.document.querySelectorAll("#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id]"), (el: any) => [el, el.getAttribute("data-tab-id")] as [any, string]),
    ],
    groupable: (id) => !wvIsFixedLibraryTab(id),   // only an older Zotero's fixed library tab is out
    // "Also Filter the Tab Bar" (tabs.ts _applyTabBarFilter); a pin with a mirror is still in the bar.
    hidden: (win) => Array.from((win._wvTabBarHiddenIDs || []) as Iterable<string>)
        .filter((id) => !win.document.querySelector('#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id="' + win.CSS.escape(id) + '"]')),
    // The press ring (dev.22 / dev.28 diagnostics for MJT's multi-drag delay).
    trace: (p, win, hit, e, accel) => {
        try { p._wvTGDbg("press " + (accel ? "accel" : e.shiftKey ? "shift" : "plain") + " on " + String(hit.el.className).split(" ")[0] + " id=" + hit.id + " sel=" + (win._wvSelTabIDs ? win._wvSelTabIDs.size : 0)); } catch (eL) {}
        // How long the press keeps the main thread (Zotero selects the
        // tab on mousedown, tabBar.jsx handleTabMouseDown: a reader switch
        // and everything that follows it run before the drag can start).
        try {
            const tP = Date.now();
            const act = win.Zotero_Tabs && win.Zotero_Tabs.selectedID;
            win.setTimeout(() => {
                try { p._wvTGDbg("press settled +" + (Date.now() - tP) + "ms (active " + act + " -> " + (win.Zotero_Tabs && win.Zotero_Tabs.selectedID) + ")"); } catch (e2) {}
            }, 0);
        } catch (eT) {}
    },
};

const WV_TABSEL_READER: WvTabSelModel = {
    key: "_wvSelWTabIDs",
    hit: (_p, e) => {
        const t = e && e.target && e.target.closest && e.target.closest(".wv-window-tab");
        return t ? { el: t, id: t.getAttribute("data-wv-tab-id") } : null;
    },
    active: (win) => { const st = win._wvWT; return st && st.activeId != null ? String(st.activeId) : null; },
    ids: (win) => (((win._wvWT && win._wvWT.tabs) || []) as any[]).map((t: any) => String(t.id)),
    elements: (win) => Array.from(win.document.querySelectorAll(".wv-window-tabs .wv-window-tab"), (el: any) => [el, el.getAttribute("data-wv-tab-id")] as [any, string]),
    groupable: () => true,
};

/** A tab surface for the group operations: the main window's bar (Zotero_Tabs,
 *  Zotero 9/10's fixed library tab first, positions settled through Zotero_Tabs.move, the
 *  pinned-first and other-group rules) or the reader window's deck
 *  (`win._wvWT.tabs`, reordered in place, then re-rendered and persisted). */
interface WvTabSurface {
    kind: string;
    /** The surface's tabs in order, or null when the surface is not usable. */
    tabs(win: any): any[] | null;
    id(tab: any): string;
    find(win: any, id: any): any;
    groupable(tab: any): boolean;
    /** The strip's tab nodes in order, as {id, rect()}. */
    elements(win: any): Array<{ id: string; rect: () => any }>;
    clampSlot(p: any, win: any, nonMembers: string[], slot: number): number;
    reorder(p: any, win: any, desired: string[]): void;
    close(p: any, win: any, id: any): void;
    send(p: any, win: any, tab: any, home: any, groupID: any): void;
    /** Position a just-added member next to its group. */
    place(p: any, win: any, tab: any, groupID: any, desiredIndex?: number): void;
    afterNewGroup(p: any, win: any, members: any[]): void;
}

const WV_SURFACE_MAIN: WvTabSurface = {
    kind: "main",
    tabs: (win) => { const Z = win && win.Zotero_Tabs; return (Z && Z._tabs && typeof Z.move === "function") ? Z._tabs : null; },
    id: (t) => t && t.id,
    find: (win, id) => { const Z = win && win.Zotero_Tabs; return (Z && Z._tabs && Z._tabs.find((t: any) => t && t.id === id)) || null; },
    groupable: (t) => !!t && !wvIsFixedLibraryTab(t.id),
    elements: (win) => Array.from(win.document.querySelectorAll("#tab-bar-container .tab[data-id]"), (el: any) => ({ id: el.getAttribute("data-id"), rect: () => el.getBoundingClientRect() })),
    // Never before Zotero 9/10's fixed library tab, never before a pinned tab,
    // never inside another group's run.
    clampSlot: (p, win, nonMembers, slot) => p._wvTabGroupSlotSnap(win, nonMembers, Math.max(p._wvTabGroupMinSlot(win, nonMembers), slot)),
    // Settle each id at its exact index, left to right.
    reorder: (_p, win, desired) => {
        const Z = win.Zotero_Tabs;
        for (let i = 0; i < desired.length; i++) {
            const cur = Z._tabs.findIndex((t: any) => t && t.id === desired[i]);
            if (cur >= 0 && cur !== i) { try { Z.move(desired[i], i); } catch (e) {} }
        }
    },
    close: (_p, win, id) => win.Zotero_Tabs.close(id),
    send: (p, win, tab, home, groupID) => p._wvTabGroupSendTabToWin(win, tab.id, home, groupID),
    // `desiredIndex` (from a precise popup drop) -> clamp into the group's
    // contiguous run so the tab lands where the user aimed WITHOUT splitting
    // the group; else directly after the last member.
    place: (p, win, tab, groupID, desiredIndex) => {
        const Z_Tabs = win.Zotero_Tabs, tabID = tab.id;
        let firstIdx = -1, lastIdx = -1, lastPinnedInGroup = -1;
        for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
            const t = Z_Tabs._tabs[i];
            if (t.id === tabID) continue;   // exclude self
            if (p._wvTabGroupStamp(t) === groupID) {
                if (firstIdx < 0) firstIdx = i;
                lastIdx = i;
                if (p._wvTabIsPinned(win, t)) lastPinnedInGroup = i;
            }
        }
        if (lastIdx < 0 || typeof Z_Tabs.move !== "function") return;
        let target: number;
        if (typeof desiredIndex === "number" && firstIdx >= 0) {
            // Keep the drop within [firstMember, lastMember+1] so the group stays one run.
            target = Math.max(firstIdx, Math.min(desiredIndex, lastIdx + 1));
        } else {
            target = lastIdx + 1;
        }
        // Pinned-first invariant: an UNPINNED tab can't land before a pinned
        // member of the same group (Zotero forbids an unpinned tab left of a
        // pinned one).
        const dragPinned = p._wvTabIsPinned(win, tab);
        if (!dragPinned && lastPinnedInGroup >= 0) target = Math.max(target, lastPinnedInGroup + 1);
        // No removal shift here: Zotero_Tabs.move steps a rightward index back
        // itself (tabs.js: `if (newIndex > tabIndex) newIndex--`). The old
        // `target--` on top of it landed a tab added from the LEFT one slot
        // short -- inside the run, but before the last member (2026-10-21,
        // found by the surfaces guard).
        p._wvTGDbg("addTab: gid=" + String(groupID).slice(-4) + " desired=" + desiredIndex
            + " run=[" + firstIdx + "," + lastIdx + "] pinnedInGrp=" + lastPinnedInGroup
            + " dragPinned=" + dragPinned + " -> move to " + target);
        Z_Tabs.move(tabID, target);
    },
    afterNewGroup: () => {},
};

const WV_SURFACE_READER: WvTabSurface = {
    kind: "reader",
    tabs: (win) => { const st = win && win._wvWT; return (st && Array.isArray(st.tabs)) ? st.tabs : null; },
    id: (t) => String(t.id),
    find: (win, id) => { const st = win && win._wvWT; return (st && st.tabs && st.tabs.find((t: any) => String(t.id) === String(id))) || null; },
    groupable: () => true,
    elements: (win) => Array.from(win.document.querySelectorAll(".wv-window-tabstrip .wv-window-tabs > .wv-window-tab[data-wv-tab-id]"), (el: any) => ({ id: el.getAttribute("data-wv-tab-id"), rect: () => el.getBoundingClientRect() })),
    clampSlot: (_p, _win, _nonMembers, slot) => slot,
    reorder: (p, win, desired) => {
        const st = win._wvWT;
        const byId = new Map(st.tabs.map((t: any) => [String(t.id), t]));
        st.tabs = desired.map((id: string) => byId.get(id)).filter(Boolean);
        try { p._wvWTRenderStrip(win); } catch (e) {}
        try { p._wvWTPersistSaveDebounced(); } catch (e) {}
    },
    close: (p, win, id) => p._wvWTCloseTab(win, id),
    send: (p, win, tab, home, groupID) => p._wvTabGroupSendDeckTabToWin(win, tab, home, groupID),
    // By the tab's id: a reader window can hold two tabs of one item, and the
    // item's first tab is not always the one that joined (issue #91).
    place: (p, win, tab, groupID) => p._wvTabGroupDeckPlaceNearGroup(win, tab.itemID, groupID, tab.id),
    // Cluster the members contiguously at the first member's slot, drop the
    // strip selection, re-render + persist.
    afterNewGroup: (p, win, members) => {
        const st = win._wvWT;
        if (st && members.length > 1) {
            const firstIdx = st.tabs.findIndex((t: any) => t === members[0]);
            const rest = st.tabs.filter((t: any) => members.indexOf(t) < 0);
            rest.splice(Math.min(firstIdx, rest.length), 0, ...members);
            st.tabs = rest;
        }
        p._wvWTMultiSelClear(win);
        try { p._wvWTRenderStrip(win); } catch (e) {}
        try { p._wvWTPersistSaveDebounced(); } catch (e) {}
    },
};

declare const Zotero: any;
declare const Services: any;

/** A window a tab moves from or to: a main window (its tab bar) or a reader
 *  window (its deck). */
interface WvMoveWin {
    Zotero_Tabs?: { close(id: string | number): void };
    _wvWT?: unknown;
}

/** The block a split's two tabs take in the strip while dragged together
 *  (_wvDragCacheGeom): the first tab's left outer edge to the last one's right
 *  outer edge, margins included (a pair's tabs carry the pill's margins,
 *  tab-split.ts). `nat` gives an element's natural edges (the rect without its
 *  translate); null reads the rects as they are. */
function wvPairSpan(win: any, a: any, b: any, nat: ((el: any) => { left: number; right: number }) | null): { left: number; right: number } {
    const ra = nat ? nat(a) : a.getBoundingClientRect();
    const rb = nat ? nat(b) : b.getBoundingClientRect();
    const firstIsA = ra.left <= rb.left;
    const first = firstIsA ? a : b, last = firstIsA ? b : a;
    const rf = firstIsA ? ra : rb, rl = firstIsA ? rb : ra;
    let ml = 0, mr = 0;
    try { ml = parseFloat(win.getComputedStyle(first).marginLeft) || 0; } catch (e) {}
    try { mr = parseFloat(win.getComputedStyle(last).marginRight) || 0; } catch (e) {}
    return { left: rf.left - ml, right: rl.right + mr };
}

/** Firefox's nine group colours in Firefox's picker order (tabgroup-menu.js
 *  `COLORS`: blue, purple, cyan, orange, yellow, pink, green, gray, red --
 *  MJT 2026-10-07; the order also drives the auto-colour of new groups).
 *  Stored by name; an older Weavero shows an unknown name as blue (the
 *  _tabGroupColorHex fallback), without rewriting it. `hex` is the classic
 *  light-theme colour (WV_CLASSIC_GROUP_COLORS.l), the last-resort fallback. */
const WV_GROUP_COLORS: Array<{ id: string; hex: string }> = [
    { id: "blue", hex: "#0053cb" },
    { id: "purple", hex: "#8627a8" },
    { id: "cyan", hex: "#007792" },
    { id: "orange", hex: "#ae2000" },
    { id: "yellow", hex: "#985500" },
    { id: "pink", hex: "#ad0059" },
    { id: "green", hex: "#007700" },
    { id: "gray", hex: "#5e6a77" },
    { id: "red", hex: "#b20037" },
];

/** Firefox's NON-nova group colours, used while Firefox-style tabs are OFF
 *  (tabs.css default block: --tab-group-<c> = light-dark(--color-<c>-70,
 *  --color-<c>-20), text --tab-group-<c>-invert = light-dark(--color-<c>-0,
 *  --color-<c>-70); gray hard-coded light-dark(#5e6a77, #99a6b4) with text
 *  light-dark(#f2f9ff, #5e6a77)). The oklch tokens (tokens-shared.css) are
 *  resolved by Gecko itself -- canvas fillStyle on Zotero 10 / Gecko 140,
 *  2026-10-07 -- so the chips carry what Firefox paints. l/d = light/dark
 *  background, tl/td = light/dark-theme text. */
const WV_CLASSIC_GROUP_COLORS: { [id: string]: { l: string; d: string; tl: string; td: string } } = {
    blue:   { l: "#0053cb", d: "#84c6ff", tl: "#e2f7ff", td: "#0053cb" },
    purple: { l: "#8627a8", d: "#eaabff", tl: "#ffecff", td: "#8627a8" },
    cyan:   { l: "#007792", d: "#61dce9", tl: "#cfffff", td: "#007792" },
    orange: { l: "#ae2000", d: "#ffb57a", tl: "#ffecd8", td: "#ae2000" },
    yellow: { l: "#985500", d: "#f5cc58", tl: "#fff4d0", td: "#985500" },
    pink:   { l: "#ad0059", d: "#ff9fc3", tl: "#ffe8f4", td: "#ad0059" },
    green:  { l: "#007700", d: "#8adf8d", tl: "#e1ffe1", td: "#007700" },
    gray:   { l: "#5e6a77", d: "#99a6b4", tl: "#f2f9ff", td: "#5e6a77" },
    red:    { l: "#b20037", d: "#ffa0aa", tl: "#ffe8ea", td: "#b20037" },
};

/** Firefox 157 nova group colours, used while Firefox-style tabs are on:
 *  --tab-group-<c> = light-dark(--color-<c>-50, --color-<c>-30) and
 *  --tab-group-<c>-text = light-dark(white, --color-<c>-90) (tab.tokens.css
 *  nova block; gray from the foundation block), resolved against the nova
 *  palette in tokens-shared.css. l/d = light/dark background, td = dark-theme
 *  text (light-theme text is white). */
const WV_NOVA_GROUP_COLORS: { [id: string]: { l: string; d: string; td: string } } = {
    blue:   { l: "#455fe7", d: "#7bb2ff", td: "#111524" },
    red:    { l: "#c52d4f", d: "#ff8998", td: "#211014" },
    yellow: { l: "#b26100", d: "#f3a81e", td: "#270f00" },
    green:  { l: "#008865", d: "#4acca6", td: "#001e12" },
    pink:   { l: "#b32e9f", d: "#f585d3", td: "#1e111b" },
    purple: { l: "#9540c8", d: "#d490ff", td: "#1a1220" },
    cyan:   { l: "#0a809f", d: "#4cc4e1", td: "#011c23" },
    gray:   { l: "#515054", d: "#949297", td: "#121114" },
    orange: { l: "#cd4208", d: "#ff9565", td: "#250e0b" },
};

/** What the reopen paths read of a stored group. */
interface WvGroupState { id: string; saved?: boolean; members?: WvItemKey[] }

class _TabGroupsMixin {
    [k: string]: any;

    // ---- Pref model --------------------------------------------------------

    _getEnableTabGroups() {
        return (this as any)._wvPref("enableTabGroups");
    }

    /** Read the persisted groups. Each: { id, name, color, collapsed,
     *  members: [{libraryID, itemKey}] }. */
    _tabGroupsGet(): any[] {
        try {
            const raw = Zotero.Prefs.get("weavero.tabGroups");
            if (!raw) return [];
            const arr = JSON.parse(String(raw));
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }

    _tabGroupsSet(arr: any[]) {
        wvUnsavedPref(this, "groups", "weavero-backups-store-tab-groups", "weavero.tabGroups", JSON.stringify(arr || []));
        // Defence-in-depth mirror into the Weavero data dir. The pref lives in
        // prefs.js; a lost/corrupt prefs.js (a real Zotero failure mode) left the
        // 2026-07-23 incident with NO recovery source. This file is a second copy.
        try { (this as any)._wvTabGroupsBackupWrite(arr || []); } catch (e) {}
    }

    /** Serialised atomic write of the tab-groups backup mirror. Rotates the
     *  previous generation to `.bak` ONLY when a group is about to disappear
     *  from the mirror -- so after any wrongful deletion the lost group is
     *  still recoverable from the .bak. (The 2026-07-26 BN-update incident:
     *  the mirror faithfully overwrote itself with the post-loss state, so
     *  the only copy of the deleted group was clobbered within minutes.)
     *  Rotating only on group-removal keeps the .bak from being churned by
     *  the frequent membership-only rewrites. */
    _wvTabGroupsBackupWrite(this: any, arr: any[]) {
        const path = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "tab-groups.json");
        const newIds = new Set((arr || []).map((g: any) => g && g.id));
        // lib/store.ts: the .bak rotation runs on the chain, against the
        // previous on-disk document, only when a group is about to vanish.
        this._wvTabGroupsBackupChain = wvStoreWrite(path,
            { version: 1, savedAt: new Date().toISOString(), groups: arr || [] },
            { rotateBak: (prev: any) => {
                const prevGroups = (prev && Array.isArray(prev.groups)) ? prev.groups : [];
                return prevGroups.some((g: any) => g && !newIds.has(g.id));
            } });
        return this._wvTabGroupsBackupChain;
    }

    _tabGroupColorHex(colorID: any) {
        const c = WV_GROUP_COLORS.find(x => x.id === colorID) || WV_GROUP_COLORS[0];
        // Firefox's colours either way: nova's with Firefox-style tabs on
        // (MJT 2026-09-28, comparison C), Firefox's classic non-nova ones
        // otherwise (MJT 2026-10-07) -- both light or dark with the theme.
        // Every consumer gets a real hex (menu dots are generated SVGs), so
        // the choice happens here and _wvTabGroupApplyEverywhere re-renders
        // on a design or theme switch.
        try {
            const dark = this._wvUiIsDark();
            const n = WV_NOVA_GROUP_COLORS[c.id];
            if (n && (this as any)._getSelectedTabRing()) return dark ? n.d : n.l;
            const k = WV_CLASSIC_GROUP_COLORS[c.id];
            if (k) return dark ? k.d : k.l;
        } catch (e) {}
        return c.hex;
    }

    /** Text on a group chip, Firefox's: nova (Firefox-style tabs on) white in
     *  the light theme and --tab-group-<colour>-text in the dark one; classic
     *  (off) the --tab-group-<colour>-invert pair -- the pale tint in the
     *  light theme, the deep colour in the dark one. */
    _tabGroupTextHex(colorID: any) {
        try {
            const c = WV_GROUP_COLORS.find(x => x.id === colorID) || WV_GROUP_COLORS[0];
            const dark = this._wvUiIsDark();
            const n = WV_NOVA_GROUP_COLORS[c.id];
            if (n && (this as any)._getSelectedTabRing()) return dark ? n.td : "#ffffff";
            const k = WV_CLASSIC_GROUP_COLORS[c.id];
            if (k) return dark ? k.td : k.tl;
        } catch (e) {}
        return "#ffffff";
    }

    _wvUiIsDark(): boolean {
        try { const w: any = Zotero.getMainWindow(); return !!(w && w.matchMedia("(prefers-color-scheme: dark)").matches); }
        catch (e) { return false; }
    }

    /** The LIVE group containing (libraryID, itemKey), or null. SAVED (parked)
     *  groups are deliberately EXCLUDED: a saved group's membership is a stored
     *  snapshot, fully decoupled from open tabs — an open tab whose item is a
     *  saved member is NOT "in" the group (no chip, not nested in the tabs menu).
     *  Persistence/reopen still read `g.members` directly. */
    _tabGroupOfKey(libraryID: any, itemKey: any) {
        const groups = this._tabGroupsGet();
        return groups.find((g: any) => !(g as any).saved && (g.members || []).some(
            (m: any) => m.libraryID === libraryID && m.itemKey === itemKey)) || null;
    }

    /** Create a group and return it. `firstKey` optional {libraryID,itemKey}. */
    _tabGroupCreate(name: string, color: string, firstKey?: any) {
        const groups = this._tabGroupsGet();
        const g = {
            id: "wvg-" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
            name: String(name || ""),
            color: WV_GROUP_COLORS.some(c => c.id === color) ? color : "blue",
            collapsed: false,
            members: [] as any[],
        };
        groups.push(g);
        this._tabGroupsSet(groups);
        if (firstKey) this._tabGroupAddKey(g.id, firstKey);
        return g;
    }

    /** The next group colour, by rotation through the palette (matches the
     *  `_wvTabGroupNewFromTabs` convention so new groups cycle colours). */
    _wvTabGroupNextColor(): string {
        try {
            const groups = this._tabGroupsGet();
            return WV_GROUP_COLORS[groups.length % WV_GROUP_COLORS.length].id;
        } catch (e) { return "blue"; }
    }

    /** Add a key to a group's item-key SHADOW (removing it from any other
     *  group's shadow first). The shadow is a saved/restart fallback only —
     *  live membership is the per-tab stamp — so groups are NO LONGER deleted
     *  here when their shadow empties (a live group can have an empty shadow);
     *  `_applyTabGroups` deletes a group only when no tab is stamped anywhere.
     *  SAVED (parked) groups' snapshots are FROZEN: live-tab churn must never
     *  bleed a parked group's members away (that emptied two saved groups to
     *  0 members — nothing left to reopen). Only the target group itself may
     *  be saved here (filing a tab into a closed group). */
    _tabGroupAddKey(groupID: any, key: any) {
        if (!key || key.libraryID == null || !key.itemKey) return;
        const groups = this._tabGroupsGet();
        for (const g of groups) {
            if ((g as any).saved && g.id !== groupID) continue;   // parked snapshots are frozen
            g.members = (g.members || []).filter(
                (m: any) => !(m.libraryID === key.libraryID && m.itemKey === key.itemKey));
        }
        const g = groups.find((x: any) => x.id === groupID);
        if (g) g.members.push({ libraryID: key.libraryID, itemKey: key.itemKey });
        this._tabGroupsSet(groups);
    }

    /** Remove an item from its group: clear the per-tab STAMP on every open tab
     *  showing it (the live membership) AND drop it from every group's item-key
     *  shadow. Does NOT delete now-shadowless groups (apply handles deletion via
     *  the stamp). */
    _tabGroupRemoveKey(libraryID: any, itemKey: any) {
        // Clear the live stamp on every open tab for this item, in any window.
        try {
            this._wvTabGroupForEachOpenTab((t) => {
                const k = this._wvTabGroupDeckKey(t);
                if (k && k.libraryID === libraryID && k.itemKey === itemKey) this._wvTabGroupSetStamp(t, null);
            });
        } catch (e) {}
        const groups = this._tabGroupsGet();
        for (const g of groups) {
            if ((g as any).saved) continue;   // parked snapshots are frozen (live-tab lifecycle only)
            g.members = (g.members || []).filter(
                (m: any) => !(m.libraryID === libraryID && m.itemKey === itemKey));
        }
        this._tabGroupsSet(groups);
    }

    /** Cross-window move / tear-out: a tab leaving its window leaves its group
     *  (Firefox model — the group doesn't follow the tab to the new window).
     *  Call this BEFORE closing the source tab. */
    _wvForgetTabGroupForItem(itemID: any) {
        try {
            const it: any = (itemID != null) && Zotero.Items.get(itemID);
            if (!it) return;
            this._tabGroupRemoveKey(it.libraryID, it.key);
        } catch (e) {}
    }

    /** Delete a group (tabs stay open — "Ungroup"). */
    _tabGroupDelete(groupID: any) {
        // Clear the per-tab stamp on every member so its tabs become ungrouped
        // (Ungroup keeps the tabs open).
        try { this._wvTabGroupForEachOpenTab((t) => { if (this._wvTabGroupStamp(t) === groupID) this._wvTabGroupSetStamp(t, null); }); } catch (e) {}
        this._tabGroupsSet(this._tabGroupsGet().filter((g: any) => g.id !== groupID));
    }

    _tabGroupUpdate(groupID: any, patch: any) {
        const groups = this._tabGroupsGet();
        const g = groups.find((x: any) => x.id === groupID);
        if (!g) return;
        Object.assign(g, patch || {});
        this._tabGroupsSet(groups);
    }

    /** Re-render groups EVERYWHERE: every main window's tab bar and every
     *  reader window's strip (the reader strip re-render includes its own
     *  group pass). */
    _wvTabGroupApplyEverywhere() {
        try { for (const w of Zotero.getMainWindows()) this._applyTabGroups(w); } catch (e) {}
        try {
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                if (w._wvWT) { try { (this as any)._wvWTRenderStrip(w); } catch (e) {} }
            }
        } catch (e) {}
    }

    // ---- Styles -------------------------------------------------------------

    /** Firefox 157 "nova" tab shape: pill-shaped tabs (MJT 2026-09-25: "I
     *  want the rounded shape") plus the selected-tab outline (pref
     *  weavero.selectedTabRing, default ON since 2026-09-28). Firefox draws it as a 1px transparent
     *  border with the gradient painted into `background-clip: border-area`
     *  (tabs.css, only for [selected]:not([multiselected])); Zotero's Gecko
     *  140 lacks border-area and Zotero already uses the tab's border as its
     *  separator, so the ring is a masked ::before (free on Zotero tabs --
     *  ::after carries the group line and the anchor mark). Same colours as
     *  nova: --color-violet-30 #b89cff -> --color-orange-30 #ff9565 at 96deg.
     *  Multi-selected tabs keep Weavero's accent outlines (Firefox's model);
     *  high-contrast modes keep Zotero's look (Firefox drops the gradient
     *  there too). Both strips: Zotero's tab bar and the reader/note-window
     *  strip, which copies Zotero's selected tab. The colours and the pill
     *  radius are constants.ts WV_NOVA_*, published as --wv-ff-* variables;
     *  the Tabs layout's view switch keys on this sheet and reads them
     *  (left-tabs.ts LT_CSS, MJT 2026-12-06). */
    _wvEnsureSelectedTabRing(doc: any) {
        try {
            if (!doc) return;
            const on = !!(this as any)._getSelectedTabRing();
            // The group colours differ per theme (nova's AND the classic ones):
            // re-render chips and lines when the theme flips. One listener per
            // window and INSTANCE, calling the live plugin, taken off by
            // destroy (_wvTabGroupWinObserversOff). "One listener for the
            // window's life" kept the first instance's function on the media
            // query across every reload and disable: under zotero#6080 each
            // theme change then called a dead object, and the next instance,
            // finding the handle, never wired its own (2026-11-22). A handle of
            // another instance (an older build has no teardown) is replaced.
            // Guard: test/zz-stale-instance-calls.spec.js.
            try {
                const win: any = doc.defaultView;
                const tag = (this as any)._wvWireTag();
                let mine = false;
                try { mine = !!(win && win._wvThemeMQ && win._wvThemeMQ.tag === tag); } catch (e) {}
                if (win && win._wvThemeMQ !== undefined && !mine) this._wvTabGroupWinObserversOff(win, "theme");
                if (win && win.matchMedia && !win._wvThemeMQ) {
                    const mq = win.matchMedia("(prefers-color-scheme: dark)");
                    const fn = () => {
                        try { const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; if (p && !p._wvDestroyed) p._wvTabGroupApplyEverywhere(); } catch (e) {}
                    };
                    mq.addEventListener("change", fn);
                    win._wvThemeMQ = { mq, fn, tag };
                }
            } catch (e) {}
            // Narrow tabs: close buttons only on the selected tab (Firefox).
            try { this._wvScheduleCloseButtons(doc.defaultView); } catch (e) {}
            if (!on) { wvRemoveStyle(doc, "wv-selected-tab-ring"); return; }
            // Written through wvInjectStyle (only when the text changed): no
            // version constant to remember (src-ts.md sheet replace).
            // Pinned tabs are drawn by Weavero's MIRRORS (#wv-pinned-mirrors
            // .wv-pinned-mirror; the real pinned .tab is display:none), with
            // their own 6px radius + Zotero's raised shadow (tabs.ts
            // _ensurePinnedTabStyles) -- missed in dev.3 (MJT 2026-09-28).
            // The #wv-pinned-mirrors id makes these win over that sheet
            // whatever the insertion order. Mirrors carry wv-multisel like
            // tabs since 2026-10-16 (Ctrl-click on pins): the ring is for the
            // plain selected one, the focus outline for a selection.
            const MIR = "#tab-bar-container #wv-pinned-mirrors .wv-pinned-mirror";
            const sel = "#tab-bar-container .tab.selected:not(.wv-multisel),"
                + " .wv-window-tabs .wv-window-tab.wv-active:not(.wv-multisel),"
                + " " + MIR + ".selected:not(.wv-multisel)";
            const ring = "#tab-bar-container .tab.selected:not(.wv-multisel)::before,"
                + " .wv-window-tabs .wv-window-tab.wv-active:not(.wv-multisel)::before,"
                + " " + MIR + ".selected:not(.wv-multisel)::before";
            const css = [
                // nova's pill shape, for EVERY tab (hover, selected, multi-
                // selected, the group-create drop target): --tab-border-radius
                // -> --button-border-radius -> --border-radius-xlarge = 24px
                // (Firefox 157 tokens-shared.css, nova layer; 8px before).
                // Taller than half a 28px tab, so the ends are fully round.
                // (.tabs: the group sheet's 6px drop-target radius has the
                // same specificity and is inserted after this sheet.)
                "#tab-bar-container .tab, #tab-bar-container .tabs .tab.wv-group-create-target,",
                ".wv-window-tabs .wv-window-tab { border-radius: " + WV_NOVA_PILL_RADIUS + "; }",
                MIR + " { border-radius: " + WV_NOVA_PILL_RADIUS + "; position: relative; }",
                // Pinned tabs are CIRCLES in nova: a square as wide as the tab
                // is tall, padding (height - icon) / 2 (tabs.css
                // --tab-collapsed-background-width: var(--tab-min-height),
                // Firefox 157), and the 24px radius rounds it. Zotero's tab is
                // 28px tall: 28px pins (Weavero's own are 36px) with 6px
                // padding around the 16px icon (MJT 2026-09-28). The mirror,
                // the real pinned tab when unmirrored, and the "will be
                // pinned" drag preview; never the UNPIN preview, which
                // restores full width (tabs.ts, 1,4,0) -- hence the :not().
                MIR + " { width: 28px; }",
                // A pinned library tab with its name (tabs.ts, pinnedLibraryTabName,
                // which sets its paddings): a pill as wide as its title.
                MIR + "[data-wv-named] { width: auto; max-width: 200px; }",
                // A mirror dragged OUT of the pinned region grows into a tab
                // (the unpin preview; tabs.ts gives it the base widths): the
                // nova paddings, the title 5.5px from the icon.
                MIR + "[data-wv-pin-preview='unpin'] { width: var(--wv-unpin-w, auto) !important; min-width: var(--wv-unpin-w, 100px) !important; max-width: var(--wv-unpin-w, 200px) !important; padding-inline-start: 8px; padding-inline-end: 23px; }",
                MIR + "[data-wv-pin-preview='unpin'] .wv-pinned-mirror-title { margin-inline-start: 5.5px; }",
                "#tab-bar-container .tabs .tab.wv-pinned-tab:not([data-wv-pin-preview='unpin']),",
                "#tab-bar-container .tabs .tab[data-wv-pin-preview='pin'],",
                "#tab-bar-container .tabs .tab[data-wv-pin-preview='pin'].selected {",
                "  width: 28px !important; min-width: 28px !important; max-width: 28px !important;",
                "  flex: 0 0 28px !important;",
                "  padding-inline-start: 6px !important; padding-inline-end: 6px !important;",
                "}",
                // No accent blue on any drag preview under this design (MJT
                // 2026-10-16: "drop the blue in all drag cases"). Firefox marks
                // nothing on a tab dragged into or out of the pins (drag-and-
                // drop.js: the moving tab keeps its dragstart width and look,
                // pinTab/unpinTab decided by the drop target alone), so the
                // pin / unpin previews keep only their size change and wear
                // the selected fill the pressed tab has anyway. Doubled
                // attribute: tabs.ts's unpin rule is (1,4,0) !important.
                "#tab-bar-container .tabs .tab[data-wv-pin-preview][data-wv-pin-preview],",
                MIR + "[data-wv-pin-preview] {",
                "  outline: none !important; background: var(--wv-ff-tab-selected) !important;",
                "}",
                // The cross-window drop preview (tabs.ts .wv-merge-ghost: blue
                // outline + blue fill, 4px corners, 36px pin in Weavero's own
                // look; reader.ts .wv-window-tab-ghost on a reader strip): the
                // pill, the selected fill, and the HELD TAB's own ring -- the
                // 1px inset in Firefox's drag outline colour that the same-
                // window multi-drag stack draws (--wv-stack-line; the stack
                // rule in the tab-group sheet adds the cards when the ghost
                // carries data-wv-stack). A 2px outline in that colour read as
                // "a blue outline" beside the same-window look (MJT
                // 2026-10-16); a bare selected fill (dev.17) was invisible on a
                // dark strip. A ghost landing in the pinned region is the same
                // 28px circle as the pins. This sheet is inserted after
                // tabs.ts's and its selectors are more specific, so its
                // !important wins; off, the sheet is gone and the base look
                // stands (gated).
                "#tab-bar-container .tabs .wv-merge-ghost, .wv-window-tabs .wv-window-tab.wv-window-tab-ghost {",
                "  border-radius: " + WV_NOVA_PILL_RADIUS + " !important;",
                "  outline: none !important;",
                "  box-shadow: inset 0 0 0 1px var(--wv-stack-line) !important;",
                "  background: var(--wv-ff-tab-selected) !important;",
                "}",
                // Drag-onto-tab group creation: Firefox colours the armed
                // target with the colour of the group the drop would create
                // (drag-and-drop.js _setDragOverGroupColor(tabGroupCreationColor);
                // tabs.css [dragover-groupTarget], nova: a 2px outline in the
                // colour over its pale fill). --wv-gc-color goes on
                // #tab-bar-container when the target arms (_wvTabGroupDwellTrack).
                "#tab-bar-container .tabs .tab.wv-group-create-target {",
                "  box-shadow: inset 0 0 0 2px var(--wv-gc-color, var(--wv-ff-focus)) !important;",
                "  background: color-mix(in srgb, var(--wv-gc-color, var(--wv-ff-focus)) 18%, transparent) !important;",
                "}",
                "#tab-bar-container .tabs .wv-merge-ghost.wv-merge-ghost-pin {",
                "  width: 28px !important; min-width: 28px !important; max-width: 28px !important;",
                "  flex: 0 0 28px !important;",
                // The pins' 6px padding, else the 23px end padding of a normal
                // tab keeps the border-box at 29px.
                "  padding-inline-start: 6px !important; padding-inline-end: 6px !important;",
                "}",
                // The reader/note-window strip's own pinned tabs (reader.ts,
                // `.wv-window-tab.wv-pinned`, 36px) -- same circle.
                ".wv-window-tabs .wv-window-tab.wv-pinned {",
                "  flex: 0 0 28px; width: 28px; min-width: 28px; max-width: 28px;",
                "}",
                // Inside the tab, Firefox 157 compact nova (tabs.css), no change
                // to the tab's own box (MJT 2026-09-28 comparison #2-#4):
                // icon -> title gap = --tab-icon-end-margin 5.5px (Zotero 4px);
                "#tab-bar-container .tab .tab-name,",
                ".wv-window-tabs .wv-window-tab .wv-window-tab-title { margin-inline-start: 5.5px; }",
                // close button = 20px (12px glyph + 4px padding) with radius
                // --tab-border-radius - 3px, i.e. a circle, 3px from the pill's
                // end (margin-inline-end: -padding/2). Zotero: 16px, 3px
                // corners, 6px in. The title's end padding grows 22 -> 23px so
                // it never runs under the bigger button.
                // :not(:first-child): Zotero 10 hides its fixed LIBRARY tab's
                // close with `.tab:first-child .tab-close { display: none }`
                // (zotero.css 10.0.8) -- a bare `.tab .tab-close { display: flex }`
                // here out-ranked it and gave My Library an x (dev.6, caught in
                // the screenshot). Zotero 11 hides the close of any tab that
                // can't be closed (`.tab:not(.closable) .tab-close`,
                // _tabBar.scss), and its first tab can be any tab: a document's
                // there kept Zotero's 16px button until 2026-12-22, so its size
                // changed as the tab moved. Zotero 10 has no .closable, so its
                // first tab, the library, stays out (selected-tab-ring.spec.js).
                "#tab-bar-container .tab:is(.closable, :not(:first-child)) .tab-close,",
                ".wv-window-tabs .wv-window-tab .wv-window-tab-close {",
                "  width: 20px; height: 20px; inset-inline-end: 3px; border-radius: 50%;",
                "  display: flex; align-items: center; justify-content: center; line-height: normal;",
                "}",
                "#tab-bar-container .tabs > .tab:not(.wv-pinned-tab):is(.closable, :not(:first-child)),",
                ".wv-window-tabs .wv-window-tab:not(.wv-pinned) { padding-inline-end: 23px; }",
                // Narrow or overflowing strip (_wvScheduleCloseButtons): only
                // the selected tab keeps its close button, even on hover
                // (Firefox closebuttons="activetab", tabs.css), and the others
                // give its room back to the title -- by letting the TITLE run
                // 17px into the unchanged 23px end padding (to 6px from the
                // end), never by changing the padding: Zotero's tabs are
                // `flex: 1 1 200px; box-sizing: border-box`, so a shrinking
                // tab with less padding ends up narrower, and the selected tab
                // (23px) was ~6px wider than the rest -- every switch moved the
                // tabs sideways (MJT 2026-09-28, dev.13 -> dev.14).
                "#tab-bar-container[wv-closebuttons=\"activetab\"] .tabs > .tab:not(.selected) .tab-close,",
                ".wv-window-tabs[wv-closebuttons=\"activetab\"] .wv-window-tab:not(.wv-active) .wv-window-tab-close { display: none; }",
                "#tab-bar-container[wv-closebuttons=\"activetab\"] .tabs > .tab:not(.selected):not(.wv-pinned-tab):is(.closable, :not(:first-child)) .tab-name,",
                ".wv-window-tabs[wv-closebuttons=\"activetab\"] .wv-window-tab:not(.wv-active):not(.wv-pinned) .wv-window-tab-title { margin-inline-end: -17px; }",
                // title fade = --tab-label-mask-size 1em, 2em while hovered
                // (Zotero: 20px fixed).
                "#tab-bar-container .tab .tab-name.overflowing:dir(ltr),",
                ".wv-window-tabs .wv-window-tab .wv-window-tab-title.overflowing:dir(ltr) {",
                "  mask-image: linear-gradient(to left, transparent, black 1em);",
                "}",
                "#tab-bar-container .tab .tab-name.overflowing:dir(rtl),",
                ".wv-window-tabs .wv-window-tab .wv-window-tab-title.overflowing:dir(rtl) {",
                "  mask-image: linear-gradient(to right, transparent, black 1em);",
                "}",
                "#tab-bar-container .tab:hover .tab-name.overflowing:dir(ltr),",
                ".wv-window-tabs .wv-window-tab:hover .wv-window-tab-title.overflowing:dir(ltr) {",
                "  mask-image: linear-gradient(to left, transparent, black 2em);",
                "}",
                "#tab-bar-container .tab:hover .tab-name.overflowing:dir(rtl),",
                ".wv-window-tabs .wv-window-tab:hover .wv-window-tab-title.overflowing:dir(rtl) {",
                "  mask-image: linear-gradient(to right, transparent, black 2em);",
                "}",
                // #6 (MJT 2026-09-28): unselected tabs are FILLED pills, as in
                // nova (--tab-background-color: var(--button-background-color));
                // hover = --toolbarbutton-background-color-hover. Values from
                // Firefox 157's token files (tokens-platform / tokens-shared,
                // non-high-contrast chrome) -- read, not rendered: compare by eye.
                "@media not ((prefers-contrast) or (forced-colors)) {",
                "#tab-bar-container .tabs > .tab:not(.selected):not(.wv-multisel),",
                MIR + ":not(.selected),",
                ".wv-window-tabs .wv-window-tab:not(.wv-active):not(.wv-multisel) {",
                "  background-color: rgba(207, 207, 216, 0.33);",
                "}",
                "#tab-bar-container .tabs > .tab:not(.selected):not(.wv-multisel):hover,",
                MIR + ":not(.selected):hover,",
                ".wv-window-tabs .wv-window-tab:not(.wv-active):not(.wv-multisel):hover {",
                "  background-color: rgba(117, 102, 159, 0.25);",
                "}",
                // Dark: NO fill -- the strip shows through, as in MJT's
                // Firefox 157 (screenshot 2026-09-29: unselected pinned tabs
                // = the strip colour exactly). A 33% black fill here read as
                // dark as the selected tab and hid it.
                "@media (prefers-color-scheme: dark) {",
                "  #tab-bar-container .tabs > .tab:not(.selected):not(.wv-multisel),",
                "  " + MIR + ":not(.selected),",
                "  .wv-window-tabs .wv-window-tab:not(.wv-active):not(.wv-multisel) {",
                "    background-color: transparent;",
                "  }",
                "  #tab-bar-container .tabs > .tab:not(.selected):not(.wv-multisel):hover,",
                "  " + MIR + ":not(.selected):hover,",
                "  .wv-window-tabs .wv-window-tab:not(.wv-active):not(.wv-multisel):hover {",
                "    background-color: rgba(182, 170, 217, 0.25);",
                "  }",
                "}",
                "}",   // not high-contrast
                // #7: multi-selected tabs keep Weavero's accent outline (1px,
                // 2px on the active one = Firefox's focus-colour outline) but
                // take the SELECTED background instead of the accent tint
                // (Firefox: [multiselected] uses --tab-background-color-selected).
                // Doubled class: out-ranks the tint rules (.wv-multisel and
                // .wv-multisel.selected / .wv-active, this file) in any sheet
                // order; the accent box-shadow outlines are untouched.
                // #8: the selected tab's fill is nova's --background-color-box:
                // #ffffff / #171519 (nova's --color-gray-80, tokens-shared.css
                // foundation-nova layer, Firefox 157). MEASURED in MJT's
                // Firefox (2026-09-29): the selected tab is exactly #171519,
                // darker than the strip. #252428 (gray-70, from the brand-nova
                // layer) was a misread -- it made the selected tab lighter.
                // Multi-selection outline colour (MJT 2026-09-28): Firefox's
                // [multiselected] outline is --focus-outline-color =
                // --color-accent-primary, which nova's browser theme sets to
                // light-dark(--color-violet-50, --color-violet-30) = #764edd /
                // #b89cff (tokens-platform/-shared, Firefox 157). Widths stay
                // Weavero's = Firefox's: 1px, 2px on the selected one.
                // The fill, the ring and the pill come from constants.ts (WV_NOVA_*),
                // published here as variables for every surface that wears the
                // ring (the Tabs layout's view switch, left-tabs.ts LT_CSS).
                ":root { --wv-ff-tab-selected: " + WV_NOVA_TAB_SELECTED_LIGHT + "; --wv-ff-focus: #764edd;",
                "  --wv-ff-ring: " + WV_NOVA_RING_GRADIENT + "; --wv-ff-pill-radius: " + WV_NOVA_PILL_RADIUS + "; }",
                "@media (prefers-color-scheme: dark) { :root { --wv-ff-tab-selected: " + WV_NOVA_TAB_SELECTED_DARK + "; --wv-ff-focus: #b89cff; } }",
                // The multi-tab drag stack takes nova's colours (tabs.css:
                // --tab-background-color-selected / --tab-dragover-outline-color).
                // Doubled :root: the base values sit in the tab-group sheet,
                // which comes AFTER this one (measured dev.24: the base won).
                ":root:root { --wv-stack-bg: var(--wv-ff-tab-selected); --wv-stack-line: var(--wv-ff-focus); }",
                // The colour picker's discs are 20px under nova (tabs.css
                // `.tab-group-editor-swatch` in the browser.nova.enabled block;
                // 16px otherwise -- the base rule in the tab-group sheet, which
                // comes AFTER this one, hence the higher specificity here).
                ".wv-tg-swatches .wv-tg-swatch { width: 20px; height: 20px; }",
                "@media not ((prefers-contrast) or (forced-colors)) {",
                sel + " { background: var(--wv-ff-tab-selected); }",
                "#tab-bar-container .tab.wv-multisel.wv-multisel.wv-multisel,",
                MIR + ".wv-multisel.wv-multisel,",
                ".wv-window-tabs .wv-window-tab.wv-multisel.wv-multisel.wv-multisel {",
                "  background: var(--wv-ff-tab-selected); box-shadow: inset 0 0 0 1px var(--wv-ff-focus);",
                "}",
                "#tab-bar-container .tab.wv-multisel.wv-multisel.wv-multisel.selected,",
                MIR + ".wv-multisel.wv-multisel.selected,",
                ".wv-window-tabs .wv-window-tab.wv-multisel.wv-multisel.wv-multisel.wv-active {",
                "  box-shadow: inset 0 0 0 2px var(--wv-ff-focus);",
                "}",
                "}",
                // #9: the group chip as nova's group label -- as tall as a tab
                // (--tab-group-label-size = --tab-min-height, 28px compact),
                // pill (size / 2) with a small bottom-start corner (size / 8),
                // min 28px wide, 8px side padding, semibold at the tab's font
                // size (tabs.css .tab-group-label, nova block). Colours stay
                // Weavero's group colour + white text.
                "#tab-bar-container .wv-tab-group-chip,",
                ".wv-window-tabs .wv-tab-group-chip {",
                "  height: 28px; min-width: 28px; box-sizing: border-box; justify-content: center;",
                "  padding: 0 8px; border-radius: 14px; border-end-start-radius: 3.5px;",
                "  font-size: inherit; font-weight: 600; line-height: 28px;",
                // C: nova's label text colour (white / dark in dark theme),
                // set per chip by _wvTabGroupChipSync.
                "  color: var(--wv-group-text, #fff);",
                "}",
                // D: the group line reaches 2px past each member on BOTH sides
                // (nova .tab-group-line inset-inline: -tab-overflow-clip-margin),
                // so adjacent members join across the 4px gap; the first no
                // longer runs back to the chip, the last overhangs by 2px.
                // (.tabs / doubled class: this sheet is inserted BEFORE the
                // tab-group sheet, so equal specificity would lose to its
                // left: -4px / -7px.)
                "#tab-bar-container .tabs .tab.wv-grouped-tab::after,",
                "#tab-bar-container .tabs .tab.wv-group-first::after,",
                "#tab-bar-container .tabs .tab[data-wv-drag-join]::after,",
                ".wv-window-tabs .wv-window-tab.wv-grouped-tab.wv-grouped-tab::after,",
                ".wv-window-tabs .wv-window-tab.wv-group-first.wv-group-first::after { left: -2px; right: -2px; }",
                "@media not ((prefers-contrast) or (forced-colors)) {",
                // A: close-button hover = the tab hover tint
                // (--tab-close-button-background-color-hover ->
                // --toolbarbutton-background-color-hover, nova).
                "#tab-bar-container .tab:is(.closable, :not(:first-child)) .tab-close:hover,",
                ".wv-window-tabs .wv-window-tab .wv-window-tab-close:hover { background-color: rgba(117, 102, 159, 0.25); }",
                "@media (prefers-color-scheme: dark) {",
                "  #tab-bar-container .tab:is(.closable, :not(:first-child)) .tab-close:hover,",
                "  .wv-window-tabs .wv-window-tab .wv-window-tab-close:hover { background-color: rgba(182, 170, 217, 0.25); }",
                "}",
                // B: the cross takes the tab's text colour
                // (--tab-close-button-text-color -> --tab-text-color); both
                // crosses are 8px (Zotero x-8.svg 4..12 of 16, Firefox
                // close-12.svg 2..10 of 12), so only the colour differs.
                "#tab-bar-container .tab .tab-close .icon,",
                ".wv-window-tabs .wv-window-tab .wv-window-tab-close .icon { fill: currentColor; }",
                "}",
                "@media not ((prefers-contrast) or (forced-colors)) {",
                // nova: --tab-box-shadow-selected: none
                sel + " { box-shadow: none; }",
                ring + " {",
                "  content: \"\"; position: absolute; inset: 0; border-radius: inherit;",
                "  padding: 1px; box-sizing: border-box; pointer-events: none;",
                "  background: var(--wv-ff-ring);",
                // keep only the 1px band between the border box and the content box
                "  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);",
                "  mask-composite: exclude;",
                "}",
                "}",
            ].join("\n");
            wvInjectStyle(doc, "wv-selected-tab-ring", css);
        } catch (e) { Zotero.debug("[Weavero] _wvEnsureSelectedTabRing err: " + e); }
    }

    /** Firefox's close-button rule (tabs.js _updateCloseButtons, Firefox
     *  157): when the strip overflows, or the first unpinned tab is at most
     *  browser.tabs.tabClipWidth (140px) wide, only the SELECTED tab keeps
     *  its close button -- a click on a narrow tab should select it, not
     *  close it (MJT 2026-09-28). Measured two frames after a change, like
     *  Firefox; marks the strip with wv-closebuttons="activetab". Firefox-
     *  style design only. Main tab bar (overflow = Zotero's `scrollable`
     *  class on .tab-bar-inner-container) and the reader/note strips. */
    _wvScheduleCloseButtons(win: any) {
        if (!win) return;
        const doc = win.document;
        // Tab widths also change on a plain window resize (no mutation):
        // one ResizeObserver per window and instance, calling the live plugin,
        // disconnected by destroy (_wvTabGroupWinObserversOff; the same
        // reload / zotero#6080 story as the theme listener above). One of
        // another instance is replaced. Before the wait below: a strip that came while one went on had none.
        try {
            let mine = false;
            try { mine = !!(win._wvCloseBtnRO && win._wvCloseBtnRO._wvTag === (this as any)._wvWireTag()); } catch (e) {}
            if (win._wvCloseBtnRO && !mine) this._wvTabGroupWinObserversOff(win, "closeButtons");
            if (!win._wvCloseBtnRO && win.ResizeObserver) {
                const ro = new win.ResizeObserver(() => {
                    try { const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; if (p && !p._wvDestroyed) p._wvScheduleCloseButtons(win); } catch (e) {}
                });
                const t1 = doc.querySelector("#tab-bar-container .tab-bar-inner-container");
                const t2 = doc.querySelector(".wv-window-tabs");
                if (t1) ro.observe(t1);
                if (t2) ro.observe(t2);
                if (t1 || t2) { ro._wvTag = (this as any)._wvWireTag(); win._wvCloseBtnRO = ro; }
                else { try { ro.disconnect(); } catch (e) {} }
            }
        } catch (e) {}
        if (win._wvCloseBtnPending) return;
        win._wvCloseBtnPending = true;
        const run = () => {
            win._wvCloseBtnPending = false;
            try {
                const on = !!(this as any)._getSelectedTabRing();
                const CLIP = 140;   // browser.tabs.tabClipWidth default (firefox.js)
                const bar = doc.getElementById("tab-bar-container");
                if (bar) {
                    let narrow = false;
                    if (on) {
                        const inner = bar.querySelector(".tab-bar-inner-container");
                        narrow = !!(inner && inner.classList.contains("scrollable"));
                        if (!narrow) {
                            // Not a split's half: a pair is one tab wide, half a tab each
                            // (tab-split.ts), and would put the whole strip in this mode.
                            const t = Array.from(bar.querySelectorAll(".tabs > .tab") as any[]).find((x: any) =>
                                !wvIsLibraryTabID(x.dataset.id) && !x.classList.contains("wv-pinned-tab") && !x.hasAttribute("data-wv-tsplit") && x.getBoundingClientRect().width > 0);
                            narrow = !!t && t.getBoundingClientRect().width <= CLIP;
                        }
                    }
                    if (narrow) { if (bar.getAttribute("wv-closebuttons") !== "activetab") bar.setAttribute("wv-closebuttons", "activetab"); }
                    else if (bar.hasAttribute("wv-closebuttons")) bar.removeAttribute("wv-closebuttons");
                }
                const strip = doc.querySelector(".wv-window-tabs");
                if (strip) {
                    let narrow = false;
                    if (on) {
                        const t = Array.from(strip.querySelectorAll(".wv-window-tab") as any[]).find((x: any) =>
                            !x.classList.contains("wv-pinned") && x.getBoundingClientRect().width > 0);
                        narrow = !!t && t.getBoundingClientRect().width <= CLIP;
                    }
                    if (narrow) { if (strip.getAttribute("wv-closebuttons") !== "activetab") strip.setAttribute("wv-closebuttons", "activetab"); }
                    else if (strip.hasAttribute("wv-closebuttons")) strip.removeAttribute("wv-closebuttons");
                }
            } catch (e) {}
        };
        try { win.requestAnimationFrame(() => win.requestAnimationFrame(run)); }
        catch (e) { run(); }
    }

    _ensureTabGroupStyles(doc: any) {
        try { this._wvEnsureSelectedTabRing(doc); } catch (e) {}
        try {
            // Replaced when its text differs (src-ts.md sheet replace: stale
            // rules from a previous build go whether or not anyone bumped a
            // version) -- never removed and added again with the same text: this
            // runs on every tab-bar mutation (_applyTabGroups), and each swap
            // rebuilt the main window's style set and restyled the whole window,
            // three times per PDF opened (2026-11-21 profile, "Update stylesheet
            // information" 17 ms with Weavero vs 2-4 without).
            const css = [
                // Member underline — a ::after bar that extends LEFT across the
                // 4px flex gap to the previous member (7px for the first member,
                // reaching the chip), so the group reads as ONE continuous line,
                // like Firefox. (.tab is position:relative + overflow:visible.)
                // BELOW the tab, in the gap under it, as Firefox draws its
                // .tab-group-line: inset-block-end = toolbar-border-distance
                // (0px in COMPACT density, tabs.css:18) inside the tab's <stack>,
                // which XUL makes position:relative and which includes the 4px
                // tab margin -> the line's bottom edge 4px under the pill
                // (Firefox 157; -3px until 2026-09-28 took the normal-density 1px).
                // Inside the tab (bottom: 0) it covered the bottom edge of the
                // selected tab's outline ring (MJT 2026-09-25).
                "#tab-bar-container .tab.wv-grouped-tab::after {",
                "  content: \"\"; position: absolute; bottom: -4px; height: 2px;",
                "  left: -4px; right: 0; border-radius: 1px;",
                "  background: var(--wv-group-color, #4f7ce0);",
                "  pointer-events: none;",
                "}",
                "#tab-bar-container .tab.wv-group-first::after { left: -7px; }",
                // THE LIFT of a dragged tab / pinned mirror (_wvOpenGap): an
                // !important rule on a custom property, so Zotero's per-render
                // inline rewrite of the dragged tab's transform cannot undo it.
                "#tab-bar-container [data-wv-lifted] { transform: var(--wv-lift) !important; }",
                // The fixed copy of a strip tab dragged over the pinned row
                // (_wvDragFloat); the real tab keeps its slot, unseen.
                "#tab-bar-container .wv-drag-float {",
                "  position: fixed !important; z-index: 20 !important; margin: 0 !important;",
                "  pointer-events: none !important; transition: none !important;",
                "  max-width: none !important; min-width: 0 !important; flex: none !important;",
                "}",
                "#tab-bar-container [data-wv-floated] { visibility: hidden !important; }",
                // DRAG PREVIEW: while dragging a tab over a group (release = join),
                // the lifted tab carries that group's underline so it reads as a
                // member-to-be. Keyed on a DATA ATTRIBUTE (not a class): React
                // rewrites className on every re-render and would strip a class
                // mid-drag; it leaves data-* + inline style untouched.
                "#tab-bar-container .tab[data-wv-drag-join]::after {",
                "  content: \"\"; position: absolute; bottom: -4px; height: 2px;",
                "  left: -4px; right: 0; border-radius: 1px;",
                "  background: var(--wv-group-color, #4f7ce0);",
                "  pointer-events: none;",
                "}",
                // Collapsed members: ZERO-WIDTH collapse, NOT display:none.
                // A display:none tab has a 0x0 rect at the window origin, so
                // Zotero's drag-midpoint math sees phantom tabs at the LEFT
                // EDGE (the pinned region) and splices dragged tabs among the
                // hidden members — the \"group jumps around during pin drags\"
                // bug. Zero-width keeps them in flex flow at the collapse
                // point, so drag math stays sane. The negative margin cancels
                // the container's 4px flex gap per hidden tab.",
                "#tab-bar-container .tab.wv-group-hidden,",
                // Multi-tab drag: the non-dragged selected tabs stow the same
                // way for the duration of the drag (they travel as one batch).
                "#tab-bar-container .tab.wv-drag-stowed {",
                "  flex: 0 0 0px !important; width: 0 !important; min-width: 0 !important;",
                "  padding: 0 !important; border: none !important; overflow: hidden !important;",
                // -4px cancels the MAIN bar's 4px flex gap per hidden tab.
                "  margin: 0 0 0 -4px !important; opacity: 0 !important;",
                "  pointer-events: none !important;",
                "}",
                // A PINNED member (a group's pinned first tab, a real tab) is
                // sized by the pin rules -- tabs.ts and the design sheet, as
                // specific as the hide above and also !important -- so a
                // collapsed group left a blank pin-wide box after its chip
                // (MJT 2026-10-19). One class more wins whatever the order.
                "#tab-bar-container .tabs > .tab.wv-pinned-tab.wv-grouped-tab.wv-group-hidden,",
                "#tab-bar-container .tabs > .tab.wv-pinned-tab.wv-drag-stowed:not([data-wv-pin-preview='unpin']) {",
                "  flex: 0 0 0px !important; width: 0 !important; min-width: 0 !important; max-width: 0 !important;",
                "  padding: 0 !important; border: none !important; overflow: hidden !important;",
                "  margin: 0 0 0 -4px !important; opacity: 0 !important;",
                "  pointer-events: none !important;",
                "}",
                // A selected PIN travelling with the dragged tab stows its mirror
                // (the mirrors row has no flex gap: plain margin 0).
                "#tab-bar-container .wv-pinned-mirror.wv-drag-stowed {",
                "  flex: 0 0 0px !important; width: 0 !important; min-width: 0 !important;",
                "  padding: 0 !important; border: none !important; overflow: hidden !important;",
                "  margin: 0 !important; opacity: 0 !important; pointer-events: none !important;",
                "}",
                // Multi-tab drag: Firefox's STACK on the held tab (tabs.css
                // [small-stack] / [big-stack] on .tab-background): a card peeking
                // 3px out on the right for two tabs, two cards (3px, 6px) for
                // more -- the selected-tab fill edged in the drag outline colour.
                // Over the multi-selection's inset ring, which the held tab
                // keeps. The design sheet retargets the two colours.
                ":root { --wv-stack-bg: var(--material-button, #fff); --wv-stack-line: var(--accent-blue, #4072e5); }",
                // Also the cross-window drop previews (the main bar's merge
                // ghost, a reader strip's ghost): a multi-tab drag arriving from
                // another window carries the same stack (MJT 2026-10-16).
                "#tab-bar-container :is(.tab, .wv-pinned-mirror)[data-wv-stack='small'],",
                ".wv-window-tabs .wv-window-tab[data-wv-stack='small'] {",
                "  box-shadow: inset 0 0 0 1px var(--wv-stack-line), 5px 0 0 -3px var(--wv-stack-bg), 3px 0 var(--wv-stack-line) !important;",
                "}",
                "#tab-bar-container :is(.tab, .wv-pinned-mirror)[data-wv-stack='big'],",
                ".wv-window-tabs .wv-window-tab[data-wv-stack='big'] {",
                "  box-shadow: inset 0 0 0 1px var(--wv-stack-line), 5px 0 0 -3px var(--wv-stack-bg), 3px 0 var(--wv-stack-line),",
                "    8px 0 0 -3px var(--wv-stack-bg), 6px 0 var(--wv-stack-line) !important;",
                "}",
                // Reader strips have NO flex gap — the -4px would pull the
                // following tab UNDER the chip (13px overlap with 4 hidden
                // members, measured). Plain margin 0 there.
                ".wv-window-tabs .wv-window-tab.wv-group-hidden {",
                "  flex: 0 0 0px !important; width: 0 !important; min-width: 0 !important;",
                "  padding: 0 !important; border: none !important; overflow: hidden !important;",
                "  margin: 0 !important; opacity: 0 !important;",
                "  pointer-events: none !important;",
                "}",
                "#tab-bar-container .tab.wv-group-hidden::after,",
                "#tab-bar-container .tab.wv-drag-stowed::after,",
                ".wv-window-tabs .wv-window-tab.wv-group-hidden::after { display: none !important; }",
                // READER-window strip twins (Weavero-owned .wv-window-tab strip).
                ".wv-window-tabs .wv-window-tab.wv-grouped-tab { position: relative; }",
                ".wv-window-tabs .wv-window-tab.wv-grouped-tab::after {",
                "  content: \"\"; position: absolute; bottom: -4px; height: 2px;",
                "  left: -4px; right: 0; border-radius: 1px;",
                "  background: var(--wv-group-color, #4f7ce0);",
                "  pointer-events: none;",
                "}",
                ".wv-window-tabs .wv-window-tab.wv-group-first::after { left: -7px; }",
                // Multi-selected tabs (Ctrl/Shift+click) — Firefox-style
                // translucent accent tint so the set about to be grouped reads
                // at a glance.
                "#tab-bar-container .tab.wv-multisel,",
                "#tab-bar-container .wv-pinned-mirror.wv-multisel,",
                ".wv-window-tabs .wv-window-tab.wv-multisel {",
                "  box-shadow: inset 0 0 0 1px var(--accent-blue, #4072e5);",
                "  background: color-mix(in srgb, var(--accent-blue, #4072e5) 22%, transparent);",
                "}",
                // The ACTIVE tab inside a selection: a thicker ring, Firefox's
                // treatment. With every selected tab tinted identically there
                // was no way to tell which one you were actually looking at
                // (MJT 2026-08-20). Zotero marks it `.selected`; the 2px inset
                // reads as "this is the one on screen", the 1px as "also
                // selected".
                "#tab-bar-container .tab.wv-multisel.selected,",
                "#tab-bar-container .wv-pinned-mirror.wv-multisel.selected,",
                ".wv-window-tabs .wv-window-tab.wv-multisel.wv-active {",
                "  box-shadow: inset 0 0 0 2px var(--accent-blue, #4072e5);",
                "  background: color-mix(in srgb, var(--accent-blue, #4072e5) 34%, transparent);",
                "}",
                // Drag-onto-tab group creation: the armed target tab.
                "#tab-bar-container .tab.wv-group-create-target {",
                "  box-shadow: inset 0 0 0 2px var(--accent-blue, #4072e5) !important;",
                "  background: color-mix(in srgb, var(--accent-blue, #4072e5) 18%, transparent) !important;",
                "  border-radius: 6px;",
                "}",
                // Drag a tab onto a COLLAPSED group's chip (middle third) →
                // releasing joins it; the chip lights up in the group colour.
                "#tab-bar-container .wv-tab-group-chip.wv-tg-join-target {",
                "  outline: 2px solid var(--wv-group-color, #4072e5);",
                "  outline-offset: 1px;",
                "  box-shadow: 0 0 0 3px color-mix(in srgb, var(--wv-group-color, #4072e5) 35%, transparent);",
                "}",
                // Editor panel, Firefox "Manage tab group" layout.
                // Manage Window / Rename card title. ONE rule: two used to merge
                // (centred + padded from one, 600 / 11px / .75 from a later
                // duplicate) -- the merged look is the one kept, 2026-10-09.
                ".wv-tg-title { text-align: center; font-weight: 600; font-size: 11px; opacity: 0.75; padding: 2px 0 4px; }",
                // Context line under a Manage-card title: status (active/
                // saved), tab count, owning window/session (user request
                // 2026-07-16).
                ".wv-tg-info { text-align: center; font-size: 11px; opacity: 0.65; padding: 0 0 6px; }",
                // The group editor's status line as a FOOTER under the actions.
                ".wv-tg-info.wv-tg-footer { padding: 4px 0 1px; }",
                ".wv-tg-label { font-size: 11px; opacity: 0.7; margin: 2px 2px -2px; }",
                ".wv-tg-menuitem {",
                "  padding: 4px 8px; border-radius: 5px; font-size: inherit;",
                "}",
                ".wv-tg-menuitem:hover { background: rgba(127,127,127,0.18); }",
                ".wv-tg-menuitem.wv-danger { color: #e2484d; }",
                // "Tab Groups" section in the tabs-menu panel.
                /* Section header — IDENTICAL to the Saved Windows header
                   (.wv-savedwin-sechdr in tabs.ts): same font, size,
                   weight, alignment and divider (user request 2026-07-15).
                   Change BOTH together. */
                ".wv-tgmenu-header {",
                /* Flush left like the Saved Windows header; the GROUP
                   boxes below get the deeper indent instead, matching the
                   active group rows nested inside the window boxes
                   (user request 2026-07-15). */
                "  margin: 6px 4px 2px; padding: 4px 0 0;",
                "  border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent);",
                "  font-size: 0.85em; font-weight: 600; opacity: 0.65;",
                "  text-align: start;",
                "}",
                /* Double class beats the sessions stylesheet's later
                   `.wv-winscope { margin: 0 0 6px }` shorthand, which
                   zeroed the inset (measured live). 16px aligns the box header's dot with the active group
                   rows' dots inside the window boxes (dot-to-dot 137 vs
                   156 measured live 2026-07-15). */
                // 18px, not 16 — must equal .wv-tgrow-member's margin-left so
                // a saved group's tab rows align pixel-exact with an ACTIVE
                // group's member rows (measured 2px off, user report 2026-07-17).
                ".wv-winscope.wv-tgmenu-scope { margin: 0 4px 4px 18px; }",
                // Hover-preview HEADER: the group's FULL name (wraps). Its own
                // class: until 2026-10-09 it shared `.wv-tg-preview-title` with
                // the member rows, so the member rule below made the name
                // truncate and this one made every member bold and underlined.
                ".wv-tg-preview-head {",
                "  display: flex; align-items: center; gap: 7px;",
                "  padding: 4px 8px 5px; margin-bottom: 3px;",
                "  font-weight: 600;",
                "  border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent);",
                "  white-space: normal; overflow-wrap: anywhere;",
                "}",
                ".wv-tg-preview-head > .wv-tgmenu-dot { flex: 0 0 auto; }",
                ".wv-tg-preview-count {",
                "  margin-inline-start: auto; padding-inline-start: 10px;",
                "  font-weight: 400; opacity: 0.6;",
                "}",
                ".wv-tgmenu-row {",
                "  display: flex; align-items: center; gap: 7px;",
                "  padding: 4px 8px; margin: 0 4px; border-radius: 5px;",
                "}",
                ".wv-tgmenu-row:hover { background: rgba(127,127,127,0.18); }",
                // Firefox-style group chip: rounded SQUARE, filled when the
                // group is open, outline-only when saved.
                ".wv-tgmenu-dot {",
                "  width: 12px; height: 12px; border-radius: 3px;",
                "  flex: 0 0 auto; box-sizing: border-box;",
                "}",
                ".wv-tgmenu-name {",
                "  flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis;",
                "  white-space: nowrap; font-size: 12px;",
                "}",
                ".wv-tgmenu-count { flex: 0 0 auto; font-size: 11px; opacity: 0.6; }",
                // Inline group headers nesting the tab rows (Firefox layout).
                // The chip's CENTER sits on the tab-icon column's center.
                // Icon position depends on the panel mode (measured): flat
                // Tab rows now always live in a `.wv-winscope` wrapper that indents
                // them `padding-inline-start: 18px` (window → tab hierarchy), in BOTH
                // sort states. So the chip's left edge is pinned to that same 18px
                // regardless of Sort-by-Library — header margin-left(4)+padding-left(14)
                // = 18, lining the chip up with every ungrouped tab icon. (The old
                // grouped-only 16px override was stale: it pre-dated the wrapper indent
                // and left the chip ~10px adrift whenever Sort-by-Library was off.)
                ".wv-tgrow-header {",
                "  display: flex; align-items: center; gap: 7px;",
                "  padding: 4px 8px 4px 14px; margin: 2px 4px 0; border-radius: 5px;",
                "  font-size: 12px; font-weight: 600;",
                "}",
                ".wv-tgrow-header:hover { background: rgba(127,127,127,0.18); }",
                ".wv-tgrow-chip { width: 12px; height: 12px; border-radius: 3px; flex: 0 0 auto; }",
                ".wv-tgrow-count { margin-left: 2px; font-size: 11px; font-weight: 400; opacity: 0.6; flex: 0 0 auto; }",
                ".wv-tgrow-twisty {",
                "  margin-left: auto; flex: 0 0 auto;",
                // Same size as the window twisties (user request
                // 2026-07-16 — 9px was hard to spot and hit).
                "  font-size: 13px; opacity: 0.65; width: 18px; text-align: center;",
                "}",
                ".wv-tgrow-twisty:hover { opacity: 1; }",
                "#zotero-tabs-menu-list .row.wv-tgrow-member { margin-left: 18px; }",
                // Group-chip drag: the whole group travels - member tabs
                // hide while their chip is dragged (the drop ghost is the
                // single visible copy).
                "#tab-bar-container .tabs .tab[data-wv-grpdrag-hidden] { display: none !important; }",
                "#zotero-tabs-menu-list .row.wv-tgrow-hidden { display: none !important; }",
                // The DROP GHOST is a hand-built div lacking the `data-tab-id`
                // that makes REAL tab rows (loose AND grouped) match the
                // winscope 18px padding rule, so it fell back to the native
                // `.row` 6px and sat 12px left of its neighbours everywhere.
                // Give it the 18px base padding unconditionally; the member
                // variant adds the group indent via the margin rule above.
                // `!important` because the competing native rule carries two
                // IDs of specificity (both are non-important).
                "#zotero-tabs-menu-list .row.wv-tabsmenu-ghost { padding-inline-start: 18px !important; }",
                // Reader-window tabs-menu twins (Weavero-built panel).
                "#wv-wtl-list .row.wv-tgrow-member { margin-left: 18px; }",
                "#wv-wtl-list .row.wv-tgrow-hidden { display: none !important; }",
                "#wv-wtl-list .row.wv-tabsmenu-ghost { padding-inline-start: 18px !important; }",
                "#wv-wtl-list.wv-grouped .wv-tgrow-header { padding-left: 16px; }",
                // Dragged tab/chip turns translucent so the drop slot shows
                // through (Firefox behavior). Zotero's React tab bar applies
                // .dragging to the tab being dragged.
                "#tab-bar-container .tab.dragging { opacity: 0.45 !important; }",
                ".wv-tab-group-chip.wv-tg-dragging { opacity: 0.45 !important; }",
                ".wv-window-tabs .wv-window-tab.wv-tg-dragging { opacity: 0.45 !important; }",
                // Hover preview of a collapsed group: one row per tab.
                // The hover preview is a tight list (Firefox-style): slim
                // panel padding, adjacent rows — overrides the roomier
                // defaults the editor panel keeps.
                "#wv-tab-group-preview .wv-tg-panel-body { padding: 4px; gap: 0; min-width: 240px; }",
                ".wv-tg-preview-row {",
                "  display: flex; align-items: center; gap: 7px;",
                "  padding: 3px 8px; border-radius: 4px; max-width: 320px;",
                "}",
                ".wv-tg-preview-row:hover { background: rgba(127,127,127,0.18); }",
                ".wv-tg-preview-dot { width: 8px; height: 8px; border-radius: 4px; flex: 0 0 auto; }",
                ".wv-tg-preview-icon { width: 16px; height: 16px; flex: 0 0 auto; }",
                // Group-library badge on preview icons — same overlay the
                // strip puts on tab icons (groups.svg disc, top-left).
                ".wv-tg-preview-iconwrap {",
                "  position: relative; overflow: visible; flex: 0 0 auto;",
                "  width: 16px; height: 16px;",
                "}",
                ".wv-tg-preview-iconwrap::after {",
                "  content: \"\"; position: absolute; left: -5px; top: -4px;",
                "  width: 13px; height: 13px; border-radius: 50%;",
                "  background-color: var(--material-toolbar, #fff);",
                "  background-image: url(\"chrome://zotero/skin/collection-tree/16/light/groups.svg\");",
                "  background-size: 11px 11px; background-repeat: no-repeat;",
                "  background-position: center; pointer-events: none;",
                "}",
                ".wv-tg-preview-title {",
                "  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px;",
                "}",
                // Context-fill tinting for chrome SVG icons in Weavero's
                // reader-window tab menu (globe / folder-open adapt to theme).
                "#wv-window-tab-context-menu .menu-iconic-icon {",
                "  -moz-context-properties: fill, fill-opacity;",
                "  fill: currentColor;",
                "}",
                // The chip.
                ".wv-tab-group-chip {",
                // CRITICAL: the tab bar doubles as the window-drag region
                // (-moz-window-dragging: drag); native tabs opt out, and
                // without this the OS swallows every press on the chip as a
                // window-drag grab — NO DOM mouse events ever fire (the
                // "single click does nothing" bug).
                "  -moz-window-dragging: no-drag;",
                "  display: inline-flex; align-items: center; gap: 4px;",
                "  flex: 0 0 auto; align-self: center;",
                "  margin: 0 3px; padding: 1px 8px 2px 8px;",
                "  border-radius: 8px; max-width: 150px; overflow: hidden;",
                "  background: var(--wv-group-color, #4f7ce0); color: #fff;",
                "  font-size: 11px; font-weight: 700; line-height: 16px;",
                "  cursor: pointer; user-select: none; white-space: nowrap;",
                "}",
                ".wv-tab-group-chip .wv-tgchip-label {",
                "  overflow: hidden; text-overflow: ellipsis;",
                "}",
                // Nameless groups still show a grabbable dot-sized chip.
                ".wv-tab-group-chip .wv-tgchip-label:empty { min-width: 6px; min-height: 10px; }",
                ".wv-tab-group-chip .wv-tgchip-count {",
                "  font-weight: 600; opacity: 0.85;",
                "}",
                ".wv-tab-group-chip:hover { filter: brightness(1.12); }",
                // Cross-window drop preview: skeleton tabs (one per migrating
                // member) following the ghost chip — the strip shifts to show
                // the final state before release.
                ".wv-tg-ghost-tab {",
                "  flex: 0 0 auto; align-self: stretch; max-width: 130px;",
                "  margin: 2px 0; padding: 0 10px; border-radius: 4px;",
                "  display: flex; align-items: center; overflow: hidden;",
                "  white-space: nowrap; text-overflow: ellipsis;",
                "  font-size: 12px; opacity: 0.55; pointer-events: none;",
                "  background: rgba(127,127,127,0.25);",
                "  box-shadow: inset 0 -2px 0 0 var(--wv-group-color, #4f7ce0);",
                "}",
                // Picker / editor panel internals.
                ".wv-tg-panel-body {",
                "  display: flex; flex-direction: column; gap: 4px;",
                "  padding: 6px; min-width: 230px;",
                // Zotero chrome uses the system UI font (12px Segoe UI on
                // Windows) — `font: message-box` is exactly that, so the
                // panel's typography matches native menus and panes.
                "  font: message-box;",
                "}",
                ".wv-tg-row { display: flex; align-items: center; gap: 7px; }",
                ".wv-tg-grouprow {",
                "  display: flex; align-items: center; gap: 7px;",
                "  padding: 4px 6px; border-radius: 5px; cursor: pointer;",
                "}",
                ".wv-tg-grouprow:hover { background: rgba(127,127,127,0.15); }",
                ".wv-tg-dot {",
                "  width: 10px; height: 10px; border-radius: 50%; flex: 0 0 auto;",
                "}",
                ".wv-tg-name-input {",
                "  flex: 1 1 auto; min-width: 90px; padding: 3px 6px;",
                "  border: 1px solid rgba(127,127,127,0.45); border-radius: 4px;",
                "  background: transparent; color: inherit; font: inherit;",
                "}",
                // Room for the selected swatch's ring (2px gap + 2px ring).
                ".wv-tg-swatches { display: flex; gap: 9px; flex-wrap: wrap; padding: 3px 3px 4px; }",
                // Firefox's picker (tabs.css `.tab-group-editor-swatch`, verified
                // 2026-10-07): CIRCLES; the current one ringed with a gap in
                // the FOCUS colour -- `input:checked + .tab-group-editor-swatch
                // { border-color: var(--focus-outline-color) }` -- the same
                // colour whatever the swatch (MJT: "the circle is always the
                // same color"). Weavero's Firefox focus colour is --wv-ff-focus
                // (nova's violet, from the selected-tab ring sheet); toolkit's
                // --focus-outline-color / AccentColor are the fallbacks. The
                // 2026-07-15 rounded squares, which mirrored the chip glyph, are
                // superseded (Firefox's chip is a rounded label, its picker
                // still circles). The WINDOW swatch rows override the shape per
                // kind inline (circle = reader, square = main).
                ".wv-tg-swatch {",
                "  width: 16px; height: 16px; border-radius: 50%; cursor: pointer;",
                "  box-sizing: border-box;",
                "}",
                ".wv-tg-swatch.wv-selected {",
                "  outline: 2px solid var(--wv-ff-focus, var(--focus-outline-color, AccentColor)); outline-offset: 2px;",
                "}",
                ".wv-tg-btnrow { display: flex; gap: 6px; justify-content: flex-end; }",
                ".wv-tg-btn {",
                "  padding: 3px 10px; border-radius: 5px; cursor: pointer;",
                "  border: 1px solid rgba(127,127,127,0.45); background: transparent;",
                "  color: inherit; font: inherit; font-size: 12px;",
                "}",
                ".wv-tg-btn:hover { background: rgba(127,127,127,0.15); }",
                ".wv-tg-sep { border-top: 1px solid rgba(127,127,127,0.3); margin: 2px 0; }",
            ].join("\n");
            const st = wvInjectStyle(doc, "wv-tab-group-styles", css, doc.documentElement);
            // Still the last of Weavero's sheets, as every pass left it when it was
            // added again each time: its rules win their ties with the selected-tab
            // ring's and the pinned tabs' (a drag's card stack over the ring's inset,
            // selected-tab-ring.spec.js). Moved only when a sheet came in after it -- a
            // setting turned on, a window wired -- not on every pass.
            let later = false;
            for (let n = st ? st.nextElementSibling : null; n; n = n.nextElementSibling) {
                if (n.localName === "style" && /^(wv-|weavero)/.test(n.id || "")) { later = true; break; }
            }
            if (later) doc.documentElement.appendChild(st);
        } catch (e) { Zotero.debug("[Weavero] _ensureTabGroupStyles err: " + e); }
    }

    // ---- Apply (called from the tab-bar MutationObserver + directly) --------

    /** Reconcile the strip with the persisted groups. Runs on every tab-bar
     *  mutation, so every write is guarded by a did-it-change check. Does NOT
     *  force tab positions (ordering is enforced once, at add time). */
    _applyTabGroups(win: any) {
        if ((this as any)._wvDestroyed) return;   // plugin torn down — never re-apply
        try {
            if (!win || !win.document) return;
            // Self-heal the chip stylesheet: plugin teardown removes it, and the
            // per-window setup's idempotency guards can skip an already-wired
            // window after a reload — leaving unstyled (squeezed, text-wrapped)
            // chips. Version-checked + idempotent, so this is a cheap no-op in
            // the steady state.
            try { this._ensureTabGroupStyles(win.document); } catch (e) {}
            // Batched mutation in flight (e.g. a group migrate adding many
            // unloaded tabs): skip the per-event re-chip churn — the orchestrator
            // does ONE settling apply when the batch ends. Without this, each
            // Z.add fires the tab notifier → _applyTabGroups, re-chipping the bar
            // 8+ times in a burst (visible flicker).
            if ((this as any)._wvSuppressGroupApply) return;
            // A native tab drag is in flight: HANDS OFF. Re-syncing member
            // order / repositioning the chip here fights Zotero's live
            // reorder — the layout shift moves the tab midpoints, Zotero
            // recomputes, and the dragged tab flickers between positions
            // (worst around the pinned region). Everything re-applies from
            // the dragend membership pass.
            if (win._wvTabGroupDragTabID != null) {
                // Self-heal a LEAKED drag flag. A cancelled drag-gesture can end
                // without firing dragend, leaving this non-null forever -- which
                // permanently short-circuits the chip renderer below, so a live
                // group's chip silently stops drawing (a "Notes" group vanished
                // from the bar exactly this way, 2026-07-23). No real drag lasts
                // 30s, so an older flag is stale: clear it and render normally
                // instead of honouring a phantom drag.
                if (Date.now() - (win._wvTabGroupDragStartAt || 0) > 30000) {
                    this._wvTGDbg("self-heal: cleared STALE drag flag tabID=" + win._wvTabGroupDragTabID
                        + " age=" + Math.round((Date.now() - (win._wvTabGroupDragStartAt || 0)) / 1000) + "s"
                        + " (dragend never fired for this drag)");
                    win._wvTabGroupDragTabID = null;
                    win._wvMultiDragIDs = null;
                    win._wvGroupCreateTarget = null;
                } else {
                    // …but keep multi-drag stow classes alive: React rewrites
                    // className on its re-renders, which strips them mid-drag.
                    try {
                        for (const oid of win._wvMultiDragIDs || []) {
                            const el = win.document.querySelector('#tab-bar-container .tab[data-id="' + oid + '"]');
                            if (el && !el.classList.contains("wv-drag-stowed")) el.classList.add("wv-drag-stowed");
                            const m = win.document.querySelector('#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id="' + oid + '"]');
                            if (m && !m.classList.contains("wv-drag-stowed")) m.classList.add("wv-drag-stowed");
                        }
                    } catch (e) {}
                    // Same for the group-create target highlight.
                    try {
                        const tid = win._wvGroupCreateTarget;
                        if (tid) {
                            const el = win.document.querySelector('#tab-bar-container .tab[data-id="' + tid + '"]');
                            if (el && !el.classList.contains("wv-group-create-target")) el.classList.add("wv-group-create-target");
                        }
                    } catch (e) {}
                    // ...and the multi-selection marks.
                    try { this._wvTabMultiSelSync(win); } catch (e) {}
                    return;
                }
            }
            const doc = win.document;
            // Multi-select highlights live on React-managed nodes, which every
            // re-render strips: re-sync BEFORE the groups gate -- the selection
            // is wired with groups off too (a reader->main move of two tabs
            // lost its marks in the runner, groups off, 2026-10-16).
            try { this._wvTabMultiSelSync(win); } catch (e) {}
            if (!this._getEnableTabGroups()) { this._stripTabGroups(win); return; }
            const Z_Tabs: any = win.Zotero_Tabs;
            const tabsBox = doc.querySelector("#tab-bar-container .tabs-wrapper .tabs");
            if (!Z_Tabs || !Z_Tabs._tabs || !tabsBox) return;
            // Boot tracer: snapshot membership at every apply (see _wvBootTraceArm).
            try {
                const brec = (this as any)._wvBootTraceRec;
                if (brec) {
                    const counts: any = {};
                    for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                        const s = this._wvTabGroupStamp(Z_Tabs._tabs[i]);
                        if (s) counts[String(s).slice(-6)] = (counts[String(s).slice(-6)] || 0) + 1;
                    }
                    brec("APPLY", { win: win._wvManagedWindow ? "managed" : "anchor",
                        tabs: Z_Tabs._tabs.length, stamped: counts,
                        guard: !!(this as any)._wvTabGroupRestoreGuard,
                        bootMap: ((this as any)._wvBootStampMap && (this as any)._wvBootStampMap.size) || 0 });
                }
            } catch (eT) {}
            // Boot stamp map (armed by _wvRestoreAnchorTabs): quit-time
            // (itemID -> groupID) truth for member tabs Zotero's native session
            // restore hadn't delivered yet at the one-shot re-stamp. This runs on
            // every tab-arrival mutation, so each late member is stamped the
            // moment its tab EXISTS -- it renders inside its group from its first
            // frame instead of sitting ungrouped and visibly moving in later
            // (chip grew 4 -> 6 across seconds; reported 2026-07-27). Anchor
            // window only; the map self-expires after 2 minutes.
            try {
                const bm: Map<any, any> = (this as any)._wvBootStampMap;
                if (bm && bm.size && !win._wvManagedWindow) {
                    if (Date.now() - ((this as any)._wvBootStampMapAt || 0) > 120000) {
                        (this as any)._wvBootStampMap = null;
                    } else {
                        // Count-aware (2026-09-16): stamp unstamped copies of an
                        // item only until as many copies carry the group as did
                        // at quit (`n`). A deliberate ungrouped duplicate of a
                        // member stays out; a replaced tab object still gets its
                        // stamp back because the replacement lowers the count.
                        const stampedNow = new Map<any, number>();
                        // A stamp naming no live group counts as none (issue #35,
                        // 2026-11-19): Zotero's restored session can bring a tab back
                        // with an OLDER group id than the store's, and skipping it as
                        // "stamped" left the group with no tab -- no chip, while the
                        // menu still offered "Remove from Tab Group".
                        const liveB = this._wvTabGroupLiveIds();
                        for (const t of Z_Tabs._tabs) {
                            const iid = t && t.data && t.data.itemID;
                            const rec = iid != null ? bm.get(iid) : null;
                            if (rec && this._wvTabGroupStamp(t) === rec.grp) stampedNow.set(iid, (stampedNow.get(iid) || 0) + 1);
                        }
                        for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                            const t = Z_Tabs._tabs[i];
                            const iid = t && t.data && t.data.itemID;
                            const rec = iid != null ? bm.get(iid) : null;
                            if (!rec || this._wvTabGroupLiveStamp(t, liveB)) continue;
                            if ((stampedNow.get(iid) || 0) >= rec.n) continue;   // enough copies grouped: this one is a duplicate on purpose
                            this._wvTabGroupSetStamp(t, rec.grp);
                            stampedNow.set(iid, (stampedNow.get(iid) || 0) + 1);
                            this._wvTGDbg("boot-stamp: " + t.id + " -> " + String(rec.grp).slice(-6) + " on arrival");
                            // Entry deliberately KEPT: native restore can replace
                            // this tab object again during the restore window.
                        }
                        // Disarm once the restore guard is down AND a grace has
                        // passed (guard-down is the end of restore; the grace
                        // covers the last replacements). After that, membership
                        // is the user's to change.
                        if (!(this as any)._wvTabGroupRestoreGuard
                                && Date.now() - ((this as any)._wvBootStampMapAt || 0) > 12000) {
                            (this as any)._wvBootStampMap = null;
                            this._wvTGDbg("boot-stamp map disarmed (restore settled)");
                        }
                    }
                }
            } catch (eB) {}
            let groups = this._tabGroupsGet();
            if (!groups.length) { this._stripTabGroups(win); return; }

            // Programmatic-churn close grace: Better Notes' enable/disable (and
            // any similar plugin) rebuilds note tabs by CLOSING and REOPENING
            // them with new ids. The shadow-sync prune below used to see the
            // close half of that churn and drop the member for good -- the
            // claim pass then couldn't re-stamp the reopened tab because the
            // member was already gone (BN-compat protocol §4 caught a live
            // group pruned 3→1, 2026-07-28). Diff the stamped-tab snapshot
            // from the previous apply: a stamped tab that vanished parks
            // {groupID, ts} under its item key; a fresh entry (a) keeps the
            // member through shadow sync, (b) blocks empty-deletion of its
            // group, and (c) is cleared when the claim pass re-stamps the
            // reopened tab. Entries expire after GRACE_MS, so a real user
            // close still prunes -- just a few seconds later. Kept on the
            // Zotero global so a plugin reload mid-churn doesn't lose it.
            const pendingClose: any = ((Zotero as any)._wvGroupPendingClose
                = (Zotero as any)._wvGroupPendingClose || {});
            const GRACE_MS = 20 * 1000;
            try {
                const liveIds = new Set(Z_Tabs._tabs.map((t: any) => t.id));
                const prevSnap: Map<string, any> = (win as any)._wvGroupStampSnap || new Map();
                for (const [tid, rec] of prevSnap) {
                    if (!liveIds.has(tid)) {
                        pendingClose[rec.libraryID + ":" + rec.itemKey] = { groupID: rec.gid, ts: Date.now() };
                    }
                }
                const snap = new Map();
                for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                    const t = Z_Tabs._tabs[i];
                    const s = this._wvTabGroupStamp(t);
                    if (!s) continue;
                    const k = (this as any)._tabPinKey(t);
                    if (k) snap.set(t.id, { gid: s, libraryID: k.libraryID, itemKey: k.itemKey });
                }
                (win as any)._wvGroupStampSnap = snap;
                for (const kk of Object.keys(pendingClose)) {
                    if (Date.now() - pendingClose[kk].ts > GRACE_MS) delete pendingClose[kk];
                }
            } catch (e) {}
            const pendingFresh = (gid: any) => {
                try { return Object.keys(pendingClose).some((kk) => pendingClose[kk].groupID === gid); }
                catch (e) { return false; }
            };

            const emptyGroupIds = new Set<string>();
            const wantClass = new Map<string, { group: any; hidden: boolean; first?: boolean }>();   // tabID →
            let prefDirty = false;
            // Claim pass: stamp any UNSTAMPED open tab whose item is in a live
            // group's item-key shadow (covers add paths that only wrote the
            // shadow — drag-create, drop-into-group, cross-window send arrival).
            // First-come per item-key, so a DUPLICATE copy of an already-claimed
            // item stays OUT. Single-window: only claim into a group whose home is
            // THIS window (or one with no stamped tab anywhere yet, i.e. freshly
            // created here).
            // SKIPPED during startup restore: stamps round-trip via the session,
            // so restored tabs arrive already stamped — but window restore order
            // is arbitrary, and until a group's home window has its stamps back,
            // `_wvTabGroupHomeWin` is null and the home guard below can't hold.
            // Claiming in that gap grabbed a DUPLICATE copy of a member item
            // open ungrouped in another window (restart-protocol run 1: main1's
            // copy of an RT-B member got stamped into main2's group). The
            // post-restore re-apply (index.ts, after the guard lifts) runs the
            // claim with every window's stamps in place.
            if (!(this as any)._wvTabGroupRestoreGuard) {
                const claimedByGroup = new Map<string, Set<string>>();
                for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                    const t = Z_Tabs._tabs[i];
                    const s = this._wvTabGroupStamp(t);
                    if (!s) continue;
                    const k = this._wvTabGroupDeckKey(t);
                    if (!k) continue;
                    let set = claimedByGroup.get(s); if (!set) { set = new Set(); claimedByGroup.set(s, set); }
                    set.add(k.libraryID + ":" + k.itemKey);
                }
                // A stamp naming no live group does not hold a tab back from its
                // real group (issue #35, 2026-11-19; see the boot-stamp pass above).
                const liveC = this._wvTabGroupLiveIds();
                this._wvTabGroupNotBack("");   // lists them now, before a group made in this run can be among them
                for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                    const t = Z_Tabs._tabs[i];
                    if (this._wvTabGroupLiveStamp(t, liveC) || (t as any)._wvGroupExcluded) continue;
                    const k = this._wvTabGroupDeckKey(t);
                    if (!k) continue;
                    const kk = k.libraryID + ":" + k.itemKey;
                    const g = groups.find((x: any) => !(x as any).saved
                        && (x.members || []).some((m: any) => m.libraryID === k.libraryID && m.itemKey === k.itemKey));
                    if (!g) continue;
                    const home = this._wvTabGroupHomeWin(g.id);
                    if (home && home !== win) continue;                 // group lives elsewhere (single-window)
                    // A HOME-LESS group is only claimable when nothing that could
                    // still deliver its real home is in flight — during window
                    // restore, "no home" usually means "home not restored YET",
                    // and claiming then splits the group (duplicate member copy
                    // in this window gets stamped; the real home arrives later).
                    if (!home && ((this as any)._wvWTRestoreActive || this._wvWTComingGroup(g.id)
                            || (this as any)._wvPendingDevWindow
                            || ((this as any)._wvDevSpawnQueue && (this as any)._wvDevSpawnQueue.length))) continue;
                    // Same trap MID-MIGRATE: between the source closes and the
                    // target mounts the group is briefly homeless, and the async
                    // close notifications land _applyTabGroups in OTHER windows
                    // right inside that gap — claiming then stamps a loose
                    // duplicate copy of a member ("moved the group to a reader
                    // window, it left behind tabs with a duplicate of the
                    // group", 2026-07-03). The migrate keeps the group in the
                    // reopening set for exactly this window of time.
                    if (!home && this._wvReopeningGroups().has(g.id)) continue;
                    if (!home && this._wvTabGroupNotBack(g.id)) continue;
                    let set = claimedByGroup.get(g.id); if (!set) { set = new Set(); claimedByGroup.set(g.id, set); }
                    if (set.has(kk)) continue;                          // duplicate copy stays out
                    this._wvTabGroupSetStamp(t, g.id); set.add(kk);
                    try { delete pendingClose[kk]; } catch (e) {}       // churn reopen landed

                }
            }
            // SELF-HEAL a split group: any path that ended with a loose tab
            // wedged between a group's members (a native reorder, a cross-window
            // arrival, a drag that didn't run stabilize) is re-clustered here —
            // NOW, after the claim pass, so every member is stamped. Runs on the
            // common _applyTabGroups path so a split can never persist. Cheap:
            // stabilize walks once and returns unless a group is truly
            // non-contiguous; its Z.move re-enters _applyTabGroups async, which
            // then finds it contiguous → no loop. Skipped during restore (that
            // chain stabilizes explicitly once at the end) and drags (guarded
            // above). Re-entry flag stops redundant nested passes.
            if (!(this as any)._wvTabGroupRestoreGuard && !(this as any)._wvStabilizing) {
                (this as any)._wvStabilizing = true;
                try { this._wvTabGroupStabilize(win); } catch (e) {}
                (this as any)._wvStabilizing = false;
            }
            // Teardown/quit guard: while the app is shutting down (INCLUDING the
            // restart path -- Gecko's shuttingDown flag doesn't depend on observer
            // ordering, see _wvPatchReaderGetWindowStates), tabs close en masse.
            // Do NOT prune members or delete "empty" groups then: an OPEN group
            // whose tabs are merely being torn down would be destroyed before the
            // session can restore it (real, unrecoverable loss reported 2026-07-23
            // -- two open groups vanished across a restart). The pref snapshot must
            // survive quit so the claim pass re-stamps the restored member tabs on
            // the next launch.
            const tearingDown = (() => {
                try {
                    return !!((Services.startup && Services.startup.shuttingDown)
                        || (this as any)._wvQuitting
                        || ((Zotero as any).Weavero && (Zotero as any).Weavero._quitting)
                        // A MAIN WINDOW is closing while the app lives — the
                        // macOS Cmd+W path (issue #35, confirmed by the
                        // reporter 2026-08-26). Its tabs close en masse
                        // exactly like a quit, but none of the flags above are
                        // set, so the member prune and the empty-delete below
                        // destroyed the group's persisted state: chips could
                        // not come back on the Dock reopen, and a LATER full
                        // restart had nothing left to restore (their case 3).
                        // 20s latch armed in onMainWindowUnload.
                        || (Date.now() - ((this as any)._wvMainWindowClosingAt || 0) < 20000));
                } catch (e) { return false; }
            })();
            for (const g of groups) {
                // SAVED (parked) group ("Save and close group"): keeps its item-key
                // snapshot to reopen, shows no chip, never auto-deleted here.
                if ((g as any).saved) {
                    const sc = doc.getElementById("wv-tgchip-" + g.id);
                    if (sc) sc.remove();
                    continue;
                }
                // Members = OPEN tabs in THIS window STAMPED with this group, in
                // display order. Per-tab: a duplicate copy of a member's item that
                // wasn't itself added is NOT a member (the point of the rewrite).
                const openMembers: any[] = [];
                for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                    const t = Z_Tabs._tabs[i];
                    if ((t as any)._wvGroupExcluded) continue;
                    if (this._wvTabGroupStamp(t) === g.id) openMembers.push({ tab: t });
                }
                const reopening = this._wvReopeningGroups().has(g.id);
                // Seen-open ledger: a live group observed WITH an open member at
                // least once this plugin-session. Only such groups are eligible
                // for empty-deletion below -- a group that was NEVER seen open
                // cannot have been emptied by the user, so "it's empty" can only
                // mean its members haven't come back yet (slow/atypical restore).
                // The 2026-07-26 BN-update restart deleted a live group exactly
                // that way: the 3s restore guard lifted before the note tabs were
                // re-stamped, and the reconciler read not-yet-restored as empty.
                const seenOpen: Set<string> = (this as any)._wvGroupSeenOpen
                    || ((this as any)._wvGroupSeenOpen = new Set());
                if (openMembers.length) seenOpen.add(g.id);
                if (!openMembers.length) {
                    const sc = doc.getElementById("wv-tgchip-" + g.id);
                    if (sc) sc.remove();
                    // Globally empty (no tab stamped this group in ANY window) and
                    // not mid-reopen → delete it (Firefox: last tab closed → no
                    // group). Single-window model: a live group has tabs in exactly
                    // one window, so other windows just skip it.
                    // _wvTabGroupRestoreGuard: during startup, separate reader
                    // windows restore (and re-stamp their tabs) AFTER the main
                    // window's first apply. Without this guard a group living only
                    // in a reader window looks empty here and gets deleted from
                    // prefs before the reader window restores → the group is lost.
                    if (!reopening && !(this as any)._wvTabGroupRestoreGuard && !tearingDown
                            && !this._wvTabGroupOpenAnywhere(g.id) && !pendingFresh(g.id)) {
                        if (seenOpen.has(g.id)) emptyGroupIds.add(g.id);
                        else this._wvTGDbg("empty-delete SKIPPED — group " + g.id + " ('" + (g.name || "") + "') never seen open this session");
                    }
                    continue;
                }
                // SHADOW SYNC (fixes "broken groups"): for a LIVE group settled in
                // its HOME window, prune `g.members` down to the OPEN members. The
                // shadow used to be kept forever, so the claim pass would silently
                // re-absorb any CLOSED member the next time its item was reopened
                // (an item unexpectedly joining an old group; a wrong count). It's
                // guarded so restore isn't disturbed: SAVED groups are skipped above
                // (they keep their snapshot), and `reopening` / `_wvTabGroupRestoreGuard`
                // prevent pruning while tabs are still coming back (a member not yet
                // restored isn't dropped before the claim pass re-stamps it).
                if (!reopening && !(this as any)._wvTabGroupRestoreGuard && !tearingDown
                        && this._wvTabGroupHomeWin(g.id) === win) {
                    // One entry per ITEM: two stamped tabs of the same item (a
                    // duplicate grouped twice) are one member, not two (the
                    // 2026-09-16 protocol run saw a key listed twice).
                    const openKeys: any[] = [];
                    const seenKeys = new Set<string>();
                    for (const om of openMembers) {
                        const k = (this as any)._tabPinKey(om.tab);
                        if (!k) continue;
                        const dk = k.libraryID + ":" + k.itemKey;
                        if (seenKeys.has(dk)) continue;
                        seenKeys.add(dk);
                        openKeys.push({ libraryID: k.libraryID, itemKey: k.itemKey });
                    }
                    const cur = g.members || [];
                    // Churn grace: a member whose stamped tab JUST closed stays
                    // in the shadow until the grace expires, so its reopened
                    // tab can be re-claimed (see pendingClose above).
                    for (const m of cur) {
                        const pc = pendingClose[m.libraryID + ":" + m.itemKey];
                        if (pc && pc.groupID === g.id
                                && !openKeys.some((ok: any) => ok.libraryID === m.libraryID && ok.itemKey === m.itemKey)) {
                            openKeys.push({ libraryID: m.libraryID, itemKey: m.itemKey });
                        }
                    }
                    const same = cur.length === openKeys.length
                        && openKeys.every((ok: any) => cur.some((m: any) => m.libraryID === ok.libraryID && m.itemKey === ok.itemKey));
                    if (!same) { g.members = openKeys; prefDirty = true; }
                }

                // Chip + member classes.
                const chipID = "wv-tgchip-" + g.id;
                let chip = doc.getElementById(chipID);
                if (!openMembers.length) {
                    if (chip) chip.remove();
                    continue;
                }
                // A chip surviving from a previous plugin instance has stale
                // handlers — recreate it under this instance.
                if (chip && (chip as any)._wvOwner !== this) { chip.remove(); chip = null; }
                if (!chip) chip = this._wvTabGroupChipCreate(win, g.id);
                this._wvTabGroupChipSync(win, chip, g, openMembers.length);
                const firstNode = tabsBox.querySelector(
                    '.tab[data-id="' + openMembers[0].tab.id + '"]');
                if (firstNode && (chip.parentNode !== tabsBox || chip.nextSibling !== firstNode)) {
                    try { tabsBox.insertBefore(chip, firstNode); } catch (e) {}
                }
                // A collapsed group hides its members EXCEPT the selected tab —
                // Firefox keeps the active tab visible beside the chip. When the
                // selection later moves elsewhere, the observer re-runs this and
                // the tab folds away.
                for (let i = 0; i < openMembers.length; i++) {
                    const t = openMembers[i].tab;
                    wantClass.set(t.id, {
                        group: g,
                        hidden: !!g.collapsed && t.id !== Z_Tabs.selectedID,
                        first: i === 0,
                    });
                }
            }
            // Drop groups that emptied out everywhere (Firefox: no last tab → no group).
            if (emptyGroupIds.size) {
                groups = groups.filter((g: any) => !emptyGroupIds.has(g.id));
                prefDirty = true;
            }
            if (prefDirty) this._tabGroupsSet(groups);

            // Apply / strip member classes (check-before-write).
            const liveGroupIDs = new Set(groups.map((g: any) => g.id));
            for (const node of doc.querySelectorAll("#tab-bar-container .tab[data-id]")) {
                const id = node.getAttribute("data-id");
                const want = wantClass.get(id);
                if (want) {
                    const hex = this._tabGroupColorHex(want.group.color);
                    if (node.style.getPropertyValue("--wv-group-color") !== hex) {
                        node.style.setProperty("--wv-group-color", hex);
                    }
                    if (!node.classList.contains("wv-grouped-tab")) node.classList.add("wv-grouped-tab");
                    if (node.getAttribute("data-wv-group") !== want.group.id) {
                        node.setAttribute("data-wv-group", want.group.id);
                    }
                    if (want.hidden !== node.classList.contains("wv-group-hidden")) {
                        node.classList.toggle("wv-group-hidden", want.hidden);
                    }
                    if (!!(want as any).first !== node.classList.contains("wv-group-first")) {
                        node.classList.toggle("wv-group-first", !!(want as any).first);
                    }
                } else if (node.classList.contains("wv-grouped-tab")) {
                    node.classList.remove("wv-grouped-tab", "wv-group-hidden", "wv-group-first");
                    node.removeAttribute("data-wv-group");
                    node.style.removeProperty("--wv-group-color");
                }
            }
            // Remove chips of deleted groups. The drop-ghost's chip clone has
            // no data-wv-group — don't eat it (the ghost's own insertion fires
            // this observer pass, which used to delete the chip instantly and
            // leave an invisible empty wrapper).
            for (const chip of doc.querySelectorAll(".wv-tab-group-chip")) {
                if (chip.closest("#wv-tg-drop-ghost")) continue;
                const gid = chip.getAttribute("data-wv-group");
                if (!gid || !liveGroupIDs.has(gid)) chip.remove();
            }
        } catch (e) { Zotero.debug("[Weavero] _applyTabGroups err: " + e); }
    }

    _stripTabGroups(win: any) {
        try {
            const doc = win && win.document;
            if (!doc) return;
            for (const chip of doc.querySelectorAll(".wv-tab-group-chip")) chip.remove();
            for (const node of doc.querySelectorAll("#tab-bar-container .tab.wv-grouped-tab")) {
                node.classList.remove("wv-grouped-tab", "wv-group-hidden", "wv-group-first");
                node.removeAttribute("data-wv-group");
                node.style.removeProperty("--wv-group-color");
            }
        } catch (e) {}
    }

    // ---- Recently-closed → group memory -------------------------------------
    // Firefox model: closing a grouped tab removes it from the group. To let a
    // RESTORED tab (undo-close, or reopened soon after) rejoin its original
    // group, the {item → group} association is parked here for a short window.
    // Stored on the Zotero global so it survives plugin reloads.

    /** Group ids currently being reopened from a saved state — _applyTabGroups
     *  keeps their members and won't delete them while their tabs come back. */
    _wvReopeningGroups(): Set<string> {
        const z: any = Zotero;
        return (z._wvReopeningGroups = z._wvReopeningGroups || new Set<string>());
    }

    // ---- Chip ---------------------------------------------------------------

    _wvTabGroupChipCreate(win: any, groupID: any) {
        const doc = win.document;
        const chip = wvHtmlEl(doc, "div");
        chip.id = "wv-tgchip-" + groupID;
        chip.className = "wv-tab-group-chip";
        chip.setAttribute("data-wv-group", groupID);
        // Owner stamp: a chip created by a PREVIOUS plugin instance (hot
        // reload) carries dead-closure handlers — _applyTabGroups checks this
        // and recreates. (This was why the chip needed two clicks after a
        // reload: the surviving chip still had the old instance's listeners.)
        (chip as any)._wvOwner = this;
        const label = wvHtmlEl(doc, "span");
        label.className = "wv-tgchip-label";
        chip.appendChild(label);
        const count = wvHtmlEl(doc, "span");
        count.className = "wv-tgchip-count";
        chip.appendChild(count);
        // Resolve the LIVE plugin at event time (never the creating closure —
        // it goes stale across reloads).
        const live = () => {
            try { return (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; } catch (e) { return null; }
        };
        // Interaction model: PRESS + RELEASE (without a drag) toggles
        // collapse; press + move drags the whole group (the chip is an HTML5
        // drag source, so mousedown must NOT preventDefault). Toggling on
        // mouseup keeps the gesture unambiguous — nothing mutates between
        // press and release, so the release always lands on this same chip.
        chip.setAttribute("draggable", "true");
        let pressed = false, dragged = false;
        chip.addEventListener("mousedown", (e: any) => {
            try {
                if (e.button !== 0) return;
                e.stopPropagation();          // keep Zotero's strip handlers out
                pressed = true; dragged = false;
            } catch (er) {}
        });
        chip.addEventListener("mouseup", (e: any) => {
            try {
                if (e.button !== 0 || !pressed) return;
                pressed = false;
                if (dragged) return;          // a drag, not a click
                e.stopPropagation(); e.preventDefault();
                const p: any = live();
                if (p) p._wvTabGroupToggleCollapse(win, groupID);
            } catch (er) {}
        });
        // Swallow the residual click so nothing beneath reacts.
        chip.addEventListener("click", (e: any) => {
            try { e.stopPropagation(); e.preventDefault(); } catch (er) {}
        });
        chip.addEventListener("dragstart", (e: any) => {
            try {
                dragged = true;
                chip.classList.add("wv-tg-dragging");
                const p: any = live();
                if (p) { try { p._wvTabGroupHoverCancel(win); p._wvTabGroupHideHoverPreview(win); } catch (er2) {} }
                if (!e.dataTransfer || !p) return;
                // The arrow, as for a tab drag (tabs.ts tabBarDrag:dragstart;
                // Firefox does the same for a group label).
                try { e.dataTransfer.mozCursor = "default"; } catch (_) {}
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("application/x-weavero-tabgroup", groupID);
                p._wvGroupDrag = { groupID, sourceWin: win };
                // Record the full strip order for Esc-cancel restore: the live
                // preview (_wvTabGroupLiveMoveGroup) PHYSICALLY relocates the
                // member block during the drag, so a cancel must replay this
                // order or the group stays at the cursor's slot (2026-07-27,
                // same class as the tab-drag cancel bug).
                try { win._wvGroupDragOrigOrder = win.Zotero_Tabs._tabs.slice(wvFirstDocTab(win.Zotero_Tabs._tabs)).map((t: any) => t.id); } catch (er2) {}
                // Drag image: the chip itself (it's small and recognizable).
                try { e.dataTransfer.setDragImage(chip, 10, 10); } catch (er2) {}
                // AFTER the drag image is captured: hide the member tabs so
                // the whole group visibly travels with the chip.
                try { win.setTimeout(() => { try { const p2: any = live(); if (p2 && p2._wvGroupDrag && p2._wvGroupDrag.groupID === groupID) p2._wvGrpDragSetMembersHidden(win, groupID, true); } catch (er3) {} }, 0); } catch (er2) {}
            } catch (er) {}
        });
        chip.addEventListener("dragend", (e: any) => {
            try {
                pressed = false; dragged = false;
                chip.classList.remove("wv-tg-dragging");
                win._wvGroupDragSlot = null;
                const p: any = live();
                try { if (p) p._wvGrpDragSetMembersHidden(win, groupID, false); } catch (er2) {}
                // Tear-out: every strip drop handler (main + reader, same- and
                // cross-window) consumes _wvGroupDrag before this dragend fires,
                // so its survival means the chip was released off ALL strips —
                // empty space. Mirror Firefox's drag-group-label-out gesture and
                // pop the whole group into its own new window. Skip on ESC/cancel.
                const gd = p && (p as any)._wvGroupDrag;
                const cancelled = !!(e && e.dataTransfer && e.dataTransfer.mozUserCancelled);
                // Released INSIDE any Zotero window → the drop just wasn't
                // accepted there (a dialog, an unwired area) — treat as
                // cancel, never as tear-out. A release over the reader
                // window's content used to fall through here and pop a
                // surprise new window (whose spawn hiccup + close-parking
                // once left the group "closed and saved", 2026-07-03). Only
                // a release over EMPTY DESKTOP tears out (Firefox parity).
                let overZoteroWin = false;
                if (gd && !cancelled && e && typeof e.screenX === "number") {
                    try {
                        const en2 = Services.wm.getEnumerator(null);
                        while (en2.hasMoreElements()) {
                            const w2: any = en2.getNext();
                            if (!w2 || w2.closed) continue;
                            if (e.screenX >= w2.screenX && e.screenX <= w2.screenX + w2.outerWidth
                                    && e.screenY >= w2.screenY && e.screenY <= w2.screenY + w2.outerHeight) {
                                overZoteroWin = true; break;
                            }
                        }
                    } catch (er2) {}
                }
                if (gd && gd.groupID === groupID && !cancelled && !overZoteroWin) {
                    try { p._wvTabGroupMoveToNewWindow(win, groupID); } catch (er2) {}
                }
                // Esc-cancel: replay the recorded pre-drag strip order (absolute
                // rebuild, same loop shape as _wvTabGroupStabilize) -- the live
                // preview moved the member block for real, and non-members kept
                // their relative order, so the replay lands the group back at
                // its exact original slot.
                if (cancelled && p) {
                    try {
                        const orig: string[] = win._wvGroupDragOrigOrder || [];
                        const Z: any = win.Zotero_Tabs;
                        for (let i = 0; i < orig.length; i++) {
                            const cur = Z._tabs.findIndex((t: any) => t && t.id === orig[i]);
                            if (cur >= 0 && cur !== i + 1) { try { Z.move(orig[i], i + 1); } catch (er3) {} }
                        }
                        p._wvTGDbg("chip-drag cancel-restore: strip order replayed (" + orig.length + " tabs)");
                        try { p._applyTabGroups(win); } catch (er3) {}
                    } catch (er2) { try { p._wvTGDbg("chip cancel-restore ERR=" + er2); } catch (er4) {} }
                }
                win._wvGroupDragOrigOrder = null;
                if (p) { p._wvGroupDrag = null; p._wvTabGroupHideAllDropGhosts(); }
            } catch (er) {}
        });
        chip.addEventListener("contextmenu", (e: any) => {
            try {
                e.stopPropagation(); e.preventDefault();
                const p: any = live();
                if (p) p._wvShowTabGroupEditor(win, groupID, chip);
            } catch (er) {}
        });
        // Firefox-style hover preview of a collapsed group's tabs.
        // MJT 2026-12-07 "Only on a real mouse move": armed by the first real move, not by an enter (lib/hover.ts).
        wvOnRealHover(chip, () => {
            try { const p: any = live(); if (p) p._wvTabGroupHoverEnter(win, groupID, chip); } catch (er) {}
        });
        chip.addEventListener("mouseleave", () => {
            try { const p: any = live(); if (p) p._wvTabGroupHoverLeave(win); } catch (er) {}
        });
        return chip;
    }

    _wvTabGroupChipSync(_win: any, chip: any, g: any, openCount: number) {
        try {
            const hex = this._tabGroupColorHex(g.color);
            if (chip.style.getPropertyValue("--wv-group-color") !== hex) {
                chip.style.setProperty("--wv-group-color", hex);
            }
            const txt = this._tabGroupTextHex(g.color);
            if (chip.style.getPropertyValue("--wv-group-text") !== txt) {
                chip.style.setProperty("--wv-group-text", txt);
            }
            const label = chip.querySelector(".wv-tgchip-label");
            if (label && label.textContent !== (g.name || "")) label.textContent = g.name || "";
            const count = chip.querySelector(".wv-tgchip-count");
            const countText = g.collapsed ? String(openCount) : "";
            if (count && count.textContent !== countText) count.textContent = countText;
            // No native tooltip on chips — the hover preview IS the hover UI
            // (it follows the native tooltip's interaction protocol: opening
            // the editor dismisses it, re-hover shows it above, leave hides).
            if (chip.hasAttribute("title")) chip.removeAttribute("title");
        } catch (e) {}
    }

    _wvTabGroupToggleCollapse(win: any, groupID: any) {
        try {
            try { this._wvTabGroupHoverCancel(win); this._wvTabGroupHideHoverPreview(win); } catch (e) {}
            const groups = this._tabGroupsGet();
            const g = groups.find((x: any) => x.id === groupID);
            if (!g) return;
            g.collapsed = !g.collapsed;
            this._tabGroupsSet(groups);
            // No selection rescue: a collapsed group keeps its SELECTED tab
            // visible (the apply pass exempts it), matching Firefox.
            this._wvTabGroupApplyEverywhere();
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupToggleCollapse err: " + e); }
    }

    // ---- Group membership commands ------------------------------------------

    /** The window where a group currently "lives" — the window with the most
     *  open tabs STAMPED with this group (null if none are open anywhere).
     *  Per-tab / single-window model: a live group's tabs are all in one window. */
    _wvTabGroupHomeWin(groupID: any) {
        try {
            let best: any = null, bestCount = 0;
            const counts = new Map<any, number>();
            this._wvTabGroupForEachOpenTab((t, w) => {
                if (this._wvTabGroupStamp(t) === groupID) counts.set(w, (counts.get(w) || 0) + 1);
            });
            for (const [w, n] of counts) { if (n > bestCount) { best = w; bestCount = n; } }
            return best;
        } catch (e) { return null; }
    }

    /** Send ONE tab to the group's home window: add the key (so it renders
     *  grouped on arrival), close it here, reopen it there. Main targets ride
     *  _wvMoveTabBetweenMains (focus-then-open + slot poll); reader targets
     *  mount into the deck next to the group's last member. */
    _wvTabGroupSendTabToWin(srcWin: any, tabID: any, tgtWin: any, groupID: any, opts?: any) {
        try {
            const Z: any = srcWin.Zotero_Tabs;
            const tab = Z && Z._tabs.find((t: any) => t.id === tabID);
            const key = tab && (this as any)._tabPinKey(tab);
            if (!key) return;
            this._tabGroupAddKey(groupID, key);
            const itemID = tab.data && tab.data.itemID;
            if (itemID == null) return;
            // Prefix match: a main-window note tab can be note-unloaded /
            // note-loading — the strict === "note" typed an unloaded note as a
            // READER on arrival, which wedges at "Loading..." forever (the
            // reader hook can't load a note).
            const isNote = String(tab.type || "").indexOf("note") === 0;
            if (this._wvTabGroupIsReaderWin(tgtWin)) {
                // MOUNT FIRST; close the source only after the stamped arrival
                // exists (Firefox rule: never destroy the original before the
                // replacement is alive). The old order (close → async mount →
                // stamp-by-id) could lose the tab on a mount failure, and a
                // missed id lookup once left a duplicated, UNSTAMPED copy in
                // the reader window with the source still open (2026-07-03).
                tgtWin.setTimeout(async () => {
                    let mounted = false;
                    try {
                        // allowDuplicate: MOVE of an explicit tab; STAMP the arrival
                        // directly so a duplicate of a member's item joins as its own
                        // member (no reliance on the first-come claim pass).
                        const newId = await (this as any)._wvWTMountTab(tgtWin, itemID, { allowDuplicate: true, select: false, await: true });
                        const st = tgtWin._wvWT;
                        if (st && st.tabs) {
                            // Stamp by id, falling back to the newest tab of this
                            // item (mount/render can reshuffle ids) — the arrival
                            // must never sit ungrouped in the target window.
                            let nt = st.tabs.find((t: any) => t.id === newId);
                            if (!nt) { for (let i = st.tabs.length - 1; i >= 0; i--) { if (st.tabs[i].itemID === itemID) { nt = st.tabs[i]; break; } } }
                            if (nt) {
                                this._wvTabGroupSetStamp(nt, groupID);
                                mounted = true;
                            }
                            // Reposition the arrival right after the group's last member.
                            const idx = nt ? st.tabs.indexOf(nt) : -1;
                            let lastMember = -1;
                            for (let i = 0; i < st.tabs.length; i++) {
                                if (i === idx) continue;
                                if (this._wvTabGroupStamp(st.tabs[i]) === groupID) lastMember = i;
                            }
                            if (idx >= 0 && lastMember >= 0 && idx !== lastMember + 1) {
                                const [moved] = st.tabs.splice(idx, 1);
                                st.tabs.splice(idx < lastMember ? lastMember : lastMember + 1, 0, moved);
                            }
                            try { (this as any)._wvWTRenderStrip(tgtWin); } catch (e) {}
                            try { (this as any)._wvWTPersistSaveDebounced(); } catch (e) {}
                        }
                    } catch (e) { Zotero.debug("[Weavero] sendTabToWin(reader) mount err: " + e); }
                    // Close the source ONLY on success; otherwise the user keeps
                    // the original (no silent loss, no duplicate).
                    if (mounted) { try { (this as any)._wvBlindAutomationTabClose(tabID); Z.close(tabID); } catch (e) {} }
                    try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
                }, 180);
            } else {
                // Slot: right after the group's last open member in the target.
                let targetIndex = 1;
                try {
                    const TZ: any = tgtWin.Zotero_Tabs;
                    for (let i = wvFirstDocTab(((TZ && TZ._tabs) || [])); i < ((TZ && TZ._tabs) || []).length; i++) {
                        if (this._wvTabGroupStamp(TZ._tabs[i]) === groupID) targetIndex = i + 1;
                    }
                } catch (e) {}
                const payload = { itemID, sourceTabId: tabID, readerType: isNote ? "note" : undefined };
                (this as any)._wvClassicMoveTabBetweenMains(srcWin, tgtWin, payload, targetIndex, 0, opts);
                // STAMP THE ARRIVAL DIRECTLY (retrying until the moved tab
                // lands). The old flow relied on the CLAIM PASS finding the
                // item-key in the members shadow — but the shadow SYNC in
                // _applyTabGroups prunes members to currently-stamped tabs, so
                // any apply pass firing during the async move stripped the key
                // first and the arrival landed UNGROUPED in the target window
                // (how RT-B ended up split across two windows, 2026-07-03).
                const stampArrival = (attempt: number) => {
                    try {
                        const TZ: any = tgtWin.Zotero_Tabs;
                        let nt: any = null;
                        for (let i = ((TZ && TZ._tabs) || []).length - 1; i >= wvFirstDocTab((TZ && TZ._tabs) || []); i--) {
                            const t = TZ._tabs[i];
                            if (t && t.data && t.data.itemID === itemID && !this._wvTabGroupStamp(t)) { nt = t; break; }
                        }
                        if (nt) {
                            this._wvTabGroupSetStamp(nt, groupID);
                            this._tabGroupAddKey(groupID, (this as any)._tabPinKey(nt));
                            try { this._wvTabGroupStabilize(tgtWin); } catch (e) {}
                            try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
                        } else if (attempt < 10) {
                            tgtWin.setTimeout(() => {
                                // Liveness gate: a reload during the retry
                                // window must not let a dead instance stamp
                                // group state (issue #27 bug class).
                                if (((Zotero as any).Weavero && (Zotero as any).Weavero.plugin) === this) stampArrival(attempt + 1);
                            }, 300);
                        } else {
                            Zotero.debug("[Weavero] sendTabToWin(main): arrival never landed for item " + itemID);
                        }
                    } catch (e) {}
                };
                tgtWin.setTimeout(() => stampArrival(0), 300);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupSendTabToWin err: " + e); }
    }


    /** Move a tab to a chosen destination. `srcWin` hosts the tab; `tabId` is its
     *  id (a main-window Zotero_Tabs id OR a reader-window `_wvWT` id). `target` is
     *  `{ win, isReader, groupId? }` (as produced by `_wvOpenInTargetWindows()` plus
     *  the group entries). With a `groupId` the tab lands in that group (groups live
     *  in a MAIN window — the group's home); otherwise it's a loose move to the
     *  window. Covers every source/target combination. */
    async _wvMoveTabToTarget(srcWin: any, tabId: any, target: any) {
        try {
            if (!srcWin || tabId == null || !target) return;
            const tgtWin = target.win;
            // Put away since the menu was drawn: the tab stays where it is (_wvOpenInTargetWindows).
            if (tgtWin && tgtWin !== srcWin && wvWindowLeaving(tgtWin)) return;
            const tgtIsReader = !!target.isReader;
            const srcIsReader = !!(srcWin && srcWin._wvWT);
            // Popup-initiated move: land the tab in the BACKGROUND — don't
            // select it in the target, don't focus the target window; the
            // user stays on their current tab.
            const noFocus = !!target.noFocus;

            // "New Group in this window" → create one (empty name, next colour),
            // then move into it as a normal group target. Groups live in main
            // windows only.
            if (target.newGroup && !tgtIsReader) {
                // Memoise on the shared target object so a sequenced multi-select all
                // joins the SAME new group (one click → one group, N tabs).
                if (!target._wvMainGroupId) {
                    const g = this._tabGroupCreate("", this._wvTabGroupNextColor());
                    target._wvMainGroupId = g.id;
                }
                return await this._wvMoveTabToTarget(srcWin, tabId, { win: tgtWin, isReader: false, groupId: target._wvMainGroupId });
            }
            const groupId = target.groupId || null;

            // Another window: Zotero's own move there, which keeps a loaded
            // reader's document (zotero#6035). Within a window, as ever.
            if (wvNativeWindows() && tgtWin && tgtWin !== srcWin) {
                const t0 = srcWin.Zotero_Tabs && srcWin.Zotero_Tabs._tabs.find((x: any) => x && x.id === tabId);
                // Since b08cc35a50 a pinned tab stays in its window (moveToWindow
                // returns null for it): no move, nothing to file.
                if (t0 && (t0.movable === false || t0.pinned)) return;
                // At the place of the drop (undefined: the end), which Zotero's move
                // takes. It ends by bringing the other window to the front: a move
                // asked to stay in the background gives the front back
                // (lib/front-back.ts; review 2026-12-27; guard native-windows.spec.js).
                const front = noFocus ? wvFrontNow(srcWin) : null;
                const newID = await srcWin.Zotero_Tabs.moveToWindow(tabId, tgtWin, target.index);
                if (newID && groupId) this._wvTabGroupAddTab(tgtWin, newID, groupId, target.index);
                if (front) wvFrontBack(front, tgtWin);
                return;
            }

            // A library tab of a Zotero with its own windows has no item: within
            // its window, Move Tab > a group files it into that group by its
            // stamp, as for any tab (MJT 2026-11-10: "Moving a library pinned
            // tab to a group does not work" -- the item lookup below returned).
            if (!srcIsReader && wvIsLibraryTabID(tabId) && !wvIsFixedLibraryTab(tabId)) {
                if (groupId && this._wvTabGroupHomeWin(groupId) === srcWin) this._wvTabGroupAddTab(srcWin, tabId, groupId, target.index);
                return;
            }
            // Resolve the item + note-ness from the source tab.
            let itemID: any = null, isNote = false;
            if (srcIsReader) {
                const t = (srcWin._wvWT.tabs || []).find((x: any) => x.id === tabId);
                if (!t) return;
                itemID = t.itemID; isNote = (t.type === "note");
            } else {
                const Z = srcWin.Zotero_Tabs;
                const t = Z && Z._tabs.find((x: any) => x.id === tabId);
                if (!t || wvIsLibraryTabID(t.id) || t.type === "library") return;
                itemID = t.data && t.data.itemID; isNote = !!(t.type && String(t.type).indexOf("note") !== -1);
            }
            if (itemID == null) return;

            // ---- GROUP target — groups live in a MAIN window (the home) ----
            if (groupId) {
                const grp = this._tabGroupsGet().find((x: any) => x.id === groupId);
                const isSaved = !!(grp && (grp as any).saved);
                const homeWin = this._wvTabGroupHomeWin(groupId) || (isSaved ? null : tgtWin);
                // CLOSED (saved/parked) group → file the tab's item into the group's
                // stored members and close it (Firefox addTabsToSavedGroup model); the
                // group stays parked. No live home window to move into.
                if (isSaved && !homeWin) {
                    if (srcIsReader) {
                        try {
                            const item: any = Zotero.Items.get(itemID);
                            if (item) this._tabGroupAddKey(groupId, { libraryID: item.libraryID, itemKey: item.key });
                        } catch (e) {}
                        try { (this as any)._wvWTCloseTab(srcWin, tabId); } catch (e) {}
                        try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
                    } else {
                        this._wvTabGroupAddTab(srcWin, tabId, groupId);   // handles saved → file + close
                    }
                    return;
                }
                if (!homeWin) return;
                // A group whose home is a READER window stays there (issue #91,
                // 2026-12-17: every group target went to a MAIN home, so a reader
                // window's own groups could not be offered). Same window: the tab
                // joins in place; another window: mounted there, then the original
                // closes.
                if (this._wvTabGroupIsReaderWin(homeWin)) {
                    if (srcWin === homeWin) this._wvTabGroupAddDeckTab(srcWin, tabId, groupId);
                    else await this._wvMoveTabIntoReaderGroup(srcWin, tabId, itemID, srcIsReader, homeWin, groupId, noFocus);
                    return;
                }
                if (srcIsReader) {
                    this._wvMoveReaderTabToMainGroup(srcWin, tabId, itemID, homeWin, groupId, { noFocus });
                } else if (srcWin === homeWin) {
                    this._wvTabGroupAddTab(srcWin, tabId, groupId, target.index);    // already home → group it at the precise slot
                } else {
                    this._wvTabGroupSendTabToWin(srcWin, tabId, homeWin, groupId, { noFocus });   // other main → home + stamp
                }
                return;
            }

            // ---- LOOSE move to a window ----
            if (tgtIsReader) {
                // "New Group" in a reader window: reader windows DO host groups
                // (wvGroupId stamps). Create one group, memoised on the shared
                // target object so a sequenced multi-select all lands in the SAME
                // group; mount the tab here if it isn't already, then stamp it.
                if (target.newGroup) {
                    if (!target._wvReaderGroupId) {
                        try { const g = this._tabGroupCreate("", this._wvTabGroupNextColor()); target._wvReaderGroupId = g.id; } catch (e) {}
                    }
                    const gid = target._wvReaderGroupId;
                    if (srcWin === tgtWin) {
                        if (gid != null) { try { this._wvReaderStampTabGroup(tgtWin, tabId, gid); } catch (e) {} }
                        return;
                    }
                    await this._wvMoveTabIntoReaderGroup(srcWin, tabId, itemID, srcIsReader, tgtWin, gid, noFocus);
                    return;
                }
                if (srcWin === tgtWin) {
                    // SAME reader window → reorder to the precise slot (the popup
                    // has no native reader-row drag, so Weavero does it here).
                    if (target.index != null) {
                        try {
                            const st = tgtWin._wvWT;
                            if (st && st.tabs) {
                                const from = st.tabs.findIndex((t: any) => String(t.id) === String(tabId));
                                if (from >= 0) {
                                    const [m] = st.tabs.splice(from, 1);
                                    // Adjust for the removal when inserting later in the array.
                                    const to = Math.min(from < target.index ? target.index - 1 : target.index, st.tabs.length);
                                    st.tabs.splice(to, 0, m);
                                    try { (this as any)._wvWTStabilizePinned(st); } catch (e) {}
                                    try { (this as any)._wvWTRenderStrip(tgtWin); } catch (e) {}
                                    try { (this as any)._wvWTPersistSaveDebounced(); } catch (e) {}
                                }
                            }
                        } catch (e) {}
                    }
                    return;
                }
                let newRId: any = null;
                try { newRId = await this._wvWTMountTab(tgtWin, itemID, { allowDuplicate: true, select: !noFocus, await: true }); } catch (e) {}
                // Replacement first, source second (see the new-group branch).
                if (newRId == null || (Zotero as any).Weavero?.plugin !== this) return;
                // Precise slot from the popup: move the just-mounted tab there.
                if (target.index != null) {
                    try {
                        const st = tgtWin._wvWT;
                        if (st && st.tabs) {
                            let from = (newRId != null) ? st.tabs.findIndex((t: any) => String(t.id) === String(newRId)) : -1;
                            if (from < 0) { for (let i = st.tabs.length - 1; i >= 0; i--) { if (st.tabs[i].itemID === itemID) { from = i; break; } } }
                            if (from >= 0) {
                                const [m] = st.tabs.splice(from, 1);
                                st.tabs.splice(Math.min(target.index, st.tabs.length), 0, m);
                                try { (this as any)._wvWTRenderStrip(tgtWin); } catch (e) {}
                                try { (this as any)._wvWTPersistSaveDebounced(); } catch (e) {}
                            }
                        }
                    } catch (e) {}
                }
                try {
                    if (srcIsReader) this._wvWTCloseTab(srcWin, tabId, { noHistory: true });
                    else { (this as any)._wvBlindAutomationTabClose(tabId); srcWin.Zotero_Tabs.close(tabId); }
                } catch (e) {}
            } else if (srcIsReader) {
                this._wvWTMoveTabToMain(srcWin, tabId, tgtWin, { noFocus });         // reader → main window
            } else {
                if (srcWin === tgtWin) {
                    // SAME main window → reorder via native move (for an
                    // other-window row dragged within the main popup; the
                    // panel's OWN current-window tab uses native per-row drag).
                    if (target.index != null) {
                        try {
                            const Z2 = tgtWin.Zotero_Tabs;
                            if (Z2 && typeof Z2.move === "function") Z2.move(tabId, target.index);
                        } catch (e) {}
                    }
                    return;
                }
                const Z = tgtWin.Zotero_Tabs;
                // Precise drop index from the popup (after the anchor tab); else end.
                const targetIndex = (target.index != null)
                    ? target.index
                    : ((Z && Z._tabs) ? Z._tabs.length : 1);
                // maxOtherPinned = 0 so the moved tab is never auto-pinned.
                this._wvMoveTabBetweenMains(srcWin, tgtWin,
                    { itemID, sourceTabId: tabId, readerType: isNote ? "note" : undefined }, targetIndex, 0, { noFocus });
            }
        } catch (e) { Zotero.debug("[Weavero] _wvMoveTabToTarget err: " + e); }
    }

    /** A tab of another window -> a group of READER window `tgtWin`: mount the
     *  item there, close the original, then stamp the new tab into `groupId`
     *  next to the group's other members. */
    async _wvMoveTabIntoReaderGroup(srcWin: WvMoveWin, tabId: string | number, itemID: number, srcIsReader: boolean, tgtWin: WvMoveWin, groupId: string | number | null, noFocus: boolean) {
        let newId: string | number | null = null;
        try { newId = await this._wvWTMountTab(tgtWin, itemID, { allowDuplicate: true, select: !noFocus, await: true }); } catch (e) {}
        // Never destroy the original before the replacement is alive (the rule
        // at _wvTabGroupSendTabToWin; survey 2026-10-06: a failed mount still
        // closed the source).
        if (newId == null || (Zotero as any).Weavero?.plugin !== this) return;
        try {
            if (srcIsReader) this._wvWTCloseTab(srcWin, tabId, { noHistory: true });
            else { (this as any)._wvBlindAutomationTabClose(tabId); srcWin.Zotero_Tabs?.close(tabId); }
        } catch (e) {}
        if (groupId == null) return;
        try { this._wvReaderStampTabGroup(tgtWin, newId, groupId); } catch (e) {}
        try { this._wvTabGroupDeckPlaceNearGroup(tgtWin, itemID, groupId, String(newId)); } catch (e) {}
    }

    /** Several selected tabs to ONE target (the tab menus' Move Tab), one at a
     *  time: each move is awaited -- at most 15 s, a reader that never comes up
     *  does not hold the rest back -- then the next starts 500 ms later, so each
     *  docshell swap finishes first. Until issue #91 (2026-12-17) the next move
     *  started after a fixed 500 ms: a move into a reader window stamps and
     *  places its tab only once that tab's reader is up, and a first tab that
     *  loaded slowly landed after the second. A tab group that goes whole is held
     *  until the last has arrived, and stays a group (lib/group-one-window.ts). */
    _wvMoveTabsInSequence(srcWin: WvMoveWin, ids: Array<string | number>, target: unknown) {
        let i = 0;
        const release = wvHoldWholeGroups(this as never, srcWin as never, ids, target);
        const step = () => {
            if (i >= ids.length || wvLivePlugin() !== this) { release(); return; }
            let p: unknown = null;
            try { p = this._wvMoveTabToTarget(srcWin, ids[i++], target); } catch (e) {}
            const last = i >= ids.length;
            let next = false;
            const go = () => { if (next) return; next = true; if (last) release(); else wvTimeout(step, 500); };
            Promise.resolve(p).then(go, go);
            wvTimeout(go, 15000);
        };
        step();
    }

    /** reader-window tab → a tab GROUP: move it to the group's home main window,
     *  then file the freshly-landed tab into the group (found by diffing the home
     *  window's tab ids against a pre-move snapshot). */
    _wvMoveReaderTabToMainGroup(srcReaderWin: any, tabId: any, itemID: any, homeWin: any, groupId: any, opts?: any) {
        try {
            const Z = homeWin.Zotero_Tabs;
            const before = new Set((Z && Z._tabs ? Z._tabs : []).map((t: any) => t.id));
            this._wvWTMoveTabToMain(srcReaderWin, tabId, homeWin, opts);
            let tries = 0;
            const land = () => {
                try {
                    const z = homeWin.Zotero_Tabs;
                    const nw = z && z._tabs.find((t: any) => !before.has(t.id) && t.data && t.data.itemID === itemID);
                    if (nw) { this._wvTabGroupAddTab(homeWin, nw.id, groupId); return; }
                } catch (e) {}
                if (tries++ < 30) (homeWin.setTimeout || setTimeout)(land, 80);
            };
            land();
        } catch (e) { Zotero.debug("[Weavero] _wvMoveReaderTabToMainGroup err: " + e); }
    }

    /** Append the FLAT "move to a window / group" targets into `popup` (a XUL
     *  <menupopup>) — same look as the "Open … in" menu: each window is a ROW with
     *  its window icon (main = blue-tab, reader = plain frame), and its tab groups +
     *  "New Group" sit indented beneath it. Clicking a window row moves the tab there
     *  (loose); the SOURCE window is a disabled header (you can't loose-move where it
     *  already is) but its groups stay valid. Every injected node is tagged
     *  `.wv-mv-target` so callers can clear+rebuild on popupshowing; pass `beforeNode`
     *  to insert before it. `onPick({win,isReader,groupId,newGroup})` runs on
     *  selection. Returns the number of rows added. Shared by both tab menus. */
    _wvBuildMoveTargetsInto(doc: any, popup: any, srcWin: any, onPick: (t: any) => void, beforeNode?: any, page = false): number {
        let added = 0;
        try {
            // A page tab (page-tabs.ts) joins no group, and no reader window holds one.
            const groupsEnabled = !page && (this._getEnableTabGroups ? !!this._getEnableTabGroups() : true);
            const targets = this._wvOpenInTargetWindows().filter((t: { isReader?: boolean }) => !page || !t.isReader);
            // Put the SOURCE window at the TOP — its "(here)" entry should head
            // the list (esp. in a reader window, where it otherwise sank below
            // the main windows).
            try {
                const si = targets.findIndex((t: any) => t.win === srcWin);
                if (si > 0) { const [s] = targets.splice(si, 1); targets.unshift(s); }
            } catch (e) {}
            const groups = (this._tabGroupsGet ? this._tabGroupsGet() : [])
                .filter((g: any) => g && !g.saved && this._wvTabGroupHomeWin(g.id));
            const dark = !!(this._detectUIDark && this._detectUIDark());
            const mainIcon = this._wvMainWindowIconURI ? this._wvMainWindowIconURI(dark) : "";
            const readerIcon = this._wvWindowIconURI ? this._wvWindowIconURI(dark) : "";
            const plusIcon = this._wvPlusIconURI ? this._wvPlusIconURI(dark) : "";
            const INDENT = "padding-inline-start: 1.7em;";
            const place = (el: any) => {
                el.classList.add("wv-mv-target");
                if (beforeNode && beforeNode.parentNode === popup) popup.insertBefore(el, beforeNode);
                else popup.appendChild(el);
            };
            for (const t of targets) {
                const w = t.win;
                const isSrc = (w === srcWin);
                // The source window is shown as a disabled "(here)" header (main AND
                // reader), so the current window is always visible in the list.
                // Window row (icon + name). Source = disabled header; others move here.
                const wi = doc.createXULElement("menuitem");
                wi.classList.add("menuitem-iconic");
                if (isSrc) wvL10n(wi, "weavero-menu-move-target-here", { name: t.name });
                else wvDataLabel(wi, t.name);
                try { if (t.isReader ? readerIcon : mainIcon) wvMenuImage(wi, t.isReader ? readerIcon : mainIcon); } catch (e) {}
                // Window-identity colour glyph on the RIGHT, like the
                // list-all-tabs headers (user request 2026-07-15).
                try { (this as any)._wvDecorateWindowTargetMenuitem(doc, wi, w, !!t.isReader); } catch (e) {}
                if (isSrc) wvSetBoolAttr(wi, "disabled", true);
                else wi.addEventListener("command", () => { try { onPick({ win: w, isReader: t.isReader, groupId: null }); } catch (e) {} });
                place(wi);
                added++;
                // Groups + "New Group", indented under the window, main and reader
                // windows alike (a reader window's groups were left out until issue
                // #91, 2026-12-17: _wvMoveTabToTarget sent every group target to a
                // main window).
                if (groupsEnabled) {
                    const isRdr = t.isReader;
                    const winGroups = groups.filter((g: any) => this._wvTabGroupHomeWin(g.id) === w);
                    for (const g of winGroups) {
                        const gi = doc.createXULElement("menuitem");
                        gi.classList.add("menuitem-iconic");
                        if (g.name) wvDataLabel(gi, g.name);
                        else wvL10n(gi, "weavero-menu-group-unnamed");
                        gi.setAttribute("style", INDENT);
                        try { wvMenuImage(gi, this._wvGroupColorDotURI(this._tabGroupColorHex(g.color))); } catch (e) {}
                        const gid = g.id;
                        gi.addEventListener("command", () => { try { onPick({ win: w, isReader: !!isRdr, groupId: gid }); } catch (e) {} });
                        place(gi);
                    }
                    const ng = doc.createXULElement("menuitem");
                    ng.classList.add("menuitem-iconic");
                    wvL10n(ng, "weavero-menu-new-group");
                    ng.setAttribute("style", INDENT);
                    try { if (plusIcon) wvMenuImage(ng, plusIcon); } catch (e) {}
                    ng.addEventListener("command", () => { try { onPick({ win: w, isReader: isRdr, newGroup: true }); } catch (e) {} });
                    place(ng);
                }
            }
            // Bottom — move the tab(s) into a BRAND-NEW window, reader or main,
            // each with a "+ New Group" variant. ONE icon-only row (user request
            // 2026-07-15: four full-text lines were too much) — text lives in
            // the tooltips. Shared builder, same row in the Open-in and
            // Move-Group menus.
            if (page || wvNativeWindows()) return added;   // Zotero's own Move to New Window stays below
            const nwSep = doc.createXULElement("menuseparator");
            place(nwSep);
            const row = this._wvNewWindowIconRow(doc, dark, [
                { main: false, grp: false, tip: wvStr("weavero-tabgroup-move-new-reader-window"), fn: () => onPick({ newReaderWindow: true }) },
                ...(groupsEnabled ? [{ main: false, grp: true, tip: wvStr("weavero-tabgroup-move-new-group-reader-window"), fn: () => onPick({ newReaderWindow: true, newGroup: true }) }] : []),
                { main: true, grp: false, tip: wvStr("weavero-tabgroup-move-new-main-window"), fn: () => onPick({ newMainWindow: true }), gapBefore: true },
                ...(groupsEnabled ? [{ main: true, grp: true, tip: wvStr("weavero-tabgroup-move-new-group-main-window"), fn: () => onPick({ newMainWindow: true, newGroup: true }) }] : []),
            ]);
            place(row); added++;
        } catch (e) { Zotero.debug("[Weavero] _wvBuildMoveTargetsInto err: " + e); }
        return added;
    }

    /** ONE icon-only row of "into a brand-new window" buttons for a XUL
     *  menupopup — the compact replacement for the old full-text "Move
     *  to New Reader Window / + New Group / …" lines (user request
     *  2026-07-15). Each button: a CSS-DRAWN window glyph matching the
     *  tabs-menu `.wv-winicon` at its EFFECTIVE rendered weight (16×13
     *  box, 1px border — the stylesheet's 1.3px computes to 1px — 2px
     *  full-width title bar, blue top-left tab for mains; see
     *  _wvWinIconFOUri for the menuitem-image twin), a "new" + riding
     *  the bottom-right corner in currentColor, and for group variants
     *  a BLUE + overlaid top-right. Full text goes in the tooltip.
     *  Buttons: [{ main, grp, tip, fn, gapBefore? }]. A click closes
     *  the whole menu chain manually (only real menuitems auto-close)
     *  before running `fn`. */
    _wvNewWindowIconRow(doc: any, dark: boolean, buttons: any[]): any {
        // Main-window targets only while Multiple main windows is on.
        try { if (!(this as any)._wvMultiMainOn()) buttons = buttons.filter((b: any) => !b.main); } catch (e) {}
        if (wvNativeWindows()) buttons = [];
        const row = doc.createXULElement("hbox");
        row.setAttribute("align", "center");
        row.setAttribute("style", "padding: 3px 10px;");
        const closeAll = () => {
            try {
                let p: any = row.parentNode, root: any = null;
                while (p) { if (p.localName === "menupopup") root = p; p = p.parentNode; }
                if (root) root.hidePopup();
            } catch (e) {}
        };
        const mvBlue = dark ? "#5b9bf8" : "#4072e5";
        const mvCross = (color: string, size: number, arm: number, pos: string) => {
            const w: any = wvHtmlEl(doc, "div");
            w.setAttribute("style", "position: absolute; " + pos
                + " width: " + size + "px; height: " + size + "px; pointer-events: none;");
            const v: any = wvHtmlEl(doc, "div");
            v.setAttribute("style", "position: absolute; left: " + ((size - arm) / 2)
                + "px; top: 0; width: " + arm + "px; height: " + size + "px; background: " + color + ";");
            const h: any = wvHtmlEl(doc, "div");
            h.setAttribute("style", "position: absolute; top: " + ((size - arm) / 2)
                + "px; left: 0; width: " + size + "px; height: " + arm + "px; background: " + color + ";");
            w.appendChild(v);
            w.appendChild(h);
            return w;
        };
        for (const btn of buttons) {
            const b = doc.createXULElement("hbox");
            b.setAttribute("align", "center");
            b.setAttribute("tooltiptext", btn.tip);
            b.setAttribute("style", "position: relative; padding: 4px 6px; border-radius: 4px; cursor: pointer;"
                + (btn.gapBefore ? " margin-inline-start: 10px;" : ""));
            const g: any = wvHtmlEl(doc, "div");
            g.setAttribute("style", "position: relative; width: 16px; height: 13px;"
                + " box-sizing: border-box; border: 1px solid currentColor;"
                + " border-radius: 2px; opacity: 0.8;");
            const bar: any = wvHtmlEl(doc, "div");
            bar.setAttribute("style", btn.main
                ? ("position: absolute; left: 2px; top: 1px; width: 6px; height: 2px;"
                    + " border-radius: 1px; background: " + mvBlue + ";")
                : ("position: absolute; left: 0; right: 0;"
                    + " top: 0; height: 2px; background: currentColor; opacity: 0.5;"));
            g.appendChild(bar);
            b.appendChild(g);
            // "new window" + — bottom-right corner badge, menu text colour.
            b.appendChild(mvCross("currentColor", 8, 2, "inset-inline-end: 2px; bottom: 1px;"));
            // Group variant: blue + over the title-bar end (top-right).
            if (btn.grp) b.appendChild(mvCross(mvBlue, 8, 2, "inset-inline-end: 2px; top: 1px;"));
            b.addEventListener("mouseenter", () => { try { (b as any).style.background = "var(--fill-quinary, rgba(128,128,128,.2))"; } catch (e) {} });
            b.addEventListener("mouseleave", () => { try { (b as any).style.background = ""; } catch (e) {} });
            const pick = btn.fn;
            b.addEventListener("click", (ev: any) => {
                try { ev.stopPropagation(); ev.preventDefault(); closeAll(); pick(); } catch (e) {}
            });
            row.appendChild(b);
        }
        return row;
    }

    _wvTabGroupCloseTabs(win: any, groupID: any) {
        try {
            const groups = this._tabGroupsGet();
            const g = groups.find((x: any) => x.id === groupID);
            if (!g) return;
            // Record for "Reopen Closed Group" (Ctrl+Shift+T): the group def is
            // about to be deleted, so snapshot name/color/members to recreate it.
            const kept = wvRecordClosedGroup(this, g, this._wvTabGroupHomeWin(g.id));
            // Close the group's tabs by per-tab STAMP (exact tabs — a duplicate
            // copy that isn't a member is left open). Single-window: a live
            // group's tabs are in one window; act on the home window.
            const homeWin = this._wvTabGroupHomeWin(groupID) || win;
            if (this._wvTabGroupIsReaderWin(homeWin) && homeWin._wvWT) {
                const ids = homeWin._wvWT.tabs
                    .filter((t: any) => this._wvTabGroupStamp(t) === groupID)
                    .map((t: any) => t.id);
                wvCloseGroupDeckTabs(this, homeWin, ids, kept);
            } else {
                const Z_Tabs: any = homeWin.Zotero_Tabs;
                const ids: string[] = [];
                for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                    if (this._wvTabGroupStamp(Z_Tabs._tabs[i]) === groupID) ids.push(Z_Tabs._tabs[i].id);
                }
                wvCloseGroupTabs(Z_Tabs, ids, kept);
            }
            wvClosedGroupLast(this, groupID);
            this._tabGroupDelete(groupID);
            this._wvTabGroupApplyEverywhere();
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupCloseTabs err: " + e); }
    }

    // ---- Drag & drop ----------------------------------------------------------

    /** Container-level DnD wiring (called from the tab-bar decoration setup).
     *  The listeners are THIN DELEGATES to methods on the LIVE plugin —
     *  reloads update behavior without rewiring — and the wiring itself is
     *  keyed and instance-tagged (lib/listen.ts): a reload replaces them, a
     *  disable removes them. (A boolean guard once left dev.4 listeners
     *  running forever; the hand-bumped WIRE_VERSION that replaced it still
     *  kept the first build's handlers until someone bumped it -- wiring
     *  slice 3, 2026-10-12.) */
    _wvWireTabGroupDnD(win: any) {
        try {
            const doc = win.document;
            const container = doc.getElementById("tab-bar-container");
            if (!container) return;
            const tag = (this as any)._wvWireTag();
            const live = () => {
                try { return (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; } catch (e) { return null; }
            };
            const mk = (method: string) => (e: any) => {
                try { const p: any = live(); if (p && p[method]) p[method](win, e); } catch (er) {}
            };
            const hs: Array<[string, any]> = [
                ["dragstart", mk("_wvTabGroupDnDDragStart")],
                ["dragover", mk("_wvTabGroupDnDDragOver")],
                ["dragleave", mk("_wvTabGroupDnDDragLeave")],
                ["drop", mk("_wvTabGroupDnDDrop")],
                ["dragend", mk("_wvTabGroupDnDDragEnd")],
            ];
            for (const [t, h] of hs) wvListen(container, "tabGroupDnD:" + t, t, h, true, tag);
            // Esc-during-drag detector (diagnostic, 2026-07-27): Gecko's drag
            // service normally swallows key events during a drag session, so
            // whether this line ever appears in the ring tells us WHERE the
            // cancel is handled -- if it never fires, Esc is consumed by the
            // drag service and the cancel manifests only as dragend with
            // dropEffect "none" (or, pathologically, as no dragend at all).
            const keyH = (e: any) => {
                try {
                    const p: any = live();
                    if (p && e.key === "Escape" && win._wvTabGroupDragTabID) {
                        p._wvTGDbg("ESC keydown reached content during drag tabID=" + win._wvTabGroupDragTabID);
                    }
                } catch (er) {}
            };
            wvListen(win, "tabGroupDnD:escKey", "keydown", keyH, true, tag);
            (container as any)._wvTabGroupDnDOff = () => {
                for (const [t] of hs) wvUnlisten(container, "tabGroupDnD:" + t);
                wvUnlisten(win, "tabGroupDnD:escKey");
            };
        } catch (e) { Zotero.debug("[Weavero] _wvWireTabGroupDnD err: " + e); }
    }

    /** Debug logging for the group-DnD investigation: Zotero.debug + a capped
     *  in-memory ring (Zotero._wvGroupDnDLog). */
    _wvTGDbg(msg: string) {
        try {
            const line = "[Weavero][groupDnD] " + msg;
            Zotero.debug(line);
            const arr = ((Zotero as any)._wvGroupDnDLog = (Zotero as any)._wvGroupDnDLog || []);
            arr.push(Date.now() % 1000000 + " " + msg);
            if (arr.length > 120) arr.shift();
        } catch (e) {}
    }

    /** BOOT TRACER (diagnostic, 2026-07-27): records every group-stamp write and
     *  clear during the first ~90s after startup, each with a compact call site,
     *  plus tab arrivals and per-apply member counts. Flushed to
     *  `weavero/boot-groups-trace.json` so it survives the restart that produced
     *  it (the whole point: the bridge dies with the app). Armed once at init;
     *  self-disarms and restores the original method when the window closes.
     *  Investigating: members joining the group, then LEAVING, then rejoining
     *  during restore -- something clears stamps mid-boot. */
    _wvBootTraceArm(this: any) {
        try {
            // OPT-IN ONLY (pref `weavero.devBootTrace`, default OFF): this wraps
            // a hot method and writes a file every 2s for 90s -- diagnostic
            // overhead that must not run for normal users. Kept in-tree because
            // it is what cracked the restore-flicker investigation and the next
            // restore regression will want it: set the pref, restart, then read
            // weavero/boot-groups-trace.json.
            let on = false;
            try { on = Zotero.Prefs.get("weavero.devBootTrace") === true; } catch (e) {}
            if (!on) return;
            if (this._wvBootTraceArmed) return;
            this._wvBootTraceArmed = true;
            const t0 = Date.now();
            const log: any[] = (this._wvBootTraceLog = []);
            const rec = (ev: string, detail: any) => {
                try {
                    if (Date.now() - t0 > 90000) return;
                    log.push(Object.assign({ t: Date.now() - t0, ev }, detail || {}));
                    if (log.length > 600) log.shift();
                } catch (e) {}
            };
            this._wvBootTraceRec = rec;
            // 1. Stamp writes/clears with call site.
            const origSet = this._wvTabGroupSetStamp.bind(this);
            this._wvBootTraceOrigSet = origSet;
            this._wvTabGroupSetStamp = (tab: any, gid: any) => {
                try {
                    if (Date.now() - t0 <= 90000) {
                        const prev = tab ? this._wvTabGroupStamp(tab) : null;
                        if (prev !== (gid || null)) {
                            let site = "";
                            try {
                                site = String(new Error().stack || "").split("\n").slice(1, 5)
                                    .map((s: string) => s.trim().split("@")[0]).filter(Boolean).join("<");
                            } catch (e) {}
                            let key = null;
                            try { const it = tab && tab.data && tab.data.itemID && Zotero.Items.get(tab.data.itemID); key = it && it.key; } catch (e) {}
                            rec(gid ? "STAMP" : "CLEAR", { tab: tab && tab.id, key,
                                gid: gid ? String(gid).slice(-6) : null, prev: prev ? String(prev).slice(-6) : null, site });
                        }
                    }
                } catch (e) {}
                return origSet(tab, gid);
            };
            // 2. Tab arrivals + per-apply snapshot (hooked from _applyTabGroups).
            rec("ARMED", { note: "boot trace armed" });
            // 3. Periodic flush so a crash/quit still leaves the evidence.
            const flush = async () => {
                try {
                    const path = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "boot-groups-trace.json");
                    await IOUtils.writeUTF8(path, JSON.stringify({ t0, entries: log }, null, 1));
                } catch (e) {}
            };
            this._wvBootTraceFlush = flush;
            const iv = setInterval(() => {
                if (Date.now() - t0 > 95000) {
                    try { clearInterval(iv); } catch (e) {}
                    try { this._wvTabGroupSetStamp = origSet; } catch (e) {}
                    flush();
                    return;
                }
                flush();
            }, 2000);
        } catch (e) { Zotero.debug("[Weavero] _wvBootTraceArm err: " + e); }
    }

    /** Remember which native tab a drag started from (independently of
     *  tabs.ts's `_wvTabDrag`, which its own dragend nulls before we run). */
    /** The tab bar drag of tab `id` runs through Weavero's gap drag. Not an
     *  older Zotero's fixed library tab; a library tab on a Zotero with its own
     *  windows only while Zotero lets it move (a tab Zotero refuses to drag
     *  never fires dragend, and an armed flag would then stick). */
    _wvWeaveroDragsTab(win: any, id: any): boolean {
        if (!id) return false;
        if (!wvIsLibraryTabID(id)) return true;
        if (wvIsFixedLibraryTab(id)) return false;
        try {
            const t = win && win.Zotero_Tabs && win.Zotero_Tabs._tabs.find((x: any) => x && x.id === id);
            return !!(t && t.movable !== false);
        } catch (e) { return false; }
    }

    _wvTabGroupDnDDragStart(win: any, e: any) {
        try {
            // Ring timings (MJT 2026-10-16: "just after dragging multiple tabs
            // there is a time delay before the tabs start moving"): this
            // handler's duration, then the first dragover and the first lift
            // relative to _wvTabGroupDragStartAt.
            const tDS0 = Date.now();
            win._wvTGFirstOver = null; win._wvTGFirstLift = null;
            let tabNode = e.target && e.target.closest && e.target.closest(".tab[data-id]");
            let did = tabNode ? tabNode.getAttribute("data-id") : null;
            // A loose pin is dragged by its MIRROR (the real tab is hidden):
            // the mirror is the grabbed element, the drag is the mirrored tab's.
            if (!did) {
                const m = e.target && e.target.closest && e.target.closest(".wv-pinned-mirror[data-tab-id]");
                if (m) { tabNode = m; did = m.getAttribute("data-tab-id"); }
            }
            // Never arm drag-state for an older Zotero's fixed library tab: it is
            // not groupable/reorderable, and a cancelled drag-gesture on it can
            // end without firing dragend -- which left the flag stuck at
            // "zotero-pane" and permanently froze the chip renderer's drag guard
            // (2026-07-23). On a Zotero with its own windows a library tab drags
            // like any tab (MJT 2026-11-10), through this same gap drag: Zotero's
            // own drag reads DOM children as tab indices, and Weavero's mirrors
            // and chips in the strip put it one off.
            win._wvTabGroupDragTabID = this._wvWeaveroDragsTab(win, did) ? did : null;
            // Timestamp for the renderer's stale-flag self-heal (see _applyTabGroups).
            win._wvTabGroupDragStartAt = Date.now();
            // Firefox-style sliding gap. We never reorder during the drag (that
            // races the chip system and corrupts groups); instead dragover
            // slides the other tabs aside (transforms only) to open a gap at the
            // cursor, and the real move commits on drop. Capture the grab offset
            // + width for the cursor→slot math (deferred to after the multi-drag
            // stow below, so stowed followers are excluded from the geometry).
            win._wvDragGrab = null;
            win._wvDragWidth = null;
            if (tabNode && win._wvTabGroupDragTabID) {
                try {
                    const r = tabNode.getBoundingClientRect();
                    win._wvDragGrab = e.clientX - r.left;
                    win._wvDragWidth = r.width;
                } catch (erG) {}
            }
            // Multi-tab drag (Firefox): dragging a tab that's part of the
            // multi-selection takes the WHOLE selection along. The others are
            // stowed (zero-width) for the drag and re-clustered after the
            // dragged tab on drop (same window) or migrated (cross-window).
            win._wvMultiDragIDs = null;
            try {
                const id = win._wvTabGroupDragTabID;
                const sel = win._wvSelTabIDs;
                if (id && sel && sel.size > 1 && sel.has(id)) {
                    const Z: any = win.Zotero_Tabs;
                    const others = (((Z && Z._tabs) || []).map((t: any) => t && t.id))
                        .filter((x: any) => x && x !== id && sel.has(x));
                    if (others.length) {
                        win._wvMultiDragIDs = others;
                        for (const oid of others) {
                            const el = win.document.querySelector('#tab-bar-container .tab[data-id="' + oid + '"]');
                            if (el) el.classList.add("wv-drag-stowed");
                            // A selected PIN follows by its mirror (its tab is hidden).
                            const m = win.document.querySelector('#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id="' + oid + '"]');
                            if (m) m.classList.add("wv-drag-stowed");
                        }
                    }
                }
            } catch (er2) {}
            // Give the drag a proper ghost (a tab image that follows the
            // cursor), then collapse the dragged slot and snapshot the bar so
            // dragover can slide a gap open. Done after the multi-drag stow so
            // followers (now zero-width) are excluded from the geometry.
            if (tabNode && win._wvTabGroupDragTabID) {
                try { this._wvSuppressOSGhost(win, e); } catch (erI) {}
                try { this._wvDragCacheGeom(win, win._wvTabGroupDragTabID, win._wvDragGrab, win._wvDragWidth); } catch (erC) {}
            }
            // Record the dragged tabs' ORIGINAL indices for Esc-cancel restore:
            // Zotero's native dragover live-reorders the REAL tab array during
            // the drag, so "commit nothing on cancel" alone leaves the tab
            // wherever the last midpoint crossing put it, and the stabilize
            // pass then parks it at the group's EDGE rather than its original
            // slot (2026-07-27). The cancel branch moves each tab back.
            try {
                const pe = win._wvDragGeom && win._wvDragGeom.partnerEl;
                const ids = [win._wvTabGroupDragTabID, ...(win._wvMultiDragIDs || []), pe ? pe.getAttribute("data-id") : null].filter(Boolean);
                win._wvDragOrigIndices = ids.map((id: any) => ({
                    id, idx: win.Zotero_Tabs._tabs.findIndex((t: any) => t.id === id),
                })).filter((r: any) => r.idx > 0);
            } catch (erO) { win._wvDragOrigIndices = null; }
            this._wvTGDbg("dragstart tabID=" + win._wvTabGroupDragTabID
                + " multi=" + (win._wvMultiDragIDs ? win._wvMultiDragIDs.length : 0)
                + " target=" + (e.target && e.target.tagName) + "." + (e.target && e.target.className && String(e.target.className).split(" ")[0])
                + " took=" + (Date.now() - tDS0) + "ms");
        } catch (er) { this._wvTGDbg("dragstart ERR=" + er); }
    }

    // ---- Drag-onto-tab group creation (Firefox) -------------------------------
    // While a native tab drag hovers the CENTER band of another (ungrouped,
    // unpinned) tab for ~350ms, that tab is "armed" and highlighted; dropping
    // then creates a new group from the two tabs. Pausing BEFORE the midpoint
    // crossing means Zotero's live reorder hasn't fired yet, so the gesture is
    // exactly Firefox's "drag onto the tab and wait for the highlight".

    _wvTabGroupDwellClear(win: any) {
        try {
            if (win._wvGCTimer) { win.clearTimeout(win._wvGCTimer); win._wvGCTimer = null; }
            win._wvGCCandidate = null;
            if (win._wvGroupCreateTarget) {
                win._wvGroupCreateTarget = null;
                for (const el of win.document.querySelectorAll("#tab-bar-container .tab.wv-group-create-target")) {
                    el.classList.remove("wv-group-create-target");
                }
                try { win.document.getElementById("tab-bar-container").style.removeProperty("--wv-gc-color"); } catch (e2) {}
            }
        } catch (e) {}
    }

    _wvTabGroupDwellTrack(win: any, e: any) {
        const dragID = win._wvTabGroupDragTabID;
        const node = e.target && e.target.closest && e.target.closest("#tab-bar-container .tab[data-id]");
        if (!node) { this._wvTabGroupDwellClear(win); return; }
        const id = node.getAttribute("data-id");
        if (!id || id === dragID || wvIsFixedLibraryTab(id)) { this._wvTabGroupDwellClear(win); return; }
        // Center band only — the edges stay reorder territory.
        const r = node.getBoundingClientRect();
        if (!r.width || e.clientX < r.left + r.width * 0.15 || e.clientX > r.left + r.width * 0.85) {
            this._wvTabGroupDwellClear(win); return;
        }
        const Z: any = win.Zotero_Tabs;
        const t = Z && Z._tabs.find((x: any) => x && x.id === id);
        // A tab with an item, or a library tab on a Zotero with its own windows.
        const k = t && ((this as any)._tabPinKey(t) || (wvIsLibraryTabID(id) ? { library: true } : null));
        // Pinned tabs can't be grouped; grouped targets are handled by the
        // geometric JOIN rule already.
        if (!k || (this as any)._wvTabIsPinned(win, t)
                || this._wvTabGroupStamp(t)) {   // per-tab: a duplicate whose twin is grouped is itself groupable
            this._wvTabGroupDwellClear(win); return;
        }
        if (win._wvGroupCreateTarget === id) return;     // armed — keep it
        if (win._wvGCCandidate === id) return;           // dwell timer running
        this._wvTabGroupDwellClear(win);
        win._wvGCCandidate = id;
        win._wvGCTimer = win.setTimeout(() => {
            try {
                win._wvGCTimer = null;
                if (win._wvTabGroupDragTabID !== dragID) return;   // drag ended meanwhile
                win._wvGroupCreateTarget = id;
                const el = win.document.querySelector('#tab-bar-container .tab[data-id="' + id + '"]');
                if (el) el.classList.add("wv-group-create-target");
                // The colour the drop would give the new group (Firefox's
                // tabGroupCreationColor): the design sheet paints the target
                // with it. _wvTabGroupCreateFromDrop picks the same slot.
                try {
                    const bar = win.document.getElementById("tab-bar-container");
                    if (bar) bar.style.setProperty("--wv-gc-color", this._tabGroupColorHex(this._wvTabGroupNextColor()));
                } catch (eC) {}
                this._wvTGDbg("group-create armed on " + id);
            } catch (er) {}
        }, 350);
    }

    /** Drop landed on an armed target → new group from target + dragged tab.
     *  (A dragged multi-selection follows via the multi-drag settle pass,
     *  which copies the dragged tab's group outcome to the whole batch.) */
    _wvTabGroupCreateFromDrop(win: any, targetID: any, draggedID: any) {
        try {
            const Z: any = win.Zotero_Tabs;
            const tt = Z && Z._tabs.find((x: any) => x && x.id === targetID);
            const dt = Z && Z._tabs.find((x: any) => x && x.id === draggedID);
            // Both tabs need an item -- or be a library tab on a Zotero with
            // its own windows, grouped by its stamp alone (it has no item key).
            const groupableTab = (t: any) => !!(t && ((this as any)._tabPinKey(t) || (wvIsLibraryTabID(t.id) && !wvIsFixedLibraryTab(t.id))));
            if (!groupableTab(tt) || !groupableTab(dt)) return;
            const groups = this._tabGroupsGet();
            const color = WV_GROUP_COLORS[groups.length % WV_GROUP_COLORS.length].id;
            const g = this._tabGroupCreate("", color);
            // Per-tab: STAMP both specific tabs into the new group. Dragging a tab
            // onto its OWN DUPLICATE (same item) must group BOTH copies — the old
            // item-key + claim-pass route stamped only one (first-come per item).
            // StampJoin also moves the dragged tab out of any prior group.
            this._wvTabGroupStampJoin(tt, g.id);
            this._wvTabGroupStampJoin(dt, g.id);
            // Dragged tab sits right after the target: the place asked for is the one before the move, Zotero counts the
            // dragged tab out by itself (tabs.js move). Counted out here too, a tab from the left landed before the target.
            try {
                const ti = Z._tabs.indexOf(tt);
                if (ti >= 0 && typeof Z.move === "function") Z.move(draggedID, ti + 1);
            } catch (e) {}
            this._wvTabGroupApplyEverywhere();
            this._wvTGDbg("group-create from drop: " + targetID + " + " + draggedID);
            // Name it right away, like Firefox.
            win.setTimeout(() => {
                try {
                    const chip = win.document.getElementById("wv-tgchip-" + g.id);
                    if (chip) this._wvShowTabGroupEditor(win, g.id, chip);
                } catch (e) {}
            }, 150);
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupCreateFromDrop err: " + e); }
    }

    /** Measure every group's pixel region (chip + visible members) RIGHT NOW.
     *  Snapshotted on each dragover — the membership pass runs ~80ms after
     *  the drop, when the layout has already shifted, so post-hoc measuring
     *  compared a stale x against fresh rects and joins never matched. */
    _wvTabGroupMeasureRegions(win: any, isReader: boolean, excludeTabID: any) {
        const out: any = {};
        try {
            const doc = win.document;
            for (const g of this._tabGroupsGet()) {
                let left = Infinity, right = -Infinity;
                const chip = doc.getElementById("wv-tgchip-" + g.id);
                if (chip) {
                    const r = chip.getBoundingClientRect();
                    if (r.width) { left = Math.min(left, r.left); right = Math.max(right, r.right); }
                }
                const sel = isReader
                    ? '.wv-window-tabs .wv-window-tab[data-wv-group="' + g.id + '"]'
                    : '#tab-bar-container .tab[data-wv-group="' + g.id + '"]';
                const idAttr = isReader ? "data-wv-tab-id" : "data-id";
                for (const node of doc.querySelectorAll(sel)) {
                    if (excludeTabID && node.getAttribute(idAttr) === String(excludeTabID)) continue;
                    const r = node.getBoundingClientRect();
                    if (!r.width) continue;
                    left = Math.min(left, r.left);
                    right = Math.max(right, r.right);
                }
                if (right > -Infinity) out[g.id] = { left, right };
            }
        } catch (e) {}
        return out;
    }

    _wvTabGroupDnDDragOver(win: any, e: any) {
        try {
            win._wvTabDragLastX = e.clientX;
            win._wvTabDragLastY = e.clientY;
            if (win._wvTabGroupDragTabID != null && !win._wvTGFirstOver) {
                win._wvTGFirstOver = Date.now();
                this._wvTGDbg("first dragover +" + (win._wvTGFirstOver - (win._wvTabGroupDragStartAt || 0)) + "ms x=" + e.clientX);
            }
            // Native tab drag in flight → keep a live region snapshot for the
            // dragend membership decision, and track the drag-onto-tab
            // group-creation dwell (Firefox: hover another tab's center,
            // it highlights, drop to group the two).
            if (win._wvTabGroupDragTabID != null) {
                try { this._wvTabGroupDwellTrack(win, e); } catch (er) {}
                // Slide a gap open at the cursor (transforms only — NO reorder,
                // so groups can't corrupt; the move commits on drop). Then BLOCK
                // Zotero's own dragover handler — its index math mis-fires with
                // collapsed groups (moves the model index nowhere near the
                // cursor, only transforms the tab visually → the gap opens in
                // the wrong place and groups appear split). Our listener is
                // capture-phase on #tab-bar-container (an ancestor of React's
                // root), so stopPropagation keeps the event from reaching
                // Zotero's bubble-phase handler.
                try { this._wvOpenGap(win, e.clientX); } catch (er) {}
                try {
                    e.preventDefault();
                    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
                    e.stopPropagation();
                } catch (er) {}
                return;
            }
            const gd = (this as any)._wvGroupDrag;
            if (!gd) return;
            // A group-chip drag: accept the drop and keep Zotero's strip logic
            // out. Same-window drags also move the group under the pointer
            // LIVE (slot-gated); cross-window drags just show the move cursor.
            e.preventDefault(); e.stopPropagation();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            if (gd.sourceWin === win) {
                this._wvTabGroupLiveMoveGroup(win, gd.groupID, e.clientX);
            } else {
                // Cross-window: preview the landing slot with a ghost chip.
                this._wvTabGroupShowDropGhost(win, gd.groupID, e.clientX, false);
            }
        } catch (er) {}
    }

    /** Pointer left the tab bar mid-drag → drop the preview ghost. Judged by
     *  COORDINATES, not relatedTarget: real drags fire dragleave with a null
     *  relatedTarget at every child boundary (worse cross-window), and the
     *  old check deleted the ghost between every two dragovers — present in
     *  the DOM on every probe, never visible on screen. */
    _wvTabGroupDnDDragLeave(win: any, e: any) {
        try {
            const container = win.document.getElementById("tab-bar-container");
            if (container) {
                const r = container.getBoundingClientRect();
                if (e.clientX > r.left && e.clientX < r.right
                        && e.clientY > r.top && e.clientY < r.bottom) return;   // still inside
            }
            // Pointer genuinely left the bar → invalidate the tracked position
            // so a (0,0) dragend reads as off-window (tear-off), not as the
            // stale last in-bar point. Also disarm any group-create dwell.
            win._wvTabDragLastX = null;
            win._wvTabDragLastY = null;
            this._wvTabGroupDwellClear(win);
            this._wvTabGroupHideDropGhost(win);
        } catch (er) {}
    }

    _wvTabGroupDnDDrop(win: any, e: any) {
        try {
            this._wvTGDbg("drop tabID=" + win._wvTabGroupDragTabID
                + " xy=" + (e ? (e.clientX + "," + e.clientY) : "?"));
            // A tab-move drop that reaches THIS capture-phase handler landed
            // inside #tab-bar-container (it's the only element it's wired on), so
            // the tab landed on a strip — never a tear-off. Suppress the source
            // window's dragend tear-off unconditionally here. This is what fixes
            // "drag out over another window and back, then drop on the original
            // strip → splits into a reader window": the per-window cross-main drop
            // handler only sets the flag when src !== win, and the dragend
            // coordinate fallback is unreliable once the cursor has left and
            // re-entered the bar (dragleave nulled _wvTabDragLastX/Y).
            try {
                const t0 = e.dataTransfer ? Array.from(e.dataTransfer.types || []) : [];
                if (t0.indexOf("application/x-weavero-tab-move") >= 0) {
                    (this as any)._wvSuppressNextTearOff = true;
                }
            } catch (er0) {}
            // Multi-tab drag arriving from ANOTHER main window: the legacy
            // per-window drop handler moves the DRAGGED tab; bring the rest
            // of the source window's selection along, each placed after it.
            try {
                const types = e.dataTransfer ? Array.from(e.dataTransfer.types || []) : [];
                if (types.indexOf("application/x-weavero-tab-move") >= 0) {
                    const srcWin: any = (this as any)._wvMainTabDragSourceWin;
                    const sel = srcWin && srcWin._wvSelTabIDs;
                    if (srcWin && srcWin !== win && sel && sel.size > 1) {
                        let payload: any = null;
                        try { payload = JSON.parse(e.dataTransfer.getData("application/x-weavero-tab-move")); } catch (er2) {}
                        const dragID = payload && payload.sourceTabId;
                        if (dragID && sel.has(dragID)) {
                            const SZ: any = srcWin.Zotero_Tabs;
                            const others: any[] = [];
                            for (const t of (SZ && SZ._tabs) || []) {
                                if (!t || t.id === dragID || !sel.has(t.id)) continue;
                                others.push({
                                    itemID: t.data && t.data.itemID,
                                    sourceTabId: t.id,
                                    readerType: String(t.type || "").indexOf("note") === 0 ? "note" : "",
                                    tabType: t.type || "",
                                });
                            }
                            sel.clear();
                            try { this._wvTabMultiSelSync(srcWin); } catch (er2) {}
                            if (others.length) {
                                this._wvTGDbg("multi-drag cross-main: +" + others.length + " follower(s)");
                                const primaryItemID = payload.itemID;
                                others.forEach((m: any, i: number) => {
                                    win.setTimeout(() => {
                                        try {
                                            const TZ: any = win.Zotero_Tabs;
                                            let idx = TZ && TZ._tabs ? TZ._tabs.length : 1;
                                            const prim = TZ ? TZ._tabs.findIndex((t: any) =>
                                                t && t.data && t.data.itemID === primaryItemID) : -1;
                                            if (prim >= 0) idx = prim + 1 + i;
                                            (this as any)._wvClassicMoveTabBetweenMains(srcWin, win, m, idx, 0);
                                        } catch (er3) {}
                                    }, 220 * (i + 1));
                                });
                            }
                        }
                    }
                }
            } catch (er) {}
            const gd = (this as any)._wvGroupDrag;
            if (!gd) return;
            e.preventDefault(); e.stopPropagation();
            (this as any)._wvGroupDrag = null;
            win._wvGroupDragSlot = null;
            this._wvTabGroupHideAllDropGhosts();
            if (gd.sourceWin === win) {
                // Compute the slot BEFORE unhiding: the drop x was aimed at the
                // compressed strip (members hidden while the group travels);
                // unhiding first re-expands the layout and the same x lands in
                // the wrong slot (observed: drop-to-end became a no-op). The
                // mover skips member rects, so hidden members don't distort it.
                this._wvTabGroupMoveGroupTo(win, gd.groupID, e.clientX);
                try { this._wvGrpDragSetMembersHidden(gd.sourceWin, gd.groupID, false); } catch (er) {}
            } else {
                try { this._wvGrpDragSetMembersHidden(gd.sourceWin, gd.groupID, false); } catch (er) {}
                // Cross-window: migrate the whole group here (from another
                // main window or from a reader window).
                this._wvTGDbg("group drop on MAIN window from " + (this._wvTabGroupIsReaderWin(gd.sourceWin) ? "reader" : "main"));
                this._wvTabGroupMigrateGroup(gd.sourceWin, win, gd.groupID, e.clientX);
            }
        } catch (er) {}
    }

    /** Native tab drag finished → update group membership from the final
     *  position (join when dropped inside a group's span, leave when dragged
     *  out). Deferred a tick so Zotero's own dragend (reorder, tear-off,
     *  cross-window move) settles first — a closed/moved tab simply isn't
     *  found anymore and the pass is a no-op. */
    _wvTabGroupDnDDragEnd(win: any, e: any) {
        try {
            const tabID = win._wvTabGroupDragTabID;
            const multi = win._wvMultiDragIDs || null;
            const createTarget = win._wvGroupCreateTarget || null;
            // Esc-cancel diagnosis (2026-07-27): dropEffect "none" here means the
            // drag was CANCELLED (Esc or invalid drop target) -- Gecko still
            // fires dragend for a cancel; a missing dragend line after a
            // dragstart line is the leaked-flag case the self-heal covers.
            this._wvTGDbg("dragend tabID=" + tabID
                + " dropEffect=" + (e && e.dataTransfer ? e.dataTransfer.dropEffect : "?")
                + " xy=" + (e ? (e.clientX + "," + e.clientY) : "?")
                + (multi ? " multi=" + multi.length : "")
                + (createTarget ? " createTarget=" + createTarget : ""));
            win._wvTabGroupDragTabID = null;
            win._wvMultiDragIDs = null;
            win._wvGroupDragSlot = null;
            this._wvTabGroupDwellClear(win);
            // The visual gap (lifted tab, slid neighbours) is NOT closed here
            // any more: the real move commits 80 ms later, and closing the gap
            // first painted the ORIGINAL order for those 80 ms -- the dropped
            // tab snapped back, then jumped to its slot (MJT, pinned icons,
            // 2026-10-15). _wvCommitGapDrop closes the gap in the same task as
            // the move, so the next paint already shows the final order. Every
            // path that does not commit closes it right here instead.
            // USER-CANCELLED drag (Esc): commit NOTHING. Firefox's own tab strip
            // bails here on `dataTransfer.mozUserCancelled` (tabbrowser tabs.js
            // on_dragend) -- before this check, a cancel released inside the bar
            // fell through to the dropX fallback below and was committed as a
            // real move: the tab jumped to the cursor's index and, landing
            // outside its group's span, was UN-JOINED from the group (ring
            // log: "dragend dropEffect=none -> gapDrop idx 10 (from 2) join=-",
            // 2026-07-27). The mid-drag movement is only the gap ILLUSION --
            // the real order is uncommitted until gapDrop -- so skipping the
            // commit genuinely restores the pre-drag state: original index,
            // original group. Re-apply to un-stow followers and redraw chips.
            if (e && e.dataTransfer && e.dataTransfer.mozUserCancelled) {
                try { this._wvClearGap(win); } catch (eG) {}
                // Zotero's native live-reorder has already MOVED the real tab
                // during the drag -- put every dragged tab back at its recorded
                // pre-drag index. Zotero_Tabs.move(id, n) inserts BEFORE the tab
                // currently at n (n-- when moving right), so restoring to an
                // absolute index needs orig+1 when the tab currently sits LEFT
                // of its original slot. Ascending order keeps indices stable.
                try {
                    const orig: any[] = (win._wvDragOrigIndices || []).slice().sort((a: any, b: any) => a.idx - b.idx);
                    for (const r of orig) {
                        const cur = win.Zotero_Tabs._tabs.findIndex((t: any) => t.id === r.id);
                        if (cur > 0 && r.idx > 0 && cur !== r.idx) {
                            win.Zotero_Tabs.move(r.id, cur < r.idx ? r.idx + 1 : r.idx);
                            this._wvTGDbg("cancel-restore: " + r.id + " " + cur + " -> " + r.idx);
                        }
                    }
                } catch (eR) { this._wvTGDbg("cancel-restore ERR=" + eR); }
                win._wvDragOrigIndices = null;
                this._wvTGDbg("dragend: user-CANCELLED (Esc) -- no commit; pre-drag order and membership restored");
                win._wvTabDragLastX = null;
                try { this._applyTabGroups(win); } catch (eA) {}
                return;
            }
            win._wvDragOrigIndices = null;
            // Reliable drop X: the dragleave handler nulls _wvTabDragLastX
            // whenever the pointer grazes outside the bar, which happens even on
            // an in-bar drop — so trust the dragend release point when it's
            // inside the bar, falling back to the last tracked dragover x. Stays
            // null only for a genuine tear-off (released off the bar).
            let dropX: number | null = null;
            try {
                const cont = win.document.getElementById("tab-bar-container");
                const cr = cont && cont.getBoundingClientRect();
                // Let go outside the window and taken by nothing, it has left the
                // bar, whatever place is still kept (a quick drag up, over the
                // window's edge). Asked of the screen, as Zotero 11's bar does
                // (tabBar.jsx handleDragEnd): the page's own point is negative
                // on a title bar the system draws, and may be (0,0) off the window.
                const sx = e && e.screenX, sy = e && e.screenY;
                const left = !!(e && e.dataTransfer && e.dataTransfer.dropEffect === "none"
                    && typeof sx === "number" && typeof sy === "number"
                    && (sx <= win.screenX || sx >= win.screenX + win.outerWidth
                        || sy <= win.screenY || sy >= win.screenY + win.outerHeight));
                if (left) dropX = null;
                else if (e && typeof e.clientX === "number" && cr
                        && e.clientX >= cr.left && e.clientX <= cr.right
                        && e.clientY >= cr.top && e.clientY <= cr.bottom) {
                    dropX = e.clientX;
                } else if (typeof win._wvTabDragLastX === "number") {
                    dropX = win._wvTabDragLastX;
                }
            } catch (ex) {}
            win._wvTabDropX = dropX;
            this._wvTGDbg("dragend tabID=" + tabID + " clientX=" + (e && e.clientX)
                + " lastX=" + win._wvTabDragLastX + " multi=" + (multi ? multi.length : 0)
                + " createTarget=" + createTarget);
            if (!tabID || wvIsFixedLibraryTab(tabID)) {
                try { this._wvClearGap(win); } catch (eG) {}
                if (multi) this._wvMultiDragUnstow(win);
                return;
            }
            if (createTarget) {
                // Armed drag-onto-tab drop → create the group; it IS the
                // membership outcome, so skip the geometric pass.
                try { this._wvClearGap(win); } catch (eG) {}
                win.setTimeout(() => {
                    try { this._wvTabGroupCreateFromDrop(win, createTarget, tabID); } catch (e2) {}
                }, 60);
            } else if (typeof dropX !== "number") {
                // Tear-off / off-bar release: nothing to commit here.
                try { this._wvClearGap(win); } catch (eG) {}
            } else {
                win.setTimeout(() => {
                    // Commit the previewed gap slot + membership (in-bar drop
                    // only — a tear-off leaves _wvTabDropX null). The commit
                    // closes the gap itself, in the same task as the move.
                    try { this._wvCommitGapDrop(win, tabID); } catch (e3) { try { this._wvClearGap(win); } catch (eG) {} }
                }, 80);
            }
            if (multi && multi.length) {
                // After the membership pass (80ms): cluster the rest of the
                // selection behind the dragged tab and copy its group outcome.
                // Released off the bar there is no outcome to copy: a Zotero with
                // its own windows takes the dragged tab alone, and a loaded reader
                // only once the new window is open (tabs.js moveToNewWindow). Still
                // here at 150 ms, it took the others out of their group. They are
                // only shown again.
                const offBar = !createTarget && dropX === null;
                win.setTimeout(() => {
                    try { if (offBar) this._wvMultiDragUnstow(win); else this._wvMultiDragSettle(win, tabID, multi); } catch (e2) {}
                }, 150);
            }
        } catch (er) { this._wvTGDbg("dragend ERR=" + er); }
    }

    /** Hide the OS drag ghost (an empty dashed box in the title-bar strip —
     *  Gecko won't render a useful one there). The dragged tab itself follows
     *  the cursor via our own transform in _wvOpenGap, so we want the OS ghost
     *  gone: a 1×1 transparent canvas does it. */
    _wvSuppressOSGhost(win: any, e: any) {
        try {
            if (!e || !e.dataTransfer || typeof e.dataTransfer.setDragImage !== "function") return;
            const c = wvHtmlEl(win.document, "canvas");
            c.width = 1; c.height = 1;
            e.dataTransfer.setDragImage(c, 0, 0);
        } catch (er) {}
    }

    /** Snapshot the bar for the sliding-gap drag. We do NOT collapse or reorder
     *  anything (that races the chip system): the dragged tab stays in place and
     *  is lifted (z-index, transform→cursor) so it floats like Firefox's tab;
     *  the OTHER tabs shift to close its origin slot and open the landing gap.
     *  Record the dragged tab's origin edges, every other tab/chip's NATURAL
     *  left, and group-aware "units" (a collapsed group = one block). Cached
     *  once — only transforms change during the drag, so positions stay valid. */
    _wvDragCacheGeom(win: any, tabID: any, grab: any, width: any) {
        try {
            const Z: any = win.Zotero_Tabs;
            const doc = win.document;
            const tabsBox = doc.querySelector("#tab-bar-container .tabs-wrapper .tabs")
                || doc.querySelector("#tab-bar-container .tabs");
            // A re-cache mid-drag starts the float over (_wvDragFloat).
            try {
                const old = win._wvDragGeom;
                if (old && old.float) { old.float.remove(); if (old.draggedEl) old.draggedEl.removeAttribute("data-wv-floated"); }
            } catch (e) {}
            if (!Z || !Z._tabs || !tabsBox) { win._wvDragGeom = null; return; }
            // A loose pin's real tab is display:none behind its mirror (tabs.ts
            // _applyPinnedTabs): the MIRROR is then the element that lifts and
            // slides. Pinned mirrors are drop elements too (below) -- without
            // them a pin dropped left of another pin computed the slot right
            // after itself, a no-op for Zotero_Tabs.move, so pins could never
            // be reordered (MJT, 2026-10-15).
            // The mirrors sit in the strip, or in Zotero's pinned row left of
            // the scroll-back arrow (a Zotero with its own windows, Firefox's
            // layout; tabs.ts _wvSyncPinnedMirrors). Out of the strip they are
            // a ROW OF THEIR OWN: a slot opened or closed in one row never
            // shifts the other (ZONES below).
            const mirrorsC = doc.querySelector("#tab-bar-container #wv-pinned-mirrors");
            const mirrorsOutside = !!(mirrorsC && !tabsBox.contains(mirrorsC));
            const zoneOf = (el: any) => (mirrorsOutside && el && el.classList && el.classList.contains("wv-pinned-mirror")) ? "pins" : "strip";
            const mirrorOf = (id: any) => mirrorsC && mirrorsC.querySelector('.wv-pinned-mirror[data-tab-id="' + id + '"]');
            let draggedEl = tabsBox.querySelector('.tab[data-id="' + tabID + '"]');
            if (!draggedEl || draggedEl.getBoundingClientRect().width < 1) draggedEl = mirrorOf(tabID) || draggedEl;
            if (!draggedEl) { win._wvDragGeom = null; return; }
            const draggedMirror = draggedEl.classList.contains("wv-pinned-mirror");
            const dr = draggedEl.getBoundingClientRect();
            // A split's two tabs drag as ONE block, as Firefox drags its
            // tab-split-view-wrapper (drag-and-drop.mjs handle_dragstart: `if
            // (tab.splitview) tab = tab.splitview`). MJT 2026-11-18: "Dragging split
            // view tabs should make them move together with the preview of the 2
            // split view tabs staying together", then "do the same as Firefox": both
            // lifted side by side, the gap the pair's width, never pinned by the drop
            // (_wvComputeDrop); the other tab joins the dropped one at the drop
            // (tab-split.ts _wvTabSplitKeepTogether). Not in a multi-selection drag,
            // nor for a lock (its two tabs are not neighbours in the strip).
            let partnerEl: any = null;
            try {
                const P: any = this;
                const multi = !!(win._wvMultiDragIDs && win._wvMultiDragIDs.length);
                const s = !multi && !draggedMirror && typeof P._wvTabSplitOf === "function" ? P._wvTabSplitOf(win, tabID) : null;
                if (s && s.right && !s.picker && !s.dock) {
                    const other = s.left === tabID ? s.right : s.left;
                    const oEl = tabsBox.querySelector('.tab[data-id="' + other + '"]');
                    if (oEl && oEl.getBoundingClientRect().width >= 1) partnerEl = oEl;
                }
            } catch (eP) {}
            // A pin's own width before any preview grew it (_wvPinRowHold); kept
            // across a re-cache mid-drag, cleared by _wvClearGap.
            if (draggedMirror && draggedEl._wvW0 == null) draggedEl._wvW0 = dr.width;
            let gapWidth = (typeof width === "number" && width) || dr.width;
            // The pair's block: from the first tab's outer edge to the last one's,
            // their margins included (a pair's tabs carry the pill's margins,
            // tab-split.ts) -- the room the strip closes and opens for it.
            const pair = partnerEl ? wvPairSpan(win, draggedEl, partnerEl, null) : null;
            if (pair) gapWidth = pair.right - pair.left;
            // Lift the dragged tab: floats above, follows the cursor instantly
            // (no transition), and doesn't intercept dragover hit-testing.
            for (const lifted of partnerEl ? [draggedEl, partnerEl] : [draggedEl]) {
                lifted.style.transition = "none";
                lifted.style.zIndex = "10";
                lifted.style.position = "relative";
                lifted.style.pointerEvents = "none";
            }
            // Multi-tab drag, Firefox's way (drag-and-drop.js: the other moving
            // tabs are taken out of flow and hidden; the held tab gets
            // [small-stack] for two tabs, [big-stack] for more, drawn as cards
            // peeking out behind it, tabs.css): the followers are stowed, the
            // held tab carries the stack (MJT 2026-10-16: a row of all the
            // tabs "is not the Firefox style").
            try {
                const n = ((win._wvMultiDragIDs || []) as any[]).length;
                if (n >= 2) draggedEl.setAttribute("data-wv-stack", "big");
                else if (n === 1) draggedEl.setAttribute("data-wv-stack", "small");
                else draggedEl.removeAttribute("data-wv-stack");
            } catch (eS) {}
            const groups = this._tabGroupsGet();
            const groupOf = (t: any) => { const gid = this._wvTabGroupStamp(t); return gid ? (groups.find((g: any) => g.id === gid && !(g as any).saved) || null) : null; };
            const groupById: any = {};
            for (const g of groups) groupById[g.id] = g;
            // First open-member Z._tabs index per group (where its chip sits).
            // The dragged tab counts: slot = its own index is "stay put", which
            // is "before the rest of the group" too. Skipped, the group whose
            // ONLY tab is dragged had no index, and a drop before its chip fell
            // back to the end of the bar (MJT 2026-11-10: "Dragging out the
            // last tab of a tab group makes it jump to the end instead of going
            // to the drop position"; ring: "gapDrop: -> idx 24 (from 6)").
            const firstZIdxOf: any = {};
            for (let i = wvFirstDocTab(Z._tabs); i < Z._tabs.length; i++) {
                const t = Z._tabs[i]; if (!t) continue;
                const g = groupOf(t); if (g && firstZIdxOf[g.id] === undefined) firstZIdxOf[g.id] = i;
            }
            // First non-pinned slot: the pinned region runs from where the tabs
            // that take part start (past an older Zotero's fixed library tab; the
            // far left on a Zotero with its own windows, MJT 2026-11-10) through
            // the leading pinned tabs, a pinned library tab included.
            let firstNonPinnedZIdx = wvFirstDocTab(Z._tabs);
            while (firstNonPinnedZIdx < Z._tabs.length) {
                const t = Z._tabs[firstNonPinnedZIdx];
                const el = t && tabsBox.querySelector('.tab[data-id="' + t.id + '"]');
                if ((el && el.classList.contains("wv-pinned-tab")) || wvLibraryTabPinned(t)) firstNonPinnedZIdx++; else break;
            }
            // Sliding elements (transforms) + Firefox-style drop elements (cursor
            // hit-test), in DOM order, excluding the dragged tab + hidden members.
            // Chips are first-class drop targets — a group "label" (Firefox's
            // dragAndDropElements). "After a chip" = first position INSIDE its group.
            const elems: Array<{ el: any; left: number; zone: string }> = [];
            const dropEls: any[] = [];
            // Children in strip order; the mirrors container contributes its
            // mirrors (one per loose pin, in tab order) in its place.
            const strip: any[] = [];
            if (mirrorsOutside) strip.push(...Array.prototype.slice.call(mirrorsC.querySelectorAll(".wv-pinned-mirror[data-tab-id]")));
            for (const el of Array.prototype.slice.call(tabsBox.children)) {
                if (el.id === "wv-pinned-mirrors") strip.push(...Array.prototype.slice.call(el.querySelectorAll(".wv-pinned-mirror[data-tab-id]")));
                else strip.push(el);
            }
            for (const el of strip) {
                if (el === draggedEl) continue;
                const isMirrorEl = !!(el.classList && el.classList.contains("wv-pinned-mirror"));
                const isTabEl = isMirrorEl || !!(el.classList && el.classList.contains("tab"));
                const isChipEl = !!(el.classList && el.classList.contains("wv-tab-group-chip"));
                if (!isTabEl && !isChipEl) continue;
                const id = isMirrorEl ? el.getAttribute("data-tab-id") : el.getAttribute("data-id");
                if (isTabEl && id === tabID) continue;          // the dragged tab's other face
                if (partnerEl && (el === partnerEl || (isTabEl && id === partnerEl.getAttribute("data-id")))) continue;   // lifted with it
                const r = el.getBoundingClientRect();
                if (isTabEl && r.width < 1) continue;       // hidden collapsed member / mirrored pin
                const zone = zoneOf(el);
                elems.push({ el, left: r.left, zone });
                if (isTabEl) {
                    const zi = Z._tabs.findIndex((t: any) => t && t.id === id);
                    const t = zi >= 0 ? Z._tabs[zi] : null;
                    const g = t && groupOf(t);
                    dropEls.push({ el, left: r.left, right: r.right, mid: (r.left + r.right) / 2, kind: "tab", zIdx: zi, groupId: g ? g.id : null, pinned: isMirrorEl || el.classList.contains("wv-pinned-tab"), zone });
                } else {
                    const gid = el.getAttribute("data-wv-group");
                    const g = groupById[gid];
                    dropEls.push({ el, left: r.left, right: r.right, mid: (r.left + r.right) / 2, kind: "chip", groupId: gid, collapsed: !!(g && g.collapsed), firstZIdx: firstZIdxOf[gid], zone });
                }
            }
            // Another split is ONE drop element, as Firefox's wrapper (drag-and-drop.mjs
            // _getDropIndex: `if (item.splitview) item = item.splitview`, its middle
            // decides before or after): nothing lands between its two tabs.
            try {
                const P: any = this;
                const pairs = typeof P._wvTabSplits === "function" ? P._wvTabSplits(win).filter((x: any) => x && x.right && !x.picker && !x.dock) : [];
                const idOf = (d: any) => d && d.kind === "tab" && d.el ? (d.el.getAttribute("data-id") || d.el.getAttribute("data-tab-id")) : null;
                for (const sp of pairs) {
                    const iL = dropEls.findIndex((d: any) => idOf(d) === sp.left);
                    const iR = dropEls.findIndex((d: any) => idOf(d) === sp.right);
                    if (iL < 0 || iR < 0 || Math.abs(iR - iL) !== 1) continue;
                    const a = dropEls[Math.min(iL, iR)], b = dropEls[Math.max(iL, iR)];
                    dropEls.splice(Math.min(iL, iR), 2, Object.assign({}, a, { right: b.right, mid: (a.left + b.right) / 2, wvPairEnd: b }));
                }
            } catch (eW) {}
            for (const e of elems) e.el.style.transition = "transform 0.12s ease";
            const draggedZone = zoneOf(draggedEl);
            const grabTab = typeof grab === "number" ? grab : dr.width / 2;
            win._wvDragGeom = {
                gapWidth, grab: pair ? grabTab + (dr.left - pair.left) : (typeof grab === "number" ? grab : gapWidth / 2), width: gapWidth,
                originLeft: pair ? pair.left : dr.left, originRight: pair ? pair.right : dr.right, elems, dropEls, draggedEl,
                partnerEl, selfWidth: dr.width,
                endSlot: Z._tabs.length, firstNonPinnedZIdx,
                draggedPinned: draggedMirror || draggedEl.classList.contains("wv-pinned-tab") || wvLibraryTabPinned(Z._tabs.find((t: any) => t && t.id === tabID)),
                draggedZone,
                rows: mirrorsOutside,
                mirrorsC: mirrorsOutside ? mirrorsC : null,
                // A strip tab dragged over the pinned row would vanish under the
                // strip's clip (overflow: hidden); _wvDragFloat carries it there.
                // Not a pair: it never goes among the pins (_wvComputeDrop).
                floatHost: (mirrorsOutside && draggedZone === "strip" && !partnerEl) ? mirrorsC.parentElement : null,
                stripLeft: tabsBox.getBoundingClientRect().left,
            };
            win._wvGapResult = null;
        } catch (e) { win._wvDragGeom = null; }
    }

    /** Firefox-faithful drop resolution (mirrors Firefox's `_getDropIndex` in
     *  drag-and-drop.js): use the CURSOR over the element it is hovering — before
     *  or after that element's MIDDLE — NOT the dragged tab's center (which
     *  drifts for a wide tab over a narrow chip). Chips (group labels) are
     *  first-class drop elements, so "after a group's chip" lands the tab at the
     *  group's FIRST position, inside it. Positions are read in the origin-closed
     *  (effective) layout the user actually sees. Returns
     *  { slot, joinGroupId, collapsedJoin, insertionX }. */
    _wvComputeDrop(win: any, clientX: number) {
        const g = win._wvDragGeom;
        if (!g) return null;
        // The origin slot closes in the dragged element's own row only.
        const eff = (d: any) => { const sh = (d.zone === g.draggedZone && d.left >= g.originRight - 1) ? g.gapWidth : 0; return { left: d.left - sh, right: d.right - sh, mid: d.mid - sh }; };
        // With the pins in a row of their own, the ROW under the cursor decides
        // the pin verdict (Firefox: a drop on #pinned-tabs-container pins, on
        // the scrolling box unpins): anywhere left of the scrolling strip pins.
        // The slot rule alone could never pin a tab at the LAST pinned place --
        // "after the last pin" and "before the first tab" are one slot, which
        // kept the dragged tab's state (MJT 2026-11-10: "It does not seem
        // possible to pin a tab at the last pinned position").
        const rows = !!g.rows;
        // A split's pair is never pinned by a drop (a tab leaves the pins while it
        // is in a split, tab-split.ts): no pin row, no slot among the pins.
        const pairDrag = !!g.partnerEl;
        const inPins = !pairDrag && rows && clientX < g.stripLeft;
        // A collapsed group's chip stands for the whole group: cursor over its
        // left half drops before it (outside), over its right half joins it.
        for (const d of g.dropEls) {
            if (inPins) break;   // a chip scrolled out of the strip lies under the pins
            if (d.kind !== "chip" || !d.collapsed) continue;
            const e = eff(d);
            if (clientX >= e.left && clientX <= e.right) {
                const slot = (d.firstZIdx != null ? d.firstZIdx : g.endSlot);
                if (clientX < e.mid) return { slot, joinGroupId: null, collapsedJoin: false, insertionX: d.left, insertionZone: d.zone, firstNonPinnedZIdx: g.firstNonPinnedZIdx, draggedPinned: !!g.draggedPinned, rows, inPins };
                return { slot, joinGroupId: d.groupId, collapsedJoin: true, insertionX: d.left, insertionZone: d.zone, firstNonPinnedZIdx: g.firstNonPinnedZIdx, draggedPinned: !!g.draggedPinned, rows, inPins };
            }
        }
        // Insertion index = number of element-middles left of the cursor.
        let insIdx = 0;
        for (const d of g.dropEls) { if (eff(d).mid < clientX) insIdx++; else break; }
        const prevEl = insIdx > 0 ? g.dropEls[insIdx - 1] : null;
        const nextEl = insIdx < g.dropEls.length ? g.dropEls[insIdx] : null;
        let slot;
        if (!nextEl) slot = g.endSlot;
        else if (nextEl.kind === "tab") slot = nextEl.zIdx;
        else slot = (nextEl.firstZIdx != null ? nextEl.firstZIdx : g.endSlot);   // before a chip → before its group
        if (pairDrag && slot < g.firstNonPinnedZIdx) slot = g.firstNonPinnedZIdx;
        // A slot inside the pinned region (< firstNonPinnedZIdx) is allowed
        // for an unpinned tab: it PINS on commit (Weavero's drop-to-pin; the
        // region's end rides along so the commit can tell). Firefox clamps
        // instead, but pinning by drop is a documented Weavero gesture.
        // Membership: inside group G iff the insertion sits between G's
        // chip-or-member and one of G's members ("after the chip, before
        // member 1" = first position in the group).
        let joinGroupId: any = null;
        if (nextEl && nextEl.kind === "tab" && nextEl.groupId) {
            if (prevEl && prevEl.groupId === nextEl.groupId) joinGroupId = nextEl.groupId;
        }
        let insertionX = nextEl ? nextEl.left : (g.dropEls.length ? g.dropEls[g.dropEls.length - 1].right : -1);
        // The landing gap opens in the row the insertion point is in.
        let insertionZone = nextEl ? nextEl.zone : (prevEl ? prevEl.zone : g.draggedZone);
        // A pair held back from the pins: its gap opens where it will land.
        if (pairDrag && nextEl && nextEl.kind === "tab" && nextEl.zIdx < slot) {
            const at = g.dropEls.find((d: any) => d.kind === "tab" && d.zIdx >= slot);
            if (at) { insertionX = at.left; insertionZone = at.zone; }
        }
        if (inPins) {
            // Past the last pin, still over the pinned row (or the arrow): the
            // end of the pins. Strip tabs scrolled out of view lie under the
            // pinned row too; never land among them.
            if (!nextEl || nextEl.zone !== "pins") {
                if (slot > g.firstNonPinnedZIdx) slot = g.firstNonPinnedZIdx;
                insertionX = g.stripLeft;    // after every pin: none slides
            }
            insertionZone = "pins";
            joinGroupId = null;
        }
        return { slot, joinGroupId, collapsedJoin: false, insertionX, insertionZone, firstNonPinnedZIdx: g.firstNonPinnedZIdx, draggedPinned: !!g.draggedPinned, rows, inPins };
    }

    /** dragover: lift the dragged tab to the cursor and slide the others to open
     *  the gap at the cursor (transforms only — NO reorder). Uses _wvComputeDrop
     *  for the Firefox-style slot/membership, stores it in _wvGapResult, and
     *  tints the target group's chip. */
    /** Re-measure the drag geometry after the dragged element changed WIDTH
     *  (the pin / unpin preview shrinks a tab to an icon or grows a mirror
     *  into a tab, in flow, so every neighbour moves natively). Transforms
     *  are cleared for the measurement; _wvOpenGap re-applies them in the
     *  same task, so nothing paints in between. The grab point is rescaled
     *  so the pointer stays over the same relative spot of the element. */
    _wvDragRecache(win: any) {
        try {
            const geom = win._wvDragGeom;
            if (!geom || !geom.draggedEl) return;
            const d = geom.draggedEl;
            const w0 = geom.gapWidth || 1;
            // NATURAL edges = the rect minus the element's CURRENT translate
            // (the computed matrix, which is the mid-transition value). The
            // earlier way -- clear the inline transforms and measure -- read
            // the neighbours MID-SLIDE back to 0 (they transition 120 ms), so
            // a pin right after the dragged pin's origin measured ~28px left
            // of originRight, counted as "before the origin", and never slid:
            // the chip and tabs then covered it by 23px while a pin was
            // dragged out (pinned-drag.spec.js settled overlap probe, dev.26).
            const nat = (el: any) => {
                const r = el.getBoundingClientRect();
                let tx = 0;
                try {
                    const m = win.getComputedStyle(el).transform;
                    if (m && m !== "none") { const p = String(m).match(/matrix\(([^)]+)\)/); if (p) tx = parseFloat(p[1].split(",")[4]) || 0; }
                } catch (er) {}
                return { left: r.left - tx, right: r.right - tx, width: r.width };
            };
            const dn = nat(d);
            if (geom.partnerEl) {
                // A split's pair: the block of the two (_wvDragCacheGeom), its grab
                // point kept where it was in it.
                const sp = wvPairSpan(win, d, geom.partnerEl, nat);
                const w = sp.right - sp.left;
                geom.originLeft = sp.left; geom.originRight = sp.right;
                geom.gapWidth = w; geom.width = w; geom.selfWidth = dn.width;
            }
            else {
                geom.originLeft = dn.left; geom.originRight = dn.right;
                geom.gapWidth = dn.width; geom.width = dn.width; geom.selfWidth = dn.width;
                geom.grab = (typeof geom.grab === "number" ? geom.grab : w0 / 2) * (dn.width / w0);
            }
            for (const e of geom.elems) { try { e.left = nat(e.el).left; } catch (er) {} }
            for (const de of geom.dropEls) {
                try { if (de.el) { const n = nat(de.el); de.left = n.left; de.right = n.right; de.mid = (n.left + n.right) / 2; } } catch (er) {}
            }
        } catch (e) {}
    }

    _wvOpenGap(win: any, clientX: number) {
        try {
            const geom = win._wvDragGeom;
            if (!geom) return;
            const doc = win.document;
            // The preview (tabs.ts dragover, same event, earlier listener)
            // may just have resized the dragged element: re-measure first.
            this._wvPinRowHold(geom);
            try {
                if (geom.draggedEl && Math.abs(geom.draggedEl.getBoundingClientRect().width - (geom.selfWidth || geom.gapWidth)) > 1) this._wvDragRecache(win);
            } catch (er) {}
            const res = this._wvComputeDrop(win, clientX);
            if (!res) return;
            win._wvGapResult = res;
            // Lift the dragged tab under the cursor (grab-anchored).
            if (geom.draggedEl) {
                const tx = Math.round((clientX - geom.grab) - geom.originLeft);
                const tf = "translateX(" + tx + "px)";
                // The lift goes through a custom property + an !important rule
                // ([data-wv-lifted] in _ensureTabGroupStyles), never the inline
                // transform: Zotero's tab bar runs a layout effect after EVERY
                // render that, while its dragIDRef is set, rewrites the dragged
                // tab's inline transform from its own (never updated, since its
                // dragover is blocked) mouse position -- the lifted tab snapped
                // back on each title update of a loading tab (MJT 2026-10-15).
                // An inline value cannot beat a stylesheet !important.
                // A split's pair: both tabs lifted by the same amount, side by side.
                for (const dEl of geom.partnerEl ? [geom.draggedEl, geom.partnerEl] : [geom.draggedEl]) {
                    if (dEl.style.getPropertyValue("--wv-lift") !== tf) dEl.style.setProperty("--wv-lift", tf);
                    if (!dEl.hasAttribute("data-wv-lifted")) dEl.setAttribute("data-wv-lifted", "1");
                }
                if (geom.floatHost) this._wvDragFloat(win, geom, tf);
                if (!win._wvTGFirstLift) {
                    win._wvTGFirstLift = Date.now();
                    this._wvTGDbg("first lift +" + (win._wvTGFirstLift - (win._wvTabGroupDragStartAt || 0)) + "ms tx=" + tx);
                }
                // Carry the target group's underline while a join is pending.
                try {
                    if (res.joinGroupId) {
                        const g = this._tabGroupsGet().find((x: any) => x.id === res.joinGroupId);
                        const hex = g ? this._tabGroupColorHex(g.color) : "";
                        geom.draggedEl.setAttribute("data-wv-drag-join", "1");
                        if (hex) geom.draggedEl.style.setProperty("--wv-group-color", hex);
                    } else {
                        geom.draggedEl.removeAttribute("data-wv-drag-join");
                        geom.draggedEl.style.removeProperty("--wv-group-color");
                    }
                } catch (er) {}
            }
            // Tint the target group's chip when releasing would join it.
            const wantChip = res.joinGroupId ? ("wv-tgchip-" + res.joinGroupId) : null;
            if (win._wvJoinTargetChip && win._wvJoinTargetChip !== wantChip) {
                const pc = doc.getElementById(win._wvJoinTargetChip);
                if (pc) pc.classList.remove("wv-tg-join-target");
                win._wvJoinTargetChip = null;
            }
            if (wantChip) {
                const chip = doc.getElementById(wantChip);
                if (chip) { chip.classList.add("wv-tg-join-target"); win._wvJoinTargetChip = wantChip; }
            }
            // Slide the others: close the origin slot; open the landing gap
            // unless we're merging into a COLLAPSED group (no in-line gap then).
            const openLanding = !res.collapsedJoin && res.insertionX >= 0;
            for (const e of geom.elems) {
                // An older Zotero's library tab is fixed at index 0 — never slide
                // it (the drop slot is clamped past it on commit, but the gap
                // preview would otherwise shove it right when the cursor goes far
                // left). A Zotero with its own windows slides it like any tab.
                try { if (!wvNativeWindows() && e.el && e.el.getAttribute && e.el.getAttribute("data-id") === "zotero-pane") continue; } catch (er) {}
                // Rows: the pinned row and the strip each close or open only
                // their own slot (one row, as before, when the pins are in the strip).
                let dx = 0;
                if (e.zone === geom.draggedZone && e.left >= geom.originRight - 1) dx -= geom.gapWidth;            // fill the origin slot
                if (openLanding && e.zone === res.insertionZone && e.left >= res.insertionX - 1) dx += geom.gapWidth;  // open the landing gap
                const tf = dx ? ("translateX(" + dx + "px)") : "";
                if (e.el.style.transform !== tf) e.el.style.transform = tf;
            }
            // A split pair's background (tab-split.ts pills) follows its tabs, the dragged
            // pair's too (Firefox drags its split-view wrapper with its background).
            try { const P: any = this; if (typeof P._wvTabSplitDragPills === "function") P._wvTabSplitDragPills(win); } catch (eP) {}
        } catch (e) {}
    }

    /** A pin dragged out of Zotero's pinned row grows into a tab (the unpin
     *  preview), in flow: the row widened and pushed the whole strip right
     *  under the cursor (a pin aimed just after a group's chip landed on the
     *  chip, pinned-drag.spec.js, 2026-11-10). The pins' container gives the
     *  growth back as a negative end margin, so the row keeps its width. */
    _wvPinRowHold(geom: any) {
        try {
            const mc = geom && geom.rows && geom.draggedZone === "pins" ? geom.mirrorsC : null;
            const d = geom && geom.draggedEl;
            if (!mc || !d || d._wvW0 == null) return;
            const delta = d.getBoundingClientRect().width - d._wvW0;
            const want = delta > 0.5 ? (-Math.round(delta)) + "px" : "";
            if (mc.style.marginInlineEnd !== want) mc.style.marginInlineEnd = want;
        } catch (e) {}
    }

    /** A strip tab dragged toward the pins when they sit in Zotero's pinned row
     *  (a Zotero with its own windows): the strip clips its content
     *  (overflow: hidden), so the lifted tab vanished as it left the strip.
     *  Once it reaches the strip's left edge, a fixed-position COPY carries the
     *  picture to the end of the drag (the pin preview, the stack and the
     *  group underline copied on every move) while the real tab, hidden, keeps
     *  its slot for the geometry. Firefox lifts its dragged tabs out of their
     *  containers for the same reason (drag-and-drop.mjs _updateTabStylesOnDrag). */
    _wvDragFloat(_win: any, geom: any, tf: string) {
        try {
            const d = geom.draggedEl;
            if (!d || !geom.floatHost) return;
            const r = d.getBoundingClientRect();
            let fl = geom.float;
            if (!fl) {
                if (r.left >= geom.stripLeft - 1) return;
                fl = d.cloneNode(true);
                fl.removeAttribute("data-id");
                fl.removeAttribute("draggable");
                fl.removeAttribute("id");
                geom.floatHost.appendChild(fl);
                geom.float = fl;
                d.setAttribute("data-wv-floated", "1");
            }
            const cls = d.className + " wv-drag-float";
            if (fl.className !== cls) fl.className = cls;
            for (const a of ["data-wv-pin-preview", "data-wv-stack", "data-wv-drag-join"]) {
                const v = d.getAttribute(a);
                if (v == null) { if (fl.hasAttribute(a)) fl.removeAttribute(a); }
                else if (fl.getAttribute(a) !== v) fl.setAttribute(a, v);
            }
            for (const p of ["--wv-group-color", "--wv-unpin-w"]) {
                const v = d.style.getPropertyValue(p);
                if (v) fl.style.setProperty(p, v); else fl.style.removeProperty(p);
            }
            fl.setAttribute("data-wv-lifted", "1");
            fl.style.setProperty("--wv-lift", tf);
            fl.style.left = Math.round(geom.originLeft) + "px";
            fl.style.top = Math.round(r.top) + "px";
            fl.style.width = Math.round(r.width) + "px";
            fl.style.height = Math.round(r.height) + "px";
        } catch (e) {}
    }

    /** Drop/cancel: remove all gap transforms and un-lift the dragged tab.
     *  Leaves _wvGapResult in place for the commit. */
    _wvClearGap(win: any) {
        try {
            const geom = win._wvDragGeom;
            if (geom) {
                try { if (geom.float) geom.float.remove(); } catch (er) {}
                try { if (geom.draggedEl) geom.draggedEl.removeAttribute("data-wv-floated"); } catch (er) {}
                try { if (geom.mirrorsC) geom.mirrorsC.style.marginInlineEnd = ""; } catch (er) {}
                try { if (geom.draggedEl) delete geom.draggedEl._wvW0; } catch (er) {}
                for (const e of geom.elems) { try { e.el.style.transform = ""; e.el.style.transition = ""; } catch (er) {} }
                for (const lifted of [geom.draggedEl, geom.partnerEl]) {
                    if (!lifted) continue;
                    try {
                        const s = lifted.style;
                        s.transform = ""; s.transition = ""; s.zIndex = ""; s.position = ""; s.pointerEvents = "";
                        lifted.removeAttribute("data-wv-drag-join");
                        lifted.removeAttribute("data-wv-lifted");
                        lifted.removeAttribute("data-wv-stack");
                        s.removeProperty("--wv-lift");
                        s.removeProperty("--wv-group-color");
                    } catch (er) {}
                }
            }
            win._wvDragGeom = null;
            try { const P: any = this; if (typeof P._wvTabSplitDragPills === "function") P._wvTabSplitDragPills(win, true); } catch (eP) {}
            if (win._wvJoinTargetChip) {
                const c = win.document.getElementById(win._wvJoinTargetChip);
                if (c) c.classList.remove("wv-tg-join-target");
                win._wvJoinTargetChip = null;
            }
        } catch (e) {}
    }

    /** Commit the previewed gap: move the dragged tab to the slot the gap showed
     *  and apply the previewed membership (join res.joinGroupId, or leave any
     *  group when dropped outside). Now that the drag is over nothing races the
     *  reorder. Zotero_Tabs.move() compensates for the removal internally
     *  (`if (newIndex > tabIndex) newIndex--`), so the insertion index is passed
     *  straight through (may be _tabs.length to append). */
    _wvCommitGapDrop(win: any, tabID: any) {
        try {
            const Z: any = win.Zotero_Tabs;
            const res = win._wvGapResult; win._wvGapResult = null;
            // Close the gap HERE, in the same task as the move: the dropped tab
            // was still lifted at its drop point and the neighbours still slid
            // (dragend leaves them so), and nothing paints between this clear
            // and the reorder below -- no snap-back to the original order.
            try { this._wvClearGap(win); } catch (eG) {}
            if (!Z || !Z._tabs || typeof Z.move !== "function" || !res) return;
            const di = Z._tabs.findIndex((t: any) => t && t.id === tabID);
            if (di < 0) return;
            let pin = "";
            let target = -1;
            const zp = wvZoteroPinsTabs();
            if (zp) {
                // Zotero pins any tab (b08cc35a50) and keeps each run apart: move()
                // clamps a pinned tab among the pins and any other tab after them,
                // and setPinned() puts the tab at the end of the pins / right after
                // them. So the pin verdict comes FIRST, then the move to the drop
                // boundary -- named by the tab dropped before (the array is still
                // the pre-drag one here), so it survives setPinned's own move.
                // Clamping the slot past the pins first (as below) sent every
                // reordered pin to the end of the pins.
                const t0 = Z._tabs[di];
                let beforeID: any = null;
                for (let i = Math.max(0, Math.min(res.slot, Z._tabs.length)); i < Z._tabs.length; i++) {
                    if (Z._tabs[i] && Z._tabs[i].id !== tabID) { beforeID = Z._tabs[i].id; break; }
                }
                const regionEnd = typeof res.firstNonPinnedZIdx === "number" ? res.firstNonPinnedZIdx : wvFirstMovableIndex(Z);
                const pinHere = res.rows ? !!res.inPins : res.slot < regionEnd;
                const unpinHere = res.rows ? !res.inPins : res.slot > regionEnd;
                try {
                    if (!t0.pinned && pinHere && !res.joinGroupId) { if ((this as any)._wvSetTabPinned(win, t0, true)) pin = "pin"; }
                    else if (t0.pinned && (res.joinGroupId || unpinHere)) { if ((this as any)._wvSetTabPinned(win, t0, false)) pin = "unpin"; }
                } catch (eP) { this._wvTGDbg("gapDrop zpin ERR=" + eP); }
                target = beforeID ? Z._tabs.findIndex((x: any) => x && x.id === beforeID) : Z._tabs.length;
                const now = Z._tabs.findIndex((x: any) => x && x.id === tabID);
                if (target >= 0 && target !== now && target !== now + 1) { try { Z.move(tabID, target); } catch (eM) {} }
            }
            else {
                target = Math.max(wvFirstMovableIndex(Z), Math.min(res.slot, Z._tabs.length));
                if (target !== di) Z.move(tabID, target);
            }
            // Membership straight from the previewed result (the gap already
            // showed it): join res.joinGroupId, else leave any current group.
            const t = Z._tabs.find((x: any) => x && x.id === tabID);
            if (t) {
                // STAMP-based current group (per-tab) so a DUPLICATE tab can join a
                // group that already contains its item via a twin.
                const gid = this._wvTabGroupStamp(t);
                const cur = gid ? this._tabGroupsGet().find((g: any) => g.id === gid && !(g as any).saved) : null;
                if (res.joinGroupId) {
                    if (!cur || cur.id !== res.joinGroupId) this._wvTabGroupStampJoin(t, res.joinGroupId);
                } else if (cur) {
                    this._wvTabGroupStampLeave(t, cur.id);
                }
                // PIN VERDICT from the previewed slot, never from the live index
                // (the gap drag leaves the tab array untouched until this commit,
                // so an index read at dragend is the pre-drag one: it pinned
                // nothing on an in-bar drop and UNPINNED the last pin on a drag
                // that ended without one, 2026-10-15). An unpinned tab dropped
                // inside the pinned region pins; a pin dropped past it unpins,
                // unless it joined a group (grouped pins stay pinned, first in
                // their group). Slot and region end share the pre-move numbering.
                if (!zp) try {
                    const regionEnd = typeof res.firstNonPinnedZIdx === "number" ? res.firstNonPinnedZIdx : 1;
                    const k = (this as any)._tabPinKey(t);
                    // A library tab on a Zotero with its own windows pins and
                    // unpins by the same drop rule (its flag rides in its data).
                    const libTab = !k && wvIsLibraryTabID(t.id) && !wvIsFixedLibraryTab(t.id);
                    // Pins in a row of their own: the row decides (_wvComputeDrop).
                    const pinHere = res.rows ? !!res.inPins : res.slot < regionEnd;
                    const unpinHere = res.rows ? !res.inPins : res.slot > regionEnd;
                    if (!res.draggedPinned && pinHere) {
                        if (k) { (this as any)._pinnedTabsAdd(k.libraryID, k.itemKey); pin = "pin"; }
                        else if (libTab) { (this as any)._wvSetLibraryTabPinnedFlag(t, true); pin = "pin"; }
                    }
                    else if (res.draggedPinned && !res.joinGroupId && unpinHere) {
                        if (k) { (this as any)._pinnedTabsRemove(k.libraryID, k.itemKey); pin = "unpin"; }
                        else if (libTab) { (this as any)._wvSetLibraryTabPinnedFlag(t, false); pin = "unpin"; }
                    }
                } catch (eP) { this._wvTGDbg("gapDrop pin ERR=" + eP); }
                // Mirrors (loose pins) are Weavero's own DOM: reorder them NOW,
                // from the moved tab array and the UPDATED pin set, instead of
                // waiting for React's commit of the real tabs and the observer
                // pass behind it (an async createRoot render) -- the pinned
                // icons would otherwise show the old order for a frame or two
                // after the gap closed. After the verdict on purpose: this
                // apply stabilizes, and a tab dropped into the pinned region
                // before its pin is recorded would be pushed back out.
                try { (this as any)._applyPinnedTabs(win); } catch (eA) {}
            }
            this._wvTabGroupStabilize(win);
            this._wvTabGroupApplyEverywhere();
            this._wvTGDbg("gapDrop: → idx " + target + " (from " + di + ") join=" + (res.joinGroupId || "-") + " pin=" + (pin || "-"));
        } catch (e) { this._wvTGDbg("gapDrop ERR=" + e); }
    }

    _wvMultiDragUnstow(win: any) {
        try {
            for (const el of win.document.querySelectorAll("#tab-bar-container .tab.wv-drag-stowed, #tab-bar-container .wv-pinned-mirror.wv-drag-stowed")) {
                el.classList.remove("wv-drag-stowed");
            }
        } catch (e) {}
    }

    /** Finish a multi-tab drag in the SOURCE window: re-cluster the other
     *  selected tabs right after the dragged tab (original order) and give
     *  them the dragged tab's group outcome (joined → all join; out → all
     *  leave). If the dragged tab left this window (cross-window drop), the
     *  target's drop handler owns the followers instead. */
    _wvMultiDragSettle(win: any, tabID: any, others: any[]) {
        try {
            this._wvMultiDragUnstow(win);
            const Z: any = win.Zotero_Tabs;
            if (!Z || !Z._tabs) return;
            const dragged = Z._tabs.find((t: any) => t && t.id === tabID);
            if (!dragged) return;                      // moved to another window
            // Zotero pins any tab (b08cc35a50) and moves a tab only within its run
            // (pins / the rest): followers take the dragged tab's pin state FIRST,
            // so the moves below can put them beside it.
            const zp = wvZoteroPinsTabs();
            if (zp) {
                for (const oid of others) {
                    const t = Z._tabs.find((x: any) => x && x.id === oid);
                    if (t && !!t.pinned !== !!dragged.pinned) { try { (this as any)._wvSetTabPinned(win, t, !!dragged.pinned); } catch (e) {} }
                }
            }
            let anchorID = tabID;
            for (const oid of others) {
                const t = Z._tabs.find((x: any) => x && x.id === oid);
                if (!t) continue;
                const anchorIdx = Z._tabs.findIndex((x: any) => x && x.id === anchorID);
                // Zotero_Tabs.move(id, n) inserts BEFORE the tab now at n and
                // decrements n itself when the tab moves right: anchorIdx + 1
                // lands the follower right after the anchor from EITHER side.
                // The old extra decrement for a follower starting left of the
                // anchor compensated twice -- a pin dragged out with a second
                // pin selected left the follower behind (2026-10-16).
                try { if (typeof Z.move === "function") Z.move(oid, anchorIdx + 1); } catch (e) {}
                anchorID = oid;
            }
            // The dragged tab's outcome (STAMP-based, per-tab) → followers inherit:
            // joined a group → all join (each stamped); left → all leave.
            const groups = this._tabGroupsGet();
            const draggedGid = this._wvTabGroupStamp(dragged);
            const g = draggedGid ? groups.find((x: any) => x.id === draggedGid && !(x as any).saved) : null;
            for (const oid of others) {
                const t = Z._tabs.find((x: any) => x && x.id === oid);
                if (!t) continue;
                if (g) this._wvTabGroupStampJoin(t, g.id);
                else { const fg = this._wvTabGroupStamp(t); if (fg) this._wvTabGroupStampLeave(t, fg); }
            }
            // The PIN outcome too: a two-tab drag into the pinned region pinned
            // only the dragged tab, the followers landed beside it unpinned
            // and the stabilizer pushed them out (MJT 2026-10-16). Followers
            // take the dragged tab's pin state (pinned → pin, unpinned → unpin).
            if (!zp) try {
                const dk = (this as any)._tabPinKey(dragged);
                const dragPinned = !!(dk && (this as any)._pinnedTabsHas(dk.libraryID, dk.itemKey)) || wvLibraryTabPinned(dragged);
                let changed = false;
                const seen: string[] = [];
                for (const oid of others) {
                    const t = Z._tabs.find((x: any) => x && x.id === oid);
                    const k = t && (this as any)._tabPinKey(t);
                    // A library tab (a Zotero with its own windows) follows by its flag.
                    if (!k && t && wvIsLibraryTabID(t.id) && !wvIsFixedLibraryTab(t.id)) {
                        const isLP = wvLibraryTabPinned(t);
                        seen.push(oid + ":lib-" + (isLP ? "pinned" : "loose"));
                        if (dragPinned !== isLP) { (this as any)._wvSetLibraryTabPinnedFlag(t, dragPinned); changed = true; }
                        continue;
                    }
                    if (!k) { seen.push(oid + ":nokey"); continue; }
                    const isP = (this as any)._pinnedTabsHas(k.libraryID, k.itemKey);
                    seen.push(oid + ":" + (isP ? "pinned" : "loose"));
                    if (dragPinned && !isP) { (this as any)._pinnedTabsAdd(k.libraryID, k.itemKey); changed = true; }
                    else if (!dragPinned && isP) { (this as any)._pinnedTabsRemove(k.libraryID, k.itemKey); changed = true; }
                }
                this._wvTGDbg("multiDragSettle pins: dragged=" + (dragPinned ? "pinned" : "loose") + " followers=" + seen.join(",") + " changed=" + changed);
                if (changed) (this as any)._applyPinnedTabs(win);
            } catch (eP) { this._wvTGDbg("multiDragSettle pin ERR=" + eP); }
            this._wvTabGroupStabilize(win);
            this._wvTabGroupApplyEverywhere();
            this._wvTGDbg("multiDragSettle: " + others.length + " follower(s)"
                + (g ? " joined '" + (g.name || g.id) + "'" : " ungrouped"));
        } catch (e) { this._wvTGDbg("multiDragSettle ERR=" + e); }
    }

    /** After a NATIVE tab drag settles (called from _wireTabBarDrag's dragend):
     *  join the group whose span the tab now sits inside, or leave its own
     *  group when dragged out of the span. Index-based, with the chip's
     *  midpoint disambiguating the "just before the first member" slot
     *  (left of the chip = outside, right = inside). */
    _wvTabGroupHandleNativeDragEnd(win: any, drag: any) {
        try {
            if (!this._getEnableTabGroups()) { this._wvTGDbg("membership: groups disabled"); return; }
            const Z_Tabs: any = win.Zotero_Tabs;
            if (!Z_Tabs || !Z_Tabs._tabs) return;
            const tab = Z_Tabs._tabs.find((t: any) => t && t.id === drag.tabID);
            if (!tab) { this._wvTGDbg("membership: tab gone (" + drag.tabID + ")"); return; }
            const key = (this as any)._tabPinKey(tab);
            if (!key) { this._wvTGDbg("membership: no item key"); return; }
            const groups = this._tabGroupsGet();
            if (!groups.length) { this._wvTGDbg("membership: no groups"); return; }
            const lastX = win._wvTabDropX;
            win._wvTabGroupRegions = null;            // clear the drag-time snapshot
            // Tear-off (dragged out of the window) leaves no in-bar position;
            // don't reconcile on a stale point — the target window owns it.
            if (typeof lastX !== "number") return;
            this._wvTGDbg("membership: tab=" + drag.tabID + " lastX=" + lastX);
            // MODEL rule (robust). The old geometric chip-region test compared
            // the release x against a layout that the mid-drag re-clustering had
            // already shifted, so the join silently missed and the group split.
            // Instead: the dragged tab JOINS a group iff it came to rest BETWEEN
            // two members of the SAME group — both its immediate neighbours in
            // the tab model belong to one group. Dropping at a group's edge (one
            // neighbour in it) or in open water leaves it ungrouped.
            // _wvTabGroupStabilize then heals any group the drag split by
            // passing the tab through it, preserving the dropped position
            // (membersOf() clusters in current model order).
            const di = Z_Tabs._tabs.findIndex((t: any) => t && t.id === drag.tabID);
            const groups2 = this._tabGroupsGet();
            // STAMP-based (per-tab): a neighbour / the dragged tab is "in" a group
            // by its own stamp, NOT its item key — so a DUPLICATE tab whose twin is
            // in a group is itself ungrouped until dropped in, and can be dropped in.
            const groupOfTab = (t: any) => {
                if (!t || wvIsFixedLibraryTab(t.id)) return null;
                const gid = this._wvTabGroupStamp(t);
                return gid ? groups2.find((x: any) => x.id === gid && !(x as any).saved) : null;
            };
            const prevG = di > 0 ? groupOfTab(Z_Tabs._tabs[di - 1]) : null;
            const nextG = (di >= 0 && di + 1 < Z_Tabs._tabs.length) ? groupOfTab(Z_Tabs._tabs[di + 1]) : null;
            const curGroup = groupOfTab(tab);
            const targetG = (prevG && nextG && prevG.id === nextG.id) ? prevG : null;
            this._wvTGDbg("membership(model): prev=" + (prevG && prevG.id) + " next=" + (nextG && nextG.id)
                + " cur=" + (curGroup && curGroup.id) + " → target=" + (targetG && targetG.id));
            if (targetG) {
                if (!curGroup || curGroup.id !== targetG.id) {
                    this._wvTabGroupStampJoin(tab, targetG.id);   // stamps THIS tab (duplicate-safe)
                    this._wvTGDbg("membership: JOIN '" + (targetG.name || targetG.id) + "' (between its members)");
                }
            } else if (curGroup) {
                // Left its group's interior. A sole-member group travels with its
                // only tab (don't dissolve it); otherwise the tab leaves.
                const openCount = this._wvTabGroupOpenCount(curGroup.id);
                if (openCount > 1) {
                    this._wvTabGroupStampLeave(tab, curGroup.id);
                    this._wvTGDbg("membership: LEAVE '" + (curGroup.name || curGroup.id) + "' (dropped outside its members)");
                }
            }
            this._wvTabGroupStabilize(win);
            this._wvTabGroupApplyEverywhere();
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupHandleNativeDragEnd err: " + e); }
    }

    /** Firefox-style "the whole group travels": while a group CHIP drag is
     *  active, hide the group's member tabs in the source strip so the drop
     *  ghost is the single visible copy (previously only the chip's drag
     *  image moved and the tabs sat frozen until the drop). Attribute-based
     *  (survives React re-renders); cleared on drop/dragend. */
    _wvGrpDragSetMembersHidden(win: any, groupID: any, on: boolean) {
        try {
            const doc = win && win.document;
            const Z = win && win.Zotero_Tabs;
            if (!doc || !Z) return;
            for (const t of Z._tabs) {
                if (this._wvTabGroupStamp(t) !== groupID) continue;
                const node = doc.querySelector('#tab-bar-container .tab[data-id="' + t.id + '"]');
                if (!node) continue;
                if (on) node.setAttribute("data-wv-grpdrag-hidden", "1");
                else node.removeAttribute("data-wv-grpdrag-hidden");
            }
        } catch (e) {}
    }

    // ---- Group operations over the two tab surfaces -------------------------
    // One algorithm each for the main window's bar and the reader window's deck
    // (WV_SURFACE_MAIN / WV_SURFACE_READER, the module-level models; survey
    // 2026-10-06 §4 main / reader twins, 2026-10-21); the six surface methods
    // below are wrappers. The cross-window send / arrival pair stays apart
    // (timing-sensitive; a later pass behind the restart protocol).

    /** Move a whole group (all its open member tabs, keeping their order) to
     *  the position pointed at by `clientX`. The target slot is the first
     *  NON-member tab whose midpoint lies right of x (members are excluded so
     *  the group's own tabs don't distort the target). Returns the slot used,
     *  or -1 when nothing applies. */
    _wvTabGroupMoveGroupToOn(win: any, groupID: any, clientX: number, s: WvTabSurface): number {
        try {
            const tabs = s.tabs(win);
            if (!tabs) return -1;
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g) return -1;
            const memberIDs: string[] = [];
            for (const t of tabs) if (s.groupable(t) && this._wvTabGroupStamp(t) === g.id) memberIDs.push(s.id(t));   // per-tab (duplicate-safe)
            if (!memberIDs.length) return -1;
            const memberSet = new Set(memberIDs);
            // Build the DESIRED final order outright (incremental anchor moves
            // are fragile against Z_Tabs.move's splice semantics -- they
            // reversed the members): non-members keep their relative order,
            // the member block inserts at the slot the pointer x points into.
            const nonMembers: string[] = tabs.map((t: any) => s.id(t)).filter((id: string) => id && !memberSet.has(id));
            let slot = nonMembers.length;                         // default: end
            for (const el of s.elements(win)) {
                if (memberSet.has(el.id)) continue;
                const r = el.rect();
                if (!r.width) continue;
                if (clientX < r.left + r.width / 2) {
                    const j = nonMembers.indexOf(el.id);
                    if (j >= 0) { slot = j; break; }
                }
            }
            slot = s.clampSlot(this, win, nonMembers, slot);
            s.reorder(this, win, [...nonMembers.slice(0, slot), ...memberIDs, ...nonMembers.slice(slot)]);
            this._wvTabGroupApplyEverywhere();
            return slot;
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupMoveGroupToOn(" + s.kind + ") err: " + e); return -1; }
    }

    /** Group the given tabs into a NEW group (next colour, no name), then open
     *  the name editor on its chip -- the one-click action behind the context
     *  menu's "Group Tabs" (MJT 2026-08-20: grouping was reachable only through
     *  Move Tabs, a move-elsewhere menu; grouping happens in place) and the
     *  reader deck's "New Group". Adding tabs to an EXISTING group stays in Move
     *  Tabs, deliberately: this always means "make a new group out of these".
     *  Zotero 9/10's fixed library tab is never grouped (on Zotero 11 a library
     *  tab groups like any tab, `wvIsFixedLibraryTab`). */
    _wvTabGroupNewFromTabsOn(win: any, tabIDs: any[], s: WvTabSurface) {
        try {
            if (!win || !s.tabs(win) || !tabIDs || !tabIDs.length) return;
            const tabs = tabIDs.map((id: any) => s.find(win, id)).filter((t: any) => t && s.groupable(t));
            if (!tabs.length) return;
            const groups = this._tabGroupsGet();
            const color = WV_GROUP_COLORS[groups.length % WV_GROUP_COLORS.length].id;
            const g = this._tabGroupCreate("", color);
            // StampJoin also lifts each tab out of any group it was in.
            for (const t of tabs) this._wvTabGroupStampJoin(t, g.id);
            s.afterNewGroup(this, win, tabs);
            this._wvTabGroupApplyEverywhere();
            this._wvTGDbg("group-create from menu (" + s.kind + "): " + tabs.length + " tab(s)");
            // Name it right away, exactly as the drag-to-group path does.
            win.setTimeout(() => {
                try {
                    const chip = win.document.getElementById("wv-tgchip-" + g.id);
                    if (chip) this._wvShowTabGroupEditor(win, g.id, chip);
                } catch (e) {}
            }, 150);
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupNewFromTabsOn(" + s.kind + ") err: " + e); }
    }

    /** Add the tab to a group AND move it adjacent to the group's last open
     *  member (one-time positioning, like _pinTabByCommand). When the group
     *  lives in ANOTHER window, the tab moves there instead -- a group never
     *  spans windows. */
    _wvTabGroupAddTabOn(win: any, tabID: any, groupID: any, desiredIndex: number | undefined, s: WvTabSurface) {
        try {
            const tab = s.find(win, tabID);
            if (!tab || !s.groupable(tab)) return;
            // An item key for the shadow; a library tab of a Zotero with its own
            // windows has none and joins by its stamp alone (MJT 2026-11-10).
            const key = this._wvTabGroupDeckKey(tab);
            if (!key && !(wvIsLibraryTabID(s.id(tab)) && !wvIsFixedLibraryTab(s.id(tab)))) return;
            // Firefox model for a SAVED (parked) group (tabbrowser.js
            // `addTabsToSavedGroup`): file the tab into the group's stored members
            // and CLOSE it -- the group stays parked. The tab returns only when the
            // whole group is reopened; we never reopen the group on add. A tab
            // with no item cannot be filed (the group reopens by item): it stays.
            const savedGrp = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (savedGrp && (savedGrp as any).saved) {
                if (!key) return;
                this._tabGroupAddKey(groupID, key);
                try { s.close(this, win, tabID); } catch (e) {}
                try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
                return;
            }
            const home = this._wvTabGroupHomeWin(groupID);
            if (home && home !== win) { s.send(this, win, tab, home, groupID); return; }
            // Stamp DIRECTLY (per-tab membership is authoritative; the item-key
            // shadow is the saved / restart fallback) -- the old claim-pass
            // reliance left the tab ungrouped whenever a duplicate copy of the
            // item existed or the home guard misfired.
            this._wvTabGroupSetStamp(tab, groupID);
            if (key) this._tabGroupAddKey(groupID, key);
            try { s.place(this, win, tab, groupID, desiredIndex); } catch (e) {}
            this._wvTabGroupApplyEverywhere();
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupAddTabOn(" + s.kind + ") err: " + e); }
    }

    _wvTabGroupMoveGroupTo(win: any, groupID: any, clientX: number) { return this._wvTabGroupMoveGroupToOn(win, groupID, clientX, WV_SURFACE_MAIN); }
    _wvTabGroupReaderMoveGroupTo(win: any, groupID: any, clientX: number) { return this._wvTabGroupMoveGroupToOn(win, groupID, clientX, WV_SURFACE_READER); }
    _wvGroupTabsIntoNewGroup(win: any, tabIDs: any[]) { this._wvTabGroupNewFromTabsOn(win, tabIDs, WV_SURFACE_MAIN); }
    _wvTabGroupNewFromDeckTabs(win: any, tabIds: any[]) { this._wvTabGroupNewFromTabsOn(win, tabIds, WV_SURFACE_READER); }
    _wvTabGroupAddTab(win: any, tabID: any, groupID: any, desiredIndex?: number) { this._wvTabGroupAddTabOn(win, tabID, groupID, desiredIndex, WV_SURFACE_MAIN); }
    _wvTabGroupAddDeckTab(win: any, tabId: any, groupID: any) { this._wvTabGroupAddTabOn(win, tabId, groupID, undefined, WV_SURFACE_READER); }


    /** The minimum allowed insertion slot for a group within `nonMembers`:
     *  after Zotero 9/10's fixed library tab AND after every pinned tab — groups can't sit
     *  before pinned tabs (Firefox rule; pins cluster at the left edge). */
    _wvTabGroupMinSlot(win: any, nonMembers: string[]) {
        // Past an older Zotero's fixed library tab (nonMembers[0]); from the far
        // left on a Zotero with its own windows, where a library tab is a tab.
        const start = wvNativeWindows() ? 0 : 1;
        let min = start;
        try {
            const Z_Tabs: any = win.Zotero_Tabs;
            for (let j = start; j < nonMembers.length; j++) {
                const t = Z_Tabs._tabs.find((x: any) => x && x.id === nonMembers[j]);
                const pinned = !!(t && (this as any)._wvTabIsPinned(win, t));
                // Only LOOSE pinned tabs form the leftmost boundary a moving group
                // can't cross. A GROUPED pinned tab (pinned-in-group is allowed)
                // travels with its own group, so it must NOT clamp another group's
                // move — that was blocking a group from being reordered before a
                // group containing a pinned member.
                if (pinned && !this._wvTabGroupStamp(t)) min = j + 1;
            }
        } catch (e) {}
        return min;
    }

    /** Snap an insertion slot OUT of any other group's interior — a group
     *  (or its drop ghost) must never land between another group's members.
     *  `nonMembers` are tab ids; a slot strictly inside another group's run
     *  is pushed forward to the end of that run. */
    _wvTabGroupSlotSnap(win: any, nonMembers: string[], slot: number) {
        try {
            const Z_Tabs: any = win.Zotero_Tabs;
            const groupOf = (id: string) => {
                const t = Z_Tabs._tabs.find((x: any) => x && x.id === id);
                return t ? (this._wvTabGroupStamp(t) || null) : null;
            };
            if (slot <= 0 || slot >= nonMembers.length) return slot;
            const before = groupOf(nonMembers[slot - 1]);
            const after = groupOf(nonMembers[slot]);
            if (before && before === after) {
                // Inside another group's run → push to the end of that run.
                let s = slot;
                while (s < nonMembers.length && groupOf(nonMembers[s]) === before) s++;
                return s;
            }
            return slot;
        } catch (e) { return slot; }
    }

    /** Re-cluster any group whose open members are no longer contiguous (tab
     *  drags can split a group around a collapsed block). One-shot, called
     *  after membership-changing operations — NOT from the observer (forced
     *  positions there would fight user drags). */
    _wvTabGroupStabilize(win: any) {
        try {
            const Z_Tabs: any = win.Zotero_Tabs;
            if (!Z_Tabs || !Z_Tabs._tabs || typeof Z_Tabs.move !== "function") return;
            // Per-tab, LIVE groups only: a stale stamp is not a group to keep
            // contiguous, and the tab it rides on is a loose pin like any other.
            const liveIds = this._wvTabGroupLiveIds();
            const groupAt = (t: any) => this._wvTabGroupLiveStamp(t, liveIds);
            // DESIGNATED pins only (one per pinned item) — item-key matching
            // counted every duplicate copy as pinned, so a stray copy could
            // legally sit inside the pinned cluster ("another tab between 2
            // pinned tabs", 2026-07-04). Fallback to key-matching only before
            // the first _applyPinnedTabs publish.
            const isPinned = (t: any) => (this as any)._wvTabIsPinned(win, t);
            const isLoosePinned = (t: any) => isPinned(t) && !groupAt(t);
            // CANONICAL tab order (this function is the single source of truth,
            // called on the common _applyTabGroups path so no operation can leave
            // a violating order), from `start`:
            //   0. an older Zotero's library tab (index 0, untouched, before start)
            //   1. LOOSE pinned tabs (pinned + ungrouped) — the leftmost pinned
            //      cluster (a pin done anywhere else drifts here), in their own
            //      order -- a pinned library tab of a Zotero with its own windows
            //      among them like any pin. (1.0.3-dev.1 to dev.7 put pinned
            //      library tabs first, which undid every reorder of the pins:
            //      MJT 2026-11-10, "I cannot reorder pinned tabs". Pin Tab on a
            //      library tab still puts it first, tabs.ts _wvSetLibraryTabPinned.)
            //   2. the rest in place: each group as ONE contiguous run with its
            //      PINNED members first; loose unpinned tabs where they are --
            //      an unpinned library tab of a Zotero with its own windows too
            // From the first tab that can move: library tabs Zotero itself holds
            // pinned (wvZoteroPinsLibraryTabs) keep the start of the bar, and
            // move() refuses both them and any slot before them -- counting them
            // made every pass "differ" (two refused moves per pass, Zotero main
            // 49b48f5d0 with 1.0.3, 2026-11-10).
            const start = Math.max(wvFirstDocTab(Z_Tabs._tabs), wvFirstMovableIndex(Z_Tabs));
            const emitted = new Set<string>();
            const desired: string[] = [];
            for (let i = start; i < Z_Tabs._tabs.length; i++) {
                const t = Z_Tabs._tabs[i];
                if (!t || emitted.has(t.id)) continue;
                if (isLoosePinned(t)) { desired.push(t.id); emitted.add(t.id); }
            }
            const membersOf = (gid: string) => {
                const pinned: string[] = [], unpinned: string[] = [];
                for (let i = start; i < Z_Tabs._tabs.length; i++) {
                    const t = Z_Tabs._tabs[i];
                    if (groupAt(t) === gid) (isPinned(t) ? pinned : unpinned).push(t.id);
                }
                return pinned.concat(unpinned);
            };
            for (let i = start; i < Z_Tabs._tabs.length; i++) {
                const t = Z_Tabs._tabs[i];
                if (!t || emitted.has(t.id)) continue;
                const gid = groupAt(t);
                if (gid) { for (const id of membersOf(gid)) { if (!emitted.has(id)) { desired.push(id); emitted.add(id); } } }
                else { desired.push(t.id); emitted.add(t.id); }
            }
            // Only reorder if the current order already differs — keeps this a
            // cheap O(n) no-op on the frequent _applyTabGroups path. Indices from
            // `start`: until 1.0.2 a fixed +1 assumed the library tab at 0, so on a
            // Zotero with its own windows with My Library moved every pass "differed"
            // and re-moved every tab in place, a redraw loop only the breaker below
            // stopped (24 moves in 3 s, MJT's window 2026-11-10).
            let differs = false;
            for (let i = 0; i < desired.length; i++) {
                if (!Z_Tabs._tabs[start + i] || Z_Tabs._tabs[start + i].id !== desired[i]) { differs = true; break; }
            }
            if (!differs) return;
            // CIRCUIT BREAKER. Every move here re-renders the tab bar, the
            // tab-bar MutationObserver re-runs the apply chain, and the chain
            // ends in this stabilizer again: an order Zotero's move() cannot
            // realize (or one something else keeps undoing) turns that into
            // an endless reorder cycle -- the UI froze that way on 2026-07-03
            // (mirror sync) and MJT hit a freeze while reordering pinned tabs
            // on 2026-10-15. More than 8 reorder passes within a second is
            // never a user's doing: back off for 3 s and log both orders,
            // so the next such loop is a log line instead of a force-quit.
            const now = Date.now();
            const b: any = win._wvStabilizeBurst || (win._wvStabilizeBurst = { t0: now, n: 0, tripped: 0 });
            if (b.tripped) {
                if (now - b.tripped < 3000) return;
                b.tripped = 0; b.t0 = now; b.n = 0;
            }
            if (now - b.t0 > 1000) { b.t0 = now; b.n = 0; }
            b.n++;
            if (b.n > 8) {
                b.tripped = now;
                const cur = Z_Tabs._tabs.map((t: any) => t && t.id).join(",");
                Zotero.debug("[Weavero] _wvTabGroupStabilize BURST: " + b.n + " reorder passes in 1 s, backing off 3 s. desired=" + desired.join(",") + " current=" + cur);
                try { (this as any)._wvTrace("stabilize burst: desired=" + desired.join(",") + " current=" + cur); } catch (e) {}
                return;
            }
            this._wvTGDbg("stabilize: reordering (loose-pin left / group contiguity / pin-first)");
            for (let i = 0; i < desired.length; i++) {
                const cur = Z_Tabs._tabs.findIndex((t: any) => t && t.id === desired[i]);
                if (cur >= 0 && cur !== start + i) { try { Z_Tabs.move(desired[i], start + i); } catch (e) {} }
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupStabilize err: " + e); }
    }

    /** Live preview during a chip drag: physically move the group under the
     *  pointer, like native tab dragging — but only when the computed slot
     *  actually changes, so dragover's event rate doesn't thrash React. */
    _wvTabGroupLiveMoveGroup(win: any, groupID: any, clientX: number) {
        try {
            const last = win._wvGroupDragSlot;
            // Cheap probe: recompute the slot the pointer is over without
            // moving anything, then bail when unchanged.
            const Z_Tabs: any = win.Zotero_Tabs;
            const doc = win.document;
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!Z_Tabs || !g) return;
            const memberSet = new Set<string>();
            for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                const t = Z_Tabs._tabs[i];
                if (this._wvTabGroupStamp(t) === g.id) memberSet.add(t.id);   // per-tab
            }
            const nonMembers: string[] = Z_Tabs._tabs
                .map((t: any) => t && t.id)
                .filter((id: any) => id && !memberSet.has(id));
            let slot = nonMembers.length;
            for (const node of doc.querySelectorAll("#tab-bar-container .tab[data-id]")) {
                const id = node.getAttribute("data-id");
                if (memberSet.has(id)) continue;
                const r = node.getBoundingClientRect();
                if (clientX < r.left + r.width / 2) {
                    const j = nonMembers.indexOf(id);
                    if (j >= 0) { slot = j; break; }
                }
            }
            slot = Math.max(this._wvTabGroupMinSlot(win, nonMembers), slot);
            slot = this._wvTabGroupSlotSnap(win, nonMembers, slot);
            if (slot === last) return;
            win._wvGroupDragSlot = slot;
            this._wvTabGroupMoveGroupTo(win, groupID, clientX);
        } catch (e) {}
    }

    // ---- Reader-window groups -------------------------------------------------

    /** Item key for a reader-window deck tab. */
    _wvTabGroupDeckKey(tab: any) {
        try {
            if (!tab) return null;
            // A reader-window `_wvWT` tab carries `.itemID`; a MAIN Zotero tab
            // carries `.data.itemID`. Handle both — using only `.itemID` made
            // every key lookup return null for main tabs, so the claim pass never
            // stamped them (migrated/drag-created groups silently vanished).
            const itemID = (tab.itemID != null) ? tab.itemID : (tab.data && tab.data.itemID);
            if (itemID == null) return null;
            const it = wvTabItemRef(itemID);   // as _tabPinKey (tabs.ts)
            return it ? { libraryID: it.libraryID, itemKey: it.key } : null;
        } catch (e) { return null; }
    }

    /** Collect the {libraryID,itemKey} of every currently-open tab (across all
     *  main + reader windows) stamped with `groupID`, one entry a TAB: two tabs
     *  of one document are two members, and this list is all that is left of
     *  them once they are closed. Used to refresh a group's persistent member snapshot at save/park time so a
     *  parked group remembers how many tabs it holds — the count shown in the
     *  tabs-menu Sessions/Groups list. `g.members` alone can be stale. */
    _wvTabGroupLiveMemberKeys(groupID: any) {
        const keys: any[] = [];
        try {
            this._wvTabGroupForEachOpenTab((t: any) => {
                if (this._wvTabGroupStamp(t) !== groupID) return;
                const k = this._wvTabGroupDeckKey(t);
                if (!k || k.libraryID == null || !k.itemKey) return;
                keys.push({ libraryID: k.libraryID, itemKey: k.itemKey });
            });
        } catch (e) {}
        return keys;
    }

    // ---- Per-tab membership (Firefox-style) --------------------------------
    // A tab's group is stamped ON THE TAB, not derived from its item key, so
    // duplicate tabs of the same item are independent members (fixes the
    // group spanning windows / partial-move mess). Main-window tabs carry the
    // stamp in `data.wvGroupId` (Zotero's session round-trips `tab.data`, so it
    // survives restart — the analogue of Firefox's per-tab `tabGroupId`);
    // reader-window (`_wvWT`) tabs carry it as `wvGroupId` (Weavero restores
    // those itself). Legacy item-key membership (`g.members`) is kept as the
    // fallback + the saved-group snapshot during migration.

    /** Read a tab's group-id stamp (main: `data.wvGroupId`; reader: `wvGroupId`). */
    _wvTabGroupStamp(tab: any): any {
        if (!tab) return null;
        return tab.data ? (tab.data.wvGroupId || null) : (tab.wvGroupId || null);
    }

    /** Ids of the LIVE groups (existing, not parked). */
    _wvTabGroupLiveIds(): Set<string> {
        const s = new Set<string>();
        try { for (const g of this._tabGroupsGet()) { if (g && g.id && !(g as any).saved) s.add(g.id); } } catch (e) {}
        return s;
    }

    /** The tab's stamp when it names a LIVE group, else null. A stamp outlives
     *  its group (deleted or parked while the tab stayed open; fixture
     *  restores): the canonical order and the loose-pin test must not read it
     *  as "grouped" -- MJT's PDF pin was drawn beside the pin cluster instead
     *  of in it, as a member of a group that no longer existed (2026-10-15). */
    _wvTabGroupLiveStamp(tab: any, liveIds?: Set<string>): any {
        const s = this._wvTabGroupStamp(tab);
        if (!s) return null;
        return (liveIds || this._wvTabGroupLiveIds()).has(s) ? s : null;
    }

    /** Is `groupID` a group whose tabs are in windows this start could not open (windows.json not read:
     *  tabs.ts _wvWindowStoreRead)? It waits for them: a document of it opened meanwhile does not join it,
     *  or the group would be cut down to that one tab, and deleted when it closes. Those groups are listed
     *  at the first draw after the start; one made later in the run is as any other. */
    _wvTabGroupNotBack(groupID: string): boolean {
        const h = this as unknown as WvWindowStoreHold;
        if (h._wvWindowStoreReading) return true;
        if (!h._wvWindowStoreUnread) return false;
        if (!h._wvWindowStoreUnreadGroups) {
            h._wvWindowStoreUnreadGroups = new Set([...this._wvTabGroupLiveIds()].filter((id) => !this._wvTabGroupHomeWin(id)));
        }
        return h._wvWindowStoreUnreadGroups.has(groupID);
    }

    /** Set/clear a tab's group-id stamp. Pass null/"" to clear. */
    _wvTabGroupSetStamp(tab: any, groupID: any) {
        if (!tab) return;
        // Diagnostic (2026-09-16): a kept-out tab must not be stamped by any
        // automatic path; record who does it (drag/menu joins clear the flag
        // first, so they never trip this).
        if (groupID && (tab as any)._wvGroupExcluded) {
            try {
                const st = String(new Error().stack || "").split(String.fromCharCode(10)).slice(1, 5)
                    .map((l: string) => String(l).split("@")[0].slice(0, 50)).join(" < ");
                (this as any)._wvTrace && (this as any)._wvTrace("stamp on KEPT-OUT tab item " + (tab.itemID != null ? tab.itemID : (tab.data && tab.data.itemID)) + " -> " + String(groupID).slice(-6) + " via " + st);
            } catch (e) {}
        }
        // An explicit CLEAR is user intent (ungroup / remove from group): drop
        // this item from the boot stamp map so the restore-window re-stamper
        // can't undo the user's action.
        if (!groupID) {
            try {
                const bm: Map<any, any> = (this as any)._wvBootStampMap;
                const iid = tab.data && tab.data.itemID;
                if (bm && iid != null) bm.delete(iid);
            } catch (e) {}
        }
        // A library tab Zotero itself holds pinned leaves the pins to join a
        // group, as in Firefox (tabgroup.mjs addTabs: "if (tab.pinned) unpinTab";
        // MJT 2026-11-10: "Same as Firefox"): Zotero's pinned tab can't move, so
        // it could never sit in the group's run. Every join path stamps here.
        // Since zotero b08cc35a50 Zotero pins any tab: the same for every tab.
        if (groupID && wvZoteroPinsTabs() && tab.pinned === true && tab.id) {
            try { (this as any)._wvSetTabPinned(null, tab, false); } catch (e) {}
        }
        if (tab.data) {
            if (groupID) tab.data.wvGroupId = groupID; else { try { delete tab.data.wvGroupId; } catch (e) { tab.data.wvGroupId = undefined; } }
        } else {
            if (groupID) tab.wvGroupId = groupID; else { try { delete tab.wvGroupId; } catch (e) { tab.wvGroupId = undefined; } }
        }
    }

    /** Per-tab JOIN for the DRAG paths: stamp THIS specific tab into the group
     *  (+ keep the item-key shadow as the restart fallback). Unlike a bare
     *  `_tabGroupAddKey`, this stamps the actual tab — so a DUPLICATE tab of an
     *  item already in the group joins as its own member (the menu path's
     *  `_wvTabGroupAddTab` does the same). Clears any stale "kept-out" flag. */
    _wvTabGroupStampJoin(tab: any, groupID: any) {
        if (!tab || !groupID) return;
        try { delete (tab as any)._wvGroupExcluded; } catch (e) { (tab as any)._wvGroupExcluded = false; }
        this._wvTabGroupSetStamp(tab, groupID);
        const k = this._wvTabGroupDeckKey(tab);
        if (k) this._tabGroupAddKey(groupID, k);
    }

    /** Per-tab LEAVE for the DRAG paths: clear THIS tab's stamp only. Drop the
     *  item-key from the shadow ONLY when no OTHER open tab is still stamped
     *  with this group for the same item — a twin must keep the shadow (and the
     *  claim pass's first-come-per-item then keeps this now-unstamped tab out).
     *  Without the twin guard, `_tabGroupRemoveKey` would wipe the twin too. */
    _wvTabGroupStampLeave(tab: any, groupID: any) {
        if (!tab) return;
        this._wvTabGroupSetStamp(tab, null);
        const k = this._wvTabGroupDeckKey(tab);
        if (!k) return;
        let twin = false;
        this._wvTabGroupForEachOpenTab((t2) => {
            if (twin || t2 === tab) return;
            if (this._wvTabGroupStamp(t2) !== groupID) return;
            const kk = this._wvTabGroupDeckKey(t2);
            if (kk && kk.libraryID === k.libraryID && kk.itemKey === k.itemKey) twin = true;
        });
        if (twin) return;
        const groups = this._tabGroupsGet();
        for (const g of groups) {
            if ((g as any).saved) continue;   // parked snapshots are frozen (live-tab lifecycle only)
            g.members = (g.members || []).filter((m: any) => !(m.libraryID === k.libraryID && m.itemKey === k.itemKey));
        }
        this._tabGroupsSet(groups);
    }

    /** Called from a reader window's `unload`: PARK (mark `saved`) every group
     *  whose only stamped members live in THIS closing window — so a mid-session
     *  reader-window close persists the group (it shows in the saved-groups list,
     *  reopenable) instead of being deleted by the next main-window apply. No-op
     *  at quit (`_wvQuitting`), where the window is restored next launch and the
     *  group must stay live (auto-restored with its tabs). A group with a stamped
     *  tab in any OTHER window is left untouched (it still lives there). */
    _wvTabGroupParkClosingWindowGroups(win: any): string[] {
        const parked: string[] = [];
        try {
            // Check the instance flag AND the reload-surviving namespace flag —
            // an unload closure wired before a plugin reload calls into the OLD
            // instance, whose `_wvQuitting` never flips (run 4 parked a group
            // during quit teardown this way).
            if ((this as any)._wvQuitting) return parked;
            if ((Zotero as any).Weavero && (Zotero as any).Weavero._quitting) return parked;
            if (!this._getEnableTabGroups || !this._getEnableTabGroups()) return parked;
            const st = win && win._wvWT;
            if (!st || !st.tabs || !st.tabs.length) return parked;
            // Distinct live (non-saved) group ids stamped on this window's tabs.
            const ids = new Set<string>();
            for (const t of st.tabs) {
                const gid = this._wvTabGroupStamp(t);
                if (gid) ids.add(gid);
            }
            if (!ids.size) return parked;
            // Which of those groups still have a stamped tab in ANOTHER window?
            const elsewhere = new Set<string>();
            this._wvTabGroupForEachOpenTab((t, w) => {
                if (w === win) return;
                const gid = this._wvTabGroupStamp(t);
                if (gid && ids.has(gid)) elsewhere.add(gid);
            });
            const groups = this._tabGroupsGet();
            let dirty = false;
            for (const g of groups) {
                // Mid-move (reopening set) → the move's own recovery handles a
                // transient window closing; parking here would mark the group
                // saved while its reopen is still in flight.
                if (this._wvReopeningGroups().has(g.id)) continue;
                if (ids.has(g.id) && !elsewhere.has(g.id) && !(g as any).saved) {
                    // Snapshot members from THIS closing window's stamped tabs so
                    // the parked group keeps its tab count for the menu list, and
                    // each of two tabs of one document (_wvTabGroupLiveMemberKeys).
                    try {
                        const keys: any[] = [];
                        for (const t of st.tabs) {
                            if (this._wvTabGroupStamp(t) !== g.id) continue;
                            const k = this._wvTabGroupDeckKey(t);
                            if (!k || k.libraryID == null || !k.itemKey) continue;
                            keys.push({ libraryID: k.libraryID, itemKey: k.itemKey });
                        }
                        if (keys.length) g.members = keys;
                    } catch (e) {}
                    (g as any).saved = true;   // park → persists + skipped by the delete gate
                    dirty = true;
                    parked.push(g.id);
                }
            }
            if (dirty) this._tabGroupsSet(groups);
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupParkClosingWindowGroups err: " + e); }
        return parked;
    }

    /** Iterate every open tab in every window (main bars + reader strips),
     *  calling fn(tab, win). The single place that knows both tab universes, so
     *  stamp scans don't have to special-case them everywhere. */
    _wvTabGroupForEachOpenTab(fn: (tab: any, win: any) => void) {
        try {
            for (const w of Zotero.getMainWindows()) {
                const Z: any = (w as any).Zotero_Tabs;
                const tabs = (Z && Z._tabs) || [];
                for (let i = wvFirstDocTab(tabs); i < tabs.length; i++) { try { fn(tabs[i], w); } catch (e) {} }
            }
        } catch (e) {}
        try {
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                const st = w && w._wvWT;
                for (const t of (st && st.tabs) || []) { try { fn(t, w); } catch (e) {} }
            }
        } catch (e) {}
    }

    /** True if ANY open tab (any window) is stamped with this group — the
     *  stamp-based "is this group still alive" test (replaces the item-key
     *  globalOpen check). */
    _wvTabGroupOpenAnywhere(groupID: any): boolean {
        let found = this._wvWTComingGroup(groupID);   // in a reader window that still loads
        this._wvTabGroupForEachOpenTab((t) => { if (!found && this._wvTabGroupStamp(t) === groupID) found = true; });
        return found;
    }


    /** The user closed a tab of group `id` in a reader window (Zotero 10; reader.ts _wvWTCloseTab): the group goes with its last
     *  one, as in a main window. Asked at the close itself, not read from a group that looks empty: a moved tab, a window that
     *  closes (its groups are kept as saved) and a start's tabs that are not back yet never come here. */
    _wvTabGroupLastTabClosed(id: string | null) {
        if (!id || this._wvTabGroupRestoreGuard || this._wvReopeningGroups().has(id) || this._wvTabGroupOpenAnywhere(id)) return;
        const groups = this._tabGroupsGet(), left = groups.filter((g: { id: string; saved?: boolean }) => g.id !== id || g.saved);
        if (left.length !== groups.length) this._tabGroupsSet(left);
    }

    _wvTabGroupIsReaderWin(win: any) {
        try { return wvWinType(win) === "zotero:reader"; } catch (e) { return false; }
    }

    /** Group pass for a READER window's strip — called at the end of
     *  _wvWTRenderStrip (Weavero owns that renderer, so chips are rebuilt on
     *  every render; no observer needed). Same visuals as the main window:
     *  chip before the first member, colored underline, collapse hides
     *  members except the active tab. */
    _applyTabGroupsReader(win: any) {
        try {
            const doc = win.document;
            const tabsBox = doc.querySelector(".wv-window-tabstrip .wv-window-tabs");
            const st = win._wvWT;
            if (!tabsBox || !st) return;
            for (const c of tabsBox.querySelectorAll(":scope > .wv-tab-group-chip")) c.remove();
            const stripClasses = () => {
                for (const el of tabsBox.querySelectorAll(".wv-window-tab.wv-grouped-tab")) {
                    el.classList.remove("wv-grouped-tab", "wv-group-hidden", "wv-group-first");
                    el.removeAttribute("data-wv-group");
                    el.style.removeProperty("--wv-group-color");
                }
            };
            if (!this._getEnableTabGroups()) { stripClasses(); return; }
            this._ensureTabGroupStyles(doc);
            // Multi-select: wire (container persists across renders) + re-sync
            // the highlight classes (tab elements are rebuilt every render).
            // BEFORE the zero-groups return — selection must work to CREATE
            // the first group.
            try { this._wvWireTabMultiSelReader(win); } catch (e) {}
            try { this._wvWTMultiSelSync(win); } catch (e) {}
            this._wvWireTabGroupReaderDnD(win);
            try { this._wvWireTabGroupWindowDnD(win, true); } catch (e) {}
            const groups = this._tabGroupsGet();
            stripClasses();
            if (!groups.length) return;
            const elById = new Map<string, any>();
            for (const el of tabsBox.querySelectorAll(":scope > .wv-window-tab")) {
                elById.set(el.getAttribute("data-wv-tab-id"), el);
            }
            // Claim pass (see _applyTabGroups): stamp unstamped strip tabs from a
            // live group's item-key shadow, first-come per item, single-window-
            // guarded. Covers reader add paths that only wrote the shadow + restamps
            // tabs re-mounted on restart.
            {
                const claimedByGroup = new Map<string, Set<string>>();
                for (const tab of st.tabs) {
                    const s = this._wvTabGroupStamp(tab); if (!s) continue;
                    const k = this._wvTabGroupDeckKey(tab); if (!k) continue;
                    let set = claimedByGroup.get(s); if (!set) { set = new Set(); claimedByGroup.set(s, set); }
                    set.add(k.libraryID + ":" + k.itemKey);
                }
                for (const tab of st.tabs) {
                    if (this._wvTabGroupStamp(tab) || (tab as any)._wvGroupExcluded) continue;
                    const k = this._wvTabGroupDeckKey(tab); if (!k) continue;
                    const kk = k.libraryID + ":" + k.itemKey;
                    const g = groups.find((x: any) => !(x as any).saved
                        && (x.members || []).some((m: any) => m.libraryID === k.libraryID && m.itemKey === k.itemKey));
                    if (!g) continue;
                    const home = this._wvTabGroupHomeWin(g.id);
                    if (home && home !== win) continue;
                    // Homeless + mid-migrate → not claimable (see the main-bar
                    // claim pass twin: the close→mount gap must not grab loose
                    // duplicate copies in other windows).
                    if (!home && (this._wvReopeningGroups().has(g.id) || this._wvTabGroupNotBack(g.id))) continue;
                    let set = claimedByGroup.get(g.id); if (!set) { set = new Set(); claimedByGroup.set(g.id, set); }
                    if (set.has(kk)) continue;
                    this._wvTabGroupSetStamp(tab, g.id); set.add(kk);
                }
            }
            const readerGroups = this._tabGroupsGet();
            for (const g of readerGroups) {
                if ((g as any).saved) continue;   // parked group: no chip in the reader strip (decoupled from open tabs)
                const members: any[] = [];
                for (const tab of st.tabs) {
                    if ((tab as any)._wvGroupExcluded) continue;   // a separate copy kept OUT of the group
                    if (this._wvTabGroupStamp(tab) === g.id) members.push(tab);
                }
                if (!members.length) continue;
                const hex = this._tabGroupColorHex(g.color);
                for (let i = 0; i < members.length; i++) {
                    const el = elById.get(String(members[i].id));
                    if (!el) continue;
                    el.classList.add("wv-grouped-tab");
                    if (i === 0) el.classList.add("wv-group-first");
                    el.style.setProperty("--wv-group-color", hex);
                    el.setAttribute("data-wv-group", g.id);
                    if (g.collapsed && members[i].id !== st.activeId) el.classList.add("wv-group-hidden");
                }
                const firstEl = elById.get(String(members[0].id));
                if (firstEl) {
                    // Chips are rebuilt each render, so always create fresh
                    // (handlers come from the live instance via live()).
                    const chip = this._wvTabGroupChipCreate(win, g.id);
                    this._wvTabGroupChipSync(win, chip, g, members.length);
                    tabsBox.insertBefore(chip, firstEl);
                }
            }
        } catch (e) { Zotero.debug("[Weavero] _applyTabGroupsReader err: " + e); }
    }

    /** Reader-strip membership pass after a same-strip reorder drop: join the
     *  group whose deck-span the tab landed in, or leave its own. Mirrors
     *  _wvTabGroupHandleNativeDragEnd over `st.tabs`. */
    _wvTabGroupHandleReaderReorder(win: any, tabId: any, clientX: any) {
        try {
            if (!this._getEnableTabGroups()) return;
            const st = win._wvWT;
            if (!st || !st.tabs) return;
            const tab = st.tabs.find((t: any) => t.id === tabId);
            if (!tab) return;
            const key = this._wvTabGroupDeckKey(tab);
            if (!key) return;
            const groups = this._tabGroupsGet();
            if (!groups.length) return;
            // Same GEOMETRIC rule as the main window: join the group whose
            // pixel region (chip left → last member right) the drop x is over,
            // using the drag-time snapshot when available.
            const snapshot = win._wvTabGroupRegionsReader || null;
            win._wvTabGroupRegionsReader = null;
            const regionOf = (g: any) => {
                if (snapshot && snapshot[g.id]) return snapshot[g.id];
                const live = this._wvTabGroupMeasureRegions(win, true, tabId);
                return live[g.id] || null;
            };
            if (typeof clientX !== "number") return;
            const curGid = this._wvTabGroupStamp(tab);
            const curGroup = curGid ? groups.find((x: any) => x.id === curGid && !(x as any).saved) : null;
            this._wvTGDbg("reader membership: tab=" + tabId + " x=" + clientX);
            for (const g of groups) {
                if (curGroup && g.id === curGroup.id) continue;
                const reg = regionOf(g);
                if (!reg || clientX < reg.left || clientX > reg.right) continue;
                this._wvTGDbg("reader membership: JOIN '" + (g.name || g.id) + "'");
                this._wvTabGroupStampJoin(tab, g.id);   // per-tab (duplicate-safe)
                this._wvTabGroupApplyEverywhere();
                return;
            }
            if (curGroup) {
                const reg = regionOf(curGroup);
                if (!reg) { this._wvTabGroupApplyEverywhere(); return; }
                const out = clientX < reg.left || clientX > reg.right;
                this._wvTGDbg("reader membership: own region=" + JSON.stringify(reg) + " out=" + out);
                if (out) this._wvTabGroupStampLeave(tab, curGroup.id);
                this._wvTabGroupApplyEverywhere();
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupHandleReaderReorder err: " + e); }
    }

    /** Reader-window strip accepts group-chip drops (keyed listeners, same
     *  delegate pattern as the main wiring). */
    _wvWireTabGroupReaderDnD(win: any) {
        try {
            const strip = win.document.querySelector(".wv-window-tabstrip");
            if (!strip) return;
            const tag = (this as any)._wvWireTag();
            const live = () => {
                try { return (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; } catch (e) { return null; }
            };
            const mk = (method: string) => (e: any) => {
                try { const p: any = live(); if (p && p[method]) p[method](win, e); } catch (er) {}
            };
            const hs: Array<[string, any]> = [
                ["dragover", mk("_wvTabGroupReaderDnDDragOver")],
                ["dragleave", mk("_wvTabGroupReaderDnDDragLeave")],
                ["drop", mk("_wvTabGroupReaderDnDDrop")],
            ];
            for (const [t, h] of hs) wvListen(strip, "tabGroupReaderDnD:" + t, t, h, true, tag);
            (strip as any)._wvTabGroupDnDOff = () => {
                for (const [t] of hs) wvUnlisten(strip, "tabGroupReaderDnD:" + t);
            };
        } catch (e) {}
    }

    /** Whole-WINDOW group-drop acceptance (main + reader): a chip released
     *  anywhere over a target window's body still means "move the group to
     *  this window" — before this, only the tab strip (38px) accepted the
     *  drop, and a release over the content fell through to the dragend
     *  TEAR-OUT, popping a surprise new window (and, via a spawn hiccup +
     *  close-parking, once left the group "closed and saved", 2026-07-03).
     *  Strip-area events are left to the strip/container handlers (precise
     *  slot + ghost); everything else lands the group at the pointer's x.
     *  Gated on a live `_wvGroupDrag`, so normal item/text drags are
     *  untouched. Delegate pattern (live-resolved), keyed listeners. */
    _wvWireTabGroupWindowDnD(win: any, isReader: boolean) {
        try {
            const tag = (this as any)._wvWireTag();
            const live = () => {
                try { return (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; } catch (e) { return null; }
            };
            const inStrip = (e: any) => {
                try {
                    const t = e.target;
                    return !!(t && t.closest && t.closest(isReader ? ".wv-window-tabstrip" : "#tab-bar-container"));
                } catch (er) { return false; }
            };
            const onOver = (e: any) => {
                try {
                    const p: any = live(); if (!p) return;
                    const gd = p._wvGroupDrag; if (!gd) return;
                    if (inStrip(e)) return;              // strip handlers own the precise path
                    e.preventDefault(); e.stopPropagation();
                    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
                    // Ghost lives in the strip either way — feedback for where
                    // the group will land.
                    if (gd.sourceWin !== win) { try { p._wvTabGroupShowDropGhost(win, gd.groupID, e.clientX, isReader); } catch (er) {} }
                } catch (er) {}
            };
            const onDrop = (e: any) => {
                try {
                    const p: any = live(); if (!p) return;
                    const gd = p._wvGroupDrag; if (!gd) return;
                    if (inStrip(e)) return;
                    e.preventDefault(); e.stopPropagation();
                    p._wvGroupDrag = null;
                    try { p._wvGrpDragSetMembersHidden(gd.sourceWin, gd.groupID, false); } catch (er) {}
                    try { p._wvTabGroupHideAllDropGhosts(); } catch (er) {}
                    if (gd.sourceWin === win) return;    // own window body → cancel, not a reorder
                    p._wvTabGroupMigrateGroup(gd.sourceWin, win, gd.groupID, e.clientX);
                } catch (er) {}
            };
            wvListen(win, "tabGroupWinDnD:dragover", "dragover", onOver, true, tag);
            wvListen(win, "tabGroupWinDnD:drop", "drop", onDrop, true, tag);
            (win as any)._wvTabGroupWinDnDOff = () => {
                wvUnlisten(win, "tabGroupWinDnD:dragover");
                wvUnlisten(win, "tabGroupWinDnD:drop");
            };
        } catch (e) {}
    }

    _wvTabGroupReaderDnDDragOver(win: any, e: any) {
        try {
            win._wvTabDragLastX = e.clientX;
            // Keep a drag-time region snapshot for the reorder membership pass.
            win._wvTabGroupRegionsReader = this._wvTabGroupMeasureRegions(win, true, null);
            const gd = (this as any)._wvGroupDrag;
            if (!gd) return;
            e.preventDefault(); e.stopPropagation();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            if (gd.sourceWin !== win) {
                // Cross-window: preview the landing slot with a ghost chip.
                this._wvTabGroupShowDropGhost(win, gd.groupID, e.clientX, true);
            }
        } catch (er) {}
    }

    _wvTabGroupReaderDnDDragLeave(win: any, e: any) {
        try {
            // Coordinate-based (see _wvTabGroupDnDDragLeave): child-boundary
            // dragleaves carry null relatedTarget and would churn the ghost.
            const strip = win.document.querySelector(".wv-window-tabstrip");
            if (strip) {
                const r = strip.getBoundingClientRect();
                if (e.clientX > r.left && e.clientX < r.right
                        && e.clientY > r.top && e.clientY < r.bottom) return;
            }
            this._wvTabGroupHideDropGhost(win);
        } catch (er) {}
    }

    _wvTabGroupReaderDnDDrop(win: any, e: any) {
        try {
            const gd = (this as any)._wvGroupDrag;
            if (!gd) return;
            e.preventDefault(); e.stopPropagation();
            (this as any)._wvGroupDrag = null;
            this._wvTabGroupHideAllDropGhosts();
            if (gd.sourceWin === win) return;                     // own strip → no-op
            this._wvTGDbg("group drop on READER window from " + (this._wvTabGroupIsReaderWin(gd.sourceWin) ? "reader" : "main"));
            this._wvTabGroupMigrateGroup(gd.sourceWin, win, gd.groupID, e.clientX);
        } catch (er) {}
    }

    // ---- Cross-window drop ghost --------------------------------------------------

    /** Show a ghost chip (the group's name/color at half opacity) at the slot
     *  a cross-window group drop would land in — tabs shift aside, so the
     *  target is visible BEFORE release. Inserted inline like a real chip;
     *  slot-gated to avoid churn. `isReader` picks the container/tab selector. */
    _wvTabGroupShowDropGhost(win: any, groupID: any, clientX: number, isReader: boolean) {
        try {
            const doc = win.document;
            const box = isReader
                ? doc.querySelector(".wv-window-tabstrip .wv-window-tabs")
                : doc.querySelector("#tab-bar-container .tabs-wrapper .tabs");
            if (!box) return;
            const tabSel = isReader ? ".wv-window-tab" : ".tab[data-id]";
            // Insertion node: first REAL tab whose midpoint is right of the pointer.
            let anchor: any = null, slot = -1, i = 0;
            for (const node of box.querySelectorAll(":scope > " + tabSel)) {
                const r = node.getBoundingClientRect();
                i++;
                if (clientX < r.left + r.width / 2) { anchor = node; slot = i; break; }
            }
            if (win._wvTGGhostSlot === slot && doc.getElementById("wv-tg-drop-ghost")) return;
            win._wvTGGhostSlot = slot;
            let ghost = doc.getElementById("wv-tg-drop-ghost");
            if (!ghost) {
                // Full final-state preview: the chip PLUS one skeleton tab per
                // migrating member (open members of the SOURCE window), so the
                // target strip shifts exactly as it will after the drop. The
                // wrapper is display:contents — its children flow as flex items.
                const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
                const hex = this._tabGroupColorHex(g && g.color);
                ghost = wvHtmlEl(doc, "div");
                ghost.id = "wv-tg-drop-ghost";
                ghost.style.display = "contents";
                const chip = wvHtmlEl(doc, "div");
                chip.className = "wv-tab-group-chip";
                chip.style.opacity = "0.8";
                chip.style.pointerEvents = "none";
                chip.style.setProperty("--wv-group-color", hex);
                chip.style.setProperty("--wv-group-text", this._tabGroupTextHex(g && g.color));
                const label = wvHtmlEl(doc, "span");
                label.className = "wv-tgchip-label";
                label.textContent = (g && g.name) || wvStr("weavero-tabgroup-unnamed-short");
                chip.appendChild(label);
                ghost.appendChild(chip);
                // Member titles (the tabs that would migrate, in source order).
                try {
                    const gd = (this as any)._wvGroupDrag;
                    const src = gd && gd.sourceWin;
                    const titles: string[] = [];
                    if (src && this._wvTabGroupIsReaderWin(src) && src._wvWT) {
                        for (const t of src._wvWT.tabs) {
                            if (g && this._wvTabGroupStamp(t) === g.id) {
                                titles.push((this as any)._wvWTTabTitle(t) || "");
                            }
                        }
                    } else if (src && src.Zotero_Tabs) {
                        for (const t of src.Zotero_Tabs._tabs) {
                            if (g && this._wvTabGroupStamp(t) === g.id) titles.push(t.title || "");
                        }
                    }
                    if (g && g.collapsed) {
                        // A COLLAPSED group arrives collapsed — preview just the
                        // chip with its tab count, no skeleton tabs.
                        const count = wvHtmlEl(doc, "span");
                        count.className = "wv-tgchip-count";
                        count.textContent = String(titles.length);
                        chip.appendChild(count);
                    } else {
                        for (const title of titles) {
                            const gt = wvHtmlEl(doc, "div", "wv-tg-ghost-tab");
                            gt.style.setProperty("--wv-group-color", hex);
                            gt.textContent = title;
                            ghost.appendChild(gt);
                        }
                    }
                } catch (e) {}
            }
            if (anchor) box.insertBefore(ghost, anchor);
            else box.appendChild(ghost);
        } catch (e) {}
    }

    _wvTabGroupHideDropGhost(win: any) {
        try {
            win._wvTGGhostSlot = null;
            const g = win.document.getElementById("wv-tg-drop-ghost");
            if (g) g.remove();
        } catch (e) {}
    }

    _wvTabGroupHideAllDropGhosts() {
        try { for (const w of Zotero.getMainWindows()) this._wvTabGroupHideDropGhost(w); } catch (e) {}
        try {
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) this._wvTabGroupHideDropGhost(en.getNext());
        } catch (e) {}
    }

    // ---- Cross-window group migration -------------------------------------------

    /** The same on a Zotero with its own windows: every tab through Zotero's move,
     *  which keeps a loaded reader's document and page, where close-then-reopen
     *  would load it again. A split group re-unifies here too. The stamp is set
     *  again on arrival: Zotero's move carries only the data it knows. The
     *  reopening guard keeps the group alive while it has no tab anywhere. */
    async _wvTabGroupMoveNative(srcWin: any, tgtWin: any, groupID: any, clientX: any, opts?: any) {
        const reopenSet = this._wvReopeningGroups();
        try {
            if (!this._tabGroupsGet().some((x: any) => x.id === groupID)) return;
            const tabs: Array<{ w: any; id: any }> = [];
            this._wvTabGroupForEachOpenTab((t: any, w: any) => {
                if (w !== tgtWin && this._wvTabGroupStamp(t) === groupID) tabs.push({ w, id: t.id });
            });
            if (!tabs.length) return;
            reopenSet.add(groupID);
            const front = opts && opts.noFocus ? wvFrontNow(srcWin) : null;
            for (const w of new Set(tabs.map((t) => t.w))) wvSelectOneThatStays(w, tabs.filter((t) => t.w === w).map((t) => t.id));
            for (const { w, id } of tabs) {
                const newID = await w.Zotero_Tabs.moveToWindow(id, tgtWin);
                const t = newID && tgtWin.Zotero_Tabs._tabs.find((x: any) => x.id === newID);
                if (t) this._wvTabGroupSetStamp(t, groupID);
            }
            if (typeof clientX === "number" && clientX < 1e6) {
                try { this._wvTabGroupMoveGroupTo(tgtWin, groupID, clientX); } catch (e) {}
            }
            if (front) wvFrontBack(front, tgtWin);
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupMoveNative err: " + e); }
        finally {
            reopenSet.delete(groupID);
            try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
            try { wvTimeout(() => { try { this._wvTabGroupApplyEverywhere(); } catch (e) {} }, 220); } catch (e) {}
        }
    }

    /** "Move group to new window" there: Zotero opens a window for the first tab,
     *  the way it does for one tab moved out, and the others follow. Nothing moves
     *  until that window exists. A saved group opens in a window of its own. */
    async _wvTabGroupMoveToNewWindowNative(_win: any, groupID: any) {
        const reopenSet = this._wvReopeningGroups();
        try {
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g) return;
            const home = this._wvTabGroupHomeWin(groupID);
            if (!home) {
                // Loaded first, as in _wvTabGroupReopen; the group is saved again when no window came.
                const toLoad = wvLibrariesToLoad(g.members || []);
                if (toLoad.length && !await this._wvTabGroupLoad(groupID, toLoad)) return;
                const tabs: Array<{ itemID: number; grp: string }> = [];
                for (const m of (g.members || [])) {
                    try {
                        const id = Zotero.Items.getIDFromLibraryAndKey(m.libraryID, m.itemKey);
                        if (id) tabs.push({ itemID: id, grp: groupID });
                    } catch (e) {}
                }
                if (!tabs.length) return;
                reopenSet.add(groupID);
                const groups = this._tabGroupsGet();
                const g1 = groups.find((x: any) => x.id === groupID);
                if (g1 && (g1 as any).saved) { delete (g1 as any).saved; this._tabGroupsSet(groups); }
                let opened = false;
                try { opened = !!await (this as any)._wvOpenStoredWindow({ kind: "reader-orphan", tabs, activeIndex: 0 }); }
                finally {
                    if (opened) { try { (this as any)._wvClosedForgetGroup(groupID); } catch (e) {} }
                    else {
                        const now = this._tabGroupsGet();
                        const g2 = now.find((x: WvGroupState) => x.id === groupID) as WvGroupState | undefined;
                        if (g2) { g2.saved = true; this._tabGroupsSet(now); }
                    }
                }
                return;
            }
            const Z: any = home.Zotero_Tabs;
            const first = Z._tabs.find((t: any) => this._wvTabGroupStamp(t) === groupID);
            if (!first) return;
            // A group that is the whole of a window with no library view is in a
            // window of its own already.
            if (Z._tabs.every((t: any) => this._wvTabGroupStamp(t) === groupID)) return;
            const itemID = first.data && first.data.itemID;
            reopenSet.add(groupID);
            // Before the first one goes, which the new window does itself.
            wvSelectOneThatStays(home, (Z._tabs as Array<{ id: string }>).filter((t) => this._wvTabGroupStamp(t) === groupID).map((t) => t.id));
            const newWin: any = Zotero.openMainWindow({ movedTab: { windowID: Z.windowID, tabID: first.id } });
            let moved: any = null;
            for (let i = 0; i < 60 && !moved && !newWin.closed; i++) {
                await wvSleep(100);
                moved = newWin.Zotero_Tabs && newWin.Zotero_Tabs._tabs.find((t: any) => t.data && t.data.itemID === itemID);
            }
            if (!moved) return;
            this._wvTabGroupSetStamp(moved, groupID);
            await this._wvTabGroupMoveNative(home, newWin, groupID, null);
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupMoveToNewWindowNative err: " + e); }
        finally {
            reopenSet.delete(groupID);
            try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
        }
    }

    /** Move ALL of a group's open tabs from one window to another (any combo
     *  of main/reader windows). Membership is item-keyed, so the group simply
     *  re-renders in the target once its tabs live there. Close-then-reopen
     *  per tab — the same semantics as the existing single-tab cross-window
     *  drags (reader state saved on close, restored on open). */
    async _wvTabGroupMigrateGroup(srcWin: any, tgtWin: any, groupID: any, clientX: any, opts?: any) {
        if (wvNativeWindows()) return this._wvTabGroupMoveNative(srcWin, tgtWin, groupID, clientX, opts);
        try {
            const noFocus = !!(opts && opts.noFocus);   // popup move: don't surface the target
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g || !srcWin || !tgtWin || srcWin === tgtWin) return;
            const srcIsReader = this._wvTabGroupIsReaderWin(srcWin);
            const tgtIsReader = this._wvTabGroupIsReaderWin(tgtWin);
            // Collect open members (STAMPED with this group, per-tab) in SOURCE
            // display order — a duplicate of a member's item that isn't itself in
            // the group is correctly left behind.
            const entries: Array<{ itemID: number; isNote: boolean; srcTabID: any; fromWin: any; fromReader: boolean; skipReopen?: boolean; copy?: boolean }> = [];
            const collectFrom = (w: any) => {
                if (this._wvTabGroupIsReaderWin(w)) {
                    const st = w._wvWT;
                    for (const t of (st && st.tabs) || []) {
                        if (this._wvTabGroupStamp(t) === g.id) {
                            entries.push({ itemID: t.itemID, isNote: t.type === "note", srcTabID: t.id, fromWin: w, fromReader: true });
                        }
                    }
                } else {
                    const Z: any = w.Zotero_Tabs;
                    for (let i = wvFirstDocTab(((Z && Z._tabs) || [])); i < ((Z && Z._tabs) || []).length; i++) {
                        const t = Z._tabs[i];
                        if (this._wvTabGroupStamp(t) === g.id) {
                            entries.push({ itemID: t.data && t.data.itemID, isNote: String(t.type || "").indexOf("note") === 0, srcTabID: t.id, fromWin: w, fromReader: false });
                        }
                    }
                }
            };
            collectFrom(srcWin);
            // A SPLIT group (stamped members in more than one window — fallout
            // of an earlier partial move or claim) must travel as a WHOLE:
            // sweep every other window's stamped members too, so the move
            // RE-UNIFIES the group instead of leaving the minority window
            // holding a duplicate chip + leftover tabs (2026-07-03).
            try {
                const extraWins = new Set<any>();
                this._wvTabGroupForEachOpenTab((t: any, w: any) => {
                    if (w === srcWin || w === tgtWin) return;
                    if (this._wvTabGroupStamp(t) === g.id) extraWins.add(w);
                });
                for (const w of extraWins) collectFrom(w);
            } catch (e) {}
            // The same ITEM can be stamped in two windows (the split-dupe
            // case): close every copy, but reopen it in the target only once.
            // Two in ONE window are two members, made by Duplicate Tab: both go.
            try {
                const firstIn = new Map<number, unknown>();
                for (const en0 of entries) {
                    if (!firstIn.has(en0.itemID)) firstIn.set(en0.itemID, en0.fromWin);
                    else if (firstIn.get(en0.itemID) === en0.fromWin) en0.copy = true;
                    else en0.skipReopen = true;
                }
            } catch (e) {}
            if (!entries.length) return;
            this._wvTGDbg("migrate " + entries.length + " tab(s) " + (srcIsReader ? "reader" : "main")
                + "→" + (tgtIsReader ? "reader" : "main"));
            // Keep the group alive across the close→reopen gap. Closing ALL its
            // members empties it, and the Firefox close-model in _applyTabGroups
            // would DELETE the group (and park members as recently-closed) before
            // the deferred reopen re-establishes it — the tabs then arrive
            // UNGROUPED in the target ("the group disappeared"). The reopening
            // guard makes _applyTabGroups keep the members + the group until we
            // clear it after the reopen lands.
            const reopenSet = this._wvReopeningGroups();
            reopenSet.add(groupID);
            // Close all in the source first (saves reader/note state; the
            // existing single-tab flows do the same close-then-open dance).
            // Suppress the per-close main-bar re-chip during the batch (each
            // close otherwise fires the tab notifier → _applyTabGroups).
            (this as any)._wvSuppressGroupApply = true;
            try {
                for (const en2 of entries) {
                    try {
                        if (en2.fromReader) this._wvWTCloseTab(en2.fromWin, en2.srcTabID, { noHistory: true });
                        else en2.fromWin.Zotero_Tabs.close(en2.srcTabID);
                    } catch (e) {}
                }
            } finally {
                (this as any)._wvSuppressGroupApply = false;
            }
            // Deferred reopen in the target, in order.
            const setT = (tgtWin.setTimeout ? tgtWin.setTimeout.bind(tgtWin) : setTimeout);
            setT(async () => {
                try {
                    if (tgtIsReader) {
                        // Surface the arriving group — without this the reader
                        // window stays behind the main window and the migrated
                        // group looks like it vanished. (Skipped for popup
                        // moves: the popup lists the target, nothing "vanishes".)
                        if (!noFocus) { try { tgtWin.focus(); } catch (e) {} }
                        // Drop slot from the pointer, computed against the
                        // PRE-mount deck (mounts append at the end, so the
                        // pre-existing indices stay valid).
                        let insertIdx = (tgtWin._wvWT && tgtWin._wvWT.tabs.length) || 0;
                        try {
                            if (typeof clientX === "number" && tgtWin._wvWT) {
                                const els = tgtWin.document.querySelectorAll(
                                    ".wv-window-tabstrip .wv-window-tabs .wv-window-tab");
                                for (const el of els) {
                                    const r = el.getBoundingClientRect();
                                    if (!r.width) continue;
                                    if (clientX < r.left + r.width / 2) {
                                        const tid = el.getAttribute("data-wv-tab-id");
                                        const idx = tgtWin._wvWT.tabs.findIndex(
                                            (t: any) => String(t.id) === String(tid));
                                        if (idx >= 0) insertIdx = idx;
                                        break;
                                    }
                                }
                            }
                        } catch (e) {}
                        // Place each tab at its slot AS IT MOUNTS (mounts
                        // append at the end; without this the group visibly
                        // stacks at the end for seconds before snapping to
                        // the drop position).
                        let placed = 0;
                        for (const en2 of entries) {
                            if (en2.skipReopen) continue;
                            try {
                                // NOT awaited: the mount's SYNCHRONOUS prefix
                                // already registers the tab in st.tabs (the
                                // cross-window single-tab drop relies on the
                                // same fact) — awaiting the full document
                                // load left the tab rendered at the END for
                                // seconds. Reposition immediately; content
                                // loads in place.
                                this._wvWTMountTab(tgtWin, en2.itemID, { allowDuplicate: !!en2.copy, select: false });
                                const st2 = tgtWin._wvWT;
                                if (st2 && st2.tabs) {
                                    // Stamp the arrival DIRECTLY (newest unstamped
                                    // copy of the item) — same rationale as the
                                    // main-window branch below.
                                    try {
                                        for (let i = st2.tabs.length - 1; i >= 0; i--) {
                                            const t = st2.tabs[i];
                                            if (t.itemID === en2.itemID && !t.wvGroupId) { t.wvGroupId = groupID; break; }
                                        }
                                    } catch (e) {}
                                    for (let i = st2.tabs.length - 1; i >= 0; i--) {
                                        const t = st2.tabs[i];
                                        if (t.itemID === en2.itemID && i > insertIdx + placed) {
                                            const [m] = st2.tabs.splice(i, 1);
                                            st2.tabs.splice(Math.min(insertIdx + placed, st2.tabs.length), 0, m);
                                            break;
                                        }
                                    }
                                    placed++;
                                    try { this._wvWTRenderStrip(tgtWin); } catch (e) {}
                                }
                            } catch (e) {}
                        }
                        try { (this as any)._wvWTPersistSaveDebounced(); } catch (e) {}
                        // STRAGGLER SWEEP (reader target too — it was main-only,
                        // so a failed source close left a duplicate chip behind).
                        try { this._wvTabGroupSweepMigrateStragglers(entries, groupID); } catch (e) {}
                    } else {
                        // Re-open each member as an UNLOADED main-window tab —
                        // synchronous, no document load, appended contiguously,
                        // mirroring _wvTabGroupReopen. This is what kills the
                        // flicker: the old staggered background Reader.open + 120ms
                        // loop loaded each member's document and popped it into the
                        // bar one at a time (re-rendering repeatedly); unloaded adds
                        // appear at once and load lazily only when selected. We never
                        // select a member, so a COLLAPSED group stays collapsed.
                        if (!noFocus) { try { tgtWin.focus(); } catch (e) {} }
                        const Z: any = tgtWin.Zotero_Tabs;
                        // Suppress per-event re-chips while the whole group's
                        // unloaded tabs are added + positioned. Each Z.add fires
                        // the tab notifier → _applyTabGroups, and the cascade re-
                        // chips the bar 8× over a few hundred ms — that was the
                        // flicker. Keep them suppressed, then do ONE settling apply
                        // once the burst lands (React has rendered the new nodes).
                        (this as any)._wvSuppressGroupApply = true;
                        const arrivedIDs: string[] = [];
                        if (Z && typeof Z.add === "function") {
                            for (const en2 of entries) {
                                if (en2.skipReopen) continue;
                                try {
                                    if (!Zotero.Items.exists(en2.itemID)) continue;
                                    const r = Z.add({
                                        type: en2.isNote ? "note-unloaded" : "reader-unloaded",
                                        data: { itemID: en2.itemID },
                                        select: false,
                                        preventJumpback: true,
                                    });
                                    if (r && r.id) arrivedIDs.push(r.id);
                                } catch (e) {}
                            }
                        }
                        // STAMP the arrivals DIRECTLY (per-tab membership is
                        // authoritative). The old flow relied on the CLAIM pass
                        // matching the member shadow — but if even ONE source
                        // close silently failed, the straggler kept the group
                        // HOMED IN THE SOURCE and the claim refused every
                        // arrival: "most tabs moved, but not the group"
                        // (2026-07-03).
                        try {
                            for (const id of arrivedIDs) {
                                const t = Z._tabs.find((x: any) => x.id === id);
                                if (t) this._wvTabGroupSetStamp(t, groupID);
                            }
                        } catch (e) {}
                        // Position the arrived (contiguous) block at the drop slot.
                        if (typeof clientX === "number") {
                            try { this._wvTabGroupMoveGroupTo(tgtWin, groupID, clientX); } catch (e) {}
                        }
                        // Settle the instant the arrived tabs paint (the bar
                        // renders ~2 frames after Z.add) instead of after a fixed
                        // 260ms — that quarter-second was the "tabs first, group
                        // second" flicker. Still a SINGLE apply once ALL arrived
                        // nodes exist, so there's no per-tab re-chip churn. The
                        // reopen guard stays on until the apply so the group isn't
                        // emptied mid-burst.
                        this._wvTabGroupSettleMainArrival(tgtWin, groupID, arrivedIDs, () => {
                            (this as any)._wvSuppressGroupApply = false;
                            reopenSet.delete(groupID);
                            // STRAGGLER SWEEP: any member whose source close
                            // failed would keep the group spanning two windows —
                            // retry the close; if it still won't close, unstamp
                            // it (the tab survives as a loose duplicate, the
                            // group stays single-window).
                            try { this._wvTabGroupSweepMigrateStragglers(entries, groupID); } catch (e) {}
                        });
                        return;   // main-target settles itself via the poll above
                    }
                    // Reader-target landed → drop the guard and re-sync: the members
                    // are now open in the target, so _applyTabGroups keeps them and
                    // re-chips the group there.
                    reopenSet.delete(groupID);
                    this._wvTabGroupApplyEverywhere();
                } catch (e) {
                    (this as any)._wvSuppressGroupApply = false;
                    reopenSet.delete(groupID);
                    try { this._wvTabGroupApplyEverywhere(); } catch (e2) {}
                    Zotero.debug("[Weavero] migrate reopen err: " + e);
                }
            }, 180);
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupMigrateGroup err: " + e); }
    }

    /** STRAGGLER SWEEP for a group migrate: any member whose source close
     *  silently failed would keep the group spanning two windows (a duplicate
     *  chip + leftover tabs in the source) — retry the close; if it STILL
     *  won't close, unstamp it so the tab survives only as a loose duplicate
     *  and the group stays single-window. Entries carry their own source
     *  window (`fromWin`/`fromReader`) — a split group migrates from several
     *  windows at once. */
    _wvTabGroupSweepMigrateStragglers(entries: Array<{ srcTabID: any; fromWin: any; fromReader: boolean }>, groupID: any) {
        for (const en3 of entries) {
            try {
                if (en3.fromReader) {
                    const st3 = en3.fromWin._wvWT;
                    if (st3 && st3.tabs.some((x: any) => x.id === en3.srcTabID)) {
                        try { (this as any)._wvWTCloseTab(en3.fromWin, en3.srcTabID, { noHistory: true }); } catch (e) {}
                        const t3 = st3.tabs.find((x: any) => x.id === en3.srcTabID);
                        if (t3 && this._wvTabGroupStamp(t3) === groupID) this._wvTabGroupSetStamp(t3, null);
                    }
                } else {
                    const SZ: any = en3.fromWin.Zotero_Tabs;
                    if (SZ && SZ._tabs.some((x: any) => x.id === en3.srcTabID)) {
                        try { SZ.close(en3.srcTabID); } catch (e) {}
                        const t3 = SZ._tabs.find((x: any) => x.id === en3.srcTabID);
                        if (t3 && this._wvTabGroupStamp(t3) === groupID) this._wvTabGroupSetStamp(t3, null);
                    }
                }
            } catch (e) {}
        }
    }

    /** Drop the migrate guards and chip the group ONCE, the moment every
     *  just-arrived member tab (`arrivedIDs` = the tab ids Z.add returned) has
     *  rendered in the main bar. Zotero renders the bar asynchronously (~2
     *  frames / ~10ms after Z.add), so a fixed settle delay either flickered
     *  (too short → re-chip churn as tabs trickle in) or showed the group
     *  ungrouped for a beat (260ms). Polling on animation frames applies a
     *  SINGLE time as the tabs paint — grouped on arrival, no churn. A 600ms
     *  cap guarantees the guards always drop even if a node never resolves. */
    _wvTabGroupSettleMainArrival(tgtWin: any, _groupID: any, arrivedIDs: string[], dropGuards: () => void) {
        try {
            const doc = tgtWin.document;
            const tabsBox = doc.querySelector("#tab-bar-container .tabs-wrapper .tabs");
            const raf = tgtWin.requestAnimationFrame ? tgtWin.requestAnimationFrame.bind(tgtWin) : null;
            const setT = tgtWin.setTimeout ? tgtWin.setTimeout.bind(tgtWin) : setTimeout;
            const clock = () => (tgtWin.performance && tgtWin.performance.now) ? tgtWin.performance.now() : Date.now();
            const start = clock();
            const ready = () => {
                if (!tabsBox) return false;
                for (const id of arrivedIDs) {
                    if (!tabsBox.querySelector('.tab[data-id="' + id + '"]')) return false;
                }
                return true;
            };
            const done = () => {
                try { dropGuards(); } catch (e) {}
                try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
            };
            const tick = () => {
                try {
                    if (ready() || (clock() - start) > 600) { done(); return; }
                    if (raf) raf(tick); else setT(tick, 16);
                } catch (e) { done(); }
            };
            tick();
        } catch (e) {
            try { dropGuards(); } catch (e2) {}
            try { this._wvTabGroupApplyEverywhere(); } catch (e2) {}
        }
    }

    // ---- Save & Close / Reopen / Move to New Window ---------------------------
    // Firefox's "Save and close group": close the group's tabs but KEEP the
    // group (item-keyed members persist in the pref store); reopen later from
    // the tabs menu. "Delete group" (the old Close Group) closes AND forgets.

    /** Open member-tab count across all main + reader windows. */
    _wvTabGroupOpenCount(groupID: any) {
        try {
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g) return 0;
            // A SAVED (parked) group has NO live open members by definition — its
            // membership is decoupled from open tabs. Report 0 so the tabs-menu
            // footer reads "saved" and clicking the row REOPENS (not focuses).
            if ((g as any).saved) return 0;
            // Count by per-tab STAMP (exact members; a duplicate copy of a
            // member's item is NOT counted).
            let n = 0;
            this._wvTabGroupForEachOpenTab((t) => {
                if ((t as any)._wvGroupExcluded) return;
                if (this._wvTabGroupStamp(t) === groupID) n++;
            });
            return n;
        } catch (e) { return 0; }
    }

    /** Close the group's tabs EVERYWHERE but keep the group for reopening. */
    _wvTabGroupSaveAndClose(_win: any, groupID: any) {
        try {
            const groups = this._tabGroupsGet();
            const g = groups.find((x: any) => x.id === groupID);
            if (!g) return;
            // Refresh the persistent member snapshot from the LIVE stamps before
            // closing, so the parked group remembers its tab count (the count
            // shown in the tabs-menu list). g.members can be stale/empty if
            // membership changed without a tracked add/remove.
            try { const lk = this._wvTabGroupLiveMemberKeys(g.id); if (lk.length) g.members = lk; } catch (e) {}
            // Record for "Reopen Closed Group" (Ctrl+Shift+T). The group is parked
            // (stays in prefs), so reopen finds it by id; snapshot members anyway.
            const kept = wvRecordClosedGroup(this, g, this._wvTabGroupHomeWin(g.id));
            // Mark saved + persist BEFORE closing the tabs, so the
            // close-triggered _applyTabGroups pass already sees the flag and
            // preserves the group (otherwise it would drop every member and then
            // delete the now-empty group). Members closed by STAMP (per-tab) so a
            // duplicate of a member's item that ISN'T in the group is left open.
            (g as any).saved = true;
            this._tabGroupsSet(groups);
            for (const w of Zotero.getMainWindows()) {
                try {
                    const Z: any = (w as any).Zotero_Tabs;
                    const ids: string[] = [];
                    for (let i = wvFirstDocTab(((Z && Z._tabs) || [])); i < ((Z && Z._tabs) || []).length; i++) {
                        const t = Z._tabs[i];
                        if (this._wvTabGroupStamp(t) !== g.id) continue;
                        // A library tab (a Zotero with its own windows) stays open
                        // and leaves the group: a parked group reopens its members
                        // by item, and a library tab has none -- closing it here
                        // would lose it for good.
                        if (wvIsLibraryTabID(t.id)) { this._wvTabGroupSetStamp(t, null); continue; }
                        ids.push(t.id);
                    }
                    wvCloseGroupTabs(Z, ids, kept);
                } catch (e) {}
            }
            try {
                const en = Services.wm.getEnumerator("zotero:reader");
                while (en.hasMoreElements()) {
                    const w: any = en.getNext();
                    if (!w || !w._wvWT) continue;
                    const ids = (w._wvWT.tabs || [])
                        .filter((t: any) => this._wvTabGroupStamp(t) === g.id)
                        .map((t: any) => t.id);
                    wvCloseGroupDeckTabs(this, w, ids, kept);
                }
            } catch (e) {}
            wvClosedGroupLast(this, g.id);
            this._wvTabGroupApplyEverywhere();
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupSaveAndClose err: " + e); }
    }

    /** Load the libraries `ids` for reopening the group. False when it is not to be reopened after that: one
     *  did not load, Weavero went away, the group was deleted, or a second click reopened it meanwhile. */
    async _wvTabGroupLoad(groupID: string, ids: number[]): Promise<boolean> {
        const find = () => this._tabGroupsGet().find((x: WvGroupState) => x.id === groupID) as WvGroupState | undefined;
        const was = find();
        if (!await wvLoadLibraries(ids) || wvLivePlugin() !== this) return false;
        const now = find();
        return !!now && !(was && was.saved && !now.saved);
    }

    /** Reopen a saved/dormant group's tabs in `targetWin` (background-opened,
     *  staggered, then clustered). Mirrors the migrate flow's reopen branch. */
    async _wvTabGroupReopen(targetWin: any, groupID: any, opts?: any) {
        const reopenSet = this._wvReopeningGroups();
        const noFocus = !!(opts && opts.noFocus);   // popup move: background reopen, no selection change
        try {
            const g0 = this._tabGroupsGet().find((x: any) => x.id === groupID);
            const members = (g0 && g0.members) || [];
            if (!members.length) return;
            // A member of a library not loaded yet reads as an error, not as a document: loaded first, the
            // group saved until then. Skipped, it was out of the group for good (the sync that follows
            // keeps only the members with a tab). Not loading: the group stays saved, whole.
            const toLoad = wvLibrariesToLoad(members);
            if (toLoad.length && (!await this._wvTabGroupLoad(groupID, toLoad) || targetWin.closed)) return;
            // Reopening the saved group consumes it: drop it from any closed-window
            // entry so reopening that window won't duplicate it (Firefox parity).
            try { (this as any)._wvClosedForgetGroup(groupID); } catch (e) {}
            if (!noFocus) { try { targetWin.focus(); } catch (e) {} }   // Reader.open targets the focused main window
            const Z: any = targetWin.Zotero_Tabs;
            // Clear the saved flag + mark the group reopening BEFORE opening, so
            // each tab gets grouped the moment it appears (no ungrouped flash, no
            // all-at-once regroup at the end) and the group isn't deleted while
            // it transiently has no open tabs.
            reopenSet.add(groupID);
            {
                const groups = this._tabGroupsGet();
                const g1 = groups.find((x: any) => x.id === groupID);
                if (g1 && (g1 as any).saved) { delete (g1 as any).saved; this._tabGroupsSet(groups); }
            }
            // Restore each closed member as an UNLOADED tab entry: created
            // synchronously, appended contiguously, with NO document loaded into
            // memory. Zotero derives the title and loads the document lazily only
            // when the tab is SELECTED — exactly how its own session restore
            // works (the reader-unloaded / note-unloaded types). So the whole
            // group reappears near-instantly and stays light; only the first tab
            // (selected below for feedback + scroll-into-view) loads its document.
            let firstId: any = null;
            if (Z && typeof Z.add === "function") {
                for (const m of members) {
                    try {
                        const it: any = Zotero.Items.getByLibraryAndKey(m.libraryID, m.itemKey);
                        if (!it) continue;             // item deleted since saving
                        const isNote = (typeof it.isNote === "function" && it.isNote());
                        if (!isNote && !it.attachmentReaderType) continue;   // not openable as a tab
                        // Complete decoupling (per-tab membership): any tab ALREADY
                        // open for this item stays a SEPARATE, ungrouped tab — flag
                        // it excluded so the grouping (which keys off the item) won't
                        // pull it in — then open a FRESH copy as the group's own tab.
                        // A tab in a live group stays in it: another group's, or the
                        // copy of this very document just opened for this one.
                        for (const t of Z._tabs) {
                            const k = (this as any)._tabPinKey(t);
                            if (!this._wvTabGroupLiveStamp(t) && k && k.libraryID === m.libraryID && k.itemKey === m.itemKey) {
                                try { (t as any)._wvGroupExcluded = true; } catch (e) {}
                            }
                        }
                        const res = Z.add({
                            type: isNote ? "note-unloaded" : "reader-unloaded",
                            data: { itemID: it.id },
                            select: false,
                            preventJumpback: true,
                        });
                        // Stamp the fresh tab DIRECTLY (claim-pass fallback
                        // stays as the restart safety net, not the mechanism).
                        try { const nt = Z._tabs.find((x: any) => x.id === (res && res.id)); if (nt) this._wvTabGroupSetStamp(nt, groupID); } catch (e) {}
                        if (res && res.id && !firstId) firstId = res.id;
                    } catch (e) {}
                }
            }
            // They were appended consecutively, so the group is already
            // contiguous — cluster (no-op) + chip, then select the first tab so
            // the strip scrolls to it (feedback) and only that one loads.
            try { this._wvTabGroupStabilize(targetWin); } catch (e) {}
            try { this._applyTabGroups(targetWin); } catch (e) {}
            if (firstId && !noFocus) { try { Z.select(firstId); } catch (e) {} }
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupReopen err: " + e); }
        finally {
            reopenSet.delete(groupID);
            try { this._wvTabGroupStabilize(targetWin); } catch (e) {}
            this._wvTabGroupApplyEverywhere();
            if (!noFocus) { try { this._wvTabGroupFocusFirst(targetWin, groupID); } catch (e) {} }
            // The synchronous passes above may run before React has rendered the
            // new tab nodes — re-apply once they exist so the group chips/classes
            // settle and the first tab is scrolled into view.
            try { targetWin.setTimeout(() => { try { this._wvTabGroupStabilize(targetWin); this._wvTabGroupApplyEverywhere(); if (!noFocus) this._wvTabGroupFocusFirst(targetWin, groupID); } catch (e) {} }, 60); } catch (e) {}
        }
    }

    /** Select a group's first member tab (Zotero then scrolls it into view). */
    _wvTabGroupFocusFirst(win: any, groupID: any) {
        try {
            const Z: any = win.Zotero_Tabs;
            if (!Z || !Z._tabs) return;
            const t = Z._tabs.find((x: any) => this._wvTabGroupStamp(x) === groupID);   // per-tab
            if (t) { try { Z.select(t.id); } catch (e) {} }
        } catch (e) {}
    }

    /** Reopen a saved/dormant group's tabs into a READER window's deck
     *  (the reader twin of _wvTabGroupReopen — mounts sequentially, then
     *  re-renders the strip). */
    async _wvTabGroupReopenInReader(win: any, groupID: any, opts?: any) {
        const reopenSet = this._wvReopeningGroups();
        let mine = false, was = false, mounted = 0;
        const savedSet = (on: boolean) => {
            const groups = this._tabGroupsGet() as WvGroupState[];
            const x = groups.find((y) => y.id === groupID);
            if (!x || !!x.saved === on) return false;
            if (on) x.saved = true; else delete x.saved;
            this._tabGroupsSet(groups);
            return true;
        };
        try {
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            const members = (g && g.members) || [];
            if (!members.length || !win._wvWT) return;
            // As in _wvTabGroupReopen: the libraries first, the group saved until then.
            const toLoad = wvLibrariesToLoad(members);
            if (toLoad.length && (!await this._wvTabGroupLoad(groupID, toLoad) || win.closed)) return;
            // Asked twice: the first one opens it. No longer saved from here on, as in
            // _wvTabGroupReopen: the tabs come one by one, and a second click in between
            // opened them all again (review 2026-12-23). Guard: test/saved-group-unloaded.spec.js.
            if (reopenSet.has(groupID)) return;
            reopenSet.add(groupID);
            mine = true;
            was = savedSet(false);
            // Reopening the saved group consumes it: drop it from any closed-window
            // entry so reopening that window won't duplicate it (Firefox parity).
            try { (this as any)._wvClosedForgetGroup(groupID); } catch (e) {}
            for (const m of members) {
                try {
                    const it: any = Zotero.Items.getByLibraryAndKey(m.libraryID, m.itemKey);
                    if (!it) continue;
                    // Complete decoupling: any reader tab ALREADY open for this item
                    // stays a SEPARATE, ungrouped tab — flag it excluded — then mount
                    // a FRESH copy as the group's tab.
                    for (const t of (win._wvWT.tabs || [])) {
                        const k = this._wvTabGroupDeckKey(t);
                        if (!this._wvTabGroupLiveStamp(t) && k && k.libraryID === m.libraryID && k.itemKey === m.itemKey) {
                            try { (t as any)._wvGroupExcluded = true; } catch (e) {}
                        }
                    }
                    const nid = await (this as any)._wvWTMountTab(win, it.id, { allowDuplicate: true, select: false, await: true });
                    // Stamp the fresh deck tab DIRECTLY.
                    try {
                        const st = win._wvWT;
                        let nt = st && st.tabs && st.tabs.find((x: any) => String(x.id) === String(nid));
                        if (!nt && st && st.tabs) { for (let i = st.tabs.length - 1; i >= 0; i--) { if (st.tabs[i].itemID === it.id && !st.tabs[i].wvGroupId) { nt = st.tabs[i]; break; } } }
                        if (nt) { nt.wvGroupId = groupID; mounted++; }
                    } catch (e) {}
                } catch (e) {}
            }
            try { (this as any)._wvWTRenderStrip(win); } catch (e) {}
            try { (this as any)._wvWTPersistSaveDebounced(); } catch (e) {}
            this._wvTabGroupApplyEverywhere();
            if (!(opts && opts.noFocus)) { try { win.focus(); } catch (e) {} }
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupReopenInReader err: " + e); }
        finally {
            if (mine) {
                // None came (the window was closed meanwhile): saved again, or the next pass drops the group.
                if (was && !mounted) savedSet(true);
                reopenSet.delete(groupID);
            }
        }
    }

    /** Bring the group's home window to front and select its first open tab. */
    _wvTabGroupFocus(groupID: any) {
        try {
            const home = this._wvTabGroupHomeWin(groupID);
            if (!home) return false;
            if (this._wvTabGroupIsReaderWin(home)) {
                const t = (home._wvWT.tabs || []).find((x: any) => this._wvTabGroupStamp(x) === groupID);
                if (t) { try { (this as any)._wvWTSwitch(home, t.id); } catch (e) {} }
            } else {
                const Z: any = home.Zotero_Tabs;
                const t = (Z && Z._tabs || []).find((x: any) => this._wvTabGroupStamp(x) === groupID);
                if (t) { try { Z.select(t.id); } catch (e) {} }
            }
            try { home.focus(); } catch (e) {}
            return true;
        } catch (e) { return false; }
    }

    /** "Move group to new MAIN window": spawn a fresh managed main window
     *  (library tab only, same dev-window spawn queue as the tabs' "Move to
     *  New Main Window"), then move the whole group into it — migrate for an
     *  open group, reopen for a saved one. Nothing is closed until the new
     *  window is actually up, so a spawn failure leaves the group untouched. */
    async _wvTabGroupMoveToNewMainWindow(win: any, groupID: any) {
        try {
            if (!(this as any)._wvMultiMainOn()) return;   // Multiple main windows off
            const s = (this as any)._wvSpawnMainWindowStart({ tabs: [{ type: "library", title: Zotero.getString("pane.collections.library"), data: { icon: "library" }, selected: true }] });
            if (!s) return;
            const newWin = await (this as any)._wvSpawnMainWindowWait(s, { wait: "init", timerWin: win });
            if (!newWin) return;   // spawn failed -- group untouched
            void this._wvTabGroupOpenInWindow(newWin, groupID);
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupMoveToNewMainWindow err: " + e); }
    }

    /** "Move group to new window": move the whole group into ONE new READER
     *  window (a multi-tab reader window), keeping it grouped. (The old version
     *  spawned a new MAIN window via openMainWindow(), which restored the entire
     *  session — every tab — into it; only the group should move.) Closes the
     *  group's open tabs in their home window and reopens the items together in
     *  the fresh reader window; the group's membership is preserved (NOT
     *  forgotten, unlike a tear-out), so the new window chips them as one group. */
    async _wvTabGroupMoveToNewWindow(win: any, groupID: any) {
        if (wvNativeWindows()) return this._wvTabGroupMoveToNewWindowNative(win, groupID);
        // A saved group's libraries first, as in _wvTabGroupReopen; not loading, it stays saved.
        const parked = this._tabGroupsGet().find((x: WvGroupState) => x.id === groupID && x.saved) as WvGroupState | undefined;
        const toLoad = parked ? wvLibrariesToLoad(parked.members || []) : [];
        if (toLoad.length && !await this._wvTabGroupLoad(groupID, toLoad)) return;
        const reopenSet = this._wvReopeningGroups();
        try {
            const home = this._wvTabGroupHomeWin(groupID) || win;
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g) return;
            const homeIsReader = this._wvTabGroupIsReaderWin(home);
            // Collect the group's OPEN members (in display order) from the home
            // window by per-tab STAMP — exactly the group's tabs, so a duplicate
            // copy of a member's item is NOT swept in (the move-mess bug).
            const open: Array<{ itemID: any; isNote: boolean; srcTabID: any; tabType?: any }> = [];
            // note-aware of BOTH loaded ("note") and unloaded ("note-unloaded")
            // tab types — t.type === "note" alone misses unloaded note tabs.
            const tabIsNote = (t: any) => String(t && t.type || "").startsWith("note");
            if (homeIsReader) {
                for (const t of (home._wvWT && home._wvWT.tabs) || []) {
                    if (this._wvTabGroupStamp(t) === groupID) open.push({ itemID: t.itemID, isNote: tabIsNote(t), srcTabID: t.id, tabType: t.type });
                }
            } else {
                const Z: any = home.Zotero_Tabs;
                for (let i = wvFirstDocTab(((Z && Z._tabs) || [])); i < ((Z && Z._tabs) || []).length; i++) {
                    const t = Z._tabs[i];
                    if (this._wvTabGroupStamp(t) === groupID) open.push({ itemID: t.data && t.data.itemID, isNote: tabIsNote(t), srcTabID: t.id, tabType: t.type });
                }
            }
            // Entries to open in the new reader window. For an OPEN group, those
            // are the open members; for a SAVED group (none open) reopen all its
            // stored members and clear the saved flag.
            let entries: Array<{ itemID: any; isNote: boolean; grp?: any }> = [];
            if (open.length) {
                // Carry the group id so the new reader window STAMPS each
                // arrival directly (the grp branches in
                // _wvOpenItemsInNewReaderWindow) instead of relying on the
                // claim pass over the shadow.
                entries = open.map((o) => ({ itemID: o.itemID, isNote: o.isNote, grp: groupID }));
            } else {
                for (const m of (g.members || [])) {
                    try { const it: any = Zotero.Items.getByLibraryAndKey(m.libraryID, m.itemKey); if (it && (it.attachmentReaderType || (it.isNote && it.isNote()))) entries.push({ itemID: it.id, isNote: !!(it.isNote && it.isNote()), grp: groupID }); } catch (e) {}
                }
            }
            entries = entries.filter((e) => e.itemID != null);
            // ── move-group diagnostics (debugging a vanishing group) ─────────
            try {
                const dbg = open.map((o: any) => {
                    let rt = "?", isN = "?", itype = "?";
                    try { const it: any = Zotero.Items.get(o.itemID); if (it) { rt = String(it.attachmentReaderType || "(none)"); isN = String(!!(it.isNote && it.isNote())); itype = it.itemType; } } catch (e) {}
                    return { itemID: o.itemID, tabType: o.tabType, flaggedNote: !!o.isNote, attachmentReaderType: rt, realIsNote: isN, itemType: itype };
                });
                // The group's name is the user's words: its length only.
                Zotero.debug("[Weavero][move-group] START groupID=" + groupID + " nameLength=" + String(g.name || "").length + " homeIsReader=" + homeIsReader + " openCount=" + open.length + " members=" + JSON.stringify(dbg));
            } catch (eLog) {}
            if (!entries.length) { Zotero.debug("[Weavero][move-group] ABORT — no openable entries (group left intact)"); return; }
            if (!open.length) {
                const groups = this._tabGroupsGet();
                const g1 = groups.find((x: WvGroupState) => x.id === groupID) as WvGroupState | undefined;
                if (g1 && g1.saved) { delete g1.saved; this._tabGroupsSet(groups); }
            }
            // Keep the group alive across the close→reopen gap (closing the last
            // member would otherwise delete it before the new window opens).
            reopenSet.add(groupID);
            // MOVE: close the open members in their home window first.
            Zotero.debug("[Weavero][move-group] closing " + open.length + " source tab(s) in " + (homeIsReader ? "reader" : "main") + " window");
            for (const o of open) {
                try {
                    if (homeIsReader) this._wvWTCloseTab(home, o.srcTabID, { noHistory: true });
                    else { (this as any)._wvBlindAutomationTabClose(o.srcTabID); home.Zotero_Tabs.close(o.srcTabID); }
                }
                catch (e) { Zotero.debug("[Weavero][move-group] close err tab=" + o.srcTabID + ": " + e); }
            }
            // Open them together in ONE new reader window (membership preserved →
            // they regroup there). _wvOpenItemsInNewReaderWindow focuses it.
            Zotero.debug("[Weavero][move-group] opening " + entries.length + " entr(ies) in a new reader window: " + JSON.stringify(entries));
            try {
                await (this as any)._wvOpenItemsInNewReaderWindow(entries);
                // A parked group: no longer to come back with the window it was closed with.
                if (!open.length && this._wvTabGroupOpenCount(groupID)) (this as unknown as { _wvClosedForgetGroup(id: string): void })._wvClosedForgetGroup(groupID);
            }
            catch (e) { Zotero.debug("[Weavero][move-group] _wvOpenItemsInNewReaderWindow THREW: " + e); }
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupMoveToNewWindow err: " + e); }
        finally {
            reopenSet.delete(groupID);
            try {
                const grp = this._tabGroupsGet().find((x: any) => x.id === groupID);
                const cnt = grp ? this._wvTabGroupOpenCount(groupID) : -1;
                Zotero.debug("[Weavero][move-group] FINALLY — group " + (grp ? "EXISTS" : "GONE") + " openCount=" + cnt);
                // Safety net: the move closed the source tabs but the new window
                // never materialised (some member couldn't be opened), so the
                // group has 0 open tabs and the empty-group sweep below would
                // delete it. Reopen its members (unloaded) in the main window so
                // the group is NEVER silently lost — better a recovered group in
                // the original window than a vanished one.
                if (grp && cnt === 0) {
                    const mw: any = Zotero.getMainWindow();
                    const Z: any = mw && mw.Zotero_Tabs;
                    if (Z && typeof Z.add === "function") {
                        for (const m of (grp.members || [])) {
                            try {
                                const it: any = Zotero.Items.getByLibraryAndKey(m.libraryID, m.itemKey);
                                if (!it) continue;
                                const isN = !!(it.isNote && it.isNote());
                                if (!isN && !it.attachmentReaderType) continue;
                                Z.add({ type: isN ? "note-unloaded" : "reader-unloaded", data: { itemID: it.id }, select: false, preventJumpback: true });
                            } catch (e) {}
                        }
                        Zotero.debug("[Weavero][move-group] RECOVERED — reopened members in the main window");
                    }
                }
            } catch (eLog) {}
            try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
            // Re-apply once the new window's React strip has rendered the tabs.
            try { wvTimeout(() => { try { this._wvTabGroupApplyEverywhere(); } catch (e) {} }, 220); } catch (e) {}
        }
    }

    /** Open the group in `win`: reopen if saved, focus if already here,
     *  migrate here if it lives in another window. Ends once that is done. */
    async _wvTabGroupOpenInWindow(win: any, groupID: any): Promise<void> {
        try {
            if (this._wvTabGroupOpenCount(groupID) === 0) {
                if (this._wvTabGroupIsReaderWin(win)) await this._wvTabGroupReopenInReader(win, groupID);
                else await this._wvTabGroupReopen(win, groupID);
                return;
            }
            const home = this._wvTabGroupHomeWin(groupID);
            if (home === win) { this._wvTabGroupFocus(groupID); return; }
            const moved: unknown = this._wvTabGroupMigrateGroup(home, win, groupID, 1e6);
            try { win.focus(); } catch (e) {}
            await moved;
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupOpenInWindow err: " + e); }
    }

    /** Move a whole group to `tgtWin` at a precise position (`clientX` in the
     *  target window's tab-bar/strip coordinate space; null/undefined → append).
     *  Handles same-window reorder, cross-window migrate, and reopening a closed
     *  (saved) group at the target slot. Used by the popup group drag. */
    async _wvMoveGroupToWindowAt(groupID: any, tgtWin: any, isReaderTgt: boolean, clientX: number | null, opts?: any) {
        try {
            if (!tgtWin) return;
            const home = this._wvTabGroupHomeWin(groupID);
            const hasX = (typeof clientX === "number");
            if (!home) {
                // Closed / saved group → reopen in the target, then position it.
                if (isReaderTgt) {
                    await this._wvTabGroupReopenInReader(tgtWin, groupID, opts);
                    if (hasX) { try { this._wvTabGroupReaderMoveGroupTo(tgtWin, groupID, clientX as number); } catch (e) {} }
                } else {
                    await this._wvTabGroupReopen(tgtWin, groupID, opts);
                    if (hasX) { try { this._wvTabGroupMoveGroupTo(tgtWin, groupID, clientX as number); } catch (e) {} }
                }
                return;
            }
            if (home === tgtWin) {
                // Same window → reorder the group's block to the slot.
                if (isReaderTgt) { try { this._wvTabGroupReaderMoveGroupTo(tgtWin, groupID, hasX ? (clientX as number) : 1e6); } catch (e) {} }
                else { try { this._wvTabGroupMoveGroupTo(tgtWin, groupID, hasX ? (clientX as number) : 1e6); } catch (e) {} }
                return;
            }
            // Cross-window migrate, landing at the slot (clientX honoured by both
            // the main-bar and reader-strip branches of migrate).
            await this._wvTabGroupMigrateGroup(home, tgtWin, groupID, hasX ? (clientX as number) : 1e6, opts);
        } catch (e) { Zotero.debug("[Weavero] _wvMoveGroupToWindowAt err: " + e); }
    }

    /** Move/open targets for a whole GROUP — every open window (main + reader,
     *  same enumeration as the tabs' Move Tab menu), flagged with whether it's
     *  the group's current home. Saved groups have no home (all enabled). */
    _wvGroupMoveTargets(groupID: any): any[] {
        try {
            const home = this._wvTabGroupHomeWin(groupID);
            return (this._wvOpenInTargetWindows() || []).map((t: any) => ({
                win: t.win, name: t.name, isReader: !!t.isReader, isHome: t.win === home,
            }));
        } catch (e) { return []; }
    }

    /** Fill a XUL menupopup with the group's move targets — one row per open
     *  window (window icons, the group's home disabled "(here)"), then "New
     *  Reader Window" / "New Main Window" — the group-level twin of the tabs'
     *  Move Tab target list. `closeFn` dismisses the host UI (context menu or
     *  chip editor) before the picked command runs. Shared by the tabs-menu
     *  group context submenu and the chip editor's "Move group to ▸" flyout. */
    _wvFillGroupMoveTargetPopup(win: any, subPop: any, groupID: any, closeFn: () => void) {
        try {
            const doc = subPop.ownerDocument || win.document;
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const dark = !!(this._detectUIDark && this._detectUIDark());
            const mainIcon = this._wvMainWindowIconURI ? this._wvMainWindowIconURI(dark) : "";
            const readerIcon = this._wvWindowIconURI ? this._wvWindowIconURI(dark) : "";
            // `label`: a weavero.ftl id (+ args), or { data } for a window's name.
            const mkTarget = (label: { id?: string, args?: any, data?: string }, icon: string, disabled: boolean, fn: (p: any) => void) => {
                const mi = doc.createXULElement("menuitem");
                mi.classList.add("menuitem-iconic");
                if (label.id) wvL10n(mi, label.id, label.args);
                else wvDataLabel(mi, label.data || "");
                try { if (icon) wvMenuImage(mi, icon); } catch (er) {}
                if (disabled) wvSetBoolAttr(mi, "disabled", true);
                else mi.addEventListener("command", (ev: any) => {
                    try {
                        ev.stopPropagation();
                        try { closeFn(); } catch (er) {}
                        const p: any = live();
                        if (p) fn(p);
                    } catch (er) {}
                });
                subPop.appendChild(mi);
                return mi;
            };
            for (const t of this._wvGroupMoveTargets(groupID)) {
                // Notices: the group's home is disabled "(group is here)"; the
                // window the menu was invoked FROM is flagged "(this window)"
                // so "Open Group in" makes clear which target is the current
                // window (2026-07-04).
                const where = t.isHome ? "group-home" : (t.win === win ? "this-window" : null);
                const mi = mkTarget(where ? { id: "weavero-menu-group-target-window", args: { name: t.name, where } } : { data: t.name },
                    t.isReader ? readerIcon : mainIcon, t.isHome,
                    (p: any) => p._wvMoveGroupToWindowAt(groupID, t.win, t.isReader, null));
                // Window-identity colour glyph on the RIGHT, like the
                // list-all-tabs headers (user request 2026-07-15).
                try { (this as any)._wvDecorateWindowTargetMenuitem(doc, mi, t.win, !!t.isReader); } catch (er) {}
            }
            subPop.appendChild(doc.createXULElement("menuseparator"));
            // One kind of window there: a window that holds what moves to it.
            if (wvNativeWindows()) {
                mkTarget({ id: "weavero-menu-move-new-window" }, mainIcon, false, (p: any) => p._wvTabGroupMoveToNewWindow(win, groupID));
                return;
            }
            // Brand-new-window targets as the shared icon-only row (a group
            // moves as itself, so no "+ New Group" variants here).
            subPop.appendChild(this._wvNewWindowIconRow(doc, dark, [
                { main: false, grp: false, tip: wvStr("weavero-tabgroup-new-reader-window"), fn: () => {
                    try { closeFn(); } catch (er) {}
                    const p: any = live(); if (p) p._wvTabGroupMoveToNewWindow(win, groupID);
                } },
                { main: true, grp: false, tip: wvStr("weavero-tabgroup-new-main-window"), gapBefore: true, fn: () => {
                    try { closeFn(); } catch (er) {}
                    const p: any = live(); if (p) p._wvTabGroupMoveToNewMainWindow(win, groupID);
                } },
            ]));
        } catch (e) { Zotero.debug("[Weavero] _wvFillGroupMoveTargetPopup err: " + e); }
    }

    /** Right-click menu on a tabs-menu group row. Verb matches the group's
     *  state — an OPEN group is *moved* ("Move Group to ▸"), a SAVED group is
     *  *opened* ("Open Group in ▸") — and the submenu lists every open window
     *  (icons, the group's home disabled "(here)") plus New Reader / Main
     *  Window, the group-level twin of the tabs' Move Tab targets. */
    _wvTabsMenuGroupContext(win: any, panel: any, groupID: any, e: any) {
        try {
            const doc = win.document;
            let pop: any = doc.getElementById("wv-tgmenu-context");
            if (pop) pop.remove();                      // rebuild fresh each time
            pop = doc.createXULElement("menupopup");
            pop.id = "wv-tgmenu-context";
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const mk = (l10nID: string, fn: (p: any) => void) => {
                wvMenuItem(doc, { l10n: { id: l10nID }, onCommand: (ev: any) => {
                    ev.stopPropagation();
                    try { panel.hidePopup(); } catch (er) {}
                    const p: any = live();
                    if (p) fn(p);
                } }, pop);
            };
            mk("weavero-menu-group-rename", (p: any) => p._wvTabGroupPromptRename(win, groupID));
            pop.appendChild(doc.createXULElement("menuseparator"));
            // Verb by state: SAVED → "Open Group in ▸" (it reopens); OPEN →
            // "Move Group to ▸" (it relocates). The submenu mirrors the tabs'
            // Move Tab target list: every open window with its icon (the
            // group's home disabled "(here)"), then "New Window".
            const gRec: any = this._tabGroupsGet().find((x: any) => x.id === groupID);
            const isSaved = !!(gRec && gRec.saved) || this._wvTabGroupOpenCount(groupID) === 0;
            const sub = doc.createXULElement("menu");
            wvL10n(sub, "weavero-menu-group-move-to", { saved: isSaved ? "yes" : "no" });
            const subPop = doc.createXULElement("menupopup");
            sub.appendChild(subPop);
            this._wvFillGroupMoveTargetPopup(win, subPop, groupID, () => { try { panel.hidePopup(); } catch (er) {} });
            pop.appendChild(sub);
            pop.appendChild(doc.createXULElement("menuseparator"));
            // Save-and-close: park the group (tabs close, group stays reopenable).
            // Only meaningful for an OPEN group — a saved one is already closed.
            if (!isSaved) {
                mk("weavero-menu-group-save-close", (p: any) => p._wvTabGroupSaveAndClose(win, groupID));
            }
            mk("weavero-menu-group-delete", (p: any) => p._wvTabGroupCloseTabs(win, groupID));
            // Colour swatches inline (user request 2026-07-16) — the same
            // recolour the chip editor offers, without leaving the menu.
            // The shared row helper marks the current colour selected.
            try {
                pop.appendChild(doc.createXULElement("menuseparator"));
                try { (this as any)._ensureTabGroupStyles(doc); } catch (er) {}
                const row = this._wvTabGroupSwatchRow(doc.defaultView || win, (gRec && gRec.color) || "", (c: string) => {
                    try {
                        const p: any = live();
                        if (!p) return;
                        p._tabGroupUpdate(groupID, { color: c });
                        p._wvTabGroupApplyEverywhere();
                        try {
                            if (panel && typeof panel.refreshList === "function") panel.refreshList();
                            else if (panel) p._wvRegroupTabsMenu(panel);
                        } catch (er) {}
                        try { pop.hidePopup(); } catch (er) {}
                    } catch (er) {}
                });
                (row as any).style.padding = "6px 10px";
                pop.appendChild(row);
            } catch (er) {}
            (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
            pop.openPopupAtScreen(e.screenX, e.screenY, true);
        } catch (er) { Zotero.debug("[Weavero] _wvTabsMenuGroupContext err: " + er); }
    }

    /** Rename a tab group from the list-all-tabs group context menu —
     *  the shared prompt-style dialog WITH colour swatches (user
     *  request 2026-07-16; was a bare Services.prompt). Works for
     *  open, saved, and other-window groups alike (no live anchor
     *  node needed, unlike the chip editor _wvShowTabGroupEditor).
     *  Colour applies only on OK. */
    _wvTabGroupPromptRename(win: any, groupID: any) {
        try {
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g) return;
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            (this as any)._wvShowRenameDialog(win, {
                title: wvStr("weavero-tabgroup-rename-title"),
                name: g.name || "",
                placeholder: wvStr("weavero-tabgroup-rename-placeholder"),
                swatches: WV_GROUP_COLORS.map((c: any) => ({
                    // the colour the chip will show (nova's with Firefox-style tabs)
                    hex: this._tabGroupColorHex(c.id), selected: c.id === g.color, radius: "4px",
                })),
                onAccept: ({ name, swatchIndex }: any) => {
                    try {
                        const p: any = live();
                        if (!p) return;
                        const upd: any = { name: (name || "").trim() };
                        if (swatchIndex != null && WV_GROUP_COLORS[swatchIndex]) {
                            upd.color = WV_GROUP_COLORS[swatchIndex].id;
                        }
                        p._tabGroupUpdate(groupID, upd);
                        p._wvTabGroupApplyEverywhere();
                    } catch (e) {}
                },
            });
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupPromptRename err: " + e); }
    }

    /** Firefox-style nesting of the tabs-menu TAB ROWS: member tabs are
     *  clustered under an inline group header (color chip + name) and
     *  indented. Runs per library section so the library grouping is
     *  preserved. Re-built on every refreshList. */
    _wvTabsMenuNestGroupRows(panel: any) {
        try {
            const doc = panel.ownerDocument;
            const win = doc.defaultView;
            // Works on BOTH tabs menus: the main window's native panel and
            // the reader windows' Weavero-built clone (different list ids,
            // row attrs and tab models).
            const isReader = this._wvTabGroupIsReaderWin(win);
            const list = isReader
                ? panel.querySelector("#wv-wtl-list")
                : (panel._tabsList || panel.querySelector("#zotero-tabs-menu-list"));
            if (!list) return;
            const idAttr = isReader ? "data-wv-tab-id" : "data-tab-id";
            for (const h of list.querySelectorAll(".wv-tgrow-header")) h.remove();
            for (const r of list.querySelectorAll(".row.wv-tgrow-member")) r.classList.remove("wv-tgrow-member", "wv-tgrow-hidden");
            if (!this._getEnableTabGroups()) return;
            const groups = this._tabGroupsGet();
            if (!groups.length) return;
            const Z: any = win.Zotero_Tabs;
            if (!isReader && (!Z || !Z._tabs)) return;
            const groupOfRow = (row: any) => {
                let t: any = null;
                const id = row.getAttribute(idAttr);
                if (id) {
                    if (isReader) { const st = win._wvWT; t = st && st.tabs.find((x: any) => String(x.id) === String(id)); }
                    else { t = Z._tabs.find((x: any) => x && x.id === id); }
                } else if ((row as any)._wvSrcTabId != null && (row as any)._wvSrcWin) {
                    // Other-window / reader-window row (no native id) — resolve its
                    // tab in its OWN window so groups nest for EVERY window, not just
                    // the one the popup is open in.
                    t = (this as any)._wvTabObjInWin((row as any)._wvSrcWin, (row as any)._wvSrcTabId, (row as any)._wvSrcIsReader);
                }
                if (!t || (t as any)._wvGroupExcluded) return null;   // separate copy kept out
                const gid = this._wvTabGroupStamp(t);                  // per-tab membership
                return gid ? (groups.find((g: any) => g.id === gid && !(g as any).saved) || null) : null;
            };
            // Tab rows now live inside per-window wrappers (.wv-winscope) in the main
            // panel — and directly in the list for the reader clone. Scan EACH
            // container that holds rows, splitting into contiguous runs (library
            // sub-headers etc. break them) so a group nests within its library section.
            // A tab row is either a native row (data-tab-id) or a Weavero-built
            // other-window row (_wvSrcTabId) — group runs cover both.
            const isTabRow = (ch: any) => !!(ch && ch.classList && ch.classList.contains("row")
                && ((ch.getAttribute && ch.getAttribute(idAttr)) || (ch as any)._wvSrcTabId != null));
            const containers = new Set<any>();
            for (const r of list.querySelectorAll(".row")) { if (isTabRow(r) && r.parentElement) containers.add(r.parentElement); }
            if (!containers.size) containers.add(list);
            const sections: any[][] = [];
            for (const cont of containers) {
                let cur: any[] = [];
                for (const ch of [...cont.children]) {
                    if (isTabRow(ch)) cur.push(ch);
                    else if (cur.length) { sections.push(cur); cur = []; }
                }
                if (cur.length) sections.push(cur);
            }
            // The LIST has its own expand/collapse state, independent of the
            // strip; a group starts out matching its strip state, then the
            // header's twisty toggles it list-only (per window).
            const collMap: Map<string, boolean> =
                (win._wvTGListCollapsed = win._wvTGListCollapsed || new Map());
            for (const rows of sections) {
                const byGroup = new Map<string, { g: any; members: any[] }>();
                for (const r of rows) {
                    const g = groupOfRow(r);
                    if (!g) continue;
                    if (!byGroup.has(g.id)) byGroup.set(g.id, { g, members: [] });
                    byGroup.get(g.id)!.members.push(r);
                }
                for (const { g, members } of byGroup.values()) {
                    if (!members.length) continue;
                    const gid = g.id;
                    const listCollapsed = collMap.has(gid) ? !!collMap.get(gid) : !!g.collapsed;
                    const header = wvHtmlEl(doc, "div");
                    header.className = "wv-tgrow-header";
                    // Drag source: drag this inline group header onto another window
                    // (in the popup) to move the whole group there.
                    (header as any)._wvGroupId = gid;
                    header.setAttribute("draggable", "true");
                    // Chip first, left-aligned with the tab icons of
                    // ungrouped rows (header padding tuned to the measured
                    // icon offset); twisty sits at the far right.
                    const chip = wvHtmlEl(doc, "span");
                    chip.className = "wv-tgrow-chip";
                    chip.style.background = this._tabGroupColorHex(g.color);
                    header.appendChild(chip);
                    const name = wvHtmlEl(doc, "span");
                    name.textContent = g.name || wvStr("weavero-tabgroup-unnamed");
                    header.appendChild(name);
                    // Open-member count, like the library headers' counts.
                    const count = wvHtmlEl(doc, "span");
                    count.className = "wv-tgrow-count";
                    count.textContent = String(members.length);
                    header.appendChild(count);
                    const twisty = wvHtmlEl(doc, "span");
                    twisty.className = "wv-tgrow-twisty";
                    twisty.textContent = listCollapsed ? "▸" : "▾";
                    header.appendChild(twisty);
                    // Click toggles the LIST-side collapse only (the strip
                    // keeps its own state); the right-click menu carries the
                    // open/focus actions.
                    header.addEventListener("click", (e: any) => {
                        try {
                            e.stopPropagation();
                            // A group the filter drew open (_wvTmScopes: stored
                            // collapsed, `data-wv-filter-open`) folds on screen
                            // only: writing the stored state the other way moved
                            // nothing (review 2026-12-12; guard
                            // tabs-menu-scope-twisty.spec.js).
                            if (header.getAttribute("data-wv-filter-open") === "true") {
                                const fold = !members.some((m) => m.classList.contains("wv-tgrow-hidden"));
                                twisty.textContent = fold ? "▸" : "▾";
                                for (const m of members) m.classList.toggle("wv-tgrow-hidden", fold);
                                return;
                            }
                            const cur = collMap.has(gid) ? !!collMap.get(gid) : !!g.collapsed;
                            const next = !cur;
                            collMap.set(gid, next);
                            twisty.textContent = next ? "▸" : "▾";
                            for (const m of members) m.classList.toggle("wv-tgrow-hidden", next);
                        } catch (er) {}
                    });
                    header.addEventListener("contextmenu", (e: any) => {
                        try {
                            e.preventDefault(); e.stopPropagation();
                            const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (p) p._wvTabsMenuGroupContext(win, panel, gid, e);
                        } catch (er) {}
                    });
                    const cont = members[0].parentElement;
                    cont.insertBefore(header, members[0]);
                    let anchor: any = header;
                    for (const m of members) {
                        m.classList.add("wv-tgrow-member");
                        if (listCollapsed) m.classList.add("wv-tgrow-hidden");
                        cont.insertBefore(m, anchor.nextSibling);
                        anchor = m;
                    }
                }
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabsMenuNestGroupRows err: " + e); }
    }

    /** "Tab Groups" section appended to Zotero's tabs-menu panel (the
     *  List-All-Tabs equivalent): one row per group with its color, name and
     *  open count. Click: focus the group if any tab is open, else reopen
     *  its saved tabs in this window. Re-built on every refreshList. */
    _wvTabsMenuGroupsSection(panel: any) {
        try {
            // Nest the tab rows themselves first (Firefox layout), then
            // append the groups summary section at the bottom.
            try { this._wvTabsMenuNestGroupRows(panel); } catch (e) {}
            const doc = panel.ownerDocument;
            const win = doc.defaultView;
            const isReaderPanel = this._wvTabGroupIsReaderWin(win);
            const list = isReaderPanel
                ? panel.querySelector("#wv-wtl-list")
                : (panel._tabsList || panel.querySelector("#zotero-tabs-menu-list"));
            if (!list) return;
            for (const el of list.querySelectorAll(".wv-tgmenu-header, .wv-tgmenu-row, .wv-tgmenu-scope")) el.remove();
            if (!this._getEnableTabGroups()) return;
            // SAVED groups only (user request 2026-07-15): the live groups
            // already show as chips and inside the window lists — the
            // bottom section is for parked groups, and its point is seeing
            // a group's CONTENT before reopening it. Same anatomy as the
            // saved-windows boxes: a collapsed-by-default box per group,
            // member tab rows inside, ↗ to reopen.
            const groups = this._tabGroupsGet().filter((g: any) => (g as any).saved);
            if (!groups.length) return;
            this._ensureTabGroupStyles(doc);
            try { (this as any)._wvEnsureSavedWindowStyles(doc); } catch (e) {}
            const header = wvHtmlEl(doc, "div");
            header.className = "wv-tgmenu-header";
            header.textContent = wvStr("weavero-tabgroup-saved-header");
            list.appendChild(header);
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const sections: any[] = [];
            for (const g of groups) {
                const tabs: any[] = [];
                for (const m of (g.members || [])) {
                    try {
                        const id = Zotero.Items.getIDFromLibraryAndKey(m.libraryID, m.itemKey);
                        // Per member (lib/tabs-rows.ts): a member in a library not
                        // loaded yet is listed from its stored title, not dropped.
                        const got = id ? wvTabsMenuItemOf(id) : null;
                        if (!got) continue;
                        const item: any = got === "unloaded" ? null : got;
                        tabs.push({
                            ...(item ? { item } : wvTabsMenuUnloadedRow(id, m.title)),
                            title: item ? item.getDisplayTitle() : String(m.title || m.itemKey || ""),
                            // Additive single-document open — the group stays parked.
                            onClick: () => {
                                (async () => {
                                    try {
                                        let it: any = item || await Zotero.Items.getAsync(id);
                                        if (it.isNote && it.isNote()) {
                                            const mw: any = Zotero.getMainWindow();
                                            if (mw && mw.ZoteroPane) mw.ZoteroPane.openNote(it.id, { openInWindow: false });
                                            return;
                                        }
                                        if (it.isRegularItem && it.isRegularItem()) it = await it.getBestAttachment();
                                        if (it && it.attachmentReaderType) {
                                            await (Zotero.Reader as any).open(it.id, null, { openInWindow: false, allowDuplicate: true });
                                        }
                                    } catch (er) { Zotero.logError(er as Error); }
                                })();
                            },
                        });
                    } catch (er) {}
                }
                sections.push({
                    // kind:"main" only satisfies the shared renderer;
                    // iconType:"none" suppresses its window glyph — a
                    // group isn't a window, the colour dot is its mark.
                    label: g.name || wvStr("weavero-tabgroup-unnamed"), tabs, kind: "main",
                    iconType: "none",
                    gid: g.id, hex: this._tabGroupColorHex(g.color),
                });
            }
            // Collapsed by default, expandable — seeded once per session so
            // the user's expansion sticks (same pattern as saved windows).
            const p0: any = this as any;
            p0._wvSavedGrpSeeded = p0._wvSavedGrpSeeded || new Set();
            p0._wvTabsMenuCollapsedWindows = p0._wvTabsMenuCollapsedWindows || new Set();
            for (const sec of sections) {
                const key = "savedgrp|" + sec.label;
                if (!p0._wvSavedGrpSeeded.has(key)) {
                    p0._wvSavedGrpSeeded.add(key);
                    p0._wvTabsMenuCollapsedWindows.add(key);
                }
            }
            const already = list.querySelectorAll(".wv-tgmenu-scope").length;
            (this as any)._wvTabsMenuRenderSections(doc, list, panel, sections,
                { header: "wv-tgmenu-winhdr", row: "wv-tgmenu-tabrow", lib: "wv-tgmenu-liblbl", scope: "wv-tgmenu-scope" },
                "savedgrp");
            const scopes = [...list.querySelectorAll(".wv-tgmenu-scope")].slice(already);
            scopes.forEach((scope: any, i: number) => {
                const sec: any = sections[i];
                if (!sec) return;
                scope.classList.add("wv-savedwin-scope");   // parked look (dim, brighten on hover)
                const hdr = scope.querySelector(".wv-tgmenu-winhdr");
                if (!hdr) return;
                // Group colour dot (outline = saved), before the label.
                const dot = wvHtmlEl(doc, "span");
                dot.className = "wv-tgmenu-dot";
                dot.style.background = "transparent";
                dot.style.border = "2px solid " + sec.hex;
                hdr.insertBefore(dot, hdr.firstChild);
                // Drag identities: drop a tab row here to join the group;
                // drag the box header to move the group to another window.
                (hdr as any)._wvGroupId = sec.gid;
                hdr.setAttribute("draggable", "true");
                // ↗ reopens the whole group.
                const btn = wvHtmlEl(doc, "span", "wv-savedwin-reopen", "↗");
                btn.setAttribute("title", wvStr("weavero-tabgroup-reopen"));
                btn.addEventListener("click", (e: any) => {
                    try {
                        e.stopPropagation(); e.preventDefault();
                        try { panel.hidePopup(); } catch (er) {}
                        const p: any = live();
                        if (!p) return;
                        if (p._wvTabGroupIsReaderWin(win)) p._wvTabGroupReopenInReader(win, sec.gid);
                        else p._wvTabGroupReopen(win, sec.gid);
                    } catch (er) {}
                });
                hdr.appendChild(btn);
                // Firefox-style right-click, unchanged.
                hdr.addEventListener("contextmenu", (e: any) => {
                    try {
                        e.preventDefault(); e.stopPropagation();
                        const p: any = live();
                        if (p) p._wvTabsMenuGroupContext(win, panel, sec.gid, e);
                    } catch (er) {}
                });
            });
        } catch (e) { Zotero.debug("[Weavero] _wvTabsMenuGroupsSection err: " + e); }
    }

    // ---- Panels (picker + editor) --------------------------------------------

    /** A reusable XUL panel with an HTML body div. One per window per id. */
    // ---- Hover preview (Firefox-style) ---------------------------------------
    // Hovering a COLLAPSED group's chip pops a list of its tabs after a short
    // delay; clicking an entry selects that tab. Expanded groups already show
    // their tabs in the strip, so no preview there.

    _wvTabGroupHoverEnter(win: any, groupID: any, chip: any) {
        try {
            if (!this._getEnableTabGroups()) return;
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g || !g.collapsed) return;
            if ((this as any)._wvGroupDrag || win._wvTabGroupDragTabID != null) return;   // not mid-drag
            this._wvTabGroupHoverCancel(win);
            if (win._wvTGHoverHideTimer) { win.clearTimeout(win._wvTGHoverHideTimer); win._wvTGHoverHideTimer = null; }
            win._wvTGHoverTimer = win.setTimeout(() => {
                try { this._wvTabGroupShowHoverPreview(win, groupID, chip); } catch (e) {}
            }, 300);
        } catch (e) {}
    }

    _wvTabGroupHoverLeave(win: any) {
        try {
            this._wvTabGroupHoverCancel(win);
            // Grace period — moving onto the panel keeps it open.
            win._wvTGHoverHideTimer = win.setTimeout(() => {
                try { if (!win._wvTGHoverInPanel) this._wvTabGroupHideHoverPreview(win); } catch (e) {}
            }, 250);
        } catch (e) {}
    }

    _wvTabGroupHoverCancel(win: any) {
        try { if (win._wvTGHoverTimer) { win.clearTimeout(win._wvTGHoverTimer); win._wvTGHoverTimer = null; } } catch (e) {}
    }

    _wvTabGroupShowHoverPreview(win: any, groupID: any, chip: any) {
        try {
            const doc = win.document;
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g || !g.collapsed) return;
            if (!chip || !chip.isConnected) return;
            const isReader = this._wvTabGroupIsReaderWin(win);
            // The group's open tabs in THIS window (STAMPED, per-tab), display order.
            const entries: Array<{ id: any; title: string; itemID?: any }> = [];
            if (isReader && win._wvWT) {
                for (const t of win._wvWT.tabs) {
                    if (this._wvTabGroupStamp(t) === g.id) {
                        entries.push({ id: t.id, title: (this as any)._wvWTTabTitle(t) || "", itemID: t.itemID });
                    }
                }
            } else if (win.Zotero_Tabs) {
                for (const t of win.Zotero_Tabs._tabs) {
                    if (this._wvTabGroupStamp(t) === g.id) {
                        entries.push({ id: t.id, title: t.title || "", itemID: t.data && t.data.itemID });
                    }
                }
            }
            if (!entries.length) return;
            const panel = this._wvTabGroupEnsurePanel(win, "wv-tab-group-preview");
            panel.setAttribute("noautofocus", "true");          // hover UI — never steal focus
            // noautohide: the preview's lifetime is governed entirely by our
            // hover enter/leave logic, and it must be able to appear ABOVE an
            // open editor panel without rolling it up (native-tab behavior:
            // the tooltip still shows over an open context menu).
            panel.setAttribute("noautohide", "true");
            // noautohide panels default to level="parent", which stacks them
            // BELOW regular popups — the re-hovered preview must appear ON
            // TOP of the open editor panel (native tooltip-over-menu order).
            panel.setAttribute("level", "top");
            if (!(panel as any)._wvHoverWired) {
                (panel as any)._wvHoverWired = true;
                panel.addEventListener("mouseenter", () => { win._wvTGHoverInPanel = true; });
                panel.addEventListener("mouseleave", () => {
                    win._wvTGHoverInPanel = false;
                    try {
                        const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (p) p._wvTabGroupHideHoverPreview(win);
                    } catch (e) {}
                });
            }
            const body = panel.querySelector(".wv-tg-panel-body");
            while (body.firstChild) body.removeChild(body.firstChild);
            const hex = this._tabGroupColorHex(g.color);
            // Full group NAME at the top — the strip chip truncates long
            // names; the preview is where it can be read in full (user
            // request 2026-07-15). Wraps rather than truncating.
            {
                const titleRow = wvHtmlEl(doc, "div", "wv-tg-preview-head");
                const tdot = wvHtmlEl(doc, "span", "wv-tgmenu-dot");
                tdot.style.background = hex;
                titleRow.appendChild(tdot);
                wvHtmlEl(doc, "span", undefined, g.name || wvStr("weavero-tabgroup-unnamed"), titleRow);
                // Tab count, right-aligned — same figure as the chip badge.
                wvHtmlEl(doc, "span", "wv-tg-preview-count", String(entries.length), titleRow);
                body.appendChild(titleRow);
            }
            for (const en of entries) {
                const row = wvHtmlEl(doc, "div");
                row.className = "wv-tg-preview-row";
                // The tab's own file-type icon (same direct-img builder as
                // the relations popup, so it renders in reader windows too);
                // colored dot only as fallback.
                let iconEl: any = null;
                try {
                    const it: any = en.itemID != null ? Zotero.Items.get(en.itemID) : null;
                    if (it) {
                        // Link-mode-AWARE icon name (no skipLinkMode arg), so
                        // a linked attachment shows the same link-decorated
                        // glyph as its tab in the strip.
                        const iname = (typeof it.getItemTypeIconName === "function")
                            ? it.getItemTypeIconName() : "document";
                        iconEl = (this as any)._makeItemTypeIcon(doc, win, iname);
                        iconEl.classList.add("wv-tg-preview-icon");
                        // Group-library badge, mirroring the strip's tab-icon
                        // overlay (an <img> can't host ::after — wrap it).
                        try {
                            const lib: any = Zotero.Libraries.get(it.libraryID);
                            if (lib && lib.libraryType === "group"
                                    && (this as any)._getEnableGroupLibraryGlyph
                                    && (this as any)._getEnableGroupLibraryGlyph()) {
                                const wrap = wvHtmlEl(doc, "span", "wv-tg-preview-iconwrap");
                                wrap.appendChild(iconEl);
                                iconEl = wrap;
                            }
                        } catch (e) {}
                    }
                } catch (e) {}
                if (!iconEl) {
                    iconEl = wvHtmlEl(doc, "span");
                    iconEl.className = "wv-tg-preview-dot";
                    iconEl.style.background = hex;
                }
                row.appendChild(iconEl);
                wvHtmlEl(doc, "span", "wv-tg-preview-title", en.title, row);
                row.addEventListener("click", (ev: any) => {
                    try {
                        ev.stopPropagation();
                        const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (!p) return;
                        if (isReader) p._wvWTSwitch(win, en.id, { fetch: true });
                        else if (win.Zotero_Tabs) win.Zotero_Tabs.select(en.id);
                        p._wvTabGroupHideHoverPreview(win);
                    } catch (er) {}
                });
                body.appendChild(row);
            }
            panel.openPopup(chip, "after_start", 0, 4, false, false);
        } catch (e) {}
    }

    _wvTabGroupHideHoverPreview(win: any) {
        try {
            if (win._wvTGHoverHideTimer) { win.clearTimeout(win._wvTGHoverHideTimer); win._wvTGHoverHideTimer = null; }
            win._wvTGHoverInPanel = false;
            const panel = win.document.getElementById("wv-tab-group-preview");
            if (panel && typeof (panel as any).hidePopup === "function") (panel as any).hidePopup();
        } catch (e) {}
    }

    _wvTabGroupEnsurePanel(win: any, id: string) {
        const doc = win.document;
        let panel = doc.getElementById(id);
        if (panel) return panel;
        panel = doc.createXULElement("panel");
        panel.id = id;
        panel.setAttribute("type", "arrow");
        const body = wvHtmlEl(doc, "div");
        body.className = "wv-tg-panel-body";
        panel.appendChild(body);
        let popupset = doc.querySelector("popupset");
        if (!popupset) {
            popupset = doc.createXULElement("popupset");
            doc.documentElement.appendChild(popupset);
        }
        popupset.appendChild(panel);
        return panel;
    }

    /** Drag-to-move for a XUL panel: grab `.wv-tg-title` / `.wv-tg-info`
     *  (they're inert text — inputs/buttons/rows stay clickable).
     *  Wired ONLY for the Manage Window card (user decision 2026-07-16:
     *  the group chip editor opened from the tab strip doesn't need it;
     *  the window card can cover what you're renaming it after). */
    _wvMakePanelDraggable(win: any, panel: any) {
        if ((panel as any)._wvDragWired) return;
        (panel as any)._wvDragWired = true;
        panel.addEventListener("mousedown", (e: any) => {
            try {
                if (e.button !== 0) return;
                const handle = e.target && e.target.closest
                    && e.target.closest(".wv-tg-title, .wv-tg-info");
                if (!handle) return;
                e.preventDefault();
                // moveTo takes CSS SCREEN coordinates and its margin
                // handling cancels out (verified in nsMenuPopupFrame::
                // MoveTo — margin subtracted, re-added at SetPopupPosition),
                // so target = start rect + pointer delta. NOTE the
                // reposition is SCHEDULED (reflow), so never re-measure
                // the rect synchronously to "calibrate" — that read stale
                // values and sent the panel flying (2026-07-16).
                const rect = panel.getOuterScreenRect();
                const offX = e.screenX - rect.left;
                const offY = e.screenY - rect.top;
                const onMove = (mv: any) => {
                    try { panel.moveTo(mv.screenX - offX, mv.screenY - offY); } catch (er) {}
                };
                const onUp = () => {
                    try { win.removeEventListener("mousemove", onMove, true); } catch (er) {}
                    try { win.removeEventListener("mouseup", onUp, true); } catch (er) {}
                };
                win.addEventListener("mousemove", onMove, true);
                win.addEventListener("mouseup", onUp, true);
            } catch (er) {}
        });
        // The grabbable lines advertise it.
        try {
            const style = panel.ownerDocument.getElementById("wv-tg-drag-style");
            if (!style) {
                const st = wvHtmlEl(panel.ownerDocument, "style");
                st.id = "wv-tg-drag-style";
                st.textContent = "#wv-window-editor .wv-tg-title, #wv-window-editor .wv-tg-info { cursor: move; }";
                (panel.ownerDocument.head || panel.ownerDocument.documentElement).appendChild(st);
            }
        } catch (e) {}
    }

    _wvTabGroupSwatchRow(win: any, selected: string, onPick: (c: string) => void) {
        const doc = win.document;
        const row = wvHtmlEl(doc, "div", "wv-tg-swatches");
        for (const c of WV_GROUP_COLORS) {
            const sw = wvHtmlEl(doc, "div", "wv-tg-swatch" + (c.id === selected ? " wv-selected" : ""));
            sw.style.background = this._tabGroupColorHex(c.id);   // what the chip will show
            sw.setAttribute("title", wvStr("weavero-tabgroup-color", { color: c.id }));
            sw.addEventListener("click", () => {
                try {
                    for (const x of row.querySelectorAll(".wv-tg-swatch")) x.classList.remove("wv-selected");
                    sw.classList.add("wv-selected");
                    onPick(c.id);
                } catch (e) {}
            });
            row.appendChild(sw);
        }
        return row;
    }

    /** Chip right-click editor: rename / recolor / ungroup / close group. */
    _wvShowTabGroupEditor(win: any, groupID: any, anchorNode: any) {
        try {
            // Native-tab interaction protocol: opening the right-click window
            // DISMISSES the hover window (a fresh hover may re-show it on top
            // later; it hides again on mouse-out — see _wvTabGroupHoverLeave).
            try { this._wvTabGroupHoverCancel(win); this._wvTabGroupHideHoverPreview(win); } catch (e) {}
            const doc = win.document;
            const g = this._tabGroupsGet().find((x: any) => x.id === groupID);
            if (!g) return;
            const panel = this._wvTabGroupEnsurePanel(win, "wv-tab-group-editor");
            const body = panel.querySelector(".wv-tg-panel-body");
            while (body.firstChild) body.removeChild(body.firstChild);

            // Firefox's "Manage tab group" panel layout (MJT 2026-10-07, the
            // Firefox 143 card side by side): the colour swatches first, the
            // name field right under them (placeholder, no label, no
            // heading), then the menu-style action rows with the destructive
            // one set apart -- what the user came for is at the top. The
            // context line (status, tab count, owning window; user request
            // 2026-07-16) is a muted FOOTER. Guard: test/tab-group-editor.spec.js.
            body.appendChild(this._wvTabGroupSwatchRow(win, g.color, (c: string) => {
                this._tabGroupUpdate(groupID, { color: c });
                this._wvTabGroupApplyEverywhere();
            }));

            const nameRow = wvHtmlEl(doc, "div", "wv-tg-row");
            const input = wvHtmlEl(doc, "input");
            input.className = "wv-tg-name-input";
            input.value = g.name || "";
            input.setAttribute("placeholder", wvStr("weavero-tabgroup-name-placeholder"));
            input.addEventListener("change", () => {
                this._tabGroupUpdate(groupID, { name: input.value });
                this._wvTabGroupApplyEverywhere();
            });
            input.addEventListener("keydown", (e: any) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    this._tabGroupUpdate(groupID, { name: input.value });
                    try { panel.hidePopup(); } catch (er) {}
                    this._wvTabGroupApplyEverywhere();
                }
            });
            nameRow.appendChild(input);
            body.appendChild(nameRow);

            const mkSep = () => {
                wvHtmlEl(doc, "div", "wv-tg-sep", undefined, body);
            };
            const mkItem = (label: string, fn: () => void, danger?: boolean) => {
                const row = wvHtmlEl(doc, "div", "wv-tg-menuitem" + (danger ? " wv-danger" : ""), label);
                row.addEventListener("click", () => {
                    try { panel.hidePopup(); } catch (e) {}
                    try { fn(); } catch (e) {}
                });
                body.appendChild(row);
            };

            mkSep();
            // "Move group to ▸" — a flyout menupopup with the full move-target
            // list (every open window + New Reader/Main Window), shared with
            // the tabs-menu group context submenu. The row itself must NOT
            // close the editor panel (mkItem would), so it's built by hand.
            try {
                const mvRow = wvHtmlEl(doc, "div", "wv-tg-menuitem");
                mvRow.style.display = "flex";
                mvRow.style.justifyContent = "space-between";
                mvRow.style.alignItems = "center";
                const mvLabel = wvHtmlEl(doc, "span", undefined, wvStr("weavero-menu-groupeditor-move-to"));
                const mvArrow = wvHtmlEl(doc, "span", undefined, "▸");
                mvArrow.style.opacity = "0.6";
                mvRow.appendChild(mvLabel); mvRow.appendChild(mvArrow);
                let mvPop: any = doc.getElementById("wv-tg-move-targets");
                if (mvPop) mvPop.remove();               // rebuild fresh each time
                mvPop = doc.createXULElement("menupopup");
                mvPop.id = "wv-tg-move-targets";
                this._wvFillGroupMoveTargetPopup(win, mvPop, groupID, () => { try { panel.hidePopup(); } catch (e) {} });
                (doc.querySelector("popupset") || doc.documentElement).appendChild(mvPop);
                const openFlyout = () => { try { mvPop.openPopup(mvRow, "end_before", 0, 0, false, false); } catch (e) {} };
                mvRow.addEventListener("click", openFlyout);
                mvRow.addEventListener("mouseenter", openFlyout);
                body.appendChild(mvRow);
                // Hover-away must close the flyout like a native submenu
                // (user report 2026-07-15) — at NATIVE timing: Gecko
                // schedules the close after the SubmenuDelay (see
                // _wvSubmenuDelay) and cancels it when the cursor reaches
                // the popup or returns to its row, so a diagonal move into
                // the flyout can cross other editor rows. Immediate close
                // felt too fast (user follow-up). The editor panel closing
                // still takes the flyout down at once.
                let flyCloseTimer: any = null;
                const cancelFlyClose = () => {
                    if (flyCloseTimer) { try { win.clearTimeout(flyCloseTimer); } catch (er) {} flyCloseTimer = null; }
                };
                body.addEventListener("mouseover", (ev: any) => {
                    try {
                        const row = ev.target && ev.target.closest && ev.target.closest(".wv-tg-menuitem");
                        if (!row) return;
                        if (row === mvRow) { cancelFlyClose(); return; }
                        if ((mvPop.state === "open" || mvPop.state === "showing") && !flyCloseTimer) {
                            const lp2: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            const delayMs = (lp2 && lp2._wvSubmenuDelay) ? lp2._wvSubmenuDelay() : 300;
                            flyCloseTimer = win.setTimeout(() => {
                                flyCloseTimer = null;
                                try {
                                    if (mvPop.state === "open" || mvPop.state === "showing") mvPop.hidePopup();
                                } catch (er) {}
                            }, delayMs);
                        }
                    } catch (er) {}
                });
                mvPop.addEventListener("mouseover", () => { try { cancelFlyClose(); } catch (er) {} }, true);
                panel.addEventListener("popuphidden", () => { try { cancelFlyClose(); mvPop.hidePopup(); } catch (er) {} }, { once: true });
            } catch (e) {}
            // "Copy N links in group" — zotero://open links for every member that has one
            // (Weavero's copy-link feature), like Firefox's copy-links entry.
            if ((this as any)._getEnableCopyItemLink && (this as any)._getEnableCopyItemLink()) {
                const memberItems: any[] = [];
                for (const m of (g.members || [])) {
                    try {
                        const it: any = Zotero.Items.getByLibraryAndKey(m.libraryID, m.itemKey);
                        if (it) memberItems.push(it);
                    } catch (e) {}
                }
                // The links, not the members: one without a file has none to copy.
                const self = this as any;
                const count = self._wvItemLinks(memberItems, "open").length;
                if (count) {
                    mkItem(wvStr("weavero-menu-groupeditor-copy-links", { count }),
                        () => { try { self._copyItemLinks(memberItems, "open"); } catch (e) {} });
                }
            }
            mkItem(wvStr("weavero-menu-groupeditor-save-close"),
                () => this._wvTabGroupSaveAndClose(win, groupID));
            mkItem(wvStr("weavero-menu-groupeditor-ungroup"),
                () => { this._tabGroupDelete(groupID); this._wvTabGroupApplyEverywhere(); });
            mkSep();
            mkItem(wvStr("weavero-menu-groupeditor-delete"),
                () => this._wvTabGroupCloseTabs(win, groupID), true);

            // Footer: status, tab count, owning window -- information, so it
            // sits below the actions.
            try {
                const openCount = this._wvTabGroupOpenCount(groupID);
                const isActive = openCount > 0 && !g.saved;
                const count = isActive ? openCount : ((g.members || []).length);
                const homeWin = isActive ? this._wvTabGroupHomeWin(groupID) : null;
                const winName = homeWin
                    ? ((this as any)._wvWindowCustomTitle(homeWin)
                        || (this as any)._wvWindowDefaultName(homeWin))
                    : null;
                mkSep();
                const info = wvHtmlEl(doc, "div");
                info.className = "wv-tg-info wv-tg-footer";
                info.textContent = wvStr("weavero-tabgroup-status", { state: isActive ? "active" : "saved" })
                    + " · " + wvStr("weavero-tabs-tab-count", { count })
                    + (winName ? " · " + wvStr("weavero-tabgroup-home-window", { name: winName }) : "");
                body.appendChild(info);
            } catch (e) {}

            // Focus the name box as soon as the panel is up so the user can
            // type the group name immediately (esp. right after New Group).
            panel.addEventListener("popupshown", () => {
                try { input.focus(); input.select(); } catch (e) {}
            }, { once: true });
            panel.openPopup(anchorNode, "after_start", 0, 2, false, false);
        } catch (e) { Zotero.debug("[Weavero] _wvShowTabGroupEditor err: " + e); }
    }

    // ---- Tab context menu entries ---------------------------------------------

    /** A 12px group-colour dot for menus. `outline` draws the SAVED-group
     *  variant — a hollow ring (transparent centre + coloured stroke), matching
     *  the tabs-menu list's saved-group dot; otherwise a filled circle. */
    _wvTabGroupDotImage(hex: string, outline?: boolean) {
        const circle = outline
            ? '<circle cx="6" cy="6" r="4" fill="none" stroke="' + hex + '" stroke-width="2"/>'
            : '<circle cx="6" cy="6" r="5" fill="' + hex + '"/>';
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12">'
            + circle + '</svg>';
        return "data:image/svg+xml," + encodeURIComponent(svg);
    }

    // ---- Multi-select (Ctrl / Shift + click) ---------------------------------
    // Firefox-style: accel+click toggles a tab in/out of the selection,
    // shift+click selects the range from the ACTIVE tab, a plain click clears.
    // The selection only feeds the group commands ("Add N Tabs to Group"),
    // so it lives here rather than in tabs.ts.

    /** Wire the multi-select listeners on a main window's tab bar. Keyed +
     *  delegate-based (same pattern as _wvWireTabGroupDnD) so plugin reloads
     *  re-wire cleanly and handlers always resolve the LIVE plugin. */
    _wvWireTabMultiSel(win: any) {
        try {
            const container = win.document.getElementById("tab-bar-container");
            if (!container) return;
            const tag = (this as any)._wvWireTag();
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const onMouseDown = (e: any) => { const p: any = live(); if (p) p._wvTabMultiSelMouseDown(win, e); };
            const onClick = (e: any) => { const p: any = live(); if (p) p._wvTabMultiSelClick(win, e); };
            wvListen(container, "tabMultiSel:mousedown", "mousedown", onMouseDown, true, tag);
            wvListen(container, "tabMultiSel:click", "click", onClick, true, tag);
            win._wvTabMultiSelOff = () => {
                wvUnlisten(container, "tabMultiSel:mousedown");
                wvUnlisten(container, "tabMultiSel:click");
            };
        } catch (e) {}
    }

    /** The tab under a pointer event: a `.tab` node, or a pinned MIRROR (the
     *  visible face of a loose pin -- "I cannot select 2 pinned tabs", MJT
     *  2026-10-16). Returns {el, id} or null. */
    _wvTabMultiSelHit(e: any) {
        const t = e && e.target && e.target.closest && e.target.closest(".tab[data-id]");
        if (t) return { el: t, id: t.getAttribute("data-id") };
        const m = e && e.target && e.target.closest && e.target.closest(".wv-pinned-mirror[data-tab-id]");
        return m ? { el: m, id: m.getAttribute("data-tab-id") } : null;
    }

    // One behaviour over the two surfaces (WV_TABSEL_MAIN / WV_TABSEL_READER,
    // the module-level models; survey 2026-10-06 §4 main / reader twins,
    // 2026-10-21): the five `_wvTabMultiSel*` and the five `_wvWTMultiSel*`
    // methods below are wrappers.

    /** Capture-phase mousedown: modifier presses build the selection and are
     *  swallowed so the surface doesn't also switch tabs; a plain press clears. */
    _wvTabSelMouseDown(win: any, e: any, m: WvTabSelModel) {
        try {
            if (e.button !== 0) return;             // left only -- right-click keeps the selection for the menu
            const hit = m.hit(this, e);
            if (!hit) return;
            const accel = wvAccelAny(e);
            try { if (m.trace) m.trace(this, win, hit, e, accel); } catch (eT) {}
            if (!accel && !e.shiftKey) {
                const sel = win[m.key];
                // Pressing a SELECTED tab may be the start of a multi-tab drag:
                // keep the selection; a true click (drags suppress the click
                // event) clears it in the click handler instead.
                if (sel && sel.size && !sel.has(hit.id)) { sel.clear(); this._wvTabSelSync(win, m); }
                return;                              // the surface handles the plain press
            }
            // Capture-phase stop: neither Zotero's tab nor the mirror's own
            // mousedown select runs for a modifier press.
            e.preventDefault(); e.stopPropagation();
            const id = hit.id;
            if (!id || !m.groupable(id)) return;
            if (!win[m.key]) win[m.key] = new Set();
            const sel = win[m.key];
            const active = m.active(win);
            if (accel) {
                // The ACTIVE tab is implicitly part of a fresh selection
                // (Firefox behaviour), and accel-clicking it keeps it selected.
                if (!sel.size && active && m.groupable(active)) sel.add(active);
                if (id !== active) {
                    if (sel.has(id)) sel.delete(id); else sel.add(id);
                }
            } else {
                // Shift: the range between the active tab and the clicked one.
                const ids = m.ids(win);
                let a = active ? ids.indexOf(active) : -1;
                let b = ids.indexOf(id);
                if (b < 0) return;
                if (a < 0) a = b;
                if (a > b) { const t = a; a = b; b = t; }
                for (let i = a; i <= b; i++) if (m.groupable(ids[i])) sel.add(ids[i]);
            }
            this._wvTabSelSync(win, m);
        } catch (er) {}
    }

    /** Swallow the click paired with a modifier press (selection already
     *  happened on mousedown); a PLAIN click on a tab clears the selection --
     *  this never fires after a drag (drags suppress click), which is what
     *  lets a press-and-drag on a selected tab keep the selection. */
    _wvTabSelClick(win: any, e: any, m: WvTabSelModel) {
        try {
            const hit = m.hit(this, e);
            if (!hit) return;
            if (wvAccelAny(e) || e.shiftKey) {
                e.preventDefault(); e.stopPropagation();
                return;
            }
            const sel = win[m.key];
            if (sel && sel.size) { sel.clear(); this._wvTabSelSync(win, m); }
        } catch (er) {}
    }

    /** Mirror the selection set onto .wv-multisel classes (idempotent). First,
     *  a tab the bar's filter hides leaves the selection, whatever put it there
     *  -- a Shift range over it, the active tab of a fresh selection, a filter
     *  chosen since: nobody acts on tabs they do not see (tabsel141,
     *  2026-12-23). For good, as a row the search leaves out of Zotero's items
     *  list (itemTree.jsx _restoreSelection). The tabs of a FOLDED group stay,
     *  on purpose: the group's chip stands in the bar for them. */
    _wvTabSelSync(win: any, m: WvTabSelModel) {
        try {
            const sel = win[m.key];
            if (sel && sel.size && m.hidden) for (const id of m.hidden(win)) sel.delete(id);
            for (const [el, id] of m.elements(win)) {
                const want = !!(sel && sel.has(id));
                if (el.classList.contains("wv-multisel") !== want) el.classList.toggle("wv-multisel", want);
            }
        } catch (e) {}
    }

    _wvTabSelClear(win: any, m: WvTabSelModel) {
        try {
            if (win[m.key]) win[m.key].clear();
            this._wvTabSelSync(win, m);
        } catch (e) {}
    }

    /** The tab IDs a group command should operate on: the whole selection when
     *  the context-menu tab is part of it, else just that tab. Tab-bar order,
     *  stale IDs dropped. */
    _wvTabSelTargets(win: any, tabID: any, m: WvTabSelModel): string[] {
        const sid = String(tabID);
        try {
            const sel = win[m.key];
            if (sel && sel.size > 1 && sel.has(sid)) {
                const ids = m.ids(win).filter((id: string) => sel.has(id));
                if (ids.length) return ids;
            }
        } catch (e) {}
        return [sid];
    }

    _wvTabMultiSelMouseDown(win: any, e: any) { this._wvTabSelMouseDown(win, e, WV_TABSEL_MAIN); }
    _wvTabMultiSelClick(win: any, e: any) { this._wvTabSelClick(win, e, WV_TABSEL_MAIN); }
    _wvTabMultiSelSync(win: any) { this._wvTabSelSync(win, WV_TABSEL_MAIN); }
    _wvTabMultiSelClear(win: any) { this._wvTabSelClear(win, WV_TABSEL_MAIN); }
    _wvTabMultiSelTargets(win: any, tabID: any) { return this._wvTabSelTargets(win, tabID, WV_TABSEL_MAIN); }

    // ---- Multi-select + group commands for READER-window strips ---------------
    // Same UX as the main window, over the deck (`win._wvWT.tabs`, elements
    // `.wv-window-tab[data-wv-tab-id]`). Wired from _applyTabGroupsReader
    // (the strip rebuilds on every render, but the strip CONTAINER persists).

    _wvWireTabMultiSelReader(win: any) {
        try {
            const strip = win.document.querySelector(".wv-window-tabstrip");
            if (!strip) return;
            // Keyed ON THE STRIP ELEMENT (like the DnD wiring): a window-level
            // flag survived strip rebuilds and left the new strip without
            // listeners ("can't multi-select in reader").
            const tag = (this as any)._wvWireTag();
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const onMouseDown = (e: any) => { const p: any = live(); if (p) p._wvWTMultiSelMouseDown(win, e); };
            const onClick = (e: any) => { const p: any = live(); if (p) p._wvWTMultiSelClick(win, e); };
            wvListen(strip, "wtMultiSel:mousedown", "mousedown", onMouseDown, true, tag);
            wvListen(strip, "wtMultiSel:click", "click", onClick, true, tag);
            win._wvWTMultiSelOff = () => {
                wvUnlisten(strip, "wtMultiSel:mousedown");
                wvUnlisten(strip, "wtMultiSel:click");
            };
        } catch (e) {}
    }

    _wvWTMultiSelMouseDown(win: any, e: any) { this._wvTabSelMouseDown(win, e, WV_TABSEL_READER); }
    _wvWTMultiSelClick(win: any, e: any) { this._wvTabSelClick(win, e, WV_TABSEL_READER); }
    _wvWTMultiSelSync(win: any) { this._wvTabSelSync(win, WV_TABSEL_READER); }
    _wvWTMultiSelClear(win: any) { this._wvTabSelClear(win, WV_TABSEL_READER); }
    _wvWTMultiSelTargets(win: any, tabId: any) { return this._wvTabSelTargets(win, tabId, WV_TABSEL_READER); }


    /** Reposition a deck tab right after its group's last OTHER member. `tabId`
     *  names the tab when the window may hold two of the item. */
    _wvTabGroupDeckPlaceNearGroup(win: any, itemID: any, groupID: any, tabId?: string | number) {
        try {
            const st = win._wvWT;
            if (!st || !st.tabs) return;
            const idx = (tabId != null)
                ? st.tabs.findIndex((t: any) => String(t.id) === String(tabId))
                : st.tabs.findIndex((t: any) => t.itemID === itemID);
            let last = -1;
            for (let i = 0; i < st.tabs.length; i++) {
                if (i === idx) continue;
                if (this._wvTabGroupStamp(st.tabs[i]) === groupID) last = i;   // per-tab
            }
            if (idx >= 0 && last >= 0) {
                const target = idx < last ? last : last + 1;
                if (idx !== target) {
                    const [moved] = st.tabs.splice(idx, 1);
                    st.tabs.splice(target, 0, moved);
                }
            }
            try { (this as any)._wvWTRenderStrip(win); } catch (e) {}
            try { (this as any)._wvWTPersistSaveDebounced(); } catch (e) {}
        } catch (e) {}
    }

    /** Migrate one deck tab to the group's home window (reader or main). */
    _wvTabGroupSendDeckTabToWin(srcWin: any, tab: any, tgtWin: any, groupID: any) {
        try {
            const key = this._wvTabGroupDeckKey(tab);
            if (!key) return;
            this._tabGroupAddKey(groupID, key);
            const itemID = tab.itemID;
            if (this._wvTabGroupIsReaderWin(tgtWin)) {
                // Mount in the target FIRST, close here only once it landed
                // (same never-lose-the-tab order as _wvWTHandleCrossWindowDrop).
                (this as any)._wvWTMountTab(tgtWin, itemID, { allowDuplicate: false, select: false });
                // Stamp the arrival DIRECTLY (newest unstamped copy).
                try {
                    const st2 = tgtWin._wvWT;
                    if (st2 && st2.tabs) {
                        for (let i = st2.tabs.length - 1; i >= 0; i--) {
                            const t = st2.tabs[i];
                            if (t.itemID === itemID && !t.wvGroupId) { t.wvGroupId = groupID; break; }
                        }
                    }
                } catch (e) {}
                const landed = !!(tgtWin._wvWT && tgtWin._wvWT.tabs
                    && tgtWin._wvWT.tabs.some((t: any) => t.itemID === itemID));
                if (landed) { try { (this as any)._wvWTCloseTab(srcWin, tab.id, { noHistory: true }); } catch (e) {} }
                tgtWin.setTimeout(() => {
                    try { this._wvTabGroupDeckPlaceNearGroup(tgtWin, itemID, groupID); } catch (e) {}
                    try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
                }, 250);
            } else {
                // Main-window target: state-preserving close + reopen there,
                // then cluster the arrival into the group once it lands.
                (this as any)._wvWTMoveTabToMain(srcWin, tab.id, tgtWin);
                const startTs = Date.now();
                const poll = () => {
                    try {
                        const TZ: any = tgtWin.Zotero_Tabs;
                        const there = TZ && TZ._tabs.some((t: any) => t && t.data && t.data.itemID === itemID);
                        if (!there) {
                            if (Date.now() - startTs < 4000) tgtWin.setTimeout(poll, 150);
                            return;
                        }
                        // Stamp the arrival DIRECTLY before clustering.
                        try {
                            for (const t of TZ._tabs) {
                                if (t && t.data && t.data.itemID === itemID && !this._wvTabGroupStamp(t)) {
                                    this._wvTabGroupSetStamp(t, groupID);
                                    break;
                                }
                            }
                        } catch (e) {}
                        this._wvTabGroupStabilize(tgtWin);
                        this._wvTabGroupApplyEverywhere();
                    } catch (e) {}
                };
                tgtWin.setTimeout(poll, 300);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabGroupSendDeckTabToWin err: " + e); }
    }


    /** Stamp ONE reader-window deck tab into an existing group (no group
     *  creation, no editor) — the silent building block behind "Open into / Move
     *  into New Group" for a reader window. Re-renders the strip, persists, and
     *  re-applies the group chips. */
    _wvReaderStampTabGroup(win: any, tabId: any, groupId: any) {
        try {
            const st = win && win._wvWT;
            if (!st || !st.tabs) return;
            const t = st.tabs.find((x: any) => String(x.id) === String(tabId));
            if (!t) return;
            const k = this._wvTabGroupDeckKey(t);
            if (!k) return;
            this._wvTabGroupSetStamp(t, groupId);
            this._tabGroupAddKey(groupId, k);
            try { (this as any)._wvWTRenderStrip(win); } catch (e) {}
            try { (this as any)._wvWTPersistSaveDebounced(); } catch (e) {}
            try { this._wvTabGroupApplyEverywhere(); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvReaderStampTabGroup err: " + e); }
    }

    /** Move our menuitem just above the native "Move Tab" submenu (found by
     *  its key: Zotero's own label, or Weavero's "Move Tabs" relabel --
     *  tabs.ts _wvTabMenuItemKey). No-op when Move Tab isn't in this popup. */
    _wvTabGroupRepositionBeforeMove(menuElem: any) {
        try {
            const popup = menuElem && menuElem.parentNode;
            if (!popup) return;
            const moveEl: any = (this as any)._wvTabMenuFind(popup, "moveTab");
            if (moveEl && menuElem.nextSibling !== moveEl) {
                popup.insertBefore(menuElem, moveEl);
            }
        } catch (e) {}
    }

    _registerTabGroupMenus() {
        try {
            if (!(Zotero.MenuManager && typeof Zotero.MenuManager.registerMenu === "function")) return;
            this._unregisterTabGroupMenus();
            const self: any = this;
            const id = wvMMRegister(Zotero.MenuManager, {
                menuID: "weavero-tab-groups",
                pluginID: "weavero@mjthoraval",
                target: "main/tab",
                menus: [
                    {
                        // Firefox-style "Add Tab to Group ▸" SUBMENU: New Group +
                        // the existing groups as colored-dot entries. The children
                        // here are a placeholder — onShowing rebuilds the popup
                        // from the live group list each time.
                        menuType: "submenu",
                        menus: [{ menuType: "menuitem", l10nID: "zotero-general-cancel" }],
                        onShowing: (_ev: any, ctx: any) => {
                            // The standalone "Add Tab to Group" submenu is merged into
                            // the native "Move Tab" submenu. THIS onShowing reliably has
                            // popup access (it's a real submenu, unlike the hidden
                            // move-tabs hook), so we inject the window/group move targets
                            // into Move Tab from here, then hide this entry.
                            try {
                                const winI = ctx.menuElem.ownerDocument.defaultView;
                                const popupI = ctx.menuElem.parentNode;
                                const tabIDI = ctx.tabID;
                                if (popupI && winI && tabIDI && !wvIsFixedLibraryTab(tabIDI)
                                        && typeof (self as any)._wvInjectMoveTargetsIntoNativeMoveMenu === "function") {
                                    const tgts = self._wvTabMultiSelTargets ? self._wvTabMultiSelTargets(winI, tabIDI) : [tabIDI];
                                    (self as any)._wvInjectMoveTargetsIntoNativeMoveMenu(winI, popupI, tgts);
                                }
                            } catch (e) {}
                            try { ctx.setVisible(false); } catch (e) {}
                        },
                    },
                    {
                        menuType: "menuitem",
                        onShowing: (_ev: any, ctx: any) => {
                            try {
                                if (!self._getEnableTabGroups() || wvIsFixedLibraryTab(ctx.tabID)) {
                                    ctx.setVisible(false); return;
                                }
                                const win = ctx.menuElem.ownerDocument.defaultView;
                                // Per-tab: show "Remove from Group" only when THIS tab
                                // is in a LIVE group (a duplicate whose twin is grouped
                                // isn't; nor a tab whose stamp names a group that no
                                // longer exists -- issue #35 offered removal from a
                                // group drawn nowhere).
                                const ctxTab = win && win.Zotero_Tabs && win.Zotero_Tabs._tabs.find((x: any) => x && x.id === ctx.tabID);
                                const grouped = ctxTab && self._wvTabGroupLiveStamp(ctxTab);
                                if (!grouped) { ctx.setVisible(false); return; }
                                ctx.setVisible(true);
                                const n = self._wvTabMultiSelTargets(win, ctx.tabID).length;
                                wvL10n(ctx.menuElem, "weavero-menu-tab-remove-from-group", { count: n });
                                // Sits directly under "Add to Tab Group…" (that
                                // item repositions first, so inserting before
                                // Move Tab lands this one right after it).
                                try { self._wvTabGroupRepositionBeforeMove(ctx.menuElem); } catch (e) {}
                            } catch (e) { try { ctx.setVisible(false); } catch (e2) {} }
                        },
                        onCommand: (_ev: any, ctx: any) => {
                            try {
                                const win = ctx.menuElem.ownerDocument.defaultView;
                                const Z_Tabs: any = win && win.Zotero_Tabs;
                                // Per-tab: clear only the SELECTED tabs' stamps (leave a
                                // duplicate twin in the group), not every tab of the item.
                                for (const id of self._wvTabMultiSelTargets(win, ctx.tabID)) {
                                    const t = Z_Tabs && Z_Tabs._tabs.find((x: any) => x && x.id === id);
                                    const gid = t && self._wvTabGroupStamp(t);
                                    if (t && gid) self._wvTabGroupStampLeave(t, gid);
                                }
                                self._wvTabMultiSelClear(win);
                                for (const w of Zotero.getMainWindows()) self._applyTabGroups(w);
                            } catch (e) {}
                        },
                    },
                ],
            });
            if (id) this._tabGroupMenuID = id;
        } catch (e) { Zotero.debug("[Weavero] _registerTabGroupMenus err: " + e); }
    }

    _unregisterTabGroupMenus() {
        try {
            if (this._tabGroupMenuID && Zotero.MenuManager
                && typeof Zotero.MenuManager.unregisterMenu === "function") {
                wvMMUnregister(Zotero.MenuManager, this._tabGroupMenuID);
            }
        } catch (e) {}
        this._tabGroupMenuID = null;
    }

    // ---- Teardown ---------------------------------------------------------------

    /** The theme listener and the close-button ResizeObserver of `win` off
     *  (_wvEnsureSelectedTabRing, _wvScheduleCloseButtons): destroy() for
     *  every window that has them, main and reader windows alike, or a wiring
     *  that found another instance's. */
    _wvTabGroupWinObserversOff(win: any, which?: "theme" | "closeButtons") {
        if (!win) return;
        // A handle an older build made in a scope zotero#6080 has nuked is a
        // dead object: reading it throws, so it goes before anything is read.
        if (which !== "closeButtons") {
            try {
                const h = win._wvThemeMQ;
                try { delete win._wvThemeMQ; } catch (e) {}
                if (h && h.mq && h.fn) h.mq.removeEventListener("change", h.fn);
            } catch (e) {}
        }
        if (which !== "theme") {
            try {
                const ro = win._wvCloseBtnRO;
                try { delete win._wvCloseBtnRO; } catch (e) {}
                if (ro) ro.disconnect();
            } catch (e) {}
        }
    }

    _teardownTabGroups() {
        try {
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) {
                try { this._wvTabGroupWinObserversOff(en.getNext()); } catch (e) {}
            }
        } catch (e) {}
        try { this._unregisterTabGroupMenus(); } catch (e) {}
        try {
            const wins = wvMainWins();
            for (const w of wins) {
                try { this._stripTabGroups(w); } catch (e) {}
                try { if ((w as any)._wvTabMultiSelOff) (w as any)._wvTabMultiSelOff(); } catch (e) {}
                try { this._wvTabMultiSelClear(w); } catch (e) {}
                try {
                    const doc = w.document;
                    for (const id of ["wv-tab-group-editor", "wv-tab-group-styles"]) {
                        const el = doc.getElementById(id); if (el) el.remove();
                    }
                } catch (e) {}
            }
        } catch (e) {}
    }
}

const _tabGroupsDescriptors = Object.getOwnPropertyDescriptors(_TabGroupsMixin.prototype);
delete (_tabGroupsDescriptors as any).constructor;
export const tabGroupsMethods = _tabGroupsDescriptors;
