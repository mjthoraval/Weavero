// Module: the pictures of the Outline tab's figures, tables and equations (branch figout; the list
// around them: outline-objects.ts).
//
// - They are drawn by the reader's own pdf.js, as the citation preview does (cite-preview.ts
//   _wvCpMake: a band of the page at its whole width, in the theme the reader shows), only for
//   rows near the visible part (an IntersectionObserver), one at a time, cancelled when the row or
//   the list goes. A guessed place (lib/doc-objects.ts `guess`) and the room around an image block
//   (`room`) are drawn small first, to find the figure in them; a blank place shows nothing.
// - Ctrl+scroll (Cmd+scroll) over them makes them larger or smaller (MJT 2026-12-27 14:28, "make a Ctrl+scroll to
//   make the figures larger or smaller in this view"), their columns fewer or more: one size for every tab,
//   kept (weavero.outlineFigureSize). What is under the pointer stays there.
//
// UPSTREAM CONSTRAINT -- private reader members: view._iframeWindow.PDFViewerApplication
// (pdfDocument.getPage, pdfViewer.maxCanvasPixels), the view window's `theme`. Missing: rows
// without pictures.

import { wvDoFit, wvDoToPage } from "../lib/doc-objects";
import type { PlView, PreviewLiveMixin } from "./preview-live";
import type { WvDocObject, WvDoPic, WvDoRect } from "../lib/doc-objects";
import { wvCpBand, wvCpToView } from "../lib/cite-preview";
import { wvHtmlEl } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import { wvOlvSize, wvOlvSizesOn } from "../lib/olv-views";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvCloneFor } from "../lib/xray";
import { WV_CP_MAX } from "./cite-preview";
import type { CpJob, CpPic } from "./cite-preview";
import type { OlvPdfView, OlvReader, OlvRow, OlvState } from "./outline-objects";
import type { OutlineRowsMixin } from "./outline-rows";

declare const Components: { utils: unknown };

/** Pictures at most this high (CSS px) in one column (WV_OLV_CSS `--wv-olv-h` in several); never
 *  larger than this many px per point (`--wv-olv-z` times that in several). */
const MAX_H = 170, MAX_ZOOM = { figure: 1.5, table: 1.5, equation: 1.25 };
/** The same for the picture a line shows while it is pointed at: a formula is read there, where it was smaller than on
 *  the page (MJT 2026-12-27 14:30, "The preview of equations is too small"). */
const HOVER_ZOOM = { ...MAX_ZOOM, equation: 2.25 };
/** How far outside the list's visible part a row's picture is made ready. */
const NEAR = "300px 0px";
/** Drawn at least this many pixels per CSS px, and scaled down by the window: small type drawn one
 *  to one comes out ragged. */
const FINE = 2;
const SIZE_PREF = "weavero.outlineFigureSize";
/** The size of the pictures, per cent. */
export const olvSizeNow = (): number => wvOlvSize(Zotero.Prefs.get(SIZE_PREF));
/** Pictures kept per reader. */
const KEEP = 150;

interface OlvTheme { background?: string; foreground?: string; invertImages?: boolean }
interface OlvViewport { width: number; height: number; transform: ArrayLike<number> }
interface OlvTask { promise: Promise<unknown>; cancel(): void }
interface OlvPage { getViewport(o: unknown): OlvViewport; render(o: unknown): OlvTask }
interface OlvApp { pdfDocument?: { getPage(n: number): Promise<OlvPage> }; pdfViewer?: { maxCanvasPixels: number } }
export interface OlvWindow extends Window { PDFViewerApplication?: OlvApp; theme?: OlvTheme | null; MutationObserver: typeof MutationObserver }
interface OlvUtils { exportFunction(f: unknown, target: object): unknown; waiveXrays<T>(x: T): T; unwaiveXrays<T>(x: T): T }
const Cu = () => Components.utils as OlvUtils;
const num = (v: unknown) => Number(v);

