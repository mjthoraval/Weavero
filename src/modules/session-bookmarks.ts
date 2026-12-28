// Module: session bookmarks -- a bookmark that opens another tab session (plan
// work/session-bookmark-plan-2026-12-06.md; MJT 2026-12-06: "I meant adding a new
// bookmark type that would open another session").
//
// A record `{ id, type: "session", sessionId, label, originalLabel, created }` in the
// ONE bookmark store (bookmarks.ts), written only through `_bmPersist` (the undo rule).
// The pure parts (state against the session store, the live name, the auto slot's
// re-key, the badge) are lib/session-bm.ts. Here: the Zotero side.
//  - Made from three places (MJT Q2, 2026-12-06 08:12): a session row's menu in List
//    All Tabs, the current session's header (with no active session it first saves
//    the tabs as a new dated session, Q3), and "Bookmark Session ▸" in the
//    bookmarks' "+" menu and "Add Bookmark ▸".
//  - A click asks first, then switches (Q1, 08:11; `weavero.sessionBookmarkConfirm`,
//    Zotero's "Don't Ask Again"); List All Tabs keeps its one-click switch. Ctrl,
//    Shift and the middle button do what a plain click does (Q4, by precedent).
//  - A deleted session leaves an orphan, dimmed with ⚠ (Q5, by precedent).
//  - The row's name is the session's live name, computed at DRAW time only (never
//    written back: the flip-flop rule, src-ts-windows.md).
// Guards: test/unit/session-bm.unit.ts, test/session-bookmark.spec.js.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { WV_SESSION_AMBER_RGB } from "./constants";
import { winOf, wvSetBoolAttr } from "../lib/dom";
import { wvStr, wvL10n } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvMenuImage } from "../lib/menu";
import { wvTabSessionErrText } from "../lib/tab-session";
import { WV_SESSION_AUTO_ID } from "../lib/session-move";
import type { WvSessionEntry, WvSessionTargetOptions } from "../lib/session-move";
import {
    WV_SESSION_BM_TYPE, wvSessBmMake, wvSessBmState, wvSessBmLabel, wvSessBmDefaultName, wvSessBmFor,
    wvSessBmRekeyAuto, wvSessBmSig, wvSessBmBadgeUri, wvSessBmBadgeSvg,
} from "../lib/session-bm";
import type { WvSessBm, WvSessBmStore, WvSessBmState } from "../lib/session-bm";

/** The part of Services.prompt the question uses (`_wvPromptOverride` in the spec). */
interface WvSbPrompt {
    BUTTON_POS_0: number; BUTTON_POS_1: number; BUTTON_TITLE_IS_STRING: number; BUTTON_TITLE_CANCEL: number; BUTTON_POS_1_DEFAULT: number;
    confirmEx(win: unknown, title: string, text: string, flags: number, b0: string, b1: string, b2: string,
        checkLabel: string | null, checkState: { value: boolean }): number;
    alert(win: unknown, title: string, text: string): void;
}
declare const Services: { prompt: WvSbPrompt };

/** A bookmark record as this module reads and writes it. */
interface WvSbRecord extends WvSessBm { id: string; type?: string; sessionId?: string; label?: string; children?: WvSbRecord[] }

/** A chrome window as this module uses it. */
interface WvSbWin { closed?: boolean; document?: WvSbDoc; top?: WvSbWin; browsingContext?: { topChromeWindow?: WvSbWin | null } }
/** A chrome document as the menus use it. */
interface WvSbDoc { createXULElement(name: string): Element; documentURI?: string }

