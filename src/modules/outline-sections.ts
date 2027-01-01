// Module: the sections the text names, and how many places name each line of the Outline tab (branch seclinks369, MJT 2026-12-30 11:20,
// "links to other sections are not handled yet"; 11:36, "OK as you recommend").
//
// - A SECTION IS TREATED LIKE A FIGURE: the words that name it, the mark by its heading, the links, the previews are those of the figures
//   (outline-marks.ts, outline-links.ts, outline-reading.ts), which take what is found here (_wvOlvSecsRead, lib/doc-sections.ts).
// - The headings are those of the document, from its structure data, never an outline the user edited: a line renamed, moved or deleted
//   breaks no link.
// - THE COUNT on a line of the Outline tab, between its title and its page: Zotero's cite drawing and a number, on the lines the text names
//   alone. A click lists the places, as the mark in the page does; the rest of the line does what it did. A figure's, a table's and an
//   equation's line has it from the start (outline-lines.ts olvOne); a section's comes once the text is read, on the line that stands
//   where the heading does (wvDsRows), whatever the user calls it.
import { wvDsBest, wvDocSectionSteps, wvDsRows } from "../lib/doc-sections";
import { wvDoAll } from "../lib/doc-objects";
import type { WvDocObjects, WvDoMarked } from "../lib/doc-objects";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvListen } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import type { WvOlSdt } from "../lib/outline-sdt";
import { wvSleep } from "../lib/timers";
import { WV_OBJ_THEMED } from "./constants";
import { WV_OLV_MARK_ICON } from "./outline-marks";
import type { OutlineMarksMixin } from "./outline-marks";
import type { OlvReader, OlvRow, OlvState } from "./outline-objects";
import type { OutlineReadingMixin } from "./outline-reading";
import type { OutlineRowsMixin } from "./outline-rows";
import type { PreviewFigureMixin } from "./preview-figure";

const COUNT = "wv-olv-named", KINDS = ["section", "figure", "table", "equation"] as const;
/** What is known of a reader's document for one state of its structure data (preview-figure.ts). */
export interface WvOlvKnown { stamp: string; objs: Promise<WvDocObjects | null> }
/** Those whose sections are being read. */
const busy: WeakSet<WvOlvKnown> = new WeakSet();
/** The open reader of this number. */
export const openReader = (id: string): OlvReader | undefined => (id ? ((Zotero.Reader as unknown as { _readers?: Array<OlvReader & { _instanceID?: string }> })._readers || []).find((r) => r._instanceID === id && !!r._internalReader) : undefined);
/** How long the text is read at a time (ms). */
const SLICE = 8;
/** Is there a page yet: how often it is asked, and until when (ms). */
const LOOK = 50, LATEST = 10000;
interface PdfView { _iframeWindow?: { PDFViewerApplication?: { pdfViewer?: { _pages?: ArrayLike<{ renderingState?: number }> } } } }
type OutlineRow = HTMLElement & { _wvOl?: { index: number; curatedView: boolean; entry: unknown } };
interface CountEl extends HTMLElement { _wvOlvO?: WvDoMarked }

export const WV_OLV_COUNT_CSS = [
    "." + COUNT + "{flex:0 0 auto;align-self:center;display:inline-flex;align-items:center;gap:3px;margin-inline-start:4px;padding:0 2px;border-radius:3px;cursor:pointer;"
        + "font-size:var(--wv-outline-fs,.6875rem);font-weight:normal;font-variant-numeric:tabular-nums;color:var(--fill-secondary,inherit);}",
    "." + COUNT + ":hover{background:var(--fill-quarternary,rgba(127,127,127,.2));color:var(--fill-primary,inherit);}",
    "." + COUNT + " svg{flex:0 0 auto;display:block;width:12px;height:12px;opacity:.8;}",
    ...KINDS.map((k) => "." + COUNT + "[data-kind=" + k + "] svg{color:" + WV_OBJ_THEMED[k] + ";}"),
];

