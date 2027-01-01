// Module: the marks, the coloured words, the links and the previews of outline-marks.ts in Reading Mode (branch figout, MJT 2026-12-27
// 16:51, "Can you make all the work of this tab compatible with the reading mode?").
//
// Reading Mode shows the document's text again as a web page (zotero/reader src/dom/sdt), made from the same structure data the figures
// are read from: a place is a path in it (lib/doc-mentions.ts WvDoSpan, lib/sdt-dom.ts), not a box on a page.
//
// - THE COLOURS are CSS highlights over ranges (`::highlight()`): the text is not touched, whose nodes the reader's search, its
//   selections and its annotations count.
// - THE MARKS are in one layer at the end of the article, without text, never inside a caption: a selection that ends beside one there
//   would have no place (sdt-view.ts _rangeToSDTPosition). Text flows again with a zoom, a font, a width: they are placed again.
// - THE LINKS: the words themselves, found under the pointer. Zotero's own links keep their click.
// - THE PREVIEWS are Zotero's popup, which its reader opens there for no link: the picture is drawn from the PDF view, alive behind.
// - Everything is in the page of Reading Mode's own frame and goes with it, when it is left.

import { wvDoMeant, wvDoSaidIn } from "../lib/doc-mentions";
import type { WvDoSpan } from "../lib/doc-mentions";
import { wvDoAll } from "../lib/doc-objects";
import type { WvDocObjects, WvDoMarked, WvDoPlace } from "../lib/doc-objects";
import { wvHtmlEl } from "../lib/dom";
import type { WvOpenWhere } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvSdBlocks, wvSdOver, wvSdPosition, wvSdRange, wvSdRun } from "../lib/sdt-dom";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
import { wvCloneFor } from "../lib/xray";
import { WV_OBJ_PAGE } from "./constants";
import { WV_OLV_MARK_CSS, WV_OLV_MARK_ICON } from "./outline-marks";
import type { OutlineMarksMixin } from "./outline-marks";
import type { OlvPdfView, OlvReader } from "./outline-objects";
import type { OutlineRowsMixin } from "./outline-rows";
import type { PreviewFigureMixin } from "./preview-figure";
import type { ReaderLooksMixin } from "./reader-looks";

const STYLE_ID = "wv-olv-reading-style", LAYER = "wv-olv-reading", HERE = "data-wv-olv-here", OVER = "data-wv-olv-over", UNDER = "wv-olv-under-", LINK = "data-wv-olv-link";
const MOVE = "olvReading:move", LEAVE = "olvReading:leave", CLICK = "olvReading:click", PRESS = "olvReading:press";
const KINDS = ["figure", "table", "equation", "section"] as const;
/** A mark's side and its room to the text, in the article's px. */
const SIZE = 14, GAP = 8;
const CSS = WV_OLV_MARK_CSS + `
:root { ${KINDS.map((k) => "--wv-olv-" + k + ": " + WV_OBJ_PAGE[k][0]).join("; ")}; }
:root[data-color-scheme=dark] { ${KINDS.map((k) => "--wv-olv-" + k + ": " + WV_OBJ_PAGE[k][1]).join("; ")}; }
${KINDS.map((k) => "::highlight(wv-olv-" + k + ") { color: var(--wv-olv-" + k + "); }").join("\n")}
/* Zotero underlines its own links there under the pointer (sdt.scss a.sdt-ref:hover): Weavero's too, and each line has its
   words' color, on Zotero's links also (MJT 2026-12-27 17:58, "The underlines should get the correct colors though"). */
::highlight(${UNDER}plain) { text-decoration: underline; }
${KINDS.map((k) => "::highlight(" + UNDER + k + ") { text-decoration: underline; text-decoration-color: var(--wv-olv-" + k + "); }\na[" + LINK + "=" + k + "]:hover { text-decoration-color: var(--wv-olv-" + k + "); }").join("\n")}
#sdt-content { position: relative; }
.${LAYER} { position: absolute; inset: 0; pointer-events: none; user-select: none; -moz-user-select: none; }
.${LAYER} > .wv-olv-mark { width: ${SIZE}px; height: ${SIZE}px; }
/* No drawing of its own colour: a dark theme turns every svg of the page. */
.${LAYER} > .wv-olv-mark::before { content: ""; display: block; width: 100%; height: 100%; background: currentColor; mask: url("data:image/svg+xml,${encodeURIComponent(WV_OLV_MARK_ICON.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace("currentColor", "#000"))}") center / contain no-repeat; }
.${LAYER} > .wv-olv-mark[hidden] { display: none; }
:root[${OVER}] #sdt-content { cursor: pointer; }
[${HERE}] { outline: 2px solid #71ADFD; outline-offset: 4px; border-radius: 2px; }
`;

