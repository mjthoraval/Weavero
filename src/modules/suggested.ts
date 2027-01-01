// Module: the Suggested tab (MJT 2026-12-26 06:59, "start a suggested tab, with different options in there to make it library wide
// or more focused on sub-sets, like opening it from several selected papers"): one tab per main window, of a type of Weavero's
// ("wvsuggested"), opened from the menu of a library, of collections, of a saved search, of a tag, of several papers, of a note, of a
// researcher, and from File. What it shows is
// suggested-view.ts's; here it is opened, closed, kept across restarts and taken away.
//
// As the Researchers tab (people.ts), whose ways it follows: Zotero's session never holds it (lib/tab-session.ts), it is
// recorded in suggested-tabs.json with what its window held, and comes back in the window that holds the same.
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvInjectStyle, wvRemoveStyle, WV_BTN_CSS } from "../lib/style";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvStr } from "../lib/l10n";
import { wvMenuItem, wvMMRegister, wvMMUnregister } from "../lib/menu";
import { wvClosePageTab, wvMainWins } from "../lib/windows";
import { wvStorePath, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvRestoreRunning, wvTabContentType } from "../lib/tab-session";
import { wvUIRoot, wvUIRootRelease } from "../lib/ui-roots";
import { wvMenuHalfIcons } from "./constants";
import { wvRefsSecStyle } from "./refs";
import { wvCbSecStyle } from "./cited-by";
import { WV_CONN_ROUND_CSS } from "./connections-round-css";
import { WV_CONN_LEGEND_CSS } from "./connections-legend";
import { wvPpFingerprintOf, wvPpFpScore } from "./people";
import { WV_SG_VIEWS } from "../lib/suggest";
import { WV_SG_LAST, wvSgForget } from "./suggested-count";
import { WV_SG_CSS, WV_SG_LIST_LEAST, WvSgTabView } from "./suggested-view";
import { wvSgIconBody } from "../lib/suggest-icons";
import { wvPageTabIconCSS } from "../lib/tab-icon";
import { wvSgTagBase } from "../lib/suggest-tags";
import type { WvSgCarried, WvSgSaved } from "./suggested-view";
import { WV_SG_KINDS, wvSgBaseOfItems, wvSgBaseOfRows, wvSgBaseThere, wvSgPersonHas } from "./suggested-base";
import type { WvSgBase, WvSgTreeRow } from "./suggested-base";
import { WV_SG_TB_PREF } from "./suggested-toolbar";
import { WV_LO_TAB_TYPE } from "./libover";

export const WV_SG_TAB_TYPE = "wvsuggested";
const STYLE_ID = "wv-sg-style", SELECT_KEY = "wv-sg-select", TABS_FILE = "suggested-tabs.json", PREF = "suggestedTab", PLUGIN_ID = "weavero@mjthoraval", TAG_ITEM = "wv-sg-tag-item";
/** A recorded tab waits so long for its window, which must hold so much of what it held (people.ts). */
const PENDING_MS = 90000, SAME = 0.8;

interface Tab { id: string; type: string; pinned?: boolean }
interface Tabs { _tabs: Tab[]; selectedID: string; add(o: object): { id: string; container: Element }; close(id: string, o?: object): void; select(id: string): void; setPinned?(id: string, on: boolean): void; move(id: string, i: number): void }
type Win = Window & { Zotero_Tabs: Tabs };
/** A recorded tab: its window's (people.ts wvPpFingerprintOf), its place, selected, pinned, and what it showed. */
interface Rec { w: string[]; i: number; sel: boolean; pin?: boolean; st: WvSgSaved }
type MenuCtx = { items?: Zotero.Item[]; collectionTreeRows?: WvSgTreeRow[]; menuElem?: Element | null; setVisible?: (on: boolean) => void };

