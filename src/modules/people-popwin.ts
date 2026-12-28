// A researcher page's Publications in a window of their own (popwin140; MJT 2026-12-22 07:52, the Researchers tab
// of a researcher with 378 publications: "I feel that it would be useful to move the Publications pane to a separate
// window, still interconnected to the original researcher profile, so that the filters still apply there. This would
// help me especially with 2 monitors to have a better view when the researcher has many publications").
//
//   - "Move to New Window" (Zotero's words for a tab: tabs.js, zotero.properties tabs.moveToWindow) at the end of the
//     bottom pane's head, one button for its two tabs (people-ptabs.ts), and in the head's right-click menu after
//     Zotero's section entries.
//   - The window is Zotero's basic viewer with Zotero's window buttons (`dialog=no`), as the Family Tree's
//     (_wvLtOpenWindow): its toolbar and browser away, the Researchers tab's sheet copied in, Zotero's font size and
//     density. One per main window, closed with it, with its tab, and at Weavero's shutdown.
//   - It draws the page's own Publications section, with the page's builder (people.ts _wvPeopleRenderWorks): the
//     toolbar, the chips, the table and the item pane beside it. The window has no state of its own: its list reads
//     and writes the profile tab's view (people.ts _wvPeopleViewOf maps the window to its main window), so the
//     overview's filters (the chart's years, the co-authors, Published in, In collections), the search, the funnel,
//     the selection are ONE state, both ways; every redraw of the tab redraws the window (the tab's researcher, its
//     title), as the Family Tree window follows its page.
//   - While the window is open the page's Publications tab holds one line ("Publications are in their own window."
//     with Show Window and Bring Back); the bottom pane shows its other tab, the family tree (people-ptabs.ts).
//   - Closing the window docks the list back: the tab drawn again, its filters, search and selection as they were.
//   - What the window opens (a double-click, Enter, the References menu) opens in the profile's main window
//     (open-where.ts _wvOpenHostWin maps the window to it), as Zotero's other windows open in the main one.
//   - Its size and place: one for every researcher (weavero.people.pubsWindow), so it goes back to the screen it was
//     put on; a place on no screen today falls back to over the main window.
// Per main window: main -> window in this file's WeakMap (no mark on the main window); the window's own marks on it.
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvSplitHold } from "../lib/split-handle";
import { wvLinkVarsByScheme } from "../lib/links";
import { wvMainWins, wvViewerBrowserAway } from "../lib/windows";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvUIRoot, wvUIRootsPrune } from "../lib/ui-roots";
import { wvGeomParse, wvGeomPlace } from "../lib/pop-geom";
import { wvPpDisplayName } from "../lib/people-record";
import { WV_PP_LOWROWS, WV_PP_WROWS } from "./people-ipane";
import { wvPpWtableDrop } from "./people-wtable";

declare const Zotero: {
    Prefs: { get(k: string): unknown; set(k: string, v: unknown): void };
    debug(s: string): void;
};
declare const Services: {
    ww: { openWindow(parent: null, url: string, name: string, features: string, arg: unknown): Window | null };
    scriptloader: { loadSubScript: (url: string, target: object) => unknown };
};
declare const Cc: Record<string, { getService(i: unknown): unknown }>;
declare const Ci: Record<string, unknown>;

/** A Publications window, with the marks that tie it to its main window. */
export type WvPpPopWin = Window & { _wvPpPopFor?: Window | null; _wvPpPopReady?: boolean; _wvPpPopSaveT?: unknown; _wvPpPopIme?: { ime?: Element | null; imeDraw?: boolean } };