/** A picture made: its PNG, the width it was drawn at (device px), the theme, its shape. */
export interface OlvPic { src: string; px: number; look: string; ratio: number; ptW: number }
/** What a drawing under way is cancelled by. */
export interface OlvBandJob { task: OlvTask | null }
export interface OlvJob extends OlvBandJob { row: OlvRow; off: boolean }

interface Paced { requestAnimationFrame: (step: (t: number) => void) => number }
/** The windows whose drawing is hurried now: how many ask for it, and their own function. */
const hurried: Map<object, { n: number; was: Paced["requestAnimationFrame"] }> = new Map();
/** pdf.js draws a page in steps, one per animation frame (api.js _scheduleNext), and a frame out of sight -- the PDF's, in Reading
 *  Mode -- has one a second: 2 s for a figure instead of 0.05 (2026-12-27). While a picture is drawn there, its steps follow each other.
 *  Gives back what ends that. */
function awake(win: OlvWindow): () => void {
    const frame = win.frameElement as HTMLElement | null, w = Cu().waiveXrays(win) as unknown as Paced;
    if (!frame || !frame.style || frame.style.visibility !== "hidden") return () => {};
    const had = hurried.get(w), st = had || { n: 0, was: w.requestAnimationFrame };
    st.n++;
    if (!had) {
        hurried.set(w, st);
        // 0: no frame that cancelAnimationFrame could take for another; a cancelled task looks before each step.
        w.requestAnimationFrame = Cu().exportFunction((step: (t: number) => void) => { wvTimeout(() => step(Date.now()), 0); return 0; }, w) as Paced["requestAnimationFrame"];
    }
    return () => {
        if (--st.n) return;
        hurried.delete(w);
        w.requestAnimationFrame = st.was;
    };
}

export class OutlinePicturesMixin {
    // The plugin's methods this bundle calls (modules/outline-objects.ts, outline-rows.ts).
    declare _wvDestroyed: boolean;
    declare _wvOlvPdfView: (reader: OlvReader) => OlvPdfView | null;
    declare _wvOlvCancel: (st: OlvState) => void;
    declare _wvOlvFit: OutlineRowsMixin["_wvOlvFit"];
    declare _wvOlvTopNow: OutlineRowsMixin["_wvOlvTopNow"];

    /** The room of a row's picture, in its shape; the picture itself when it is kept. */
    _wvOlvRoom(st: OlvState, row: OlvRow, o: WvDocObject, key: string): void {
        const idoc = row.ownerDocument;
        const box: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-pic", undefined, row);
        const crop: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-crop", undefined, box);
        const had = st.pics.get(key), r = st.ink.get(key) || (o.pic as WvDoPic).rect;
        this._wvOlvShape(crop, o.kind, had ? had.ratio : (r[2] - r[0]) / (r[3] - r[1]), had ? had.ptW : r[2] - r[0]);
        if (had) this._wvOlvShow(row, had, o.label);
    }

    _wvOlvShape(crop: HTMLElement, kind: WvDocObject["kind"], ratio: number, ptW: number): void {
        crop.style.aspectRatio = String(ratio);
        crop.style.width = "calc(var(--wv-olv-size, 1) * min(var(--wv-olv-h, " + MAX_H + "px) * " + ratio.toFixed(4) + ", var(--wv-olv-z, 1) * " + Math.round(ptW * MAX_ZOOM[kind]) + "px))";
    }

    _wvOlvShow(row: OlvRow, pic: OlvPic, alt: string): void {
        const crop = row.querySelector(".wv-olv-crop");
        if (!crop) return;
        let img = crop.querySelector("img");
        if (!img) { img = wvHtmlEl(row.ownerDocument, "img", undefined, undefined, crop) as HTMLImageElement; img.alt = alt; }
        img.src = pic.src;
        (crop.parentNode as Element).classList.add("wv-olv-drawn");
    }

