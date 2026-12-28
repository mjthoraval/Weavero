// The Connections tab of a researcher's page in a window of its own (peoplemap150; MJT 2026-12-26: "with a button for its own
// window"), made as the Publications' (people-popwin.ts), whose size, place and sheet helpers it uses: Zotero's basic viewer,
// one for each main window, closed with it, with its tab and at Weavero's shutdown.
//
//   - It shows the map (people-map.ts) of the researcher whose page the main window is on, and follows it. What was chosen
//     in the map is one state: it goes to the window and comes back with it.
//   - Based on a library or on several researchers (people-map-several.ts) it needs no page and follows none: the Connections
//     button over the Researchers list opens it so.
//   - Meanwhile the page's Connections tab holds one line with Show Window and Bring Back (people-ptabs.ts).
//
// Mixed onto WeaveroPlugin.prototype after people-map.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvLinkVarsByScheme } from "../lib/links";
import { wvMainWins, wvViewerBrowserAway } from "../lib/windows";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvUIRoot, wvUIRootsPrune } from "../lib/ui-roots";
import { wvPpDisplayName } from "../lib/people-record";
import type { WvPpRecord } from "../lib/people-record";
import { wvPpWinButton, wvPpWinElements, wvPpWinFitOpening, wvPpWinGeomSave } from "./people-popwin";
import type { WvPpWinGeom } from "./people-popwin";
import { wvPsIsOne, wvPsRead, wvPsSeeds, wvPsWhole } from "../lib/people-starts";
import { wvPmDrop, wvPmSetStart, wvPmStop, wvPmTitleOf } from "./people-map";
import { wvPmStartName } from "./people-map-several";

declare const Zotero: { debug(s: string): void };
declare const Services: { ww: { openWindow(parent: null, url: string, name: string, features: string, arg: unknown): Window | null } };

interface MapwinHost {
    _wvWireTag(): string;
    _wvPeopleViewOf(win: Window): { sel: string | null; ptab?: { tab: string | null } | null; checked?: Set<string>; paneSel?: string | null } | null;
    _wvPeopleTableOpen(win: Window, id: string, edit: boolean): void;
    _wvPeopleTabOf(win: Window): object | null;
    _wvPeopleTabRender(win: Window): void;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeoplePtabMoved(win: Window, tab: "map", back: boolean): void;
    _wvPpMapPut(win: Window, at: Window, host: HTMLElement): void;
    _wvPpMapOn(): boolean;
    ensureStylesIn(doc: Document): void;
}
type MapwinLive = MapwinHost & _PeopleMapwinMixin;
const live = (): MapwinLive | null => wvLivePlugin() as unknown as MapwinLive | null;
const dbg = (what: string, e: unknown): void => Zotero.debug("[Weavero] people map window " + what + ": " + (e instanceof Error ? e.message : ""));

/** Its size and place, one for every researcher: JSON {x, y, w, h}. */
export const WV_PP_MAPWIN_PREF = "weavero.people.mapWindow";
const GEOM: WvPpWinGeom = { pref: WV_PP_MAPWIN_PREF, w: 1100, h: 760 };
const UNLOAD = "lazy:ppMap:unload", MAIN_UNLOAD = "lazy:ppMap:mainUnload", RESIZE = "lazy:ppMap:resize";
/** The People tab's sheet in a main window (people.ts STYLE_ID). */
const TAB_STYLE_ID = "wv-people-tab-style", ROOT_ID = "wv-pp-map-root", XHTML = "http://www.w3.org/1999/xhtml";

interface MapWin { w: Window; ready: boolean; saveT: unknown }
/** Each main window's. */
const wins = new WeakMap<Window, MapWin>();

const css = (): string => `
${wvLinkVarsByScheme()}
#main-window { background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); }
.wv-pp-root.wv-pp-mapwin { flex: 1 1 0px; min-height: 0; height: auto; position: relative; display: flex; flex-direction: column; cursor: default; }
.wv-pp-mapwin > .wv-pp-maphead { flex: none; display: flex; align-items: center; gap: 8px; margin: 0; padding: 6px 12px; font-size: calc(1em * 15 / 13); font-weight: 600; }
.wv-pp-mapwin > .wv-pp-tslot:not(:empty) { padding: 4px 12px 0; }
.wv-pp-mapwin > .wv-pp-maphead > .wv-pp-popbtn { margin-inline-start: auto; }
.wv-pp-mapwin > .wv-pp-maphost { flex: 1 1 0; min-height: 0; display: flex; }
`;

