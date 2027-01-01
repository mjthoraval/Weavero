// Module: the Library Overview tab (MJT 2026-12-29): the years, researchers, journals, collections and tags of a library or a collection, each a way
// to the papers. One tab per main window, of a type of Weavero's ("wvlibover"), opened from the menu of a library or a collection and
// from File. What it shows is libover-view.ts's; here it is opened, closed, kept across restarts and taken away.
//
// As the Suggested tab (suggested.ts), whose ways it follows: Zotero's session never holds it (lib/tab-session.ts), it is recorded in
// libover-tabs.json with what its window held, and comes back in the window that holds the same, after the two other page tabs: each records its
// place without those that come back later.
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties. Guard: test/libover.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvInjectStyle, wvRemoveStyle, WV_BTN_CSS } from "../lib/style";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import type { WvLoCarried, WvLoLook, WvLoPage, WvLoSaved, WvLoScope } from "../lib/libover-types";
import { wvMMRegister, wvMMUnregister } from "../lib/menu";
import { wvClosePageTab, wvLastMainWindow, wvMainWins } from "../lib/windows";
import { wvStorePath, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvRestoreRunning, wvTabContentType } from "../lib/tab-session";
import { wvUIRoot, wvUIRootRelease } from "../lib/ui-roots";
import { wvMenuHalfIcons } from "./constants";
import { wvPageTabIconCSS } from "../lib/tab-icon";
import { WV_CONN_LEGEND_CSS } from "./connections-legend";
import { WV_LO_CSS } from "./libover-css";
import { wvLoPageMenu, wvLoScopeMenu } from "./libover-menu";
import { wvLoReader } from "./libover-read";
import { wvLoLibOfPane, wvLoSameScope, wvLoScopeOfRows, wvLoScopeThere } from "./libover-scope";
import { wvLoMakePage } from "./libover-view";
import { wvPpFingerprintOf, wvPpFpScore } from "./people";
import type { WvSgTreeRow } from "./suggested-base";

export const WV_LO_TAB_TYPE = "wvlibover";
const STYLE_ID = "wv-lo-style", SELECT_KEY = "wv-lo-select", TABS_FILE = "libover-tabs.json", PREF = "libraryOverview", PLUGIN_ID = "weavero@mjthoraval";
/** A recorded tab waits so long for its window, which must hold so much of what it held (people.ts). */
const PENDING_MS = 90000, SAME = 0.8;

interface Tab { id: string; type: string; pinned?: boolean }
interface Tabs { _tabs: Tab[]; selectedID: string; add(o: object): { id: string; container: Element }; close(id: string, o?: object): void; select(id: string): void; setPinned?(id: string, on: boolean): void; move(id: string, i: number): void }
type Win = Window & { Zotero_Tabs: Tabs };
/** A recorded tab: its window's (people.ts wvPpFingerprintOf), its place, selected, pinned, and what it showed. */
interface Rec { w: string[]; i: number; sel: boolean; pin?: boolean; st: WvLoSaved }
type MenuCtx = { collectionTreeRows?: WvSgTreeRow[]; menuElem?: Element | null; setVisible?: (on: boolean) => void };

/** The methods and the state of other modules used here. */
interface Host {
    _wvDestroyed?: boolean; _wvQuitting?: boolean; _wvTabGroupRestoreGuard?: unknown;
    _wvPref(name: string): unknown;
    _wvWireTag(): string;
    _wvBlEnsureFtl(win: Window): void;
    _wvPeopleOn(): boolean;
    _wvPeoplePaneOff(win: Window): void;
    _wvPeoplePaneMark(win: Window, on: boolean): void;
    _wvPeoplePaneBack(win: Window): void;
    _wvPeopleStartReady(): boolean;
    _wvPeopleTabsPending(): unknown[];
    _wvPeopleTabFiltered(win: Window): boolean;
    _wvPeopleSplitBack(win: Window, n: number): void;
    _wvSgOn(): boolean;
    _wvSgPending(): unknown[];
    _wvSgReading(): boolean;
}
const live = (): (Host & _LibOverMixin) | null => { const p = wvLivePlugin() as (Host & _LibOverMixin) | null; return p && !p._wvDestroyed ? p : null; };

