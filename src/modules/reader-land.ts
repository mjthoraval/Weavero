// Module: landing on a place in a PDF -- the reader waited for while its tab opens (_wvReaderOpened), the place kept while Zotero
// is still starting (_wvReaderLand), and the scroll itself, a quarter down the view (_wvOutlineScrollToRect), for the outline,
// the bookmarks, the citations and the links. Moved out of reader-panels.ts as it was (2026-12-27).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvPdfNotePlace } from "../lib/pdf-place";
import { wvOpenedInstance } from "../lib/compat";
import { wvMainWins } from "../lib/windows";
import { wvSleep } from "../lib/timers";
import { wvCloneFor } from "../lib/xray";
import { wvLandAcross } from "../lib/land-across";

/** A place to land on: _wvReaderLand. */
export interface WvLandTo { pageIndex: number; rect: number[] }
/** What a landing reads of Zotero's reader and of its PDF view (private members). */
interface LandWindow extends Window { PDFViewerApplication: { pdfViewer: { _pages: ArrayLike<unknown>; pagesPromise?: unknown; currentPageNumber?: number; currentScale?: number } } }
interface LandView { _iframeWindow: LandWindow; initializedPromise?: unknown; _lastNavigationTime?: number; _location?: unknown }
interface LandReader {
    _internalReader?: unknown; navigate?: (location: unknown) => Promise<void>;
    itemID?: number; _isTabClosed?: boolean; _iframeWindow?: LandWindow | null;
    /** The `<browser>` the reader is in, and Zotero's promise of its end of start (reader.js). */
    _iframe?: Element | null; _initPromise?: Promise<void>;
}
/** A tab of a reader window's strip (reader.ts, win._wvWT); `lazy`: nobody loads its document. */
interface LandTab { reader?: LandReader | null; lazy?: boolean }
/** The last landing asked for, per reader: a newer one ends the one before (_wvReaderLand). */
const landSeq: WeakMap<object, number> = new WeakMap();
/** Who waits for the reader of a restored tab past _wvLandMs, per item (_wvReaderOpened): the last one asked for. */
const lateReaders: Map<number, { end: (r: LandReader | null) => void; tab?: LandTab }> = new Map();
/** The last opening asked for, per item, while it is looked for (_wvReaderOpened). */
const lastAsked: Map<number, number> = new Map();
let asks = 0;
/** The place wanted last in a document of a reader window's strip, per item (_wvReaderPlace). */
const placeOf: Map<number, unknown> = new Map();

/** Put a PDF view at `top`, and across where `box` ([left, right] on the page, pixels; absent: only the page is known) is in
 *  the window: moved sideways only when it is not (lib/land-across.ts). Horizontal Scrolling, or zoomed in on a column. */
export function wvLandAt(container: Element, div: HTMLElement, top: number, box?: [number, number] | null): void {
    container.scrollTop = Math.max(0, top);
    const x = div.offsetLeft + div.clientLeft;
    const left = wvLandAcross({ x: container.scrollLeft, w: container.clientWidth }, { x, w: div.clientWidth }, box ? { x: x + box[0], w: box[1] - box[0] } : null);
    if (left !== null) container.scrollLeft = left;
}
/** Whether a main window has a tab of `itemID`, loaded or not. */
const wvItemTab = (itemID: number): boolean => wvMainWins().some((w) => {
    const tabs = (w as unknown as { Zotero_Tabs?: { _tabs?: { data?: { itemID?: number } }[] } }).Zotero_Tabs;
    return !!tabs && (tabs._tabs || []).some((t) => !!t.data && t.data.itemID === itemID);
});

/** Whether a reader window still has the tab `tab`, with its document there or coming. */
function wvStripLoads(tab: LandTab): boolean {
    if (tab.lazy) return false;
    const en = Services.wm.getEnumerator("zotero:reader");
    while (en.hasMoreElements()) {
        const st = (en.getNext() as unknown as { _wvWT?: { tabs?: LandTab[] } })._wvWT;
        if (st && st.tabs && st.tabs.includes(tab)) return true;
    }
    return false;
}

/** The char box (PDF units) of the text line a PDF pin point sits on: the
 *  nearest one, the distance ACROSS the lines weighted double so a point
 *  between two lines picks its own line; `sideways`: the page is seen turned
 *  by a quarter, its lines run along the PDF's y. Null when no char is within
 *  ~20 pt (a pin in a figure or a margin keeps its own point). */
