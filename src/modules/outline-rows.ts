// Module: what a row of the Outline tab's figures, tables and equations says and does, beside its
// picture (modules/outline-objects.ts, the list around it; branch figout, MJT 2026-12-27):
//
// - its label and the page.
// - its MENTIONS (lib/doc-mentions.ts): a column at its right, always there, "Mentions · N" and the pages, as the
//   "Cited on · N" beside a reference's card (14:39, "I wanted to get the mentions on the right side, in the same way
//   as for the references"; its mockup, 14:42: "Yes"). Pointing at a page shows the picture of its place, a click goes
//   to its line. Under the words where the entry is narrow. The right-click menu has the sentences.
// - the CAPTION from its start, always under the picture, two lines of it, "Show More" when that cuts it
//   (12:14, "Always keep the caption below. 2 lines is enough before expanding").
// - the WORK IT IS TAKEN FROM, in the caption's own words (lib/doc-source.ts; 07:34, "recognize when a
//   figure is taken from another paper"). A click opens the cited paper when it is in a library, else
//   shows its entry in the reference list. Which of the two is looked up after the rows are drawn, and
//   again at the click: the index may still be building.
//
// What is unfolded is kept for the session, by document. Every control in a row is a [data-wv-olv]
// element: Tab goes from the row through them, and a click on one is never the row's.

import type { WvDocObject, WvDoMarked, WvDoMention, WvDoPlace, WvDoRect } from "../lib/doc-objects";
import type { WvDoSourceCite } from "../lib/doc-source";
import { wvHtmlEl } from "../lib/dom";
import type { WvOpenWhere } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvRefCitesLines } from "../lib/ref-cites";
import { wvLivePlugin } from "../lib/live";
import { wvOlvAside, wvOlvCaption, wvOlvCols, wvOlvPlaces, wvOlvShareOf, wvOlvSnip, wvOlvWhole } from "../lib/olv-views";
import { wvCpToView } from "../lib/cite-preview";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
import { wvCpFree } from "./cite-preview";
import { wvOlvWords } from "./outline-marks";
import type { OlvPdfView, OlvReader, OlvRow, OlvState } from "./outline-objects";
import { olvSizeNow } from "./outline-pictures";
import { olvCountOf } from "./outline-sections";
import type { OutlinePicturesMixin } from "./outline-pictures";
import type { OutlineReadingMixin } from "./outline-reading";

/** The menu's id (reader-panels.ts RP_BM_CTX_ID). */
const CTX_ID = "wv-bm-reader-ctxmenu";
/** The column of the mentions, and the entry's width (px) under which it goes below the words. */
const REFS_W = 92, BELOW = 200;

const LINES = (n: number) => "display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:" + n + ";overflow:hidden;overflow-wrap:anywhere;";

/** The rows' words, part of the views' styles (outline-objects.ts WV_OLV_CSS). A link has the colours
 *  of Weavero's reference links (refs.ts `.wv-refs-url`). */