/** The methods and the state of other modules used here. */
interface Host {
    _wvDestroyed?: boolean; _wvQuitting?: boolean; _wvTabGroupRestoreGuard?: unknown;
    _wvPref(name: string): unknown;
    _wvWireTag(): string;
    _wvBlEnsureFtl(win: Window): void;
    _wvPeoplePaneOff(win: Window): void;
    _wvPeoplePaneMark(win: Window, on: boolean): void;
    _wvPeoplePaneBack(win: Window): void;
    _wvPeopleStartReady(): boolean;
    _wvPeopleTabsPending(): unknown[];
    _wvPeopleTabFiltered(win: Window): boolean;
    _wvPeopleSplitBack(win: Window, n: number): void;
    _wvSgTbApplyAll(): void;
    _wvConnSecRefresh(): void;
}
const live = (): (Host & _SuggestedMixin) | null => { const p = wvLivePlugin() as (Host & _SuggestedMixin) | null; return p && !p._wvDestroyed ? p : null; };

const views: Map<Window, { tabID: string; v: WvSgTabView }> = new Map();
let pending: Rec[] = [], until = 0, wasRead = false, reading = false, last = "", observer: string | null = null, menuKeys: string[] = [], prefObs: symbol[] = [];
const timers: Record<"persist" | "restore", unknown> = { persist: null, restore: null };

const tabOf = (win: Window): Tab | null => { const Z = (win as Win).Zotero_Tabs; return (Z && Z._tabs.find((t) => wvTabContentType(t.type) === WV_SG_TAB_TYPE)) || null; };
/** The tab's icon, in the tab bar, in the tabs menu, in a split's head. */
export const WV_SG_ICON_CSS = wvPageTabIconCSS(WV_SG_TAB_TYPE, wvSgIconBody);
const CSS = `${WV_BTN_CSS}
#tabs-deck > [data-wv-suggested] { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: clip; position: relative; }
:root[wv-people-paneoff] :is(#zotero-context-splitter, #zotero-context-splitter-stacked, #zotero-context-pane) { display: none !important; }
${WV_SG_ICON_CSS}
${WV_CONN_ROUND_CSS}
${WV_CONN_LEGEND_CSS}
${WV_SG_CSS}`;

/** What a record or a caller gives, made whole; null for no base that is still there. */
function savedOf(x: Partial<WvSgSaved> | null | undefined): WvSgSaved | null {
    const b = x && x.base;
    if (!b || typeof b.lib !== "number" || !WV_SG_KINDS.includes(b.kind) || !wvSgBaseThere(b)) return null;
    return { base: b, view: x!.view === "hidden" || WV_SG_VIEWS.includes(x!.view as never) ? x!.view! : "best", mode: x!.mode === "list" || x!.mode === "map" ? x!.mode : "both", side: x!.side !== false, split: typeof x!.split === "number" && x!.split > 0 && x!.split < 1 ? x!.split : undefined, list: typeof x!.list === "number" && x!.list >= WV_SG_LIST_LEAST ? x!.list : undefined,
        last: (Array.isArray(x!.last) ? x!.last : []).filter((l) => l && WV_SG_KINDS.includes(l.kind) && wvSgBaseThere(l)).slice(0, WV_SG_LAST) };
}

class _SuggestedMixin {
    _wvSgOn(): boolean { return !!(this as unknown as Host)._wvPref(PREF); }

