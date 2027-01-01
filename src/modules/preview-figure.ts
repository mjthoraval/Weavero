// Module: the figure (table) itself in the preview of a link to it (branch figout, MJT 2026-12-27 12:18, "It looks
// like you are able to extract the figure properly, so why still show a red dot in the in text citation popup of a
// figure?").
//
// Zotero's preview of an internal link is a picture of the destination PAGE, scrolled to the destination. A PDF's own
// link to a figure leads to a point (LaTeX: the caption's top, so half the figure is out of sight), which Zotero marks
// with a red dot (pdf-renderer.js renderPreviewPage). When the link's words name a figure or a table the structure
// data has (lib/doc-objects.ts), the picture is that one, whole, with its caption, and no mark: as large as Zotero's
// own preview at this zoom, less where the popup has not the room for all of it. The link's click stays what it was.
//
// AN EQUATION (MJT 2026-12-27 15:29, "Equation numbers behave like 'Fig. 4'") by the place of the link, which is one of its mentions
// (lib/doc-mentions.ts): "(2.3)" says too little by itself. Larger than the page, as in the outline: it is a line of small type.
//
// By the link's WORDS, not its destination, which can be an inch off or in another paragraph (preview-highlight.ts,
// WV-TEMP-134821); but not a figure far from where the PDF's own link leads: a book numbers its figures anew in each
// chapter. Nothing found, no structure data, no picture: null, and the preview goes on as without this module
// (preview-highlight.ts _wvPrevHlHold, which also holds the popup until the picture is there). Setting: that module's.

import { wvDoMeant, wvDoSaid, wvDoWide } from "../lib/doc-mentions";
import { wvDocObjectsSteps, wvDoLayoutSteps } from "../lib/doc-objects";
import type { WvDocObject, WvDocObjects, WvDoLayout, WvDoRect } from "../lib/doc-objects";
import { hull } from "../lib/doc-nodes";
import type { WvRefTextItem as RefsTextItem } from "../lib/ref-mark-lanes";
import { wvObjRefAt, wvObjSeriesBefore } from "../lib/ref-dest";
import { wvPlPlaceClear, wvPlRectFor, wvPlWords } from "../lib/preview-live";
import { wvStepsPaced } from "../lib/steps";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvNextTask, wvSleep } from "../lib/timers";
import { wvCloneFor } from "../lib/xray";
import { wvPlPlaceOf } from "./preview-live";
import type { OlvPdfView, OlvReader } from "./outline-objects";
import type { OlvBandJob, OutlinePicturesMixin } from "./outline-pictures";
import { openReader } from "./outline-sections";
import type { OutlineSectionsMixin } from "./outline-sections";

declare const Components: { utils: { waiveXrays<T>(x: T): T } };

/** Room left around the figure and its caption (PDF points); around an equation more (MJT 2026-12-27 16:01, "This is a bit
 *  tight"), but less of it is the page's, its neighbours being lines of text: the rest is blank. */
const PAD = 6, EQ_PAD = 1.5, EQ_AIR = 9;
/** The part of the view Zotero's popup may take (_view-popup.scss .preview-popup), its border aside. */
/** An equation's zoom at least (outline-pictures.ts HOVER_ZOOM). */
const EQ_ZOOM = 2.25;
const ARROW_ID = "wv-prevfig-arrow", CARD_ID = "wv-prevfig-card";
/** The half of a split reader that `pv` is, as the reader names it (reader-ui.js View): each has a popup of its own, and a sheet here. */
const halfOf = (reader: { _internalReader?: object | null }, pv: object): "primary" | "secondary" => {
    const second = reader._internalReader && (Components.utils.waiveXrays(reader._internalReader) as { _secondaryView?: object | null })._secondaryView;
    return second && bare(second) === bare(pv) ? "secondary" : "primary";
};
const arrowId = (half: "primary" | "secondary") => ARROW_ID + (half === "primary" ? "" : "-2");
/** The arrow of a card at its words, wherever they are over or under it (preview-live.ts wvPlPlaceOf says how far from its middle). */
const CARD_CSS = ".citation-popup:is([class*='bottom-center'], [class*='top-center'])::before, .citation-popup:is([class*='bottom-center'], [class*='top-center'])::after { left: calc(50% + var(--wv-prevlive-arrow, 0px)) !important; }";
/** The words of a card, by the array the reader was told of them, which says another place since. */
const told: WeakMap<object, number[]> = new WeakMap();
const WIDE = 0.8, HIGH = 0.6, BORDER = 4;
/** In a page's preview cut to its room, how far under its top the place it leads to is: Zotero's middle would leave half of it to what is before. */
export const WV_PF_NEAR = 48;