export const WV_OLV_ROW_CSS = [
    ".wv-olv-line{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:6px;}",
    ".wv-olv-label{flex:1 0 auto;max-width:100%;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
    ".wv-olv-page{flex:0 0 auto;margin-inline-start:auto;opacity:.5;white-space:nowrap;}",
    ".wv-olv-title{" + LINES(2) + "}",
    ".wv-olv-title.wv-olv-open{display:block;-webkit-line-clamp:none;overflow:visible;}",
    ".wv-olv-btn{flex:0 0 auto;margin:0;padding:0 3px;border:none;border-radius:3px;background:none;color:var(--fill-secondary,inherit);font:inherit;cursor:pointer;white-space:nowrap;}",
    ".wv-olv-btn[hidden]{display:none;}",
    ".wv-olv-btn:is(:hover,[aria-haspopup][aria-expanded=true]){background:var(--fill-quarternary,rgba(127,127,127,.2));color:var(--fill-primary,inherit);}",
    ".wv-olv-btn.wv-olv-under{display:block;margin-inline-start:-3px;}",
    ".wv-olv-btn.wv-olv-under[hidden]{display:none;}",
    // An entry with its picture: a card, its mentions a lighter column at its end, never higher than the rest (they scroll).
    ".wv-olv-card{padding:0;margin-bottom:6px;overflow:hidden;background:var(--fill-quinary,rgba(127,127,127,.12));}",
    ".wv-olv-card.wv-olv-cited{display:grid;grid-template-columns:minmax(0,1fr) " + REFS_W + "px;}",
    ".wv-olv-card > .wv-olv-pic{grid-column:1;margin:4px 4px 0;}",
    ".wv-olv-card > .wv-olv-words{grid-column:1;padding:4px 6px 5px;}",
    ".wv-olv-refs{grid-column:2;grid-row:1 / span 2;position:relative;min-height:calc(2em + var(--wv-olv-n) * 1.7em);background:var(--fill-quarternary,rgba(127,127,127,.2));cursor:default;}",
    ".wv-olv-refs > div{position:absolute;inset:0;display:flex;flex-direction:column;padding:5px 2px 3px 5px;box-sizing:border-box;}",
    ".wv-olv-refs-head{flex:0 0 auto;padding:0 3px 3px;font-weight:600;color:var(--fill-secondary,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
    ".wv-olv-refs-list{flex:1 1 auto;min-height:0;overflow:hidden auto;scrollbar-width:thin;display:flex;flex-direction:column;align-items:stretch;}",
    ".wv-olv-btn.wv-olv-ref{padding:1px 3px;color:var(--fill-primary,inherit);text-align:start;}",
    ".wv-olv-card.wv-olv-below{grid-template-columns:minmax(0,1fr);}",
    ".wv-olv-below > .wv-olv-refs{grid-column:1;grid-row:auto;min-height:0;}",
    ".wv-olv-below > .wv-olv-refs > div{position:static;}",
    ".wv-olv-below > .wv-olv-refs .wv-olv-refs-list{flex-flow:row wrap;max-height:5.1em;}",
    ".wv-olv-src{margin-top:2px;color:var(--fill-secondary,inherit);overflow-wrap:anywhere;}",
    ".wv-olv-link{cursor:pointer;text-decoration:underline;color:var(--wv-link-zotero,#8b4513);}",
    ".wv-olv-link.wv-olv-web{color:var(--wv-link-http,#1a73e8);}",
    "[data-wv-olv]:focus:not(:focus-visible){outline:none;}",
    "[data-wv-olv]:focus-visible{outline:2px solid var(--color-accent,#5e6ad2);outline-offset:-1px;}",
    // The mentions in the right-click menu: the page, then two lines of the sentence.
    "#" + CTX_ID + ".wv-olv-menu{box-sizing:border-box;max-width:min(420px, calc(100vw - 12px));}",
    "#" + CTX_ID + " .wv-ctx-item.wv-olv-saying{align-items:flex-start;white-space:normal;}",
    "#" + CTX_ID + " .wv-olv-saying > span:nth-child(2){flex:0 0 auto;white-space:nowrap;opacity:.7;}",
    "#" + CTX_ID + " .wv-olv-said{flex:1 1 0;min-width:0;" + LINES(2) + "}",
];

/** What the user unfolded in a document, by the rows' keys: the captions. */
export interface OlvFolds { full: Set<string> }
const folds: Map<string, OlvFolds> = new Map();
export function olvFoldsOf(doc: string): OlvFolds {
    let f = folds.get(doc);
    if (!f) { f = { full: new Set() }; if (doc) folds.set(doc, f); }
    return f;
}

const MENTION = "[data-wv-olv=mention]";
/** The controls of a row in their order, those out of sight aside. The mentions are one, the arrows go along them (olvAlong). */
export const olvStops = (row: Element): HTMLElement[] => {
    const on = row.querySelector(MENTION + ":focus") || row.querySelector(MENTION);
    return ([...row.querySelectorAll("[data-wv-olv]")] as HTMLElement[]).filter((e) => !e.hidden && (!e.matches(MENTION) || e === on));
};
/** Where a key goes from the mention `el` in its column: itself at the end; null when it is no mention, or no such key. */
export function olvAlong(el: Element | null, key: string): HTMLElement | null {
    const all = el && el.matches(MENTION) ? [...(el.parentNode as Element).children] as HTMLElement[] : [], i = all.indexOf(el as HTMLElement), n = all.length - 1;
    const to = ({ ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n } as Record<string, number>)[key];
    return n < 0 || to === undefined ? null : all[Math.max(0, Math.min(n, to))];
}