const views: Map<Window, { tabID: string; v: WvLoPage }> = new Map();
/** What a tab the user closed showed, for Ctrl+Shift+T. */
const closed: WeakMap<Window, WvLoSaved> = new WeakMap();
let pending: Rec[] = [], until = 0, wasRead = false, last = "", observer: string | null = null, menuKey: string | null = null, prefObs: symbol | null = null;
/** The last main window closed: what it had is kept, for the next start or, where Zotero goes on without a window, for the next one opened. */
let held = false;
/** The windows that closed: Zotero lists one a moment longer. */
const gone: WeakSet<Window> = new WeakSet();
/** How the last page looked: the next new one looks the same. */
let look: WvLoLook | null = null;
const timers: Record<"persist" | "restore", unknown> = { persist: null, restore: null };

const tabOf = (win: Window): Tab | null => { const Z = (win as Win).Zotero_Tabs; return (Z && Z._tabs.find((t) => wvTabContentType(t.type) === WV_LO_TAB_TYPE)) || null; };

/** What is written of the tab of `w`, whose page is `v`; null when its tab is gone. */
function recOf(w: Window, v: WvLoPage): Rec | null {
    const Z = (w as Win).Zotero_Tabs, t = tabOf(w);
    return t ? { w: wvPpFingerprintOf(w), i: Z._tabs.indexOf(t), sel: Z.selectedID === t.id, pin: t.pinned ? true : undefined, st: v.saved() } : null;
}

/** Three bars on a line, 16 px. */
export const wvLoIconBody = (paint: string): string => '<path d="M3,8H5V13H3ZM7,3H9V13H7ZM11,6H13V13H11ZM2,13H14V14H2Z" fill="' + paint + '"/>';
/** The tab's icon, in the tab bar, in the tabs menu, in a split's head. */
export const WV_LO_ICON_CSS = wvPageTabIconCSS(WV_LO_TAB_TYPE, wvLoIconBody);
const CSS = `${WV_BTN_CSS}
#tabs-deck > [data-wv-libover] { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: clip; position: relative; }
:root[wv-people-paneoff] :is(#zotero-context-splitter, #zotero-context-splitter-stacked, #zotero-context-pane) { display: none !important; }
${WV_LO_ICON_CSS}
${WV_CONN_LEGEND_CSS}
${WV_LO_CSS}`;

/** What a record or another window gives, made whole; null when its library is gone. Of a collection that is gone, its library. */
function savedOf(x: unknown): WvLoSaved | null {
    const s = x ? wvLo.saved(x) : null;
    if (!s || wvLoScopeThere(s.scope)) return s;
    const lib = { lib: s.scope.lib };
    return wvLoScopeThere(lib) ? { ...s, scope: lib } : null;
}
/** The page of `win` ends, before the sweep of the window (index.ts _wvStripWindowChrome) takes its table's node away: React must find it when it
 *  unmounts. What it showed is still told by saved(). */
export const wvLoPageStop = (win: Window): void => { views.get(win)?.v.stop(); };
/** A record still to come to the same window as `w`; one whose window is not there is not waited for. */
const comes = (l: unknown[], w: Window): boolean => l.some((r) => { const at = (r as { w?: unknown }).w; return !Array.isArray(at) || wvPpFpScore(at, wvPpFingerprintOf(w)) >= SAME; });

class _LibOverMixin {
    _wvLoOn(): boolean { return !!(this as unknown as Host)._wvPref(PREF); }

    _wvLoInit(): void {
        if (!prefObs) prefObs = Zotero.Prefs.registerObserver("weavero." + PREF, () => { const lp = live(); if (lp) lp._wvLoApply(); }) as unknown as symbol;
        this._wvLoApply();
    }
    /** The switch: the menu entry, the observer, the recorded tabs back; or none of them, and every such tab closed. */
    _wvLoApply(): void {
        if (this._wvLoOn()) {
            this._wvLoMenus();
            this._wvLoWatch();
            void this._wvLoLoad().catch((e: unknown) => Zotero.logError(e as Error));
            return;
        }
        this._wvLoMenusOff();
        for (const w of wvMainWins() as Window[]) this._wvLoClose(w);
        this._wvLoUnwatch();
        // Nothing hears of the tabs closed here: recorded now, or a start would bring them back.
        pending = [];
        held = false;
        this._wvLoPersist();
    }
    /** The plugin stops: the tabs recorded, then closed, their sheet with them. Not at a quit: the last record is the restart's. */
    _wvLoDestroy(): void {
        const P = this as unknown as Host;
        for (const k of ["persist", "restore"] as const) { if (timers[k] !== null) wvClearTimeout(timers[k]); timers[k] = null; }
        if (prefObs) { Zotero.Prefs.unregisterObserver(prefObs); prefObs = null; }
        this._wvLoUnwatch();
        this._wvLoMenusOff();
        if (!Services.startup.shuttingDown && !P._wvQuitting) {
            this._wvLoPersist(true);
            for (const w of wvMainWins() as Window[]) this._wvLoClose(w);
        }
        for (const x of views.values()) x.v.stop();
        views.clear();
        wvLoReader.drop();
        // Started again, it reads the file again.
        wasRead = held = false; pending = []; last = ""; look = null;
    }