/** What this file calls on the plugin. */
interface PopRec { id: string; last: string; first: string }
interface PopView { sel: string | null; wheld?: object | null }
interface PopHost {
    _wvWireTag(): string;
    _wvPeopleViewOf(win: Window): PopView | null;
    _wvPeopleTabOf(win: Window): { id: string } | null;
    _wvPeopleTabRender(win: Window): void;
    _wvPeopleImeWatch(win: Window, root: Element, v: { ime?: Element | null; imeDraw?: boolean }, draw: () => void): void;
    _wvPaHold(win: Window, rec: string | null, draw: () => void): boolean;
    _wvPeopleGetRec(id: string | null): PopRec | null;
    _wvPeopleRenderWorks(win: Window, main: HTMLElement, rec: PopRec, v: PopView): void;
    _wvPeopleWorksFunnelClose(win: Window, focus?: boolean): void;
    _wvPeopleWorksFocusKeep(win: Window, root: Element, v: PopView): void;
    _wvPeopleWorksHold(win: Window, el: HTMLElement, v: PopView): HTMLElement | null;
    _wvPeopleWorksUnhold(win: Window, v: PopView): void;
    _wvPeopleNameOrder(place: string): unknown;
    ensureStylesIn(doc: Document): void;
    _wvPeoplePtabMove(win: Window): void;
    _wvPeoplePtabMoved(win: Window, tab: "works" | "tree", back: boolean): void;
}
type PopLive = PopHost & _PeoplePopwinMixin;
const live = (): PopLive | null => wvLivePlugin() as PopLive | null;

/** The window's first size, before one is remembered. */
const WIN_W = 1100, WIN_H = 760;
/** Its size and place, one for every researcher: JSON {x, y, w, h} (outer, desktop px). */
export const WV_PP_POP_PREF = "weavero.people.pubsWindow";
/** wvListen keys of the window's closing: on the window, and on its main window. */
const POP_UNLOAD = "lazy:ppPop:unload", POP_MAIN_UNLOAD = "lazy:ppPop:mainUnload", POP_RESIZE = "lazy:ppPop:resize";
/** The People tab's sheet in a main window (people.ts STYLE_ID), the window's copy of it, its own rules. */
const TAB_STYLE_ID = "wv-people-tab-style";
const WIN_STYLE_ID = "wv-pp-pop-style", WIN_OWN_STYLE_ID = "wv-pp-pop-own-style";
const XHTML = "http://www.w3.org/1999/xhtml";
const ROOT_ID = "wv-pp-pop-root";

/** Each main window's Publications window. */
const pops = new WeakMap<Window, WvPpPopWin>();

/** The page's placeholder and the head's button: in the People tab's sheet (people.ts). The button is an icon as the
 *  page's own at the top right (people.ts .wv-pp-hact; MJT 2026-12-22 13:10: "Use an icon instead of a text button"),
 *  at the head's end: `order` keeps it last when the counts and figures come after it. */
export const WV_PP_POP_CSS = `
.wv-pp-sectitle > .wv-pp-popbtn { order: 99; flex: none; margin-inline-start: auto; align-self: center; }
.wv-pp-popbtn[data-wv-pp-pop="back"] > .wv-pp-lookup-img { transform: rotate(180deg); }
.wv-pp-pophold { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; color: var(--fill-secondary, GrayText); }
.wv-pp-pophold > .wv-pp-pophold-text { flex: 0 1 auto; min-width: 0; }
.wv-pp-pophold > .wv-pp-btn { flex: none; }
`;

/** The window's own rules: the section fills it, the table takes what is left (the page's split's rules, people.ts
 *  `.wv-pp-main[data-wv-pp-psplit]`, for the whole window); the funnel's popup is placed in the root.
 *  Made when it is used: this module is read before people-ipane.ts, whose rows were "undefined" in it. */
const popwinCss = () => `
${wvLinkVarsByScheme()}
#main-window { background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); }
.wv-pp-root.wv-pp-popwin { flex: 1 1 0px; min-height: 0; height: auto; position: relative; cursor: default; }
.wv-pp-popwin > .wv-pp-main { flex: 1 1 auto; padding: 0; display: flex; flex-direction: column; min-height: 0; min-width: 0; }
.wv-pp-popwin > .wv-pp-main > .wv-pp-sec[data-wv-pp-sec="works"] { flex: 1 1 0px; min-height: 0; display: flex; flex-direction: column; margin: 0; padding: 10px 14px; box-sizing: border-box; border-top: none; overflow: clip; }
.wv-pp-popwin > .wv-pp-main > .wv-pp-sec[data-wv-pp-sec="works"] > .wv-pp-sectitle { flex: none; }
.wv-pp-popwin .wv-pp-wgrid { flex: 1 1 0; min-height: 0; grid-template-rows: ${WV_PP_WROWS}; }
.wv-pp-popwin .wv-pp-wtable { height: auto; min-height: 0; align-self: stretch; }
.wv-pp-popwin .wv-pp-wlist:not(.wv-pp-wtable) { align-self: stretch; min-height: 0; overflow: auto; }
.wv-pp-popwin .wv-pp-ip { align-self: stretch; }
@container (max-width: 760px) { .wv-pp-popwin .wv-pp-wgrid { grid-template-rows: ${WV_PP_LOWROWS}; } }
.wv-pp-popwin > .wv-pp-popnone { margin: auto; padding: 2em; text-align: center; color: var(--fill-secondary, GrayText); }
`;

