// Module: a picture of the place where the paper cites a reference (branch citeprev, MJT
// 2026-12-02, design B). Pointing at a place of the column beside a reference's card (its menu,
// refs.ts _wvRefsCardCites, plan row AC) or at a page number of "Cited on p. 775, 780" (a menu
// without a card, _wvRefsMenuCites) shows, beside the menu, that part of the page (the References
// section's own "Cited N times in the text" line, which also showed it beside the pane, is gone:
// MJT 2026-12-20 16:11; the engine still takes an anchor without a menu -- the dwell, the visible
// focus, the pane avoided -- which no caller of Weavero's uses since, its specs drive it):
// the column's whole width, about 4 lines above and below, the citation under the jump mark
// (constants.ts WV_JUMP_MARK_*, the mark a click then leaves on it). Which part, the tints and the
// place: lib/cite-preview.ts.
//
// THE PICTURE is made as Zotero's link preview makes its own (pdf-renderer.js renderPreviewPage,
// mirror 2026-11-10; preview-highlight.ts _wvPrevHlBuild): pdf.js renders the page on a canvas of
// the view's own document, and so in the theme the reader shows -- pdf.js's canvas.js
// beginDrawing recolours it with the view window's `theme` (pdf-view.js _updateColorScheme), which
// is how Zotero's preview is dark on a dark page. A band of the page is drawn at its WHOLE width
// (pdf.js's render `transform` moves the band's top to 0; lib/cite-preview.ts wvCpBand), then the
// part cut out: the recolouring reads the background under each run of text off the canvas, and
// on a canvas of the crop's width a run starting outside it would read none. (Runs above and below
// the band read none either -- pdf.js logs "Coordinates out of bounds" for them on a page with
// pictures under a theme -- and are not shown.)
//
// The boxes tinted are found on the page's text (lib/cite-box.ts), as the reader's mark of a
// place (refs.ts _wvRefsEntryMark): the stored ones can be off along their line (plan row AD).
//
// WHERE IT IS DRAWN: a plain `position: fixed` element of the window's own document, with
// `pointer-events: none` -- never a popup widget. The reference's menu is an open XUL menupopup:
// a second popup would meet the popup manager (roll-up, focus, the menu's keys; a native menu on
// macOS), and Weavero's tips gave popup widgets up after two that opened blank (the private
// tooltip-conventions notes, 2026-08-27). An element of the document can neither close the menu
// nor take the focus, whatever the platform. The menu is a window of its own ABOVE the document,
// so the picture is placed clear of it (wvCpPlace).
//
// The menu's highlight says what is pointed at, for the pointer and the keys alike
// (DOMMenuItemActive / DOMMenuItemInactive, which Gecko dispatches for both); in the section the
// pointer (mouseenter / mouseleave) and the visible focus. The house dwell (500 ms) in the section;
// in a reference's menu -- the card's "Cited on" column, the card-less "Cited on p." line -- about
// 100 ms on every place, the next one too (QUICK_MS, DEC-51, MJT 2026-12-12 05:41: the list lives
// only in that menu, so no dwell is owed to the normal work flow; 100 ms still keeps a pointer
// crossing the rows from flashing pictures). One picture
// at a time, kept while its place is pointed at (a rich card, as the bookmarks' hover card),
// gone on leaving, on a press, a scroll or a wheel (of its list of places: a scroll), Escape (which then closes nothing else), and
// when its anchor goes. The anchor's own tooltip is set aside meanwhile, else both would show.
//
// PRE-RENDER (DEC-51): once a reference's menu is up (its `popupshown`, so never in the way of its
// opening), the pictures of its places are made in the background, one after the other, in the
// list's order, each after a painted frame, at most PRE_MAX, into the reader's cache; the menu's close (or the reader's
// teardown, or the plugin's end) stops it, a render under way included (pdf.js's cancel). A place
// pointed at while its picture is being made waits for that one rather than making a second.
//
// From the library's pane (`reader.wvLib`, no reader) there is no renderer: the sentence the list
// already holds stands at the picture's place (citeland141, MJT 2026-12-23 12:09, "Can it also show a
// preview of the place where it is cited, or does it need the PDF file to be loaded to do it
// efficiently?"): the same frame, the citation marked, the same dwell, the same ways to go. A place
// with no sentence keeps its tooltip. Then the PICTURE takes the sentence's place (_wvCpLibPicture),
// drawn by a PDF worker of Zotero's of our own (xpcom/pdfWorker/manager.js; its `pdf.renderArea`,
// document-worker src/index.js) from the file on this computer: no tab, no reader. Measured
// 2026-12-23 on Zotero 10 and 11: ~0.5 s for the first of a paper, ~0.1 s for the next ones, where
// Zotero's attachment preview's reader takes ~1 s. Its OWN worker, not Zotero's shared one: a long job there (a PDF
// being indexed) would hold the picture back, and ending ours when the menu closes gives its
// memory back (~100 MB). Nothing starts before a place is pointed at. No picture (the file not
// here, a password, a turned page, no such worker): the sentence stays. The worker prints on white; the
// picture is then put in the colours the reader would show the page in (lib/reader-theme.ts; master
// 2026-12-23 14:24): its theme for light or dark, white where the user keeps white pages. Setting: the
// References section's.
//
// UPSTREAM CONSTRAINT -- private reader members: view._iframeWindow.PDFViewerApplication
// (pdfDocument.getPage / getPageData, pdfViewer._currentScale / maxCanvasPixels), view._pdfPages
// [i].chars (Zotero's page text), the view window's `theme`. Missing: no picture.

import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvReaderTheme, wvThemeIsDark, wvThemePixels } from "../lib/reader-theme";
import type { WvPageTheme } from "../lib/reader-theme";
import { wvHtmlEl, winOf } from "../lib/dom";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvCloneFor } from "../lib/xray";
import { wvCpBand, wvCpCrop, wvCpInkCrop, wvCpPlace, wvCpRot, wvCpScale, wvCpSegs, wvCpToView, WV_CP_LINES, WV_CP_MIN } from "../lib/cite-preview";
import { wvCiteRects } from "../lib/cite-box";
import type { WvCpBox, WvCpChar, WvCpPlaceAt } from "../lib/cite-preview";
import type { WvRefCite } from "../lib/ref-cites";
import { WV_CITES_CSS } from "./cites-list";
import { WV_JUMP_MARK_COLOR, WV_JUMP_MARK_DARK, WV_JUMP_MARK_LIGHT, wvJumpMarkLook } from "./constants";

declare const Components: { utils: unknown };

/** The house dwell (ui.tooltip.delay_ms's default, as every tip Weavero draws). */
const DWELL_MS = 500;
/** The places of a reference's menu (DEC-51): no house dwell, only enough that a pointer crossing
 *  the rows does not flash a picture on each. */
const QUICK_MS = 100;
/** While a picture is up, its anchor is looked at this often (a menu closed, a row rebuilt or
 *  scrolled away, another tab): an element removed under a resting pointer says nothing. */
