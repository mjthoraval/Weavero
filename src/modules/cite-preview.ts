// Module: a picture of the place where the paper cites a reference (branch citeprev, MJT
// 2026-12-02, design B). Pointing at a place of the column beside a reference's card (its menu,
// refs.ts _wvRefsCardCites, plan row AC), at a page number of "Cited on p. 775, 780" (a menu
// without a card, _wvRefsMenuCites) or at a place under "Cited N times in the text" (the
// References section, _wvRefsSecCites) shows, beside the menu or the pane, that part of the page:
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
// pointer (mouseenter / mouseleave) and the visible focus. The house dwell (500 ms), one picture
// at a time, kept while its place is pointed at (a rich card, as the bookmarks' hover card),
// gone on leaving, on a press, a wheel or scroll, Escape (which then closes nothing else), and
// when its anchor goes. The anchor's own tooltip is set aside meanwhile, else both would show.
//
// From the library's pane with no reader open (`reader.wvLib`) there is no renderer: no picture,
// the place's own tooltip (the sentence) stays. Setting: the References section's.
//
// UPSTREAM CONSTRAINT -- private reader members: view._iframeWindow.PDFViewerApplication
// (pdfDocument.getPage / getPageData, pdfViewer._currentScale / maxCanvasPixels), view._pdfPages
// [i].chars (Zotero's page text), the view window's `theme`. Missing: no picture.

import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvHtmlEl, winOf } from "../lib/dom";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvCloneFor } from "../lib/xray";
import { wvCpBand, wvCpCrop, wvCpPlace, wvCpRot, wvCpScale, wvCpSegs, wvCpToView } from "../lib/cite-preview";
import { wvCiteRects } from "../lib/cite-box";
import type { WvCpBox, WvCpChar } from "../lib/cite-preview";
import type { WvRefCite } from "../lib/ref-cites";
import { WV_JUMP_MARK_COLOR, wvJumpMarkLook } from "./constants";

declare const Components: { utils: unknown };

/** The house dwell (ui.tooltip.delay_ms's default, as every tip Weavero draws). */
const DWELL_MS = 500;
/** While a picture is up, its anchor is looked at this often (a menu closed, a row rebuilt or
 *  scrolled away, another tab): an element removed under a resting pointer says nothing. */