type SdtWin = Window & typeof globalThis & { Highlight?: new () => { add(r: Range): void }; CSS: typeof CSS & { highlights?: { set(name: string, h: unknown): void; delete(name: string): void } } };
interface Popup { [k: string]: unknown }
/** Reading Mode's view (sdt-view.ts), waived. */
export interface WvSdtView {
    _iframeWindow?: SdtWin; initializedPromise?: Promise<unknown>;
    _options?: { onSetOverlayPopup?(popup?: unknown): void };
    _overlayPopupDelayer?: { open(ref: unknown, then: () => void): void; close(then: () => void): void };
    toDisplayedRange?(position: unknown): Range | null; setSpotlight?(key: string, position: unknown, ms?: number): void;
    _pushHistoryPoint?(): void; _onManualNavigation?(): void;
}
interface Internal { _primarySDTView?: WvSdtView | null; _secondarySDTView?: WvSdtView | null; _primaryView?: OlvPdfView; _secondaryView?: OlvPdfView; _lastView?: unknown; _state?: { tool?: { type?: string } } }
/** `k`: which of the places where the mention's sentence names it (wvDoSaidIn); `size`: the letters of that place, in all its runs. */
interface Hit { o: WvDoMarked; n: number; k: number; size: number; range: Range }
interface MarkEl extends HTMLElement { _wvOlvO?: WvDoMarked }
interface State { reader: OlvReader; view: WvSdtView; objs: WvDocObjects; colors: boolean; blocks: Map<string, Element>; hits: Map<Element, Hit[]>; marks: MarkEl[]; over: Hit | null; press: Hit | null; box: HTMLElement | null; turn: number; soon: boolean; lit: unknown; stop: () => void }
interface Layer extends HTMLElement { _wvOlvR?: State }

/** What closes each preview this module opened: by reader, then by the view it is over (each half of a split has its own). */
const opened: WeakMap<object, Map<WvSdtView, () => void>> = new WeakMap();

const named = (objs: WvDocObjects): WvDoMarked[] => wvDoAll(objs).filter((o) => o.refs.length > 0);
/** The box of an annotation an event happened on: it lies over the words, in the shadow of the reader's layer (annotation-overlay.tsx). */
const boxOf = (e: Event): HTMLElement | null => { const t = Components.utils.waiveXrays((e as Event & { originalTarget: object }).originalTarget) as HTMLElement | null; return t && t.classList && t.classList.contains("annotation-div") ? t : null; };
/** What an event happened on, as the elements kept here are: the event brings another view of it (an Xray), never equal to them. */
const targetOf = (e: Event): Element | null => { const t = Components.utils.waiveXrays(e.target as object) as Element | null; return t && typeof t.closest === "function" ? t : null; };
const seen = (el: Element | undefined): el is Element => !!el && el.getClientRects().length > 0;

/** The elements that show `o`, its picture (table, equation) first. */
export function wvOlvRmEls(o: Pick<WvDoMarked, "path" | "body">, blocks: ReadonlyMap<string, Element>): Element[] {
    return [...new Set([...o.body, o.path])].map((p) => blocks.get(p)).filter(seen);
}