/** The icon at the end of a head that takes a content to a window of its own ("open": Move to New Window) or, on that
 *  window's head, back to the page ("back": Bring Back). One look for every one of them (the Publications, the family
 *  tree): Zotero's new-window drawing, the one Weavero's menus show for it (pane.ts), in the box of the page's other
 *  icons; turned half round for the way back -- its arrow points in -- since Zotero has no drawing for that. The action
 *  is its tooltip and its accessible name. */
export function wvPpWinButton(doc: Document, head: HTMLElement, what: "open" | "back", words?: string): HTMLButtonElement {
    const b: HTMLButtonElement = wvHtmlEl(doc, "button", "wv-pp-ract wv-pp-hact wv-pp-lookup wv-pp-popbtn", undefined, head);
    b.type = "button";
    b.setAttribute("data-wv-pp-pop", what);
    const name = wvStr(words || (what === "open" ? "weavero-people-pubs-window-open" : "weavero-people-pubs-back"), null, null);
    b.setAttribute("title", name);
    b.setAttribute("aria-label", name);
    const img = wvHtmlEl(doc, "img", "wv-pp-lookup-img", undefined, b);
    img.setAttribute("src", "chrome://zotero/skin/16/universal/new-window.svg");
    img.setAttribute("alt", "");
    return b;
}

/** The main window of a Publications window `win`; null for any other window (a main window included). */
export function wvPpPopMainOf(win: unknown): Window | null {
    try {
        const m = win ? (win as WvPpPopWin)._wvPpPopFor : null;
        return m && !m.closed ? m : null;
    }
    catch (e) { return null; }
}

/** The Publications window of main window `win`, open; null for none. */
export function wvPpPopOf(win: Window | null): WvPpPopWin | null {
    try {
        const w = win ? pops.get(win) : undefined;
        return w && !w.closed ? w : null;
    }
    catch (e) { return null; }
}

/** The window of main window `win` closed without docking (its tab closed, the main window going): people.ts
 *  dropView. */
export function wvPpPopDrop(win: Window) {
    const w = pops.get(win);
    pops.delete(win);
    try { wvUnlisten(win, POP_MAIN_UNLOAD); } catch (e) {}
    if (!w) return;
    try { wvUnlisten(w, POP_UNLOAD); wvUnlisten(w, POP_RESIZE); } catch (e) {}
    // Its place too: a window only moved sends no event (safe140, 2026-12-22).
    if (w._wvPpPopReady) wvPpWinGeomSave(w, { pref: WV_PP_POP_PREF, w: WIN_W, h: WIN_H });
    try { wvPpWtableDrop(w); } catch (e) {}
    try { if (!w.closed) w.close(); } catch (e) {}
}


/** The available rects of the screens now (nsIScreenManager: the screen under each corner and the middle of `win`'s
 *  screen, and the saved place's middle), desktop px; at least `win`'s own screen. */