    _wvSgInit(): void {
        if (!prefObs.length) for (const [k, go] of [[PREF, (lp: Host & _SuggestedMixin) => lp._wvSgApply()], [WV_SG_TB_PREF, (lp: Host & _SuggestedMixin) => lp._wvSgTbApplyAll()]] as const) {
            prefObs.push(Zotero.Prefs.registerObserver("weavero." + k, () => { const lp = live(); if (lp) go(lp); }) as unknown as symbol);
        }
        this._wvSgApply();
    }
    /** The switch: the menus, the observer, the recorded tabs back; or none of them, and every such tab closed. The Connections
     *  section on screen is drawn again: its Suggested line comes or goes with the tab its "Show All" opens. */
    _wvSgApply(): void {
        (this as unknown as Host)._wvSgTbApplyAll();
        (this as unknown as Host)._wvConnSecRefresh();
        if (this._wvSgOn()) {
            this._wvSgMenus();
            for (const w of wvMainWins() as Window[]) this._wvSgTagMenu(w);
            this._wvSgWatch();
            void this._wvSgLoad().catch((e: unknown) => Zotero.logError(e as Error));
            return;
        }
        this._wvSgMenusOff();
        for (const w of wvMainWins() as Window[]) this._wvSgClose(w);
    }
    /** The plugin stops: the tabs recorded, then closed, their sheet with them. Not at a quit: the last record is the restart's. */
    _wvSgDestroy(): void {
        const P = this as unknown as Host;
        for (const k of ["persist", "restore"] as const) { if (timers[k] !== null) wvClearTimeout(timers[k]); timers[k] = null; }
        for (const o of prefObs.splice(0)) Zotero.Prefs.unregisterObserver(o);
        if (observer !== null) { Zotero.Notifier.unregisterObserver(observer); observer = null; }
        this._wvSgMenusOff();
        if (!Services.startup.shuttingDown && !P._wvQuitting) {
            this._wvSgPersist(true);
            for (const w of wvMainWins() as Window[]) this._wvSgClose(w);
        }
        for (const x of views.values()) x.v.stop();
        views.clear();
        wvSgForget();
        // Started again, it reads the file again.
        wasRead = false; pending = []; last = "";
    }

    // ---- the menus ---------------------------------------------------------------------------

    _wvSgMenus(): void {
        const MM = Zotero.MenuManager as unknown;
        if (!MM || menuKeys.length) return;
        const winOf = (ctx: MenuCtx): Window => ((ctx.menuElem && ctx.menuElem.ownerDocument.defaultView) || Zotero.getMainWindow()) as unknown as Window;
        const papers = (ctx: MenuCtx): WvSgBase | null => wvSgBaseOfItems(ctx.items || []), place = (ctx: MenuCtx): WvSgBase | null => wvSgBaseOfRows(ctx.collectionTreeRows || []);
        for (const [target, of] of [["main/library/item", papers], ["main/library/collection", place]] as const) {
            const key = wvMMRegister(MM, { menuID: "weavero-suggested-" + target.split("/").pop(), pluginID: PLUGIN_ID, target, menus: [{
                menuType: "menuitem", l10nID: "weavero-suggested-menu-show", ...wvMenuHalfIcons(wvSgIconBody),
                onShowing: (_e: unknown, ctx: MenuCtx) => { const lp = live(); if (ctx.setVisible) ctx.setVisible(!!lp && lp._wvSgOn() && !!of(ctx)); },
                onCommand: (_e: unknown, ctx: MenuCtx) => { const lp = live(), b = of(ctx); if (lp && b) lp._wvSgOpen(winOf(ctx), { base: b }); },
            }] }) as string | false;
            if (key) menuKeys.push(key);
        }
    }
    _wvSgMenusOff(): void {
        for (const k of menuKeys) wvMMUnregister(Zotero.MenuManager as unknown as { unregisterMenu?: (key: string) => unknown }, k);
        menuKeys = [];
        for (const w of wvMainWins() as Window[]) w.document.getElementById(TAG_ITEM)?.remove();
    }
    /** The menu of a tag in the tag selector: Zotero's own popup, with no place for plugins. Its container knows the tag. */
    _wvSgTagMenu(win: Window): void {
        const pop = win.document.getElementById("tag-menu");
        if (!pop || !this._wvSgOn()) return;
        win.document.getElementById(TAG_ITEM)?.remove();
        wvMenuItem(win.document, { label: wvStr("weavero-suggested-menu-show", null, "label"), attrs: { id: TAG_ITEM }, onCommand: () => {
            const lp = live(), sel = (win as unknown as { ZoteroPane?: { tagSelector?: { contextTag?: { name: string }; selectedTags?: Set<string>; libraryID?: number } } }).ZoteroPane?.tagSelector;
            if (!lp || !sel || !sel.contextTag || !sel.libraryID) return;
            // The tags selected there, when this one is among them: the papers that have them all, as the items list shows them.
            const name = sel.contextTag.name, all = sel.selectedTags, base = wvSgTagBase(sel.libraryID, all && all.has(name) ? all : [name], false);
            if (base) lp._wvSgOpen(win, { base });
        } }, pop);
        // Zotero greys every entry in a library that is read only; this one changes nothing.
        wvListen(pop, "wv-sg-tag", "popupshowing", () => { win.document.getElementById(TAG_ITEM)?.removeAttribute("disabled"); }, false, (this as unknown as Host)._wvWireTag());
    }
    /** The entry in a researcher's menus: for one with papers in the libraries. */
    _wvSgPersonItem(win: Window, pop: Element, id: string): void {
        if (!this._wvSgOn() || !wvSgPersonHas(id)) return;
        wvMenuItem(win.document, { label: wvStr("weavero-suggested-menu-show", null, "label"), attrs: { "data-wv-pp-rmenu": "suggested" },
            onCommand: () => { const lp = live(); if (lp) lp._wvSgOpen(win, { base: { kind: "person", lib: Zotero.Libraries.userLibraryID, id } }); } }, pop);
    }

