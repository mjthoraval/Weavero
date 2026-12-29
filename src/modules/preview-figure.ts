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
import { wvDocObjects } from "../lib/doc-objects";
import type { WvDocObject, WvDocObjects, WvDoRect } from "../lib/doc-objects";
import { hull } from "../lib/doc-nodes";
import type { WvRefTextItem as RefsTextItem } from "../lib/ref-mark-lanes";
import { wvObjRefAt, wvObjSeriesBefore } from "../lib/ref-dest";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvCloneFor } from "../lib/xray";
import type { OlvPdfView, OlvReader } from "./outline-objects";
import type { OlvBandJob, OutlinePicturesMixin } from "./outline-pictures";

declare const Components: { utils: { waiveXrays<T>(x: T): T } };

/** Room left around the figure and its caption (PDF points); around an equation more (MJT 2026-12-27 16:01, "This is a bit
 *  tight"), but less of it is the page's, its neighbours being lines of text: the rest is blank. */
const PAD = 6, EQ_PAD = 1.5, EQ_AIR = 9;
/** The part of the view Zotero's popup may take (_view-popup.scss .preview-popup), its border aside. */
/** An equation's zoom at least (outline-pictures.ts HOVER_ZOOM). */
const EQ_ZOOM = 2.25;
const ARROW_ID = "wv-prevfig-arrow";
const WIDE = 0.8, HIGH = 0.6, BORDER = 4;

/** An equation has no `n`: its place says which. `part`: "a" of "Fig. 3a", which may have a caption of its own. */
export interface WvPfNamed { kind: "figure" | "table" | "equation"; n: string; series?: string; part?: string }
/** The marks: cite-zones.ts proved where the link leads; outline-links.ts made it, for what is named at its place. */
interface PfPopup { position?: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>> } | null; destinationPosition?: { pageIndex?: unknown } | null; source?: unknown; _wvCiteAdded?: unknown; _wvCzOnCaption?: unknown; _wvOlvLink?: unknown }
/** What stands in for Zotero's picture: `figure`, a part of the page, so nothing of the page can be placed on it. */
export interface WvPfPic { image: string; width: number; height: number; x: number; y: number; figure: true }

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

/** Where the reader is told the link is, for a popup `w` by `h` to stand under or over its words (`rect`, in a view `W` by `H`).
 *  Zotero centres the popup on them, and puts one that would cross the view's side next to them, from their middle when it is
 *  wide: over the words (view-popup.js; MJT 2026-12-27 16:05, "Why does the preview come on top of the equation text?"). So they
 *  are said to be as far aside as the popup needs. `arrow`: how far from its middle the words are. Null: as it is, there being no
 *  need, or no room over them nor under. */
export function wvPfPlace(rect: ArrayLike<number>, w: number, h: number, W: number, H: number, pad = 10): { rect: number[]; arrow: number } | null {
    if (w + 2 * pad > W || (rect[3] + h + pad >= H && rect[1] - pad - h <= 0)) return null;
    const c = (rect[0] + rect[2]) / 2, to = Math.min(Math.max(c, w / 2 + pad), W - w / 2 - pad), end = w / 2 - 16;
    return to === c ? null : { rect: [rect[0] + to - c, rect[1], rect[2] + to - c, rect[3]], arrow: Math.min(Math.max(c - to, -end), end) };
}

/** The objects of a reader's document, for one state of its structure data. */
const known: WeakMap<object, { stamp: string; objs: Promise<WvDocObjects | null> }> = new WeakMap();
/** Where each picture is (PDF points), once looked for; null: nothing is drawn there. */
const inks: WeakMap<WvDocObject, WvDoRect | null> = new WeakMap();

export class PreviewFigureMixin {
    // The plugin's methods this bundle calls (outline-objects.ts, outline-pictures.ts, reader-panels.ts).
    declare _wvDestroyed: boolean;
    declare _wvReaderAtt: (reader: unknown) => { att: { id: number } } | null;
    declare _wvOutlineSdtStamp: (att: unknown) => Promise<string>;
    declare _wvOlvRead: (id: number, gone: () => boolean) => Promise<unknown>;
    declare _wvRefsPageText: (app: unknown, pageIndex: number) => Promise<RefsTextItem[]>;
    declare _wvOlvApp: OutlinePicturesMixin["_wvOlvApp"];
    declare _wvOlvInk: OutlinePicturesMixin["_wvOlvInk"];
    declare _wvOlvBand: OutlinePicturesMixin["_wvOlvBand"];

    async _wvPrevFigObjs(reader: OlvReader): Promise<WvDocObjects | null> {
        const a = this._wvReaderAtt(reader), stamp = a && await this._wvOutlineSdtStamp(a.att);
        if (!a || !stamp) return null;
        let had = known.get(reader);
        if (!had || had.stamp !== stamp) {
            had = { stamp, objs: this._wvOlvRead(a.att.id, () => !!this._wvDestroyed).then((s) => (s ? wvDocObjects(s) : null)) };
            known.set(reader, had);
            had.objs.catch(() => known.delete(reader));   // ignored: _wvPrevFig, which waits for it, logs it; read again at the next link
        }
        return had.objs;
    }

    /** Nothing of this module stays in the reader's page: another preview comes (reader.ts), the plugin ends (refs.ts _wvRefsReaderTeardown). */
    _wvPrevFigGone(reader: { _iframeWindow?: Window | null }): void {
        if (reader._iframeWindow) wvRemoveStyle(reader._iframeWindow.document, ARROW_ID);
    }

    /** `popup`, about to be shown: one of this module's stands clear of the words it is for. */
    _wvPrevFigPlace(reader: { _iframeWindow?: Window | null }, pv: { _iframeWindow?: Window | null }, popup: unknown): void {
        try {
            const p = Components.utils.waiveXrays(popup) as { _wvFigure?: unknown; rect?: ArrayLike<number>; width?: number; height?: number }, doc = reader._iframeWindow && reader._iframeWindow.document, win = pv._iframeWindow;
            if (!doc || !win) return;
            const at = p._wvFigure && p.rect ? wvPfPlace(p.rect, Math.min(Number(p.width) + BORDER, win.innerWidth * WIDE), Math.min(Number(p.height) + BORDER, win.innerHeight * HIGH), win.innerWidth, win.innerHeight) : null;
            if (!at) { wvRemoveStyle(doc, ARROW_ID); return; }
            p.rect = wvCloneFor(at.rect, reader._iframeWindow as Window);
            wvInjectStyle(doc, ARROW_ID, ".preview-popup:is([class*='bottom-center'], [class*='top-center'])::before, .preview-popup:is([class*='bottom-center'], [class*='top-center'])::after { left: calc(50% + " + Math.round(at.arrow) + "px) !important; }");
        }
        catch (e) { Zotero.logError(e as Error); }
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
            const got = await this._wvOlvBand(pv, o.pic.page, rect, Math.round(w * zoom * Math.max(2, iwin.devicePixelRatio || 1)), job, live, null, roomy);
            return got && { image: got.src, width: got.w * zoom, height: got.h * zoom, x: got.w * zoom / 2, y: 0, figure: true };
        }
        catch (e) { Zotero.logError(e as Error); return null; }
    }
}

const _previewFigureDescriptors = Object.getOwnPropertyDescriptors(PreviewFigureMixin.prototype);
delete (_previewFigureDescriptors as { constructor?: unknown }).constructor;
export const previewFigureMethods = _previewFigureDescriptors;
