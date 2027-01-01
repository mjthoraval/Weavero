// Module: the card on an author's name under the paper's title (authorcard361; MJT 2026-12-30 00:11: "add the option to make them
// show all the references from that author"; 00:38, option A of the drawing).
//
// THE CASE. Zotero links the names under a title as if they cited the paper's references; Weavero takes those false links away
// (cite-find.ts). The names stay plain, but they answer: under the pointer a dotted line and the hand, and after a short rest, or
// a click, the paper's references by that name, co-author places too. A NAME, never a person; never counted as a citing place.
//
// THE POPUP is Zotero's own citation popup: the view asks what is under the pointer (`_getSelectableOverlay`), and on a name
// that nothing of the PDF's own covers it is handed an area of the kind "reference", which Zotero opens and closes with its own
// delays, paints in no color and follows on no click (pdf-view.js _handlePointerMove, _handlePointerUp; the same in Zotero 10).
// Zotero 11.0 opens only what is in the page's own list of areas (_openOverlayPopup): ours never is, so it is opened here.
// At the reader's popup choke point (reader.ts _wvWirePreviewLinkZones) it becomes a "citation" popup with the references, so
// refs.ts gives the rows their marks, buttons and cards; the heading and the lines between are added here.
//
// Nothing is done before the paper's list is there, and nothing at a page's opening: the names are read the first time the
// pointer is on one of the first pages.
//
// Mixed onto WeaveroPlugin.prototype through refs.ts (refsMethods).

import { wvArRead, wvAuthorRefs } from "../lib/author-refs";
import { wvByline } from "../lib/byline";
import { wvAccelAny } from "../lib/keys";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvRefShown } from "../lib/ref-dest";
import { wvRefDittoTexts } from "../lib/ref-match";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvUnwrap, wvWrap } from "../lib/wrap";
import { wvCloneFor } from "../lib/xray";
import { wvPfPointed } from "./preview-figure";
import { wvPageChars, wvPaperAuthors } from "./mark-card";
import type { WvAuthorName } from "../lib/author-fit";
import type { WvRefEntry } from "../lib/ref-list";
import type { WvRefAuthors } from "../lib/ref-authors";
import type { WvPageChar } from "./mark-card";

declare const Components: { utils: { waiveXrays<T>(x: T): T; unwaiveXrays<T>(x: T): T } };

type Rects = ArrayLike<ArrayLike<number>>;
interface Position { pageIndex: number; rects: Rects }
interface Overlay { type: string; position?: Position; rect?: ArrayLike<number>; references?: ArrayLike<unknown>; wvAuthor?: number; wvNow?: boolean; wvCard?: Card }
interface PageView { div: HTMLElement; viewport: { width: number; height: number; convertToViewportPoint(x: number, y: number): ArrayLike<number> } }
type ViewWindow = Window & { theme?: { foreground?: string } | null; PDFViewerApplication?: { pdfViewer?: { _pages?: ArrayLike<PageView> } } };
/** A PDF view of the reader's, as far as it is read here. */
interface View {
    _pdfPages?: { [page: number]: { chars?: ArrayLike<WvPageChar> } | undefined };
    _iframeWindow?: ViewWindow;
    _hover?: object | null;
    _selectedOverlay?: Overlay | null;
    _overlayPopup?: object | null;
    _overlayPopupDelayer?: { _outside?: boolean; _closingTimeout?: number | null };
    pointerDownPosition?: Position | null;
    action?: { triggered?: boolean } | null;
    pointerEventToPosition(e: Event): Position | null;
    getClientRect(rect: ArrayLike<number>, page: number): ArrayLike<number>;
    _getSelectableOverlay(p: Position): Overlay | null | undefined;
    _onSetOverlayPopup(p: Overlay | null): void;
    setOverlayPopup?(p: Overlay | null): void;
    _openOverlayPopup?(overlay: Overlay, revision?: number): unknown;
    _overlayRevision?: number;
}
interface CardReader { itemID: number; _iframeWindow?: Window; _internalReader?: { _state?: { primaryViewOverlayPopup?: Overlay | null; secondaryViewOverlayPopup?: Overlay | null } } }
/** The card as its popup carries it: strings, and each row's name. */
interface Card { name: string; count: string; maybe: string; foot: string; more: string; split: number; spans: ArrayLike<ArrayLike<number>> }