function screensNear(win: Window, pts: Array<[number, number]>): Array<{ left: number; top: number; width: number; height: number }> {
    const out: Array<{ left: number; top: number; width: number; height: number }> = [];
    const seen = new Set<string>();
    const add = (l: number, t: number, w: number, h: number) => {
        const k = [l, t, w, h].join(",");
        if (w > 0 && h > 0 && !seen.has(k)) { seen.add(k); out.push({ left: l, top: t, width: w, height: h }); }
    };
    try {
        const sm = Cc["@mozilla.org/gfx/screenmanager;1"].getService(Ci.nsIScreenManager) as {
            screenForRect(x: number, y: number, w: number, h: number): { GetAvailRectDisplayPix(l: object, t: object, w: object, h: object): void } | null;
        };
        for (const [x, y] of pts) {
            try {
                const s = sm.screenForRect(x, y, 1, 1);
                if (!s) continue;
                const l: { value?: number } = {}, t: { value?: number } = {}, w: { value?: number } = {}, h: { value?: number } = {};
                s.GetAvailRectDisplayPix(l, t, w, h);
                // screenForRect gives the nearest screen to a point on none: kept only when it holds the point.
                const L = Number(l.value), T = Number(t.value), W = Number(w.value), H = Number(h.value);
                if (x >= L && x < L + W && y >= T && y < T + H) add(L, T, W, H);
            }
            catch (e) {}
        }
    }
    catch (e) {}
    try {
        const s = win.screen as Screen & { availLeft: number; availTop: number };
        if (s) add(s.availLeft, s.availTop, s.availWidth, s.availHeight);
    }
    catch (e) {}
    return out;
}

/** A window of the Researchers tab's and what keeps its size and place: the setting, the first size, the least it can be
 *  remembered at (lib/pop-geom.ts has its own). */
/** `inner`: the first size is the page's, the window's frame added to it (as openWindow's width and height). */
export interface WvPpWinGeom { pref: string; w: number; h: number; minW?: number; minH?: number; inner?: boolean }

/** `w` sized and placed: the place `g.pref` remembers when a screen holds it, else its first size over `win`. `taken`:
 *  places of others of its kind, not covered. */
export function wvPpWinFit(w: Window, win: Window, g: WvPpWinGeom, taken: Array<{ x: number; y: number }> = []) {
    let saved: ReturnType<typeof wvGeomParse> = null;
    try { saved = wvGeomParse(Zotero.Prefs.get(g.pref), g.minW, g.minH); } catch (e) {}
    const pts: Array<[number, number]> = [];
    if (saved) pts.push([saved.x + saved.w / 2, saved.y + saved.h / 2]);
    pts.push([win.screenX + win.outerWidth / 2, win.screenY + win.outerHeight / 2]);
    const screens = screensNear(win, pts);
    const own = screens[screens.length - 1] || { left: 0, top: 0, width: g.w, height: g.h };
    const W = Math.min(g.w, own.width), H = Math.min(g.h, own.height);
    let x = win.screenX + Math.round((win.outerWidth - W) / 2);
    let y = win.screenY + Math.round((win.outerHeight - H) / 2);
    x = Math.max(own.left, Math.min(x, own.left + own.width - W));
    y = Math.max(own.top, Math.min(y, own.top + own.height - H));
    const at = wvGeomPlace(saved, screens, { x, y, w: W, h: H });
    // By a title bar's height too: on Linux a window is placed before it has its frame.
    while (taken.some((t) => Math.abs(t.x - at.x) < 12 && Math.abs(t.y - at.y) < 34)) { at.x += 28; at.y += 28; }
    if (g.inner && !saved) { at.w += Math.max(0, w.outerWidth - w.innerWidth); at.h += Math.max(0, w.outerHeight - w.innerHeight); }
    w.resizeTo(at.w, at.h);
    w.moveTo(at.x, at.y);
    return at;
}

/** wvPpWinFit on a window that is loading: now, once more after the viewer's own onload (sizeToContent), and a last time
 *  when its frame came after it was sized (Linux, Zotero 11): the size asked for is then the page's, not the window's, and
 *  one kept from there grew by a title bar at each opening. */
export function wvPpWinFitOpening(w: Window, win: Window, g: WvPpWinGeom, taken?: Array<{ x: number; y: number }>) {
    let at: { w: number; h: number } | null = null;
    const fit = () => { try { if (!w.closed && !win.closed) at = wvPpWinFit(w, win, g, taken); } catch (e) {} };
    fit();
    w.setTimeout(fit, 0);
    // Before the first size is kept (500 ms after a resize).
    w.setTimeout(() => { try { if (at && w.outerHeight > at.h && w.innerHeight === at.h) fit(); } catch (e) {} }, 300);
}