/** The Connections window of main window `win`, open; null for none. */
export function wvPmWinOf(win: Window | null): Window | null {
    const m = win ? wins.get(win) : undefined;
    try { return m && !m.w.closed ? m.w : null; } catch (e) { return null; }   // ignored: a dead window
}

/** The windows of a page's tabs, the Publications' and the Connections', as the People tab of `win` is now. */
export function wvPpWinsDraw(p: unknown, win: Window) {
    const pp = p as Record<"_wvPpPopDraw" | "_wvPpMapwinDraw", (w: Window) => void>;
    pp._wvPpPopDraw(win);
    pp._wvPpMapwinDraw(win);
}

/** Closed without the map coming back to the page (its tab closed, the main window going). */
export function wvPmWinDrop(win: Window): void {
    const m = wins.get(win);
    wins.delete(win);
    try { wvUnlisten(win, MAIN_UNLOAD); } catch (e) {}   // ignored: a dead window
    if (!m) return;
    try {
        wvUnlisten(m.w, UNLOAD);
        wvUnlisten(m.w, RESIZE);
        wvClearTimeout(m.saveT);
        wvPmStop(win, m.w);
        if (m.ready) wvPpWinGeomSave(m.w, GEOM);
        if (!m.w.closed) m.w.close();
    }
    catch (e) { dbg("close", e); }
}

class _PeopleMapwinMixin {
    /** "Move to New Window"; open already: brought to the front. */
    _wvPpMapwinOpen(win: Window): Window | null {
        const P = this as unknown as MapwinLive, had = wvPmWinOf(win);
        if (had) { had.focus(); return had; }
        const arg: { uri: string; options: object; wrappedJSObject?: unknown } = { uri: "about:blank", options: {} };
        arg.wrappedJSObject = arg;
        const w = Services.ww.openWindow(null, "chrome://zotero/content/standalone/basicViewer.xhtml", "", "chrome,dialog=no,resizable,width=" + GEOM.w + ",height=" + GEOM.h, arg);
        if (!w) return null;
        const m: MapWin = { w, ready: false, saveT: null };
        wins.set(win, m);
        wvListen(win, MAIN_UNLOAD, "unload", () => wvPmWinDrop(win), false, P._wvWireTag());
        // It also comes for the first about:blank, the window open: read once the unload is over (people-popwin.ts).
        wvListen(w, UNLOAD, "unload", () => {
            if (m.ready) { wvPpWinGeomSave(w, GEOM); wvPmStop(win, w); }
            wvTimeout(() => {
                if (!w.closed || wins.get(win) !== m) return;
                wvPmWinDrop(win);
                const lp = live();
                if (lp && !win.closed) lp._wvPpMapwinDock(win);
            }, 0);
        }, false, P._wvWireTag());
        w.addEventListener("load", () => { try { const lp = live(); if (lp && wins.get(win) === m) lp._wvPpMapwinBuild(win, m); } catch (e) { dbg("build", e); } }, { once: true });
        P._wvPeoplePtabMoved(win, "map", false);
        P._wvPeopleTabRender(win);
        return w;
    }

    /** "Bring Back". */
    _wvPpMapwinClose(win: Window): void {
        if (!wvPmWinOf(win)) return;
        wvPmWinDrop(win);
        this._wvPpMapwinDock(win);
    }

    _wvPpMapwinDock(win: Window): void {
        const P = this as unknown as MapwinLive;
        P._wvPeoplePtabMoved(win, "map", true);
        if (P._wvPeopleTabOf(win)) P._wvPeopleTabRender(win);
        win.focus();
    }

