// Module: the figures, tables and numbered equations the text names, in the PDF's page (branch figout).
//
// THE MARK beside each of them (MJT 2026-12-27 14:49, "I should also be able to see [the mentions] while looking at the figure, so that I can jump back to
// where I was before clicking on the figure hyperlink").
//
// - A click opens the places where the text names it, as the column beside a reference's card (refs.ts _wvRefsPlacesMenu):
//   "Mentions · N", the pages, the picture of the place pointed at, a click goes there.
// - WHERE ONE CAME FROM: a press on the words that name a figure (its link, or plain words) is remembered, that
//   place comes first to the eye in the list, and the figure's mark is ringed. The last press alone, for the session.
// THE WORDS that name one, "Fig. 11", in the colour of its kind (14:58, "The mentions to figures do not get identified in the
// text ... some color coding consistent across the feature"): figure, table, equation have one colour each on the tiles, on
// the outline's lines, on the marks and here. No underline (15:26, "I am not sure that the underline is useful").
//
// - The reader draws the letters in that colour itself, as it does its citations (reader page.js getTextColorRegions, pdf.js
//   TextColoring): its list of places gets these first, and the first that has a letter gives the colour (_wvOlvLetters).
// - Where it cannot (a scan, some fonts, a reader without it): a box of that colour over the words, blended so that the page
//   keeps its own (`lighten` takes the letters alone on a light page, `darken` on a dark one). It takes no press.
//
// - Pointed at, a mark says the pages that name it; the click lists the places (MJT 16:26, "Option 2").
// - Two switches in the reader's Appearance popup take all of it away, or the colours alone (reader-looks.ts).
//
// - The marks and the words live as the reference list's do (refs.ts _wvRefsMarksDrawIn): a layer beside the pages, one box per page,
//   in page units times pdf.js's `--scale-factor`, so that a zoom moves them by CSS alone.
// - Each page's own size and turn, from the document: pdf.js gives a page not loaded yet the FIRST page's (an A4 cover before
//   700-point pages put all the rest 142 points too low; MJT 2026-12-27 15:32, "Something wrong here").
// - From the structure data (preview-figure.ts _wvPrevFigObjs, one read for a document); without it, no mark. Reading Mode has the
//   same in a page of its own (outline-reading.ts); what is here stays meanwhile, out of sight.

import { wvDoMeant, wvDoSaid, wvDoWide } from "../lib/doc-mentions";
import type { WvDocObject, WvDocObjects, WvDoPlace } from "../lib/doc-objects";
import { wvHtmlEl, wvPlaceOnPages } from "../lib/dom";
import type { WvOpenWhere } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvOlvPlaces } from "../lib/olv-views";
import { wvRefCitesPages } from "../lib/ref-cites";
import type { WvRefCite } from "../lib/ref-cites";
import type { WvRefTextItem as RefsTextItem } from "../lib/ref-mark-lanes";
import { wvSdtReader } from "../lib/sdt";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvTimeout } from "../lib/timers";
import { wvCloneFor } from "../lib/xray";
import { WV_AMBER_LIGHT, WV_OBJ_EQUATION_ON_DARK, WV_OBJ_PAGE } from "./constants";
import type { OutlineLinksMixin } from "./outline-links";
import type { OutlineReadingMixin } from "./outline-reading";
import type { OlvReader } from "./outline-objects";
import type { OutlineRowsMixin } from "./outline-rows";
import type { PreviewFigureMixin } from "./preview-figure";
import type { ReaderLooksMixin } from "./reader-looks";
import type { RefsMarkLine } from "./refs";