/** The size and place of `w` kept in `g.pref` (outer, desktop px). */
export function wvPpWinGeomSave(w: Window, g: WvPpWinGeom) {
    const now = JSON.stringify({ x: w.screenX, y: w.screenY, w: w.outerWidth, h: w.outerHeight });
    if (!wvGeomParse(now, g.minW, g.minH)) return;
    try { Zotero.Prefs.set(g.pref, now); } catch (e) {}
}

/** Zotero's elements defined in `w`, as its own windows load them (customElements.js: search-textbox, which the list's
 *  search field needs since Zotero 11, and those of the item pane, attachment-box, note-editor...: people-wannots.ts
 *  _wvPaKidPane); the basic viewer does not. Their words come from zotero.ftl, their buttons ask ZoteroPane_Local for a
 *  file's open and Show File: the main window's `win`. Not `ZoteroPane` itself, by which a window is taken for a main one. */
export function wvPpWinElements(w: Window, win: Window) {
    try {
        Services.scriptloader.loadSubScript("chrome://zotero/content/customElements.js", w);
        (w as unknown as { MozXULElement: { insertFTLIfNeeded(p: string): void } }).MozXULElement.insertFTLIfNeeded("zotero.ftl");
    }
    catch (e) { Zotero.debug("[Weavero] people pubs window elements err: " + (e instanceof Error ? e.message : "")); }
    type Pane = Record<"viewAttachment" | "showAttachmentInFilesystem", (...a: unknown[]) => unknown>;
    const pane = () => (win as unknown as { ZoteroPane: Pane }).ZoteroPane;
    (w as unknown as { ZoteroPane_Local?: Pane }).ZoteroPane_Local = {
        viewAttachment: (...a) => { try { win.focus(); } catch (e) {} return pane().viewAttachment(...a); },
        showAttachmentInFilesystem: (...a) => pane().showAttachmentInFilesystem(...a),
    };
}

/** In `parent`, one line in place of a content that is in a window of its own (the Publications here, the family tree in
 *  people-ptabs.ts): what is away, Show Window, Bring Back. `words`: the content's own three (Fluent ids). */
export function wvPpHoldLine(doc: Document, parent: Element, words: { away: string; showTip: string; backTip: string }, show: () => void, back: () => void): HTMLElement {
    const line = wvHtmlEl(doc, "div", "wv-pp-pophold", undefined, parent) as HTMLElement;
    line.setAttribute("role", "status");
    wvHtmlEl(doc, "span", "wv-pp-pophold-text", wvStr(words.away, null, null), line);
    const btn = (act: string, id: string, tip: string, fn: () => void) => {
        const b = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr(id, null, null), line);
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-pop", act);
        b.setAttribute("title", wvStr(tip, null, null));
        b.addEventListener("click", () => { try { fn(); } catch (e) {} });
    };
    btn("show", "weavero-people-pubs-show", words.showTip, show);
    btn("back", "weavero-people-pubs-back", words.backTip, back);
    return line;
}

class _PeoplePopwinMixin {
    /** The Publications window of main window `win` (open), or null. */
    _wvPpPopOf(win: Window): WvPpPopWin | null { return wvPpPopOf(win); }

    /** The main window of `win`: its own for a Publications window, `win` itself otherwise. */
    _wvPpPopMain(win: Window): Window {
        return wvPpPopMainOf(win) || win;
    }