/** The plugin's members this module calls (sessions.ts, bookmarks.ts, bookmarks-pane.ts). */
interface WvSbExternal {
    _wvGetEnableTabSessions(): boolean;
    _wvTabSessionDoc?: { activeSessionId?: string | null; sessions: WvSessionEntry[] } | null;
    _wvTabSessionReadOnly?: boolean;
    _wvTabSessionSwitching?: boolean;
    _wvMoveToSessionBusy?: boolean;
    _wvMoveToSessionSettled(): Promise<void>;
    _wvTabSessionInit(): Promise<unknown>;
    _wvTabSessionPersist(): Promise<unknown>;
    _wvSavedWindowsRekey(from: string, to: string): Promise<void>;
    _wvTabSessionNewId(): string;
    _wvTabSessionDefaultName(): string;
    _wvTabSessionSaveAs(name: string): Promise<WvSessionEntry>;
    _wvTabSessionSwitch(id: string): Promise<void>;
    _wvTabSessionGetActiveId(): string | null;
    _wvTabSessionMenuTargets(opts?: WvSessionTargetOptions): WvSessionEntry[];
    _wvTabSessionMenuFill(doc: WvSbDoc, popup: Element, targets: readonly WvSessionEntry[], onPick: (id: string) => void, checkedId?: string | null): number;
    _bmInit(): Promise<unknown>;
    _bmDoc?: { bookmarks: WvSbRecord[] } | null;
    _bmReadOnly?: boolean;
    _bmFlatten(): WvSbRecord[];
    _bmLocate(id: string): { parentArr: WvSbRecord[]; index: number; entry: WvSbRecord } | null;
    _bmPersist(): Promise<unknown>;
    _bmHidePopup(win?: unknown): void;
    _bmRefreshPopupList(win?: unknown): void;
    _wvBmpRefreshAll?(force?: boolean): void;
    _wvTbPinRefreshAll?(): void;
    _wvPromptOverride?: WvSbPrompt;
    _wvSessBmBusy?: boolean;
    _wvSessBmSigLast?: string;
}

type WvSbHost = WvSbExternal & _SessionBookmarksMixin;

const host = (o: _SessionBookmarksMixin): WvSbHost => o as unknown as WvSbHost;

class _SessionBookmarksMixin {
    // ---- the store, as the helpers read it ----

    /** The session store for lib/session-bm.ts. Starts the store's load when it has
     *  not started (a bookmark drawn before List All Tabs was ever opened); its end
     *  redraws the rows (`_wvSessBmSessionsChanged`). */
    _wvSessBmStore(): WvSessBmStore {
        const p = host(this);
        let enabled = false;
        try { enabled = !!p._wvGetEnableTabSessions(); } catch (e) {}
        const doc = p._wvTabSessionDoc;
        if (!doc && enabled) {
            try { p._wvTabSessionInit().then(() => { const lp = wvLivePlugin(); if (lp) lp._wvSessBmSessionsChanged(); }, () => {}); } catch (e) {}
        }
        return {
            enabled,
            loaded: !!doc,
            readOnly: !!p._wvTabSessionReadOnly,
            activeId: (doc && doc.activeSessionId) || null,
            sessions: (doc && Array.isArray(doc.sessions)) ? doc.sessions : [],
        };
    }

    /** What `bm` is against the session store: current, other, missing (orphan), off,
     *  unknown (cannot tell: not loaded, unreadable). Null for another kind. */
    _wvSessBmState(bm: WvSessBm | null | undefined): WvSessBmState | null {
        if (!bm || bm.type !== WV_SESSION_BM_TYPE) return null;
        return wvSessBmState(bm, this._wvSessBmStore());
    }

    /** The name a session bookmark's row shows (the live session name until the user
     *  renames it); null for another kind. */
    _wvSessBmShownLabel(bm: WvSessBm | null | undefined): string | null {
        if (!bm || bm.type !== WV_SESSION_BM_TYPE) return null;
        return wvSessBmLabel(bm, this._wvSessBmStore()) || wvStr("weavero-menu-session-unnamed");
    }

    /** The bookmark's default name: the session's live name, or null. */
    _wvSessBmDefaultName(bm: WvSessBm | null | undefined): string | null {
        if (!bm || bm.type !== WV_SESSION_BM_TYPE) return null;
        return wvSessBmDefaultName(bm, this._wvSessBmStore());
    }