/** An equation has no `n`: its place says which. `part`: "a" of "Fig. 3a", which may have a caption of its own. */
export interface WvPfNamed { kind: "figure" | "table" | "equation"; n: string; series?: string; part?: string }
/** The marks: cite-zones.ts proved where the link leads; outline-links.ts made it, for what is named at its place. */
interface PfPopup { position?: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>>; nextPageRects?: ArrayLike<ArrayLike<number>> } | null; destinationPosition?: { pageIndex?: unknown } | null; source?: unknown; _wvCiteAdded?: unknown; _wvCzOnCaption?: unknown; _wvOlvLink?: unknown }
/** What stands in for Zotero's picture: `figure`, a part of the page, so nothing of the page can be placed on it. */
export interface WvPfPic { image: string; width: number; height: number; x: number; y: number; figure: true;
    /** The part of its page it shows, and what of it is drawn, the rest left blank (PDF points): what stands in it can be found again
     *  (preview-live.ts). */
    part: { page: number; rect: number[]; drawn: number[] } }

const LIST = "\\s*(?:,|and|&|[–—-])\\s*";
/** A list or a range in the link's own words: "Figs. 2–4", "Tables I and II" lead to the first. */
const FIRST_OF = new RegExp("^(\\D*\\d{1,3})(?:[a-z]|\\s?\\([^)]*\\))?" + LIST + "\\d.*$", "iu"), FIRST_ROMAN = new RegExp("^(.*?\\b[IVXL]{1,6})" + LIST + "[IVXL]{1,6}\\b.*$", "u");
const ROMAN = new RegExp("(?:^|[^\\p{L}])tab(?:le)?s?\\.?\\s*(?:[IVXL]{1,6}" + LIST + ")*([IVXL]{1,6})[\\])}.,;:]*$", "iu");
/** Numbered by chapter or appendix: "2.3", "A1", "A.1". */
const PARTED = /(?:^|[^\p{L}])(fig(?:ure)?s?|tab(?:le)?s?)\.?\s*([A-Z]{1,2}[.-]?\d{1,3}(?:\.\d{1,3})*|\d{1,3}(?:\.\d{1,3})+)(?:[a-z]|\s?\([a-z]\))?[\])}.,;:]*$/iu;

/** The part at the end of the words: "3a", "3 (a)". */
const PART = /\d(?:([a-z])|\s?\(([a-z])\))[\])}.,;:]*$/iu;

/** The figure or table a link names, from its own words (`inside`) and those before it on the page. */
export function wvPfNamed(before: string, inside: string): WvPfNamed | null {
    const part = (s: string) => { const m = PART.exec(s); return m ? { part: m[1] || m[2] } : {}; };
    const all = (before + inside).replace(/\s+/g, " ").trimEnd(), p = /\d/.test(inside) ? PARTED.exec(all) : null;
    if (p) {
        const s = wvObjSeriesBefore(all.slice(0, p.index + Math.max(0, p[0].search(/\p{L}/u)))), kind = /^fig/i.test(p[1]) ? "figure" : "table";
        return { kind, n: p[2], ...(s ? { series: s.series } : {}), ...part(all) };
    }
    const first = inside.replace(FIRST_OF, "$1"), plain = wvObjRefAt(before, first);
    if (plain) return { ...plain, ...part((before + first).trimEnd()) };
    if ( !/[IVXL]/.test(inside)) return null;
    const r = ROMAN.exec((before + inside.replace(FIRST_ROMAN, "$1")).replace(/\s+/g, " ").trimEnd());
    return r && { kind: "table", n: r[1] };
}

