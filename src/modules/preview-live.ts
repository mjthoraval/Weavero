// Module: the words of a link's preview act as on the page (branch prevlive369; MJT 2026-12-30 11:22, "the coloring and popups do not
// work in the popups produced by Zotero").
//
// Zotero's preview of an internal link is a picture of the page it leads to: the citations and the names of figures kept the PDF's own
// blue there, and nothing answered the pointer.
//
// - THE COLOURS: Zotero's own drawing of the picture (pdf-renderer.js renderPreviewPage) is given the regions the page itself is drawn with
//   (pdf-view.js _getPageTextColorRegions, Weavero's among them: outline-marks.ts _wvOlvLetters); pdf.js colours the letters as it draws. No
//   second drawing. The pictures Weavero draws itself (preview-highlight.ts, preview-figure.ts) are given the same. What pdf.js could not
//   colour, and all of them on Zotero 10, whose pdf.js colours no letter, have their letters laid over the picture's
//   (lib/letter-ink.ts), as on the page; a citation has a tint.
// - A PAGE NOT LOADED has no citations: Zotero's ensurePage reads its links and letters alone, and projects the structure data only on a
//   page that was registered (pdf-document-data.mjs _getExpectedDocument). It is registered here, and released when the preview goes, unless
//   the view shows it by then. No picture waits for it (MJT 2026-12-30 22:15, on the time a preview takes): the names of figures are
//   coloured, known for the whole document, and the citations' areas and colours are laid over it when they are known; nothing moves.
// - THE AREAS: one over each citation and link, in the box of the web links (reader.ts _wvPreviewInjectZones).
// - THE POPUPS OVER IT: the reader holds one popup a view, so these are elements of Weavero's beside it, with the classes of Zotero's; refs.ts
//   dresses a card as any other. LEVELS (MJT 2026-12-30: "The coloring and popups should be able to work in successive popups"): a popup is laid
//   out like the first, by the same code, and knows the words it came from: a chain (State, Second), MOST long. A card is the end of one. Zotero keeps the first open while the pointer moves in reader.html, where both
//   are (popup-delayer.js _outside).
// - A CLICK does what it does on the page, by the same code, and the previews go.
// - NOTHING IS KEPT: what is known of a reader or a view is in WeakMaps; the listeners on the popup and the reader's frame, the timers and
//   the elements go with the preview (_wvPlShut), which every change of the reader's popup calls (reader.ts), and the plugin's end.

import { wvHtmlEl } from "../lib/dom";
import type { WvOpenWhere } from "../lib/keys";
import { wvLetterInkLay } from "../lib/letter-ink";
import { wvLivePlugin } from "../lib/live";
import { wvPlCut, wvPlFailed, wvPlOnPicture, wvPlPlace, wvPlPlaceClear, wvPlText, wvPlZones } from "../lib/preview-live";
import type { WvPlOverlay } from "../lib/preview-live";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
import { wvUnwrap, wvWrap } from "../lib/wrap";
import { wvCloneFor } from "../lib/xray";
import { WV_OBJ_EQUATION_ON_DARK, WV_OBJ_PAGE } from "./constants";
import { wvOlvDarkPage, wvOlvGiven, wvOlvMentionAt, wvOlvRegions } from "./outline-marks";
import type { OutlineMarksMixin } from "./outline-marks";
import type { OlvReader } from "./outline-objects";
import { WV_PF_NEAR } from "./preview-figure";
import type { ReaderLooksMixin } from "./reader-looks";

/** Zotero's own delays (popup-delayer.js). */
const OPEN_MS = 100, CLOSE_MS = 500;
/** What is ready within two frames takes the place of the last link's popup at once; else that one goes first. */
const GIVE_MS = 34;
/** The popups one over the other, the first counted: a preview may lead back to a page of the chain. */
export const WV_PREVLIVE_MOST = 6;
const STYLE_ID = "wv-prevlive-style", ZONE = "wv-prevlive-zone", SECOND = "wv-prevlive-second";
/** Every kind the page colours, one added later too. */
const KINDS = Object.keys(WV_OBJ_PAGE) as Array<keyof typeof WV_OBJ_PAGE>;
/** Zotero's blue behind a citation it could not colour (page.js _pushOverlays). */
const ZOTERO_BLUE = "#76c6ff";
/** The boxes of what has no coloured letters: Weavero's as outline-marks.ts has them, Zotero's as page.js _pushOverlays has them; the tint under
 *  the pointer is Zotero's _pushHover. */
const CSS = `
.${ZONE} { position: absolute; pointer-events: auto; cursor: pointer; }
.${ZONE}[data-wv-over] { background: rgba(70, 177, 255, .1); }
.wv-prevlive-tints, .wv-prevlive-letters { position: absolute; left: 0; top: 0; pointer-events: none; }
.wv-prevlive-tints { mix-blend-mode: multiply; opacity: .1; }
.wv-prevlive-tints[data-wv-dark] { mix-blend-mode: lighten; opacity: .4; }
.wv-prevlive-tints > span { position: absolute; display: block; }
.${SECOND} { z-index: 2; }
/* The arrow at the words, wherever preview-figure.ts has put the first popup's. */
.view-popup.${SECOND}:is([class*="bottom-center"], [class*="top-center"])::before,
.view-popup.${SECOND}:is([class*="bottom-center"], [class*="top-center"])::after { left: calc(50% + var(--wv-prevlive-arrow, 0px)) !important; }
@media (forced-colors) { .wv-prevlive-tints, .wv-prevlive-letters { display: none; } }
`;

interface Region { rect: number[]; color: string }
interface Pos { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>> }
interface Overlay extends WvPlOverlay { source?: unknown; position?: (Pos & WvPlOverlay["position"]) | null; destinationPosition?: Pos | null; references?: ArrayLike<{ position?: Pos | null; text?: string | null; chars?: ArrayLike<{ c?: string | null }> }> }
interface Popup extends Overlay { rect?: ArrayLike<number>; image?: string; width?: unknown; height?: unknown; x?: unknown; y?: unknown; _wvFigure?: unknown; _wvNoFigure?: unknown; _wvPlPart?: { page: number; rect: ArrayLike<number>; drawn: ArrayLike<number> }; _wvPlSecond?: unknown }
interface Picture { _wvNoFigure?: unknown; image?: string; width?: unknown; height?: unknown; x?: unknown; y?: unknown }
interface Viewport { convertToViewportRectangle(r: unknown): ArrayLike<number>; convertToPdfPoint(x: number, y: number): ArrayLike<number> }
interface Task { promise: Promise<unknown>; coloredTextRegions?: ArrayLike<Region> }
interface PdfPage { view: ArrayLike<number>; render(p: object): Task; getViewport(o: unknown): Viewport; getAnnotations(): Promise<ArrayLike<{ subtype?: unknown; dest?: unknown }>> }
interface PageView { setTextColorRegions?: unknown }
interface DocData { pages?: { [k: number]: unknown }; _basicPages?: { [k: number]: { overlays?: ArrayLike<Overlay> } | undefined }; _pageValidation?: { has(i: number): boolean }; registerPage?(i: number, p: unknown): void; ensurePage?(i: number, p: unknown): Promise<unknown>; ensureSemanticPage?(i: number): Promise<unknown>; releasePage?(i: number): void }
interface Renderer { renderPreviewPage?(pos: unknown): Promise<Picture | string | null> }
type ViewWin = Window & typeof globalThis & { theme?: { background?: string } | null; PDFViewerApplication?: { pdfDocument?: { getPage(n: number): Promise<PdfPage> } | null; pdfViewer?: { _pages?: ArrayLike<PageView> } } };
export interface PlView {
    _iframeWindow?: ViewWin; _pdfRenderer?: Renderer; _documentData?: DocData; _selectedOverlay?: unknown; _overlayRevision?: unknown; _wvPrevHlSeq?: number; _wvPrevZonesSeq?: number;
    _pdfPages?: { [k: number]: { overlays?: ArrayLike<Overlay> } | undefined };
    _getPageTextColorRegions?(page: PageView): ArrayLike<Region> | null;
    getPageByIndex?(i: number): unknown;
    _onSetOverlayPopup?(popup: unknown): void;
    _openOverlayPopup?(...a: unknown[]): unknown;
    /** Zotero 10: the overlays of every page, known at once (pdf-view.js _initProcessedData). */
    _processedPageOverlays?: { [k: number]: ArrayLike<Overlay> | undefined };
    navigate?(location: unknown): void;
}
type PlReader = OlvReader & { _internalReader?: { _primaryView?: object | null; _secondaryView?: object | null; _state?: object } };
/** The picture `img` in `inner`, and the part `crop` of `vp` (its units) that it shows; `drawn`: what of the page is on it (PDF points), when
 *  it has a margin left blank. */