const STYLE_ID = "wv-olv-marks-style", PRESS = "olvMarks:press", RESIZE = "olvMarks:resize";
/** Its width and the room between it and the words (PDF points). */
const SIZE = 9, GAP = 4;
/** Zotero's cite drawing (cites-list.ts CITE_ICON_PATH), the head of the list it opens. */
export const WV_OLV_MARK_ICON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5 4V2H4L4.5 0.5H3.5L3 2V4H5ZM0 2V4H2V2H1L1.5 0.5H0.5L0 2ZM14 9H2V8H14V9ZM14 6H2V7H14V6ZM9 10H2V11H9V10ZM13 12H11V14H12L11.5 15.5H12.5L13 14V12ZM16 12H14V14H15L14.5 15.5H15.5L16 14V12Z"/></svg>';
const KINDS = ["figure", "table", "equation"] as const;
/** The look of a mark, in the PDF's pages and in Reading Mode's. */
export const WV_OLV_MARK_CSS = `
${KINDS.map((k) => ":is(.wv-olv-mark,.wv-olv-says)[data-kind=" + k + "] { --wv-olv-ink: " + WV_OBJ_PAGE[k][0] + "; } :is([data-wv-olv-dark], :root[data-color-scheme=dark]:has(#sdt-content)) :is(.wv-olv-mark,.wv-olv-says)[data-kind=" + k + "] { --wv-olv-ink: " + WV_OBJ_PAGE[k][1] + "; }").join("\n")}
.wv-olv-mark { position: absolute; display: block; pointer-events: auto; cursor: pointer; box-sizing: border-box; color: var(--wv-olv-ink); opacity: .8; transform: translate(-50%, -50%); }
.wv-olv-mark:hover { opacity: 1; }
.wv-olv-mark[data-wv-came] { border-radius: 3px; outline: 1.5px solid transparent; outline-offset: 2px; animation: wv-olv-came 5s; }
@keyframes wv-olv-came { 0%, 85% { opacity: 1; outline-color: ${WV_AMBER_LIGHT}; } }
@media (forced-colors) { .wv-olv-mark { opacity: 1; } }
`;
const CSS = WV_OLV_MARK_CSS + `
.pdfViewer > .wv-olv-inks { position: absolute; inset: 0; pointer-events: none; z-index: 5; mix-blend-mode: lighten; }
.pdfViewer[data-wv-olv-dark] > .wv-olv-inks { mix-blend-mode: darken; }
.wv-olv-inks > .wv-olv-marks-page { position: absolute; width: 0; height: 0; }
.wv-olv-says { position: absolute; display: block; background: var(--wv-olv-ink); }
.wv-olv-says[hidden] { display: none; }
.pdfViewer > .wv-olv-marks { position: absolute; inset: 0; pointer-events: none; z-index: 999998; }
.wv-olv-marks > .wv-olv-marks-page { position: absolute; width: 0; height: 0; }
.wv-olv-mark { width: calc(${SIZE}px * var(--scale-factor, 1)); height: calc(${SIZE}px * var(--scale-factor, 1)); min-width: 10px; min-height: 10px; }
.wv-olv-mark svg { display: block; width: 100%; height: 100%; }
@media (forced-colors) { .wv-olv-inks { display: none; } }
`;

interface Viewport { scale: number; width: number; rotation?: number; convertToViewportPoint(x: number, y: number): ArrayLike<number>; convertToPdfPoint(x: number, y: number): ArrayLike<number> }
interface Region { rect: number[]; color: string }
interface Page { div: HTMLElement; viewport: Viewport; id: number; renderingState?: number; coloredTextRegions?: ArrayLike<Region>; renderedTextColorRegions?: ArrayLike<Region>; setTextColorRegions?(regions: Region[]): void }
interface PdfPage { rotate: number; getViewport(o: { scale: number; rotation: number }): Viewport }
type Regions = (page: Page) => Region[] | null;
interface View { _iframeWindow: ViewWin; _getPageTextColorRegions?: Regions }
/** `_wvOlvO` is seen on the element as the page's window has it, not on an event's target (an Xray): there, `data-wv-n`. */
interface MarkEl extends HTMLElement { _wvOlvO?: WvDocObject }
interface Layer extends HTMLElement { _wvOlvM?: { reader: OlvReader; objs: WvDocObjects; marked: WvDocObject[]; colors: boolean; boxes: Map<number, HTMLElement>; pages: ArrayLike<Page>; mo: MutationObserver | null; size?: ResizeObserver; soon: boolean; turn: number; plain: (() => void) | null } }
type ViewWin = Window & typeof globalThis & { theme?: { background?: string } | null; PDFViewerApplication?: { pdfViewer?: { _pages?: ArrayLike<Page>; pagesRotation?: number }; pdfDocument?: { getPage(n: number): Promise<PdfPage> } | null }; getPageTextColorRegions?: Regions };

/** Where the reader's user came from: the thing named by the words last pressed, and which of its mentions they are. */
const came: WeakMap<object, { o: WvDocObject; n: number }> = new WeakMap();

const all = (objs: WvDocObjects): WvDocObject[] => [...objs.figures, ...objs.tables, ...objs.equations].filter((o) => o.refs.length > 0);

/** The mention of one of `objs` (the document's order) that is meant at the point (`x`, `y`) of page `page`: the point is in its words, or a little around them. */
export function wvOlvMentionAt(objs: readonly WvDocObject[], page: number, x: number, y: number): { o: WvDocObject; n: number } | null {
    const hit = wvDoMeant(objs.flatMap((o) => o.refs.flatMap((m, n) => wvDoSaid(m).filter((boxes) => has(boxes, page, x, y)).map((boxes) => ({ o, n, size: wvDoWide(boxes) })))), (h) => h.size);
    return hit && { o: hit.o, n: hit.n };
}
const has = (boxes: readonly number[][], page: number, x: number, y: number): boolean => boxes.some((b) => b[0] === page && x >= b[1] - 2 && x <= b[3] + 2 && y >= b[2] - 2 && y <= b[4] + 2);
const mentionOf = (o: WvDocObject, page: number, x: number, y: number): number => o.refs.findIndex((m) => has(wvDoSaid(m).flat(), page, x, y));