/** The figure (table) of `objs` a link's words name; of several with that number, the nearest to the page `to` it leads
 *  to. `near`: none more than a page away from there. That one without a picture: none, not another. */
export function wvPfFind(objs: WvDocObjects, named: WvPfNamed, to: number, near: boolean): WvDocObject | null {
    // "A.1" and "A1" are one number.
    const id = (s: string) => s.replace(/\s+/g, "").toUpperCase().replace(/^((?:S:|ED:)?[A-Z]{1,2})[.-](?=\d)/, "$1"), want = id((named.series ? named.series + ":" : "") + named.n);
    const away = (o: WvDocObject) => Math.min(Math.abs(o.page - to), o.pic ? Math.abs(o.pic.page - to) : Infinity);
    const of = (n: string) => (named.kind === "figure" ? objs.figures : objs.tables).filter((o) => id(o.num) === n && (!near || away(o) <= 1));
    const own = named.part ? of(want + named.part.toUpperCase()) : [], all = own.length ? own : of(want);
    const best = all.reduce<WvDocObject | null>((a, o) => (a && away(a) <= away(o) ? a : o), null);
    return best && best.pic ? best : null;
}

/** The equation of `objs` (or the one of `list`) that the text names at `rects` of page `page`; `to`: the page the link leads to, its own or next to it. */
export function wvPfEquationAt(objs: WvDocObjects, page: number, rects: ArrayLike<ArrayLike<number>>, to: number, list: readonly WvDocObject[] = objs.equations): WvDocObject | null {
    const over = (b: readonly number[], r: ArrayLike<number>) => Math.min(b[3], r[2]) - Math.max(b[1], r[0]) > 1 && Math.min(b[4], r[3]) - Math.max(b[2], r[1]) > (r[3] - r[1]) / 2;
    // "equations (2.1), (2.2)" are the words of both at their start: the one that ends where the link does.
    const last = rects[rects.length - 1], end = (boxes: readonly number[][]) => Math.min(...boxes.filter((b) => b[0] === page && Array.from(rects).some((r) => over(b, r))).map((b) => Math.abs(b[3] - last[2])));
    const at = list.filter((o) => Math.abs(o.page - to) <= 1).flatMap((o) => o.refs.flatMap(wvDoSaid).map((boxes) => ({ o, end: end(boxes), size: wvDoWide(boxes) }))).filter((x) => x.end < Infinity);
    const near = Math.min(...at.map((x) => x.end)), hit = wvDoMeant(at.filter((x) => x.end === near), (x) => x.size);
    return hit && hit.o;
}

/** The room over and under the part `all` of a page, `pad` at most: less where the page's `text` begins before, a header or a
 *  line of the paragraph, whose cut letters would show at the picture's edge (MJT 2026-12-27 15:44, "Why the top part is
 *  included in the preview?"). */
export function wvPfRoom(all: WvDoRect, pad: number, text: readonly RefsTextItem[]): [over: number, under: number] {
    let over = pad, under = pad;
    for (const [x, base, size, end] of text) {
        if ((end ?? x) < all[0] - PAD || x > all[2] + PAD) continue;
        // Its letters, from the foot of a "g" to the head of a "b".
        const foot = base - 0.27 * size, head = base + 0.85 * size, middle = base + 0.3 * size;
        if (middle > all[3]) over = Math.min(over, Math.max(0, foot - all[3]));
        else if (middle < all[1]) under = Math.min(under, Math.max(0, all[1] - head));
    }
    return [over, under];
}

/** How large it is shown, in CSS px per point: as Zotero's preview (`zoom`), made to fit in `room`, but never so small
 *  that a caption is hard to read: the popup scrolls then. */
export function wvPfZoom(w: number, h: number, zoom: number, room: [number, number]): number {
    return Math.max(Math.min(zoom, room[0] / w, room[1] / h), Math.min(1, room[0] / w));
}