    // ---- the tab -----------------------------------------------------------------------------

    /** `win`'s Suggested tab, made the first time, on `base` when given; without one, on what it showed, else on the library. */
    _wvSgOpen(win: Window, o: { base?: WvSgBase; index?: number; select?: boolean; st?: WvSgSaved | null; carried?: WvSgCarried } = {}): Tab | null {
        const P = this as unknown as Host, Z = (win as Win).Zotero_Tabs, doc = win.document;
        if (!this._wvSgOn() || !Z) return null;
        let t = tabOf(win), at = views.get(win);
        if (!t || !at) {
            if (t) this._wvSgClose(win);
            const st = savedOf(o.carried || o.st) || savedOf({ base: o.base || { kind: "library", lib: Zotero.Libraries.userLibraryID }, mode: "both", side: true })!;
            P._wvBlEnsureFtl(win);
            wvRefsSecStyle(doc);
            wvCbSecStyle(doc);
            // Last: its rules win over those of the same weight.
            const css = wvInjectStyle(doc, STYLE_ID, CSS) as Element;
            (css.parentNode as Node).appendChild(css);
            const r = Z.add({ type: WV_SG_TAB_TYPE, title: wvStr("weavero-suggested-tab-title", null, null), data: { icon: WV_SG_TAB_TYPE }, index: o.index === undefined ? undefined : Math.min(o.index, Z._tabs.length), select: false }), box = r.container as HTMLElement;
            t = Z._tabs.find((x) => x.id === r.id) || null;
            if (!t) return null;
            box.setAttribute("data-wv-suggested", "true");
            wvUIRoot(box, P._wvWireTag());
            const v = new WvSgTabView(win, box, st, () => { const lp = live(); if (lp) lp._wvSgPersistSoon(); });
            box.addEventListener("UIPropertiesChanged", () => { if (views.get(win)?.v === v) v.draw(); });
            at = { tabID: t.id, v };
            views.set(win, at);
            this._wvSgWatch();
            // In Zotero's switch itself, before it is painted (people.ts _wvPeopleWireSelect).
            const deck = doc.getElementById("tabs-deck");
            if (deck) wvListen(deck, SELECT_KEY, "tab-selection-change", (e: CustomEvent<{ selected?: boolean }>) => { const lp = live(); if (lp && e.detail && e.detail.selected) lp._wvSgSelected(win); }, true, P._wvWireTag());
        }
        else if (o.base) at.v.rebase(o.base);
        // The page of a tab coming from another window (page-tabs.ts).
        if (o.carried) at.v.take(o.carried);
        if (o.select !== false) { if (Z.selectedID !== t.id) Z.select(t.id); this._wvSgSelected(win); }
        this._wvSgPersistSoon();
        return t;
    }
    _wvSgTabID(win: Window): string { return tabOf(win)?.id || ""; }
    _wvSgViewOf(win: Window): WvSgTabView | null { return views.get(win)?.v || null; }