    /** "Move to New Window": the Publications of main window `from`'s People tab (or of the window's own main window)
     *  in a window of their own; open already: brought to the front. The tab drawn again (the placeholder). */
    _wvPpPopOpen(from: Window): WvPpPopWin | null {
        const win = this._wvPpPopMain(from);
        const P = this as unknown as PopLive;
        try {
            const had = wvPpPopOf(win);
            if (had) { try { had.focus(); } catch (e) {} return had; }
            const arg: { uri: string; options: object; wrappedJSObject?: unknown } = { uri: "about:blank", options: {} };
            arg.wrappedJSObject = arg;
            const w = Services.ww.openWindow(null, "chrome://zotero/content/standalone/basicViewer.xhtml", "",
                "chrome,dialog=no,resizable,width=" + WIN_W + ",height=" + WIN_H, arg) as WvPpPopWin | null;
            if (!w) return null;
            pops.set(win, w);
            w._wvPpPopFor = win;
            // The main window closing takes its window along (one keyed listener per main window, as the tree's).
            wvListen(win, POP_MAIN_UNLOAD, "unload", () => { try { wvPpPopDrop(win); } catch (e) {} }, false, P._wvWireTag());
            // The window's close (hooked at once: it also comes for the initial about:blank as the viewer's document
            // replaces it -- the window is open then, so the test is its own `closed`, read once the unload is over;
            // _wvLtOpenWindow, src-ts-windows.md): its place kept, the list docked back.
            wvListen(w, POP_UNLOAD, "unload", () => {
                if (w._wvPpPopReady) { try { this._wvPpPopGeomSave(w); } catch (e) {} }
                wvTimeout(() => {
                    try {
                        if (!w.closed) return;
                        wvUnlisten(w, POP_UNLOAD);
                        wvUnlisten(w, POP_RESIZE);
                        try { wvClearTimeout(w._wvPpPopSaveT); } catch (e) {}
                        try { wvPpWtableDrop(w); } catch (e) {}
                        if (pops.get(win) !== w) return;
                        pops.delete(win);
                        wvUnlisten(win, POP_MAIN_UNLOAD);
                        const lp = live();
                        if (lp) lp._wvPpPopDock(win);
                    }
                    catch (e) {}
                }, 0);
            }, false, P._wvWireTag());
            // Ours runs before the viewer's own load handler (added at once, on the window its script comes into later).
            w.addEventListener("load", () => {
                w._wvPpPopFor = win;
                try { const lp = live(); if (lp) lp._wvPpPopBuild(w, win); } catch (e) { Zotero.debug("[Weavero] people pubs window build err: " + (e instanceof Error ? e.message : "")); }
            }, { once: true });
            // The page's bottom pane shows the family tree by itself meanwhile (treetab140, MJT's two monitors).
            P._wvPeoplePtabMoved(win, "works", false);
            P._wvPeopleTabRender(win);
            return w;
        }
        catch (e) { Zotero.debug("[Weavero] people pubs window err: " + (e instanceof Error ? e.message : "")); return null; }
    }

    /** "Bring Back": the window closed, the list docked back in the page. */
    _wvPpPopClose(from: Window) {
        const win = this._wvPpPopMain(from);
        const w = wvPpPopOf(win);
        if (!w) return;
        try { this._wvPpPopGeomSave(w); } catch (e) {}
        wvPpPopDrop(win);
        this._wvPpPopDock(win);
    }

    /** The list back in main window `win`'s page: the overview's redraw handed back to it (the page's draw sets its
     *  own), the tab drawn again with the view as it is (filters, search, selection). */
    _wvPpPopDock(win: Window) {
        const P = this as unknown as PopLive;
        try { P._wvPeoplePtabMoved(win, "works", true); } catch (e) {}
        try { if (P._wvPeopleTabOf(win)) P._wvPeopleTabRender(win); } catch (e) {}
        try { win.focus(); } catch (e) {}
    }