    _wvPpMapwinBuild(win: Window, m: MapWin): void {
        const P = this as unknown as MapwinLive, w = m.w, doc = w.document, tag = String(P._wvWireTag());
        // The viewer keeps its size under a key other viewers share: ours is in our own setting.
        doc.documentElement.removeAttribute("persist");
        doc.documentElement.style.minWidth = "480px";
        doc.documentElement.style.minHeight = "360px";
        const tb = doc.getElementById("navigator-toolbox");
        if (tb) tb.style.display = "none";
        wvViewerBrowserAway(w);
        wvPpWinFitOpening(w, win, GEOM);
        P.ensureStylesIn(doc);
        // The search field is one of Zotero's own elements.
        wvPpWinElements(w, win);
        const tab = win.document.getElementById(TAB_STYLE_ID);
        for (const text of [(tab && tab.textContent) || "", css()]) {
            const st = doc.createElementNS(XHTML, "style");
            st.textContent = text;
            doc.documentElement.appendChild(st);
        }
        const root = wvHtmlEl(doc, "div", "wv-pp-root wv-pp-mapwin", undefined, doc.documentElement) as HTMLElement;
        root.id = ROOT_ID;
        root.setAttribute("data-wv-tag", tag);
        root.setAttribute("data-wv-people", "true");
        wvUIRootsPrune();
        wvUIRoot(root, tag);
        const head = wvHtmlEl(doc, "div", "wv-pp-sectitle wv-pp-maphead", undefined, root) as HTMLElement;
        wvHtmlEl(doc, "span", "", undefined, head);
        wvPpWinButton(doc, head, "back").addEventListener("click", () => { const lp = live(); if (lp) lp._wvPpMapwinClose(win); });
        wvHtmlEl(doc, "div", "wv-pp-maphost", undefined, root);
        wvListen(w, RESIZE, "resize", () => { wvClearTimeout(m.saveT); m.saveT = wvTimeout(() => { if (!w.closed) wvPpWinGeomSave(w, GEOM); }, 500); }, false, tag);
        m.ready = true;
        this._wvPpMapwinDraw(win);
        // The viewer names its window once more after its load.
        w.setTimeout(() => { if (!w.closed) this._wvPpMapwinDraw(win); }, 400);
    }

    /** The window as the page of main window `win` is now. */
    _wvPpMapwinDraw(win: Window): void {
        const m = wins.get(win), P = this as unknown as MapwinLive;
        if (!m || !m.ready || m.w.closed) return;
        const doc = m.w.document, root = doc.getElementById(ROOT_ID), v = P._wvPeopleViewOf(win), rec = v ? P._wvPeopleGetRec(v.sel) : null;
        if (!root) return;
        const all = wvPmTitleOf(win, P, rec ? rec.id : ""), name = all || (rec ? wvPpDisplayName(rec) : ""), host = root.querySelector<HTMLElement>(".wv-pp-maphost")!;
        doc.title = name ? wvStr("weavero-people-map-window-title", { name }, null) : wvStr("weavero-people-sec-map", null, null);
        root.querySelector(".wv-pp-maphead > span")!.textContent = name;
        // Around one researcher, and none open in the page: the map stays away until one is.
        host.style.visibility = name ? "" : "hidden";
        if (name) P._wvPpMapPut(win, m.w, host);
    }

    /** What the Connections button over the Researchers list starts from: the rows checked, else the one selected, else everybody. */
    _wvPpMapFrom(win: Window): string {
        const v = (this as unknown as MapwinLive)._wvPeopleViewOf(win), ids = v && v.checked && v.checked.size ? Array.from(v.checked) : v && v.paneSel ? [v.paneSel] : [];
        return ids.length ? wvPsSeeds(ids) : wvPsWhole();
    }
    /** Its tooltip. */
    _wvPpMapFromTip(win: Window): string {
        const P = this as unknown as MapwinLive, key = this._wvPpMapFrom(win), s = wvPsRead(key), what = s.whole ? "whole" : s.seeds.length > 1 ? "several" : "person";
        return wvStr("weavero-people-map-open", { what, name: what === "person" ? wvPmStartName(key, (id) => P._wvPeopleGetRec(id)) : "", count: s.seeds.length }, null);
    }
    /** The map based on `key`: one researcher's in their page, the others', which are no one's page, in the window. */
    _wvPpMapStart(win: Window, key: string): void {
        const P = this as unknown as MapwinLive, v = P._wvPeopleViewOf(win);
        if (!v || !P._wvPpMapOn()) return;
        const own = wvPmWinOf(win);
        wvPmSetStart(win, key);
        if (wvPsIsOne(key)) {
            if (!own) v.ptab = { tab: "map" };
            P._wvPeopleTableOpen(win, key, false);
        }
        else if (own) this._wvPpMapwinDraw(win);
        else this._wvPpMapwinOpen(win);
        if (own) own.focus();
    }

    /** The tab switched on or off (weavero.peopleMap). */
    _wvPpMapSwitch(): void {
        const P = this as unknown as MapwinLive;
        for (const w of wvMainWins()) {
            if (!P._wvPpMapOn()) { wvPmWinDrop(w); wvPmDrop(w); }
            if (P._wvPeopleTabOf(w)) P._wvPeopleTabRender(w);
        }
    }

    /** destroy(). */
    _wvPpMapwinDestroy(): void { for (const w of wvMainWins()) wvPmWinDrop(w); }
}

const _pmwDescriptors = Object.getOwnPropertyDescriptors(_PeopleMapwinMixin.prototype);
delete (_pmwDescriptors as { constructor?: unknown }).constructor;
export const peopleMapwinMethods = _pmwDescriptors;