    /** The List All Tabs badge as a 16-px image (a row's icon, a menu entry's image). */
    _wvSessBmIcon(): string {
        return wvSessBmBadgeUri(wvStr("weavero-session-dot", null, null), "rgb(" + WV_SESSION_AMBER_RGB + ")");
    }

    /** The same badge as markup, for the bookmark filter's Kind chip. */
    _wvSessBmIconSvg(): string {
        return wvSessBmBadgeSvg(wvStr("weavero-session-dot", null, null), "rgb(" + WV_SESSION_AMBER_RGB + ")");
    }

    /** Is session `sessionId` bookmarked (anywhere in the tree)? */
    _wvSessBmHas(sessionId: string): boolean {
        try { return !!sessionId && wvSessBmFor(host(this)._bmFlatten(), sessionId).length > 0; }
        catch (e) { return false; }
    }

    // ---- making and removing ----

    /** Bookmark session `sessionId`, at the end of the list. The auto slot is first
     *  given an id of its own (its id is fixed: deleted and made again by a later
     *  switch, it would become this bookmark's target). False when nothing was added. */
    async _wvSessBmAdd(sessionId: string): Promise<boolean> {
        const p = host(this);
        try {
            await p._wvTabSessionInit();
            await p._bmInit();
            const sdoc = p._wvTabSessionDoc;
            if (!sdoc || p._wvTabSessionReadOnly || !p._bmDoc || p._bmReadOnly) return false;
            let id = sessionId;
            if (id === WV_SESSION_AUTO_ID) {
                // Not while a switch or New Session runs: a switch TO the auto slot ends by
                // making `__wv_autosave__` active, an id the re-key would have taken away.
                if (p._wvTabSessionSwitching) return false;
                const fresh = p._wvTabSessionNewId();
                if (!wvSessBmRekeyAuto(sdoc, fresh)) return false;
                await p._wvTabSessionPersist();
                await p._wvSavedWindowsRekey(WV_SESSION_AUTO_ID, fresh);
                id = fresh;
            }
            const sess = (sdoc.sessions || []).find((s) => s && s.id === id);
            if (!sess) return false;
            const rec = wvSessBmMake(sess, "wv-" + Zotero.Utilities.randomString(8), new Date().toISOString(),
                wvStr("weavero-menu-session-unnamed"));
            p._bmDoc.bookmarks.push(rec);
            await p._bmPersist();
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] session bookmark add err: " + wvTabSessionErrText(e));
            return false;
        }
    }

    /** Remove the first bookmark of session `sessionId` (as Remove Collection Bookmark). */
    async _wvSessBmRemoveFor(sessionId: string): Promise<boolean> {
        const p = host(this);
        try {
            await p._bmInit();
            const first = wvSessBmFor(p._bmFlatten(), sessionId)[0];
            const loc = first ? p._bmLocate(first.id) : null;
            if (!loc) return false;
            loc.parentArr.splice(loc.index, 1);
            await p._bmPersist();
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] session bookmark remove err: " + wvTabSessionErrText(e));
            return false;
        }
    }

    /** Bookmark Session / Remove Session Bookmark. */
    _wvSessBmToggle(sessionId: string): Promise<boolean> {
        return this._wvSessBmHas(sessionId) ? this._wvSessBmRemoveFor(sessionId) : this._wvSessBmAdd(sessionId);
    }

    /** "Bookmark Session" on the current session: with no active session the tabs are
     *  first saved as a new session with the default (dated) name, which becomes the
     *  tracked one; nothing closes (MJT Q3, 2026-12-06 08:20). */
    async _wvSessBmBookmarkCurrent(): Promise<boolean> {
        const p = host(this);
        try {
            await p._wvTabSessionInit();
            if (p._wvTabSessionReadOnly) return false;
            let id = p._wvTabSessionGetActiveId();
            if (!id) {
                // The save captures the open windows: never a half-torn workspace (a switch
                // under way), never tabs a Move to Session is taking away (its write first).
                await p._wvMoveToSessionSettled();
                if (p._wvTabSessionSwitching || p._wvMoveToSessionBusy) return false;
                id = p._wvTabSessionGetActiveId();
            }
            if (!id) {
                const sess = await p._wvTabSessionSaveAs(p._wvTabSessionDefaultName());
                id = sess && typeof sess.id === "string" ? sess.id : null;
            }
            return id ? await this._wvSessBmAdd(id) : false;
        } catch (e) {
            Zotero.debug("[Weavero] bookmark current session err: " + wvTabSessionErrText(e));
            return false;
        }
    }

    // ---- menus ----

    /** The toggle entry of a session menu (a session row's, the current session's
     *  header's): "Bookmark Session" or "Remove Session Bookmark". `sessionId` null: the
     *  current workspace with no session (saved first). No icon, as its siblings. */
    _wvSessBmMenuEntry(doc: WvSbDoc, pop: Element, sessionId: string | null, before?: () => void): Element | null {
        const p = host(this);
        if (!p._wvGetEnableTabSessions()) return null;
        const marked = !!sessionId && this._wvSessBmHas(sessionId);
        const mi = doc.createXULElement("menuitem");
        mi.id = "wv-sessbm-toggle";
        wvL10n(mi, "weavero-menu-bm-collection", { what: "session", bookmarked: marked ? "yes" : "no" });
        mi.addEventListener("command", (ev: Event) => {
            try {
                ev.stopPropagation();
                if (before) before();
                const lp = wvLivePlugin();
                if (!lp) return;
                const r = sessionId ? lp._wvSessBmToggle(sessionId) : lp._wvSessBmBookmarkCurrent();
                if (r && typeof r.catch === "function") r.catch(() => {});
            } catch (e) { Zotero.debug("[Weavero] session bookmark toggle err: " + wvTabSessionErrText(e)); }
        });
        pop.appendChild(mi);
        return mi;
    }

    /** "Bookmark Session ▸" for the bookmarks' "+" menu and "Add Bookmark ▸": every
     *  session in the List All Tabs order, the current one first and checked, the auto
     *  slot last (lib/session-move.ts wvSessionTargets), filled when it opens. With no
     *  active session, "Current Session" first (saved, then bookmarked: Q3). Absent while
     *  sessions are off. `before` runs on a pick (hide the dropdown). */
    _wvSessBmPickerAppend(doc: WvSbDoc, menu: Element, before?: () => void): Element | null {
        const p = host(this);
        if (!p._wvGetEnableTabSessions()) return null;
        const parent = doc.createXULElement("menu");
        parent.id = "wv-sessbm-picker";
        wvL10n(parent, "weavero-menu-bm-bookmark-session");
        parent.classList.add("menu-iconic");
        wvMenuImage(parent, this._wvSessBmIcon());
        const popup = doc.createXULElement("menupopup");
        const pick = (id: string | null) => {
            try {
                if (before) before();
                const lp = wvLivePlugin();
                if (!lp) return;
                const r = id ? lp._wvSessBmAdd(id) : lp._wvSessBmBookmarkCurrent();
                if (r && typeof r.catch === "function") r.catch(() => {});
            } catch (e) { Zotero.debug("[Weavero] session picker err: " + wvTabSessionErrText(e)); }
        };
        popup.addEventListener("popupshowing", (ev: Event) => {
            if (ev.target !== popup) return;
            ev.stopPropagation();
            try {
                while (popup.firstChild) popup.firstChild.remove();
                const lp = wvLivePlugin() || p;
                const active = lp._wvTabSessionGetActiveId();
                if (!active) {
                    const mi = doc.createXULElement("menuitem");
                    wvL10n(mi, "weavero-menu-bm-session-current");
                    mi.setAttribute("type", "checkbox");
                    wvSetBoolAttr(mi, "checked", true);
                    mi.addEventListener("command", () => pick(null));
                    popup.appendChild(mi);
                }
                lp._wvTabSessionMenuFill(doc, popup, lp._wvTabSessionMenuTargets({ current: "first", auto: "last" }),
                    (id: string) => pick(id), active);
            } catch (e) { Zotero.debug("[Weavero] session picker fill err: " + wvTabSessionErrText(e)); }
        });
        parent.appendChild(popup);
        menu.appendChild(parent);
        return parent;
    }

    // ---- the click ----

    /** The window a question about `event`'s row belongs to: `win` when alive, else the
     *  top chrome window of the clicked node (a reader iframe's row: its main or reader
     *  window, never the iframe), else the most recent main window. */
    _wvSessBmPromptWin(win: WvSbWin | null | undefined, event: { target?: unknown } | null | undefined): WvSbWin | null {
        try { if (win && !win.closed && win.document) return win; } catch (e) {}
        try {
            const t = event && event.target;
            const w: WvSbWin | null = (t && (t as Node).nodeType) ? winOf(t) : null;
            if (w) {
                let top: WvSbWin | null = null;
                try { top = (w.browsingContext && w.browsingContext.topChromeWindow) || null; } catch (e) {}
                if (!top) { try { top = w.top || null; } catch (e) {} }
                // A chrome window only: a waived reader page has no browsingContext and its
                // `top` is the page's own (src-ts-core.md, "a reader event's doc").
                const uri = (top && !top.closed && top.document && top.document.documentURI) || "";
                if (top && uri.startsWith("chrome://")) return top;
            }
        } catch (e) {}
        try { return (Zotero.getMainWindow() as unknown as WvSbWin) || null; } catch (e) { return null; }
    }

    /** Ask before a bookmark switches the workspace (Q1). True: switch. "Don't Ask
     *  Again" ticked with Switch turns the question off (the pref). */
    _wvSessBmAsk(win: WvSbWin | null, toName: string, fromName: string): boolean {
        const p = host(this);
        let on = true;
        try { on = Zotero.Prefs.get("weavero.sessionBookmarkConfirm") !== false; } catch (e) {}
        if (!on) return true;
        try {
            const ps = p._wvPromptOverride || Services.prompt;
            const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING
                + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL
                + ps.BUTTON_POS_1_DEFAULT;
            let check: string | null = null;
            try { check = Zotero.getString("general.dontAskAgain"); } catch (e) {}
            const state = { value: false };
            const ok = ps.confirmEx(win, wvStr("weavero-bm-session-switch-title"),
                wvStr("weavero-bm-session-switch-confirm", { to: toName, from: fromName }),
                flags, wvStr("weavero-bm-session-switch-button"), "", "", check, state) === 0;
            if (ok && state.value) {
                try { Zotero.Prefs.set("weavero.sessionBookmarkConfirm", false); } catch (e) {}
            }
            return ok;
        } catch (e) {
            Zotero.debug("[Weavero] session bookmark question err: " + wvTabSessionErrText(e));
            return false;
        }
    }

    /** A click on a session bookmark, from every surface (`_bmActivateBookmark`'s
     *  session case): sessions off, a switch under way, the store unreadable, an orphan
     *  or the current session -> nothing; else the open popup goes, the question
     *  (Q1), and with no active session the tabs are saved as a new session first (so
     *  the text's "they stay saved in A" holds), then the switch. The busy flag is set
     *  before any await: `_wvTabSessionSwitch` sets its own only after two. */
    async _wvTabSessionSwitchFromBookmark(win: WvSbWin | null | undefined, bm: WvSessBm, event?: { target?: unknown } | null): Promise<boolean> {
        const p = host(this);
        if (!bm || bm.type !== WV_SESSION_BM_TYPE) return false;
        try { if (!p._wvGetEnableTabSessions()) return false; } catch (e) { return false; }
        if (p._wvTabSessionSwitching || p._wvSessBmBusy) return false;
        p._wvSessBmBusy = true;
        try {
            await p._wvTabSessionInit();
            const pw = this._wvSessBmPromptWin(win, event);
            if (p._wvTabSessionReadOnly) {
                try { (p._wvPromptOverride || Services.prompt).alert(pw, "Weavero", wvStr("weavero-bm-session-unreadable")); } catch (e) {}
                return false;
            }
            const st = this._wvSessBmStore();
            const state = wvSessBmState(bm, st);
            if (state !== "other") return false;
            const sid = typeof bm.sessionId === "string" ? bm.sessionId : "";
            const target = st.sessions.find((s) => s && s.id === sid);
            const nameOf = (s: WvSessionEntry | null | undefined) =>
                (s && typeof s.name === "string" && s.name) ? s.name : wvStr("weavero-menu-session-unnamed");
            const activeId = st.activeId;
            const newName = activeId ? "" : p._wvTabSessionDefaultName();
            const fromName = activeId ? nameOf(st.sessions.find((s) => s && s.id === activeId)) : newName;
            try { p._bmHidePopup(); } catch (e) {}
            if (!this._wvSessBmAsk(pw, nameOf(target), fromName)) return false;
            // The question is modal to ONE window: the others went on meanwhile. Decide
            // again from the store as it is now (review 2026-12-06):
            //  - a Move to Session under way finishes first (its write, then its close),
            //    as `_wvTabSessionSwitch` and New Session wait -- the save below would
            //    otherwise capture tabs the move has already written into its target;
            //  - a switch or a New Session started from List All Tabs: this one is
            //    dropped (`_wvTabSessionSwitch` has no re-entrancy guard: two teardowns
            //    and rebuilds would interleave);
            //  - the target gone, or now the current session: nothing (a "switch" to the
            //    active session would rebuild its last flushed snapshot over the live tabs);
            //  - a session became active: it is flushed by the switch, nothing is saved.
            await p._wvMoveToSessionSettled();
            if (p._wvTabSessionSwitching || p._wvMoveToSessionBusy) return false;
            if (!p._wvTabSessionDoc || !(p._wvTabSessionDoc.sessions || []).some((s) => s && s.id === sid)) return false;
            const activeNow = p._wvTabSessionGetActiveId();
            if (activeNow === sid) return false;
            if (!activeNow) await p._wvTabSessionSaveAs(newName || p._wvTabSessionDefaultName());
            if (p._wvTabSessionSwitching) return false;
            await p._wvTabSessionSwitch(sid);
            return p._wvTabSessionGetActiveId() === sid;   // not when windows were still coming back
        } catch (e) {
            Zotero.debug("[Weavero] session bookmark switch err: " + wvTabSessionErrText(e));
            return false;
        } finally {
            p._wvSessBmBusy = false;
        }
    }

    // ---- redraws ----

    /** What the session bookmarks' rows show of the session store, for a pane's redraw
     *  signature (bookmarks-pane.ts `_wvBmpRender`). */
    _wvSessBmSigNow(): string {
        try { return wvSessBmSig(this._wvSessBmStore()); } catch (e) { return ""; }
    }

    /** The session store changed (sessions.ts persist, the load): the session bookmarks'
     *  rows redraw when what they show of it changed -- the active session, a name, a
     *  delete, the gate, the load -- never on a tracking write (tabs only). */
    _wvSessBmSessionsChanged() {
        const p = host(this);
        try {
            const sig = wvSessBmSig(this._wvSessBmStore());
            if (sig === p._wvSessBmSigLast) return;
            p._wvSessBmSigLast = sig;
            if (!p._bmDoc || !p._bmFlatten().some((b) => b && b.type === WV_SESSION_BM_TYPE)) return;
            if (typeof p._wvBmpRefreshAll === "function") p._wvBmpRefreshAll(true);
            try { p._bmRefreshPopupList(); } catch (e) {}
            // Layout D's row 1 pins draw the Bookmarks Toolbar folder, a session bookmark's live
            // name in their tooltip (left-pins.ts lpTitle; b4cand merge of sessbm into ct9pin).
            try { if (typeof p._wvTbPinRefreshAll === "function") p._wvTbPinRefreshAll(); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] session bookmarks redraw err: " + wvTabSessionErrText(e)); }
    }
}

const _sessionBookmarksDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_SessionBookmarksMixin.prototype);
delete (_sessionBookmarksDescriptors as { constructor?: unknown }).constructor;
export const sessionBookmarksMethods = _sessionBookmarksDescriptors;