export interface WvPlAt { inner: HTMLElement; img: HTMLElement; box: HTMLElement; vp: Viewport; crop: number[]; page: number; good: () => boolean; drawn?: number[]; up?: State | null }
/** A popup over a preview: the area it came from (`rect`: its place in the view), the pages made known for it, the words in it that act. */
interface Second { el: HTMLElement; zone: Element | null; rect: number[]; pages: number[]; next: State | null; off: () => void }
/** The words of one popup that act: Zotero's preview (`depth` 1), or one of Weavero's over the words of `up`. */
interface State {
    reader: PlReader; up: State | null; depth: number; live: boolean;
    /** The pages being drawn for a popup over this one. */
    asks: number[];
    view: PlView; root: Element; overlays: Overlay[]; at: WvPlAt;
    over: number; turn: number; open: unknown; close: unknown; second: Second | null; second_i: number;
    /** The word whose popup was closed with the pointer still there: it opens none before the pointer has left it. */
    spent: number; off: Array<() => void>;
}

const Cu = () => Components.utils;
/** A listener on what goes with a preview; gives back what takes it off. Not lib/listen.ts: its registry holds a target until its window
 *  is closed (WEAK FOR THE GC), and with it every picture shown, or a closed reader's frame. */
function hear<E extends Event>(el: Element, type: string, fn: (e: E) => void, capture = false): () => void {
    el.addEventListener(type, fn as (e: Event) => void, capture);
    return () => { el.removeEventListener(type, fn as (e: Event) => void, capture); };
}
/** One key for an object, whichever wrapper it comes in. */
const bare = <T extends object>(x: T): T => Cu().unwaiveXrays(x) as T;
const states: WeakMap<object, State> = new WeakMap();   // the first of each chain
/** What to do when the popup of an area is dropped before it shows. */
const ends: WeakMap<object, () => void> = new WeakMap();
/** The words of the popups below a popup of Weavero's. */
const below: WeakMap<object, number[][]> = new WeakMap();
/** Is the pointer on the popup over `st`, on its word, or on a popup further on? */
const hovered = (st: State): boolean => {
    const s = st.second;
    return !!s && (s.el.matches(":hover") || !!(s.zone && s.zone.matches(":hover")) || !!(s.next && hovered(s.next)));
};
/** Is a menu of the last popup over `st` up (a card's Copy As, "+N")? It is a window of its own: the pointer in it is in no popup. */
const menuUp = (st: State): boolean => {
    let s = st.second;
    while (s && s.next && s.next.second) s = s.next.second;
    return !!s && !!s.el.querySelector('[aria-haspopup="menu"][aria-expanded="true"]');
};
/** The view whose popup makes way (_wvPlGiveWay). */
let giving: object | null = null;
/** The popup of its own that the reader has up in `view`. */
const shown = (reader: PlReader, view: object): Popup | null => {
    const ir = reader._internalReader, now = ir && ir._state ? Cu().waiveXrays(ir._state) as { primaryViewOverlayPopup?: Popup | null; secondaryViewOverlayPopup?: Popup | null } : null;
    return (ir && now && (ir._secondaryView && bare(ir._secondaryView) === bare(view) ? now.secondaryViewOverlayPopup : now.primaryViewOverlayPopup)) || null;
};
const shows = (reader: PlReader, view: object): boolean => !!shown(reader, view);
/** The pages of a view whose citations a picture is waiting for, each with how many wait: not to be released under it. */
const reading: WeakMap<object, Map<number, number>> = new WeakMap();
/** One picture more (`by` 1) or less (-1) is waiting for page `page` of `view`. */
function reads(view: object, page: number, by: 1 | -1): void {
    const count = reading.get(bare(view)) || new Map<number, number>(), n = (count.get(page) || 0) + by;
    reading.set(bare(view), count);
    if (n > 0) count.set(page, n);
    else count.delete(page);
}
/** The pages registered for a preview of a view: to be released. */
const held: WeakMap<object, Set<number>> = new WeakMap();
/** What the last pictures of a view could not have coloured, by page. */
const failed: WeakMap<object, Map<number, Region[]>> = new WeakMap();
/** What the last pictures of a view were given to colour, by page: what is known later is laid over them. */
const given: WeakMap<object, Map<number, Region[]>> = new WeakMap();
/** A region of the reader's as one of ours. */
const plain = (g: Region): Region => ({ rect: Array.from(g.rect, Number), color: String(g.color) });
/** The references a card of Weavero's shows (refs.ts _wvRefsPopupState). */
const cards: WeakMap<object, { view: "primary" | "secondary"; refs: unknown[]; rect: number[] }> = new WeakMap();

/** What the card `el` shows, when it is the second popup; else null. */
export function wvPlCardState(el: Element | null | undefined): { view: "primary" | "secondary"; refs: unknown[]; rect: number[] } | null {
    return (el && cards.get(bare(el))) || null;
}

/** Where the popup `pop` goes for the words `rect` in a view `vw` by `vh`: the reader's, where Zotero puts it; the one over a preview never
 *  over them, and in the size it has room for (refs.ts refsPopupPlace places a card again once it is dressed), and so a card of the reader's
 *  own (preview-figure.ts _wvPrevFigCard). One that grows under the pointer (a card's "More") keeps its side: it would leave the pointer, and
 *  close. `on`: the line of the words its arrow is at. */