    /** The tab in front: Zotero's item pane, which knows no such tab, put away; the list counted. */
    _wvSgSelected(win: Window): void {
        const P = this as unknown as Host, at = views.get(win);
        if (!at) return;
        if ((win as Win).Zotero_Tabs.selectedID !== at.tabID) { P._wvPeoplePaneBack(win); at.v.leave(); return; }
        P._wvPeoplePaneOff(win);
        at.v.show();
    }

    _wvSgClose(win: Window): void {
        const t = tabOf(win), Z = (win as Win).Zotero_Tabs;
        if (t) { if (Z.selectedID === t.id) (this as unknown as Host)._wvPeoplePaneMark(win, false); wvClosePageTab(win, t.id); }
        this._wvSgDrop(win);
    }
    /** What is left of a closed tab. */
    _wvSgDrop(win: Window): void {
        const at = views.get(win);
        if (at) { views.delete(win); at.v.stop(); wvUIRootRelease(at.v.box); }
        if (win.closed) return;
        const deck = win.document.getElementById("tabs-deck");
        if (deck) wvUnlisten(deck, SELECT_KEY);
        wvRemoveStyle(win.document, STYLE_ID);
    }
    /** Ctrl+Shift+T (lib/tab-session.ts): as it was closed. False when it is off, or when the window has one. */
    async _wvSgReopen(win: Window, index: number): Promise<boolean> { return !tabOf(win) && !!this._wvSgOpen(win, { index, select: false, st: closed.get(win) }); }

    _wvSgWatch(): void {
        if (observer !== null) return;
        observer = Zotero.Notifier.registerObserver({
            notify: (event: string, type: string) => {
                const lp = live();
                if (!lp) return;
                if (type === "item") { if (event !== "redraw" && event !== "refresh") for (const x of views.values()) x.v.moved(); return; }
                for (const [w, x] of Array.from(views)) if (w.closed || !tabOf(w)) { closed.set(w, x.v.saved()); lp._wvSgDrop(w); }
                if (event === "select") for (const w of views.keys()) lp._wvSgSelected(w);
                if (event === "add") lp._wvSgRestoreSoon(1000);
                if (event === "add" || event === "close" || event === "select") lp._wvSgPersistSoon();
            },
        }, ["tab", "item"], "weavero-suggested");
    }

    // ---- the tab across restarts ----------------------------------------------------------------

    _wvSgPersist(now = false): void {
        const P = this as unknown as Host;
        if (!wasRead || (!now && (P._wvQuitting || P._wvDestroyed)) || Services.startup.shuttingDown) return;
        const tabs: Rec[] = [];
        for (const [w, x] of views) {
            const Z = (w as Win).Zotero_Tabs, t = w.closed ? null : tabOf(w);
            // Its place without the Library Overview tab, which comes back after this one (libover.ts).
            if (t) tabs.push({ w: wvPpFingerprintOf(w), i: Z._tabs.filter((x) => wvTabContentType(x.type) !== WV_LO_TAB_TYPE).indexOf(t), sel: Z.selectedID === t.id, pin: t.pinned ? true : undefined, st: x.v.saved() });
        }
        const doc = { v: 1, tabs: tabs.concat(this._wvSgPending()) }, json = JSON.stringify(doc);
        if (json === last) return;
        last = json;
        void wvStoreWrite(wvStorePath(TABS_FILE), doc, { pretty: null, report: true }).then((r) => { if (!r.ok && last === json) last = ""; }).catch((e: unknown) => Zotero.logError(e as Error));
    }
    _wvSgPersistSoon(): void {
        if (timers.persist !== null) wvClearTimeout(timers.persist);
        timers.persist = wvTimeout(() => { timers.persist = null; const lp = live(); if (lp) lp._wvSgPersist(); }, 800);
    }
    _wvSgPending(): Rec[] { if (pending.length && Date.now() > until) pending = []; return pending; }