/** The count of `o`, for its line; null when nothing names it. */
export function olvCount(idoc: Document, o: WvDoMarked): HTMLElement | null {
    if (!o.refs.length) return null;
    const el = wvHtmlEl(idoc, "span", COUNT) as CountEl, head = wvStr("weavero-olv-mentions-head", { count: o.refs.length });
    el._wvOlvO = o;
    el.setAttribute("data-kind", o.kind);
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", head);
    el.setAttribute("title", head);
    el.innerHTML = WV_OLV_MARK_ICON;
    wvHtmlEl(idoc, "span", undefined, String(o.refs.length), el);
    return el;
}
/** What the count on a line is of; null without one. */
export const olvCountOf = (row: Element): WvDoMarked | null => { const el = row.querySelector(":scope > ." + COUNT) as CountEl | null; return (el && el._wvOlvO) || null; };
/** The count an event of a list happened on. */
export const olvCountAt = (e: Event): HTMLElement | null => (e.target as Element).closest("." + COUNT) as HTMLElement | null;

export class OutlineSectionsMixin {
    // The plugin's methods this bundle calls (reader-panels.ts, outline-objects.ts, outline-marks.ts, preview-figure.ts, cite-preview.ts).
    declare _wvDestroyed: boolean;
    declare _wvWireTag: () => string;
    declare _wvCpLeave: (anchor?: Element | null) => void;
    /** Of the last document read: the ms, the slices, the longest of them (the tests and a slow opening's log). */
    declare _wvOlvSecsSays: { ms: number; slices: number; longest: number };
    declare _wvReaderAtt: (reader: unknown) => { att: { id: number } } | null;
    declare _wvRefsViews: (reader: unknown) => PdfView[];
    declare _wvDlOutlineSaved: (att: unknown) => Promise<WvOlSdt | null>;
    declare _wvOlvRead: (id: number, gone: () => boolean) => Promise<unknown>;
    declare _wvOlvRmViews: OutlineReadingMixin["_wvOlvRmViews"];
    declare _wvOlvMarks: OutlineMarksMixin["_wvOlvMarks"];
    declare _wvOlvSecsCame: (reader: OlvReader) => Promise<void>;
    declare _wvOlvMenuPlaces: OutlineRowsMixin["_wvOlvMenuPlaces"];
    declare _wvOutlineShowEntryMenu: (reader: unknown, idoc: Document, ev: { target: Element; clientX: number; clientY: number }, entry: unknown, index: number, curatedView: boolean) => void;
    declare _wvOlvPlaceOf: (e: OlvState["entries"][number], st: OlvState) => { page: number; rect: [number, number, number, number] } | null;
    declare _wvOlvMarkTip: OutlineMarksMixin["_wvOlvMarkTip"];
    declare _wvOlvMarkOpen: OutlineMarksMixin["_wvOlvMarkOpen"];
    declare _wvPrevFigObjs: PreviewFigureMixin["_wvPrevFigObjs"];

    /** The sections of the document of `reader`, after its figures and never in their way: `had` (preview-figure.ts), what is known of it, gets them,
     *  the text read in slices that give the thread back. It ends when the
     *  reader closes: it holds its number alone, looked up among the open ones at each step (no WeakRef: Gecko's cycle collector follows one,
     *  test/reader-leak.spec.js). Then the page is marked again, with what stood there where it stood.
     *  `text`: the structure read for the figures, read once for both; let go when the reader closes. `page`: the first page, which comes before. */
    _wvOlvSecsLater(reader: OlvReader, had: WvOlvKnown, text: Promise<unknown>, page: Promise<void>): void {
        if (busy.has(had)) return;
        busy.add(had);
        const at = this._wvReaderAtt(reader);
        this._wvOlvSecsRead(String((reader as { _instanceID?: string })._instanceID || ""), had, at && at.att, text, page).catch((e) => Zotero.logError(e as Error)).finally(() => busy.delete(had));
    }