    // ---- the menu ----------------------------------------------------------------------------

    /** Of one library or one collection in the left pane. The one in File is pane.ts's. */
    _wvLoMenus(): void {
        const MM = Zotero.MenuManager as unknown;
        if (!MM || menuKey) return;
        const of = (ctx: MenuCtx): WvLoScope | null => wvLoScopeOfRows(ctx.collectionTreeRows || []);
        menuKey = (wvMMRegister(MM, { menuID: "weavero-libover-collection", pluginID: PLUGIN_ID, target: "main/library/collection", menus: [{
            menuType: "menuitem", l10nID: "weavero-lo-menu-show", ...wvMenuHalfIcons(wvLoIconBody),
            onShowing: (_e: unknown, ctx: MenuCtx) => { const lp = live(); if (ctx.setVisible) ctx.setVisible(!!lp && lp._wvLoOn() && !!of(ctx)); },
            onCommand: (_e: unknown, ctx: MenuCtx) => {
                const lp = live(), scope = of(ctx), win = (ctx.menuElem && ctx.menuElem.ownerDocument.defaultView) || Zotero.getMainWindow();
                if (lp && scope) lp._wvLoOpen(win as unknown as Window, { scope });
            },
        }] }) as string | false) || null;
    }
    _wvLoMenusOff(): void {
        if (menuKey) wvMMUnregister(Zotero.MenuManager as unknown as { unregisterMenu?: (key: string) => unknown }, menuKey);
        menuKey = null;
    }
    /** From File: the library selected in the left pane. A tab that shows it already, or a collection of it, stays as it is. */
    _wvLoOpenFile(win: Window): Tab | null {
        const lib = wvLoLibOfPane(win), at = this._wvLoViewOf(win);
        return this._wvLoOpen(win, at && (!at.scope.lib || at.scope.lib === lib) && wvLoScopeThere(at.scope) ? {} : { scope: { lib } });
    }

    // ---- the tab -----------------------------------------------------------------------------

    /** `win`'s Library Overview, made the first time, on `scope` when given; without one, on what it shows, else on the library selected. */
    _wvLoOpen(win: Window, o: { scope?: WvLoScope; index?: number; select?: boolean; st?: WvLoSaved | null; carried?: WvLoCarried } = {}): Tab | null {
        const P = this as unknown as Host, Z = (win as Win).Zotero_Tabs, doc = win.document;
        if (!this._wvLoOn() || !Z) return null;
        let t = tabOf(win), at = views.get(win);
        if (!t || !at) {
            // Its page may still be there: Zotero tells of a tab closed a moment later.
            if (t || at) this._wvLoClose(win);
            const st = savedOf(o.carried || o.st) || { scope: o.scope || { lib: wvLoLibOfPane(win) }, st: wvLo.state(), look: look || wvLo.look() };
            P._wvBlEnsureFtl(win);
            // Last: its rules win over those of the same weight.
            const css = wvInjectStyle(doc, STYLE_ID, CSS) as Element;
            (css.parentNode as Node).appendChild(css);
            const r = Z.add({ type: WV_LO_TAB_TYPE, title: wvStr("weavero-lo-tab-title", null, null), data: { icon: WV_LO_TAB_TYPE }, index: o.index === undefined ? undefined : Math.min(o.index, Z._tabs.length), select: false }), box = r.container as HTMLElement;
            t = Z._tabs.find((x) => x.id === r.id) || null;
            if (!t) return null;
            box.setAttribute("data-wv-libover", "true");
            wvUIRoot(box, P._wvWireTag());
            // Asked by its box: a page may call while it is being made, and one that is gone has no say.
            const page = (): WvLoPage | null => { const x = views.get(win)?.v; return x && x.box === box ? x : null; };
            const v = wvLoMakePage(win, box, st, {
                changed: () => { const lp = live(), x = page(); if (!lp || !x) return; look = x.look; lp._wvLoPersistSoon(); },
                menu: (anchor, which) => { const x = page(); if (x) (which === "scope" ? wvLoScopeMenu : wvLoPageMenu)(anchor, x); },
            });
            box.addEventListener("UIPropertiesChanged", () => page()?.draw());
            at = { tabID: t.id, v };
            views.set(win, at);
            this._wvLoWatch();
            // In Zotero's switch itself, before it is painted (people.ts _wvPeopleWireSelect).
            const deck = doc.getElementById("tabs-deck");
            if (deck) wvListen(deck, SELECT_KEY, "tab-selection-change", (e: CustomEvent<{ selected?: boolean }>) => { const lp = live(); if (lp && e.detail && e.detail.selected) lp._wvLoSelected(win); }, true, P._wvWireTag());
        }
        else if (o.scope && !wvLoSameScope(at.v.scope, o.scope)) at.v.rebase(o.scope);
        // The page of a tab coming from another window (page-tabs.ts).
        if (o.carried) { at.v.take(o.carried); look = at.v.look; }
        if (o.select !== false) { if (Z.selectedID !== t.id) Z.select(t.id); this._wvLoSelected(win); }
        this._wvLoPersistSoon();
        return t;
    }
    _wvLoTabID(win: Window): string { return tabOf(win)?.id || ""; }
    _wvLoViewOf(win: Window): WvLoPage | null { return views.get(win)?.v || null; }