const WATCH_MS = 250;
/** Pictures kept per reader. */
const CACHE_MAX = 6;
/** Pictures pre-rendered when a reference's menu opens (DEC-51). No more than the cache holds: a
 *  seventh would push out the first, the one pointed at first. The first 6 of the places in sight,
 *  again after each scroll of the list (cites-list.ts), however many there are. Time: min(6, places) x one band's render (measured in test/cite-preview.spec.js, "a long
 *  'Cited on' list"), each after the last, between frames. */
const PRE_MAX = CACHE_MAX;
/** The picture's largest size (CSS px), as far as the window has room. */
const MAX_W = 640, MAX_H = 420;
/** The sentence's widest box (CSS px): about 60 characters a line. */
const TEXT_W = 400;
/** Kept free at the window's edges (CSS px). */
const EDGE = 8;

const HOST_ID = "wv-cite-preview";
const STYLE_ID = "wv-cite-preview-style";
const KEYS = { key: "lazy:cite-preview-key", down: "lazy:cite-preview-down", wheel: "lazy:cite-preview-wheel",
    scroll: "lazy:cite-preview-scroll", size: "lazy:cite-preview-size", unload: "lazy:cite-preview-unload" };

/* The frame of Zotero's link preview (the reader's `popup` mixin, _mixins.scss; .view-popup). */
const CSS = `
#${HOST_ID} {
  position: fixed; z-index: 2147483000; overflow: hidden; pointer-events: none; direction: ltr;
  border-radius: 6px; background: var(--material-toolbar, Canvas);
  box-shadow: 0 0 3px 0 rgba(0, 0, 0, 0.55), 0 8px 40px 0 rgba(0, 0, 0, 0.25), 0 0 3px 0 rgba(255, 255, 255, 0.1) inset;
}
#${HOST_ID} > img { position: absolute; max-width: none; }
/* The sentence (from the library): the menu's own font (set on the element), the citation in the jump mark's colour. */
#${HOST_ID} > .wv-cp-text { box-sizing: border-box; padding: 10px 12px; line-height: 1.5; color: var(--fill-primary, CanvasText);
  overflow-wrap: anywhere; white-space: normal; text-align: start; }
#${HOST_ID} > .wv-cp-text > .wv-cp-cite { color: inherit; border-radius: 2px;
  background: color-mix(in srgb, ${WV_JUMP_MARK_COLOR} ${Math.round(WV_JUMP_MARK_LIGHT.opacity * 100)}%, transparent); }
@media (prefers-color-scheme: dark) {
  #${HOST_ID} > .wv-cp-text > .wv-cp-cite { background: color-mix(in srgb, ${WV_JUMP_MARK_COLOR} ${Math.round(WV_JUMP_MARK_DARK.opacity * 100)}%, transparent); }
}
@media (forced-colors) {
  #${HOST_ID} { outline: 1px solid CanvasText; }
  #${HOST_ID} > .wv-cp-text > .wv-cp-cite { background: Mark; color: MarkText; }
}
${WV_CITES_CSS}`;

/** The picture's rules and the lists' of places, one sheet, taken away with the plugin (_wvCpDestroy). */
export const wvCpStyle = (doc: Document): void => { wvInjectStyle(doc, STYLE_ID, CSS); };

interface CpViewport { width: number; height: number; transform: ArrayLike<number> }
interface CpTask { promise: Promise<unknown>; cancel(): void }
interface CpPage { getViewport(o: unknown): CpViewport; render(o: unknown): CpTask }
interface CpRawChar { rect?: ArrayLike<number>; inlineRect?: ArrayLike<number>; fontSize?: number; rotation?: number; lineBreakAfter?: boolean; c?: string }
interface CpPageData { chars?: ArrayLike<CpRawChar> }
interface CpApp {
    pdfDocument?: {
        getPage(n: number): Promise<CpPage>;
        getPageData?(o: unknown): Promise<CpPageData>;
        loadingTask?: { docId?: string };
    };
    pdfViewer?: { _currentScale: number; maxCanvasPixels: number };
}
interface CpWindow extends Window {
    PDFViewerApplication?: CpApp;
    theme?: { background?: string; foreground?: string; invertImages?: boolean } | null;
}
interface CpView { _iframeWindow?: CpWindow; _pdfPages?: { [i: number]: CpPageData | undefined } }
interface CpReader { wvLib?: boolean; itemID?: number; _iframeWindow?: Window }
interface CpMenu extends Element { state?: string }

/** A picture: the crop as a PNG, its size and the citation's centre in it (CSS px). `whole`: made smaller
 *  where it has less room, never cut. */
export interface CpPic { image: string; w: number; h: number; x: number; y: number; whole?: true }
/** The place pointed at. */
interface CpState {
    anchor: Element;
    reader: CpReader;
    cites: WvRefCite[];
    index: number;
    menu: CpMenu | null;
    timer: unknown;
    watch: unknown;
    task: CpTask | null;
    /** The anchor's own tooltips, set aside while it is pointed at. */
    tips: Array<[string, string]>;
    /** The anchor's `aria-describedby` before the picture named itself there ("" for none);
     *  null while no picture is up. */
    described: string | null;
    el: HTMLElement | null;
    /** The page's theme (_wvCpLook) the picture was asked for in. */
    look: string;
    tag: string;
}

/** A picture to make: the place `index` of `cites`, for `win` (its pixel ratio). `live()` says
 *  whether it is still wanted (checked after every wait); `setTask` hands over pdf.js's render task
 *  while it runs (null after), so whoever no longer wants it can cancel it. */
export interface CpJob {
    reader: CpReader;
    cites: WvRefCite[];
    index: number;
    win: Window;
    live(): boolean;
    setTask(t: CpTask | null): void;
    /** Made ahead (the menu's pre-render), not for a place pointed at. */
    pre?: boolean;
}
/** The pre-render of an open menu's places. */
interface CpPre {
    menu: CpMenu;
    reader: CpReader;
    stopped: boolean;
    task: CpTask | null;
    timer: unknown;
}

interface CpUtils { waiveXrays<T>(x: T): T; unwaiveXrays<T>(x: T): T }
const Cu = () => Components.utils as CpUtils;
const num = (v: unknown) => Number(v);
const errText = (e: unknown) => (e as Error | null)?.message ?? String(e as string);

/** The one place pointed at (and its picture), in any window. */
let cur: CpState | null = null;
/** The last pictures of each reader; a reader gone takes its own (and _wvCpForget drops them). */
const cache: WeakMap<object, Map<string, CpPic>> = new WeakMap();
/** The pictures being made ahead, per reader and key: a place pointed at meanwhile waits for its own. */
const making: WeakMap<object, Map<string, Promise<CpPic | null>>> = new WeakMap();
/** Lists of places that are not the References section's (a figure's mentions, outline-rows.ts): their pictures show whatever
 *  its setting is. With `make`, the picture is not of the text around a place but the one that makes (a figure itself,
 *  outline-lines.ts). */