    /** The pictures of `list` one size larger or smaller, the point `y` of the screen on what it was on (`on`, a row or a
     *  heading). A size at which nothing here changes (a picture as wide as its column already) is passed over; the
     *  last one that changes something is the end. True: another size, kept. */
    _wvOlvResize(reader: OlvReader, st: OlvState, list: HTMLElement, larger: boolean, on: Element | null, y: number): boolean {
        const crops = [...list.querySelectorAll(".wv-olv-crop")] as HTMLElement[], from = olvSizeNow();
        const widths = () => crops.map((c) => c.getBoundingClientRect().width), was = widths();
        const r = on && on.getBoundingClientRect(), part = r && r.height ? (y - r.top) / r.height : 0;
        const to = wvOlvSizesOn(from, larger).find((size) => {
            this._wvOlvFit(st, list, size);
            return widths().some((w, i) => Math.abs(w - was[i]) >= 2);
        });
        if (to === undefined) { this._wvOlvFit(st, list, from); return false; }
        Zotero.Prefs.set(SIZE_PREF, to);
        if (on) {
            const now = on.getBoundingClientRect();
            list.scrollTop += now.top + part * now.height - y;
        }
        this._wvOlvTopNow(st, list);
        if (st.seen) this._wvOlvSoon(reader, st, 250);   // sharp again once the wheel rests
        return true;
    }

    // ------------------------------------------------------------ the pictures

    /** The view's pdf.js once it has the document; null while the PDF opens. */
    _wvOlvApp(v: OlvPdfView): OlvApp | null {
        const app = Cu().waiveXrays((v._iframeWindow as OlvWindow).PDFViewerApplication) as OlvApp | undefined;
        return app && app.pdfDocument && app.pdfViewer ? app : null;
    }

    _wvOlvTheme(v: OlvPdfView): OlvTheme | null {
        const t = Cu().waiveXrays(v._iframeWindow as OlvWindow).theme;
        return t ? { background: String(t.background), foreground: String(t.foreground), invertImages: !!t.invertImages } : null;
    }

    /** The page's theme in a word; "" for the white page. */
    _wvOlvLook(v: OlvPdfView): string {
        const t = this._wvOlvTheme(v);
        return t ? [t.background, t.foreground, t.invertImages].join() : "";
    }

    _wvOlvKeep(st: OlvState, key: string, pic: OlvPic): void {
        st.pics.delete(key);
        st.pics.set(key, pic);
        while (st.pics.size > KEEP) st.pics.delete(st.pics.keys().next().value as string);
    }

    /** Which rows are near the visible part, and the page's theme. A paper
     *  that opens on this list has its rows before its PDF: looked for again, for a minute. */
    _wvOlvWatch(reader: OlvReader, st: OlvState, list: HTMLElement, tries = 0): void {
        const win = list.ownerDocument.defaultView as (Window & { IntersectionObserver: typeof IntersectionObserver }) | null;
        const v = this._wvOlvPdfView(reader);
        if (!win) return;
        if (!v || !this._wvOlvApp(v)) {
            const sig = st.drawn;
            if (tries < 240) {
                st.timer = wvTimeout(() => {
                    st.timer = null;
                    if (wvLivePlugin() === this && !this._wvDestroyed && st.drawn === sig && list.isConnected) this._wvOlvWatch(reader, st, list, tries + 1);
                }, 250);
            }
            return;
        }
        const seen = new win.IntersectionObserver((es) => {
            for (const e of es) {
                const row = e.target as OlvRow;
                if (e.isIntersecting) st.near.add(row); else st.near.delete(row);
            }
            // The panel behind another sidebar view, a row scrolled away: not drawn on.
            if (st.job && !st.near.has(st.job.row)) this._wvOlvCancel(st);
            this._wvOlvSoon(reader, st, 0);
        }, { root: list, rootMargin: NEAR });
        for (const row of list.querySelectorAll(".wv-olv-row")) if (row.querySelector(".wv-olv-pic")) seen.observe(row);
        st.seen = seen;
        const paint = () => {
            const t = this._wvOlvTheme(v);
            list.style.setProperty("--wv-olv-page", (t && t.background) || "#fff");
        };
        paint();
        // The reader's theme (pdf-view.js _updateColorScheme writes both on its page's root).
        const vw = v._iframeWindow as OlvWindow;
        st.themed = new vw.MutationObserver(() => { paint(); this._wvOlvSoon(reader, st, 50); });
        // Its options are read in the page's own window: a chrome object there is unreadable, and throws.
        st.themed.observe(vw.document.documentElement, wvCloneFor({ attributes: true, attributeFilter: ["style", "data-color-scheme"] }, vw));
    }

