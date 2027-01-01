// Module: Weavero's page tabs (Researchers, Suggested, Library Overview) from window to window (MJT 2026-12-26: "I am not able to drag a Researcher
// or Suggested tab to a new window. They also lack the right-click menu options").
//
// THE RULE: a page tab goes where a reader tab goes -- dragged out of the strip or by Move Tab > Move to New Window into a new
// main window, dragged onto another window's strip or by Move Tab > that window into it -- and arrives as the same page: the
// researcher or the set, the view, the filters, what was typed, the scroll. It leaves the old window once it is in the other. A
// window has one tab of each kind, so one that has its own shows the page in it -- unless something is typed there and not
// saved yet: the page then stays where it was, and says so. A pinned tab stays in its window, as Zotero's do
// (zotero b08cc35a50). A new window has My Library too: these pages open papers, and need a library beside them.
//
// HOW: Zotero 11 moves a tab itself once its type has the hooks (tabs.js tabHooks: `transfer`, `moveToNewWindow`, `restoreState`;
// lib/tab-session.ts puts them on). On Zotero 10 the drag is Weavero's (tabs.ts _wireTabBarDrag): it starts here for a page tab,
// under a name of its own (`_wvPageTabDrag`), as reader windows take what `_wvTabDrag` names and can hold no page.
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties. Guard: test/page-tabs.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvSetBoolAttr } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvMMRegister, wvMMUnregister } from "../lib/menu";
import { wvPageClaim, wvPageHold, wvScrollsOf, wvScrollsPut } from "../lib/page-tabs";
import type { WvScroll } from "../lib/page-tabs";
import { wvOnlyTabType, wvTabContentType } from "../lib/tab-session";
import type { WvTabMove } from "../lib/tab-session";
import { wvSleep } from "../lib/timers";
import { wvMainWins, wvNativeWindows, wvWindowLeaving } from "../lib/windows";
import type { WvPpView } from "./people";
import { WV_PP_TAB_TYPE } from "./people";
import { profAsk, type WvPpAsk } from "../lib/people-ask";
import type { CardEdit } from "./people-cards";
import type { WvSgCarried, WvSgTabView } from "./suggested-view";
import type { WvLoCarried, WvLoPage } from "../lib/libover-types";
import { WV_LO_TAB_TYPE } from "./libover";

/** What of a Researchers view is the page's, and not of the window it is drawn in (its observers, timers, elements). */
const CARRIED = ["sel", "wsel", "wat", "grants", "ptab", "utab", "filter", "ff", "fix", "also", "checked", "checkAnchor", "browseOpen", "paneSel", "paneMore",
    "paneTagAdd", "paneTagsOpen", "paneSt", "sideW", "tagDraft", "tagSel", "tagQ", "nameEdit", "q", "wk", "wkFor", "wfAnchor", "editing", "works", "linkDraft", "evEdit",
    "pageEdit", "pageEditFor", "colAt", "src", "srcf", "view", "queueAt", "evForm", "kept"] as const satisfies ReadonlyArray<keyof WvPpView>;
const MIME = "application/x-weavero-tab-move";

interface Tab { id: string; type: string; title?: string; pinned?: boolean; movable?: boolean; data?: object | null }
interface Tabs { _tabs: Tab[]; selectedID: string; close(id: string, o?: object): void }
type Win = Window & { Zotero_Tabs: Tabs };
interface Geometry { screenX: number; screenY: number; width: number; height: number }
/** What is typed in a Researchers page and is not in its view: a profile's address, a contact detail or a custom field. */
interface Forms { ask: WvPpAsk | null; card: CardEdit | null }
/** A page between two windows, `from` the one it leaves. `forms`: what is typed beside its view; `pop`: the Publications had
 *  their own window. */
interface Carried { type: string; from: Window; people?: Partial<WvPpView>; forms?: Forms; pop?: boolean; suggested?: WvSgCarried; libover?: WvLoCarried; scrolls: WvScroll[] }