export function wvPinLineBoxFromChars(chars: any, x: number, y: number, sideways: boolean): number[] | null {
    try {
        if (!Array.isArray(chars) || !chars.length) return null;
        let best: number[] | null = null, bd = Infinity;
        for (const c of chars) {
            const rc = c && c.rect;
            if (!rc || rc.length < 4) continue;
            const dx = x < rc[0] ? rc[0] - x : (x > rc[2] ? x - rc[2] : 0);
            const dy = y < rc[1] ? rc[1] - y : (y > rc[3] ? y - rc[3] : 0);
            const dd = sideways ? 4 * dx * dx + dy * dy : dx * dx + 4 * dy * dy;
            if (dd < bd) { bd = dd; best = rc; }
        }
        if (!best || bd > 400) return null;
        return best;
    } catch (_) { return null; }
}

class _ReaderLandMixin {
    // Of the plugin's own object (index.ts, reader-panels.ts), read here.
    declare _wvLandMs: number;
    declare _wvReaderMarkNav: (pv: unknown) => void;

    /** The reader Zotero.Reader.open gave (`opened`), or the one it makes a moment later: for a
     *  tab restored but not loaded it selects the tab and gives nothing (reader.js `open`:
     *  Zotero_Tabs.select, then undefined). Looked for during _wvLandMs; after that nothing runs:
     *  the reader's own toolbar tells it is there (_wvReadersLate). Null when the tab closes
     *  first, the plugin stops, or the same item is opened again. `tab`: a reader window's tab, whose
     *  reader it must be (the item may be open elsewhere too). */
    async _wvReaderOpened(opened: unknown, itemID: number, tab?: LandTab): Promise<LandReader | null> {
        const before = lateReaders.get(itemID);
        if (before) before.end(null);
        const mine = ++asks;
        lastAsked.set(itemID, mine);
        try { return await this._wvReaderLooked(opened, itemID, () => lastAsked.get(itemID) === mine, tab); }
        finally { if (lastAsked.get(itemID) === mine) lastAsked.delete(itemID); }
    }

    /** _wvReaderOpened's look; `last`: nobody asked for this item since. */
    async _wvReaderLooked(opened: unknown, itemID: number, last: () => boolean, tab?: LandTab): Promise<LandReader | null> {
        const given = wvOpenedInstance(opened) as LandReader | null;
        if (given) return given;
        for (const end = Date.now() + this._wvLandMs; Date.now() < end && !(this as { _wvDestroyed?: boolean })._wvDestroyed; await wvSleep(100)) {
            if (!last()) return null;   // each looks at its own rhythm: the older one could come second, and win
            if (tab && !wvStripLoads(tab)) return null;
            const r = ((Zotero.Reader as unknown as { _readers?: LandReader[] })._readers || []).find((x) => x && x.itemID === itemID && !x._isTabClosed && (!tab || tab.reader === x));
            if (r) return r;
        }
        if ((this as { _wvDestroyed?: boolean })._wvDestroyed || !last() || !(tab ? wvStripLoads(tab) : wvItemTab(itemID))) return null;
        return new Promise((resolve) => {
            const older = lateReaders.get(itemID);
            if (older) older.end(null);
            const me = { tab, end: (r: LandReader | null) => { if (lateReaders.get(itemID) === me) lateReaders.delete(itemID); resolve(r); } };
            lateReaders.set(itemID, me);
        });
    }

    /** A place in the document of a reader window's tab, `location` as Zotero's own opening takes it: at once, or when the
     *  document is there, however long that takes. Zotero's navigate() waits for the view (reader.js) but not for the reader, and
     *  one try after 200 ms was lost on a document slower than that (review 12272053-1, I1). The last one asked for wins; the
     *  tab closed meanwhile, or its document not opened: nothing. Guard: test/reader-window-link-place.spec.js. */
    async _wvReaderPlace(tab: LandTab, itemID: number, location: unknown): Promise<void> {
        placeOf.set(itemID, location);
        try {
            const r = tab.reader && tab.reader._internalReader ? tab.reader : await this._wvReaderOpened(null, itemID, tab);
            if (!r) return;
            // The window's first document is in Zotero's list before its reader is made.
            if (!r._internalReader) await r._initPromise;
            if (placeOf.get(itemID) === location && !r._isTabClosed && r.navigate) await r.navigate(location);
        } catch (e) { Zotero.debug("[Weavero] reader place err: " + (e instanceof Error ? e.message : "?")); }
        finally { if (placeOf.get(itemID) === location) placeOf.delete(itemID); }
    }
    /** A place with its mark comes for this item (url.ts _wvHighlightAfterOpen), which has its own wait: the plain one goes. */
    _wvReaderPlaceOff(itemID: number): void { placeOf.delete(itemID); }