    _wvOlvSoon(reader: OlvReader, st: OlvState, ms: number): void {
        wvClearTimeout(st.timer);
        st.timer = wvTimeout(() => {
            st.timer = null;
            const lp = wvLivePlugin() as OutlinePicturesMixin | null;
            if (lp && lp === this && !lp._wvDestroyed) lp._wvOlvNext(reader, st);
        }, ms);
    }

    /** Draws the nearest row that has no picture of this width and theme; then the next one. */
    _wvOlvNext(reader: OlvReader, st: OlvState): void {
        const vw = st.view && st.view.ownerDocument.defaultView;
        if (!vw) return;   // the tab was closed while a picture was due
        const v = this._wvOlvPdfView(reader);
        if (st.job || !v || !st.near.size || !this._wvOlvApp(v)) return;
        const look = this._wvOlvLook(v);
        let best: { row: OlvRow; px: number; d: number } | null = null;
        for (const row of st.near) {
            const crop = row.querySelector(".wv-olv-crop"), list = row.parentNode as Element | null;
            if (!row._wvOlv || !crop || !list || st.bad.has(row._wvOlv.key)) continue;
            const r = crop.getBoundingClientRect(), l = list.getBoundingClientRect();
            const px = Math.round(r.width * Math.max(FINE, vw.devicePixelRatio || 1));
            const had = st.pics.get(row._wvOlv.key);
            if (!px || (had && had.look === look && had.px >= px * 0.85)) continue;
            const d = r.bottom < l.top ? l.top - r.bottom : r.top > l.bottom ? r.top - l.bottom : 0;
            if (!best || d < best.d) best = { row, px, d };
        }
        if (!best) return;
        const { row, px } = best, job: OlvJob = { row, task: null, off: false }, at = row._wvOlv as { o: WvDocObject; key: string };
        st.job = job;
        const live = () => !job.off && row.isConnected && !this._wvDestroyed;
        this._wvOlvPicture(st, v, at.o, at.key, px, look, job, live).then((pic) => {
            if (!live()) return;
            if (!pic) { st.bad.add(at.key); row.querySelector(".wv-olv-pic")?.remove(); return; }
            this._wvOlvKeep(st, at.key, pic);
            this._wvOlvShape(row.querySelector(".wv-olv-crop") as HTMLElement, at.o.kind, pic.ratio, pic.ptW);
            this._wvOlvShow(row, pic, at.o.label);
        }).catch((e) => {
            if (job.off) return;   // cancelled: pdf.js rejects
            st.bad.add(at.key);
            Zotero.logError(e as Error);
        }).finally(() => {
            if (st.job !== job) return;
            st.job = null;
            this._wvOlvSoon(reader, st, 0);
        });
    }