export class OutlineReadingMixin {
    // The plugin's methods this bundle calls.
    declare _wvDestroyed: boolean;
    declare _wvWireTag: () => string;
    declare _wvOpenWhere: (e: unknown) => WvOpenWhere | null;
    declare _wvReaderPanelNote: (idoc: Document, text: string) => void;
    declare _wvOutlineRmNavigate: (reader: unknown, idoc: unknown, node: unknown) => Promise<void>;
    declare _wvOlvMarks: OutlineMarksMixin["_wvOlvMarks"];
    declare _wvOlvMarkOpen: OutlineMarksMixin["_wvOlvMarkOpen"];
    declare _wvOlvMarkTip: OutlineMarksMixin["_wvOlvMarkTip"];
    declare _wvOlvMarksCame: OutlineMarksMixin["_wvOlvMarksCame"];
    declare _wvOlvFrom: OutlineMarksMixin["_wvOlvFrom"];
    declare _wvOlvJump: OutlineRowsMixin["_wvOlvJump"];
    // A section too: what it draws is `pic`, whatever the kind.
    declare _wvPrevFigDraw: (pv: OlvPdfView, o: WvDoMarked, room: Window) => ReturnType<PreviewFigureMixin["_wvPrevFigDraw"]>;
    declare _wvPrevFigPlace: PreviewFigureMixin["_wvPrevFigPlace"];
    declare _wvOlvMarksOn: OutlineMarksMixin["_wvOlvMarksOn"];
    declare _wvLooksColors: ReaderLooksMixin["_wvLooksColors"];
    declare _wvLooksHover: ReaderLooksMixin["_wvLooksHover"];

    _wvOlvRmIr(reader: OlvReader): Internal | null {
        return reader && reader._internalReader ? Components.utils.waiveXrays(reader._internalReader) as unknown as Internal : null;
    }

    /** The views of Reading Mode that are up, one per half of a split. */
    _wvOlvRmViews(reader: OlvReader): WvSdtView[] {
        const ir = this._wvOlvRmIr(reader);
        return ir ? [ir._primarySDTView, ir._secondarySDTView].filter((v): v is WvSdtView => !!v && !!v._iframeWindow) : [];
    }

    _wvOlvRmLayer(view: WvSdtView): Layer | null {
        const win = view._iframeWindow;
        return win && win.document ? win.document.querySelector("." + LAYER) as Layer | null : null;
    }

    /** Reading Mode may have been turned on or off (refs.ts _wvRefsOnMutations): a view without its marks gets them. */
    _wvOlvRmCheck(reader: OlvReader): void {
        const views = this._wvOlvRmViews(reader);
        for (const v of opened.get(reader)?.keys() || []) if (!views.includes(v)) this._wvOlvRmShut(reader, v);
        if (views.some((v) => !this._wvOlvRmLayer(v))) this._wvOlvMarks(reader).catch((e) => Zotero.logError(e as Error));
    }

    /** Draws in every view of Reading Mode; what is there and right stays. */
    async _wvOlvRm(reader: OlvReader, objs: WvDocObjects): Promise<void> {
        for (const view of this._wvOlvRmViews(reader)) {
            await view.initializedPromise;
            if (this._wvDestroyed) return;
            if (this._wvOlvRmViews(reader).includes(view)) await this._wvOlvRmDraw(reader, view, objs);
        }
    }