/** The longest a figure is waited for before Zotero draws the page its link leads to. */
const FIRST_MS = 900;
/** How long the figures are looked for at a time (ms). */
const SLICE = 8;
/** A document of so many blocks at most is read at once, while its PDF still opens: that is over before its first page is drawn. A longer one
 *  waits for that page, which it would hold back. By its blocks, known before one is read, not by its pages: a page may hold few or many.
 *  Measured (opening374, 2026-12-31; 13 blocks a page, the Outline tab open, medians of 5, Zotero 11.0 / 10.0.11), at once against waiting:
 *  520 blocks have their tiles 632 / 295 ms earlier and their first page 52 / 182 ms later, which is where it was before any of them waited.
 *  Of 2,324 real papers 81 % have 600 at most, and only 65 have between 600 and 1,000. */
const AT_ONCE = 600;
/** What is known of a reader's document, for one state of its structure data: its objects, then where its text stands; `read`: the objects are
 *  there; `none`: the structure gave nothing; `failed`: it broke off, or was stopped, and who comes next reads again. */
export interface WvDocKnown { stamp: string; objs: Promise<WvDocObjects | null>; lay: Promise<WvDoLayout | null>; read?: boolean; none?: boolean; failed?: boolean }
const known: WeakMap<object, WvDocKnown> = new WeakMap();
/** Where each picture is (PDF points), once looked for; null: nothing is drawn there. */
const inks: WeakMap<WvDocObject, WvDoRect | null> = new WeakMap();

interface PfView { _iframeWindow?: Window | null; getClientRect?(rect: unknown, page: number): ArrayLike<number> }
/** Where the pointer was last, in each view: its page and the point on it (PDF points). */
const pointed: WeakMap<object, readonly [page: number, x: number, y: number]> = new WeakMap();
const bare = <T extends object>(x: T): T => (Components.utils as unknown as { unwaiveXrays(x: T): T }).unwaiveXrays(x);
/** Zotero asks what stands under the pointer, at each of its moves (author-card.ts). */
export function wvPfPointed(pv: object, at: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>> } | null | undefined): void {
    const r = at && at.rects && at.rects[0];
    if (r) pointed.set(bare(pv), [Number(at.pageIndex), Number(r[0]), Number(r[1])]);
}
/** The words `popup` is for, in its view's px: `words`, what it stands clear of; `on`, the line of them its arrow is at. */
function wordsOf(pv: PfView, position: PfPopup["position"], first: number[]): { words: number[]; on: number[] } {
    const page = Number(position?.pageIndex), of = (list: ArrayLike<ArrayLike<number>> | undefined, p: number) => Array.from(list || [], (r) => ({ p, r: Array.from(r, Number) }));
    const all = [...of(position?.rects, page), ...of(position?.nextPageRects, page + 1)], win = pv._iframeWindow;
    if (all.length < 2 || !win || !pv.getClientRect) return { words: first, on: first };
    const at = pointed.get(bare(pv)), i = Math.max(0, at ? all.findIndex(({ p, r }) => p === at[0] && at[1] >= r[0] - 1 && at[1] <= r[2] + 1 && at[2] >= r[1] - 1 && at[2] <= r[3] + 1) : 0);
    const lines = all.map(({ p, r }, k) => (k ? Array.from(Components.utils.waiveXrays((pv as Required<PfView>).getClientRect(wvCloneFor(r, win), p)), Number) : first));
    return { words: wvPlWords(lines, i), on: lines[i] };
}