    /** The picture of `row`, a line of the outline or of the plain list, for the frame that shows it while
     *  the line is pointed at (outline-lines.ts _wvOlvHover): as large as the frame and its own points allow. */
    async _wvOlvHoverPic(reader: OlvReader, st: OlvState, row: OlvRow, job: CpJob): Promise<CpPic | null> {
        const at = row._wvOlv, v = this._wvOlvPdfView(reader), p = at && at.o.pic;
        if (!at || !p || !v || !this._wvOlvApp(v)) return null;
        const wide = (ratio: number, ptW: number) => Math.min(WV_CP_MAX[0], WV_CP_MAX[1] * ratio, ptW * HOVER_ZOOM[at.o.kind]);
        const r = st.ink.get(at.key) || p.rect, look = this._wvOlvLook(v);
        const px = Math.round(wide((r[2] - r[0]) / (r[3] - r[1]), r[2] - r[0]) * Math.max(FINE, job.win.devicePixelRatio || 1));
        let pic = st.pics.get(at.key) || null;
        // Being drawn ahead: that one, not a second.
        const due = !job.pre && (!pic || pic.look !== look) ? st.making.get(at.key + look) : undefined;
        if (due !== undefined) {
            pic = await due.catch(() => null) || pic;   // ignored: cancelled or failed ahead, it is drawn below
            if (!job.live()) return null;
        }
        if (!pic || pic.look !== look || pic.px < px * 0.85) {
            let task: OlvTask | null = null;
            const mine: OlvJob = { row, off: false, get task() { return task; }, set task(t) { task = t; job.setTask(t); } };
            const made = this._wvOlvPicture(st, v, at.o, at.key, px, look, mine, () => job.live()), name = at.key + look;
            if (job.pre) st.making.set(name, made);
            try { pic = await made; }
            finally { if (st.making.get(name) === made) st.making.delete(name); }
            if (!job.live()) return null;
            if (!pic) { st.bad.add(at.key); return null; }   // nothing is drawn there
            this._wvOlvKeep(st, at.key, pic);
        }
        const w = wide(pic.ratio, pic.ptW), h = w / pic.ratio;
        return { image: pic.src, w, h, x: w / 2, y: h / 2, whole: true };
    }

    async _wvOlvPicture(st: OlvState, v: OlvPdfView, o: WvDocObject, key: string, px: number, look: string, job: OlvJob, live: () => boolean): Promise<OlvPic | null> {
        const pic = o.pic as WvDoPic;
        let rect: WvDoRect = st.ink.get(key) || pic.rect;
        if ((pic.guess || pic.room) && !st.ink.has(key)) {
            // Small first: where the drawing is in the room it has.
            const ink = await this._wvOlvInk(v, pic, job, live);
            if (!live()) return null;
            st.ink.set(key, ink);
            if (!ink) return null;
            rect = ink;
        }
        const got = await this._wvOlvBand(v, pic.page, rect, px, job, live, null);
        return got && { src: got.src, px, look, ratio: got.w / got.h, ptW: got.w };
    }

    /** Where the figure is in the room it has (PDF points); null: nothing is drawn there. */
    async _wvOlvInk(v: OlvPdfView, pic: WvDoPic, job: OlvBandJob, live: () => boolean): Promise<WvDoRect | null> {
        if (!pic.guess && !pic.room) return pic.rect;
        const got = await this._wvOlvBand(v, pic.page, pic.room || pic.rect, 0, job, live, pic);
        return got && got.ink;
    }