/** The methods and the state of other modules used here. */
interface Host {
    _wvDestroyed?: boolean;
    _wvPageTabDrag?: { tabID: string; page: true } | null; _wvMainTabDragSourceWin?: Window | null; _wvMergeDragInfo?: object | null;
    _wvPeopleViewOf(win: Window): WvPpView | null;
    _wvPeopleTabOpen(win: Window, o: { index?: number; view?: Partial<WvPpView> }): Tab | null;
    _wvPeopleTabFiltered(win: Window): boolean;
    _wvPeopleGetRec(id: string): { last: string; first: string } | null;
    _wvPeoplePageStaged(win: Window): boolean;
    _wvPeopleCardEdit(win: Window): CardEdit | null;
    _wvPeopleCardPut(win: Window, e: CardEdit | null): void;
    _wvToast(title: string, lines: string[], o: { id: string; win: Window }): unknown;
    _wvPpNoteKeepAll(): void;
    _wvPpPopOf(win: Window): object | null;
    _wvPpPopOpen(win: Window): object | null;
    _wvSgViewOf(win: Window): WvSgTabView | null;
    _wvSgOpen(win: Window, o: { index?: number; carried?: WvSgCarried }): Tab | null;
    _wvLoViewOf(win: Window): WvLoPage | null;
    _wvLoOpen(win: Window, o: { index?: number; carried?: WvLoCarried }): Tab | null;
    _wvOpenSeveralNewWindow(win: Window): Promise<Window | null>;
    _wvSafeguardSourceSelectionBeforeClose(win: Window, id: string): void;
    _wvMultiMainOn(): boolean;
    _wvTabMenuFind(popup: Element, key: string, name?: string): Element | null;
    _wvBuildMoveTargetsInto(doc: Document, popup: Element, win: Window, onPick: (t: { win: Window }) => void, before: Element | null, page: true): number;
}
const live = (): (Host & _PageTabsMixin) | null => { const p = wvLivePlugin() as (Host & _PageTabsMixin) | null; return p && !p._wvDestroyed ? p : null; };
const tabOf = (win: Window, id: string): Tab | null => { const Z = (win as Win).Zotero_Tabs; return (Z && Z._tabs.find((t) => t.id === id)) || null; };
/** A page tab that may leave its window. */
const free = (t: Tab | null): t is Tab => !!t && wvOnlyTabType(t.type) && !t.pinned && t.movable !== false;

/** Something typed in `win`'s Researchers tab and not saved yet, which another page put in it would take away: the edit mode's, a
 *  name, a tag, a profile's address. A search is no such thing. */
function typedIn(P: Host, win: Window): boolean {
    const v = P._wvPeopleViewOf(win);
    if (!v) return false;
    const n = v.nameEdit, r = n ? P._wvPeopleGetRec(n.id) : null, a = profAsk.get(win);
    return P._wvPeoplePageStaged(win) || !!(n && r && (n.last !== r.last || n.first !== r.first)) || !!(v.tagDraft && v.tagDraft.text.trim()) || !!(a && a.text.trim());
}
/** The forms of `win`, for its page that goes. The reading of a Google Scholar page, if one is under way, stays behind. */
const formsOf = (P: Host, win: Window): Forms => { const a = profAsk.get(win); return { ask: a ? { ...a, busy: false } : null, card: P._wvPeopleCardEdit(win) }; };
const formsPut = (P: Host, win: Window, f: Forms | null): void => { if (f && f.ask) profAsk.set(win, f.ask); else profAsk.delete(win); P._wvPeopleCardPut(win, f && f.card); };

let menuKey: string | null = null;
/** The windows a page is leaving for a new one: a second press meanwhile opens no second window. */
const leaving: WeakSet<Window> = new WeakSet();

class _PageTabsMixin {
    _wvPtInit(): void { this._wvPtMenu(); }
    _wvPtDestroy(): void {
        if (menuKey) wvMMUnregister(Zotero.MenuManager as unknown as { unregisterMenu?: (key: string) => unknown }, menuKey);
        menuKey = null;
    }

    // ---- the page, taken and given -------------------------------------------------------------