interface OlvCiteEl extends HTMLElement { _wvOlvCite?: WvDoSourceCite }
/** A page of the mentions' column: which of the row's mentions. */
interface OlvRefEl extends HTMLElement { _wvOlvN?: number }
/** Of refs.ts WvRefsHit. `amb`: several works fit the reference; `book`: it is a chapter of this one. */
interface OlvPages { container: HTMLElement; _pages?: ArrayLike<{ div: HTMLElement; viewport: { transform: ArrayLike<number> } }> }
interface OlvHit { ids: number[]; pdf: boolean; amb?: number[]; book?: boolean }
interface OlvRef { text: string; pageIndex: number; rect: number[] | null }
/** Is a folded caption cut? */
const olvCut = (t: Element): boolean => t.scrollHeight > t.clientHeight + 1;
/** The button under a folded caption and its tooltip, the whole of it: only while the text is cut. */
function olvCaptionCut(t: Element, on: boolean): void {
    const row = t.closest(".wv-olv-row") as OlvRow | null, more = row && row.querySelector("[data-wv-olv=caption]") as HTMLElement | null;
    if (more) more.hidden = !on;
    if (on && row && row._wvOlv) t.setAttribute("title", row._wvOlv.o.caption); else t.removeAttribute("title");
}
const isWeb = (c: WvDoSourceCite): boolean => !!c.url && /^https?:\/\//i.test(c.url);

export class OutlineRowsMixin {
    // The plugin's methods this bundle calls (modules/outline-objects.ts, reader-panels.ts, refs.ts, open-where.ts).
    declare _wvOlvRmGo: OutlineReadingMixin["_wvOlvRmGo"];
    declare _wvHalf: (reader: unknown) => { view: unknown; rm: boolean; second: boolean };
    declare _wvOlvRmIr: OutlineReadingMixin["_wvOlvRmIr"];
    declare _wvDestroyed: boolean;
    declare _wvReaderAtt: (reader: unknown) => { libraryID: number; itemKey: string; att: { id: number } } | null;
    declare _wvBmPageLabelFor: (att: unknown, pageIndex: number) => string;
    declare _wvOpenWhere: (e: unknown) => WvOpenWhere | null;
    declare _wvJumpToRect: (pv: unknown, page: number, rects: number[][], o: { mark?: boolean; highlight?: boolean; fallback?: () => void }) => number;
    declare _wvOutlineNavRaw: (reader: unknown, pv: unknown, pos: unknown) => void;
    declare _wvCtrlNavigate: (reader: unknown, sourceIsPrimary: boolean, location: unknown) => Promise<void>;
    declare _wvOpenInDupWindow: (reader: unknown, location: unknown) => Promise<void>;
    declare _wvOpenReaderBackground: (reader: unknown, location: unknown) => Promise<boolean>;
    declare _wvCloseReaderBmContextMenu: (idoc: unknown) => void;
    declare _wvCtxItem: (idoc: unknown, menu: unknown, spec: { label: string; icon?: string; cls?: string; close?: () => void; onClick?: (e: unknown) => void }) => Element;
    declare _wvCtxHeading: (idoc: unknown, menu: unknown, text: string) => Element;
    declare _wvCtxSep: (idoc: unknown, menu: unknown, dedupe?: boolean) => Element | null;
    declare _wvOutlineWireMenuDismiss: (reader: unknown, idoc: unknown, menu: unknown, anchor: unknown, close: () => void, keeps?: () => boolean) => void;
    declare _wvCpLeave: (anchor?: Element | null) => void;
    declare _wvOlvElsewhere: (reader: OlvReader) => boolean;
    declare _wvCpEnter: (anchor: Element, reader: unknown, cites: ReturnType<typeof wvOlvPlaces>, index: number, menu: null, pace?: boolean) => void;
    declare _wvOlvApp: OutlinePicturesMixin["_wvOlvApp"];
    declare _wvRefsOn: () => boolean;
    declare _wvRefsPrepare: (reader: unknown) => Promise<boolean>;
    declare _wvRefsIndexEnsure: () => Promise<unknown>;
    declare _wvRefsHitsFor: (reader: unknown, refs: OlvRef[]) => Array<OlvHit | null | undefined>;
    declare _wvRefsEntryAt: (reader: unknown, ref: OlvRef) => { rects: unknown[] } | null;
    declare _wvRefsShowEntry: (reader: unknown, entry: unknown) => boolean;
    declare _wvRefsAct: (reader: unknown, act: string, ids: number[], view: string, btn: unknown) => Promise<boolean>;
    declare _wvRefsHostWin: (reader: unknown) => unknown;
    declare _wvRefsItemLoad: (id: number) => Promise<unknown>;
    declare _wvOpenTarget: (win: unknown, target: { url?: string; item?: unknown }, where: WvOpenWhere, from: unknown) => Promise<boolean>;