    /** Fill a freshly loaded viewer `w` for main window `win`: its toolbar and browser away, its size and place, the
     *  People tab's sheet and the window's own rules, the root, the list. */
    _wvPpPopBuild(w: WvPpPopWin, win: Window) {
        const doc = w.document;
        // The viewer persists its size per document URL, a key other viewers share (pane.ts _wvHidBuildManager): ours
        // is kept in our own setting.
        try { doc.documentElement.removeAttribute("persist"); } catch (e) {}
        try { doc.documentElement.style.minWidth = "560px"; doc.documentElement.style.minHeight = "360px"; } catch (e) {}
        try { const tb = doc.getElementById("navigator-toolbox"); if (tb) tb.style.display = "none"; } catch (e) {}
        wvViewerBrowserAway(w);
        // Our size and place, over the viewer's own (its onload's sizeToContent).
        wvPpWinFitOpening(w, win, { pref: WV_PP_POP_PREF, w: WIN_W, h: WIN_H });
        // The active filters' chips and the funnel's header are drawn by Weavero's main sheet: before the tab's, as there.
        try { (this as unknown as PopLive).ensureStylesIn(doc); } catch (e) {}
        wvPpWinElements(w, win);
        try {
            const tabSheet = win.document.getElementById(TAB_STYLE_ID);
            for (const [id, css] of [[WIN_STYLE_ID, tabSheet ? String(tabSheet.textContent || "") : ""], [WIN_OWN_STYLE_ID, popwinCss()]]) {
                const st = doc.createElementNS(XHTML, "style");
                st.id = id;
                st.textContent = css;
                doc.documentElement.appendChild(st);
            }
        }
        catch (e) { Zotero.debug("[Weavero] people pubs window sheet err: " + (e instanceof Error ? e.message : "")); }
        const P = this as unknown as PopLive;
        const root = wvHtmlEl(doc, "div", "wv-pp-root wv-pp-popwin", undefined, doc.documentElement);
        root.id = ROOT_ID;
        root.setAttribute("data-wv-tag", String(P._wvWireTag()));
        root.setAttribute("data-wv-people", "true");
        // Zotero's font size and density, as the tab's box takes them (people.ts _wvPeopleUIRoot).
        try { wvUIRootsPrune(); wvUIRoot(root, String(P._wvWireTag())); } catch (e) {}
        // The size kept as the user makes it (a move alone is kept at the close).
        wvListen(w, POP_RESIZE, "resize", () => {
            try { wvClearTimeout(w._wvPpPopSaveT); } catch (e) {}
            w._wvPpPopSaveT = wvTimeout(() => { try { const lp = live(); if (lp && !w.closed) lp._wvPpPopGeomSave(w); } catch (e) {} }, 500);
        }, false, P._wvWireTag());
        // The window's root stays over its redraws: one watch for its life.
        P._wvPeopleImeWatch(w, root, w._wvPpPopIme = {}, () => { const lp = live(); if (lp) lp._wvPpPopDraw(win); });
        w._wvPpPopReady = true;
        this._wvPpPopDraw(win);
    }

    /** The window's size and place kept (outer, desktop px). */
    _wvPpPopGeomSave(w: WvPpPopWin) { if (w) wvPpWinGeomSave(w, { pref: WV_PP_POP_PREF, w: WIN_W, h: WIN_H }); }

    /** The window's title: "<researcher> — Publications", "Publications" with no researcher open. */
    _wvPpPopTitle(win: Window) {
        const w = wvPpPopOf(win);
        if (!w) return;
        try {
            const P = this as unknown as PopLive;
            const v = P._wvPeopleViewOf(win);
            const rec = v ? P._wvPeopleGetRec(v.sel) : null;
            const name = rec ? wvPpDisplayName(rec) : "";
            w.document.title = name ? wvStr("weavero-people-pubs-window-title", { name }, null) : wvStr("weavero-people-sec-works", null, null);
        }
        catch (e) {}
    }