/** An author's name on a page. `area`: what the reader is given, one object as long as the page's text is the same. */
interface Name { who: number; page: number; rects: number[][]; area: Overlay }
interface OfView { on: Name | null; open: Name | null; lines: Element[]; timer: number }

const STYLE_ID = "wv-author-card-style", PART = "wv-author-part", UP = "wvAuthorName:up", OUT = "wvAuthorName:out";
/** The names are on the first page, or after a cover sheet or two. */
const PAGES = 3;
/** The rest on a name before its card, on top of Zotero's 100 ms: the pointer crossing the title opens nothing. */
const REST_MS = 200;
const CSS = `
.citation-popup > .wv-author-head { box-sizing: border-box; width: 400px; padding: 5px 5px 7px; font-weight: 600; font-size: 14px; line-height: 19px; overflow-wrap: anywhere; }
.citation-popup .wv-author-count { box-sizing: border-box; padding: 6px 5px 3px; border-top: 1px solid var(--color-panedivider); color: var(--fill-secondary); font-size: 12px; }
.citation-popup > .wv-author-count { width: 400px; }
.citation-popup > .wv-author-foot { box-sizing: border-box; width: 400px; padding: 5px; color: var(--fill-secondary); font-size: 12px; }
.citation-popup .wv-author-name { font-weight: 600; }
`;

const views = new WeakMap<object, OfView>();
const namesOf = new WeakMap<object, { key: string; names: Name[] }>();
const papers = new WeakMap<object, { at: number; people: WvAuthorName[]; title: string; key: string }>();
const reads = new WeakMap<object, WvRefAuthors[]>();

const Cu = () => Components.utils;
const say = (what: string, e: unknown) => Zotero.debug("[Weavero] author card, " + what + ": " + ((e as { message?: string } | null)?.message || "no message"));
/** One key an object, however it is read: each read through a waived view gives another waiver. */
const keyOf = (o: object): object => Cu().unwaiveXrays(o);

function ofView(pv: object): OfView {
    const k = keyOf(pv);
    let st = views.get(k);
    if (!st) { st = { on: null, open: null, lines: [], timer: 0 }; views.set(k, st); }
    return st;
}

/** The paper's authors and title, read again at most every two seconds: the item may change while its PDF is open. */
function paperOf(reader: CardReader): { people: WvAuthorName[]; title: string; key: string } {
    const had = papers.get(reader), now = Date.now();
    if (had && now - had.at < 2000) return had;
    const people = wvPaperAuthors(reader.itemID), att = Zotero.Items.get(reader.itemID), item = (att && att.parentItem) || null;
    const title = item ? String(item.getField("title") || "") : "", out = { at: now, people, title, key: JSON.stringify([title, people]) };
    papers.set(reader, out);
    return out;
}

function clear(st: OfView): void {
    for (const el of st.lines) el.remove();
    st.lines = [];
}

/** The name can be asked again: Zotero opens nothing over what it holds as selected. */
function free(P: View): void { const s = P._selectedOverlay; if (s && s.wvAuthor !== undefined && !P._overlayPopup) P._selectedOverlay = null; }
/** The card of this view is gone, whoever closed it: its line goes and the name is free, once the pointer has left it. The reader takes a popup away without a word to the view's own closing when the other half gets
 *  the focus (reader.js focusView) and at Escape (keyboard-manager.js). */
function gone(st: OfView, pv: View): void {
    const P = Cu().waiveXrays(pv);
    if (st.open && !P._overlayPopup) st.open = null;
    if (!st.on && !st.open) { free(P); clear(st); }
}

/** The halves of the reader the popup `pop` may be of (reader-ui.js draws each half's inside its own element): two can be open. */
export function wvPopupHalves(pop?: Element | null): ReadonlyArray<"primary" | "secondary"> {
    return pop && pop.closest(".secondary-view") ? ["secondary"] : pop && pop.closest(".primary-view") ? ["primary"] : ["primary", "secondary"];
}