export function wvPlPlaceOf(pop: HTMLElement, rect: readonly number[], vw: number, vh: number, on: readonly number[] = rect): ReturnType<typeof wvPlPlace> & { w: number; h: number } {
    const inner = pop.matches("." + SECOND + ", .citation-popup") ? pop.querySelector<HTMLElement>(".inner") : null;
    if (!inner) return { ...wvPlPlace(rect, pop.offsetWidth, pop.offsetHeight, vw, vh), w: pop.offsetWidth, h: pop.offsetHeight };
    const img = pop.hasAttribute("data-wv-figure") ? inner.querySelector("img") : null, own = img ? String(img.getAttribute("data-wv-size")).split(" ").map(Number) : [];
    const was = [inner.scrollLeft, inner.scrollTop];
    // Measured in its own size.
    Object.assign(inner.style, { maxWidth: "", maxHeight: "", overflow: "", boxSizing: "" });
    if (img) { img.width = own[0]; img.height = own[1]; }
    const side = pop.matches(":hover") ? ["bottom", "top", "right", "left"].find((s) => pop.classList.contains("page-popup-" + s + "-center")) : null;
    const w = pop.offsetWidth, h = pop.offsetHeight, at = wvPlPlaceClear(rect, w, h, vw, vh, !!img, below.get(bare(pop)), side, on);
    if (at.w < w || at.h < h) {
        const edge = [w - inner.offsetWidth, h - inner.offsetHeight], frame = [w - inner.clientWidth, h - inner.clientHeight];
        if (img) {
            const k = Math.max(0.5, Math.min(at.scale, (at.w - frame[0]) / own[0], (at.h - frame[1]) / own[1]));
            img.width = Math.floor(own[0] * k); img.height = Math.floor(own[1] * k);
        }
        Object.assign(inner.style, { maxWidth: Math.max(0, at.w - edge[0]) + "px", maxHeight: Math.max(0, at.h - edge[1]) + "px", overflow: "auto", boxSizing: "border-box" });
    }
    inner.scrollLeft = was[0]; inner.scrollTop = was[1];
    // What lies on the picture is laid in parts of it.
    const pic = inner.querySelector("img");
    if (pic) for (const el of inner.querySelectorAll<HTMLElement>(".wv-preview-linkzones, .wv-prevlive-tints, .wv-prevlive-letters")) Object.assign(el.style, { width: pic.clientWidth + "px", height: pic.clientHeight + "px" });
    pop.style.setProperty("--wv-prevlive-arrow", Math.round(at.arrow) + "px");
    return at;
}

export class PreviewLiveMixin {
    // The plugin's methods this bundle calls.
    declare _wvDestroyed: boolean;
    declare _wvWireTag: () => string;
    declare _wvPref: (name: string) => unknown;
    declare _launchURL: (url: string, lib?: unknown) => void;
    declare _wvLinkLibrary: (el: Element) => unknown;
    declare _wvOpenWhere: (e: unknown) => WvOpenWhere | null;
    declare _wvLinkClickTarget: (view: unknown, overlay: unknown, reader: unknown) => { position: unknown } | null;
    declare _wvCtrlNavigate: (reader: unknown, primary: boolean, location: unknown) => Promise<unknown>;
    declare _wvOpenInDupWindow: (reader: unknown, location: unknown) => Promise<unknown>;
    declare _wvOpenReaderBackground: (reader: unknown, location: unknown) => Promise<unknown>;
    declare _wvRefsLinkEntry: (reader: unknown, view: unknown, link: unknown) => object | null;
    declare _wvRefsCiteEntry: (reader: unknown, ref: unknown) => object | null;
    declare _wvRefsShowEntry: (reader: unknown, entry: object, view: unknown) => boolean;
    declare _wvRefsDecorate: (reader: unknown, pop: Element) => void;
    declare _wvRefsCiteWorks: (reader: unknown, popup: object) => boolean;
    declare _wvRefsCardSwap: (reader: unknown, view: unknown, popup: object) => boolean;
    declare _wvCitCardFor: (view: unknown, popup: object) => unknown;
    declare _wvCitCardSwap: (view: unknown, popup: object, card: unknown) => boolean;
    declare _wvPrevHlWanted: (popup: object) => boolean;
    declare _wvPrevHlFigure: (view: unknown, popup: object) => unknown;
    declare _wvPrevHlHeld: (view: object, popup: object) => () => boolean;
    declare _wvPrevFigFirst: (reader: unknown, view: unknown, popup: object, win: Window, wanted: () => boolean) => Promise<object | null | undefined | (() => object | null)>;
    declare _wvPrevHlHold: (reader: unknown, view: unknown, popup: object, seq: number, deliver: (p: Popup) => void) => void;
    declare _wvOlvLinkTo: OutlineMarksMixin["_wvOlvLinkTo"];
    declare _wvOlvFrom: OutlineMarksMixin["_wvOlvFrom"];
    declare _wvPreviewInjectZones: (reader: unknown, view: unknown, popup: object, tries: number, seq: number, over: object) => Promise<unknown>;
    declare _wvLooksHover: ReaderLooksMixin["_wvLooksHover"];

    // ---- the colours ------------------------------------------------------------

    /** Zotero's drawing of the previews of `view` is given the page's colours. Not on Zotero 10, whose pdf.js takes none. */
    _wvPlWire(reader: PlReader, view: PlView): void {
        const v = Cu().waiveXrays(view);
        if (!v._getPageTextColorRegions) return;
        // The renderer comes with the first page drawn (pdf-view.js _init2), often after this: seen to again before each preview.
        if (v._openOverlayPopup) {
            wvWrap(v, "_openOverlayPopup", "previewLive", this._wvWireTag(), (orig: (this: PlView, ...a: unknown[]) => unknown) => function (this: PlView, ...args: unknown[]) {
                const lp = wvLivePlugin() as PreviewLiveMixin | null;
                try { if (lp) { lp._wvPlWireDraw(reader, v); lp._wvPlGiveWay(reader, view, args[0]); } }
                catch (e) { Zotero.logError(e as Error); }
                return orig.call(this, ...args);
            });
        }
        this._wvPlWireDraw(reader, v);
    }

    /** The preview of `overlay` is asked for, the popup of another link still up: Zotero leaves that one there until the new one is made (MJT
     *  2026-12-30 22:15). It goes when the new one is not there in two frames; a pointer that is in it by then, or no more on the link, keeps it. */
    _wvPlGiveWay(reader: PlReader, view: PlView, overlay: unknown): void {
        const v = Cu().waiveXrays(view), o = overlay ? Cu().waiveXrays(overlay) as Overlay : null, was = shown(reader, view);
        // A citation's card is there at once.
        if (!o || o.type !== "internal-link" || !was || (was.position && o.position && bare(was.position) === bare(o.position))) return;
        const held = this._wvPrevHlHeld(v, o);
        wvTimeout(() => {
            const lp = wvLivePlugin() as PreviewLiveMixin | null, now = shown(reader, view), idoc = reader._iframeWindow && reader._iframeWindow.document;
            if (!lp || !idoc || !now || bare(now) !== bare(was) || !v._selectedOverlay || bare(v._selectedOverlay as object) !== bare(o)) return;
            const st = states.get(reader), here = st && bare(st.view) === bare(view) ? st : null;
            if (Array.from(idoc.querySelectorAll(".view-popup")).some((el) => el.matches(":hover")) || (here && menuUp(here)) || held()) return;
            if (here) lp._wvPlDrop(reader, here);
            giving = bare(view);
            try { v._onSetOverlayPopup?.(null); }
            catch (e) { Zotero.logError(e as Error); }
            finally { giving = null; }
        }, GIVE_MS);
    }

    /** Is the popup of `view` closed to make way? The link stays the one asked for (reader.ts). */
    _wvPlGiving(view: object): boolean { return !!giving && giving === bare(view); }