    /** The page `tab` of `win` shows, as it is now; null when it cannot leave. */
    _wvPtCarry(win: Window, tab: Tab): Carried | null {
        const P = this as unknown as Host;
        if (!free(tab)) return null;
        const type = wvTabContentType(tab.type), scrolls = wvScrollsOf(win.document.getElementById(tab.id));
        if (type === WV_LO_TAB_TYPE) { const v = P._wvLoViewOf(win); return v ? { type, from: win, libover: v.carried(), scrolls } : null; }
        if (type !== WV_PP_TAB_TYPE) { const v = P._wvSgViewOf(win); return v ? { type, from: win, suggested: v.carried(), scrolls } : null; }
        const v = P._wvPeopleViewOf(win);
        if (!v) return null;
        // The note is typed in an editor of this window: what it holds goes to the record, which the other window reads.
        P._wvPpNoteKeepAll();
        return { type, from: win, forms: formsOf(P, win), people: Object.fromEntries(CARRIED.map((k) => [k, v[k]])), pop: !!P._wvPpPopOf(win), scrolls };
    }
    /** That page in `win`, in front: in its own tab of the kind, else in a new one at `index`. The tab's id, or null: it then
     *  stays where it was (Zotero 11 closes a tab only once it has the new one's id: tabs.js moveToWindow). */
    _wvPtArrive(win: Window, c: Carried, index?: number): string | null {
        const P = this as unknown as Host;
        if (c.people && typedIn(P, win)) {
            P._wvToast(wvStr("weavero-people-tab-title"), [wvStr("weavero-people-move-typed")], { id: "wv-pt-typed-toast", win: c.from });
            return null;
        }
        if (c.forms) formsPut(P, win, c.forms);
        const t = c.people ? P._wvPeopleTabOpen(win, { index, view: c.people }) : c.libover ? P._wvLoOpen(win, { index, carried: c.libover }) : P._wvSgOpen(win, { index, carried: c.suggested });
        if (c.forms) formsPut(P, t ? c.from : win, null);
        if (!t) return null;
        if (c.pop) P._wvPpPopOpen(win);
        void this._wvPtScroll(win, t.id, c.scrolls).catch((e: unknown) => Zotero.logError(e as Error));
        return t.id;
    }
    /** Its lists scrolled as they were, each once it is long enough, unless the user has begun there. */
    async _wvPtScroll(win: Window, id: string, list: WvScroll[]): Promise<void> {
        const box = win.document.getElementById(id);
        if (!box || !list.length) return;
        let hands = false;
        const used = (): void => { hands = true; }, on = ["wheel", "pointerdown", "keydown"];
        for (const e of on) box.addEventListener(e, used, { capture: true, passive: true });
        try {
            // A page is drawn in steps, and may be drawn again a little later: held two seconds once all are in place.
            for (let i = 0, still = 0; i < 250 && still < 33 && !hands && box.isConnected; i++) {
                still = wvScrollsPut(box, list).length ? 0 : still + 1;
                await wvSleep(60);
            }
            if (!hands && box.isConnected) wvScrollsPut(box, list, true);
        }
        finally { for (const e of on) box.removeEventListener(e, used, { capture: true }); }
    }

    // ---- the moves -------------------------------------------------------------------------------

    /** Page tab `id` of `from` into the main window `to`: its id there, or null when it stayed. */
    _wvPtMove(from: Window, id: string, to: Window, index?: number): string | null {
        const t = tabOf(from, id), P = this as unknown as Host;
        if (!t || from === to || wvWindowLeaving(to)) return null;
        const c = this._wvPtCarry(from, t), there = c && this._wvPtArrive(to, c, index);
        if (!there) return null;
        // Zotero 10 loads a neighbour it selects in the window in front (tabs.ts).
        if (!wvNativeWindows()) P._wvSafeguardSourceSelectionBeforeClose(from, id);
        (from as Win).Zotero_Tabs.close(id, { skipHistory: true, skipFocus: true });
        to.focus();
        return there;
    }
    /** Page tab `id` into a new main window, where it was dropped (`g`) when Zotero says where. */
    async _wvPtToNewWindow(from: Window, id: string, g?: Geometry | null): Promise<string | null> {
        const P = this as unknown as Host;
        if (!free(tabOf(from, id)) || leaving.has(from)) return null;
        leaving.add(from);
        try {
            const w = await P._wvOpenSeveralNewWindow(from);
            if (!w) return null;
            // Not before the window's tabs are kept out of Zotero's session (people.ts _wvPeopleTabFiltered).
            for (let i = 0; i < 100 && !w.closed && !P._wvPeopleTabFiltered(w); i++) await wvSleep(50);
            if (P._wvDestroyed || w.closed) return null;
            if (g) { w.moveTo(g.screenX, g.screenY); w.resizeTo(g.width, g.height); }
            const there = this._wvPtMove(from, id, w);
            // The tab was closed or pinned meanwhile: the window was opened for it alone.
            if (!there) w.close();
            return there;
        }
        finally { leaving.delete(from); }
    }
    /** What Zotero's hooks for these tabs do (lib/tab-session.ts). */
    _wvPtHooks(win: Window): WvTabMove {
        return {
            entry: (tab) => {
                const lp = live(), c = lp && lp._wvPtCarry(win, tab as Tab);
                return { type: (tab as Tab).type, title: (tab as Tab).title || "", data: c ? wvPageHold(c) : {} };
            },
            take: (tab, index) => { const lp = live(), c = wvPageClaim(tab) as Carried | null; return lp && c ? lp._wvPtArrive(win, c, index) : null; },
            newWindow: async (tab, geometry) => { const lp = live(); if (lp) await lp._wvPtToNewWindow(win, (tab as Tab).id, geometry as Geometry | null); },
        };
    }

