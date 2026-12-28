// Feeds: the Graphical Abstract section (MJT 2026-11-22, "Ok for the Graphical
// Abstract section").
//
// Some journals' feeds put a graphical abstract into the item's abstract (the
// Journal of Fluid Mechanics: `<div class="abstract" data-abstract-type=
// "graphical"><p style="float: left;"><img class="graphic" src="http://static.
// cambridge.org//content/...figAb.png"/></p><p>text</p></div>`), and Zotero
// draws picture and text together in its Abstract section. Here, for a feed
// item only (`item.isFeedItem`), a section of its own shows the picture alone,
// fitted to the pane's width; a click shows it full size over the window; and
// Zotero's Abstract section draws the text without it. A feed item without a
// picture gets no section and the Abstract Zotero draws; library items are
// never touched. Only FIGURES count: a formula sent as a small picture belongs
// to the sentence it is in and stays there, drawn by Zotero, and an abstract
// with formulas alone gets no section (lib/graphical-abstract.ts, gaformula141). Settings -> Weavero -> Feeds (`_wvFdOn`) switches it with the
// rest of the Feeds: off, the section goes and the Abstract draws everything
// again (feeds.ts _wvFdApply / _wvFdStop call `_wvGaApply` / `_wvGaStop`).
//
// THE ABSTRACT WITHOUT THE PICTURE. Zotero draws a feed abstract in
// AbstractBox#_renderFeedItem (elements/abstractBox.js, 11.0-beta.5:177-186,
// the same in 10.0.8): `await this._ensureFeedAbstractBrowserExists()`, then
// `this.item.library.url` and `this.item.getField('abstractNote')`, which it
// hands to its FeedAbstract actor's `setContent`. A layer on that method (the
// window's own abstract-box class, wvWrap layer "graphicalAbstract", beside
// WV-TEMP-feedabstract's "feedAbstract" layer of the citations branch) calls
// Zotero's method with a STAND-IN `this`: a Proxy of the section element whose
// `item` is a Proxy of the feed item answering getField('abstractNote') with
// the abstract minus the pictures this section shows (lib/graphical-abstract.ts
// wvGaParse) -- everything else read from the real element and the real item,
// any write to the item dropped. So: nothing is written to the item (a feed item
// is read-only anyway), no other code ever sees a changed item or element (the
// stand-in exists only as the `this` of that one call, across its awaits), and
// Zotero's own code does the drawing, in its own sandboxed browser. Should
// Zotero's method ever fail on the stand-in, it runs again on the real element:
// the Abstract then shows the picture as before.
//
// AND WHERE IT STARTS (gaabsgap141). The same html, for every feed item, loses the space Zotero's page leaves before
// the first line and after the last one: the abstract starts and is indented as a library item's (wvGaFlush, the
// inset read from Zotero's own abstract field in _wvGaInset).
//
// THE PICTURE, SAFELY. The bytes come from the publisher's server -- the address
// Zotero itself loads today to draw the abstract, which the Abstract now no
// longer loads -- through an anonymous request (Zotero.HTTP, `anon`: no cookie,
// and chrome code sends no Referer), http(s) addresses only, none of the local
// network but the feed's own server (wvGaPictureURL), 10 MB at most: a bigger
// one is stopped at its headers, or as soon as more has come;
// they are taken only when their first bytes say they are a picture
// (lib/graphical-abstract.ts wvGaSniff). They are DECODED and drawn in a
// browser made as Zotero makes its own feed-abstract browser: every sandbox
// flag (no script, no navigation, no form, no popup), the "feedAbstract"
// message-manager group, drawn by Zotero's own FeedAbstract actor (setContent:
// a <style> and one <img src="data:..." referrerpolicy="no-referrer">, built
// here, nothing of the feed's markup but an escaped alt text), and out of
// Zotero's process where Zotero puts its own there (`remote`: Zotero 11; Zotero
// 10 keeps it in process, its Firefox could not show a remote about:blank --
// zoteroFeedRemote). An <img> in the main window was the other way: no script
// either, but the publisher's bytes would be decoded inside Zotero's own
// privileged document, and on Zotero 11 inside its main process, where a flaw
// of an image decoder (libwebp's CVE-2023-4863) reaches everything; in the
// content process it meets the sandbox. So the picture is never handled more
// openly than Zotero's own Abstract handles it on the same Zotero. Fetching the
// bytes first (not letting the sandboxed page load the address) is what lets
// the section say when the picture did not load, and gives the full-size view
// the picture's natural size from its header.
//
// SOON (gafast140, MJT 2026-12-22 16:54: "The graphical abstracts take time to load. Can they be impoved?"). The wait
// was the download, begun only once the item was selected. Now, once the selection rests, the pictures of the next
// rows of that window's list are fetched ahead (_wvGaAhead): the same anonymous requests, one at a time, at the
// lowest priority, only where the section is in view. They are kept by size (imgStore), and Gecko's own disk cache
// serves them after a restart (Zotero.HTTP.request bypasses it only when told). The section holds its place while a
// picture loads and never makes Zotero wait for it (itemDetails.js waits up to 500 ms for each section's async part,
// one after the other). Its browser stays for the next item and is drawn again, as Zotero does with its own
// feed-abstract browser (abstractBox.js _renderFeedItem): the same browser, sandbox flags and actor.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { WV_AMBER_LIGHT, WV_AMBER_DARK, wvAmberHalfIconUri } from "./constants";
import { WV_HEAD_VIEWBOX, WV_PAPER_SIDE_VIEWBOX } from "../lib/link-glyph";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, winOf } from "../lib/dom";
import { wvPaneClosed, wvPaneForget, wvPaneOnceOpen } from "../lib/pane-open";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvMainWins } from "../lib/windows";
import { WvSectionDesc } from "./backlinks";
import { wvNetRequest } from "../lib/net-gate";
import { WvGaInset, WvGaParsed, WvGaPic, wvGaFlush, wvGaParse, wvGaPictureURL, wvGaSniff, wvGaDataURI, wvGaFit, wvGaAttr, wvGaAheadRows, wvGaPlaceHeight, WvGaStore, WV_GA_AHEAD_NEXT, WV_GA_LB_MARGIN } from "../lib/graphical-abstract";

declare const Zotero: any;
declare const Services: any;
declare const ChromeUtils: any;
declare const Components: any;

const SEC_PANE_ID = "weavero-graphical-abstract";
const SEC_STYLE_ID = "wv-ga-sec-style";
const LB_ID = "wv-ga-lightbox";
const LB_STYLE_ID = "wv-ga-lb-style";
const LAYER = "graphicalAbstract";
/** Zotero's own feed-abstract browser takes every flag (abstractBox.js). */
const SANDBOX_ALL_FLAGS = 0xFFFFF;
const MAX_BYTES = 10 * 1024 * 1024;
const FETCH_MS = 20000;
/** How long a new browser may take to load its first, empty page. */
const BROWSER_WAIT_MS = 5000;
/** What is kept of the pictures (their data: URIs), and how many at most. */
const KEEP_BYTES = 30 * 1024 * 1024, KEEP_COUNT = 100;
/** The selection rests this long before the next rows' pictures are fetched. */
const AHEAD_REST_MS = 300;
/** Nothing is fetched ahead from a server this long after it failed. */
const AHEAD_HOST_OFF_MS = 10 * 60 * 1000;
/** An address the server refused (an HTTP 4xx) is not asked again this long; one that is too big or no picture, not in
 *  this session. */