/** Two tops as near as this (points) to where a link goes do not say which it means. */
const UNSURE = 6;
/** The one of `objs` that a link on the point (`x`, `y`) of page `page` goes to, `to` being its end. The words of a range or a list
 *  are those of several ("Figs. 2-4"): of those, the one whose picture or caption begins nearest to the link's end. Null when none
 *  is on that page, or when two are as near. */
export function wvOlvLinked(objs: readonly WvDocObject[], page: number, x: number, y: number, to: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>> }): WvDocObject | null {
    const p = Number(to.pageIndex), r = to.rects && to.rects[0], top = r ? Number(r[3]) : NaN;
    const on = objs.filter((o) => mentionOf(o, page, x, y) >= 0 && (o.page === p || (o.pic && o.pic.page === p)));
    if (on.length < 2) return on[0] || null;
    const far = (o: WvDocObject) => Math.min(o.page === p ? Math.abs(o.rect[3] - top) : Infinity, o.pic && o.pic.page === p ? Math.abs(o.pic.rect[3] - top) : Infinity);
    const [a, b] = on.map((o) => ({ o, d: far(o) })).sort((i, k) => i.d - k.d);
    return b.d - a.d > UNSURE ? a.o : null;
}

/** Is a page of this background ("#1e1e1e", none: white) a dark one? */
export function wvOlvDarkPage(background: string | null | undefined): boolean {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(background || "");
    return !!m && 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16) < 128;
}

/** Where a mark has its centre on a page `width` wide, as it is seen (from its top; a turned page as turned): before the first
 *  line of a caption whose box is `left`, `top`, `right`, `bottom` (an estimate: _wvOlvMarksOnLine has the letters); after
 *  the number of an equation. */
export function wvOlvMarkAt(kind: WvDocObject["kind"], [left, top, right, bottom]: readonly number[], width: number): [number, number] {
    const half = SIZE / 2;
    if (kind === "equation") return [Math.min(width - half - 1, right + GAP + half), (top + bottom) / 2];
    return [Math.max(half + 1, left - GAP - half), bottom - top <= 14 ? (top + bottom) / 2 : top + 6];
}

/** The line of an equation's number in its page's text: the lowest of what ends at the right of its box `rect` (the number, and
 *  maybe the equation's own last sign over it). Null without text there. */
export function wvOlvNumberLine(rect: readonly number[], text: readonly RefsTextItem[]): { base: number; size: number } | null {
    const end = (t: RefsTextItem) => t[3] ?? t[0], inside = text.filter((t) => t[0] >= rect[0] - 2 && end(t) <= rect[2] + 4 && t[1] >= rect[1] - 1 && t[1] <= rect[3] + 1 && t[2] > 0);
    const right = Math.max(...inside.map(end)), last = inside.filter((t) => end(t) > right - 15).sort((a, b) => a[1] - b[1])[0];
    return last ? { base: last[1], size: last[2] } : null;
}

/** The boxes of a mention's words ([page, x1, y1, x2, y2]), those that follow each other on a line as one. */
export function wvOlvJoined(boxes: readonly number[][]): number[][] {
    const out: number[][] = [];
    for (const b of boxes) {
        const a = out[out.length - 1], h = b[4] - b[2];
        if (a && a[0] === b[0] && Math.abs(a[2] - b[2]) < h / 2 && b[1] >= a[1] && b[1] - a[3] < h) out[out.length - 1] = [a[0], a[1], Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4])];
        else out.push(b.slice());
    }
    return out;
}

/** What a jump to `to` lights up on its page: the very words that name the object, for a mention (MJT 2026-12-27 15:54: "A link
 *  from the mentions highlights the whole line"); else its own box. */
export function wvOlvWords(to: WvDoPlace & { boxes?: readonly number[][] }): number[][] {
    const words = wvOlvJoined((to.boxes || []).filter((b) => b[0] === to.page)).map((b) => b.slice(1));
    return words.length ? words : [Array.from(to.rect)];
}

/** The places the reader colours on each page, for the words that name `objs`: a little over their boxes, a letter being in one
 *  by the middle of its foot. */
export function wvOlvRegions(objs: readonly WvDocObject[]): Map<number, Region[]> {
    const out = new Map<number, Region[]>();
    for (const o of objs) for (const boxes of o.refs.flatMap(wvDoSaid)) for (const [page, x1, y1, x2, y2] of wvOlvJoined(boxes)) out.set(page, [...(out.get(page) || []), { rect: [x1 - 0.5, y1 - 1, x2 + 0.5, y2 + 1], color: WV_OBJ_PAGE[o.kind][0] }]);
    return out;
}

/** Was the page drawn with the places of `list` among those it was given, `drawn`? Until then nobody can say which letters could not
 *  be coloured: the reader draws a page again beside the one in sight, whose own places (citations) say nothing of these. */
export function wvOlvDrawnWith(drawn: ArrayLike<{ rect: ArrayLike<number> }>, list: ReadonlyArray<{ rect: number[] }>): boolean {
    const had = new Set(Array.from(drawn, (g) => Array.from(g.rect).join()));
    return list.every((g) => had.has(g.rect.join()));
}