    _wvPlWireDraw(reader: PlReader, v: PlView): void {
        const win = v._iframeWindow, pages = win && win.PDFViewerApplication && win.PDFViewerApplication.pdfViewer && win.PDFViewerApplication.pdfViewer._pages;
        if (!v._pdfRenderer || (pages && pages.length && !pages[0].setTextColorRegions)) return;
        wvWrap(v._pdfRenderer, "renderPreviewPage", "previewLive", this._wvWireTag(), (orig: (this: Renderer, ...a: unknown[]) => Promise<unknown>) => function (this: Renderer, ...args: unknown[]) {
            const lp = wvLivePlugin() as PreviewLiveMixin | null, rwin = reader._iframeWindow as (Window & typeof globalThis) | undefined;
            if (!lp || !rwin) return orig.apply(this, args);
            // The link it is drawn for (pdf-view.js _openOverlayPopup, which sets it first).
            const sel = v._selectedOverlay ? Cu().waiveXrays(v._selectedOverlay) as Overlay : null, link = sel && sel.type === "internal-link" && sel.destinationPosition && args[0] && bare(sel.destinationPosition) === bare(args[0] as object) ? sel : null;
            const run = async (): Promise<unknown> => {
                let back: (() => void) | null = null, first: object | null | undefined, late: (() => object | null) | null = null;
                // The last link's popup may go meanwhile, with the pages nobody needs.
                const page = Number((args[0] as Pos | null)?.pageIndex);
                reads(v, page, 1);
                try {
                if (link) {
                    const rev = v._overlayRevision, held = lp._wvPrevHlHeld(v, link), wanted = () => v._overlayRevision === rev && !!v._selectedOverlay && bare(v._selectedOverlay as object) === bare(link) && !held();
                    try {
                        const got = await lp._wvPrevFigFirst(reader, v, link, rwin, wanted);
                        if (typeof got === "function") { late = got as () => object | null; first = null; }
                        else first = got;
                    }
                    catch (e) { Zotero.logError(e as Error); }
                    // Nothing: the reader shows none, and draws none.
                    if (first || (first === null && !wanted())) return first;
                }
                try { back = await lp._wvPlArm(v, Number((args[0] as Pos | null)?.pageIndex)); }
                catch (e) { Zotero.logError(e as Error); }
                    const pic = await orig.apply(this, args), figure = late && late();
                    late = null;
                    if (figure) return figure;   // it came while Zotero drew
                    if (first === null && pic && typeof pic === "object") (Cu().waiveXrays(pic) as Picture)._wvNoFigure = true;   // not looked for again
                    return pic;
                }
                finally { reads(v, page, -1); if (back) back(); if (late) late(); }
            };
            // A promise of the reader's own: it cannot read one of the plugin's.
            const W = Cu().waiveXrays(rwin);
            return new W.Promise(Cu().exportFunction((done: (x: unknown) => void, no: (e: unknown) => void) => { run().then(done, no); }, W) as never);
        });
    }

    /** The next drawing of page `page` that says nothing of colours gets those of the page; gives back what undoes it. */
    async _wvPlArm(v: PlView, page: number): Promise<(() => void) | null> {
        const win = v._iframeWindow, pdf = win && win.PDFViewerApplication && win.PDFViewerApplication.pdfDocument;
        if (!win || !pdf || !(page >= 0)) return null;
        const pg = Cu().waiveXrays(await pdf.getPage(page + 1)), regions = await this._wvPlRegions(v, page, pg);
        if (!regions || !regions.length || Object.prototype.hasOwnProperty.call(pg, "render")) return null;
        const back = () => { delete (pg as { render?: unknown }).render; };   // its own is its class's
        pg.render = Cu().exportFunction((params: object): Task => {
            const p = Cu().waiveXrays(params) as { textColorRegions?: unknown };
            // The page's own drawings, going on meanwhile, name theirs.
            const mine = !("textColorRegions" in p);
            if (mine) { back(); p.textColorRegions = regions; }
            const render = Object.getPrototypeOf(pg).render as (this: PdfPage, q: object) => Task, task = render.call(pg, p);
            if (mine) this._wvPlDrawn(v, page, regions, task);
            return task;
        }, win) as PdfPage["render"];
        return back;
    }

    /** The places of page `page` whose letters have a colour, as the page is drawn with: an array of the reader's; null: none, or not known. */
    async _wvPlRegions(view: PlView, page: number, pg?: PdfPage): Promise<Region[] | null> {
        try {
            const v = Cu().waiveXrays(view), win = v._iframeWindow, app = win && win.PDFViewerApplication, pages = app && app.pdfViewer && app.pdfViewer._pages;
            if (!win || !app || !pages || !pages[page] || !pages[page].setTextColorRegions || !v._getPageTextColorRegions) return null;
            const p = pg || (app.pdfDocument ? Cu().waiveXrays(await app.pdfDocument.getPage(page + 1)) : null);
            if (this._wvDestroyed) return null;   // nothing would release it
            reads(v, page, 1);
            try { if (p) void this._wvPlLoad(v, page, p); }   // ignored: it logs its own errors; _wvPlFill waits for it
            finally { reads(v, page, -1); }
            const got = this._wvPlColors(v, page), key = bare(v);
            given.set(key, (given.get(key) || new Map<number, Region[]>()).set(page, Array.from(got || [], plain)));
            failed.get(key)?.delete(page);   // of the picture before
            return got;
        }
        catch (e) { Zotero.logError(e as Error); return null; }
    }

    /** The same, as known now. */
    _wvPlColors(v: PlView, page: number): Region[] | null {
        try {
            const win = v._iframeWindow, app = win && win.PDFViewerApplication, pages = app && app.pdfViewer && app.pdfViewer._pages;
            if (!win || !pages || !v._getPageTextColorRegions) return null;
            const own = v._getPageTextColorRegions(pages[page]);
            if (own) return Cu().waiveXrays(own) as Region[];
            const dark = wvOlvDarkPage(win.theme && String(win.theme.background));
            return Cu().waiveXrays(wvCloneFor(this._wvPlNamed(v, page).map((g) => ({ rect: g.rect, color: wvOlvGiven(g.color, dark) })), win)) as Region[];
        }
        catch (e) { Zotero.logError(e as Error); return null; }
    }

    /** The places on page `page` where the text names a figure, a table or an equation, when the page has them coloured. */
    _wvPlNamed(v: PlView, page: number): Region[] {
        const layer = v._iframeWindow && v._iframeWindow.document.querySelector(".wv-olv-marks") as (Element & { _wvOlvM?: { colors: boolean; marked: Parameters<typeof wvOlvRegions>[0] } }) | null, st = layer && layer._wvOlvM;
        return (st && st.colors && wvOlvRegions(st.marked).get(page)) || [];
    }

    /** The drawing `task` of page `page` was given `regions`: once done, what of them is still to be shown by a box. */
    _wvPlDrawn(view: PlView, page: number, regions: Region[], task: Task): void {
        const t = Cu().waiveXrays(task), key = bare(view);
        Promise.resolve(t.promise).then(() => {
            const of = failed.get(key) || new Map<number, Region[]>();
            of.set(page, wvPlFailed(Array.from(regions, plain), Array.from(t.coloredTextRegions || [], plain)));
            failed.set(key, of);
        }, () => {});   // ignored: whoever draws has the error
    }

    // ---- a page not loaded ------------------------------------------------------

    /** Page `page` is made known to the reader with its citations. Null: it is loaded, nothing to wait for. */
    _wvPlLoad(v: PlView, page: number, pg: PdfPage): Promise<unknown> | null {
        const dd = v._documentData;
        if (!dd || !dd._pageValidation || !dd.registerPage || !dd.ensurePage || !dd.ensureSemanticPage || dd._pageValidation.has(page)) return null;
        const mine = !(dd.pages && dd.pages[page]);   // another's else (the search's): left to it
        dd.registerPage(page, pg);
        if (mine) held.set(bare(v), (held.get(bare(v)) || new Set<number>()).add(page));
        return (async () => {
            await (dd.ensurePage as NonNullable<DocData["ensurePage"]>)(page, pg);
            await (dd.ensureSemanticPage as NonNullable<DocData["ensureSemanticPage"]>)(page);
        })().catch((e) => { Zotero.logError(e as Error); });
    }

    /** The pages made known for the previews of `view` are released, but `keep`, and those the view shows by now. */
    _wvPlRelease(view: PlView, keep = -1): void {
        const key = bare(view), all = held.get(key);
        if (!all) return;
        for (const page of all) if (page !== keep) this._wvPlReleaseOne(view, page);
    }