    /** The words of the row of `o`, under its picture, and its mentions. `page`: the page's label, null when labels are hidden. */
    _wvOlvWords(reader: OlvReader, st: OlvState, row: OlvRow, o: WvDocObject, key: string, page: string | null): void {
        const idoc = row.ownerDocument, box: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-words", undefined, row);
        const line: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-line", undefined, box);
        wvHtmlEl(idoc, "span", "wv-olv-label", o.label, line);
        if (page !== null) wvHtmlEl(idoc, "span", "wv-olv-page", page, line);
        const text = wvOlvCaption(o);
        if (text) {
            const full = st.folds.full.has(key);
            wvHtmlEl(idoc, "div", "wv-olv-title" + (full ? " wv-olv-open" : ""), text, box);
            const more = this._wvOlvButton(idoc, box, "caption", "");
            more.classList.add("wv-olv-under");
            this._wvOlvCaptionSays(more, full);
            more.hidden = !full;   // shown once the text is seen to be cut (_wvOlvFit)
        }
        for (const s of o.source || []) this._wvOlvSource(idoc, box, s.panel, s.text, s.cites);
        row.classList.add("wv-olv-card");
        if (o.refs.length) this._wvOlvColumn(reader, row, o);
    }

    _wvOlvButton(idoc: Document, parent: Element, what: string, text: string): HTMLElement {
        const b: HTMLElement = wvHtmlEl(idoc, "button", "wv-olv-btn", text, parent);
        b.setAttribute("type", "button");
        b.setAttribute("tabindex", "-1");
        b.setAttribute("data-wv-olv", what);
        return b;
    }

    _wvOlvCaptionSays(more: Element, full: boolean): void {
        more.textContent = wvStr("weavero-olv-caption-more", { state: full ? "less" : "more" });
        more.setAttribute("aria-expanded", String(full));
    }

    // ------------------------------------------------------------ the mentions

    /** The sentence of a mention, its own words in bold. */
    _wvOlvSaid(into: Element, m: WvDoMention): void {
        const s = wvOlvSnip(m.text, m.at);
        into.append(s.before);
        wvHtmlEl(into.ownerDocument, "b", undefined, s.hit, into);
        into.append(s.after);
    }

    /** The column at the right of a row: how many mentions, then the page of each, as a reference's "Cited on". */
    _wvOlvColumn(reader: OlvReader, row: OlvRow, o: WvDocObject): void {
        const idoc = row.ownerDocument, a = this._wvReaderAtt(reader), tip = wvStr("weavero-olv-mentions-tip");
        const col: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-refs", undefined, row), box: HTMLElement = wvHtmlEl(idoc, "div", undefined, undefined, col);
        row.classList.add("wv-olv-cited");
        col.style.setProperty("--wv-olv-n", String(Math.min(3, o.refs.length)));
        const head: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-refs-head", wvStr("weavero-olv-mentions-head", { count: o.refs.length }), box);
        head.setAttribute("title", tip);
        const list: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-refs-list", undefined, box);
        list.setAttribute("role", "group");
        list.setAttribute("aria-label", tip);
        for (const ln of wvRefCitesLines(wvOlvPlaces(o.refs, (page) => this._wvBmPageLabelFor(a, page)))) {
            const b: OlvRefEl = this._wvOlvButton(idoc, list, "mention", wvStr("weavero-refs-cites-col-place", { page: ln.label, n: ln.nth }));
            b.classList.add("wv-olv-ref");
            b._wvOlvN = ln.index;
        }
    }