/** A dotted line under each piece of the name, in the color of the page's text; it turns and grows with the page. */
function draw(st: OfView, pv: View, n: Name): void {
    clear(st);
    const win = pv._iframeWindow, app = win && Cu().waiveXrays(win).PDFViewerApplication, page = app && app.pdfViewer && app.pdfViewer._pages && app.pdfViewer._pages[n.page];
    if (!win || !page) return;
    const theme = Cu().waiveXrays(win).theme, vp = page.viewport, pc = (v: number, of: number) => (100 * v / of).toFixed(3) + "%";
    for (const r of n.rects) {
        const a = vp.convertToViewportPoint(r[0], r[1]), b = vp.convertToViewportPoint(r[2], r[1]), across = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
        const el = wvHtmlEl(win.document, "div", "wv-author-line", undefined, page.div) as HTMLElement;
        Object.assign(el.style, {
            position: "absolute", pointerEvents: "none", zIndex: "3", left: pc(Math.min(a[0], b[0]), vp.width), top: pc(Math.min(a[1], b[1]), vp.height),
            [across ? "width" : "height"]: across ? pc(Math.abs(b[0] - a[0]), vp.width) : pc(Math.abs(b[1] - a[1]), vp.height),
            [across ? "borderTop" : "borderLeft"]: "1.5px dotted " + ((theme && theme.foreground) || "#000"),
        });
        st.lines.push(el);
    }
}

const holds = (rects: Rects | undefined, x: number, y: number): boolean => { for (let i = 0; rects && i < rects.length; i++) { const r = rects[i]; if (x >= r[0] - 1 && x <= r[2] + 1 && y >= r[1] - 1 && y <= r[3] + 1) return true; } return false; };

/** The characters `span` ("from,to") of `el`'s text in an element of their own (refs.ts _wvRefsRowText: the name in bold). */
export function wvBoldIn(el: Element, span: string): void {
    const [from, to] = span.split(",").map(Number), doc = el.ownerDocument, walker = doc.createTreeWalker(el, 4), texts: Text[] = [];   // NodeFilter.SHOW_TEXT
    for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
    let at = 0;
    for (const t of texts) {
        const v = t.data, a = Math.max(0, from - at), b = Math.min(v.length, to - at);
        at += v.length;
        if (a >= b) continue;
        const name = wvHtmlEl(doc, "span", "wv-author-name", v.slice(a, b)) as HTMLElement;
        t.after(name, v.slice(b));
        t.data = v.slice(0, a);
    }
}

class _AuthorCardMixin {
    declare _wvPref: (key: string) => unknown;
    declare _wvRefsOn: () => boolean;
    declare _wvWireTag: () => string;
    declare _wvRefsEntriesNow: Map<number, WvRefEntry[]> | null | undefined;
    declare _wvLooksPreview: (view: unknown, overlay: unknown) => boolean;
    declare _wvRefsDecorate: (reader: unknown, pop: unknown) => void;

    /** The paper's list, when the card may answer from it. */
    _wvAuthorCardList(reader: CardReader): WvRefEntry[] | null {
        if (!this._wvRefsOn() || !this._wvPref("referencesAuthorCard")) return null;
        const l = this._wvRefsEntriesNow && this._wvRefsEntriesNow.get(reader.itemID);
        return l && l.length ? l : null;
    }

    /** The authors' names on page `page` of the view, read once for a text of the page. */
    _wvAuthorNamesOn(reader: CardReader, pv: View, page: number): Name[] {
        const pages = Cu().waiveXrays(pv)._pdfPages, chars = page >= 0 && page < PAGES && pages && pages[page] ? pages[page].chars : null, rwin = reader._iframeWindow;
        if (!chars || !chars.length || !rwin) return [];
        const paper = paperOf(reader), k = keyOf(chars), had = namesOf.get(k);
        if (had && had.key === paper.key) return had.names;
        const names = wvByline(wvPageChars(chars), paper.people, paper.title, page > 0).map((n) => ({ who: n.who, page, rects: n.rects, area: wvCloneFor({ type: "reference", position: { pageIndex: page, rects: n.rects }, wvAuthor: n.who }, rwin) as Overlay }));
        namesOf.set(k, { key: paper.key, names });
        return names;
    }

    /** What the reader is told is at `position`: the area of an author's name, or null. A link of the PDF's own there (a mark, an
     *  e-mail, an ORCID sign) wins; a citation Zotero saw in the name does not. */
    _wvAuthorNameAt(reader: CardReader, pv: View, position: Position | null, native: Overlay | null | undefined): Overlay | null {
        const st = ofView(pv), p = position && Cu().waiveXrays(position), at = p && p.rects && p.rects[0];
        gone(st, pv);
        let n: Name | null = null;
        if (p && at && Number(p.pageIndex) < PAGES && this._wvAuthorCardList(reader)) {
            const x = Number(at[0]), y = Number(at[1]);
            n = this._wvAuthorNamesOn(reader, pv, Number(p.pageIndex)).find((m) => holds(m.rects, x, y)) || null;
            if (n && native) {
                const o = Cu().waiveXrays(native), rs = o.type === "citation" && o.position ? o.position.rects : null;
                if (!rs || !Array.from(rs).every((r) => holds((n as Name).rects, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2))) n = null;
            }
        }
        // Drawn again too where a zoom or a turn has emptied the page under a resting pointer.
        if (n !== st.on || (n && !(st.lines[0] && st.lines[0].isConnected))) {
            if (n !== st.on) free(Cu().waiveXrays(pv));
            st.on = n;
            if (n) draw(st, pv, n); else if (!st.open) clear(st);
        }
        return n && n.area;
    }