/** The colour the reader is given for `color` (a region's) on a page that is `dark`, or not. */
export function wvOlvGiven(color: string, dark: boolean): string {
    return dark && color === WV_OBJ_PAGE.equation[0] ? WV_OBJ_EQUATION_ON_DARK : color;
}

export class OutlineMarksMixin {
    // The plugin's methods this bundle calls (refs.ts, reader-panels.ts, outline-rows.ts, preview-figure.ts, open-where.ts).
    declare _wvDestroyed: boolean;
    declare _wvWireTag: () => string;
    declare _wvPref: (name: string) => unknown;
    declare _wvOutlineSdtStamp: (att: unknown) => Promise<string>;
    declare _wvReaderAtt: (reader: unknown) => { libraryID: number; itemKey: string; att: { id: number } } | null;
    declare _wvBmPageLabelFor: (att: unknown, pageIndex: number) => string;
    declare _wvOpenWhere: (e: unknown) => WvOpenWhere | null;
    declare _wvRefsViews: (reader: unknown) => View[];
    declare _wvRefsPlacesMenu: (reader: unknown, btn: Element, cites: WvRefCite[], words: { head: string; tip: string; came?: { index: number; tip: string } }, go: (index: number, e: Event) => void, closed: () => void, under?: number[]) => (() => void) | null;
    declare _wvRefsPageText: (app: unknown, pageIndex: number) => Promise<RefsTextItem[]>;
    declare _wvRefsMarkLine: (box: number[], text?: RefsTextItem[] | null) => RefsMarkLine | null;
    declare _wvPrevFigObjs: PreviewFigureMixin["_wvPrevFigObjs"];
    declare _wvOlvLinks: OutlineLinksMixin["_wvOlvLinks"];
    declare _wvOlvRm: OutlineReadingMixin["_wvOlvRm"];
    declare _wvOlvRmClear: OutlineReadingMixin["_wvOlvRmClear"];
    declare _wvOlvRmViews: OutlineReadingMixin["_wvOlvRmViews"];
    declare _wvOlvJump: OutlineRowsMixin["_wvOlvJump"];
    declare _wvOlvGoTo: (reader: OlvReader, o: WvDocObject, view: unknown) => void;
    declare _wvLooksLayers: ReaderLooksMixin["_wvLooksLayers"];
    declare _wvLooksColors: ReaderLooksMixin["_wvLooksColors"];

    /** Are they wanted: the Outline tab's own setting, and the switch of the Appearance box. */
    _wvOlvMarksOn(): boolean { return !!this._wvPref("readerOutlineTakeover") && this._wvLooksLayers(); }

    /** Has every PDF view of `reader` its marks? */
    _wvOlvMarksThere(reader: OlvReader): boolean {
        return this._wvRefsViews(reader).every((v) => !!v._iframeWindow.document.querySelector(".pdfViewer > .wv-olv-marks"));
    }