const free: WeakMap<object, CpMake | null> = new WeakMap();
type CpMake = (job: CpJob) => Promise<CpPic | null>;
export function wvCpFree(cites: WvRefCite[], make: CpMake | null = null): void { free.set(cites, make); }
/** The picture's largest size (CSS px). */
export const WV_CP_MAX = [MAX_W, MAX_H] as const;
/** The one pre-render under way (one menu is open at a time). */
let pre: CpPre | null = null;

/** Zotero's PDF worker manager (xpcom/pdfWorker/manager.js), its private queue and query. */
interface CpWorker {
    _worker: { terminate(): void } | null;
    _enqueue<T>(fn: () => Promise<T>, first: boolean): Promise<T>;
    _query(action: string, data: unknown, transfer: unknown[]): Promise<{ buf?: ArrayBuffer | null } | null>;
}
/** The library's pictures while a menu is open: the PDF, its worker, the pictures made. */
interface CpLib {
    itemID: number;
    worker: CpWorker | null;
    /** Settles when it ends: a worker ended answers nothing more. */
    gone: Promise<null>;
    end: () => void;
    /** Each page's lower left corner (its CropBox's), PDF points. */
    corners: Map<number, [number, number]>;
    pics: Map<string, CpPic>;
}
let lib: CpLib | null = null;
/** The library picture's size before it is fitted (CSS px per point). */
const LIB_ZOOM = 1.5;