    /** The names of the view `pv` answer the pointer (reader.ts _wvWirePreviewLinkZones, per view; idempotent). */
    _wvAuthorNamesWire(reader: CardReader, pv: View): void {
        const tag = this._wvWireTag(), win = pv._iframeWindow, live = () => wvLivePlugin() as _AuthorCardMixin | null;
        if (!win || typeof pv._getSelectableOverlay !== "function") return;
        wvWrap(pv, "_getSelectableOverlay", "authorNames", tag, (orig: (this: unknown, p: Position) => Overlay | null | undefined) => function (this: unknown, position: Position) {
            const native = orig.call(this, position), lp = live();
            try { wvPfPointed(pv, position); return (lp && lp._wvAuthorNameAt(reader, pv, position, native)) || native; }
            catch (e) { say("under the pointer", e); return native; }
        });
        // Zotero 11: its delay is over. `revision`: another one now when the page's areas have changed meanwhile.
        if (typeof pv._openOverlayPopup === "function") {
            wvWrap(pv, "_openOverlayPopup", "authorNames", tag, (orig: (this: unknown, ...a: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
                const lp = live(), o = args[0] ? Cu().waiveXrays(args[0] as Overlay) : null, n = ofView(pv).on;
                if (!lp || !o || o.wvAuthor === undefined) return orig.call(this, ...args);
                if (n && n.who === Number(o.wvAuthor) && (args[1] === undefined || args[1] === Cu().waiveXrays(pv)._overlayRevision)) lp._wvAuthorCardOpen(reader, pv, n, false);
                return undefined;
            });
        }
        // The hand, as on a link; no gray ground under the name (`_hover` is what the page paints).
        wvWrap(pv, "updateCursor", "authorNames", tag, (orig: (this: unknown, a?: unknown) => void) => function (this: unknown, action?: unknown) {
            const P = Cu().waiveXrays(pv), rwin = reader._iframeWindow;
            if (!P._hover || !rwin || !ofView(pv).on || !live()) return orig.call(this, action);
            P._hover = null;
            return orig.call(this, wvCloneFor({ type: "overlay" }, rwin));
        });
        wvWrap(pv, "setOverlayPopup", "authorNames", tag, (orig: (this: unknown, p: unknown) => unknown) => function (this: unknown, popup: unknown) {
            const out = orig.call(this, popup);
            try { if (!popup) gone(ofView(pv), pv); } catch (e) { say("closed", e); }
            return out;
        });
        wvListen(win, OUT, "mouseout", (e: MouseEvent) => { if (!e.relatedTarget) { const st = ofView(pv); st.on = null; gone(st, pv); } }, true, tag);
        // A click opens the card at once, and keeps an open one: Zotero closes its popup after any click on the page.
        wvListen(win, UP, "pointerup", (e: PointerEvent) => {
            const P = Cu().waiveXrays(pv), st = ofView(pv);
            if (e.button !== 0 || wvAccelAny(e) || e.shiftKey || e.altKey || !P.pointerDownPosition || (P.action && P.action.triggered)) return;
            const to = P.pointerEventToPosition(e);
            if (!to) return;
            P._getSelectableOverlay(P.pointerDownPosition);
            const from = st.on;
            P._getSelectableOverlay(to);
            if (!from || from !== st.on) return;
            win.setTimeout(() => { const lp = live(); if (lp) lp._wvAuthorCardOpen(reader, pv, from); }, 0);
        }, true, tag);
    }

    /** The card of the name `n`: at once, or (`now` false) after the rest (_wvAuthorCardPass). */
    _wvAuthorCardOpen(reader: CardReader, pv: View, n: Name, now = true): void {
        try {
            const P = Cu().waiveXrays(pv), rwin = reader._iframeWindow, delay = P._overlayPopupDelayer, area = Cu().waiveXrays(n.area);
            if (!rwin || !area.position) return;
            if (delay && delay._closingTimeout) { rwin.clearTimeout(delay._closingTimeout); delay._closingTimeout = null; }
            gone(ofView(pv), pv);
            if (ofView(pv).open === n || !this._wvLooksPreview(pv, n.area)) return;
            const popup = wvCloneFor({ type: "reference", position: { pageIndex: n.page, rects: n.rects }, wvAuthor: n.who, wvNow: now }, rwin) as Overlay;
            Cu().waiveXrays(popup).rect = P.getClientRect(area.position.rects[0], n.page);
            P._selectedOverlay = n.area;
            ofView(pv).on = n;
            pv._onSetOverlayPopup(popup);
        }
        catch (e) { say("open", e); }
    }

    /** Every popup the view is about to show, and each closing (null), passes here. False: not now, or not at all. */
    _wvAuthorCardPass(reader: CardReader, pv: View, popup: Overlay | null): boolean {
        try {
            const st = ofView(pv), P = Cu().waiveXrays(pv), w = popup && Cu().waiveXrays(popup), win = pv._iframeWindow;
            if (st.timer && win) { win.clearTimeout(st.timer); st.timer = 0; }
            if (!w || w.type !== "reference" || w.wvAuthor === undefined) {
                st.open = null;
                if (!st.on) clear(st);
                this._wvAuthorCardSoon(reader);
                return true;
            }
            const n = st.on;
            // Its name can be asked again: Zotero opens nothing over what it holds as selected.
            const drop = () => { const s = P._selectedOverlay; if (s && s.wvAuthor !== undefined) P._selectedOverlay = null; };
            if (!n || n.who !== Number(w.wvAuthor) || !win) { drop(); return false; }
            if (!w.wvNow) {
                st.timer = win.setTimeout(() => {
                    st.timer = 0;
                    if (st.on !== n || (P._overlayPopupDelayer && P._overlayPopupDelayer._outside)) { drop(); return; }
                    w.wvNow = true;
                    pv._onSetOverlayPopup(popup);
                }, REST_MS);
                return false;
            }
            if (!this._wvAuthorCardFill(reader, w, n.who)) { drop(); return false; }
            st.open = n;
            this._wvAuthorCardSoon(reader);
            return true;
        }
        catch (e) { say("popup", e); return !popup || popup.type !== "reference"; }
    }

    /** The popup `w` (waived) becomes a citation popup with the references by the author `who`. */
    _wvAuthorCardFill(reader: CardReader, w: Overlay, who: number): boolean {
        const list = this._wvAuthorCardList(reader), person = paperOf(reader).people[who], rwin = reader._iframeWindow;
        if (!list || !person || !rwin) return false;
        const texts = wvRefDittoTexts(list.map((e) => e.text || ""));
        let read = reads.get(list);
        if (!read) { read = wvArRead(texts); reads.set(list, read); }
        const found = wvAuthorRefs(read, person, texts), nowhere = { pageIndex: -1, rects: [[0, 0, 0, 0]] };
        const rows = found.hits.concat(found.maybe).map((h) => {
            const e = list[h.ref], shown = wvRefShown(e) || { sourceKey: "wv:" + h.ref, position: nowhere, text: e.text, chars: Array.from(e.text).map((c) => ({ c })) };
            // A name put back for a dash is not in the printed text: no bold.
            return { shown, span: texts[h.ref] === e.text ? [h.from, h.to] : [0, 0] };
        });
        const han = /\p{Script=Han}/u.test(person.last), n = found.hits.length, none = !rows.length;
        const card: Card = {
            name: han ? person.last + person.first : (person.first + " " + person.last).trim(),
            count: none ? wvStr("weavero-author-card-none", null, null) : wvStr("weavero-author-card-count", { n, total: list.length }, null),
            maybe: found.maybe.length ? wvStr("weavero-author-card-maybe", { n: found.maybe.length }, null) : "",
            foot: found.cut ? wvStr("weavero-author-card-cut", { n: found.cut }, null) : "",
            more: found.unread ? wvStr("weavero-author-card-unread", { n: found.unread }, null) : "",
            split: n, spans: rows.map((r) => r.span),
        };
        // What could not be copied for the reader comes back as it is: no card then (as in mark-card.ts).
        const refs = rows.map((r) => r.shown), theirs = wvCloneFor(refs, rwin) as ArrayLike<unknown>, drawn = wvCloneFor(card, rwin) as Card;
        if (theirs === refs || drawn === card) return false;
        w.type = "citation";
        w.references = theirs;
        w.wvCard = drawn;
        return true;
    }

    /** The reader's page once React has drawn: it keeps an open popup's rows when the next name has the same references, and
     *  nothing in the page tells it then. */
    _wvAuthorCardSoon(reader: CardReader): void {
        const rwin = reader._iframeWindow, doc = rwin && rwin.document;
        if (!rwin || !doc) return;
        rwin.setTimeout(() => {
            const lp = wvLivePlugin() as _AuthorCardMixin | null;
            if (!lp) return;
            for (const pop of doc.querySelectorAll(".citation-popup")) {
                const head = pop.querySelector(":scope > .wv-author-head"), card = lp._wvAuthorCardShown(reader, pop, pop.querySelectorAll(".reference-row").length);
                if ((head ? head.getAttribute("data-wv-card") : "") !== (card ? card.sig : "")) lp._wvRefsDecorate(reader, pop);
            }
        }, 0);
    }

    /** The card of the popup `pop`, which shows `rows` rows, when it is one. */
    _wvAuthorCardShown(reader: CardReader, pop: Element, rows: number): { card: Card; sig: string } | null {
        const ir = Cu().waiveXrays(reader._internalReader), s = ir && ir._state;
        for (const half of s ? wvPopupHalves(pop) : []) {
            const p = s![`${half}ViewOverlayPopup`];
            if (!p || p.type !== "citation" || !p.references || Number(p.references.length) !== rows) continue;
            return p.wvCard ? { card: p.wvCard, sig: [p.wvCard.name, p.wvCard.count, p.wvCard.maybe, p.wvCard.foot, p.wvCard.more].join("|") } : null;
        }
        return null;
    }

    /** The heading and the lines of the popup `pop` (refs.ts _wvRefsDecorate, before its rows). Where the name is in each row's
     *  text; null when the popup is no author's. */
    _wvAuthorCardDraw(reader: CardReader, pop: Element, on: boolean): Array<[number, number]> | null {
        try {
            const rows = pop.querySelectorAll(".reference-row"), got = on ? this._wvAuthorCardShown(reader, pop, rows.length) : null, head = pop.querySelector(":scope > .wv-author-head");
            const spans = got && Array.from({ length: rows.length }, (_x, i): [number, number] => [Number(got.card.spans[i][0]), Number(got.card.spans[i][1])]);
            if (head && got && head.getAttribute("data-wv-card") === got.sig) return spans;
            for (const el of pop.querySelectorAll("." + PART)) el.remove();
            const doc = pop.ownerDocument, inner = pop.querySelector(":scope > .inner");
            if (!got || !inner) return null;
            wvInjectStyle(doc, STYLE_ID, CSS);
            const part = (cls: string, text: string) => wvHtmlEl(doc, "div", PART + " " + cls, text) as HTMLElement;
            const title = part("wv-author-head", got.card.name);
            title.setAttribute("dir", "auto");
            title.setAttribute("data-wv-card", got.sig);
            inner.before(title, part("wv-author-count", got.card.count));
            const at = rows[Number(got.card.split)];
            if (got.card.maybe && at) at.before(part("wv-author-count", got.card.maybe));
            inner.after(...[got.card.foot, got.card.more].filter(Boolean).map((t) => part("wv-author-foot", t)));
            return spans;
        }
        catch (e) { say("heading", e); return null; }
    }

    /** The view given back. */
    _wvAuthorNamesOff(pv: View): void {
        const st = ofView(pv), win = pv._iframeWindow;
        clear(st);
        if (win) { if (st.timer) win.clearTimeout(st.timer); wvUnlisten(win, UP); wvUnlisten(win, OUT); }
        views.delete(keyOf(pv));
        wvUnwrap(pv, "_getSelectableOverlay", "authorNames");
        wvUnwrap(pv, "updateCursor", "authorNames");
        wvUnwrap(pv, "setOverlayPopup", "authorNames");
        wvUnwrap(pv, "_openOverlayPopup", "authorNames");
    }

    /** The reader's page given back. */
    _wvAuthorCardOff(doc: Document): void {
        for (const el of doc.querySelectorAll("." + PART)) el.remove();
        wvRemoveStyle(doc, STYLE_ID);
    }
}

const _authorCardDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_AuthorCardMixin.prototype);
delete (_authorCardDescriptors as { constructor?: unknown }).constructor;
export const authorCardMethods = _authorCardDescriptors;