const REFUSED_MS = 10 * 60 * 1000, REFUSED_KEEP = 500;
const PARSE_CACHE = 64;
/** What Firefox asks for when an <img> loads (image/avif first). */
const IMG_ACCEPT = "image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.5";

/** The section's HEADER icon: a picture -- a frame, a sun, a hill -- drawn on the 16-px
 *  grid it is shown at (hicon140; lib/link-glyph.ts WV_HEAD_VIEWBOX): the frame of Zotero's own
 *  Abstract head (itempane/16/abstract.svg: x 0..16, y 2..14), 1-px lines on half-pixel centres;
 *  the sun a 3-px disc in its upper left, the hill along its foot. It was the 24-unit picture at
 *  16 px (2-unit lines at 1.33 px). DOUBLE quotes only: Zotero puts the URI in `url('...')`, and a
 *  single quote ended that string (feeds.ts headBody). */
function headBody(color: string): string {
    const g = ' stroke="' + color + '" stroke-width="1" fill="none"';
    return '<rect x="0.5" y="2.5" width="15" height="11" rx="1"' + g + "/>"
        + '<circle cx="4.5" cy="5.5" r="1.5" fill="' + color + '"/>'
        + '<path d="M1.5,12.5L5.5,8.5L8.5,11.5L10.5,9.5L13.5,12.5"' + g + ' stroke-linejoin="round" stroke-linecap="round"/>';
}
/** The SIDE-NAVIGATION picture, drawn on the 20-px grid it is shown at (design skill §2.3; sicon140,
 *  as References / Cited by on MJT 2026-12-20 13:24, "They look ugly. Can you improve?": the 24-unit
 *  picture, shrunk to 20 px, put its 2-unit lines at 1.67 px, between pixels). Every line 1 px
 *  wide on half-pixel centres, as the paper icons (lib/link-glyph.ts wvPaperSideBody): the frame's
 *  edges on whole pixels (x 1..19, y 3..17, its middle on the amber cut at y 10, which only its two
 *  sides cross); the sun (x 4.5..7.5, y 5.5..8.5) wholly above the cut, the hill wholly below it, its
 *  peak's round join reaching y 10.0. The header draws the same picture on the 16-px grid (headBody). */
function sideBody(color: string): string {
    const g = ' stroke="' + color + '" stroke-width="1" fill="none"';
    return '<rect x="1.5" y="3.5" width="17" height="13" rx="1.5"' + g + "/>"
        + '<circle cx="6" cy="7" r="1.5" fill="' + color + '"/>'
        + '<path d="M2.5,15.5L7.5,10.5L11.5,14.5L13.5,12.5L16.5,15.5"' + g + ' stroke-linejoin="round" stroke-linecap="round"/>';
}
/** The side navigation's icon: Weavero's amber lower half among Zotero's own icons (g5cf.5,
 *  MJT 2026-12-10; design skill §2.6), as in the section's header. */
function sideIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(20, WV_PAPER_SIDE_VIEWBOX, sideBody, ink, amber);
}
/** The section's head: the same two colours, on its own grid. */
function headIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(16, WV_HEAD_VIEWBOX, headBody, ink, amber);
}

const GA_SECTION: WvSectionDesc = {
    paneID: SEC_PANE_ID,
    inst: "_wvGaSecKey", glob: "_wvGaSecKey", at: "_wvGaSecUnregAt", timer: "_wvGaSecTimer",
    header: { l10nID: "weavero-ga-header", icon: headIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: headIcon("#c8c8c8", WV_AMBER_DARK) },
    sidenav: { l10nID: "weavero-ga-sidenav", icon: sideIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: sideIcon("#c8c8c8", WV_AMBER_DARK) },
    bodyXHTML: '<html:div class="wv-ga-sec"></html:div>',
    hooks: { init: "_wvGaSecInit", destroy: "_wvGaSecDestroy", itemChange: "_wvGaSecItemChange", render: "_wvGaSecRender", asyncRender: "_wvGaSecAsyncRender" },
    enabled: (p) => { try { return !!p._wvFdOn(); } catch (e) { return false; } },
};

/** The section: one frame per picture, the browser at the body's width (its
 *  height the picture's at that width: fitHeight), a transparent
 *  layer over it taking the click -- a press inside a remote browser reaches
 *  the content process, never this document. `contain: inline-size` keeps the
 *  browser out of the pane's minimum width (src-ts.md). */
const SEC_CSS = `
.wv-ga-sec { display: flex; flex-direction: column; gap: 8px; contain: inline-size; }
.wv-ga-pic { position: relative; display: flex; min-width: 0; contain: inline-size; }
.wv-ga-pic > browser.wv-ga-browser { flex: 1 1 auto; width: 0; min-width: 0; border: 0; }
/* A picture's place while it loads; the browser kept from the item before is not seen. */
.wv-ga-pic[data-wv-ga-state="loading"] { background: var(--fill-quinary, rgba(128, 128, 128, 0.08)); border-radius: 4px; }
.wv-ga-pic[data-wv-ga-state="loading"] > browser.wv-ga-browser { visibility: hidden; }
.wv-ga-hit { position: absolute; inset: 0; cursor: zoom-in; border-radius: 4px; }
.wv-ga-hit:focus-visible { outline: 2px solid var(--color-focus-border, var(--accent-blue, #4072e5)); outline-offset: 1px; }
.wv-ga-note { padding: 2px 4px; color: var(--fill-secondary, GrayText); }
`;

/** The full-size view: over the whole window, the picture centred. It covers
 *  the tab bar and title bar, whose `-moz-window-dragging: drag` takes a real
 *  press for the OS (no click would reach it): no-drag on it, by a sheet rule
 *  (Firefox 153 drops the property set inline; src-ts.md). */
const LB_CSS = `
#${LB_ID} { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center;
    background: rgba(0, 0, 0, 0.6); cursor: zoom-out; -moz-window-dragging: no-drag; }
#${LB_ID} * { -moz-window-dragging: no-drag; }
#${LB_ID}:focus { outline: none; }
#${LB_ID} .wv-ga-lb-frame { position: relative; display: flex; box-shadow: 0 4px 24px rgba(0, 0, 0, 0.5); }
#${LB_ID} browser.wv-ga-browser { flex: none; border: 0; }
#${LB_ID} .wv-ga-hit { cursor: zoom-out; border-radius: 0; }
`;

interface WvGaImg { uri: string; w: number; h: number; mime: string }