    async _wvOlvRmDraw(reader: OlvReader, view: WvSdtView, objs: WvDocObjects): Promise<void> {
        const win = view._iframeWindow as SdtWin, doc = win.document, art = doc.getElementById("sdt-content"), tag = this._wvWireTag(), colors = this._wvLooksColors();
        if (!art || !this._wvOlvMarksOn()) return;
        const had = this._wvOlvRmLayer(view), was = had && had._wvOlvR;
        if (had && was && was.objs === objs && was.colors === colors && had.getAttribute("data-wv-tag") === tag) { was.reader = reader; return; }
        this._wvOlvRmClearIn(view);
        wvInjectStyle(doc, STYLE_ID, CSS);
        const layer = wvHtmlEl(doc, "div", LAYER) as Layer;
        layer.setAttribute("data-wv-tag", tag);
        layer.setAttribute("aria-hidden", "true");
        const st: State = { reader, view, objs, colors, blocks: wvSdBlocks(doc), hits: new Map(), marks: [], over: null, press: null, box: null, turn: 0, soon: false, lit: null, stop: () => {} };
        layer._wvOlvR = st;
        for (const o of named(objs)) {
            const m = wvHtmlEl(doc, "span", "wv-olv-mark", undefined, layer) as MarkEl;
            m.setAttribute("data-kind", o.kind);
            m._wvOlvO = o;
            m.hidden = true;
            st.marks.push(m);
        }
        art.appendChild(layer);
        this._wvOlvRmWire(layer, st, tag);
        this._wvOlvRmPlace(st);
        this._wvOlvMarksCame(reader);
        await this._wvOlvRmWords(layer, st);
    }

    /** The words of each mention: their ranges, in steps of a few ms, then their colours. */
    async _wvOlvRmWords(layer: Layer, st: State): Promise<void> {
        const win = st.view._iframeWindow as SdtWin, lights = st.colors && win.Highlight && win.CSS.highlights ? win.CSS.highlights : null;
        const made = new Map(KINDS.map((k) => [k, lights && win.Highlight ? new win.Highlight() : null] as const));
        let t = Date.now();
        for (const o of named(st.objs)) {
            for (let n = 0; n < o.refs.length; n++) {
                for (const [k, span, size] of wvDoSaidIn(o.refs[n]).flatMap((l, i) => l.map((s) => [i, s, l.reduce((sum, x) => sum + x.to - x.from, 0)] as const))) {
                    const run = wvSdRun(st.blocks, span), range = run && wvSdRange(run, span);
                    if (!run || !range) continue;
                    st.hits.set(run, [...(st.hits.get(run) || []), { o, n, k, size, range }]);
                    made.get(o.kind)?.add(range);
                    const link = lights && range.startContainer.parentElement?.closest("a");
                    if (link) link.setAttribute(LINK, o.kind);
                }
                if (Date.now() - t < 8) continue;
                await wvSleep(0);
                if (this._wvDestroyed || !layer.isConnected || layer._wvOlvR !== st) return;
                t = Date.now();
            }
        }
        if (lights) for (const [k, h] of made) lights.set("wv-olv-" + k, h);
    }

    /** Each mark beside what it stands by, in the article's own px (its zoom is CSS): before a caption's first line, after an equation. */
    _wvOlvRmPlace(st: State): void {
        const win = st.view._iframeWindow as SdtWin, art = win.document.getElementById("sdt-content");
        if (!art) return;
        const host = art.getBoundingClientRect(), z = host.width && art.offsetWidth ? host.width / art.offsetWidth : 1, wide = win.document.documentElement.clientWidth;
        // All that is read, then all that is written.
        const at = st.marks.map((m) => {
            const o = m._wvOlvO as WvDoMarked, eq = o.kind === "equation", els = wvOlvRmEls(o, st.blocks), own = st.blocks.get(o.path);
            const el = eq || !seen(own) ? els[0] : own;
            if (!el) return null;
            const crops = el.querySelectorAll(".sdt-source-crop-page"), box = eq && crops.length ? crops[crops.length - 1] : el, r = box.getBoundingClientRect();
            let y = r.top + r.height / 2;
            if (!eq) {
                // The first letters' line, not the block's: a caption has several.
                const run = el.querySelector("[data-text-index]"), line = run && run.getClientRects()[0];
                y = line ? line.top + line.height / 2 : r.top + SIZE * z / 2;
            }
            const half = SIZE * z / 2, x = eq ? Math.min(wide - half - 2, r.right + GAP * z + half) : Math.max(half + 2, r.left - GAP * z - half);
            return [(x - host.left) / z, (y - host.top) / z];
        });
        st.marks.forEach((m, i) => {
            const p = at[i];
            m.hidden = !p;
            if (p) { m.style.left = p[0] + "px"; m.style.top = p[1] + "px"; }
        });
    }