export class PreviewFigureMixin {
    // The plugin's methods this bundle calls (outline-objects.ts, outline-pictures.ts, reader-panels.ts).
    declare _wvDestroyed: boolean;
    declare _wvReaderAtt: (reader: unknown) => { att: { id: number } } | null;
    declare _wvOutlineSdtStamp: (att: unknown) => Promise<string>;
    declare _wvOlvRead: (id: number, gone: () => boolean, wait?: (blocks: number) => Promise<void>) => Promise<unknown>;
    declare _wvRefsPageText: (app: unknown, pageIndex: number) => Promise<RefsTextItem[]>;
    declare _wvOlvApp: OutlinePicturesMixin["_wvOlvApp"];
    declare _wvOlvInk: OutlinePicturesMixin["_wvOlvInk"];
    declare _wvOlvSecsLater: OutlineSectionsMixin["_wvOlvSecsLater"];
    declare _wvOlvPageThere: OutlineSectionsMixin["_wvOlvPageThere"];
    declare _wvOlvBand: OutlinePicturesMixin["_wvOlvBand"];
    declare _wvPrevHlFigure: (pv: unknown, popup: object) => WvPfNamed | null;
    declare _wvPrevHlLastInfo: unknown;
    declare _wvPlTidy: (reader: never, view: never) => void;

    async _wvPrevFigObjs(reader: OlvReader): Promise<WvDocObjects | null> {
        const a = this._wvReaderAtt(reader), stamp = a && await this._wvOutlineSdtStamp(a.att);
        return a && stamp ? this._wvDocKnown(reader, a.att.id, stamp).objs : null;
    }

    /** ONE reading of the document of `reader`, for its page, its previews and its Outline tab: who asks first starts it, the others wait for the
     *  same. In slices: a book's figures take 140 to 255 ms (300 invented pages, in Node), which was one piece, and made twice, once for the page
     *  and once for the Outline tab (2026-12-31). A book's not before the reader has a page: with the Outline tab open it was read while
     *  the PDF loaded, and held its first page back (300 pages: 387 ms of it before page 1). It ends, with nothing, when the reader closes. `id`: the attachment's; `stamp`: the state of its
     *  structure data; `again`: a reading that gave nothing is made anew. */
    _wvDocKnown(reader: OlvReader, id: number, stamp: string, again = false): WvDocKnown {
        const had = known.get(reader);
        if (had && had.stamp === stamp && !had.failed && !(again && had.none)) return had;
        // By its number, as the sections (outline-sections.ts): a closed reader is not held by what is read for it.
        // Once stopped it stays so, and says it: should its reader be there again, the document is read again for who asks. A guard: Zotero's
        // reader.js sets `_internalReader` once and never empties it (10.0 and main, 16 December 2026).
        const mine = { stamp } as WvDocKnown, nr = String((reader as { _instanceID?: string })._instanceID || "");
        const gone = () => { if (this._wvDestroyed || (nr && !openReader(nr))) mine.failed = true; return !!mine.failed; };
        const rest = async () => { await wvNextTask(); return !gone(); };
        const page = this._wvOlvPageThere(nr, gone);
        page.catch(() => {});   // ignored: who waits for it has the error
        const text = this._wvOlvRead(id, gone, async (blocks) => { if (!(blocks <= AT_ONCE)) await page; });
        mine.objs = text.then(async (s) => {
            const got = s && !gone() ? (await wvStepsPaced(wvDocObjectsSteps(s), SLICE, rest)) || null : null;
            if (got) mine.read = true; else if (!mine.failed) mine.none = true;
            return got;
        });
        // After the objects: the page waits for them alone.
        mine.lay = mine.objs.then(async (o) => { const s = o && await text; return s ? (await wvStepsPaced(wvDoLayoutSteps(s), SLICE, rest)) || null : null; });
        known.set(reader, mine);
        this._wvOlvSecsLater(reader, mine, text, page);   // never kept with `mine`: a book's is large
        mine.objs.catch(() => { mine.failed = true; });   // ignored: who waits for it logs it (_wvPrevFig, _wvOlvLoad)
        mine.lay.catch(() => {});   // ignored: the Outline tab, which alone waits for it, logs it; the page's objects stay good
        return mine;
    }