    /** The picture of the mention `el` pointed at, beside the panel, as of a reference's place. */
    _wvOlvMentionHover(reader: OlvReader, el: OlvRefEl): void {
        const row = el.closest(".wv-olv-row") as OlvRow | null, at = row && row._wvOlv;
        if (!at) return;
        const cites = wvOlvPlaces(at.o.refs, () => "");
        wvCpFree(cites);
        this._wvCpEnter(el, reader, cites, el._wvOlvN || 0, null, true);
    }

    /** What the control `el` of a row does. */
    _wvOlvDo(reader: OlvReader, st: OlvState, row: OlvRow, el: HTMLElement, where: WvOpenWhere): void {
        const at = row._wvOlv, what = el.getAttribute("data-wv-olv");
        if (!at) return;
        el.focus({ preventScroll: true });
        if (what === "cite") {
            const c = (el as OlvCiteEl)._wvOlvCite;
            if (c) this._wvOlvCite(reader, el, c, where).catch((e) => Zotero.logError(e as Error));
        }
        else if (what === "mention") { this._wvCpLeave(el); this._wvOlvJump(reader, at.o.refs[(el as OlvRefEl)._wvOlvN || 0], where); }
        else if (where === "background") return;   // the middle button is for what opens
        else if (what === "caption") {
            const full = !st.folds.full.has(at.key), t = row.querySelector(".wv-olv-title");
            if (full) st.folds.full.add(at.key); else st.folds.full.delete(at.key);
            this._wvOlvCaptionSays(el, full);
            if (t) {
                t.classList.toggle("wv-olv-open", full);
                // The list may be wider than when it was unfolded: measured again.
                if (full) t.removeAttribute("title"); else olvCaptionCut(t, olvCut(t));
                if (el.hidden) row.focus({ preventScroll: true });
            }
        }
    }

    // ------------------------------------------------------------ the work it is taken from

    /** A line "(a) Adapted from Takahashi (1975)", the works it names as links where they lead somewhere. */
    _wvOlvSource(idoc: Document, into: Element, panel: string, text: string, cites: WvDoSourceCite[]): void {
        const line: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-src", panel ? "(" + panel + ") " : "", into);
        let end = 0;
        for (const c of cites) {
            if (c.at[0] < end) continue;
            line.append(text.slice(end, c.at[0]));
            const el: OlvCiteEl = wvHtmlEl(idoc, "span", "wv-olv-cite", text.slice(...c.at), line);
            el._wvOlvCite = c;
            if (isWeb(c)) { this._wvOlvLink(el, c.url as string); el.classList.add("wv-olv-web"); }
            else if (c.entries.some((e) => e.place)) this._wvOlvLink(el, wvStr("weavero-olv-source-tip", { to: "entry" }));
            end = c.at[1];
        }
        line.append(text.slice(end));
    }

    _wvOlvLink(el: Element, tip: string): void {
        el.classList.add("wv-olv-link");
        el.setAttribute("role", "link");
        el.setAttribute("tabindex", "-1");
        el.setAttribute("data-wv-olv", "cite");
        el.setAttribute("title", tip);
    }

    /** The list of references and the library index, ready; false with References off. */
    async _wvOlvRefsReady(reader: OlvReader): Promise<boolean> {
        if (!this._wvRefsOn()) return false;
        await this._wvRefsPrepare(reader);
        return !!(await this._wvRefsIndexEnsure()) && !this._wvDestroyed;
    }

    /** The cited work's copies in the libraries, when it is surely that work. None for several works
     *  cited as one, for a reference that several items fit, nor for a chapter whose book is there: the
     *  link shows the entry in the list, where the reference's own mark says it. */
    _wvOlvHit(reader: OlvReader, c: WvDoSourceCite): OlvHit | null {
        if (c.entries.length !== 1) return null;
        const e = c.entries[0];
        const hit = this._wvRefsHitsFor(reader, [{ text: e.text, pageIndex: e.place ? e.place.page : -1, rect: e.place && e.place.rect }])[0];
        return hit && !hit.amb && !hit.book ? hit : null;
    }