    _wvOlvRmWire(layer: Layer, st: State, tag: string): void {
        const win = st.view._iframeWindow as SdtWin, doc = win.document, art = doc.getElementById("sdt-content") as HTMLElement;
        const live = () => (layer.isConnected && layer._wvOlvR === st ? wvLivePlugin() as OutlineReadingMixin | null : null);
        const again = () => {
            if (st.soon || !live()) return;
            st.soon = true;
            win.requestAnimationFrame(() => { st.soon = false; const lp = live(); if (lp) lp._wvOlvRmPlace(st); });
        };
        const size = new win.ResizeObserver(again), look = new win.MutationObserver(again);
        size.observe(art);
        look.observe(doc.documentElement, wvCloneFor({ attributes: true, attributeFilter: ["style", "class", "data-page-width"] }, win));
        st.stop = () => { size.disconnect(); look.disconnect(); };
        const markOf = (e: Event) => { const t = targetOf(e); return t && t.closest("." + LAYER + " > .wv-olv-mark") as MarkEl | null; };
        // A press on a mark is the mark's, never the text's.
        for (const type of ["pointerdown", "mousedown"]) layer.addEventListener(type, (e) => { if (markOf(e)) { e.stopPropagation(); e.preventDefault(); } });
        layer.addEventListener("mouseover", (e) => {
            const m = markOf(e), lp = live(), o = m && m._wvOlvO;
            if (m && lp && o) m.setAttribute("title", lp._wvOlvMarkTip(st.reader, o));
        });
        layer.addEventListener("click", (e) => {
            const m = markOf(e), lp = live(), o = m && m._wvOlvO;
            if (!m || !lp || !o || (e as MouseEvent).button !== 0) return;
            e.stopPropagation(); e.preventDefault();
            lp._wvOlvMarkOpen(st.reader, m, o, st.view);
        });
        wvListen(win, MOVE, "mousemove", (e: MouseEvent) => { const lp = live(); if (lp) { const hit = e.buttons ? null : lp._wvOlvRmHit(st, e); if (!e.buttons) lp._wvOlvRmThrough(st, hit ? boxOf(e) || (hit === st.over ? st.box : null) : null); lp._wvOlvRmOver(st, hit); } }, true, tag);
        wvListen(doc.documentElement, LEAVE, "mouseleave", () => { const lp = live(); if (lp) { lp._wvOlvRmThrough(st, null); lp._wvOlvRmOver(st, null); } }, false, tag);
        // The tool as it is before the reader hears the press: its note tool is put away by the press that places the note, whose click
        // would then be a jump (dom-view.tsx _placeNote).
        wvListen(win, PRESS, "pointerdown", (e: PointerEvent) => {
            const lp = live(), hit = lp && e.button === 0 && !boxOf(e) ? lp._wvOlvRmHit(st, e) : null, ir = lp && hit ? lp._wvOlvRmIr(st.reader) : null, tool = ir && ir._state && ir._state.tool;
            st.press = hit && !(tool && tool.type && tool.type !== "pointer") ? hit : null;
            if (!lp || !st.press) return;
            lp._wvOlvFrom(st.reader, st.press);
        }, true, tag);
        wvListen(win, CLICK, "click", (e: MouseEvent) => {
            const lp = live(), hit = lp && e.button === 0 ? lp._wvOlvRmHit(st, e) : null, sel = win.getSelection(), press = st.press;
            st.press = null;
            if (!lp || !hit || !press || press.o !== hit.o || press.n !== hit.n || (sel && !sel.isCollapsed) || (e.target as Element).closest("a")) return;
            e.stopPropagation(); e.preventDefault();
            lp._wvOlvRmOver(st, null);
            lp._wvOlvRmShut(st.reader);
            lp._wvOlvJump(st.reader, hit.o, lp._wvOpenWhere(e) || "here", undefined, st.view);
        }, true, tag);
    }