    /** Nothing of this module stays in the reader's page: another preview comes (reader.ts), the plugin ends (refs.ts _wvRefsReaderTeardown). */
    _wvPrevFigGone(reader: { _iframeWindow?: Window | null; _internalReader?: object | null }, pv?: object): void {
        if (reader._iframeWindow) for (const id of pv ? [arrowId(halfOf(reader, pv))] : [ARROW_ID, arrowId("secondary"), CARD_ID]) wvRemoveStyle(reader._iframeWindow.document, id);
    }

    /** The reader's own card `pop`, dressed (refs.ts _wvRefsDecorate), stands clear of its words and of the pointer too: Zotero's rule puts one
     *  with no room at its middle beside them, then back into a narrow view, over them. Zotero places it again a moment later, with the words
     *  its popup has: they say the same place from now on. False: it is not placed. */
    _wvPrevFigCard(reader: { _iframeWindow?: Window | null; _internalReader?: object | null }, pop: HTMLElement): boolean {
        try {
            const Cu = Components.utils, ir = reader._internalReader ? Cu.waiveXrays(reader._internalReader) as { _state?: { [k: string]: PfPopup & { type?: unknown; rect?: number[] } | null }; _primaryView?: PfView | null; _secondaryView?: PfView | null } : null, parent = pop.parentElement;
            const half = pop.closest(".secondary-view") ? "secondary" : "primary", pv = ir && (half === "secondary" ? ir._secondaryView : ir._primaryView), p = ir && ir._state && ir._state[half + "ViewOverlayPopup"];
            if (!pv || !p || !p.rect || p.type !== "citation" || !parent) return false;
            const key = bare(p.rect), first = told.get(key) || Array.from(p.rect, Number);
            if (first.length < 4 || !first.every(Number.isFinite)) return false;
            const { words, on } = wordsOf(pv, p.position, first), vb = parent.getBoundingClientRect(), at = wvPlPlaceOf(pop, words, vb.width, vb.height, on);
            wvInjectStyle(pop.ownerDocument, CARD_ID, CARD_CSS);
            pop.style.transform = "translate(" + at.left + "px, " + at.top + "px)";
            for (const s of ["top", "bottom", "left", "right"]) pop.classList.toggle("page-popup-" + s + "-center", s === at.side);
            told.set(key, first);
            wvPlRectFor(at, words, vb.width, vb.height).forEach((n, i) => { (p.rect as number[])[i] = n; });
            return true;
        }
        catch (e) { Zotero.logError(e as Error); return false; }
    }