    /** After the rows are drawn: which sources are in a library, for their tooltips, and for the link of
     *  one whose entry has no place on a page. */
    _wvOlvLookup(reader: OlvReader, st: OlvState, list: Element): void {
        const els = ([...list.querySelectorAll(".wv-olv-cite")] as OlvCiteEl[]).filter((el) => el._wvOlvCite && el._wvOlvCite.entries.length && !isWeb(el._wvOlvCite));
        if (!els.length) return;
        const sig = st.drawn, here = () => wvLivePlugin() === this && !this._wvDestroyed && st.drawn === sig && list.isConnected;
        const look = async () => {
            await wvSleep(0);
            if (!here() || !(await this._wvOlvRefsReady(reader)) || !here()) return;
            for (const el of els) {
                const hit = this._wvOlvHit(reader, el._wvOlvCite as WvDoSourceCite);
                if (hit) this._wvOlvLink(el, wvStr("weavero-olv-source-tip", { to: hit.pdf ? "paper" : "library" }));
            }
        };
        look().catch((e) => Zotero.logError(e as Error));
    }

    /** A click on a source: its web page; the cited paper, as Weavero's reference buttons open one
     *  (refs.ts _wvRefsAct: its document in a tab, else its item in the library); else its entry in the
     *  reference list, as a click on a citation shows it. */
    async _wvOlvCite(reader: OlvReader, el: Element, c: WvDoSourceCite, where: WvOpenWhere): Promise<void> {
        if (isWeb(c)) { await this._wvOpenTarget(this._wvRefsHostWin(reader), { url: c.url }, where, el); return; }
        const ready = await this._wvOlvRefsReady(reader);
        const hit = ready ? this._wvOlvHit(reader, c) : null;
        if (hit && where === "background") { await this._wvOpenTarget(this._wvRefsHostWin(reader), { item: await this._wvRefsItemLoad(hit.ids[0]) }, where, el); return; }
        if (hit) { await this._wvRefsAct(reader, where === "window" ? "window" : where === "beside" ? "split" : "tab", hit.ids, "none", el); return; }
        const e = c.entries.find((x) => x.place), to = e && e.place;
        if (!e || !to) return;
        // The whole entry marked, on every line and page it has, when Weavero knows the list.
        const entry = ready && where === "here" ? this._wvRefsEntryAt(reader, { text: e.text, pageIndex: to.page, rect: to.rect }) : null;
        if (!(entry && entry.rects.length && this._wvRefsShowEntry(reader, entry))) this._wvOlvJump(reader, to, where);
    }

    // ------------------------------------------------------------ the room the list has

    /** What the list's width decides: its columns, and which captions are cut. The row at the top of the
     *  list stays there, and rows are never drawn again for it: the focus stays too. The width is the
     *  list's own box: a scrollbar that comes or goes never changes the columns. `size`: of the pictures,
     *  which the columns follow. */
    _wvOlvFit(st: OlvState, list: HTMLElement, size = olvSizeNow()): void {
        const w = list.offsetWidth;
        // Behind another view of the sidebar: laid out, and scrolled back to `st.top`, when it shows again.
        if (!w) { st.width = 0; return; }
        const cols = wvOlvCols(w, size), top = st.top;
        st.width = w;
        // The width alone decides the room a picture has at the usual size: a larger size never makes one smaller.
        list.classList.toggle("wv-olv-wide", wvOlvCols(w) > 1);
        list.style.setProperty("--wv-olv-size", String(size / 100));
        // Twelfths of the width: a section with fewer entries than columns shares it among them.
        for (const row of list.querySelectorAll(".wv-olv-row") as NodeListOf<OlvRow>) {
            const n = wvOlvShareOf(cols, row._wvOlvOf || 1);
            if (row.classList.contains("wv-olv-cited")) row.classList.toggle("wv-olv-below", w / n < BELOW);
            const span = n > 1 ? "span " + 12 / n : "";
            if (row.style.gridColumn !== span) row.style.gridColumn = span;
        }
        const cut = ([...list.querySelectorAll(".wv-olv-title:not(.wv-olv-open)")] as HTMLElement[]).map((t) => ({ t, on: olvCut(t) }));
        for (const { t, on } of cut) olvCaptionCut(t, on);
        if (!top || !top.row.isConnected) { this._wvOlvTopNow(st, list); return; }
        // Not asked of the scroll there is now: a list that was too short for a moment lost it.
        if (!top.home) list.scrollTop += top.row.getBoundingClientRect().top - list.getBoundingClientRect().top - top.y;
        // The same row from one width to the next, though a narrower or shorter one put it out of
        // sight for a moment: back at the first width, the list is where it was.
        top.at = list.scrollTop;
    }