    async _wvOlvSecsRead(id: string, had: WvOlvKnown, att: { id: number } | null, text: Promise<unknown> | null = null, page: Promise<void> | null = null): Promise<void> {
        const objs = await had.objs.catch(() => null);   // ignored: who asked for the figures logs it
        const gone = () => this._wvDestroyed || !openReader(id);
        if (!objs || objs.sections || !att || gone()) return;
        await page;
        if (gone()) return;
        // The outline where it is there already: read by the Outline tab, or saved. Else the headings the document prints: a first opening
        // starts no worker and writes no file for them (_wvDlOutline would).
        let data: WvOlSdt | null = null;
        try { const r = openReader(id) as { _wvOutlineSdt?: { stamp: string; data: WvOlSdt | null } } | undefined, kept = r && r._wvOutlineSdt; if (kept && kept.stamp === had.stamp) data = kept.data; }
        catch (_) { data = null; }   // ignored: an earlier instance's, a dead object (reader-panels.ts _wvOutlineSdtFor)
        data = data || await this._wvDlOutlineSaved(att);
        if (gone()) return;
        const s = await (text ?? this._wvOlvRead(att.id, gone));
        text = null;
        if (!s) return;
        const says = { ms: 0, slices: 0, longest: 0 };
        let from = Date.now();
        const steps = wvDocSectionSteps(s, wvDsBest(data, s));
        let x: IteratorResult<void, WvDoMarked[]> = { done: false, value: undefined };
        for (;;) {
            while (!x.done && Date.now() - from < SLICE) x = steps.next();
            const ms = Date.now() - from;
            says.ms += ms; says.slices++; says.longest = Math.max(says.longest, ms);
            if (x.done) break;
            await wvSleep(0);
            if (gone()) return;
            from = Date.now();
        }
        this._wvOlvSecsSays = says;
        Zotero.debug("[Weavero] outline sections: " + att.id + " has " + x.value.length + " named in the text (" + says.ms + " ms in " + says.slices + " slices, the longest " + says.longest + " ms)");
        if (!x.value.length) { objs.sections = []; return; }
        // Another object: what is drawn is known by it (outline-marks.ts, outline-reading.ts). The figures in it are the same.
        had.objs = Promise.resolve({ ...objs, sections: x.value });
        const now = openReader(id);
        if (!now) return;
        await this._wvOlvMarks(now);
        await this._wvOlvSecsCame(now);
    }

    /** Has a PDF view of `reader` a page drawn, or is Reading Mode up, which may draw none? */
    _wvOlvDrawn(reader: OlvReader | undefined): boolean {
        return !!reader && (this._wvOlvRmViews(reader).length > 0 || this._wvRefsViews(reader).some((v) => {
            const app = v._iframeWindow && v._iframeWindow.PDFViewerApplication, pages = app && app.pdfViewer && app.pdfViewer._pages;
            return !!pages && Array.from(pages).some((p) => p.renderingState === 3);
        }));
    }

    /** Waits until the reader numbered `id` shows a page, or is `gone()`. A tab in the background may draw none: ten seconds, then all the same. */
    async _wvOlvPageThere(id: string, gone: () => boolean): Promise<void> {
        for (let i = 0; id && i < LATEST / LOOK && !this._wvOlvDrawn(openReader(id)); i++) { await wvSleep(LOOK); if (gone()) return; }
    }

    /** The counts on the sections' lines, in the outline and in the graphical list; those there and right stay. */
    async _wvOlvCounts(reader: OlvReader, st: OlvState): Promise<void> {
        // Now: the figures' lines have their counts at once.
        for (const list of (st.view && st.view.querySelectorAll(".wv-outline-list, .wv-olv-list")) || []) this._wvOlvCountWire(reader, list);
        const objs = (reader._type || "pdf") === "pdf" ? await this._wvPrevFigObjs(reader) : null, view = st.view;
        if (this._wvDestroyed || !view || !view.isConnected) return;
        const at = wvDsRows((objs && objs.sections) || [], st.entries.map((e) => ({ title: e.title || "", at: this._wvOlvPlaceOf(e, st) })));
        for (const row of view.querySelectorAll(".wv-outline-row, .wv-olv-sec") as NodeListOf<OlvRow & { _wvOl?: { index: number } }>) {
            // By its place among the entries: they are new objects at every render.
            const i = row._wvOl ? row._wvOl.index : row._wvOlvSec ? Number(row._wvOlvSec.key.slice("section".length)) : -1, o = at.get(i), had = row.querySelector(":scope > ." + COUNT) as CountEl | null;
            if (had && had._wvOlvO === o) continue;
            if (had) had.remove();
            const el = o && olvCount(row.ownerDocument, o);
            if (el) row.insertBefore(el, row.querySelector(":scope > :is(.wv-outline-page, .wv-olv-page)"));
        }
    }