    /** The tab in front: Zotero's item pane, which knows no such tab, put away; the page counted. */
    _wvLoSelected(win: Window): void {
        const P = this as unknown as Host, at = views.get(win);
        if (!at) return;
        if ((win as Win).Zotero_Tabs.selectedID !== at.tabID) { P._wvPeoplePaneBack(win); at.v.leave(); return; }
        P._wvPeoplePaneOff(win);
        at.v.show();
    }

    _wvLoClose(win: Window): void {
        const t = tabOf(win), Z = (win as Win).Zotero_Tabs;
        if (t) { if (Z.selectedID === t.id) (this as unknown as Host)._wvPeoplePaneMark(win, false); wvClosePageTab(win, t.id); }
        this._wvLoDrop(win);
    }
    /** What is left of a closed tab; with the last one, what was read of the libraries. */
    _wvLoDrop(win: Window): void {
        const at = views.get(win);
        if (at) { views.delete(win); at.v.stop(); wvUIRootRelease(at.v.box); if (!views.size) wvLoReader.drop(); }
        if (win.closed) return;
        const deck = win.document.getElementById("tabs-deck");
        if (deck) wvUnlisten(deck, SELECT_KEY);
        wvRemoveStyle(win.document, STYLE_ID);
    }
    /** A main window closes (index.ts _wvMainWindowTeardown), its tabs still in it: its page goes now, not once Zotero has told of its tabs. A
     *  window closed beside others takes its tab with it; the last one's is kept in the record. */
    _wvLoWindowClosed(win: Window): void {
        const at = views.get(win);
        gone.add(win);
        if (wvLastMainWindow(win)) {
            const rec = at && recOf(win, at.v);
            pending = [...this._wvLoPending(), ...(rec ? [rec] : [])];
            held = !!pending.length;
            if (held) until = Infinity;
        }
        if (!at) return;
        this._wvLoDrop(win);
        this._wvLoPersistSoon();
    }
    /** Ctrl+Shift+T (lib/tab-session.ts): as it was closed. False when it is off, or when the window has one. */
    async _wvLoReopen(win: Window, index: number): Promise<boolean> { return !tabOf(win) && !!this._wvLoOpen(win, { index, select: false, st: closed.get(win) }); }

    /** The tabs of the windows; the libraries are watched by what reads them (libover-read.ts). */
    _wvLoWatch(): void {
        if (observer !== null) return;
        observer = Zotero.Notifier.registerObserver({
            notify: (event: string) => {
                const lp = live();
                if (!lp) return;
                for (const [w, x] of Array.from(views)) if (w.closed || !tabOf(w)) { closed.set(w, x.v.saved()); lp._wvLoDrop(w); }
                if (event === "select") for (const w of views.keys()) lp._wvLoSelected(w);
                if (event === "add") lp._wvLoRestoreSoon(1000);
                if (event === "add" || event === "close" || event === "select") lp._wvLoPersistSoon();
            },
        }, ["tab"], "weavero-libover");
    }
    _wvLoUnwatch(): void { if (observer !== null) Zotero.Notifier.unregisterObserver(observer); observer = null; }

    // ---- the tab across restarts ----------------------------------------------------------------