    /** Remembers which row is at the top of the list, and where; out of sight, what it was stays. */
    _wvOlvTopNow(st: OlvState, list: HTMLElement): void {
        if (!list.offsetWidth) return;
        const y = list.getBoundingClientRect().top;
        st.top = null;
        for (const row of list.children) {
            const r = row.getBoundingClientRect();
            if (r.bottom > y + 1) { st.top = { row, y: r.top - y, at: list.scrollTop, home: list.scrollTop <= 0 }; return; }
        }
    }

    _wvOlvScrolled(st: OlvState, list: HTMLElement): void {
        wvClearTimeout(st.scrolled);
        st.scrolled = wvTimeout(() => {
            st.scrolled = null;
            // A scroll that a change of width made: _wvOlvFit is still to come, and needs what was before.
            // Nor one that _wvOlvFit made.
            if (list.isConnected && list.offsetWidth === st.width && !(st.top && st.top.at === list.scrollTop)) this._wvOlvTopNow(st, list);
        }, 100);
    }

    // ------------------------------------------------------------ going there

    _wvOlvPdfView(reader: OlvReader): OlvPdfView | null {
        const ir = reader._internalReader;
        const v = ir && (ir._primaryView || ir._lastView);
        return v && v._iframeWindow ? v : null;
    }

    /** The PDF view a jump goes to: `asked` where that is one (a mark's own half), else the half last used, as Zotero's
     *  own sidebar -- the first is behind Reading Mode when the split's other half is the PDF. */
    _wvOlvPdfFor(reader: OlvReader, asked?: unknown): { view: OlvPdfView | null; own: boolean } {
        const ir = this._wvOlvRmIr(reader), of = (v: OlvPdfView | null | undefined) => (v && v._iframeWindow ? v : null);
        const own = asked && ir ? [ir._primaryView, ir._secondaryView].find((v) => v && v === asked) : null;
        if (own) return { view: of(own), own: true };
        const other = ir && ir._primarySDTView && !ir._secondarySDTView ? of(ir._secondaryView) : null;
        // Read in the second half of a split, a figure pressed in the sidebar moved the first (2026-12-31).
        return { view: other || of(this._wvHalf(reader).view as OlvPdfView | null) || this._wvOlvPdfView(reader), own: false };
    }

    /** `whole`: what is to be seen of it, top and bottom, on its page (a figure with its caption). `view`: the half it is asked from,
     *  Reading Mode's or the PDF's. */
    _wvOlvJump(reader: OlvReader, to: WvDoPlace, where: WvOpenWhere, whole?: WvDoRect, view?: unknown): void {
        const position = { pageIndex: to.page, rects: wvOlvWords(to) };
        const failed = (e: unknown) => Zotero.logError(e as Error);
        if (where === "beside") {
            // The other half than the one it is asked from, which stays where it is: from the sidebar, the half last used.
            const ir = this._wvOlvRmIr(reader), second = view ? !!ir && (view === ir._secondaryView || view === ir._secondarySDTView) : this._wvHalf(reader).second;
            this._wvCtrlNavigate(reader, !second, { position }).catch(failed);
            return;
        }
        if (where === "window") { this._wvOpenInDupWindow(reader, { position }).catch(failed); return; }
        if (where === "background") { this._wvOpenReaderBackground(reader, { position }).catch(failed); return; }
        const { view: pv, own } = this._wvOlvPdfFor(reader, view);
        if (!own && this._wvOlvRmGo(reader, to, view)) return;
        this._wvJumpToRect(pv, to.page, position.rects, { mark: true, highlight: true, fallback: () => this._wvOutlineNavRaw(reader, pv, position) });
        const app = pv ? this._wvOlvApp(pv) : null, viewer = app && app.pdfViewer as unknown as OlvPages | undefined, p = viewer && viewer._pages && viewer._pages[to.page];
        if (!viewer || !p || !p.div || !p.viewport) return;
        const [x1, y1, x2, y2] = position.rects[0], b = wvCpToView(whole || [x1, y1, x2, y2], [0, 1, 2, 3, 4, 5].map((i) => Number(p.viewport.transform[i]))), y = p.div.offsetTop + p.div.clientTop, x = p.div.offsetLeft + p.div.clientLeft;
        // Zoomed wider than the view, the words may be off its side.
        viewer.container.scrollLeft = wvOlvAside(x + b[0], x + b[2], viewer.container.scrollLeft, viewer.container.clientWidth);
        if (whole) viewer.container.scrollTop = wvOlvWhole(y + b[1], y + b[3], viewer.container.clientHeight);
    }