    /** Those waiting past _wvLandMs: `reader` has come (its toolbar is drawn, index.ts
     *  `_toolbarHandler`; a preview has one too, and is not in Zotero's list; a further tab of a reader
     *  window is put there once it is open, reader.ts _wvWTRealizeReaderTab). Without one: a tab has
     *  closed, or the plugin stops; who has nothing left to wait for is let go. */
    _wvReadersLate(reader?: LandReader | null): void {
        for (const [id, { end, tab }] of Array.from(lateReaders)) {
            if ((this as { _wvDestroyed?: boolean })._wvDestroyed) end(null);
            else if (!reader) { if (!(tab ? wvStripLoads(tab) : wvItemTab(id))) end(null); }
            else if (reader.itemID === id && (!tab || tab.reader === reader) && ((Zotero.Reader as unknown as { _readers?: LandReader[] })._readers || []).includes(reader)) end(reader);
        }
    }

    /** Land a PDF reader on a place, a quarter down the view (_wvOutlineScrollToRect), and stay
     *  the last word while the reader is still starting: the ONE way to a place in a PDF that may
     *  have just been opened (citeland141, MJT 2026-12-23 12:09, "This button does not seem to go
     *  to the right place when opening the PDF file"). Zotero scrolls to the PDF's saved place,
     *  waits for every page's size (10 s at most), scrolls there AGAIN -- or to the location it was
     *  opened with, centred -- and only then resolves `initializedPromise` (reader pdf-view.js
     *  _setState, Zotero 10 and 11); a landing made before that was lost. So: landed as soon as
     *  the page is laid out, again once the reader has finished, and again once every page has its
     *  size; no fixed wait. A press, wheel, touch or key in the reader meanwhile is the user's: the
     *  view is theirs from then on. A newer landing, or another jump, ends this one.
     *  `to`: the page and the box ([x1, y1, x2, y2], PDF points), or how to find them (awaited while
     *  the user is already listened to). `after(view)`: the mark; drawn at the first landing,
     *  again when a later one had to move the view. False: nothing could be scrolled.
     *  A PDF that takes longer than _wvLandMs to come (a disk or a database held): no look at the
     *  clock any more, Zotero's own promises tell when it is there, and it is placed ONCE, after
     *  the reader's own last scroll and every page's size; not at all when the user pressed,
     *  scrolled or typed in it, or its page, zoom or place changed. It was given up before, and
     *  stayed where Zotero centres (2026-12-25, a database held 25 s: 136 px off). */
    async _wvReaderLand(reader: LandReader | null, to: WvLandTo | (() => Promise<WvLandTo | null>), after?: ((pv: LandView) => void) | null, opts?: { view?: LandView }): Promise<boolean> {
        if (!reader) return false;
        const seq = (landSeq.get(reader) || 0) + 1;
        landSeq.set(reader, seq);
        const wanted = () => !(this as { _wvDestroyed?: boolean })._wvDestroyed && landSeq.get(reader) === seq && !reader._isTabClosed;
        const viewOf = (): LandView | null => {
            try {
                const pv = (opts && opts.view) || (this as unknown as { _wvRefsViewOf(r: LandReader): LandView | null })._wvRefsViewOf(reader);
                const pages = pv && pv._iframeWindow.PDFViewerApplication.pdfViewer._pages;
                return pv && pages && pages.length ? pv : null;
            } catch (_) { return null; }
        };
        let pv = viewOf();
        for (const end = Date.now() + this._wvLandMs; !pv && wanted() && Date.now() < end; pv = viewOf()) await wvSleep(50);
        if (!wanted()) return false;
        let theirs = false;
        const took = () => { theirs = true; };
        const HANDS = ["wheel", "pointerdown", "mousedown", "touchstart", "keydown"];
        if (!pv) {
            // The `<browser>` hears every page inside it, the PDF's too, before there is one.
            const frame = reader._iframe;
            for (const e of HANDS) if (frame) frame.addEventListener(e, took, true);
            try {
                await reader._initPromise;   // the view is made in the same step (reader.js _open)
                const v = wanted() ? (this as unknown as { _wvRefsViewOf(r: LandReader): LandView | null })._wvRefsViewOf(reader) : null;
                if (!v) return false;
                const from = v._lastNavigationTime;
                // False: closed before its end (pdf-view.js destroy, 11). 10.0.11 resolves it with no value.
                if ((await v.initializedPromise) === false || !wanted()) return false;
                pv = viewOf();
                if (!pv) return false;
                const lateViewer = pv._iframeWindow.PDFViewerApplication.pdfViewer;
                // Zotero's own navigation there is the place it was opened with, if any.
                const at = v._location ? v._lastNavigationTime : from, page = lateViewer.currentPageNumber, zoom = lateViewer.currentScale;
                const t = typeof to === "function" ? await to() : to;
                await lateViewer.pagesPromise;
                if (!t || !wanted()) return false;
                if (v._lastNavigationTime !== at || lateViewer.currentPageNumber !== page || lateViewer.currentScale !== zoom) theirs = true;
                let ok = true;
                if (!theirs) { this._wvReaderMarkNav(pv); ok = this._wvOutlineScrollToRect(pv, t.pageIndex, t.rect); }
                if (after && ok) after(pv);
                return ok;
            } catch (e) { Zotero.debug("[Weavero] reader late landing err: " + (e as Error).message); return false; }
            finally { for (const e of HANDS) if (frame) { try { frame.removeEventListener(e, took, true); } catch (_) {} } }   // ignored: the tab closed, its listeners went with it
        }
        // Through the Xray, and `true` rather than options: a waived window's own addEventListener
        // may not read an object made here, and throws.
        const wins = [pv._iframeWindow, reader._iframeWindow].filter((w): w is LandWindow => !!w)
            .map((w) => (Components as unknown as { utils: { unwaiveXrays<T>(x: T): T } }).utils.unwaiveXrays(w));
        for (const w of wins) for (const e of HANDS) w.addEventListener(e, took, true);
        const app = pv._iframeWindow.PDFViewerApplication, viewer = app.pdfViewer;
        const within = (p: unknown, ms: number) => Promise.race([Promise.resolve(p).catch(() => {}), wvSleep(ms)]);
        let set: number[] | null = null, nav: number | undefined, done = false;
        const land = (t: WvLandTo) => {
            const box = pv._iframeWindow.document.getElementById("viewerContainer");
            const now = () => (box ? [box.scrollTop, box.scrollLeft] : [0, 0]), off = (a: number[]) => !set || a.some((v, i) => Math.abs(v - set![i]!) > 2);
            const left = off(now());   // for good, or since the landing before
            // A Back point first, as navigate() leaves one (_wvReaderMarkNav, from the live place,
            // before the scroll): a bare scroll is only a passing place (pdf-view.js
            // _handleViewAreaUpdate saves it `transient`), which replaces the passing place before
            // it, so Back skipped the place left (citeclick140, MJT 2026-12-20 21:28).
            if (left) this._wvReaderMarkNav(pv);
            nav = pv._lastNavigationTime;
            const ok = this._wvOutlineScrollToRect(pv, t.pageIndex, t.rect);
            const at = now(), moved = left || off(at);
            if (ok) { done = true; set = at; }
            if (after && ok && moved) { try { after(pv); } catch (e) { Zotero.debug("[Weavero] reader landing mark err: " + (e as Error).message); } }
        };
        try {
            const t = typeof to === "function" ? await to() : to;
            if (!t || !wanted()) return false;
            if (!theirs) land(t);
            await within(pv.initializedPromise, 30000);
            if (!wanted()) return done;
            // The user moved on while it opened: the view is theirs, the place still marked.
            if (theirs) { if (after) after(pv); return true; }
            land(t);
            await within(viewer.pagesPromise, 60000);
            if (wanted() && !theirs && pv._lastNavigationTime === nav) land(t);
            return done;
        } catch (e) { Zotero.debug("[Weavero] reader landing err: " + (e as Error).message); return done; }
        finally {
            for (const w of wins) for (const e of HANDS) { try { w.removeEventListener(e, took, true); } catch (_) {} }
        }
    }