/** Each item's parsed abstract, by item id, while its abstract stays the same. */
const parseCache: Map<string, { html: string; r: WvGaParsed | null }> = new Map();
/** The pictures, by address (a load that failed on the way is not kept: the next render asks again). */
const imgStore: WvGaStore<WvGaImg> = new WvGaStore(KEEP_BYTES, KEEP_COUNT);
/** What this file uses of a window's items list, and of a section's hook. */
interface WvGaList { collectionTreeRows?: { id: string }[]; collectionTreeRow?: { id: string } | null; rowCount: number;
    getSelectedItems(asIDs: true): number[]; getRowIndexByID(id: number): number | false; getRow(i: number): { ref?: Zotero.Item } | null | undefined }
type WvGaWin = Window & { ZoteroPane?: { itemsView?: WvGaList | null } };
type WvGaStyled = Element & { style: CSSStyleDeclaration };
interface WvGaHook { body: HTMLElement; item: Zotero.Item | null; doc: Document }
/** The live plugin, as this file calls it back. */
interface WvGaLive { _wvDestroyed?: boolean; _wvGaAheadPlan(win: WvGaWin): void; _wvGaSecAsyncRender(h: WvGaHook): void; _wvGaShowFull(win: Window | null, src: string, alt: string, from: HTMLElement): Promise<void> }
const live = (): WvGaLive | null => wvLivePlugin() as unknown as WvGaLive | null;

/** What this file uses of the request under way. */
interface WvGaAsked extends EventTarget { readonly readyState: number; getResponseHeader(n: string): string | null; channel: { QueryInterface(i: unknown): { priority: number } } }
/** A picture on its way: `wanted` once a section shows its place (one fetched ahead may be aborted until then). */
interface WvGaLoading { p: Promise<WvGaImg | null>; wanted: boolean; aborted: boolean; abort: (() => void) | null; channel: { priority: number } | null }
const loading: Map<string, WvGaLoading> = new Map();
/** The last picture's height / width, and when a load last failed, by server. */
const hostRatio: Map<string, number> = new Map();
const hostFailed: Map<string, number> = new Map();
/** The addresses not to ask again, and until when. */
const refused: Map<string, number> = new Map();
function refuse(src: string, ms: number): void {
    refused.delete(src);
    refused.set(src, Date.now() + ms);
    if (refused.size > REFUSED_KEEP) refused.delete(refused.keys().next().value!);
}
/** A window's fetching ahead: the items to come, the one on its way, and the last selected row (the way the user goes). */
interface WvGaAheadSt { timer: unknown; plan: number[]; running: boolean; cur: { id: number; src: string } | null; row: number; list: string; dir: number; inView: boolean }
const aheadOf: WeakMap<Window, WvGaAheadSt> = new WeakMap();
/** A frame's browser (one for all the items it shows), and the picture in it. */
const boxBrowser: WeakMap<Element, Promise<XULBrowserElement | null>> = new WeakMap();
const boxImg: WeakMap<Element, WvGaImg> = new WeakMap();
/** A section body's draw in progress (a newer one makes it stale). */
const bodyGen: WeakMap<any, number> = new WeakMap();
/** Per section body: what tells when it is in view (_wvGaWatch). */
const bodySeen: WeakMap<HTMLElement, IntersectionObserver> = new WeakMap();
/** The element a full-size view gives the focus back to. */
const lbFrom: WeakMap<any, any> = new WeakMap();
/** Progress listeners waiting for a browser's first page: a web progress holds
 *  its listeners weakly. */
const waiting: Set<any> = new Set();

/** A picture whose header gave no size starts this high; Zotero's FeedAbstract
 *  actor then sets what it drew (Zotero 11). */
const UNSIZED_H = 150;

/** The height `img` takes at the width of `box` (its own width at most: never
 *  enlarged, as the page's `max-width: 100%` draws it); 0 when not known. The
 *  section sets it itself: Zotero's actor reports a height only for a browser
 *  whose first page it saw (on Zotero 10.0.8 never for this one, measured
 *  2026-11-22: 0 px tall, no resize message, where Zotero's own abstract
 *  browser got its 81 px). */
function fitHeight(box: any, img: WvGaImg): number {
    try {
        if (!(img.w > 0 && img.h > 0)) return 0;
        const w = box.getBoundingClientRect().width;
        if (!(w > 0)) return 0;
        return Math.max(1, Math.round(Math.min(img.w, w) * img.h / img.w));
    }
    catch (e) { return 0; }
}

const hostOf = (src: string): string => { try { return new URL(src).host; } catch (e) { return ""; } };

/** nsISupportsPriority of a request fetched ahead, and of one a section waits for. */
const PRIORITY_LOWEST = 20, PRIORITY_NORMAL = 0;

/** The browser and its frame take the picture's height at the frame's width. */
function fitBox(box: HTMLElement, b: WvGaStyled, img: WvGaImg): void {
    const h = fitHeight(box, img);
    box.style.minHeight = h ? h + "px" : "";
    if (b.style.height !== (h || UNSIZED_H) + "px") b.style.height = (h || UNSIZED_H) + "px";
}

/** The browser's height follows its frame's width (the pane resized). */
function fitOnResize(box: HTMLElement, b: WvGaStyled): void {
    try {
        const w = winOf(box);
        if (!w || !w.ResizeObserver) return;
        let lastW = -1;
        const ro = new w.ResizeObserver(() => {
            try {
                if (!b.isConnected) { ro.disconnect(); return; }
                const bw = box.getBoundingClientRect().width;
                if (bw === lastW) return;
                lastW = bw;
                const img = boxImg.get(box);
                if (img && fitHeight(box, img)) fitBox(box, b, img);
            } catch (e) {}
        });
        ro.observe(box);
    } catch (e) {}
}

/** Whether this Zotero draws its feed abstract out of process: Zotero 11
 *  (Firefox 153) makes the browser `remote="true"`, Zotero 10 `"false"` --
 *  "fx128: about:blank no longer displays content when loaded remotely"
 *  (abstractBox.js 10.0.8:264-266); a remote one stayed blank there (measured
 *  2026-11-22). Read from Zotero's own class (its fields are in its source),
 *  else from the platform. */
