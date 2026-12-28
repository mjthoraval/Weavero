// Module: bm-section -- the Bookmarks section's state, per window (layout "Button and Section",
// bm-layout-button.ts; plan work/bookmarks-button-section-plan-2026-12-07.md, approved by MJT
// 2026-12-07, "Build it"; DEC-21).
//
// - Per window: the window's slice `by.button` of its bookmarks state (bookmarks-pane.ts
//   `win._wvBmp`, saved with the window and the session): `shown` (false kept: a window's own
//   "hidden"), `top`, `folded`, `h`.
// - A window without its own choice: a state of the older layouts (the dock's block -> shown
//   under the tree; the tabs' Bookmarks view -> shown), else the LAST choice made in any window
//   (`weavero.bmSection.last`: "top" / "bottom" / "" hidden; its height `weavero.bmSection.lastH`),
//   so a new window opens as the last one was left. A new profile: hidden (the plan's defaults).
// - Once per profile (`weavero.bmSection.migrated`): a user value "tabs" / "dock" of the layout
//   setting cleared (the default, "button", reads), and Bookmarks locked in the tabs layout
//   (left-tabs-lock.ts `weavero.leftTabLock`) or the dock chosen becomes the last choice.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/bm-section.spec.js, test/bm-migration.spec.js.

import { wvLtLockParse, wvLtLockHeights } from "../lib/left-tab-lock";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvMainWins } from "../lib/windows";
import type { WvBmLayoutId, WvBmLayoutState, WvBmWin } from "./bm-layouts";

declare const Zotero: {
    debug(s: string): void;
    Prefs: { get(k: string): unknown; set(k: string, v: string | boolean | number): void; clear(k: string): void };
};
declare const Services: { prefs: { getBranch(b: string): { prefHasUserValue(k: string): boolean } } };

export const WV_BMSEC_LAST_PREF = "weavero.bmSection.last";
export const WV_BMSEC_LAST_H_PREF = "weavero.bmSection.lastH";
export const WV_BMSEC_MIGRATED_PREF = "weavero.bmSection.migrated";

/** The section's height while none was dragged (left-tabs-lock.ts). */
export const WV_BMSEC_DEF_H = 180;

/** A window's section, resolved. `h` 0: the part's default height. */
export interface WvBmSec { shown: boolean; top: boolean; folded: boolean; h: number }

interface WvBmSecHost {
    _wvBmpState(win: unknown): { open: string[]; by: Partial<Record<WvBmLayoutId, WvBmLayoutState>> };
    _wvBmpSetLayoutState(win: WvBmWin, id: WvBmLayoutId, st: WvBmLayoutState): void;
    _wvBmSecState(win: unknown): WvBmSec;
    _wvBmSecSet(win: unknown, patch: Partial<WvBmSec>): void;
}

function lastPref(): { shown: boolean; top: boolean; h: number } {
    let v = "", h = 0;
    try { const r = Zotero.Prefs.get(WV_BMSEC_LAST_PREF); v = typeof r === "string" ? r : ""; } catch (e) {}
    try { const r = Zotero.Prefs.get(WV_BMSEC_LAST_H_PREF); h = typeof r === "number" && r > 0 ? r : 0; } catch (e) {}
    return { shown: v === "top" || v === "bottom", top: v === "top", h };
}

class _BmSectionMixin {
    /** `win`'s section: its own slice over the older layouts' state over the last choice. */
    _wvBmSecState(this: WvBmSecHost, win: unknown): WvBmSec {
        const last = lastPref();
        const out: WvBmSec = { shown: last.shown, top: last.top, folded: false, h: last.h };
        try {
            const by = this._wvBmpState(win).by;
            const dock = by.dock as Record<string, unknown> | undefined;
            const tabs = by.tabs as Record<string, unknown> | undefined;
            const own = by.button as Record<string, unknown> | undefined;
            if (dock) {
                out.shown = true; out.top = false;
                out.folded = dock.folded === true;
                if (typeof dock.h === "number" && dock.h > 0) out.h = dock.h;
            }
            else if (tabs && tabs.tab === "bookmarks") out.shown = true;
            if (own) {
                if (typeof own.shown === "boolean") out.shown = own.shown;
                if ("top" in own || typeof own.shown === "boolean") out.top = own.top === true;
                if ("folded" in own || typeof own.shown === "boolean") out.folded = own.folded === true;
                if (typeof own.h === "number" && own.h > 0) out.h = own.h;
            }
        } catch (e) {}
        return out;
    }