    /** Its file is being read: what waits is not known yet (libover.ts comes back after this tab). */
    _wvSgReading(): boolean { return reading; }

    async _wvSgLoad(): Promise<void> {
        if (wasRead) return;
        reading = true;
        const r = await wvStoreRead(wvStorePath(TABS_FILE), { retries: 0, onParseError: "keep", gate: "file" }).finally(() => { reading = false; });
        if (live() !== (this as unknown)) return;
        // Not readable now: never written over.
        wasRead = r.status !== "io-error";
        const l = r.status === "ok" && r.doc ? (r.doc as { tabs?: Rec[] }).tabs : null;
        pending = Array.isArray(l) ? l.filter((x) => x && Array.isArray(x.w) && !!x.st) : [];
        until = Infinity;
        if (!pending.length) return;
        await Zotero.uiReadyPromise;
        until = Date.now() + PENDING_MS;
        const lp = live();
        if (lp) lp._wvSgRestoreSoon(0);
    }
    _wvSgRestoreSoon(ms: number): void {
        if (!this._wvSgPending().length || until === Infinity) return;
        if (timers.restore !== null) wvClearTimeout(timers.restore);
        timers.restore = wvTimeout(() => { timers.restore = null; const lp = live(); if (lp) lp._wvSgRestore(); }, ms);
    }
    /** Each recorded tab into the window that holds what its window held, at its place; after the Researchers tab, whose place
     *  does not count this one. */
    _wvSgRestore(): void {
        const P = this as unknown as Host, wins = (wvMainWins() as Window[]).filter((w) => !w.closed && !!(w as Win).Zotero_Tabs);
        if (!this._wvSgOn()) return;
        if (P._wvTabGroupRestoreGuard && !P._wvPeopleStartReady()) { this._wvSgRestoreSoon(500); return; }
        // A Researchers tab still to come to the same window; one whose window is not there is not waited for.
        const people = (w: Window): boolean => P._wvPeopleTabsPending().some((r) => { const at = (r as { w?: unknown }).w; return !Array.isArray(at) || wvPpFpScore(at, wvPpFingerprintOf(w)) >= SAME; });
        let wait = 2000;
        for (const rec of this._wvSgPending().slice()) {
            const best = wins.map((w) => ({ w, n: tabOf(w) ? 0 : wvPpFpScore(rec.w, wvPpFingerprintOf(w)) })).sort((a, b) => b.n - a.n)[0], st = savedOf(rec.st);
            if (st && (!best || best.n < SAME || wvRestoreRunning(best.w) || !P._wvPeopleTabFiltered(best.w))) continue;
            if (st && people(best.w)) { wait = 500; continue; }
            const t = st && this._wvSgOpen(best.w, { index: rec.i, select: rec.sel, st }), Z = st && (best.w as Win).Zotero_Tabs;
            pending = pending.filter((x) => x !== rec);
            if (!t || !Z) continue;
            if (rec.pin && Z.setPinned) { Z.setPinned(t.id, true); Z.move(t.id, rec.i); }
            P._wvPeopleSplitBack(best.w, 0);
        }
        this._wvSgRestoreSoon(wait);
    }
}
/** What a tab the user closed showed, for Ctrl+Shift+T. */
const closed: WeakMap<Window, WvSgSaved> = new WeakMap();

const _sgDescriptors = Object.getOwnPropertyDescriptors(_SuggestedMixin.prototype);
delete (_sgDescriptors as { constructor?: unknown }).constructor;
export const suggestedMethods = _sgDescriptors;