    /** Scroll the reader so the recovered heading `rect` (PDF points, bottom-left
     *  origin) on `pageIndex` sits near the top of the viewport. Done by setting
     *  the viewer container's scroll DIRECTLY — the reader's own
     *  `navigateToPosition` throws across the chrome↔content Xray boundary
     *  (`_pages[pageIndex]` reads as undefined even when the page is laid out), but
     *  a plain DOM scroll property works. Falls back to `currentPageNumber` when the
     *  page view isn't laid out yet. Returns true on a precise scroll. */
    _wvOutlineScrollToRect(pv: any, pageIndex: number, rect: number[]): boolean {
        try {
            const win = pv && pv._iframeWindow;
            const app = win && (win.PDFViewerApplication || (win.wrappedJSObject && win.wrappedJSObject.PDFViewerApplication));
            const viewer = app && app.pdfViewer;
            const container = win && win.document && win.document.getElementById("viewerContainer");
            if (!viewer || !container) return false;
            const pageView = viewer._pages && viewer._pages[pageIndex];
            const vp = pageView && pageView.viewport;
            if (!pageView || !pageView.div || !vp) {
                try { viewer.currentPageNumber = pageIndex + 1; } catch (_) {}   // at least the right page
                return false;
            }
            const scale = vp.scale || viewer.currentScale || 1;
            const pageHeightPts = (vp.viewBox && vp.viewBox[3]) || 0;
            // A PIN is a zero-area point in the MIDDLE of its text line (5-7 pt
            // below the line's top, measured). Placing the point at the quarter
            // put a pin's text half a line higher than a text entry's (MJT
            // 2026-09-24: "the position of the pin should follow the same as
            // the position of the text"). The rule is the TEXT LINE's top at
            // the quarter, like every text target -- DOM pins already anchor
            // at their line top. The line comes from the page's char boxes
            // (async); cached per point, refined after the jump otherwise.
            const isPoint = rect[0] === rect[2] && rect[1] === rect[3];
            const turn = (Number(vp.rotation) || 0) % 360;
            const cacheKey = pageIndex + ":" + Math.round(rect[0] * 10) + ":" + Math.round(rect[1] * 10) + ":" + turn;
            const lineCache: Map<string, number[]> = pv._wvPinLineBox || (pv._wvPinLineBox = new Map());
            // Its top as the page is SEEN, stored turned (/Rotate) or turned by Zotero's Rotate Right: the higher of two
            // corners through the page's viewport, as Zotero's navigateToPosition (J15, 2026-12-26: only an upright page landed).
            const seenY = (x: number, y: number): number => (turn ? vp.convertToViewportPoint(x, y)[1] : (pageHeightPts - y) * scale);
            const topOf = (r: number[]) => Math.min(seenY(r[0], r[1]), seenY(r[2], r[3]));
            const seenX = (x: number, y: number): number => (turn ? vp.convertToViewportPoint(x, y)[0] : (x - ((vp.viewBox && vp.viewBox[0]) || 0)) * scale);
            const xs = [seenX(rect[0]!, rect[1]!), seenX(rect[2]!, rect[3]!)];
            // A point at 0 names a height alone (a link to a page's height): its page is what is known across.
            const across: [number, number] | null = isPoint && !rect[0] ? null : [Math.min(...xs), Math.max(...xs)];
            const place = (line?: number[]) => {
                const headingTopDocY = pageView.div.offsetTop + (line ? Math.min(topOf(line), topOf(rect)) : topOf(rect));
                // Place the heading ONE QUARTER down from the top of the view. This is the
                // single consistent rule for ALL outline clicks (embedded + extracted) —
                // deliberately neither native's top-align (`block: 'start'`, outline
                // sidebar) nor its centre (`block: 'center'`, search/annotations).
                wvLandAt(container, pageView.div, headingTopDocY - (container.clientHeight / 4), across);
                wvPdfNotePlace(pv);   // its tab still coming up: pdf.js told the place now (lib/pdf-place.ts)
                return [container.scrollTop, container.scrollLeft];
            };
            const setAt = place(isPoint ? lineCache.get(cacheKey) : undefined);
            if (isPoint && !lineCache.has(cacheKey)) {
                try {
                    const pdfDoc = app.pdfDocument;
                    const Cu = (Components as any).utils;
                    if (pdfDoc && typeof pdfDoc.getPageData === "function") {
                        Promise.resolve(pdfDoc.getPageData(Cu ? wvCloneFor({ pageIndex }, win) : { pageIndex }))
                            .then((pd: any) => {
                                const line = wvPinLineBoxFromChars(pd && pd.chars, rect[0], rect[1], turn % 180 !== 0);
                                if (!line) return;
                                lineCache.set(cacheKey, line);
                                // Only if nothing (the user, another jump) moved the view since.
                                if (Math.abs(container.scrollTop - setAt[0]!) < 2 && Math.abs(container.scrollLeft - setAt[1]!) < 2) place(line);
                            })
                            .catch(() => {});
                    }
                } catch (_) {}
            }
            return true;
        } catch (e) { return false; }
    }
}

const _readerLandDescriptors = Object.getOwnPropertyDescriptors(_ReaderLandMixin.prototype);
delete (_readerLandDescriptors as { constructor?: unknown }).constructor;
export const readerLandMethods = _readerLandDescriptors;