    _wvLoPersist(now = false): void {
        const P = this as unknown as Host;
        if (!wasRead || (!now && (P._wvQuitting || P._wvDestroyed)) || Services.startup.shuttingDown) return;
        const tabs: Rec[] = [];
        for (const [w, x] of views) {
            const rec = w.closed ? null : recOf(w, x.v);
            if (rec) tabs.push(rec);
        }
        const doc = { v: 1, tabs: tabs.concat(this._wvLoPending()), look: look || undefined }, json = JSON.stringify(doc);
        if (json === last) return;
        last = json;
        void wvStoreWrite(wvStorePath(TABS_FILE), doc, { pretty: null, report: true }).then((r) => { if (!r.ok && last === json) last = ""; }).catch((e: unknown) => Zotero.logError(e as Error));
    }
    _wvLoPersistSoon(): void {
        if (timers.persist !== null) wvClearTimeout(timers.persist);
        timers.persist = wvTimeout(() => { timers.persist = null; const lp = live(); if (lp) lp._wvLoPersist(); }, 800);
    }
    _wvLoPending(): Rec[] { if (pending.length && Date.now() > until) pending = []; return pending; }

    async _wvLoLoad(): Promise<void> {
        if (wasRead) return;
        // Held by another program for a moment: tried again, as the Researchers tab's record.
        const r = await wvStoreRead(wvStorePath(TABS_FILE), { onParseError: "keep", gate: "file" });
        if (live() !== (this as unknown)) return;
        // Not readable now: never written over.
        wasRead = r.status !== "io-error";
        const doc = r.status === "ok" && r.doc ? r.doc as { tabs?: Rec[]; look?: unknown } : null, l = doc && doc.tabs;
        // Made whole as a tab's own; one the user has opened meanwhile has its say.
        if (doc && doc.look && !look) look = wvLo.saved({ scope: { lib: 0 }, look: doc.look })?.look || null;
        pending = Array.isArray(l) && this._wvLoOn() ? l.filter((x) => x && Array.isArray(x.w) && !!x.st) : [];
        until = Infinity;
        if (!pending.length) return;
        await Zotero.uiReadyPromise;
        until = Date.now() + PENDING_MS;
        const lp = live();
        if (lp) lp._wvLoRestoreSoon(0);
    }
    _wvLoRestoreSoon(ms: number): void {
        // A window again, after the last one closed.
        if (held && (wvMainWins() as Window[]).some((w) => !w.closed && !gone.has(w))) { held = false; until = Date.now() + PENDING_MS; }
        if (!this._wvLoPending().length || until === Infinity) return;
        if (timers.restore !== null) wvClearTimeout(timers.restore);
        timers.restore = wvTimeout(() => { timers.restore = null; const lp = live(); if (lp) lp._wvLoRestore(); }, ms);
    }
    /** Each recorded tab into the window that holds what its window held, at its place; after the Researchers tab and the Suggested tab,
     *  whose places do not count this one. */
    _wvLoRestore(): void {
        const P = this as unknown as Host, wins = (wvMainWins() as Window[]).filter((w) => !w.closed && !gone.has(w) && !!(w as Win).Zotero_Tabs);
        if (!this._wvLoOn()) return;
        if (P._wvTabGroupRestoreGuard && !P._wvPeopleStartReady()) { this._wvLoRestoreSoon(500); return; }
        const others = (w: Window): boolean => (P._wvPeopleOn() && comes(P._wvPeopleTabsPending(), w)) || (P._wvSgOn() && (P._wvSgReading() || comes(P._wvSgPending(), w)));
        let wait = 2000;
        for (const rec of this._wvLoPending().slice()) {
            const best = wins.map((w) => ({ w, n: tabOf(w) ? 0 : wvPpFpScore(rec.w, wvPpFingerprintOf(w)) })).sort((a, b) => b.n - a.n)[0], st = savedOf(rec.st);
            if (st && (!best || best.n < SAME || wvRestoreRunning(best.w) || !P._wvPeopleTabFiltered(best.w))) continue;
            if (st && others(best.w)) { wait = 500; continue; }
            const t = st && this._wvLoOpen(best.w, { index: rec.i, select: rec.sel, st }), Z = st && (best.w as Win).Zotero_Tabs;
            pending = pending.filter((x) => x !== rec);
            if (!t || !Z) continue;
            if (rec.pin && Z.setPinned) { Z.setPinned(t.id, true); Z.move(t.id, rec.i); }
            P._wvPeopleSplitBack(best.w, 0);
        }
        this._wvLoRestoreSoon(wait);
    }
}

const _loDescriptors = Object.getOwnPropertyDescriptors(_LibOverMixin.prototype);
delete (_loDescriptors as { constructor?: unknown }).constructor;
export const libOverMethods = _loDescriptors;