    // ---- the drag, on Zotero 10 --------------------------------------------------------------------

    /** The drag of a tab without an item starts in `win`: a page tab can be dropped on another main window's strip, or outside. */
    _wvPtDragStart(win: Window, tab: Tab, e: DragEvent): void {
        const lp = live();
        if (!lp || wvNativeWindows() || !free(tab)) return;
        const type = wvTabContentType(tab.type);
        lp._wvPageTabDrag = { tabID: tab.id, page: true };
        lp._wvMainTabDragSourceWin = win;
        lp._wvMergeDragInfo = { itemID: null, title: tab.title || "", readerType: "", icon: type };
        e.dataTransfer?.setData(MIME, JSON.stringify({ itemID: null, page: true, tabType: type, sourceTabId: tab.id }));
    }

    // ---- the menu ------------------------------------------------------------------------------------

    /** A page tab's menu, as Zotero has just built it: no "Show in Library", which selects the tab's item (tabs.js _openMenu puts
     *  it on every tab but a library's); no "Move to New Window" where windows are off. The entry itself never shows. */
    _wvPtMenu(): void {
        const MM = Zotero.MenuManager as unknown;
        if (!MM || menuKey) return;
        menuKey = (wvMMRegister(MM, { menuID: "weavero-page-tab", pluginID: "weavero@mjthoraval", target: "main/tab", menus: [{
            menuType: "menuitem", l10nID: "weavero-people-menu-show",
            onShowing: (_e: unknown, ctx: { setVisible: (on: boolean) => void; menuElem?: Element | null; tabID?: string }) => {
                ctx.setVisible(false);
                const lp = live(), popup = ctx.menuElem && ctx.menuElem.parentElement, win = popup && popup.ownerDocument.defaultView, t = win && ctx.tabID ? tabOf(win, ctx.tabID) : null;
                if (!lp || !popup || !t || !wvOnlyTabType(t.type)) return;
                const show = lp._wvTabMenuFind(popup, "showInLibrary");
                if (show) wvSetBoolAttr(show, "hidden", true);
                if (wvNativeWindows() || lp._wvMultiMainOn()) return;
                const word = Zotero.getString("tabs.moveToWindow"), move = lp._wvTabMenuFind(popup, "moveTab", "menu");
                for (const mi of Array.from(move ? move.querySelectorAll("menuitem") : [])) if (mi.getAttribute("label") === word) wvSetBoolAttr(mi, "hidden", true);
            },
        }] }) as string | false) || null;
    }
    /** Move Tab's entries for the page tabs among `ids`: the other main windows, where there are some. True when any was added. */
    _wvPtMoveTargets(win: Window, popup: Element, ids: string[], before: Element | null): boolean {
        const P = this as unknown as Host, pages = ids.filter((id) => free(tabOf(win, id)));
        if (!pages.length || !(wvMainWins() as Window[]).some((w) => w !== win && !wvWindowLeaving(w))) return false;
        return P._wvBuildMoveTargetsInto(popup.ownerDocument, popup, win, (t) => { const lp = live(); if (lp) for (const id of pages) lp._wvPtMove(win, id, t.win); }, before, true) > 0;
    }
}

const _ptDescriptors = Object.getOwnPropertyDescriptors(_PageTabsMixin.prototype);
delete (_ptDescriptors as { constructor?: unknown }).constructor;
export const pageTabsMethods = _ptDescriptors;