    /** A popup of the chain has closed, or never came, or its picture came too late: the pages no popup needs are released. */
    _wvPlTidy(reader: PlReader, view: PlView): void {
        const key = bare(view), first = states.get(reader), all = held.get(key), chain = first && bare(first.view) === key ? first : null;
        // One without areas is up: its page goes when it does.
        if (!all || (!chain && shows(reader, view))) return;
        const used = new Set<number>((reading.get(key) || new Map<number, number>()).keys());
        for (let s: State | null = chain; s; s = s.second ? s.second.next : null) for (const p of [s.at.page, ...s.asks, ...(s.second ? s.second.pages : [])]) used.add(p);
        for (const page of all) if (!used.has(page)) this._wvPlReleaseOne(view, page);
    }

    /** The popup `popup` of an area is not to come (preview-highlight.ts _wvPrevHlHold). */
    _wvPlDropped(popup: object): void {
        const end = ends.get(bare(popup));
        if (end) end();
    }

    /** Page `page`, if it was made known for a preview, is released, unless the view shows it by now. */
    _wvPlReleaseOne(view: PlView, page: number): void {
        const key = bare(view), all = held.get(key);
        if (!all || !all.delete(page)) return;
        if (!all.size) held.delete(key);
        const v = Cu().waiveXrays(view), dd = v._documentData;
        if (dd && dd.releasePage && v.getPageByIndex && !v.getPageByIndex(page)) dd.releasePage(page);
    }

    // ---- the areas --------------------------------------------------------------