function zoteroFeedRemote(win: any): boolean {
    try {
        const C = win && win.customElements && win.customElements.get("abstract-box");
        const m = C ? /setAttribute\(\s*["']remote["']\s*,\s*["'](true|false)["']\s*\)/.exec(Function.prototype.toString.call(C)) : null;
        if (m) return m[1] === "true";
    } catch (e) {}
    try { return parseInt(String(Services.appinfo.platformVersion), 10) >= 153; }
    catch (e) { return false; }
}

const isNative = (fn: any): boolean => {
    try { return /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(fn)); }
    catch (e) { return true; }
};

class _FeedsGraphicalMixin {
    [k: string]: any;

    // ---- the abstract and its pictures ---------------------------------------------------

    /** The figures of a feed item's abstract and the abstract without them, its
     *  formulas kept (null: not a feed item, or no figure this section shows). */
    _wvGaParse(item: any, win?: any): WvGaParsed | null {
        try {
            if (!item || !item.isFeedItem) return null;
            const html = String(item.getField("abstractNote") || "");
            const key = String(item.id);
            const had = parseCache.get(key);
            if (had && had.html === html) return had.r;
            let base: string | null = null;
            try { const u = item.library && item.library.url; if (u) base = String(u); } catch (e) {}
            const w = win || Zotero.getMainWindow();
            const r = wvGaParse(html, base, w && w.DOMParser);
            parseCache.delete(key);
            parseCache.set(key, { html, r });
            while (parseCache.size > PARSE_CACHE) parseCache.delete(parseCache.keys().next().value as string);
            return r;
        }
        catch (e) { Zotero.debug("[Weavero] graphical abstract parse err: " + e); return null; }
    }

    /** The space Zotero's own abstract field keeps around its text in `box`, px: a feed abstract gets the same.
     *  The field is there for a feed item too, hidden. */
    _wvGaInset(box: Element): WvGaInset {
        try {
            const field = box.querySelector("editable-text .input");
            const cs = field && winOf(box).getComputedStyle(field);
            if (cs) {
                const side = (k: string) => parseFloat(cs.getPropertyValue("padding-" + k)) + parseFloat(cs.getPropertyValue("border-" + k + "-width"));
                const at: WvGaInset = [side("top"), side("right"), side("bottom"), side("left")];
                if (at.every((v) => isFinite(v) && v <= 20)) return at;
            }
        } catch (e) {}
        return [5, 5, 5, 5];
    }

    /** What Zotero's _renderFeedItem should take as `this` for the abstract-box
     *  `box`: a stand-in whose item answers the abstract without its figures and
     *  without the empty space around it; null when the box shows no feed item
     *  (Zotero then draws as it does). */
    _wvGaStandIn(box: any): any {
        if (!box || !this._wvFdOn()) return null;
        const item = box.item;
        if (!item || !item.isFeedItem) return null;
        const win = winOf(box);
        const r = this._wvGaParse(item, win);
        const stripped = wvGaFlush(r ? r.stripped : String(item.getField("abstractNote") || ""), this._wvGaInset(box), win && win.DOMParser);
        const itemView = new Proxy(item, {
            get(t: any, k: any) {
                if (k === "getField") {
                    return function (field: any, ...rest: any[]) {
                        return field === "abstractNote" ? stripped : t.getField(field, ...rest);
                    };
                }
                const v = Reflect.get(t, k, t);
                return typeof v === "function" ? v.bind(t) : v;
            },
            // Nothing is ever written to the item through the stand-in.
            set() { return true; },
            defineProperty() { return true; },
            deleteProperty() { return true; },
        });
        return new Proxy(box, {
            get(t: any, k: any) {
                if (k === "item") return itemView;
                const v = Reflect.get(t, k, t);
                // A DOM method checks its `this`: it runs on the element itself.
                return typeof v === "function" && isNative(v) ? v.bind(t) : v;
            },
            set(t: any, k: any, v: any) { return Reflect.set(t, k, v, t); },
        });
    }

    // ---- Zotero's Abstract section, per window -------------------------------------------

    /** The window's abstract-box class draws a feed abstract without the
     *  pictures this section shows (the wiring table's `feeds-graphical`). */
    _wvGaWire(win: any) {
        const P: any = this;
        try {
            if (!this._wvFdOn() || !win || win.closed) return;
            const CE = win.customElements;
            if (!CE) return;
            const C = CE.get("abstract-box");
            if (!C) {
                // Defined as the window builds its item pane.
                try {
                    CE.whenDefined("abstract-box").then(() => {
                        try { const lp: any = wvLivePlugin(); if (lp && !lp._wvDestroyed && !win.closed) lp._wvGaWire(win); } catch (e) {}
                    }, () => {});
                } catch (e) {}
                return;
            }
            const proto = C.prototype;
            if (!proto || typeof proto._renderFeedItem !== "function") return;
            const fresh = wvWrap(proto, "_renderFeedItem", LAYER, P._wvWireTag(), (orig: any) => function (this: any, ...args: any[]) {
                let view: any = null;
                try { const lp: any = wvLivePlugin(); view = lp ? lp._wvGaStandIn(this) : null; } catch (e) { view = null; }
                if (!view) return orig.apply(this, args);
                const real = this;
                const asIs = (e: any) => {
                    try { Zotero.debug("[Weavero] graphical abstract: Zotero's Abstract drawn as it is (" + e + ")"); } catch (e2) {}
                    return orig.apply(real, args);
                };
                let p: any;
                try { p = orig.apply(view, args); }
                catch (e) { return asIs(e); }
                return p && typeof p.then === "function" ? p.then(undefined, asIs) : p;
            });
            if (fresh) this._wvGaRedrawAbstracts(win);
        } catch (e) { Zotero.debug("[Weavero] graphical abstract wire err: " + e); }
    }

    /** Zotero's Abstract drawn again where it shows a feed item (the layer just
     *  came or went). */
    _wvGaRedrawAbstracts(win: any) {
        try {
            for (const box of Array.from(win.document.querySelectorAll("abstract-box")) as any[]) {
                try {
                    const item = box.item;
                    if (!item || !item.isFeedItem || typeof box._forceRenderAll !== "function") continue;
                    const p = box._forceRenderAll();
                    if (p && typeof p.catch === "function") p.catch(() => {});
                } catch (e) {}
            }
        } catch (e) {}
    }

    // ---- the section -----------------------------------------------------------------------

    _wvGaSecInit({ doc }: any) {
        try {
            (this as any)._wvBlEnsureFtl(doc.defaultView);
            wvInjectStyle(doc, SEC_STYLE_ID, SEC_CSS);
        } catch (e) {}
    }

    _wvGaSecDestroy({ body }: any) {
        try {
            bodyGen.delete(body);
            const ob = bodySeen.get(body);
            if (ob) { ob.disconnect(); bodySeen.delete(body); }
            wvPaneForget(body);
            const host = body && body.querySelector(":scope > .wv-ga-sec");
            if (host) host.textContent = "";
        } catch (e) {}
    }

    _wvGaSecItemChange({ item, doc, setEnabled }: any) {
        try { this._wvGaAhead(doc && doc.defaultView, item); } catch (e) {}
        try { setEnabled(!!(this._wvFdOn() && item && item.isFeedItem && this._wvGaParse(item, doc && doc.defaultView))); }
        catch (e) { try { setEnabled(false); } catch (e2) {} }
    }

    /** A body drawn for another item shows the new one's places at once: a
     *  picture never shows under the next item while that one loads. */
    _wvGaSecRender({ body, item }: WvGaHook) {
        try {
            if (!body) return;
            const host = body.querySelector<HTMLElement>(":scope > .wv-ga-sec") || wvHtmlEl(body.ownerDocument, "div", "wv-ga-sec", undefined, body) as HTMLElement;
            if (host.getAttribute("data-wv-ga-item") !== String(item ? item.id : "")) {
                bodyGen.set(body, (bodyGen.get(body) || 0) + 1);
                const st = aheadOf.get(winOf(body) as Window);
                if (st) st.inView = false;
                if (!this._wvGaFrames(host, item)) return;
            }
            else if (host.hasAttribute("data-wv-ga-sig")) return;
            this._wvGaWatch(body, host);
        } catch (e) {}
    }

    /** The section draws once in view, whether or not Zotero says so: Zotero can leave
     *  a section it has in view without its async part when two items follow each
     *  other closely (itemDetails.js: _handleIntersection returns while _isRendering),
     *  and calls it only after the sections above. Observed anew at each item: the
     *  observer then always tells where the section stands. */
    _wvGaWatch(body: HTMLElement, host: HTMLElement) {
        let ob = bodySeen.get(body);
        if (!ob) {
            const win = winOf(body) as (Window & { IntersectionObserver: typeof IntersectionObserver }) | null;
            if (!win) return;
            ob = new win.IntersectionObserver((entries) => {
                const last = entries[entries.length - 1];
                if (!last || !last.isIntersecting || !body.isConnected) return;
                const id = Number(host.getAttribute("data-wv-ga-item")), lp = live();
                const item = id && !host.hasAttribute("data-wv-ga-sig") ? Zotero.Items.get(id) as Zotero.Item | false : false;
                if (lp && item) lp._wvGaSecAsyncRender({ body, item, doc: body.ownerDocument });
            });
            bodySeen.set(body, ob);
        }
        ob.unobserve(host);
        ob.observe(host);
    }

    /** Zotero calls this for a section in view, and waits for it: it never does
     *  the waiting here (itemDetails.js _waitNoLongerThan). */
    _wvGaSecAsyncRender({ body, item, doc }: WvGaHook) {
        // Behind a closed pane no picture is loaded: once it is open, if the section is still this item's.
        if (wvPaneClosed(body)) {
            wvPaneOnceOpen(body, () => {
                const host = body.querySelector(":scope > .wv-ga-sec"), lp = live();
                if (lp && item && (!host || host.getAttribute("data-wv-ga-item") === String(item.id))) lp._wvGaSecAsyncRender({ body, item, doc });
            });
            return;
        }
        try {
            const st = aheadOf.get(doc.defaultView as Window);
            if (st) st.inView = true;
        } catch (e) {}
        this._wvGaSecBuild(body, doc, item).catch((e: unknown) => { Zotero.debug("[Weavero] graphical abstract section err: " + e); });
    }

    /** The section's frames for `item`, one per picture, each a place of the
     *  height its picture will take as far as that is known; the frames there
     *  are, with their browsers, serve again. null: no picture. */
    _wvGaFrames(host: HTMLElement, item: Zotero.Item | null): { pics: WvGaPic[]; boxes: HTMLElement[] } | null {
        const doc = host.ownerDocument;
        const r = item && item.isFeedItem && this._wvFdOn() ? this._wvGaParse(item, doc.defaultView) : null;
        host.removeAttribute("data-wv-ga-sig");
        if (!r || !item) {
            host.textContent = "";
            host.removeAttribute("data-wv-ga-item");
            return null;
        }
        host.setAttribute("data-wv-ga-item", String(item.id));
        while (host.children.length > r.pics.length) host.lastElementChild!.remove();
        const boxes = r.pics.map((pic, i) => {
            const box = (host.children[i] || wvHtmlEl(doc, "div", "wv-ga-pic", undefined, host)) as HTMLElement;
            for (const c of Array.from(box.children)) if (c.localName !== "browser") c.remove();
            const b = box.querySelector(":scope > browser[data-wv-ga-ready]");
            // Emptied while hidden: the picture before is not there when it shows again.
            if (b) void this._wvGaSetContent(b, "about:blank", "");
            boxImg.delete(box);
            box.setAttribute("data-wv-ga-src", pic.src);
            box.setAttribute("data-wv-ga-state", "loading");
            const known = imgStore.peek(pic.src) || (pic.w && pic.h ? { uri: "", mime: "", w: pic.w, h: pic.h } : null);
            const h = ((known && fitHeight(box, known)) || wvGaPlaceHeight(box.getBoundingClientRect().width, hostRatio.get(hostOf(pic.src)))) + "px";
            box.style.minHeight = h;
            // The browser kept, hidden, has the height of the picture before.
            if (b) (b as WvGaStyled).style.height = h;
            return box;
        });
        return { pics: r.pics, boxes };
    }

    /** Each picture of the item's abstract in a frame of its own: loaded, then
     *  drawn in a sandboxed browser; or a line saying it did not load. */
    async _wvGaSecBuild(body: HTMLElement, doc: Document, item: Zotero.Item | null) {
        const P = this;
        let host = body.querySelector<HTMLElement>(":scope > .wv-ga-sec");
        if (!host) host = wvHtmlEl(doc, "div", "wv-ga-sec", undefined, body) as HTMLElement;
        const r = item && item.isFeedItem && this._wvFdOn() ? this._wvGaParse(item, doc.defaultView) : null;
        const sig = r && item ? item.id + "|" + r.pics.map((p) => p.src).join(" ") : "";
        if (r && host.getAttribute("data-wv-ga-sig") === sig && host.firstChild) return;
        const gen = (bodyGen.get(body) || 0) + 1;
        bodyGen.set(body, gen);
        const f = this._wvGaFrames(host, item);
        if (!f) return;
        host.setAttribute("data-wv-ga-sig", sig);
        const current = () => (wvLivePlugin() as unknown) === P && !P._wvDestroyed && body.isConnected && bodyGen.get(body) === gen;
        let base = "about:blank";
        try { const lib = item && (item.library as unknown as { url?: string }); if (lib && lib.url) base = String(lib.url); } catch (e) {}
        await Promise.all(f.pics.map(async (pic: WvGaPic, i: number) => {
            const box = f.boxes[i];
            const img = await this._wvGaLoad(pic.src);
            if (!current()) return;
            if (!img) { this._wvGaFailed(doc, box); return; }
            if (img.w > 0 && img.h > 0) hostRatio.set(hostOf(pic.src), img.h / img.w);
            boxImg.set(box, img);
            // A browser that no longer draws (its process gone) is made anew, once.
            let ok = false;
            for (let k = 0; k < 2 && !ok; k++) {
                const b = await this._wvGaBoxBrowser(doc, box, k > 0);
                if (!current()) return;
                if (!b) break;
                fitBox(box, b, img);
                ok = await this._wvGaSetContent(b, base, this._wvGaHtml(img, pic.alt, null));
                if (!current()) return;
            }
            if (!ok) { this._wvGaFailed(doc, box); return; }
            box.setAttribute("data-wv-ga-state", "shown");
            const hit = this._wvGaHit(doc, box, "weavero-ga-open");
            const go = () => {
                try {
                    const lp = live();
                    if (lp) lp._wvGaShowFull(winOf(hit), pic.src, pic.alt, hit).catch(() => {});
                } catch (e) {}
            };
            hit.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) { e.preventDefault(); e.stopPropagation(); go(); } });
            hit.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); go(); } });
        }));
    }

    /** The browser of the frame `box`, made at its first picture and kept for
     *  the next items; `anew`: another in its place. */
    _wvGaBoxBrowser(doc: Document, box: HTMLElement, anew: boolean): Promise<XULBrowserElement | null> {
        const had = boxBrowser.get(box);
        if (had && !anew) return had;
        for (const c of Array.from(box.querySelectorAll(":scope > browser"))) c.remove();
        const p = this._wvGaBrowser(doc, box, { w: 0, h: UNSIZED_H }).then((b: XULBrowserElement | null) => {
            if (b) { b.setAttribute("data-wv-ga-ready", "true"); fitOnResize(box, b); }
            else if (boxBrowser.get(box) === p) boxBrowser.delete(box);
            return b;
        });
        boxBrowser.set(box, p);
        return p;
    }

    _wvGaFailed(doc: any, box: any) {
        try {
            box.textContent = "";
            boxBrowser.delete(box);
            box.style.minHeight = "";
            wvHtmlEl(doc, "div", "wv-ga-note", wvStr("weavero-ga-failed", null, null), box);
            box.setAttribute("data-wv-ga-state", "failed");
        } catch (e) {}
    }

    /** The transparent layer over a drawn picture that takes its click. */
    _wvGaHit(doc: any, parent: any, tipID: string): any {
        const hit = wvHtmlEl(doc, "div", "wv-ga-hit", undefined, parent);
        const tip = wvStr(tipID, null, "title");
        hit.setAttribute("role", "button");
        hit.setAttribute("tabindex", "0");
        hit.setAttribute("title", tip);
        hit.setAttribute("aria-label", tip);
        return hit;
    }

    // ---- loading and drawing a picture --------------------------------------------------

    /** The bytes at `url`, fetched anonymously (no cookie; chrome code sends no
     *  Referer), `l` its place among those on their way; null when there are more
     *  than MAX_BYTES, the rest left where it is. One fetched ahead ends at a
     *  redirect to an address the section would not load itself, as if aborted:
     *  the selection asks it again, as Zotero does. The suite stands in for
     *  it on the instance (test/feeds-graphical.spec.js). */
    async _wvGaFetch(url: string, l?: WvGaLoading): Promise<{ bytes: Uint8Array; type: string } | null> {
        let cancel: (() => void) | null = null, big = false;
        const check = (n: number) => { if (n > MAX_BYTES && !big && cancel) { big = true; cancel(); } };
        const asked = wvNetRequest("GET", url, {
            responseType: "arraybuffer", timeout: FETCH_MS, errorDelayMax: 0, anon: true, successCodes: [200],
            headers: { Accept: IMG_ACCEPT },
            notificationCallbacks: {
                asyncOnChannelRedirect: (from: nsIChannel, to: nsIChannel, _flags: number, cb: nsIAsyncVerifyRedirectCallback) => {
                    const { NS_OK, NS_BINDING_ABORTED } = Components.results;
                    const away = !!l && !l.wanted && !wvGaPictureURL(to.URI.spec, url);
                    if (away) { l.aborted = true; from.cancel(NS_BINDING_ABORTED); }
                    cb.onRedirectVerifyCallback(away ? NS_BINDING_ABORTED : NS_OK);
                },
            },
            requestObserver: (x: WvGaAsked) => {
                x.addEventListener("readystatechange", () => { if (x.readyState === 2) check(Number(x.getResponseHeader("Content-Length"))); });
                x.addEventListener("progress", (e) => check((e as ProgressEvent).loaded));
                if (!l || l.wanted) return;
                try { l.channel = x.channel.QueryInterface(Components.interfaces.nsISupportsPriority); l.channel.priority = PRIORITY_LOWEST; } catch (e) {}
            },
            cancellerReceiver: (c: () => void) => { cancel = c; if (l) l.abort = c; },
        }, "picture");
        let xhr;
        try { xhr = await asked; }
        catch (e) { if (big) return null; throw e; }
        const buf = xhr && xhr.response;
        if (!buf) return null;
        let type = "";
        try { type = String(xhr.getResponseHeader("Content-Type") || ""); } catch (e) {}
        return { bytes: new Uint8Array(buf), type };
    }

    /** The picture at `src` as a data: URI with its natural size, or null when
     *  it cannot be had: not an http(s) address, not fetched, too big, not a
     *  picture. Kept (imgStore), and so is a refusal (`refused`), but not a
     *  failure on the way. `ahead`: nobody waits for it
     *  yet, so it goes last and may be aborted. */
    _wvGaLoad(src: string, ahead = false): Promise<WvGaImg | null> {
        const had = imgStore.get(src);
        if (had) return Promise.resolve(had);
        if ((refused.get(src) || 0) > Date.now()) return Promise.resolve(null);
        const on = loading.get(src);
        if (on) {
            if (!ahead && !on.wanted) {
                on.wanted = true;
                try { if (on.channel) on.channel.priority = PRIORITY_NORMAL; } catch (e) {}
            }
            return on.p;
        }
        const l: WvGaLoading = { p: Promise.resolve(null), wanted: !ahead, aborted: false, abort: null, channel: null };
        const get = async (): Promise<WvGaImg | null> => {
            if (!wvGaPictureURL(src, src)) return null;   // where it may be was settled with the feed's address (wvGaParse)
            let got: { bytes: Uint8Array; type: string } | null = null;
            try { got = await this._wvGaFetch(src, l); }
            catch (e) {
                if (!l.aborted) hostFailed.set(hostOf(src), Date.now());
                const status = Number((e as { status?: number } | null)?.status);
                if (!l.aborted && status >= 400 && status < 500 && status !== 408 && status !== 429) refuse(src, REFUSED_MS);
                Zotero.debug("[Weavero] graphical abstract: not loaded (" + e + ")");
                return null;
            }
            const bytes = got && got.bytes;
            if (!got || !bytes || !bytes.length || bytes.length > MAX_BYTES) {
                Zotero.debug("[Weavero] graphical abstract: too big, or empty");
                refuse(src, Infinity);
                return null;
            }
            const s = wvGaSniff(bytes, got.type);
            if (!s) { Zotero.debug("[Weavero] graphical abstract: not a picture (" + got.type + ")"); refuse(src, Infinity); return null; }
            return { uri: wvGaDataURI(s.mime, bytes), w: s.w, h: s.h, mime: s.mime };
        };
        loading.set(src, l);
        l.p = get().then((v) => {
            // Switched off meanwhile (_wvGaForget): nothing is kept.
            if (loading.get(src) === l) {
                loading.delete(src);
                if (v) imgStore.set(src, v, v.uri.length);
            }
            return v;
        });
        return l.p;
    }

    // ---- fetched ahead --------------------------------------------------------------------

    /** The item pane of `win` turns to `item`: what is being fetched ahead goes on
     *  only for a row still near, and the next rows' turn comes once the selection
     *  rests. Any other item (a library's, a reader's) ends it. */
    _wvGaAhead(win: WvGaWin | null, item: Zotero.Item | null) {
        const iv = win && win.ZoteroPane && win.ZoteroPane.itemsView;
        if (!iv || typeof iv.getSelectedItems !== "function") return;
        const sel = iv.getSelectedItems(true);
        // Another pane of the window (a reader's) turned, not the list's.
        if (!item || !sel.includes(item.id)) return;
        let st = aheadOf.get(win);
        if (!st) {
            st = { timer: null, plan: [], running: false, cur: null, row: -1, list: "", dir: 1, inView: false };
            aheadOf.set(win, st);
        }
        wvClearTimeout(st.timer);
        st.timer = null;
        if (sel.length !== 1 || !item.isFeedItem || !this._wvFdOn()) { this._wvGaAheadStop(win); return; }
        const row = iv.getRowIndexByID(item.id), list = this._wvGaListOf(iv);
        if (list !== st.list) st.dir = 1;
        else if (row !== st.row && row !== false) st.dir = row < st.row ? -1 : 1;
        if (list !== st.list) this._wvGaAheadStop(win);
        st.list = list;
        st.row = row === false ? -1 : row;
        if (st.cur && !this._wvGaNear(iv, st, st.cur.id)) this._wvGaAheadStop(win);
        st.timer = wvTimeout(() => { try { const lp = live(); if (lp && !lp._wvDestroyed) lp._wvGaAheadPlan(win); } catch (e) {} }, AHEAD_REST_MS);
    }

    /** Which list an items view shows. */
    _wvGaListOf(iv: WvGaList): string {
        try { const r = (iv.collectionTreeRows && iv.collectionTreeRows[0]) || iv.collectionTreeRow; return r ? String(r.id) : ""; }
        catch (e) { return ""; }
    }

    /** Whether the item `id` is in the list `st` was made for, within reach of its selected row. */
    _wvGaNear(iv: WvGaList | null | undefined, st: WvGaAheadSt, id: number): boolean {
        try {
            if (!iv || st.row < 0 || this._wvGaListOf(iv) !== st.list) return false;
            const at = iv.getRowIndexByID(id);
            return at !== false && Math.abs(at - st.row) <= WV_GA_AHEAD_NEXT;
        }
        catch (e) { return false; }
    }

    /** The selection rested: the next rows' pictures, where the section is in view. */
    _wvGaAheadPlan(win: WvGaWin) {
        const st = aheadOf.get(win);
        if (!st || win.closed || !this._wvFdOn() || !st.inView || st.row < 0) return;
        const iv = win.ZoteroPane && win.ZoteroPane.itemsView;
        if (!iv || this._wvGaListOf(iv) !== st.list) return;
        st.plan = wvGaAheadRows(st.row, iv.rowCount, st.dir).map((i) => { const r = iv.getRow(i); return r && r.ref && r.ref.isFeedItem ? r.ref.id : 0; }).filter((id: number) => id);
        if (!st.running) this._wvGaAheadRun(win, st).catch(() => {});
    }

    /** The plan's pictures, one after the other, after the ones a section waits for. */
    async _wvGaAheadRun(win: WvGaWin, st: WvGaAheadSt) {
        const P = this;
        st.running = true;
        try {
            for (let id = st.plan.shift(); id !== undefined; id = st.plan.shift()) {
                const r = this._wvGaParse(Zotero.Items.get(id), win);
                for (const pic of r ? r.pics : []) {
                    await Promise.all(Array.from(loading.values()).filter((l) => l.wanted).map((l) => l.p));
                    if (win.closed || P._wvDestroyed || (wvLivePlugin() as unknown) !== P || !this._wvFdOn()) return;
                    if (!this._wvGaNear(win.ZoteroPane && win.ZoteroPane.itemsView, st, id)) break;
                    if (Services.io.offline || Date.now() - (hostFailed.get(hostOf(pic.src)) || 0) < AHEAD_HOST_OFF_MS) continue;
                    st.cur = { id, src: pic.src };
                    await this._wvGaLoad(pic.src, true);
                    st.cur = null;
                }
            }
        }
        finally { st.running = false; st.cur = null; }
    }

    /** Nothing more ahead in `win`; the one on its way aborted unless a section waits for it. */
    _wvGaAheadStop(win: Window) {
        const st = aheadOf.get(win);
        if (!st) return;
        wvClearTimeout(st.timer);
        st.timer = null;
        st.plan = [];
        const l = st.cur && loading.get(st.cur.src);
        if (!l || l.wanted) return;
        l.aborted = true;
        try { if (l.abort) l.abort(); } catch (e) {}
    }

    /** A new browser in `parent`, as Zotero makes its feed-abstract browser
     *  (abstractBox.js _ensureFeedAbstractBrowserExists, 10.0.8 and 11):
     *  remote as Zotero's (zoteroFeedRemote), every sandbox flag set before its
     *  first page, in the "feedAbstract" message-manager group, once that first
     *  page has loaded; sized first when `size` says so. null when it cannot be
     *  had. */
    async _wvGaBrowser(doc: any, parent: any, size?: { w: number; h: number }): Promise<any> {
        let b: any = null;
        try {
            b = doc.createXULElement("browser");
            b.setAttribute("type", "content");
            b.setAttribute("remote", zoteroFeedRemote(winOf(parent)) ? "true" : "false");
            b.setAttribute("maychangeremoteness", "true");
            b.setAttribute("messagemanagergroup", "feedAbstract");
            b.className = "wv-ga-browser";
            if (size && size.w) b.style.width = size.w + "px";
            if (size && size.h) b.style.height = size.h + "px";
            parent.appendChild(b);
            const bc = b.browsingContext;
            if (!bc) { b.remove(); return null; }
            bc.sandboxFlags |= SANDBOX_ALL_FLAGS;
            await this._wvGaFirstPage(b);
            return b.isConnected ? b : null;
        }
        catch (e) {
            Zotero.debug("[Weavero] graphical abstract browser err: " + e);
            try { if (b) b.remove(); } catch (e2) {}
            return null;
        }
    }

    /** The browser's first (empty) page has loaded: its FeedAbstract actor is up. */
    _wvGaFirstPage(b: any): Promise<void> {
        return new Promise((resolve) => {
            const Ci = Components.interfaces;
            let wp: any = null, done = false;
            const listener: any = {
                onStateChange(_p: any, _r: any, flags: number) {
                    if (flags & Ci.nsIWebProgressListener.STATE_STOP) finish();
                },
                QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
            };
            const finish = () => {
                if (done) return;
                done = true;
                waiting.delete(listener);
                try { if (wp) wp.removeProgressListener(listener); } catch (e) {}
                resolve();
            };
            try {
                wp = b.browsingContext.webProgress;
                waiting.add(listener);
                wp.addProgressListener(listener, Ci.nsIWebProgress.NOTIFY_STATE_ALL);
            }
            catch (e) { finish(); return; }
            wvTimeout(finish, BROWSER_WAIT_MS);
        });
    }

    /** Zotero's FeedAbstract actor draws `html` in `b` (setContent, as the
     *  Abstract section has it drawn). */
    async _wvGaSetContent(b: any, url: string, html: string): Promise<boolean> {
        try {
            const wg = b && b.browsingContext && b.browsingContext.currentWindowGlobal;
            if (!wg) return false;
            await wg.getActor("FeedAbstract").sendQuery("setContent", { url, html });
            return true;
        }
        catch (e) { Zotero.debug("[Weavero] graphical abstract: not drawn (" + e + ")"); return false; }
    }

    /** The page drawn in a browser: the picture alone, fitted to the browser's
     *  width (`size` null) or at `size`; `maxH` caps a picture of unknown size. */
    _wvGaHtml(img: WvGaImg, alt: string, size: [number, number] | null, maxH?: number): string {
        const css = size
            ? "html,body{margin:0;padding:0}img{display:block;width:" + size[0] + "px;height:" + size[1] + "px}"
            : "html,body{margin:0;padding:0}img{display:block;max-width:100%;height:auto;margin:0 auto"
                + (maxH ? ";max-height:" + Math.floor(maxH) + "px" : "") + "}";
        return "<style>" + css + "</style><img" + (img.w > 0 && img.h > 0 ? " width=\"" + img.w + "\" height=\"" + img.h + "\"" : "") + " src=\"" + wvGaAttr(img.uri) + "\" alt=\"" + wvGaAttr(alt || wvStr("weavero-ga-header")) + "\" referrerpolicy=\"no-referrer\">";
    }

    // ---- the full-size view -----------------------------------------------------------------

    /** The picture at `src` over the whole of `win`, at its natural size or
     *  fitted to the window; a click or Escape closes it. */
    async _wvGaShowFull(win: any, src: string, alt: string, from?: any) {
        const P: any = this;
        try {
            if (!win || win.closed) return;
            const img = await this._wvGaLoad(src);
            if (!img || win.closed || wvLivePlugin() !== P || P._wvDestroyed) return;
            // One view at a time: an earlier open still on its way is dropped.
            this._wvGaCloseFull(win);
            const doc = win.document;
            wvInjectStyle(doc, LB_STYLE_ID, LB_CSS);
            const lb = wvHtmlEl(doc, "div");
            lb.id = LB_ID;
            lb.setAttribute("role", "dialog");
            lb.setAttribute("aria-label", alt || wvStr("weavero-ga-header"));
            lb.setAttribute("tabindex", "-1");
            lb.setAttribute("title", wvStr("weavero-ga-close", null, "title"));
            lb.setAttribute("data-wv-ga-src", src);
            const frame = wvHtmlEl(doc, "div", "wv-ga-lb-frame", undefined, lb);
            const maxW = Math.max(64, win.innerWidth - 2 * WV_GA_LB_MARGIN);
            const maxH = Math.max(64, win.innerHeight - 2 * WV_GA_LB_MARGIN);
            const fit = wvGaFit(img.w, img.h, maxW, maxH);
            const close = (e: any) => {
                // The second click of a double-click on the picture lands on the
                // view it just opened: not a click to close it.
                if (e.type === "click" && e.detail > 1) return;
                try { e.preventDefault(); e.stopPropagation(); } catch (er) {}
                try { const lp: any = wvLivePlugin(); if (lp) lp._wvGaCloseFull(win); else lb.remove(); } catch (er) {}
            };
            lb.addEventListener("click", close);
            lb.addEventListener("keydown", (e: any) => { if (e.key === "Escape") close(e); });
            if (from) lbFrom.set(lb, from);
            doc.documentElement.appendChild(lb);
            try { lb.focus(); } catch (e) {}
            // Sized before its first page: the picture's own size, fitted, or the
            // whole room for a picture whose header gave none (Zotero 11's actor
            // then sets the height it drew).
            const b = await this._wvGaBrowser(doc, frame, fit[0] ? { w: fit[0], h: fit[1] } : { w: maxW, h: maxH });
            if (!b || !lb.isConnected) { try { if (b) b.remove(); } catch (e) {} return; }
            await this._wvGaSetContent(b, "about:blank", this._wvGaHtml(img, alt, fit[0] ? fit : null, maxH));
            if (!lb.isConnected) return;
            this._wvGaHit(doc, frame, "weavero-ga-close");
            try { lb.focus(); } catch (e) {}
        }
        catch (e) { Zotero.debug("[Weavero] graphical abstract full size err: " + e); }
    }

    _wvGaCloseFull(win: any) {
        try {
            const lb = win && !win.closed && win.document.getElementById(LB_ID);
            if (!lb) return;
            const from = lbFrom.get(lb);
            lbFrom.delete(lb);
            lb.remove();
            if (from && from.isConnected) { try { from.focus(); } catch (e) {} }
        } catch (e) {}
    }

    // ---- on, off ----------------------------------------------------------------------------

    /** On (feeds.ts _wvFdApply): every main window's Abstract wired, the
     *  section registered. A window opened later: the wiring table. */
    _wvGaApply() {
        const P: any = this;
        for (const w of wvMainWins()) this._wvGaWire(w);
        try { P._wvBlRegisterSectionFor(GA_SECTION); } catch (e) {}
    }

    /** Off (feeds.ts _wvFdStop; destroy() through it): the section, every
     *  window's Abstract given back and drawn again with its picture, the
     *  full-size views, the sheets, what was kept. */
    _wvGaStop() {
        const P: any = this;
        try { P._wvBlUnregisterSectionFor(GA_SECTION); } catch (e) {}
        for (const w of wvMainWins()) {
            try {
                const C = w.customElements && w.customElements.get("abstract-box");
                if (C && C.prototype && wvUnwrap(C.prototype, "_renderFeedItem", LAYER)) this._wvGaRedrawAbstracts(w);
            } catch (e) {}
            this._wvGaCloseFull(w);
            this._wvGaAheadStop(w);
        }
        // The section's sheet goes into whatever document renders it.
        try {
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                try { wvRemoveStyle(w.document, SEC_STYLE_ID); wvRemoveStyle(w.document, LB_STYLE_ID); } catch (e) {}
            }
        } catch (e) {}
        this._wvGaForget();
    }

    /** Forget the parsed abstracts and the pictures (off; the suite). */
    _wvGaForget() {
        parseCache.clear();
        imgStore.clear();
        loading.clear();
        hostRatio.clear();
        hostFailed.clear();
        refused.clear();
    }
}

const _gaDescriptors = Object.getOwnPropertyDescriptors(_FeedsGraphicalMixin.prototype);
delete (_gaDescriptors as any).constructor;
export const feedsGraphicalMethods = _gaDescriptors;