    /** The part `rect` of a page, `px` device pixels wide. With `fit`, whose room `rect` is: at a small
     *  scale, and what is answered is the box of the figure in it (PDF points), null when it is blank. `air`: a larger box, whose
     *  rest is left blank, in the page's colour. */
    async _wvOlvBand(v: OlvPdfView, pageIndex: number, rect: WvDoRect, px: number, job: OlvBandJob, live: () => boolean, fit: WvDoPic | null, air?: WvDoRect, colors = false): Promise<{ src: string; w: number; h: number; ink: WvDoRect | null } | null> {
        const iwin = v._iframeWindow as OlvWindow;
        const app = this._wvOlvApp(v);
        if (!app || !app.pdfDocument || !app.pdfViewer) return null;
        const page = Cu().waiveXrays(await app.pdfDocument.getPage(pageIndex + 1));
        if (!live()) return null;
        const vp1 = Cu().waiveXrays(page.getViewport(wvCloneFor({ scale: 1 }, iwin)));
        const t = [0, 1, 2, 3, 4, 5].map((i) => num(vp1.transform[i]));
        const W = num(vp1.width), H = num(vp1.height);
        const b = wvCpToView(rect, t);
        const x1 = Math.max(0, b[0]), y1 = Math.max(0, b[1]), x2 = Math.min(W, b[2]), y2 = Math.min(H, b[3]);
        if (!(x2 - x1 > 1) || !(y2 - y1 > 1)) return null;
        const o = air ? wvCpToView(air, t) : [x1, y1, x2, y2];
        const scale = Math.min(fit ? 1.5 : px / (o[2] - o[0]), Math.sqrt(num(app.pdfViewer.maxCanvasPixels) / (W * H)) || 2);
        const vp = Cu().waiveXrays(page.getViewport(wvCloneFor({ scale }, iwin)));
        const idoc = Cu().unwaiveXrays(Cu().waiveXrays(iwin).document);
        // The band at the page's whole width: pdf.js's recolouring reads the background under each
        // run of text, which may start outside the part shown (cite-preview.ts _wvCpMake).
        const band = wvCpBand([x1, y1, x2, y2], scale, num(vp.height));
        const full = idoc.createElement("canvas"), part = idoc.createElement("canvas");
        try {
            full.width = Math.ceil(num(vp.width));
            full.height = band[1] - band[0];
            const ctx = full.getContext("2d", { alpha: false, willReadFrequently: true });
            if (!ctx) return null;
            const rc = Cu().waiveXrays(wvCloneFor({}, iwin) as { canvasContext: unknown; viewport: unknown; transform: unknown });
            rc.canvasContext = Cu().waiveXrays(ctx);
            rc.viewport = vp;
            rc.transform = wvCloneFor([1, 0, 0, 1, 0, -band[0]], iwin);
            // The words of a caption as on the page (preview-live.ts).
            const L = this as unknown as PreviewLiveMixin, regions = colors ? await L._wvPlRegions(v as unknown as PlView, pageIndex, page as never) : null;
            if (!live()) return null;
            if (regions && regions.length) (rc as { textColorRegions?: unknown }).textColorRegions = regions;
            const calm = awake(iwin);
            try {
                job.task = Cu().waiveXrays(page.render(rc));
                if (regions) L._wvPlDrawn(v as unknown as PlView, pageIndex, regions, job.task as never);
                await job.task.promise;
            }
            finally { calm(); }
            job.task = null;
            if (!live()) return null;
            const x = Math.floor(x1 * scale), y = Math.max(band[0], Math.floor(y1 * scale));
            const w = Math.max(1, Math.min(full.width - x, Math.ceil(x2 * scale) - x)), h = Math.max(1, Math.min(band[1] - y, Math.ceil(y2 * scale) - y));
            if (fit) {
                const data = wvCloneFor(Cu().waiveXrays(ctx.getImageData(x, y - band[0], w, h)).data, {});
                const at = (r: WvDoRect, more: number): WvDoRect => { const q = wvCpToView(r, t); return [q[0] * scale - x - more, q[1] * scale - y - more, q[2] * scale - x + more, q[3] * scale - y + more]; };
                const box = wvDoFit(data, w, h, scale, fit.guess ? null : at(fit.rect, 0), (fit.skip || []).map((r) => at(r, 1)));
                return { src: "", w: w / scale, h: h / scale, ink: box && wvDoToPage([(x + box[0]) / scale, (y + box[1]) / scale, (x + box[2]) / scale, (y + box[3]) / scale], t) };
            }
            const [left, over, right, under] = [x1 - o[0], y1 - o[1], o[2] - x2, o[3] - y2].map((n) => Math.max(0, Math.round(n * scale)));
            part.width = left + w + right; part.height = over + h + under;
            const out = part.getContext("2d", { alpha: false });
            if (!out) return null;
            if (air) {
                const c = Cu().waiveXrays(ctx.getImageData(x, y - band[0], 1, 1)).data;
                out.fillStyle = "rgb(" + [num(c[0]), num(c[1]), num(c[2])].join() + ")";
                out.fillRect(0, 0, part.width, part.height);
            }
            out.drawImage(full, x, y - band[0], w, h, left, over, w, h);
            return { src: part.toDataURL("image/png"), w: part.width / scale, h: part.height / scale, ink: null };
        }
        finally {
            job.task = null;
            for (const c of [full, part]) { c.width = 0; c.height = 0; }   // their memory, now
        }
    }
}

const _outlinePicturesDescriptors = Object.getOwnPropertyDescriptors(OutlinePicturesMixin.prototype);
delete (_outlinePicturesDescriptors as { constructor?: unknown }).constructor;
export const outlinePicturesMethods = _outlinePicturesDescriptors;