    /** The mention meant under the pointer. */
    _wvOlvRmHit(st: State, e: MouseEvent): Hit | null {
        const t = boxOf(e) ? (st.view._iframeWindow as SdtWin).document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.closest("[data-text-index]")) : targetOf(e);
        const run = t && t.closest("[data-text-index]"), list = run && st.hits.get(run);
        return wvDoMeant((list || []).filter((h) => wvSdOver(h.range.getClientRects() || [], e.clientX, e.clientY)), (h) => h.size);
    }

    /** While the pointer is on a mention under an annotation, the annotation's box lets it through, as the reader's own do over its links
     *  (annotation-overlay.tsx interactiveRects): the words have the press, and what was selected goes as at any press on the text. */
    _wvOlvRmThrough(st: State, box: HTMLElement | null): void {
        if (st.box === box) return;
        if (st.box) st.box.style.removeProperty("pointer-events");
        st.box = box;
        if (box) box.style.setProperty("pointer-events", "none", "important");
    }

    /** The pointer came to `hit`, or left the words (null): the hand, and the preview. */
    _wvOlvRmOver(st: State, hit: Hit | null): void {
        const was = st.over;
        // Asked again at each move while its preview stands: the reader forgets a close when the pointer was meanwhile on the picture or
        // on the toolbar (popup-delayer.js _outside).
        if (!hit && !was && opened.get(st.reader)?.has(st.view)) this._wvOlvRmLeave(st);
        if (was === hit) return;
        st.over = hit;
        // The words of one place may be in two runs; another place of the same mention has the same preview, and its own underline.
        if (was && hit && was.o === hit.o && was.n === hit.n) { if (was.k !== hit.k) this._wvOlvRmUnder(st, hit); return; }
        const win = st.view._iframeWindow as SdtWin, wait = st.view._overlayPopupDelayer, turn = ++st.turn, Cu = Components.utils;
        win.document.documentElement.toggleAttribute(OVER, !!hit);
        this._wvOlvRmUnder(st, hit);
        const ir = this._wvOlvRmIr(st.reader);
        if (!wait || !this._wvLooksHover(ir && ir._state)) return;
        if (!hit) { this._wvOlvRmLeave(st); return; }
        wait.open(wvCloneFor({}, win), Cu.exportFunction(() => {
            const lp = wvLivePlugin() as OutlineReadingMixin | null;
            if (lp && st.turn === turn) lp._wvOlvRmPreview(st, hit, () => st.turn === turn).catch((e) => Zotero.logError(e as Error));
        }, win) as () => void);
    }

    /** The preview goes in a moment, unless the pointer comes to a word again. */
    _wvOlvRmLeave(st: State): void {
        const wait = st.view._overlayPopupDelayer, turn = st.turn;
        if (wait) wait.close(Components.utils.exportFunction(() => { const lp = wvLivePlugin() as OutlineReadingMixin | null; if (lp && st.turn === turn) lp._wvOlvRmShut(st.reader, st.view); }, st.view._iframeWindow as SdtWin) as () => void);
    }

    /** The words of the place `hit` underlined, those of no other; what is in a link of Zotero's has its underline. */
    _wvOlvRmUnder(st: State, hit: Hit | null): void {
        const win = st.view._iframeWindow as SdtWin, lights = win.CSS.highlights;
        if (!win.Highlight || !lights) return;
        const name = UNDER + (hit && st.colors ? hit.o.kind : "plain");
        for (const k of [...KINDS, "plain"]) lights.delete(UNDER + k);
        if (!hit) return;
        const h = new win.Highlight();
        for (const x of [...st.hits.values()].flat()) {
            const at = x.range.startContainer.parentElement;
            if (x.o === hit.o && x.n === hit.n && x.k === hit.k && !(at && at.closest("a"))) h.add(x.range);
        }
        lights.set(name, h);
    }

    /** Zotero's popup with what `hit` names, once it is drawn and if it is still wanted. */
    async _wvOlvRmPreview(st: State, hit: Hit, wanted: () => boolean): Promise<void> {
        const reader = st.reader, ir = this._wvOlvRmIr(reader), rwin = reader._iframeWindow, win = st.view._iframeWindow as SdtWin;
        const pv = ir && (st.view === ir._secondarySDTView ? ir._secondaryView : ir._primaryView), set = st.view._options;
        if (!pv || !rwin || !set || !set.onSetOverlayPopup) return;
        const pic = await this._wvPrevFigDraw(pv, hit.o, win);
        // Scrolled or left meanwhile: nothing of it any more.
        if (!pic || !wanted() || this._wvDestroyed || !this._wvOlvRmViews(reader).includes(st.view)) return;
        const r = hit.range.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > win.innerHeight) return;
        const popup = Components.utils.waiveXrays(wvCloneFor({ type: "internal-link", rect: [r.left, r.top, r.right, r.bottom], image: pic.image, width: pic.width, height: pic.height, x: pic.x, y: pic.y, _wvFigure: true }, rwin)) as Popup;
        this._wvPrevFigPlace(reader, st.view, popup);
        this._wvOlvRmShut(reader);   // the other half's
        set.onSetOverlayPopup(popup);
        opened.set(reader, new Map([[st.view, () => set.onSetOverlayPopup?.()]]));
    }

    /** The previews this module opened go, or the one over `view`: the reader leaves it there when Reading Mode is turned off. */
    _wvOlvRmShut(reader: OlvReader, view?: WvSdtView): void {
        const all = opened.get(reader);
        for (const [v, shut] of all || []) {
            if (view && v !== view) continue;
            all?.delete(v);
            try { shut(); }
            catch (e) { Zotero.logError(e as Error); }
        }
    }

    /** Goes to `to` in Reading Mode; false when the half that is to act does not show it (outline-rows.ts _wvOlvJump). `view`: the half a
     *  mark or a word was pressed in; without one, the half last used. */
    _wvOlvRmGo(reader: OlvReader, to: WvDoPlace & { spans?: WvDoSpan[]; path?: string; body?: string[] }, view?: unknown): boolean {
        const views = this._wvOlvRmViews(reader), ir = this._wvOlvRmIr(reader);
        if (!views.length || !ir) return false;
        const v = views.find((x) => x === view) || views.find((x) => x === ir._lastView) || (view || (ir._secondaryView && ir._lastView) ? null : views[0]);
        const win = v && v._iframeWindow, idoc = reader._iframeWindow && reader._iframeWindow.document;
        if (!v || !win || !idoc) return false;
        const layer = this._wvOlvRmLayer(v), st = layer && layer._wvOlvR, blocks = st ? st.blocks : wvSdBlocks(win.document);
        const go = (top: number, bottom: number) => {
            if (v._onManualNavigation) v._onManualNavigation();
            // A quarter down, as the outline's own places; all of it in sight where it fits.
            const H = win.innerHeight, y = Math.max(16, Math.min(H * 0.25, H - (bottom - top) - 16));
            win.scrollTo(win.scrollX, Math.max(0, win.scrollY + top - y));
            if (v._pushHistoryPoint) v._pushHistoryPoint();
        };
        if (to.spans && to.spans.length) {
            const ranges = to.spans.map((s) => { const run = wvSdRun(blocks, s); return run && wvSdRange(run, s); }).filter((r): r is Range => !!r && (r.getClientRects() || []).length > 0);
            if (ranges.length) {
                const a = ranges[0].getBoundingClientRect(), z = ranges[ranges.length - 1].getBoundingClientRect();
                go(a.top, Math.max(a.bottom, z.bottom));
                this._wvOlvRmLight(v, to.spans);
                return true;
            }
        }
        else if (to.path) {
            const els = wvOlvRmEls({ path: to.path, body: to.body || [] }, blocks), rs = els.map((e) => e.getBoundingClientRect());
            if (els.length) {
                go(Math.min(...rs.map((r) => r.top)), Math.max(...rs.map((r) => r.bottom)));
                for (const el of win.document.querySelectorAll("[" + HERE + "]")) el.removeAttribute(HERE);
                els[0].setAttribute(HERE, "");
                if (st) { wvClearTimeout(st.lit); st.lit = wvTimeout(() => { if (els[0].isConnected) els[0].removeAttribute(HERE); }, 2000); }
                else wvTimeout(() => els[0].removeAttribute(HERE), 2000);
                return true;
            }
        }
        else { this._wvOutlineRmNavigate(reader, idoc, { title: "", position: { pageIndex: to.page, rects: [Array.from(to.rect)] } }).catch((e) => Zotero.logError(e as Error)); return true; }
        this._wvReaderPanelNote(idoc, wvStr("weavero-outline-note-rm-not-found"));
        return true;
    }

    /** The reader's own light on the words of `spans`. A place it cannot show would stay set and stop its annotations being drawn
     *  (dom-view.tsx setSpotlight): it is tried first. */
    _wvOlvRmLight(v: WvSdtView, spans: readonly WvDoSpan[]): void {
        const at = wvSdPosition(spans);
        if (!at || !v.setSpotlight || !v.toDisplayedRange) return;
        try {
            const pos = wvCloneFor(at, v._iframeWindow);
            if (v.toDisplayedRange(pos)) v.setSpotlight("Navigation", pos);
        }
        catch (e) {
            Zotero.logError(e as Error);
            v.setSpotlight("Navigation", null);
        }
    }

    _wvOlvRmClear(reader: OlvReader): void {
        this._wvOlvRmShut(reader);
        for (const v of this._wvOlvRmViews(reader)) this._wvOlvRmClearIn(v);
    }

    _wvOlvRmClearIn(view: WvSdtView): void {
        const win = view._iframeWindow, layer = this._wvOlvRmLayer(view);
        if (!win) return;
        if (layer) {
            const st = layer._wvOlvR;
            if (st) { st.turn++; this._wvOlvRmThrough(st, null); st.stop(); wvClearTimeout(st.lit); }
            delete layer._wvOlvR;
            layer.remove();
        }
        const lights = win.CSS && win.CSS.highlights, doc = win.document;
        if (lights) for (const k of [...KINDS, "plain"]) { lights.delete("wv-olv-" + k); lights.delete(UNDER + k); }
        for (const key of [MOVE, PRESS, CLICK]) wvUnlisten(win, key);
        wvUnlisten(doc.documentElement, LEAVE);
        doc.documentElement.removeAttribute(OVER);
        for (const el of doc.querySelectorAll("[" + HERE + "]")) el.removeAttribute(HERE);
        for (const el of doc.querySelectorAll("[" + LINK + "]")) el.removeAttribute(LINK);
        wvRemoveStyle(doc, STYLE_ID);
    }
}

const _outlineReadingDescriptors = Object.getOwnPropertyDescriptors(OutlineReadingMixin.prototype);
delete (_outlineReadingDescriptors as { constructor?: unknown }).constructor;
export const outlineReadingMethods = _outlineReadingDescriptors;