/** The boxes of every open popup of the menu `menu` is part of: the outermost one first. */
function openPopups(menu: CpMenu): WvCpBox[] {
    let root = menu;
    for (let up: Element | null = menu; up && up.closest; up = up.parentElement) { const p: CpMenu | null = up.closest("menupopup"); if (!p) break; root = up = p; }
    const all = root.querySelectorAll ? [root, ...Array.from(root.querySelectorAll("menupopup")) as CpMenu[]] : [root];
    return all.filter((p) => p === menu || p.state === "open" || p.state === "showing")
        .map((p) => { const r = p.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
}

function docOf(el: Element): Document { return el.ownerDocument; }

/** The page's text in view space. */
function charsOf(raw: ArrayLike<CpRawChar>, t: ArrayLike<number>): WvCpChar[] {
    const out: WvCpChar[] = [];
    const n = num(raw.length) || 0;
    const rots = new Map<number, number>();
    for (let i = 0; i < n; i++) {
        const ch = raw[i];
        const r = ch && (ch.inlineRect || ch.rect);
        if (!r) continue;
        const rot = num(ch.rotation) || 0;
        let v = rots.get(rot);
        if (v === undefined) { v = wvCpRot(rot, t); rots.set(rot, v); }
        const rect = wvCpToView([num(r[0]), num(r[1]), num(r[2]), num(r[3])], t);
        if (!rect.every(Number.isFinite)) continue;
        out.push({ rect, fs: num(ch.fontSize) || 0, rot: v, end: !!ch.lineBreakAfter || i === n - 1 });
    }
    return out;
}

/** The page's characters as plain objects, made once per page: every read of the reader's own
 *  objects crosses its wrapper, and a picture reads them once for each of the entry's places on
 *  the page (wvCiteRects scans the whole page each time). DEC-51's long list (40 places on one
 *  page) took ~0.5 s a picture, all on the main thread, through the wrapper. */
const plainOf: WeakMap<object, CpRawChar[]> = new WeakMap();
function plainChars(raw: ArrayLike<CpRawChar>): CpRawChar[] {
    const kept = plainOf.get(raw as object);
    if (kept) return kept;
    const n = num(raw.length) || 0;
    const out: CpRawChar[] = [];
    const arr = (r: ArrayLike<number> | undefined) => (r ? [num(r[0]), num(r[1]), num(r[2]), num(r[3])] : undefined);
    for (let i = 0; i < n; i++) {
        const ch = raw[i];
        if (!ch) { out.push({}); continue; }
        const c = ch.c;
        out.push({ c: typeof c === "string" ? c : undefined, rect: arr(ch.rect), inlineRect: arr(ch.inlineRect),
            fontSize: ch.fontSize, rotation: ch.rotation, lineBreakAfter: ch.lineBreakAfter });
    }
    plainOf.set(raw as object, out);
    return out;
}

/** Why a place shows no picture, in the log (the suite's failure message prints it). */
function noPic(why: string): null {
    Zotero.debug("[Weavero] cite preview: no picture: " + why);
    return null;
}

class _CitePreviewMixin {
    // The plugin's methods this bundle calls (modules/refs.ts, index.ts).
    declare _wvRefsSectionOn: () => boolean;
    declare _wvRefsViewOf: (reader: unknown) => CpView | null;
    declare _wvWireTag: () => string;
    declare _wvDestroyed: boolean;

    /** The reader's PDF view when it can draw a picture: a real reader, its document loaded. */
    _wvCpView(reader: CpReader | null, cites?: WvRefCite[]): CpView | null {
        try {
            if (!reader || reader.wvLib || !((cites && free.has(cites)) || this._wvRefsSectionOn())) return null;
            const v = this._wvRefsViewOf(reader);
            const app = v && v._iframeWindow && Cu().waiveXrays(v._iframeWindow.PDFViewerApplication);
            return v && app && app.pdfDocument && app.pdfViewer ? v : null;
        } catch (e) { return null; }
    }

    /** Is `cite` shown by its sentence: from the library's pane, where no page can be drawn? */
    _wvCpSays(reader: CpReader | null, cite: WvRefCite | undefined): boolean {
        try { return !!(reader && reader.wvLib && cite && this._wvRefsSectionOn() && (cite.pre + cite.post).trim()); }
        catch (e) { return false; }
    }

    /** The theme the reader shows its pages in, "" for the white page. */
    _wvCpLook(v: CpView | null): string {
        try {
            const theme = v && v._iframeWindow && Cu().waiveXrays(v._iframeWindow).theme;
            return theme ? [theme.background, theme.foreground, theme.invertImages].map(String).join(",") : "";
        } catch (e) { return ""; }   // a reader closing under the picture
    }

    /** The theme the reader would show a page in now, with no reader to ask; null: the white page. */
    _wvCpLibTheme(win: Window): WvPageTheme | null {
        try {
            const dark = !!(win.matchMedia("(prefers-color-scheme: dark)") as MediaQueryList).matches;
            const id = Zotero.Prefs.get(dark ? "reader.darkTheme" : "reader.lightTheme");
            const synced = (Zotero as unknown as { SyncedSettings: { get(lib: number, name: string): unknown } }).SyncedSettings;
            return wvReaderTheme(id, id ? synced.get(Zotero.Libraries.userLibraryID, "readerCustomThemes") : null);
        } catch (e) { return null; }
    }

    /** `anchor` -- a page number of the menu `menu`, or a place of the section -- is pointed at:
     *  the place `index` of the entry's `cites`. Its picture after the house dwell; at once for
     *  `pace` true (a visible keyboard focus); after QUICK_MS for "quick" (a reference menu's
     *  places, DEC-51). */
    _wvCpEnter(anchor: Element, reader: CpReader, cites: WvRefCite[], index: number, menu: CpMenu | null, pace?: boolean | "quick"): void {
        try {
            if (cur && cur.anchor === anchor) return;
            this._wvCpLeave();
            const cite = cites[index];
            if (this._wvDestroyed || !cite) return;
            if (!this._wvCpSays(reader, cite)) {
                if (!this._wvCpView(reader, cites)) return;
                // No box on its page, no picture (_wvCpPicture): the place's own tooltip stays.
                if (!Array.isArray(cite.rects) || !cite.rects.some((r) => r[0] === cite.page)) return;
            }
            const st: CpState = { anchor, reader, cites, index, menu, timer: null, watch: null, task: null, tips: [], described: null, el: null, look: "", tag: this._wvWireTag() };
            // Gecko's own tooltip of the same element would come up with the picture: set aside
            // while it is pointed at (design 4.6), given back on leaving -- whichever attribute
            // the element carries (a menu entry's `tooltiptext`, a row's `title`).
            for (const name of ["tooltiptext", "title"]) {
                const tip = anchor.getAttribute(name);
                if (tip != null) { st.tips.push([name, tip]); anchor.removeAttribute(name); }
            }
            cur = st;
            // A visible keyboard focus shows it at once, as the Backlinks card does
            // (backlinks.ts _wvBlCardHover); a menu's place after QUICK_MS (DEC-51); the
            // section's pointer after the house dwell.
            st.timer = wvTimeout(() => {
                const lp = wvLivePlugin();
                if (lp && cur === st) lp._wvCpShow(st);
            }, pace === "quick" ? QUICK_MS : pace ? 0 : DWELL_MS);
        } catch (e) { Zotero.debug("[Weavero] cite preview enter err: " + errText(e)); }
    }

    /** The pointer (or the highlight) left `anchor` -- or whatever is pointed at, without one:
     *  the picture goes, a render under way is cancelled. */
    _wvCpLeave(anchor?: Element | null): void {
        const st = cur;
        if (!st || (anchor && st.anchor !== anchor)) return;
        cur = null;
        wvClearTimeout(st.timer);
        wvClearTimeout(st.watch);
        if (st.task) { try { st.task.cancel(); } catch (e) {} st.task = null; }
        for (const [name, tip] of st.tips) { try { if (!st.anchor.hasAttribute(name)) st.anchor.setAttribute(name, tip); } catch (e) {} }
        try {
            if (st.described !== null && st.anchor.getAttribute("aria-describedby") === HOST_ID) {
                if (st.described) st.anchor.setAttribute("aria-describedby", st.described);
                else st.anchor.removeAttribute("aria-describedby");
            }
        } catch (e) {}
        try { if (st.el) st.el.remove(); } catch (e) {}
        st.el = null;
        try { const win = winOf(st.anchor); if (win) for (const k of Object.values(KEYS)) wvUnlisten(win, k); } catch (e) {}
        if (!st.menu) this._wvCpLibEnd();   // no menu whose closing would end it
    }

    /** Is the place still there to point at? */
    _wvCpAlive(st: CpState): boolean {
        try {
            if (!st.anchor.isConnected || (st.menu && st.menu.state !== "open")) return false;
            return st.anchor.getClientRects().length > 0;
        } catch (e) { return false; }
    }

    async _wvCpShow(st: CpState): Promise<void> {
        if (this._wvCpSays(st.reader, st.cites[st.index])) {
            try {
                if (this._wvCpAlive(st) && this._wvCpText(st)) {
                    this._wvCpWatch(st);
                    await this._wvCpLibShow(st);
                    return;
                }
            } catch (e) { Zotero.debug("[Weavero] cite preview sentence err: " + errText(e)); }
            this._wvCpLeave(st.anchor);
            return;
        }
        let pic: CpPic | null = null;
        st.look = this._wvCpLook(this._wvCpView(st.reader, st.cites));
        try { pic = await this._wvCpPicture(st); }
        catch (e) { if (cur === st) Zotero.debug("[Weavero] cite preview: no picture: " + errText(e)); }
        if (cur !== st) return;
        try {
            if (this._wvDestroyed || !pic || !this._wvCpAlive(st)) {
                if (pic) noPic("the place is gone");
                this._wvCpLeave(st.anchor);
                return;
            }
            const doc = docOf(st.anchor);
            const img = wvHtmlEl(doc, "img") as HTMLImageElement;
            img.src = pic.image;
            img.alt = st.cites[st.index].pre + st.cites[st.index].cite + st.cites[st.index].post;
            // Decoded before it is in the document: no empty frame first.
            await img.decode();
            if (cur !== st) return;
            if (this._wvDestroyed || !this._wvCpAlive(st) || !this._wvCpDraw(st, doc, img, pic)) {
                noPic("the place is gone, or no room for it");
                this._wvCpLeave(st.anchor);
                return;
            }
            this._wvCpWatch(st);
        } catch (e) {
            Zotero.debug("[Weavero] cite preview show err: " + errText(e));
            this._wvCpLeave(st.anchor);
        }
    }

    /** The picture in place of the sentence, once it is made; without one the sentence stays. */
    async _wvCpLibShow(st: CpState): Promise<void> {
        try {
            st.look = JSON.stringify(this._wvCpLibTheme(winOf(st.anchor) as Window));
            const pic = await this._wvCpLibPicture(st);
            if (!pic || cur !== st) return;
            const doc = docOf(st.anchor), cite = st.cites[st.index];
            const img = wvHtmlEl(doc, "img") as HTMLImageElement;
            img.src = pic.image;
            img.alt = cite.pre + cite.cite + cite.post;
            await img.decode();
            if (cur === st && !this._wvDestroyed && this._wvCpAlive(st)) this._wvCpDraw(st, doc, img, pic);
        } catch (e) { noPic("from the library: " + errText(e)); }
    }

    /** The place drawn from the PDF's file by a worker of its own, or null (see the head). */
    async _wvCpLibPicture(st: CpState): Promise<CpPic | null> {
        const cite = st.cites[st.index], itemID = st.reader.itemID, win = winOf(st.anchor) as Window & typeof globalThis;
        const on = (c: WvRefCite) => c.rects.filter((r) => r[0] === cite.page).map((r) => [Math.min(r[1], r[3]), Math.min(r[2], r[4]), Math.max(r[1], r[3]), Math.max(r[2], r[4])]);
        const mine = Array.isArray(cite.rects) ? on(cite) : [];
        if (!mine.length || !itemID) return null;
        if (!lib || lib.itemID !== itemID) {
            this._wvCpLibEnd();
            let end = () => {};
            const gone = new Promise<null>((resolve) => { end = () => resolve(null); });
            lib = { itemID, worker: null, gone, end, corners: new Map(), pics: new Map() };
        }
        const L = lib;
        const live = () => cur === st && lib === L && !this._wvDestroyed;
        const theme = this._wvCpLibTheme(win);
        const key = JSON.stringify([cite.page, cite.rects, win.devicePixelRatio, theme]);
        const had = L.pics.get(key);
        if (had) return had;
        const item = await Zotero.Items.getAsync(itemID);
        const path = item && await item.getFilePathAsync();
        if (!path || !live()) return null;
        if (!L.worker) L.worker = new ((Zotero as unknown as { PDFWorker: { constructor: new () => CpWorker } }).PDFWorker.constructor)();
        const worker = L.worker;
        const area = async (rect: number[], scale: number): Promise<ImageBitmap | null> => {
            // The menu closed since the last drawing: its worker is ended, and Zotero's queue would start
            // another for whatever is put in it, one that nothing ends (2026-12-26).
            if (!live()) return null;
            const buf = await Promise.race([L.gone, worker._enqueue(async () => {
                if (!live()) return null;   // left while it waited its turn
                const data = new Uint8Array(await IOUtils.read(path)).buffer;
                const got = await worker._query("pdf.renderArea", { buf: data, pageIndex: cite.page, rect, scale }, [data]);
                return got && got.buf || null;
            }, true)]);
            return buf && live() ? win.createImageBitmap(new win.Blob([buf], { type: "image/png" })) : null;
        };
        const t = mine[0], FAR = 1e5;
        // The worker cuts what is asked to the page and does not say where the page begins (a
        // CropBox away from 0, 0): what lies left of and under the citation tells, once a page.
        let corner = L.corners.get(cite.page);
        if (!corner) {
            const b = await area([-FAR, -FAR, t[0], t[1]], 1);
            if (!b) return null;
            const near0 = (v: number) => (Math.abs(v) <= 1.5 ? 0 : v);
            corner = [near0(t[0] - b.width), near0(t[1] - b.height)];
            b.close();
            L.corners.set(cite.page, corner);
        }
        const lh = Math.min(24, Math.max(6, t[3] - t[1])), pitch = 1.25 * lh;
        // The citation's lines: its first, then those right under it.
        let low = t[1];
        for (const r of mine) if (r[3] < t[3] && low - r[1] <= 2.5 * pitch) low = Math.min(low, r[1]);
        const reach = (WV_CP_LINES + 0.6) * pitch;
        const ask = [-FAR, low - reach, FAR, t[3] + reach];
        const scale = LIB_ZOOM * Math.max(1, win.devicePixelRatio || 1);
        const bmp = await area(ask, scale);
        if (!bmp) return null;
        const W = bmp.width, H = bmp.height;
        const doc = docOf(st.anchor);
        const full = wvHtmlEl(doc, "canvas") as HTMLCanvasElement, part = wvHtmlEl(doc, "canvas") as HTMLCanvasElement;
        try {
            // A page shown turned comes as a tall band.
            if (H > W || H > (ask[3] - ask[1]) * scale + 2) return noPic("a turned page");
            full.width = W; full.height = H;
            const ctx = full.getContext("2d", { alpha: false, willReadFrequently: true });
            if (!ctx) return null;
            ctx.drawImage(bmp, 0, 0);
            const px = ctx.getImageData(0, 0, W, H).data, ink = new Uint8Array(W * H);
            for (let i = 0; i < ink.length; i++) ink[i] = px[4 * i] * 0.3 + px[4 * i + 1] * 0.59 + px[4 * i + 2] * 0.11 < 150 ? 1 : 0;
            const x0 = corner[0], yTop = Math.max(ask[1], corner[1]) + H / scale;
            const toPx = (r: number[]) => [(r[0] - x0) * scale, (yTop - r[3]) * scale, (r[2] - x0) * scale, (yTop - r[1]) * scale];
            const at = toPx(t), crop = wvCpInkCrop(ink, W, H, at, scale);
            const cw = crop[2] - crop[0], ch = crop[3] - crop[1];
            if (!(cw > 0) || !(ch > 0)) return noPic("nothing to crop");
            if (theme) {
                const band = ctx.getImageData(crop[0], crop[1], cw, ch);
                // Read and written in one go each: pixel by pixel through the window's array is slow.
                const own = new Uint8ClampedArray(band.data);
                wvThemePixels(own, theme, cw);
                band.data.set(own);
                ctx.putImageData(band, crop[0], crop[1]);
            }
            // One path, one fill: where two boxes overlap the tint is laid once (_wvCpMake).
            const look = wvJumpMarkLook(theme && wvThemeIsDark(theme) ? "dark" : "light");
            ctx.globalCompositeOperation = look.canvasOp;
            ctx.globalAlpha = look.opacity;
            ctx.fillStyle = WV_JUMP_MARK_COLOR;
            ctx.beginPath();
            for (const c of st.cites) for (const r of Array.isArray(c.rects) ? on(c) : []) {
                const pad = Math.min(2, (r[3] - r[1]) * 0.15), b = toPx([r[0] - pad, r[1] - pad, r[2] + pad, r[3] + pad]);
                ctx.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
            }
            ctx.fill();
            part.width = cw; part.height = ch;
            const out = part.getContext("2d", { alpha: false });
            if (!out) return null;
            out.drawImage(full, crop[0], crop[1], cw, ch, 0, 0, cw, ch);
            const k = wvCpScale(LIB_ZOOM, [0, 0, cw / scale, ch / scale], MAX_W, MAX_H) / scale;
            const pic: CpPic = { image: part.toDataURL("image/png"), w: cw * k, h: ch * k,
                x: ((at[0] + at[2]) / 2 - crop[0]) * k, y: ((at[1] + at[3]) / 2 - crop[1]) * k };
            L.pics.set(key, pic);
            while (L.pics.size > CACHE_MAX) L.pics.delete(L.pics.keys().next().value as string);
            return pic;
        }
        finally {
            bmp.close();
            for (const c of [full, part]) { c.width = 0; c.height = 0; }
        }
    }

    /** The library's pictures end with their menu: the worker is stopped, its memory given back. */
    _wvCpLibEnd(): void {
        const L = lib;
        if (!L) return;
        lib = null;
        L.end();
        try { if (L.worker && L.worker._worker) { L.worker._worker.terminate(); L.worker._worker = null; } } catch (e) {}
    }

    /** Is a worker of the library's pictures running? (For the tests.) */
    _wvCpLibOn(): boolean { return !!(lib && lib.worker && lib.worker._worker); }

    /** The place's sentence at the picture's place: as wide as it needs up to TEXT_W, narrower where
     *  the window has less room beside the menu (its lines then wrap: words are never cut). */
    _wvCpText(st: CpState): boolean {
        const doc = docOf(st.anchor), win = winOf(st.anchor) as Window, cite = st.cites[st.index];
        wvInjectStyle(doc, STYLE_ID, CSS);
        const text = wvHtmlEl(doc, "div", "wv-cp-text") as HTMLElement;
        text.dir = "auto";
        text.append(cite.pre);
        wvHtmlEl(doc, "span", "wv-cp-cite", cite.cite, text);
        text.append(cite.post);
        const cs = win.getComputedStyle(st.anchor);
        text.style.fontFamily = cs.fontFamily;
        text.style.fontSize = cs.fontSize;
        const measure = (max: number) => {
            const probe = wvHtmlEl(doc, "div") as HTMLElement;
            probe.id = HOST_ID;
            probe.style.cssText = "visibility: hidden; left: 0; top: 0;";
            text.style.width = "max-content";
            text.style.maxWidth = max + "px";
            probe.appendChild(text);
            (doc.documentElement as Element).appendChild(probe);
            const r = text.getBoundingClientRect(), w = Math.ceil(r.width), h = Math.ceil(r.height);
            probe.remove();
            text.style.width = w + "px";
            return { w, h };
        };
        let size = measure(TEXT_W), at = this._wvCpPlaceFor(st, size);
        if (at && at.w < size.w) { size = measure(Math.floor(at.w)); at = this._wvCpPlaceFor(st, size); }
        if (!at || at.w < size.w || at.h < size.h) return false;
        this._wvCpPut(st, doc, text, at);
        return true;
    }

    /** Where something of `size` goes: beside its menu and clear of each of its open popups, or beside the pane of its row. */
    _wvCpPlaceFor(st: CpState, size: { w: number; h: number }): WvCpPlaceAt | null {
        const doc = docOf(st.anchor), win = winOf(st.anchor) as Window;
        const boxOf = (el: Element): WvCpBox => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
        const a = boxOf(st.anchor);
        const avoid: WvCpBox[] = [], pops = st.menu ? openPopups(st.menu) : [];
        if (pops.length) {
            // Beside them all, else beside one of them where it is clear of the others.
            const all = (k: number, of: (...v: number[]) => number) => of(...pops.map((b) => b[k]));
            avoid.push([all(0, Math.min), all(1, Math.min), all(2, Math.max), all(3, Math.max)], ...pops);
        }
        else {
            const pane = st.anchor.closest("item-details") || st.anchor.closest(".wv-refs-sec, .wv-outline-reader-view");
            if (pane) avoid.push(boxOf(pane));
            avoid.push(a);
        }
        const rtl = win.getComputedStyle(doc.documentElement).direction === "rtl";
        const view = [EDGE, EDGE, win.innerWidth - EDGE, win.innerHeight - EDGE];
        return wvCpPlace(size, avoid, [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2], view, rtl, pops);
    }

    /** The picture in its place. */
    _wvCpDraw(st: CpState, doc: Document, img: HTMLImageElement, pic: CpPic): boolean {
        let at = this._wvCpPlaceFor(st, { w: pic.w, h: pic.h });
        // Beside the outline, made smaller, rather than over its lines: in a narrow window.
        const pane = pic.whole && st.anchor.closest(".wv-outline-reader-view"), r = pane && pane.getBoundingClientRect();
        const room = r ? Math.max((winOf(st.anchor) as Window).innerWidth - r.right, r.left) - 2 * EDGE : 0;
        const k = at && pic.whole ? Math.min(at.w / pic.w, at.h / pic.h, room >= WV_CP_MIN ? room / pic.w : 1) : 1;
        if (k < 1) {
            pic = { ...pic, w: Math.floor(pic.w * k), h: Math.floor(pic.h * k), x: pic.x * k, y: pic.y * k };
            at = this._wvCpPlaceFor(st, { w: pic.w, h: pic.h });
        }
        if (!at) return false;
        // Cut where it does not fit: around the citation.
        const off = (p: number, room: number, size: number) => Math.round(Math.max(Math.min(0, room - size), Math.min(0, room / 2 - p)));
        img.style.left = off(pic.x, at.w, pic.w) + "px";
        img.style.top = off(pic.y, at.h, pic.h) + "px";
        img.style.width = pic.w + "px";
        img.style.height = pic.h + "px";
        this._wvCpPut(st, doc, img, at);
        return true;
    }

    /** `body` (the picture, or the sentence) in the frame, on screen at `at`. */
    _wvCpPut(st: CpState, doc: Document, body: HTMLElement, at: WvCpPlaceAt): void {
        wvInjectStyle(doc, STYLE_ID, CSS);
        for (const old of Array.from(doc.querySelectorAll("#" + HOST_ID))) old.remove();
        const el = wvHtmlEl(doc, "div") as HTMLElement;
        el.id = HOST_ID;
        el.setAttribute("role", "tooltip");
        el.setAttribute("data-wv-tag", st.tag);
        el.setAttribute("data-wv-side", at.side);
        el.style.left = Math.round(at.x) + "px";
        el.style.top = Math.round(at.y) + "px";
        el.style.width = Math.round(at.w) + "px";
        el.style.height = Math.round(at.h) + "px";
        el.appendChild(body);
        (doc.documentElement as Element).appendChild(el);
        st.el = el;
        // The page number (the row) is described by its picture while it shows: a screen
        // reader reads the picture's text (its `alt`) with it. Given back on leaving.
        if (st.described === null) st.described = st.anchor.getAttribute("aria-describedby") || "";
        st.anchor.setAttribute("aria-describedby", HOST_ID);
    }

    /** What takes a shown picture away, beyond leaving its place. */
    _wvCpWatch(st: CpState): void {
        const win = winOf(st.anchor) as Window;
        const gone = () => { const lp = wvLivePlugin(); if (lp) lp._wvCpLeave(st.anchor); };
        const on = (key: string, type: string, fn: (e: Event) => void) => wvListen(win, key, type, fn, true, st.tag);
        // Escape hides the picture first; the next one closes the menu. The window's capture
        // phase runs before the menu's own key listener (refs.ts refsGridKey).
        on(KEYS.key, "keydown", (e) => {
            if ((e as KeyboardEvent).key !== "Escape" || cur !== st) return;
            e.preventDefault();
            e.stopPropagation();
            gone();
        });
        on(KEYS.down, "mousedown", gone);
        // Over a list of places the list decides, as it scrolls (cites-list.ts): at its end nothing moves, and the picture stays.
        on(KEYS.wheel, "wheel", (e) => { const t = e.target as Element | null; if (!(t && t.closest && t.closest(".wv-cites-list"))) gone(); });
        on(KEYS.scroll, "scroll", gone);
        on(KEYS.size, "resize", (e) => { if (e.target === win) gone(); });
        // The window's own document only: in the capture phase the window also hears the unload of
        // every frame's document in it, and one going away while a picture showed took the
        // picture with it (the dark-page case's "no picture" on Zotero 10, 2026-12-02 to 12-12;
        // runs cdtr1-2: an unload of a 207-ms-old document right after the picture was drawn).
        on(KEYS.unload, "unload", (e) => { if ((e.target as unknown) === win.document) gone(); });
        const look = () => {
            const lp = wvLivePlugin();
            if (cur !== st) return;
            if (!lp || !lp._wvCpAlive(st)) { if (lp) lp._wvCpLeave(st.anchor); return; }
            // The page's theme changed under the picture (the system went dark): drawn again in the
            // new one, the old one up until then; _wvCpShow comes back here.
            const v = lp._wvCpView(st.reader, st.cites);
            if (v && lp._wvCpLook(v) !== st.look) { void lp._wvCpShow(st); return; }
            // From the library, the same: the old picture up until the new one takes its place.
            if (!v && st.reader.wvLib && st.look && JSON.stringify(lp._wvCpLibTheme(win)) !== st.look) void lp._wvCpLibShow(st);
            st.watch = wvTimeout(look, WATCH_MS);
        };
        st.watch = wvTimeout(look, WATCH_MS);
    }

    /** The picture of the place, from the reader's last ones or rendered now. Null when the place
     *  has no box, the page cannot be read, or it was left meanwhile. */
    async _wvCpPicture(st: CpState): Promise<CpPic | null> {
        return this._wvCpRender({
            reader: st.reader, cites: st.cites, index: st.index, win: winOf(st.anchor) as Window,
            live: () => cur === st,
            setTask: (t) => { st.task = t; },
        });
    }

    /** The picture of `job`'s place, from its reader's last ones, from the one being made ahead
     *  (the menu's pre-render), or rendered now. Null when the place has no box, the page cannot be
     *  read, or the job stopped being wanted meanwhile. */
    async _wvCpRender(job: CpJob): Promise<CpPic | null> {
        if (!job.live()) return null;
        const own = free.get(job.cites);
        if (own) return own(job);
        const cite = job.cites[job.index];
        const v = this._wvCpView(job.reader, job.cites);
        if (!v || !v._iframeWindow) return noPic("no PDF view");
        const iwin = v._iframeWindow;
        const app = Cu().waiveXrays(iwin.PDFViewerApplication) as CpApp;
        const pdf = app.pdfDocument, viewer = app.pdfViewer;
        if (!pdf || !viewer) return noPic("no document");
        if (!cite.rects.some((r) => r[0] === cite.page)) return noPic("no box on its page");
        const dpr = num(job.win.devicePixelRatio) || 1;
        const zoom = num(viewer._currentScale);
        const look = this._wvCpLook(v);
        // Each place's own key: the entry's other places on the page are in the picture's
        // rendering, and an entry's places do not change while its list is shown. "Figs. 2 and 3" is a
        // place of both figures, whose others differ: a free list's are named.
        const all = free.has(job.cites) ? job.cites.map((c) => c.rects) : job.cites.length;
        const key = JSON.stringify([pdf.loadingTask ? String(pdf.loadingTask.docId) : "", cite.page, cite.rects, all, dpr, zoom, look]);
        const mine = cache.get(job.reader);
        const had = mine && mine.get(key);
        if (mine && had) { mine.delete(key); mine.set(key, had); return had; }
        // Being made ahead: that one, not a second render of the same band.
        const ahead = making.get(job.reader);
        const coming = ahead ? ahead.get(key) : undefined;
        if (coming !== undefined) {
            const got = await coming;
            if (!job.live()) return null;
            if (got) return got;
        }
        if (!job.pre) return this._wvCpMake(job, v, iwin, pdf, viewer, cite, dpr, zoom, key);
        let mk = making.get(job.reader);
        if (!mk) { mk = new Map(); making.set(job.reader, mk); }
        const p = this._wvCpMake(job, v, iwin, pdf, viewer, cite, dpr, zoom, key).catch(() => null);
        mk.set(key, p);
        try { return await p; }
        finally { if (mk.get(key) === p) mk.delete(key); }
    }

    /** Render `job`'s band and keep it (_wvCpRender, which found none). */
    async _wvCpMake(job: CpJob, v: CpView, iwin: CpWindow, pdf: NonNullable<CpApp["pdfDocument"]>, viewer: NonNullable<CpApp["pdfViewer"]>,
        cite: WvRefCite, dpr: number, zoom: number, key: string): Promise<CpPic | null> {
        const page = Cu().waiveXrays(await pdf.getPage(cite.page + 1));
        if (!job.live()) return null;
        let data: CpPageData | null | undefined = Cu().waiveXrays(v)._pdfPages && Cu().waiveXrays(v)._pdfPages![cite.page];
        if (!(data && data.chars && data.chars.length) && typeof pdf.getPageData === "function") {
            try { data = Cu().waiveXrays(await pdf.getPageData(wvCloneFor({ pageIndex: cite.page }, iwin))); } catch (e) { data = null; }
            if (!job.live()) return null;
        }
        // The boxes the page's own text gives (lib/cite-box.ts: the stored ones can be off
        // along the line, plan row AD), the stored ones where the text does not say.
        const pageChars = data && data.chars ? plainChars(data.chars) : null;
        const onPage = (c: WvRefCite) => wvCiteRects(c.cite, c.rects, (p) => (p === cite.page ? pageChars : null))
            .filter((r) => r[0] === cite.page).map((r) => [r[1], r[2], r[3], r[4]]);
        const target = onPage(cite);
        if (!target.length) return noPic("no box of its text");
        // The entry's other places with a box on this page (a place going on from the page
        // before counts too).
        const others: number[][] = [];
        for (const c of job.cites) if (c !== cite && c.rects.some((r) => r[0] === cite.page)) others.push(...onPage(c));
        const vp1 = Cu().waiveXrays(page.getViewport(wvCloneFor({ scale: 1 }, iwin)));
        const t = [0, 1, 2, 3, 4, 5].map((i) => num(vp1.transform[i]));
        const W = num(vp1.width), H = num(vp1.height);
        if (!(W > 0) || !(H > 0) || !t.every(Number.isFinite)) return noPic("no page geometry");
        const segs = pageChars ? wvCpSegs(charsOf(pageChars, t)) : [];
        const got = wvCpCrop(segs, target.map((r) => wvCpToView(r, t)), others.map((r) => wvCpToView(r, t)), [W, H]);
        if (!got) return noPic("nothing to crop");
        const css = wvCpScale(zoom * 96 / 72, got.crop, MAX_W, MAX_H);
        // pdf.js's own limit on a canvas, as renderPreviewPage honours it.
        const scale = Math.min(css * dpr, Math.sqrt(num(viewer.maxCanvasPixels) / (W * H)) || css * dpr);
        const vp = Cu().waiveXrays(page.getViewport(wvCloneFor({ scale }, iwin)));
        // Through the Xray (unwaived), as _wvPrevHlBuild: the context's options are read here.
        const idoc = Cu().unwaiveXrays(Cu().waiveXrays(iwin).document);
        // Only a band of the page is drawn: its whole width (the recolouring reads the background
        // under each run of text, which starts anywhere on its line), the crop's height. A whole
        // page at 2 x dpr was ~31 MB of canvas for each place (review of 2026-12-02).
        const band = wvCpBand(got.crop, scale, num(vp.height));
        const full = idoc.createElement("canvas"), part = idoc.createElement("canvas");
        try {
            full.width = Math.ceil(num(vp.width));
            full.height = band[1] - band[0];
            const ctx = full.getContext("2d", { alpha: false, willReadFrequently: true });
            if (!ctx) return null;
            const rc = Cu().waiveXrays(wvCloneFor({}, iwin) as { canvasContext: unknown; viewport: unknown; transform: unknown });
            rc.canvasContext = Cu().waiveXrays(ctx);
            rc.viewport = vp;
            // pdf.js's own extra transform (RenderParameters.transform): the band's top at 0.
            rc.transform = wvCloneFor([1, 0, 0, 1, 0, -band[0]], iwin);
            const task = Cu().waiveXrays(page.render(rc));
            job.setTask(task);
            // Cancelled (left): pdf.js rejects, and nothing is drawn. A render that never ends
            // says so once: no picture came on Zotero 10 with no reason in the log (2026-12-02/03).
            const slow = wvTimeout(() => { if (job.live()) noPic("pdf.js is still rendering the page after 5 s"); }, 5000);
            try { await task.promise; }
            finally { wvClearTimeout(slow); }
            job.setTask(null);
            if (!job.live() || this._wvDestroyed) return null;
            // One path, one fill: where two boxes overlap the tint is laid once. The jump
            // mark's look for the page's theme (the band is themed as the view is).
            const look = wvJumpMarkLook((Cu().waiveXrays(v) as { _themeColorScheme?: unknown })._themeColorScheme);
            ctx.setTransform(1, 0, 0, 1, 0, -band[0]);
            ctx.globalCompositeOperation = look.canvasOp;
            ctx.globalAlpha = look.opacity;
            ctx.fillStyle = WV_JUMP_MARK_COLOR;
            ctx.beginPath();
            for (const r of got.tints) {
                const pad = Math.min(2, (r[3] - r[1]) * 0.15);
                ctx.rect((r[0] - pad) * scale, (r[1] - pad) * scale, (r[2] - r[0] + 2 * pad) * scale, (r[3] - r[1] + 2 * pad) * scale);
            }
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
            // The crop in the band's pixels.
            const x = Math.floor(got.crop[0] * scale), y = Math.max(band[0], Math.floor(got.crop[1] * scale));
            part.width = Math.max(1, Math.min(full.width - x, Math.ceil(got.crop[2] * scale) - x));
            part.height = Math.max(1, Math.min(band[1] - y, Math.ceil(got.crop[3] * scale) - y));
            const out = part.getContext("2d", { alpha: false });
            if (!out) return null;
            out.drawImage(full, x, y - band[0], part.width, part.height, 0, 0, part.width, part.height);
            const k = css / scale;
            const pic: CpPic = { image: part.toDataURL("image/png"), w: part.width * k, h: part.height * k,
                x: (got.at[0] * scale - x) * k, y: (got.at[1] * scale - y) * k };
            let mine = cache.get(job.reader);
            if (!mine) { mine = new Map(); cache.set(job.reader, mine); }
            mine.set(key, pic);
            while (mine.size > CACHE_MAX) mine.delete(mine.keys().next().value as string);
            return pic;
        }
        finally {
            job.setTask(null);
            // As renderPreviewPage: a zero-size canvas frees its memory now.
            for (const c of [full, part]) { try { c.width = 0; c.height = 0; } catch (e) {} }
        }
    }

    /** The reference menu `menu` is up (its `popupshown`, refs.ts): the pictures of its places
     *  `order` (indexes into `cites`, the menu's order) made ahead, one after the other, at most
     *  PRE_MAX, until the menu closes (_wvCpPreStop). Never in the way of the menu's opening: it
     *  starts on a later task, and each picture after the last. */
    _wvCpPrerender(menu: CpMenu, reader: CpReader, cites: WvRefCite[], order: number[]): void {
        try {
            this._wvCpPreStop();
            if (this._wvDestroyed || !this._wvCpView(reader, cites)) return;
            const todo = order.filter((k) => { const c = cites[k]; return !!c && Array.isArray(c.rects) && c.rects.some((r) => r[0] === c.page); }).slice(0, PRE_MAX);
            if (!todo.length) return;
            const win = winOf(menu) as Window;
            const run: CpPre = { menu, reader, stopped: false, task: null, timer: null };
            pre = run;
            const live = () => pre === run && !run.stopped && menu.state === "open";
            const step = async (i: number) => {
                run.timer = null;
                const lp = wvLivePlugin();
                if (!lp || lp._wvDestroyed || !live() || i >= todo.length) { if (pre === run) pre = null; return; }
                try {
                    await lp._wvCpRender({ reader, cites, index: todo[i], win, live, pre: true, setTask: (t: CpTask | null) => { run.task = t; } });
                }
                catch (e) {}
                if (live()) later(i + 1);
                else if (pre === run) pre = null;
            };
            // Each picture after a frame is painted, then on a task of its own: the menu's first
            // frame, and its highlight following the pointer or the keys, come first (the long
            // list's first frame waited 507 ms for the first picture otherwise, run cdg1).
            const later = (i: number) => {
                try {
                    win.requestAnimationFrame(() => { if (live()) run.timer = wvTimeout(() => { void step(i); }, 0); });
                }
                catch (e) { run.timer = wvTimeout(() => { void step(i); }, 0); }
            };
            later(0);
        }
        catch (e) { Zotero.debug("[Weavero] cite preview pre-render err: " + errText(e)); }
    }

    /** The pre-render stops (its menu `menu` closed, or any when none is named): no picture made
     *  after, a render under way cancelled. */
    _wvCpPreStop(menu?: CpMenu | null, reader?: CpReader | null): void {
        if (!reader) this._wvCpLibEnd();
        const run = pre;
        if (!run || (menu && run.menu !== menu) || (reader && run.reader !== reader)) return;
        pre = null;
        run.stopped = true;
        wvClearTimeout(run.timer);
        run.timer = null;
        if (run.task) { try { run.task.cancel(); } catch (e) {} run.task = null; }
    }

    /** A reader's teardown (refs.ts _wvRefsReaderTeardown): its picture and its kept ones go. */
    _wvCpForget(reader: CpReader | null): void {
        try {
            if (!reader) return;
            if (cur && cur.reader === reader) this._wvCpLeave();
            this._wvCpPreStop(null, reader);
            cache.delete(reader);
            making.delete(reader);
            // A line of the reader's own Outline tab showed one in the reader's page.
            if (reader._iframeWindow) wvRemoveStyle(reader._iframeWindow.document, STYLE_ID);
        } catch (e) {}
    }

    /** destroy(): the picture, and the sheet of every window that showed one. */
    _wvCpDestroy(): void {
        this._wvCpLeave();
        this._wvCpPreStop();
        try {
            for (const w of Services.wm.getEnumerator(null as unknown as string)) {
                try {
                    const doc = (w as unknown as Window).document;
                    wvRemoveStyle(doc, STYLE_ID);
                    for (const el of Array.from(doc.querySelectorAll("#" + HOST_ID))) el.remove();
                } catch (e) {}
            }
        } catch (e) {}
    }
}

const _citePreviewDescriptors = Object.getOwnPropertyDescriptors(_CitePreviewMixin.prototype);
delete (_citePreviewDescriptors as { constructor?: unknown }).constructor;
export const citePreviewMethods = _citePreviewDescriptors;
