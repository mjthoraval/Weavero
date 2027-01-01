// Module: the card on the mark beside an author's name (markcard361; MJT 2026-12-30 00:38: "I was also asking for the popup
// that comes from the affiliation mark next to the author").
//
// THE CASE. The PDF links the "1" after a name to its address lower on the same page, and Zotero shows a PICTURE of that piece
// of page, a red dot over the number (APS files: some 70 points too high). When the page says surely what the mark stands
// for (lib/author-mark.ts: exactly one line opens with it), the popup becomes the address or the note as printed, and the
// other authors with the same mark. Not sure: Zotero's picture stays. A click is Zotero's in both cases, and so is Back.
//
// THE POPUP is Zotero's own footnote popup (reader overlay-popup/footnote-popup.js; it draws an EPUB's notes, in 10 as in 11),
// put in place of the picture at the reader's popup choke point (reader.ts _wvWirePreviewLinkZones, after the reference cards:
// a citation keeps its own). Its content is a string of ours in a frame without scripts: nothing is drawn into the page and
// nothing is to be given back but the sheet with the popup's width. Previews switched off in Zotero's Aa popup: no card.
//
// Mixed onto WeaveroPlugin.prototype through refs.ts (refsMethods).

import { wvAuthorMark, type WvAmCard, type WvAmChar, type WvAmLink, type WvAmPerson } from "../lib/author-mark";
import { wvHtmlEl } from "../lib/dom";
import { wvLinkColor } from "../lib/links";
import { wvStr } from "../lib/l10n";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvCloneFor } from "../lib/xray";

declare const Components: { utils: { waiveXrays<T>(x: T): T; unwaiveXrays<T>(x: T): T } };

type Rects = ArrayLike<ArrayLike<number>>;
interface Position { pageIndex: number; rects: Rects }
interface Overlay { type: string; url?: string; position?: Position; destinationPosition?: Position }
/** A PDF view of the reader's, as far as it is read here. */
interface View { _pdfPages?: { [page: number]: { chars?: ArrayLike<WvAmChar>; overlays?: ArrayLike<Overlay> } | undefined }; _iframeWindow?: Window }
interface CardReader { itemID?: number; _iframeWindow?: Window }
interface Creators { itemTypeID: number; getCreators(): Array<{ firstName?: string; lastName?: string; creatorTypeID: number }> }

const STYLE_ID = "wv-mark-card-style";
/** As drawn: at most 372 px wide, the names on at most three lines. */
const MAX_WIDTH = 372, SIDE = 10, GAP = 6, NAME_LINES = 3;
/** A mark's link is a few points wide: a line of text under one is none. */
const MAX_LINK_WIDTH = 60;

const nums = (r: ArrayLike<number>): number[] => [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])];
const rectsOf = (p: Position | undefined): number[][] => { const out: number[][] = [], rs = p && p.rects; for (let i = 0; rs && i < rs.length; i++) out.push(nums(rs[i])); return out; };
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

export type WvPageChar = WvAmChar & { fontSize?: number };
/** A page's characters, read out of the reader's compartment once (author-card.ts reads them too). By the object itself: each
 *  read through a waived view gives another waiver of it. */
const plainOf = new WeakMap<object, WvPageChar[]>();
export function wvPageChars(cs: ArrayLike<WvPageChar>): WvPageChar[] {
    const key = Components.utils.unwaiveXrays(cs), hit = plainOf.get(key);
    if (hit) return hit;
    const out: WvPageChar[] = [];
    for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        out.push({ c: String(c.c || ""), rect: nums(c.rect), sup: !!c.sup, spaceAfter: !!c.spaceAfter, lineBreakAfter: !!c.lineBreakAfter, paragraphBreakAfter: !!c.paragraphBreakAfter, ignorable: !!c.ignorable, fontSize: Number(c.fontSize) || undefined });
    }
    plainOf.set(key, out);
    return out;
}

/** The authors of the paper: its item's, no editors. */
export function wvPaperAuthors(itemID: number | undefined): WvAmPerson[] {
    const att = itemID ? Zotero.Items.get(itemID) : null, item = (att && att.parentItem || null) as unknown as Creators | null;
    if (!item) return [];
    const main = Zotero.CreatorTypes.getPrimaryIDForType(item.itemTypeID);
    return item.getCreators().filter((c) => c.creatorTypeID === main).map((c) => ({ last: String(c.lastName || ""), first: String(c.firstName || "") })).filter((p) => !!p.last);
}