    /** The preview `popup`, about to be shown, Zotero's own picture or not, stands clear of the words it is for, so of the pointer (MJT
     *  2026-12-27 16:05, "Why does the preview come on top of the equation text?"; 2026-12-30 22:19). Zotero (view-popup.js) puts one with
     *  no room over nor under them beside them, then back into the view: over the words. Its place and its size are settled before it is
     *  there (lib/preview-live.ts, one rule with the popups over a preview); Zotero is told of the words where its own rule gives that place. */
    _wvPrevFigPlace(reader: { _iframeWindow?: Window | null; _internalReader?: object | null }, pv: PfView, popup: unknown): void {
        try {
            const Cu = Components.utils, p = Cu.waiveXrays(popup) as PfPopup & { _wvFigure?: unknown; _wvPlSecond?: unknown; _wvPlY?: number; rect?: ArrayLike<number>; width?: number; height?: number; x?: number; y?: number }, rwin = reader._iframeWindow, doc = rwin && rwin.document, win = pv._iframeWindow;
            if (!rwin || !doc || !win || p._wvPlSecond) return;   // the arrow is the first popup's
            const W = win.innerWidth, H = win.innerHeight, iw = Number(p.width), ih = Number(p.height), half = halfOf(reader, pv), id = arrowId(half), mine = "." + half + "-view .preview-popup:not(.wv-prevlive-second)";
            if (!p.rect || !(iw > 0) || !(ih > 0)) { wvRemoveStyle(doc, id); return; }
            const { words, on } = wordsOf(pv, p.position, Array.from(p.rect, Number));
            const place = (w: number, h: number, shrink: boolean) => wvPlPlaceClear(words, w, h, W, H, shrink, [], null, on);
            const w = Math.min(iw + BORDER, W * WIDE), h = Math.min(ih + BORDER, H * HIGH), figure = !!p._wvFigure;
            let at = place(w, h, figure);
            // The reader keeps the popup's box from one link to the next, and its scroll with it.
            const kept = figure ? doc.querySelector(mine + " .inner") : null;
            if (kept) { kept.scrollTop = 0; kept.scrollLeft = 0; }
            const cut = at.w < w - 1 || at.h < h - 1;
            if (cut && figure) {
                const k = Math.max(0.5, Math.min(1, (at.w - BORDER) / iw, (at.h - BORDER) / ih));
                p.width = Math.floor(iw * k); p.height = Math.floor(ih * k); p.x = Number(p.x) * k;
                at = place(Math.min(p.width + BORDER, at.w), Math.min(p.height + BORDER, at.h), false);
            }
            else if (cut) {
                // The reader puts `y` in the middle; the true one is for what is laid on the picture (reader.ts _wvPreviewInjectZones).
                const y = Number(p.y), room = at.h - BORDER, top = y - Math.min(WV_PF_NEAR, room / 4);
                p._wvPlY = y;
                p.y = top + room / 2;
                // It keeps its box from one link to the next, and its scroll where there is none to do.
                const box = top <= 0 ? doc.querySelector(mine + " .inner") : null;
                if (box) box.scrollTop = 0;
            }
            p.rect = wvCloneFor(wvPlRectFor(at, words, W, H), rwin);
            wvInjectStyle(doc, id, mine + ":is([class*='bottom-center'], [class*='top-center'])::before, " + mine + ":is([class*='bottom-center'], [class*='top-center'])::after { left: calc(50% + " + Math.round(at.arrow) + "px) !important; }"
                + (cut ? "\n" + mine + " { box-sizing: border-box; max-width: " + Math.floor(at.w) + "px; max-height: " + Math.floor(at.h) + "px; }" : ""));
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** The figure the words of the link `popup` name, before Zotero draws the page it leads to: that picture was thrown away, and the figure
     *  came after it (MJT 2026-12-30 22:15, "a time delay when switching from the reference popup to the Figure popup"). What it adds to the
     *  popup, an object of the reader's `win`. Null: none, or no more `wanted`; undefined: not asked. A function: not yet, Zotero draws; called once
     *  Zotero's picture is there, it gives the figure if it is, too. */
    async _wvPrevFigFirst(reader: OlvReader, pv: OlvPdfView, popup: object, win: Window, wanted: () => boolean): Promise<object | null | undefined | (() => object | null)> {
        const named = this._wvPrevHlFigure(pv, popup), had = known.get(reader);
        // "[12]" is an equation's number maybe: asked where the answer is at hand.
        if (!named || (named.kind === "equation" && !(had && had.read))) return undefined;
        let over = false;
        // One that comes to nothing has made its page known (preview-live.ts).
        const late = () => { try { if (over) this._wvPlTidy(reader as never, pv as never); } catch (e) { Zotero.logError(e as Error); } };
        const job = this._wvPrevFig(reader, pv, popup, named);
        job.then(late, late);
        let done = false, got: WvPfPic | null = null;
        await Promise.race([job.then((x) => { done = true; got = x; }), wvSleep(FIRST_MS)]);
        const give = (): object | null => {
            const pic = got as WvPfPic | null;
            if (pic && !this._wvDestroyed && wanted()) {
                this._wvPrevHlLastInfo = { how: "figure" };
                return Components.utils.waiveXrays(wvCloneFor({ image: pic.image, width: pic.width, height: pic.height, x: pic.x, y: pic.y, _wvFigure: true, _wvPlPart: pic.part }, win));
            }
            over = true;
            if (pic) late();
            return null;
        };
        return done || !wanted() ? give() : give;
    }

    /** The picture of what `named` says, for the preview `popup` of the view `pv`; null: Zotero's stays. */
    async _wvPrevFig(reader: OlvReader, pv: OlvPdfView, popup: PfPopup, named: WvPfNamed): Promise<WvPfPic | null> {
        try {
            const objs = await this._wvPrevFigObjs(reader), dest = popup.destinationPosition;
            const at = popup.position, own = !!popup._wvOlvLink;
            // The words of a range say its first, whatever the link: one of outline-links.ts knows its own.
            const o = objs && dest && (own || named.kind === "equation" ? at && at.rects && at.rects.length ? wvPfEquationAt(objs, Number(at.pageIndex), at.rects, Number(dest.pageIndex), own ? [...objs.figures, ...objs.tables, ...objs.equations] : undefined) : null : wvPfFind(objs, named, Number(dest.pageIndex), popup.source !== "matched" || !!popup._wvCiteAdded || !!popup._wvCzOnCaption)), iwin = pv._iframeWindow;
            return o && iwin && !this._wvDestroyed ? await this._wvPrevFigDraw(pv, o, iwin) : null;
        }
        catch (e) { Zotero.logError(e as Error); return null; }
    }

    /** The picture of `o`, whole, with its caption, drawn from the PDF view `pv` for a popup over the page `room` (the view's own, or
     *  Reading Mode's: outline-reading.ts). */
    async _wvPrevFigDraw(pv: OlvPdfView, o: WvDocObject, room: Window): Promise<WvPfPic | null> {
        try {
            const iwin = pv._iframeWindow, app = iwin && this._wvOlvApp(pv);
            if (!o.pic || !app || !iwin || this._wvDestroyed) return null;
            const job: OlvBandJob = { task: null }, live = () => !this._wvDestroyed;
            let ink = inks.get(o);
            if (ink === undefined) { ink = await this._wvOlvInk(pv, o.pic, job, live); if (live()) inks.set(o, ink); }
            if (!ink || !live()) return null;
            const all = o.page === o.pic.page ? hull(ink, o.rect) : ink;
            const eq = o.kind === "equation", [over, under] = wvPfRoom(all, eq ? EQ_PAD : PAD, await this._wvRefsPageText(app, o.pic.page));
            const rect: WvDoRect = [all[0] - PAD, all[1] - under, all[2] + PAD, all[3] + over];
            const air = eq ? EQ_AIR : PAD, roomy: WvDoRect = [all[0] - air, all[1] - air, all[2] + air, all[3] + air];
            // As it is seen: a page on its side has its width along the other edge.
            const page = Components.utils.waiveXrays(await (app.pdfDocument as { getPage(n: number): Promise<{ rotate?: number }> }).getPage(o.pic.page + 1));
            if (!live()) return null;
            const a = roomy[2] - roomy[0], b = roomy[3] - roomy[1], [w, h] = Number(page.rotate) % 180 ? [b, a] : [a, b];
            const now = Number(Components.utils.waiveXrays(app.pdfViewer as { _currentScale?: number })._currentScale) || 1;
            // Zotero's own zoom of a preview (pdf-renderer.js renderPreviewPage).
            const page1 = now > 1 ? 1 + (now - 1) * 1.8 : now, zoom = wvPfZoom(w, h, eq ? Math.max(EQ_ZOOM, page1) : page1, [room.innerWidth * WIDE - BORDER, room.innerHeight * HIGH - BORDER]);
            const got = await this._wvOlvBand(pv, o.pic.page, rect, Math.round(w * zoom * Math.max(2, iwin.devicePixelRatio || 1)), job, live, null, roomy, true);
            return got && { image: got.src, width: got.w * zoom, height: got.h * zoom, x: got.w * zoom / 2, y: 0, figure: true, part: { page: o.pic.page, rect: roomy.slice(), drawn: rect.slice() } };
        }
        catch (e) { Zotero.logError(e as Error); return null; }
    }
}

const _previewFigureDescriptors = Object.getOwnPropertyDescriptors(PreviewFigureMixin.prototype);
delete (_previewFigureDescriptors as { constructor?: unknown }).constructor;
export const previewFigureMethods = _previewFigureDescriptors;