    /** The window of main window `win` drawn again: the tab's researcher's Publications (the page's builder, the
     *  tab's view), else a line saying none is open. The search field and the table keep the focus
     *  (people.ts _wvPeopleWorksFocusKeep). */
    _wvPpPopDraw(win: Window) {
        const w = wvPpPopOf(win);
        if (!w || !w._wvPpPopReady) return;
        const P = this as unknown as PopLive;
        try {
            const doc = w.document;
            const root = doc.getElementById(ROOT_ID) as HTMLElement | null;
            if (!root) return;
            const vw = P._wvPeopleViewOf(win);
            if (vw && vw.sel && P._wvPaHold(w, vw.sel, () => { const lp = live(); if (lp) lp._wvPpPopDraw(win); })) return;
            // An input method is composing in one of its fields: drawn when it has done.
            const im = w._wvPpPopIme;
            if (im && im.ime && im.ime.isConnected) { im.imeDraw = true; return; }
            if (im) im.ime = null;
            // The item pane's handle is being dragged: drawn at its release (lib/split-handle.ts).
            if (wvSplitHold(root, "pubs", () => { const lp = live(); if (lp && !win.closed) lp._wvPpPopDraw(win); })) return;
            if (vw) P._wvPeopleWorksFocusKeep(w, root, vw);
            const v = P._wvPeopleViewOf(win);
            const rec = v ? P._wvPeopleGetRec(v.sel) : null;
            // An open funnel popup stays for the same researcher and follows the new list (people.ts
            // _wvPeopleWorksFunnelFollow).
            const pop = doc.getElementById("wv-pp-wfilter-popup") as (HTMLElement & { _wvRec?: string }) | null;
            const stays = pop && rec && pop._wvRec === rec.id ? pop : null;
            if (!stays) P._wvPeopleWorksFunnelClose(w);
            // The list before stays over the new one until that one is read (people.ts _wvPeopleWorksHold).
            const last = root.querySelector<HTMLElement>(":scope > .wv-pp-main:not([data-wv-pp-held])");
            const held = !vw ? null : last ? P._wvPeopleWorksHold(w, last, vw) : (P._wvPeopleWorksUnhold(w, vw), null);
            for (const c of Array.from(root.childNodes)) if (c !== stays && c !== held) c.remove();
            if (!v || !rec) {
                wvHtmlEl(doc, "div", "wv-pp-popnone", wvStr("weavero-people-pubs-window-none", null, null), root).setAttribute("data-wv-pp-popnone", "true");
                this._wvPpPopTitle(win);
                return;
            }
            const main = wvHtmlEl(doc, "div", "wv-pp-main", undefined, root) as HTMLElement;
            root.insertBefore(main, held || stays);
            main.setAttribute("data-wv-pp-record", rec.id);
            main.setAttribute("data-wv-pp-mode", "view");
            P._wvPeopleRenderWorks(w, main, rec, v);
            const head = main.querySelector<HTMLElement>(":scope > [data-wv-pp-sec='works'] > .wv-pp-sectitle");
            if (head) {
                wvPpWinButton(doc, head, "back").addEventListener("click", () => { const lp = live(); if (lp) lp._wvPpPopClose(win); });
            }
            this._wvPpPopTitle(win);
        }
        catch (e) { Zotero.debug("[Weavero] people pubs window draw err: " + (e instanceof Error ? e.message : "")); }
    }

    /** In the page of main window `win`, where the Publications were: the section's head and one line, "Publications
     *  are in their own window.", Show Window and Bring Back. The window drawn again with the page. */
    _wvPpPopHold(win: Window, main: HTMLElement) {
        const doc = win.document;
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, main);
        // Its own name: the page's split, the item pane and the overview look for the list's.
        sec.setAttribute("data-wv-pp-sec", "works-away");
        wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-sec-works", null, null), sec);
        wvPpHoldLine(doc, sec, { away: "weavero-people-pubs-away", showTip: "weavero-people-pubs-show-tip", backTip: "weavero-people-pubs-back-tip" },
            () => { const w = wvPpPopOf(win); if (w) w.focus(); }, () => { const lp = live(); if (lp) lp._wvPpPopClose(win); });
        this._wvPpPopDraw(win);
    }

    /** destroy(): every Publications window closed (people.ts _wvPeopleDestroy). */
    _wvPpPopDestroy() {
        for (const m of wvMainWins()) { try { wvPpPopDrop(m); } catch (e) {} }
    }

    /** For the specs: the window of `win` and what it shows. */
    _wvPpPopProbe(win: Window): { open: boolean; ready: boolean; rec: string | null; title: string } {
        const w = wvPpPopOf(win);
        let rec: string | null = null, title = "";
        try { const m = w && w.document.querySelector("#" + ROOT_ID + " > [data-wv-pp-record]"); rec = m ? m.getAttribute("data-wv-pp-record") : null; } catch (e) {}
        try { title = w ? String(w.document.title || "") : ""; } catch (e) {}
        return { open: !!w, ready: !!(w && w._wvPpPopReady), rec, title };
    }
}

const _pwDescriptors = Object.getOwnPropertyDescriptors(_PeoplePopwinMixin.prototype);
delete (_pwDescriptors as { constructor?: unknown }).constructor;
export const peoplePopwinMethods = _pwDescriptors;