const WATCH_MS = 250;
/** Pictures kept per reader. */
const CACHE_MAX = 6;
/** The picture's largest size (CSS px), as far as the window has room. */
const MAX_W = 640, MAX_H = 420;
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
@media (forced-colors) { #${HOST_ID} { outline: 1px solid CanvasText; } }
`;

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
interface CpReader { wvLib?: boolean }
interface CpMenu extends Element { state?: string }

/** A picture: the crop as a PNG, its size and the citation's centre in it (CSS px). */
interface CpPic { image: string; w: number; h: number; x: number; y: number }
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
    tag: string;
}

interface CpUtils { waiveXrays<T>(x: T): T; unwaiveXrays<T>(x: T): T }
const Cu = () => Components.utils as CpUtils;
const num = (v: unknown) => Number(v);
const errText = (e: unknown) => (e as Error | null)?.message ?? String(e as string);

/** The one place pointed at (and its picture), in any window. */
let cur: CpState | null = null;
/** The last pictures of each reader; a reader gone takes its own (and _wvCpForget drops them). */
const cache: WeakMap<object, Map<string, CpPic>> = new WeakMap();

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
    _wvCpView(reader: CpReader | null): CpView | null {
        try {
            if (!reader || reader.wvLib || !this._wvRefsSectionOn()) return null;
            const v = this._wvRefsViewOf(reader);
            const app = v && v._iframeWindow && Cu().waiveXrays(v._iframeWindow.PDFViewerApplication);
            return v && app && app.pdfDocument && app.pdfViewer ? v : null;
        } catch (e) { return null; }
    }

    /** `anchor` -- a page number of the menu `menu`, or a place of the section -- is pointed at:
     *  the place `index` of the entry's `cites`. Its picture after the dwell. */
    _wvCpEnter(anchor: Element, reader: CpReader, cites: WvRefCite[], index: number, menu: CpMenu | null, now?: boolean): void {
        try {
            if (cur && cur.anchor === anchor) return;
            this._wvCpLeave();
            const cite = cites[index];
            if (this._wvDestroyed || !cite || !this._wvCpView(reader)) return;
            // No box on its page, no picture (_wvCpPicture): the place's own tooltip stays.
            if (!Array.isArray(cite.rects) || !cite.rects.some((r) => r[0] === cite.page)) return;
            const st: CpState = { anchor, reader, cites, index, menu, timer: null, watch: null, task: null, tips: [], described: null, el: null, tag: this._wvWireTag() };
            // Gecko's own tooltip of the same element would come up with the picture: set aside
            // while it is pointed at (design 4.6), given back on leaving -- whichever attribute
            // the element carries (a menu entry's `tooltiptext`, a row's `title`).
            for (const name of ["tooltiptext", "title"]) {
                const tip = anchor.getAttribute(name);
                if (tip != null) { st.tips.push([name, tip]); anchor.removeAttribute(name); }
            }
            cur = st;
            // A visible keyboard focus shows it at once, as the Backlinks card does
            // (backlinks.ts _wvBlCardHover); the pointer after the house dwell.
            st.timer = wvTimeout(() => {
                const lp = wvLivePlugin();
                if (lp && cur === st) lp._wvCpShow(st);
            }, now ? 0 : DWELL_MS);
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
    }

    /** Is the place still there to point at? */
    _wvCpAlive(st: CpState): boolean {
        try {
            if (!st.anchor.isConnected || (st.menu && st.menu.state !== "open")) return false;
            return st.anchor.getClientRects().length > 0;
        } catch (e) { return false; }
    }

    async _wvCpShow(st: CpState): Promise<void> {
        let pic: CpPic | null = null;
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

    /** Put the picture beside its menu, or beside the pane of its row. */
    _wvCpDraw(st: CpState, doc: Document, img: HTMLImageElement, pic: CpPic): boolean {
        const win = winOf(st.anchor) as Window;
        const boxOf = (el: Element): WvCpBox => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
        const a = boxOf(st.anchor);
        const avoid: WvCpBox[] = [];
        if (st.menu) avoid.push(boxOf(st.menu));
        else {
            const pane = st.anchor.closest("item-details") || st.anchor.closest(".wv-refs-sec");
            if (pane) avoid.push(boxOf(pane));
            avoid.push(a);
        }
        const rtl = win.getComputedStyle(doc.documentElement).direction === "rtl";
        const view = [EDGE, EDGE, win.innerWidth - EDGE, win.innerHeight - EDGE];
        const at = wvCpPlace({ w: pic.w, h: pic.h }, avoid, [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2], view, rtl);
        if (!at) return false;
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
        // Cut where it does not fit: around the citation.
        const off = (p: number, room: number, size: number) => Math.round(Math.max(Math.min(0, room - size), Math.min(0, room / 2 - p)));
        img.style.left = off(pic.x, at.w, pic.w) + "px";
        img.style.top = off(pic.y, at.h, pic.h) + "px";
        img.style.width = pic.w + "px";
        img.style.height = pic.h + "px";
        el.appendChild(img);
        (doc.documentElement as Element).appendChild(el);
        st.el = el;
        // The page number (the row) is described by its picture while it shows: a screen
        // reader reads the picture's text (its `alt`) with it. Given back on leaving.
        if (st.described === null) st.described = st.anchor.getAttribute("aria-describedby") || "";
        st.anchor.setAttribute("aria-describedby", HOST_ID);
        return true;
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
        on(KEYS.wheel, "wheel", gone);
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
            st.watch = wvTimeout(look, WATCH_MS);
        };
        st.watch = wvTimeout(look, WATCH_MS);
    }

    /** The picture of the place, from the reader's last ones or rendered now. Null when the place
     *  has no box, the page cannot be read, or it was left meanwhile. */
    async _wvCpPicture(st: CpState): Promise<CpPic | null> {
        const cite = st.cites[st.index];
        const v = this._wvCpView(st.reader);
        if (!v || !v._iframeWindow) return noPic("no PDF view");
        const iwin = v._iframeWindow;
        const app = Cu().waiveXrays(iwin.PDFViewerApplication) as CpApp;
        const pdf = app.pdfDocument, viewer = app.pdfViewer;
        if (!pdf || !viewer) return noPic("no document");
        if (!cite.rects.some((r) => r[0] === cite.page)) return noPic("no box on its page");
        const dpr = num((winOf(st.anchor) as Window).devicePixelRatio) || 1;
        const zoom = num(viewer._currentScale);
        const theme = Cu().waiveXrays(iwin).theme;
        const look = theme ? [theme.background, theme.foreground, theme.invertImages].map(String).join(",") : "";
        // Each place's own key: the entry's other places on the page are in the picture's
        // rendering, and an entry's places do not change while its list is shown.
        const key = JSON.stringify([pdf.loadingTask ? String(pdf.loadingTask.docId) : "", cite.page, cite.rects, st.cites.length, dpr, zoom, look]);
        let mine = cache.get(st.reader);
        const had = mine && mine.get(key);
        if (mine && had) { mine.delete(key); mine.set(key, had); return had; }
        const page = Cu().waiveXrays(await pdf.getPage(cite.page + 1));
        if (cur !== st) return null;
        let data: CpPageData | null | undefined = Cu().waiveXrays(v)._pdfPages && Cu().waiveXrays(v)._pdfPages![cite.page];
        if (!(data && data.chars && data.chars.length) && typeof pdf.getPageData === "function") {
            try { data = Cu().waiveXrays(await pdf.getPageData(wvCloneFor({ pageIndex: cite.page }, iwin))); } catch (e) { data = null; }
            if (cur !== st) return null;
        }
        // The boxes the page's own text gives (lib/cite-box.ts: the stored ones can be off
        // along the line, plan row AD), the stored ones where the text does not say.
        const pageChars = data && data.chars ? data.chars : null;
        const onPage = (c: WvRefCite) => wvCiteRects(c.cite, c.rects, (p) => (p === cite.page ? pageChars : null))
            .filter((r) => r[0] === cite.page).map((r) => [r[1], r[2], r[3], r[4]]);
        const target = onPage(cite);
        if (!target.length) return noPic("no box of its text");
        // The entry's other places with a box on this page (a place going on from the page
        // before counts too).
        const others: number[][] = [];
        for (const c of st.cites) if (c !== cite && c.rects.some((r) => r[0] === cite.page)) others.push(...onPage(c));
        const vp1 = Cu().waiveXrays(page.getViewport(wvCloneFor({ scale: 1 }, iwin)));
        const t = [0, 1, 2, 3, 4, 5].map((i) => num(vp1.transform[i]));
        const W = num(vp1.width), H = num(vp1.height);
        if (!(W > 0) || !(H > 0) || !t.every(Number.isFinite)) return noPic("no page geometry");
        const segs = data && data.chars ? wvCpSegs(charsOf(data.chars, t)) : [];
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
            st.task = task;
            // Cancelled (left): pdf.js rejects, and nothing is drawn. A render that never ends
            // says so once: no picture came on Zotero 10 with no reason in the log (2026-12-02/03).
            const slow = wvTimeout(() => { if (cur === st) noPic("pdf.js is still rendering the page after 5 s"); }, 5000);
            try { await task.promise; }
            finally { wvClearTimeout(slow); }
            st.task = null;
            if (cur !== st || this._wvDestroyed) return null;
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
            mine = cache.get(st.reader);
            if (!mine) { mine = new Map(); cache.set(st.reader, mine); }
            mine.set(key, pic);
            while (mine.size > CACHE_MAX) mine.delete(mine.keys().next().value as string);
            return pic;
        }
        finally {
            st.task = null;
            // As renderPreviewPage: a zero-size canvas frees its memory now.
            for (const c of [full, part]) { try { c.width = 0; c.height = 0; } catch (e) {} }
        }
    }

    /** A reader's teardown (refs.ts _wvRefsReaderTeardown): its picture and its kept ones go. */
    _wvCpForget(reader: CpReader | null): void {
        try {
            if (!reader) return;
            if (cur && cur.reader === reader) this._wvCpLeave();
            cache.delete(reader);
        } catch (e) {}
    }

    /** destroy(): the picture, and the sheet of every window that showed one. */
    _wvCpDestroy(): void {
        this._wvCpLeave();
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