    /** One set of listeners on a list, which outlives its rows. */
    _wvOlvCountWire(reader: OlvReader, list: Element): void {
        const live = () => wvLivePlugin() === this && !this._wvDestroyed, tag = this._wvWireTag();
        // Capture: before the line's own click.
        wvListen(list, "lazy:olv-count-click", "click", (e: MouseEvent) => {
            const el = olvCountAt(e) as CountEl | null;
            if (!el || !live()) return;
            e.stopPropagation(); e.preventDefault();
            this._wvOlvCountOpen(reader, el).catch((er) => Zotero.logError(er as Error));
        }, true, tag);
        wvListen(list, "lazy:olv-count-over", "mouseover", (e: MouseEvent) => {
            const el = olvCountAt(e) as CountEl | null, o = el && el._wvOlvO;
            // No tooltip: it is set aside while the count's menu is open (refs.ts refsTipAside).
            if (el && o && live() && el.hasAttribute("title")) el.setAttribute("title", this._wvOlvMarkTip(reader, o));
        }, false, tag);
    }

    /** In the menu of the outline's row of `entry`, the places where the text names that section, as a figure's line has them. */
    _wvOlvRowPlaces(reader: OlvReader, idoc: Document, menu: HTMLElement, entry: unknown, close: () => void): void {
        const row = ([...idoc.querySelectorAll(".wv-outline-row")] as OutlineRow[]).find((r) => !!r._wvOl && r._wvOl.entry === entry), named = row && olvCountOf(row);
        if (!named) return;
        menu.className = "wv-olv-menu";   // its width: a sentence wraps
        this._wvOlvMenuPlaces(reader, idoc, menu, named, close);
        menu.style.maxHeight = (idoc.defaultView as Window).innerHeight - 20 + "px";
        menu.style.overflowY = "auto";
    }

    /** The menu key on the outline's row with the cursor, as on a figure's line (outline-lines.ts _wvOlvLineKey). True: it was that. */
    _wvOlvRowMenuKey(reader: OlvReader, idoc: Document, view: Element, e: KeyboardEvent): boolean {
        if (e.key !== "ContextMenu" && !(e.key === "F10" && e.shiftKey)) return false;
        const row = view.querySelector(".wv-outline-list > .wv-outline-row.wv-outline-active") as OutlineRow | null, ol = row && row._wvOl;
        if (!row || !ol || !(view.contains(e.target as Node) || view.contains(idoc.activeElement))) return false;
        e.preventDefault(); e.stopPropagation();
        const r = row.getBoundingClientRect();
        this._wvOutlineShowEntryMenu(reader, idoc, { target: row, clientX: r.left + 12, clientY: r.top + 12 }, ol.entry, ol.index, ol.curatedView);
        return true;
    }

    /** The places that name what the count `el` is of. The page's marks have objects of their own, of the same structure: theirs know which place one
     *  came from. */
    async _wvOlvCountOpen(reader: OlvReader, el: CountEl): Promise<void> {
        const o = el._wvOlvO, objs = o && await this._wvPrevFigObjs(reader);
        if (!o || this._wvDestroyed || !el.isConnected) return;
        this._wvCpLeave(el.closest(".wv-outline-obj, .wv-olv-row"));   // no picture over the menu
        const mine = objs && wvDoAll(objs).find((x) => x.kind === o.kind && x.num === o.num && x.page === o.page && x.rect.join() === o.rect.join());
        this._wvOlvMarkOpen(reader, el, mine || o, undefined, true);
    }
}

const _outlineSectionsDescriptors = Object.getOwnPropertyDescriptors(OutlineSectionsMixin.prototype);
delete (_outlineSectionsDescriptors as { constructor?: unknown }).constructor;
export const outlineSectionsMethods = _outlineSectionsDescriptors;