/** The card's text as the popup's HTML, its sheet and its width. */
export function wvMarkCardHtml(card: WvAmCard, look: { dark: boolean; font: string; size: number; ink: string; faint: string; max: number; measure(s: string): number }): { content: string; css: string; width: number } {
    const text = card.parts.map((p) => p.t).join(""), side = Math.ceil(look.measure(card.mark)) + GAP;
    const room = NAME_LINES * (look.max - 2 * SIDE - side) * 0.93, names = card.shared || [];
    const line = (n: number) => n < names.length ? wvStr("weavero-mark-card-shared-more", { names: names.slice(0, n).join(", "), n: names.length - n }, null) : wvStr("weavero-mark-card-shared", { names: names.join(", ") }, null);
    let n = names.length;
    // Never "and 1 more": the one name takes no more room.
    while (n > 1 && (look.measure(line(n)) > room || names.length - n === 1)) n--;
    const also = names.length ? line(n) : "";
    const parts = card.parts.map((p) => p.url && /^(?:https?|mailto):/i.test(p.url) ? '<a href="' + esc(p.url) + '">' + esc(p.t) + "</a>" : esc(p.t)).join("");
    const width = Math.min(look.max, Math.ceil(Math.max(look.measure(text), look.measure(also))) + side + 2 * SIDE + 2);
    return {
        content: '<div class="card"><span class="mark">' + esc(card.mark) + '</span><div dir="auto">' + parts + "</div>" + (also ? '<div class="also" dir="auto">' + esc(also) + "</div>" : "") + "</div>",
        css: ":root { color-scheme: " + (look.dark ? "dark" : "light") + "; background: transparent; }"
            + " body { margin: 0; padding: 8px " + SIDE + "px; font: " + look.size + "px/1.3 " + look.font + "; color: " + look.ink + "; overflow-wrap: break-word; }"
            + " .card { display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: " + GAP + "px; row-gap: 3px; }"
            + " .mark, .also { color: " + look.faint + "; } .also { grid-column: 2; }"
            + " a { color: " + wvLinkColor("http", look.dark) + "; text-decoration: none; } a:hover { text-decoration: underline; }",
        width,
    };
}

class _MarkCardMixin {
    declare _wvPref: (key: string) => unknown;
    declare _wvRefsOn: () => boolean;

    /** What the mark under the PDF link `overlay` of the view `pv` stands for; null when that is not sure. */
    _wvMarkCardOf(reader: CardReader, pv: View, overlay: Overlay): WvAmCard | null {
        const Cu = Components.utils, o = Cu.waiveXrays(overlay), at = o.position, to = o.destinationPosition;
        if (o.type !== "internal-link" || !at || !to || Number(at.pageIndex) !== Number(to.pageIndex)) return null;
        const link = rectsOf(at);
        if (!link.length || link.some((r) => r[2] - r[0] > MAX_LINK_WIDTH)) return null;
        const pages = Cu.waiveXrays(pv)._pdfPages, page = pages && pages[Number(at.pageIndex)];
        if (!page || !page.chars || !page.chars.length) return null;
        const people = wvPaperAuthors(reader.itemID);
        if (!people.length) return null;
        const urls: WvAmLink[] = [];
        for (let i = 0; page.overlays && i < page.overlays.length; i++) {
            const x = page.overlays[i];
            if (x && x.type === "external-link" && x.url) urls.push({ url: String(x.url), rects: rectsOf(x.position) });
        }
        return wvAuthorMark(wvPageChars(page.chars), link, people, urls);
    }

    /** The internal-link `popup` Zotero is about to show becomes, in place, the card of its mark. True when it did. */
    _wvMarkCardSwap(reader: CardReader, pv: View, popup: Overlay): boolean {
        try {
            if (!this._wvRefsOn() || !this._wvPref("referencesAuthorCard")) return false;
            const card = this._wvMarkCardOf(reader, pv, popup), rwin = reader._iframeWindow, root = rwin && rwin.document.documentElement;
            if (!card || !rwin || !root) return false;
            const of = rwin.getComputedStyle(root), text = rwin.getComputedStyle(rwin.document.body || root), ink = (name: string, or: string) => (of && of.getPropertyValue(name).trim()) || or;
            const dark = rwin.matchMedia("(prefers-color-scheme: dark)")?.matches || false, font = (text && text.fontFamily) || "sans-serif", size = parseFloat((text && text.fontSize) || "") || 13;
            const pen = (wvHtmlEl(rwin.document, "canvas") as HTMLCanvasElement).getContext("2d");
            if (pen) pen.font = size + "px " + font;
            const view = pv._iframeWindow ? pv._iframeWindow.innerWidth - 4 * SIDE : MAX_WIDTH;
            const html = wvMarkCardHtml(card, {
                dark, font, size, ink: ink("--fill-primary", dark ? "#ffffffe5" : "#000000d9"), faint: ink("--fill-secondary", dark ? "#ffffff8c" : "#00000080"),
                max: Math.max(180, Math.min(MAX_WIDTH, view)), measure: (s) => pen ? pen.measureText(s).width : s.length * size * 0.5,
            });
            // All that can fail comes first: Zotero's popup is whole until then. wvCloneFor gives back what it could not copy.
            const own = {}, ref: unknown = wvCloneFor(own, rwin);
            if (ref === own) return false;
            wvInjectStyle(rwin.document, STYLE_ID, ".footnote-popup iframe { width: " + html.width + "px; }");
            // The popup object stays the reader's own; its link and place, and whether a click keeps it open, too.
            const w = Components.utils.waiveXrays(popup) as unknown as Record<string, unknown>;
            for (const k of Object.keys(w)) if (k !== "rect" && k !== "position" && k !== "persistent") delete w[k];
            w.content = html.content;
            w.css = html.css;
            w.ref = ref;
            w.type = "footnote";
            return true;
        }
        catch (e) { Zotero.debug("[Weavero] mark card err: " + (e instanceof Error ? e.message : String(e as string))); return false; }
    }

    /** The reader's page given back. */
    _wvMarkCardOff(doc: Document): void { wvRemoveStyle(doc, STYLE_ID); }
}

const _markCardDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_MarkCardMixin.prototype);
delete (_markCardDescriptors as { constructor?: unknown }).constructor;
export const markCardMethods = _markCardDescriptors;