    // ------------------------------------------------------------ the right-click menu

    /** In a row's menu, the sentences where the text names `o`, each a way there: a figure's line, and a section's (reader-panels.ts
     *  _wvOutlineShowEntryMenu). */
    _wvOlvMenuPlaces(reader: OlvReader, idoc: Document, menu: HTMLElement, o: WvDoMarked, close: () => void): void {
        if (!o.refs.length) return;
        const a = this._wvReaderAtt(reader);
        this._wvCtxSep(idoc, menu, true);
        this._wvCtxHeading(idoc, menu, wvStr("weavero-menu-olv-mentions"));
        for (const p of o.refs) {
            const it = this._wvCtxItem(idoc, menu, { label: wvStr("weavero-rpanel-page-short", { page: this._wvBmPageLabelFor(a, p.page) }), cls: "wv-olv-saying", close,
                onClick: (e) => this._wvOlvJump(reader, p, this._wvOpenWhere(e) || "here") });
            this._wvOlvSaid(wvHtmlEl(idoc, "span", "wv-olv-said", undefined, it), p);
        }
    }

    /** Copy Caption, and the sentences where the text names it, as far as they were found. A section's row in the graphical list: these alone. */
    _wvOlvMenu(reader: OlvReader, row: OlvRow, x: number, y: number): void {
        const named = olvCountOf(row), at = row._wvOlv || (row._wvOlvSec && named ? { o: named } : null), idoc = row.ownerDocument;
        this._wvCloseReaderBmContextMenu(idoc);
        this._wvCpLeave(row);   // no picture over the menu
        if (!at) return;
        const o: WvDoMarked = at.o;
        const menu: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-menu");
        menu.id = CTX_ID;
        const close = () => this._wvCloseReaderBmContextMenu(idoc);
        if (o.kind === "figure" || o.kind === "table") {
            this._wvCtxItem(idoc, menu, { label: wvStr("weavero-menu-olv-copy-caption"), icon: "chrome://zotero/skin/16/universal/duplicate.svg", close,
                onClick: () => Zotero.Utilities.Internal.copyTextToClipboard(o.caption) });
        }
        this._wvOlvMenuPlaces(reader, idoc, menu, o, close);
        if (!menu.firstChild) return;
        row.classList.add("wv-outline-ctx");
        (idoc.body || idoc.documentElement).appendChild(menu);
        const win = idoc.defaultView as Window;
        menu.style.maxHeight = win.innerHeight - 20 + "px";
        menu.style.overflowY = "auto";
        const w = menu.offsetWidth, h = menu.offsetHeight;
        menu.style.left = Math.max(6, Math.min(x, win.innerWidth - w - 6)) + "px";
        menu.style.top = Math.max(6, Math.min(y, win.innerHeight - h - 6)) + "px";
        // A press on the row closes it too: a figure's is no button, and much of it is empty (MJT 14:45).
        this._wvOutlineWireMenuDismiss(reader, idoc, menu, row, close, () => false);
    }
}

const _outlineRowsDescriptors = Object.getOwnPropertyDescriptors(OutlineRowsMixin.prototype);
delete (_outlineRowsDescriptors as { constructor?: unknown }).constructor;
export const outlineRowsMethods = _outlineRowsDescriptors;