    /** The preview of a part of a page (preview-figure.ts): the areas of what stands in it, a caption's citations. */
    async _wvPlPart(reader: PlReader, view: PlView, popup: Popup, inner: HTMLElement, img: HTMLElement, good: () => boolean, up: State | null = null): Promise<void> {
        try {
            const part = Cu().waiveXrays(popup)._wvPlPart, win = view._iframeWindow, app = win && Cu().waiveXrays(win).PDFViewerApplication;
            if (!part || !win || !app || !app.pdfDocument) return;
            const page = Number(part.page), pg = Cu().waiveXrays(await app.pdfDocument.getPage(page + 1));
            if (!good()) return;
            const vp = Cu().waiveXrays(pg.getViewport(wvCloneFor({ scale: 1 }, win)));
            const r = vp.convertToViewportRectangle(wvCloneFor(Array.from(part.rect, Number), win));
            const box = wvHtmlEl(inner.ownerDocument, "div", "wv-preview-linkzones") as HTMLElement;
            box.style.cssText = "position:absolute;left:0;top:0;width:" + img.clientWidth + "px;height:" + img.clientHeight + "px;pointer-events:none;z-index:2;";
            inner.style.position = "relative";
            inner.appendChild(box);
            await this._wvPlFill(reader, view, { inner, img, box, vp, page, good, up, drawn: Array.from(part.drawn, Number), crop: [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])] });
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** The areas and the missing colours over the picture `at`. `at.good`: it is still the one shown. */
    async _wvPlFill(reader: PlReader, view: PlView, at: WvPlAt): Promise<void> {
        try {
            const v = Cu().waiveXrays(view), win = v._iframeWindow, app = win && win.PDFViewerApplication;
            if (!win || !app || !app.pdfDocument) return;
            const pg = Cu().waiveXrays(await app.pdfDocument.getPage(at.page + 1));
            const gone = () => this._wvDestroyed || !at.good() || !at.box.isConnected;
            const leave = () => { if (!this._wvDestroyed && at.good()) this._wvPlReleaseOne(v, at.page); };   // closed meanwhile
            if (gone()) { leave(); return; }
            // Asked before (the colours): the page's data may still be on its way.
            const dd = v._documentData, load = this._wvPlLoad(v, at.page, pg) ?? (dd && dd.ensureSemanticPage && held.get(bare(v))?.has(at.page) ? (async () => { await dd.ensurePage?.(at.page, pg); await dd.ensureSemanticPage?.(at.page); })() : null);
            const known = (): ArrayLike<Overlay> => { const data = v._pdfPages && v._pdfPages[at.page]; return (data && data.overlays) || (v._processedPageOverlays && v._processedPageOverlays[at.page]) || []; };
            if (load !== null) {
                await load;
                // The PDF's own links come apart, each once its place is found, and nothing says when (pdf-document-data.mjs ensurePage).
                const links = Array.from<{ subtype?: unknown; dest?: unknown }>(Cu().waiveXrays(await pg.getAnnotations())).some((a) => a.subtype === "Link" && !!a.dest);
                // Asked of the page as it was read: Zotero takes the links that lie on its citations out of the page it shows (_composePage).
                const come = () => Array.from<Overlay>((dd && dd._basicPages ? dd._basicPages[at.page]?.overlays : known()) || []).some((o) => o.source === "annotation");
                for (let n = 0; links && n < 20 && !gone() && !come(); n++) await wvSleep(25);
            }
            if (gone()) { leave(); return; }
            const overlays = Array.from<Overlay>(known());
            const doc = at.inner.ownerDocument, w = at.img.clientWidth, h = at.img.clientHeight, root = at.inner.closest(".preview-popup"), up = at.up || null;
            if (!root || !w || !h || (up && !up.second)) return;
            const on = (r: readonly number[]) => {
                const in_ = at.drawn ? wvPlCut(r, at.drawn) : r;
                return in_ && wvPlOnPicture(Array.from(at.vp.convertToViewportRectangle(wvCloneFor(Array.from(in_), win)), Number), at.crop, w, h);
            };
            const put = (el: HTMLElement, p: { left: number; top: number; width: number; height: number }) => { Object.assign(el.style, { left: 100 * p.left / w + "%", top: 100 * p.top / h + "%", width: 100 * p.width / w + "%", height: 100 * p.height / h + "%" }); };
            wvInjectStyle(doc, STYLE_ID, CSS);
            // First: what it takes away may be in this very picture, laid again.
            const old = up ? up.second && up.second.next : states.get(reader);
            if (old) this._wvPlDrop(reader, old);
            const zones = doc.createDocumentFragment();
            for (const z of wvPlZones(overlays, at.page)) {
                const p = on(z.rect);
                if (!p) continue;
                const el = wvHtmlEl(doc, "div", ZONE, undefined, zones) as HTMLElement;
                el.setAttribute("data-wv-i", String(z.i));
                put(el, p);
            }
            at.box.insertBefore(zones, at.box.firstChild);   // under the web links
            this._wvPlBoxes(v, at, on, put);
            const st: State = { reader, up, depth: up ? up.depth + 1 : 1, live: true, asks: [], view, root, overlays, at, over: -1, turn: 0, open: null, close: null, second: null, second_i: -1, spent: -1, off: [] };
            if (!up) states.set(reader, st);
            else if (up.second) up.second.next = st;
            this._wvPlListen(reader, st);
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** What has a colour on the page and could not have it in the letters of the picture: the letters laid, a citation's box. */
    _wvPlBoxes(v: PlView, at: WvPlAt, on: (r: readonly number[]) => { left: number; top: number; width: number; height: number } | null, put: (el: HTMLElement, p: { left: number; top: number; width: number; height: number }) => void): void {
        const win = v._iframeWindow, app = win && win.PDFViewerApplication, pages = app && app.pdfViewer && app.pdfViewer._pages, doc = at.inner.ownerDocument;
        const native = !!(pages && pages[at.page] && pages[at.page].setTextColorRegions), list = native ? failed.get(bare(v))?.get(at.page) || [] : this._wvPlNamed(v, at.page);
        // Known since the picture was drawn: in letters too, as the picture's own would be.
        const had = native ? given.get(bare(v))?.get(at.page) : null, late = had ? Array.from(this._wvPlColors(v, at.page) || [], plain).filter((g) => !had.some((x) => x.rect.join() === g.rect.join())) : [];
        const dark = wvOlvDarkPage(win && win.theme && String(win.theme.background)) ? 1 : 0, words: Parameters<PreviewLiveMixin["_wvPlLay"]>[1] = [];
        let host: HTMLElement | null = null;
        for (const old of at.inner.querySelectorAll(".wv-prevlive-tints, .wv-prevlive-letters")) old.remove();
        const kindOf = (g: Region) => KINDS.find((k) => WV_OBJ_PAGE[k][0] === g.color || (k === "equation" && g.color === WV_OBJ_EQUATION_ON_DARK));
        const all = [...list, ...late], named = all.filter(kindOf), over = (a: number[], b: number[]) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > (a[2] - a[0]) / 2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > (a[3] - a[1]) / 2;
        for (const g of all) {
            const kind = kindOf(g), p = on(g.rect);
            // The same words once more, as a link: they have their kind's colour.
            if (!p || (!kind && named.some((x) => over(g.rect, x.rect)))) continue;
            if (kind) { words.push({ p, inks: [WV_OBJ_PAGE[kind][dark], WV_OBJ_PAGE[kind][1 - dark]] }); continue; }
            if (late.indexOf(g) >= 0) { words.push({ p, inks: [g.color] }); continue; }
            if (!host) {
                host = wvHtmlEl(doc, "div", "wv-prevlive-tints") as HTMLElement;
                host.toggleAttribute("data-wv-dark", !!dark);
                Object.assign(host.style, { width: at.img.clientWidth + "px", height: at.img.clientHeight + "px" });
                at.inner.insertBefore(host, at.box);
            }
            const el = wvHtmlEl(doc, "span", "", undefined, host) as HTMLElement;
            el.style.background = ZOTERO_BLUE;
            put(el, p);
        }
        this._wvPlLay(at, words).catch((e) => Zotero.logError(e as Error));
    }

    /** The letters of `words` laid over the picture's own, as on the page (outline-marks.ts _wvOlvLay). */
    async _wvPlLay(at: WvPlAt, words: Array<{ p: { left: number; top: number; width: number; height: number }; inks: readonly string[] }>): Promise<void> {
        const img = at.img as HTMLImageElement, w = img.clientWidth, h = img.clientHeight;
        if (!words.length || !w || !h) return;
        if (!img.complete) await img.decode();
        if (this._wvDestroyed || !at.good() || !at.box.isConnected || !img.naturalWidth) return;
        const host = wvHtmlEl(at.inner.ownerDocument, "div", "wv-prevlive-letters") as HTMLElement;
        Object.assign(host.style, { width: w + "px", height: h + "px" });
        wvLetterInkLay(host, { from: img, W: img.naturalWidth, H: img.naturalHeight, at: [0, 0, 1, 1] }, words.map(({ p, inks }) => ({ box: [p.left / w, p.top / h, (p.left + p.width) / w, (p.top + p.height) / h], inks })));
        at.inner.insertBefore(host, at.box);
    }

    // ---- the pointer ------------------------------------------------------------

    _wvPlListen(reader: PlReader, st: State): void {
        const { root, at } = st;
        const live = () => (st.live ? wvLivePlugin() as PreviewLiveMixin | null : null);
        const zoneOf = (e: Event) => (e.target as Element | null)?.closest?.("." + ZONE) || null;
        st.off.push(hear(root, "pointermove", (e: PointerEvent) => { const lp = live(), z = zoneOf(e); if (lp && !e.buttons) lp._wvPlOver(reader, st, z ? Number(z.getAttribute("data-wv-i")) : -1, z); }));
        st.off.push(hear(root, "pointerleave", () => { const lp = live(); if (lp) lp._wvPlOver(reader, st, -1, null); }));
        // What the pointer was on is no longer under it.
        st.off.push(hear(root, "scroll", () => { const lp = live(); if (lp) lp._wvPlOver(reader, st, -1, null, true); }, true));
        const click = (e: MouseEvent) => {
            const lp = live(), z = zoneOf(e);
            if (!lp || !z || (e.type === "auxclick" && e.button !== 1)) return;
            e.preventDefault(); e.stopPropagation();
            const b = at.img.getBoundingClientRect(), pt = Cu().waiveXrays(at.vp.convertToPdfPoint(at.crop[0] + (e.clientX - b.left) * (at.crop[2] - at.crop[0]) / b.width, at.crop[1] + (e.clientY - b.top) * (at.crop[3] - at.crop[1]) / b.height));
            lp._wvPlClick(reader, st, st.overlays[Number(z.getAttribute("data-wv-i"))], [Number(pt[0]), Number(pt[1])], e);
        };
        // The middle button opens a tab: its press starts no autoscroll of the preview.
        st.off.push(hear(at.box, "click", click), hear(at.box, "auxclick", click), hear(at.box, "mousedown", (e: MouseEvent) => { if (e.button === 1 && zoneOf(e)) e.preventDefault(); }));
    }

    /** Is the pointer in the preview, or in a popup over it? A modifier pressed there is for a click (reader.ts linkModPopup hides it else). */
    _wvPlIn(reader: PlReader): boolean {
        const st = states.get(reader);
        return !!st && (st.root.matches(":hover") || hovered(st));
    }

    /** The pointer is on the overlay `i` of the preview (-1: on none). `now`: the second popup goes at once. */
    _wvPlOver(reader: PlReader, st: State, i: number, zone: Element | null, now = false): void {
        if (i !== st.spent) st.spent = -1;
        if (i >= 0 && i === st.second_i) { wvClearTimeout(st.close); st.close = null; }
        else if (now) { this._wvPlSecondOff(st); st.spent = -1; }
        else if (st.second && !st.close) {
            const end = () => {
                st.close = null;
                const lp = wvLivePlugin() as PreviewLiveMixin | null;
                if (!lp || !st.second) return;
                // It opened under a still pointer, which says nothing: that one is in it.
                if (hovered(st)) st.over = st.second_i;
                else if (menuUp(st)) st.close = wvTimeout(end, CLOSE_MS);   // asked again: nothing says when the menu goes
                else lp._wvPlSecondOff(st);
            };
            st.close = wvTimeout(end, CLOSE_MS);
        }
        if (i === st.over) return;
        st.over = i;
        wvClearTimeout(st.open);
        st.open = null;
        for (const z of st.at.box.querySelectorAll("." + ZONE)) z.toggleAttribute("data-wv-over", i >= 0 && z.getAttribute("data-wv-i") === String(i));
        const ir = reader._internalReader;
        if (i < 0 || !zone || i === st.second_i || i === st.spent || st.depth >= WV_PREVLIVE_MOST || !this._wvLooksHover(ir && ir._state)) { st.turn++; return; }
        const turn = ++st.turn;
        st.open = wvTimeout(() => {
            st.open = null;
            const lp = wvLivePlugin() as PreviewLiveMixin | null;
            if (lp && st.turn === turn && st.live && zone.isConnected) lp._wvPlAsk(reader, st, i, zone, () => st.turn === turn && st.live && zone.isConnected).catch((e) => Zotero.logError(e as Error));
        }, OPEN_MS);
    }

    /** The popup the overlay `i` has on the page, made ready as there (reader.ts _wvWirePreviewLinkZones), then shown. */
    async _wvPlAsk(reader: PlReader, st: State, i: number, zone: Element, wanted: () => boolean): Promise<void> {
        const o = Cu().waiveXrays(st.overlays[i]), rwin = reader._iframeWindow, host = st.root.parentElement;
        if (!o || !rwin || !host) return;
        const a = zone.getBoundingClientRect(), b = host.getBoundingClientRect(), rect = [a.left - b.left, a.top - b.top, a.right - b.left, a.bottom - b.top];
        const popup = Cu().waiveXrays(wvCloneFor({}, rwin)) as Popup;
        Object.assign(popup, o);
        popup._wvPlSecond = true;
        if (popup.type === "internal-link") {
            const cit = this._wvCitCardFor(st.view, popup);
            if (!cit || !this._wvCitCardSwap(st.view, popup, cit)) this._wvRefsCardSwap(reader, st.view, popup);
        }
        if (popup.type === "citation") this._wvRefsCiteWorks(reader, popup);
        popup.rect = wvCloneFor(rect, rwin) as number[];
        const to = Number(popup.destinationPosition?.pageIndex), key = bare(popup);
        const show = (p: Popup) => { if (wanted() && !this._wvDestroyed) this._wvPlShow(reader, st, i, Cu().waiveXrays(p), rect, host); };
        if (popup.type === "citation") { show(popup); return; }
        const end = () => {
            if (!ends.delete(key)) return;
            st.asks.splice(st.asks.indexOf(to), 1);
            if (!this._wvDestroyed) this._wvPlTidy(reader, st.view);
        };
        ends.set(key, end);
        st.asks.push(to);
        let pic: Picture | string | null | undefined = null, late: (() => object | null) | null = null;
        try {
            const first = await this._wvPrevFigFirst(reader, st.view, popup, rwin, wanted);
            if (typeof first === "function") late = first as () => object | null;
            else if (first || !wanted()) {
                if (first) { Object.assign(popup, first); show(popup); }
                end();
                return;
            }
            if (late || first === null) popup._wvNoFigure = true;
        }
        catch (e) { Zotero.logError(e as Error); }
        try { pic = await Cu().waiveXrays(st.view)._pdfRenderer?.renderPreviewPage?.(popup.destinationPosition); }
        catch (e) { if (late) late(); end(); throw e; }
        const figure = late && late();
        if (figure) { popup._wvNoFigure = undefined; Object.assign(popup, figure); show(popup); end(); return; }
        if (!pic || typeof pic === "string" || !wanted()) { end(); return; }
        const p = Cu().waiveXrays(pic);
        Object.assign(popup, { image: p.image, width: p.width, height: p.height, x: p.x, y: p.y });
        const seq = Number(st.view._wvPrevHlSeq) || 0;
        if (seq && (this._wvPrevHlWanted(popup) || this._wvPrevHlFigure(st.view, popup))) this._wvPrevHlHold(reader, st.view, popup, seq, (x) => { show(x); end(); });
        else { show(popup); end(); }
    }

    /** `popup` as an element beside the preview. */
    _wvPlShow(reader: PlReader, st: State, i: number, popup: Popup, rect: number[], host: Element): void {
        this._wvPlSecondOff(st);
        const doc = host.ownerDocument, card = popup.type === "citation";
        const el = wvHtmlEl(doc, "div", "view-popup " + (card ? "citation-popup" : "preview-popup") + " " + SECOND) as HTMLElement, inner = wvHtmlEl(doc, "div", "inner", undefined, el) as HTMLElement;
        if (card) {
            const refs = Array.from(popup.references || []), ir = reader._internalReader;
            if (!refs.length) return;
            for (const ref of refs) {
                const line = wvHtmlEl(doc, "div", "", undefined, wvHtmlEl(doc, "div", "reference-row", undefined, inner)) as HTMLElement;
                const parts = wvPlText(ref.chars);
                for (const t of parts.length ? parts : [{ text: ref.text || "", url: "" }]) {
                    const a = t.url ? wvHtmlEl(doc, "a", "", undefined, line) as HTMLAnchorElement : line;
                    if (t.url) {
                        a.setAttribute("href", t.url);
                        a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); const lp = wvLivePlugin() as PreviewLiveMixin | null; if (lp) lp._launchURL(t.url, lp._wvLinkLibrary(a)); });
                    }
                    wvHtmlEl(doc, "span", "", t.text, a);
                }
            }
            cards.set(bare(el), { view: ir && bare(ir._secondaryView || {}) === bare(st.view) ? "secondary" : "primary", refs, rect });
        }
        else {
            const img = wvHtmlEl(doc, "img", "", undefined, inner) as HTMLImageElement;
            img.width = Number(popup.width); img.height = Number(popup.height);
            img.src = popup.image || "";
            img.setAttribute("data-wv-size", Number(popup.width) + " " + Number(popup.height));
            el.toggleAttribute("data-wv-figure", !!popup._wvFigure);   // whole: it may be smaller
        }
        const lower: number[][] = [];
        for (let s = st.up; s; s = s.up) if (s.second) lower.push(s.second.rect);
        below.set(bare(el), lower);
        host.appendChild(el);
        const place = () => {
            const vb = host.getBoundingClientRect(), at = wvPlPlaceOf(el, rect, vb.width, vb.height);
            el.style.transform = "translate(" + at.left + "px, " + at.top + "px)";
            for (const s of ["top", "bottom", "left", "right"]) el.classList.toggle("page-popup-" + s + "-center", s === at.side);
        };
        place();
        if (!card) {
            // The place it leads to in the middle, as Zotero's (preview-popup.js handleRender); near the top of one cut to its room.
            inner.scrollTop = Math.max(0, Number(popup.y) - (inner.style.maxHeight ? Math.min(WV_PF_NEAR, inner.offsetHeight / 4) : inner.offsetHeight / 2));
            inner.scrollLeft = Math.max(0, Number(popup.x) - inner.offsetWidth / 2);
        }
        // The frame's element hears a key before anything in it: the reader closes its own popup in a capture listener.
        const frame = reader._iframe || null;
        st.second_i = i;
        // On its way here the pointer may have crossed another word: that one opens nothing.
        // `pointerenter`: it may open under the pointer, which does not move then.
        // In it, the pointer is in all those below too; out of it, in none, unless it comes to one, which says so.
        const over = (inside: boolean) => () => {
            const lp = wvLivePlugin() as PreviewLiveMixin | null;
            if (lp && st.live && st.second && st.second.el === el) for (let s: State | null = st; s; s = s.up) lp._wvPlOver(reader, s, inside ? s.second_i : -1, null);
        };
        el.addEventListener("pointermove", over(true));
        el.addEventListener("pointerenter", over(true));
        el.addEventListener("pointerleave", over(false));
        const off = frame ? hear(frame, "keydown", (e: KeyboardEvent) => {
            const lp = wvLivePlugin() as PreviewLiveMixin | null;
            if (e.key !== "Escape" || !lp || !st.second || (st.second.next && st.second.next.second)) return;   // the last one alone
            e.preventDefault(); e.stopPropagation();
            lp._wvPlSecondOff(st);
            st.spent = i;
        }, true) : () => {};
        // A card grows as what it says comes: not over the words.
        const W = doc.defaultView, ro = W ? new W.ResizeObserver(() => { if (st.second && st.second.el === el) place(); }) : null;
        if (ro) ro.observe(el);
        st.second = { el, zone: st.at.box.querySelector("." + ZONE + "[data-wv-over]"), rect, pages: [popup.destinationPosition, popup._wvPlPart && { pageIndex: popup._wvPlPart.page }].filter((x) => !card && !!x).map((x) => Number((x as Pos).pageIndex)), next: null, off: () => { off(); if (ro) ro.disconnect(); } };
        if (card) { this._wvRefsDecorate(reader, el); return; }
        // Its own words act, as those of the first.
        const img = inner.querySelector("img"), good = () => st.live && !!st.second && st.second.el === el;
        if (!img) return;
        // Once it is there: before, it may have no size to lay them on (Zotero 10).
        img.decode().catch(() => {}).then(() => (good() && !this._wvDestroyed ? this._wvPreviewInjectZones(reader, st.view, popup, 0, 0, { inner, img, good, up: st }) : null)).catch((e) => Zotero.logError(e as Error));   // ignored: one that cannot be read has no words
    }

    /** The popup over `st` goes, with those over it, its listeners, its picture and its pages. */
    _wvPlSecondOff(st: State): void {
        wvClearTimeout(st.close);
        st.close = null;
        const s = st.second;
        if (s) st.spent = st.over === st.second_i ? st.over : -1;
        st.second = null;
        st.second_i = -1;
        if (!s) return;
        if (s.next) this._wvPlDrop(st.reader, s.next);
        cards.delete(bare(s.el));
        s.el.remove();
        s.off();
        if (states.get(st.reader)) this._wvPlTidy(st.reader, st.view);   // else all of it goes (_wvPlShut)
    }

    // ---- a click ----------------------------------------------------------------

    /** A click on the overlay `o` of the preview, at the point `pt` of its page: what it does on the page. */
    _wvPlClick(reader: PlReader, st: State, o: Overlay | undefined, pt: number[], e: MouseEvent): void {
        try {
            const where = this._wvOpenWhere(e), v = Cu().waiveXrays(st.view), ov = o && Cu().waiveXrays(o), win = v._iframeWindow, page = st.at.page;
            if (!ov || !win) return;
            const failedTo = (er: unknown) => { Zotero.logError(er as Error); };
            if (where === "beside" || where === "window" || where === "background") {
                const loc = this._wvLinkClickTarget(st.view, ov, reader), ir = reader._internalReader;
                if (!loc) return;
                this._wvPlClose(st.view);
                if (where === "beside") this._wvCtrlNavigate(reader, !(ir && ir._secondaryView && bare(ir._secondaryView) === bare(st.view)), loc).catch(failedTo);
                else (where === "window" ? this._wvOpenInDupWindow(reader, loc) : this._wvOpenReaderBackground(reader, loc)).catch(failedTo);
                return;
            }
            if (e.button !== 0) return;
            const link = ov.type === "internal-link", ref = !link && ov.references ? ov.references[0] : null, to = link ? ov.destinationPosition : ref && ref.position;
            if (!to) return;
            // Asked while the page is still known: closing releases it.
            const entry = link ? this._wvRefsLinkEntry(reader, v, ov) : this._wvRefsCiteEntry(reader, ref);
            const named = !entry && link ? this._wvOlvLinkTo(reader, v as Parameters<OutlineMarksMixin["_wvOlvLinkTo"]>[1], { pageIndex: page, rects: [[pt[0], pt[1], pt[0], pt[1]]] }, to) : null;
            const layer = win.document.querySelector(".wv-olv-marks") as (Element & { _wvOlvM?: { marked: Parameters<typeof wvOlvMentionAt>[0] } }) | null, hit = layer && layer._wvOlvM ? wvOlvMentionAt(layer._wvOlvM.marked, page, pt[0], pt[1]) : null;
            this._wvPlClose(st.view);
            if (hit) this._wvOlvFrom(reader, hit);
            if (entry && this._wvRefsShowEntry(reader, entry, v)) return;
            if (named && named()) return;
            const loc = Cu().waiveXrays(wvCloneFor({}, win)) as { position?: unknown };
            loc.position = to;
            if (v.navigate) v.navigate(loc);
        }
        catch (er) { Zotero.logError(er as Error); }
    }

    /** Zotero's popup goes, as Zotero closes it; the second goes with it (_wvPlShut). */
    _wvPlClose(view: PlView): void {
        const v = Cu().waiveXrays(view);
        v._selectedOverlay = null;
        if (v._onSetOverlayPopup) v._onSetOverlayPopup(null);
    }

    // ---- the end ----------------------------------------------------------------

    /** The reader's popup changes to `popup` (null: it closes): what was put on the last one goes. */
    _wvPlShut(reader: PlReader, view: PlView, popup?: Popup | null): void {
        try {
            const st = states.get(reader);
            if (st && bare(st.view) === bare(view)) this._wvPlDrop(reader, st);
            const p = popup && Cu().waiveXrays(popup), dest = p && p.type === "internal-link" ? p.destinationPosition : null;
            // A figure's picture may be of another page than the one its link names.
            this._wvPlRelease(view, p && p._wvPlPart ? Number(p._wvPlPart.page) : dest ? Number(dest.pageIndex) : -1);
            if (!p) failed.delete(bare(view));
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** The reader's page changed (refs.ts _wvRefsOnMutations): Zotero closes a preview in the reader's state alone on Escape, on a press in
     *  the other half and on a reload (reader.js), and tells its view nothing. */
    _wvPlGone(reader: PlReader, muts: ArrayLike<MutationRecord>): void {
        const st = states.get(reader);
        if (!st) {
            // One without areas (their setting is off, or not laid yet): its page alone is to be released.
            const ir = reader._internalReader;
            if (!ir || !ir._state || !Array.from(muts).some((m) => Array.from(m.removedNodes).some((n) => !!n && n.nodeType === 1 && ((n as Element).matches(".preview-popup") || !!(n as Element).querySelector(".preview-popup"))))) return;
            for (const v of [ir._primaryView, ir._secondaryView]) if (v && !shows(reader, v)) this._wvPlTidy(reader, v as unknown as PlView);
            return;
        }
        if (st.root.isConnected) return;
        this._wvPlShut(reader, st.view, null);
        if (states.get(reader) === st) this._wvPlDrop(reader, st);
    }

    _wvPlDrop(reader: PlReader, st: State): void {
        if (states.get(reader) === st) states.delete(reader);
        if (st.up && st.up.second && st.up.second.next === st) st.up.second.next = null;
        st.live = false;
        st.turn++;
        wvClearTimeout(st.open);
        st.open = null;
        this._wvPlSecondOff(st);
        for (const off of st.off.splice(0)) off();
        for (const el of st.at.inner.querySelectorAll(".wv-prevlive-tints, .wv-prevlive-letters, ." + ZONE)) el.remove();
    }

    /** The plugin's end, or the reader's page's (refs.ts _wvRefsReaderTeardown). */
    _wvPlEnd(reader: PlReader): void {
        const ir = reader._internalReader;
        for (const x of [ir && ir._primaryView, ir && ir._secondaryView]) {
            const view = x as PlView | null | undefined;
            if (!view) continue;
            this._wvPlShut(reader, view, null);
            const v = Cu().waiveXrays(view);
            wvUnwrap(v, "_openOverlayPopup", "previewLive");
            if (v._pdfRenderer) wvUnwrap(v._pdfRenderer, "renderPreviewPage", "previewLive");
        }
        const st = states.get(reader);   // of a view the reader no longer has
        if (st) this._wvPlDrop(reader, st);
        const doc = reader._iframeWindow && reader._iframeWindow.document;
        if (doc) wvRemoveStyle(doc, STYLE_ID);
    }
}

const _previewLiveDescriptors = Object.getOwnPropertyDescriptors(PreviewLiveMixin.prototype);
delete (_previewLiveDescriptors as { constructor?: unknown }).constructor;
export const previewLiveMethods = _previewLiveDescriptors;