    /** `win`'s section changed (and applied, saved with the window); shown, hidden or moved, it is
     *  the last choice too, a height the last height. */
    _wvBmSecSet(this: WvBmSecHost, win: unknown, patch: Partial<WvBmSec>) {
        try {
            const cur = this._wvBmSecState(win);
            const next: WvBmSec = Object.assign({}, cur, patch);
            const slice: WvBmLayoutState = { shown: next.shown };
            if (next.top) slice.top = true;
            if (next.folded) slice.folded = true;
            if (next.h > 0) slice.h = Math.round(next.h);
            if ("shown" in patch || "top" in patch) {
                // The other windows that follow the last choice keep what they show: theirs written
                // down first (per window, the plan's defaults), then the last choice moves.
                for (const w of wvMainWins()) {
                    if (w === win) continue;
                    try {
                        const own = this._wvBmpState(w).by.button as Record<string, unknown> | undefined;
                        if (own && typeof own.shown === "boolean") continue;
                        const o = this._wvBmSecState(w);
                        const sl: WvBmLayoutState = { shown: o.shown };
                        if (o.top) sl.top = true;
                        if (o.folded) sl.folded = true;
                        if (o.h > 0) sl.h = Math.round(o.h);
                        this._wvBmpSetLayoutState(w as WvBmWin, "button", sl);
                    } catch (e) {}
                }
                try { Zotero.Prefs.set(WV_BMSEC_LAST_PREF, next.shown ? (next.top ? "top" : "bottom") : ""); } catch (e) {}
            }
            if ("h" in patch && next.h > 0) {
                // The same for their height: a shown section without its own keeps the one it has, or it took
                // this one at its next fit (review 2026-12-27; guard bm-button.spec.js).
                for (const w of wvMainWins()) {
                    if (w === win) continue;
                    try {
                        const own = this._wvBmpState(w).by.button as Record<string, unknown> | undefined;
                        if (own && typeof own.h === "number" && own.h > 0) continue;
                        const o = this._wvBmSecState(w);
                        if (!o.shown) continue;
                        this._wvBmpSetLayoutState(w as WvBmWin, "button", { shown: true, ...(o.top ? { top: true } : {}), ...(o.folded ? { folded: true } : {}), h: Math.round(o.h) || WV_BMSEC_DEF_H });
                    } catch (e) { Zotero.debug("[Weavero] bookmarks section: another window's height: " + wvTabSessionErrText(e)); }
                }
                try { Zotero.Prefs.set(WV_BMSEC_LAST_H_PREF, Math.round(next.h)); } catch (e) {}
            }
            this._wvBmpSetLayoutState(win as WvBmWin, "button", slice);
        }
        catch (e) { Zotero.debug("[Weavero] bookmarks section: set err: " + wvTabSessionErrText(e)); }
    }

    /** Shown or hidden (the suite; `_wvBmSecLock` for the menus). */
    _wvBmSecToggle(this: WvBmSecHost, win: unknown, shown?: boolean) {
        const want = typeof shown === "boolean" ? shown : !this._wvBmSecState(win).shown;
        this._wvBmSecSet(win, { shown: want });
    }

    /** Shown at the top or the bottom (the suite; `_wvBmSecLock`). */
    _wvBmSecMove(this: WvBmSecHost, win: unknown, top: boolean) {
        this._wvBmSecSet(win, { shown: true, top });
    }

    /** Lock at Top / Lock at Bottom / Unlock ("" hides it), every menu's entries and the head's padlock
     *  (left-tabs-lock.ts; DEC-21 amended 2026-12-07 21:3x, "Full lock model"). */
    _wvBmSecLock(this: WvBmSecHost, win: unknown, pos: "top" | "bottom" | "") {
        if (pos) this._wvBmSecSet(win, { shown: true, top: pos === "top" });
        else this._wvBmSecSet(win, { shown: false });
    }

    /** Once per profile, before the first window is wired (bookmarks-pane.ts _wvBmpWatch). */
    _wvBmSecMigrate() {
        try {
            if (Zotero.Prefs.get(WV_BMSEC_MIGRATED_PREF) === true) return;
            let lastSet = false;
            try { lastSet = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(WV_BMSEC_LAST_PREF); } catch (e) {}
            let layout = "";
            try {
                if (Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.bookmarksLayout")) {
                    const r = Zotero.Prefs.get("weavero.bookmarksLayout");
                    layout = typeof r === "string" ? r : "";
                }
            } catch (e) {}
            if (!lastSet) {
                const lock = wvLtLockParse(Zotero.Prefs.get("weavero.leftTabLock")).bookmarks;
                if (lock === "top" || lock === "bottom") {
                    Zotero.Prefs.set(WV_BMSEC_LAST_PREF, lock);
                    const h = wvLtLockHeights(Zotero.Prefs.get("weavero.leftTabLock.heights")).bookmarks;
                    if (typeof h === "number" && h > 0) Zotero.Prefs.set(WV_BMSEC_LAST_H_PREF, Math.round(h));
                }
                else if (layout === "dock") Zotero.Prefs.set(WV_BMSEC_LAST_PREF, "bottom");
            }
            if (layout === "tabs" || layout === "dock") Zotero.Prefs.clear("weavero.bookmarksLayout");
            Zotero.Prefs.set(WV_BMSEC_MIGRATED_PREF, true);
        }
        catch (e) { Zotero.debug("[Weavero] bookmarks section: migrate err: " + wvTabSessionErrText(e)); }
    }
}

const _bmsDescriptors = Object.getOwnPropertyDescriptors(_BmSectionMixin.prototype);
delete (_bmsDescriptors as { constructor?: unknown }).constructor;
export const bmSectionMethods = _bmsDescriptors;