    /** Draws the marks in every PDF view of `reader`; those already there stay. */
    async _wvOlvMarks(reader: OlvReader, tries = 0): Promise<void> {
        try {
            if (!reader || (reader._type || "pdf") !== "pdf" || !reader._internalReader || this._wvDestroyed) return;
            if (!this._wvOlvMarksOn()) { this._wvOlvMarksClear(reader); return; }
            const objs = await this._wvPrevFigObjs(reader);
            if (this._wvDestroyed || !this._wvOlvMarksOn()) return;
            if (!objs) { this._wvOlvMarksClear(reader); return; }
            this._wvOlvRm(reader, objs).catch((e) => Zotero.logError(e as Error));
            const views = this._wvRefsViews(reader), drawn: boolean[] = [];
            this._wvOlvLinks(reader, objs);
            for (const v of views) drawn.push(await this._wvOlvMarksIn(reader, v, objs));
            if ((!views.length || drawn.includes(false)) && tries < 20) {
                wvTimeout(() => { const lp = wvLivePlugin() as OutlineMarksMixin | null; if (lp) lp._wvOlvMarks(reader, tries + 1).catch((e) => Zotero.logError(e as Error)); }, 500);
            }
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** The marks of a PDF that opens or has new views, where nothing else has read its structure data (References off: refs.ts
     *  _wvRefsFirstMarks): data that is not there, or older than a page just deleted, is asked for, once, and awaited. */
    async _wvOlvMarksFirst(reader: OlvReader): Promise<void> {
        try {
            await this._wvOlvMarks(reader);
            const a = this._wvOlvMarksOn() ? this._wvReaderAtt(reader) : null;
            if (!a || await this._wvOutlineSdtStamp(a.att)) return;
            if (await wvSdtReader(a.att.id, { isPriority: true }) && reader._internalReader) await this._wvOlvMarks(reader);
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** The pages that hold one of `objs` or a mention, each with its own size and turn, at the zoom 1. */
    async _wvOlvViewports(win: ViewWin, objs: readonly WvDocObject[], turn: number): Promise<Map<number, Viewport>> {
        const Cu = Components.utils, out = new Map<number, Viewport>(), app = win.PDFViewerApplication, pdf = app && app.pdfDocument;
        const want = new Set(objs.flatMap((o) => [o.page, ...o.refs.flatMap((m) => wvDoSaid(m).flat().map((b) => b[0]))]));
        for (const p of want) {
            const page = pdf && Cu.waiveXrays(await pdf.getPage(p + 1).catch(() => null)) as PdfPage | null;   // ignored: a page the file cannot give has no mark
            if (page) out.set(p, Cu.waiveXrays(page.getViewport(wvCloneFor({ scale: 1, rotation: (turn + Number(page.rotate)) % 360 }, win))));
        }
        return out;
    }

    /** False: the view has no page yet. */
    async _wvOlvMarksIn(reader: OlvReader, view: View, objs: WvDocObjects): Promise<boolean> {
        const win = view._iframeWindow, doc = win.document, viewer = doc.querySelector(".pdfViewer"), app = win.PDFViewerApplication, pages = app && app.pdfViewer && app.pdfViewer._pages;
        if (!viewer || !pages || !pages.length) return false;
        const tag = this._wvWireTag(), colors = this._wvLooksColors(), turn = Number(app.pdfViewer && app.pdfViewer.pagesRotation) || 0;
        const there = () => {
            const m = viewer.querySelector(":scope > .wv-olv-marks") as Layer | null, st = m && m._wvOlvM;
            if (!st || st.objs !== objs || st.pages !== pages || st.turn !== turn || st.colors !== colors || m.getAttribute("data-wv-tag") !== tag) return false;
            st.reader = reader;
            return true;
        };
        if (there()) return true;
        const vps = await this._wvOlvViewports(win, all(objs), turn);
        // A switch turned meanwhile: its own pass draws (reader-looks.ts).
        if (this._wvDestroyed || !viewer.isConnected || !this._wvOlvMarksOn() || colors !== this._wvLooksColors() || there()) return true;
        this._wvOlvMarksClearIn(doc);
        const marked = all(objs).filter((o) => pages[o.page] && vps.has(o.page));
        if (!marked.length) return true;
        wvInjectStyle(doc, STYLE_ID, CSS);
        const layer = wvHtmlEl(doc, "div", "wv-olv-marks") as Layer, inks = wvHtmlEl(doc, "div", "wv-olv-inks") as HTMLElement;
        const boxes = new Map<number, HTMLElement>(), inkBoxes = new Map<number, HTMLElement>();
        layer.setAttribute("data-wv-tag", tag);
        const boxOf = (of: Map<number, HTMLElement>, into: HTMLElement, page: number): HTMLElement => {
            const b = of.get(page) || wvHtmlEl(doc, "div", "wv-olv-marks-page", undefined, into) as HTMLElement;
            of.set(page, b);
            return b;
        };
        /** A box of the PDF's as the page is seen, at the zoom 1. */
        const seen = (vp: Viewport, x1: number, y1: number, x2: number, y2: number): number[] => {
            const p = vp.convertToViewportPoint(x1, y1), q = vp.convertToViewportPoint(x2, y2), s = vp.scale;
            return [Math.min(p[0], q[0]) / s, Math.min(p[1], q[1]) / s, Math.max(p[0], q[0]) / s, Math.max(p[1], q[1]) / s];
        };
        const px = (v: number) => "calc(" + v + "px * var(--scale-factor, 1))";
        // The words, where the reader does not colour the letters itself.
        const native = !!pages[0].setTextColorRegions && !!view._getPageTextColorRegions && !!win.getPageTextColorRegions, says = new Map<string, HTMLElement>();
        const say = (kind: WvDocObject["kind"], page: number, rect: number[]) => {
            const vp = pages[page] && vps.get(page);
            if (!vp) return;
            const [l, t, r, b] = seen(vp, rect[0], rect[1], rect[2], rect[3]), el = wvHtmlEl(doc, "span", "wv-olv-says", undefined, boxOf(inkBoxes, inks, page)) as HTMLElement;
            el.setAttribute("data-kind", kind);
            el.hidden = native;
            Object.assign(el.style, { left: px(l), top: px(t), width: px(r - l), height: px(b - t) });
            says.set(page + ":" + rect.join(), el);
        };
        const regions = wvOlvRegions(colors ? marked : []);
        for (const [page, list] of regions) for (const g of list) say(KINDS.find((k) => WV_OBJ_PAGE[k][0] === g.color) || "figure", page, g.rect);
        const waiting = new Map<number, Array<{ o: WvDocObject; m: HTMLElement }>>();
        marked.forEach((o, n) => {
            const b = boxOf(boxes, layer, o.page);
            const vp = vps.get(o.page) as Viewport, [x, y] = wvOlvMarkAt(o.kind, seen(vp, o.rect[0], o.rect[1], o.rect[2], o.rect[3]), vp.width / vp.scale);
            const m = wvHtmlEl(doc, "span", "wv-olv-mark", undefined, b) as MarkEl;
            m.innerHTML = WV_OLV_MARK_ICON;
            m.style.left = px(x);
            m.style.top = px(y);
            m.setAttribute("data-kind", o.kind);
            m.setAttribute("title", o.label + "\n" + wvStr("weavero-olv-mentions-head", { count: o.refs.length }));
            m.setAttribute("data-wv-n", String(n));
            m._wvOlvO = o;
            if (!((vp.rotation || 0) % 360)) {
                m.style.visibility = "hidden";
                waiting.set(o.page, [...(waiting.get(o.page) || []), { o, m }]);
            }
        });
        // A press on a mark is the mark's, never the page's (its selection, its tools): after the mark's own listeners.
        const markOf = (e: Event) => (e.target as Element).closest(".wv-olv-mark");
        for (const type of ["pointerdown", "mousedown"]) layer.addEventListener(type, (e) => { if (markOf(e)) { e.stopPropagation(); e.preventDefault(); } });
        layer.addEventListener("mouseover", (e) => {
            const m = markOf(e), lp = wvLivePlugin() as OutlineMarksMixin | null, now = layer._wvOlvM, o = m && now && now.marked[Number(m.getAttribute("data-wv-n"))];
            // No tooltip: it is set aside while the mark's menu is open (refs.ts refsTipAside).
            const win = now && (now.reader as { _window?: Window })._window, menu = win && win.document.getElementById("wv-refs-menu") as (Element & { state?: string }) | null;
            if (m && !m.hasAttribute("title") && menu && menu.state !== "closed") return;
            if (m && lp && now && o) m.setAttribute("title", lp._wvOlvMarkTip(now.reader, o));
        });
        layer.addEventListener("click", (e) => {
            const m = markOf(e), lp = wvLivePlugin() as OutlineMarksMixin | null, now = layer._wvOlvM, o = m && now && now.marked[Number(m.getAttribute("data-wv-n"))];
            if (!m || !lp || !now || !o || (e as MouseEvent).button !== 0) return;
            e.stopPropagation(); e.preventDefault();
            lp._wvOlvMarkOpen(now.reader, m, o, view);
        });
        const place = () => { wvPlaceOnPages(boxes, pages); wvPlaceOnPages(inkBoxes, pages); }, st: NonNullable<Layer["_wvOlvM"]> = { reader, objs, marked, colors, boxes, pages, mo: null, soon: false, turn, plain: null };
        layer._wvOlvM = st;
        const dark = () => viewer.toggleAttribute("data-wv-olv-dark", wvOlvDarkPage(win.theme && String(win.theme.background)));
        dark();
        viewer.append(inks, layer);
        place();
        this._wvOlvMarksCame(reader);
        if (native && colors) st.plain = this._wvOlvLetters(view, pages, regions, says);
        this._wvOlvMarksOnLine(layer, app, vps, waiting).catch((e) => Zotero.logError(e as Error));
        // The pages move with a zoom (their style), and with the view's width (its resize).
        st.mo = new win.MutationObserver(() => {
            if (!layer.isConnected) return;
            dark();
            if (st.soon) return;
            if (doc.hidden) { place(); return; }
            st.soon = true;
            win.requestAnimationFrame(() => {
                st.soon = false;
                if (!layer.isConnected) return;
                const lp = wvLivePlugin() as OutlineMarksMixin | null;
                if (lp && (Number(app.pdfViewer && app.pdfViewer.pagesRotation) || 0) !== st.turn) lp._wvOlvMarks(st.reader).catch((e) => Zotero.logError(e as Error));
                else place();
            });
        });
        // A page that gets its own size moves those after it: the viewer's height says so.
        st.size = new win.ResizeObserver(() => { if (layer.isConnected) place(); });
        st.size.observe(viewer);
        const style = wvCloneFor({ attributes: true, attributeFilter: ["style"] }, win);
        for (const el of [viewer, ...[...boxes.keys()].map((p) => pages[p].div)]) st.mo.observe(el, style);
        // The page's theme (pdf-view.js _updateColorScheme writes both on its root).
        st.mo.observe(doc.documentElement, wvCloneFor({ attributes: true, attributeFilter: ["style", "data-color-scheme"] }, win));
        wvListen(win, RESIZE, "resize", () => { place(); win.requestAnimationFrame(place); }, false, tag);
        wvListen(win, PRESS, "pointerdown", (e: PointerEvent) => {
            const lp = wvLivePlugin() as OutlineMarksMixin | null, now = layer._wvOlvM;
            if (lp && now && e.button === 0) lp._wvOlvPressed(now.reader, now.marked, pages, e);
        }, true, tag);
        return true;
    }

    /** The reader's own colouring of letters gets `regions` first: both places it asks, a page's draw (the PDF window's function)
     *  and its later passes (the view's). `says`: the box over each of them, shown once its page is drawn and the letters could not
     *  be coloured. Gives back what undoes it. */
    _wvOlvLetters(view: View, pages: ArrayLike<Page>, regions: Map<number, Region[]>, says: Map<string, HTMLElement>): () => void {
        const Cu = Components.utils, win = view._iframeWindow, ofView = view._getPageTextColorRegions as Regions, ofWin = win.getPageTextColorRegions as Regions;
        const look = (pg: Page, list: Region[]) => {
            const drawn = pg.renderedTextColorRegions;
            // The boxes came over the blue letters for a moment (MJT 2026-12-27 17:42, "first switches to another color before getting its
            // final color").
            if (pg.renderingState !== 3 || !drawn || !wvOlvDrawnWith(drawn, list)) return;
            const done = new Set<string>(), got = pg.coloredTextRegions || [];
            for (let i = 0; i < got.length; i++) done.add(Array.from(got[i].rect).join());
            for (const g of list) {
                const el = says.get((pg.id - 1) + ":" + g.rect.join());
                if (el) el.hidden = done.has(g.rect.join());
            }
        };
        const first = (was: Regions) => (page: Page): Region[] | null => {
            const pg = Cu.waiveXrays(page) as Page, theirs = Cu.waiveXrays(was.call(view, pg) as object) as Region[] | null, list = regions.get(pg.id - 1);
            if (!theirs || !list) return theirs;
            try {
                const dark = wvOlvDarkPage(win.theme && String(win.theme.background));
                for (let i = list.length - 1; i >= 0; i--) theirs.unshift(wvCloneFor({ rect: list[i].rect, color: wvOlvGiven(list[i].color, dark) }, win));
                look(pg, list);
            }
            catch (e) { Zotero.logError(e as Error); }
            return theirs;
        };
        const again = () => {
            for (const p of regions.keys()) {
                const pg = pages[p], now = pg && pg.setTextColorRegions && view._getPageTextColorRegions && view._getPageTextColorRegions(pg);
                if (now && pg.setTextColorRegions) pg.setTextColorRegions(now);
            }
        };
        view._getPageTextColorRegions = Cu.exportFunction(first(ofView), view) as Regions;
        win.getPageTextColorRegions = Cu.exportFunction(first(ofWin), win) as Regions;
        again();
        return () => {
            delete view._getPageTextColorRegions;   // the reader's own is its class's
            win.getPageTextColorRegions = ofWin;
            again();
        };
    }

    /** The marks, each at the middle of the letters of its caption's first line, or of its equation's number (MJT 15:43: that of
     *  (3.10) stood over it), as the reference list's (refs.ts _wvRefsMarkAnchor:
     *  a third of the type size over the baseline), page after page; each is shown once it has its place, so that none jumps.
     *  6 points under the box's top was a little low (MJT 2026-12-27 15:05, "Is it put slightly below on purpose?"). */
    async _wvOlvMarksOnLine(layer: HTMLElement, app: unknown, vps: Map<number, Viewport>, waiting: Map<number, Array<{ o: WvDocObject; m: HTMLElement }>>): Promise<void> {
        for (const [page, list] of waiting) {
            const text = await this._wvRefsPageText(app, page);
            if (this._wvDestroyed || !layer.isConnected) return;
            for (const { o, m } of list) {
                const line = o.kind === "equation" ? wvOlvNumberLine(o.rect, text) : this._wvRefsMarkLine([o.page, ...o.rect], text), vp = vps.get(page);
                if (line && vp) m.style.top = "calc(" + vp.convertToViewportPoint(0, line.base + 0.33 * line.size)[1] / vp.scale + "px * var(--scale-factor, 1))";
                m.style.visibility = "";
            }
        }
    }

    /** A press in the page: on the words that name a figure, that is where one comes from when looking at it. */
    _wvOlvPressed(reader: OlvReader, objs: WvDocObject[], pages: ArrayLike<Page>, e: PointerEvent): void {
        try {
            const div = (e.target as Element | null)?.closest?.(".page"), p = div ? Number(div.getAttribute("data-page-number")) - 1 : -1;
            if (!div || !pages[p]) return;
            const r = div.getBoundingClientRect(), at = pages[p].viewport.convertToPdfPoint(e.clientX - r.left - div.clientLeft, e.clientY - r.top - div.clientTop);
            const hit = wvOlvMentionAt(objs, p, Number(at[0]), Number(at[1]));
            if (hit) this._wvOlvFrom(reader, hit);
        }
        catch (er) { Zotero.logError(er as Error); }
    }

    /** What a click at `at` on a link of `view` that goes to `to` is to do instead, when the words there name a figure, a table or an
     *  equation on the page the link goes to: show it as its row in the outline does (refs.ts _wvRefsCiteClick); else null. */
    _wvOlvLinkTo(reader: OlvReader, view: View, at: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>> } | null, to: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>> }): (() => boolean) | null {
        const layer = view._iframeWindow && view._iframeWindow.document.querySelector(".wv-olv-marks") as Layer | null, now = layer && layer._wvOlvM, r = at && at.rects && at.rects[0];
        const o = now && at && r ? wvOlvLinked(now.marked, Number(at.pageIndex), Number(r[0]), Number(r[1]), to) : null;
        if (!o) return null;
        return () => { const lp = wvLivePlugin() as OutlineMarksMixin | null; if (lp) lp._wvOlvGoTo(reader, o, view); return !!lp; };
    }

    /** One comes from the words `hit`: the ring of what they name, again when they are the same. */
    _wvOlvFrom(reader: OlvReader, hit: { o: WvDocObject; n: number }): void {
        came.set(reader, { o: hit.o, n: hit.n });
        for (const doc of this._wvOlvDocs(reader)) for (const m of doc.querySelectorAll(".wv-olv-mark[data-wv-came]") as NodeListOf<HTMLElement>) { m.removeAttribute("data-wv-came"); m.getBoundingClientRect(); }
        this._wvOlvMarksCame(reader);
    }

    /** The pages that may hold marks: the PDF's, and Reading Mode's. */
    _wvOlvDocs(reader: OlvReader): Document[] {
        return [...this._wvRefsViews(reader), ...this._wvOlvRmViews(reader)].map((v) => v._iframeWindow && v._iframeWindow.document).filter((d): d is Document => !!d);
    }

    /** The ring of the mark one came to: for a moment, to find it (MJT 2026-12-27 16:06, "Why this one gets a surrounding box?");
     *  its list says for good which place one came from. */
    _wvOlvMarksCame(reader: OlvReader): void {
        const now = came.get(reader);
        for (const doc of this._wvOlvDocs(reader)) {
            for (const m of doc.querySelectorAll(".wv-olv-mark") as NodeListOf<MarkEl>) m.toggleAttribute("data-wv-came", !!now && m._wvOlvO === now.o);
        }
    }

    /** A mark's tooltip: what it stands by, how many places name it, their pages (the document's labels, known late). */
    _wvOlvMarkTip(reader: OlvReader, o: WvDocObject): string {
        const a = this._wvReaderAtt(reader);
        return o.label + "\n" + wvStr("weavero-olv-mentions-head", { count: o.refs.length }) + "\n" + wvStr("weavero-olv-pages", wvRefCitesPages(wvOlvPlaces(o.refs, (page) => this._wvBmPageLabelFor(a, page))));
    }

    /** The places where the text names what `m` stands by, under the whole of it. `view`: the half the mark is in. */
    _wvOlvMarkOpen(reader: OlvReader, m: Element, o: WvDocObject, view?: unknown): void {
        const a = this._wvReaderAtt(reader), from = came.get(reader);
        this._wvRefsPlacesMenu(reader, m, wvOlvPlaces(o.refs, (page) => this._wvBmPageLabelFor(a, page)),
            { head: wvStr("weavero-olv-mentions-head", { count: o.refs.length }), tip: wvStr("weavero-olv-mentions-tip"), came: from && from.o === o ? { index: from.n, tip: wvStr("weavero-olv-came") } : undefined },
            (i, e) => this._wvOlvJump(reader, o.refs[i], this._wvOpenWhere(e) || "here", undefined, view), () => {}, this._wvOlvRmViews(reader).some((v) => v === view) ? undefined : [o.page, ...o.rect]);
    }

    /** The marks go: the setting off, the plugin's end (refs.ts _wvRefsReaderTeardown). */
    _wvOlvMarksClear(reader: OlvReader): void {
        this._wvOlvLinks(reader, null);
        this._wvOlvRmClear(reader);
        for (const v of this._wvRefsViews(reader)) this._wvOlvMarksClearIn(v._iframeWindow.document);
    }

    _wvOlvMarksClearIn(doc: Document): void {
        const win = doc.defaultView;
        for (const layer of doc.querySelectorAll(".wv-olv-marks") as NodeListOf<Layer>) {
            const st = layer._wvOlvM;
            if (st && st.mo) st.mo.disconnect();
            if (st && st.size) st.size.disconnect();
            try { if (st && st.plain) st.plain(); }
            catch (e) { Zotero.logError(e as Error); }
            delete layer._wvOlvM;
            layer.remove();
        }
        for (const el of doc.querySelectorAll(".wv-olv-inks")) el.remove();
        for (const el of doc.querySelectorAll("[data-wv-olv-dark]")) el.removeAttribute("data-wv-olv-dark");
        if (win) for (const key of [PRESS, RESIZE]) wvUnlisten(win, key);
        wvRemoveStyle(doc, STYLE_ID);
    }
}

const _outlineMarksDescriptors = Object.getOwnPropertyDescriptors(OutlineMarksMixin.prototype);
delete (_outlineMarksDescriptors as { constructor?: unknown }).constructor;
export const outlineMarksMethods = _outlineMarksDescriptors;
