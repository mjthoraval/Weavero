// A paper in a list, drawn the same everywhere (refline148; the words: lib/ref-line.ts). Three sizes, by the room there is:
//   short    one line, who and what, cut at its end: short lists, menus, pickers; without a title, who and where (wvRefShort);
//   full     who and what on two lines at most, then where on a line of its own, whose journal alone is shortened: every
//            list of a pane or a window;
//   printed  a reference nothing is known of but its text: that text, three lines at most, no field guessed from it.
// A printed reference has the form of a paper of the library, as far as each part of it is sure (wvRefDrawText; MJT 2026-12-27, "Why use
// different formattinf for papers in my library or not?"); the rest of it stands as printed, its whole text in the row's tooltip.
// The cuts are CSS's (line-clamp, flex): nothing is measured, so a long list costs what it did.

import { wvHtmlEl, wvTitleInto } from "../lib/dom";
import { wvInjectStyle } from "../lib/style";
import { wvStr } from "../lib/l10n";
import { wvPpSplitName } from "../lib/people-record";
import { wvRefRead } from "../lib/ref-form";
import { WvRefWhere, WvRefWords, wvRefCite, wvRefWhere, wvRefWorkWhere, wvRefYear } from "../lib/ref-line";
import { wvRefFront } from "../lib/ref-shown";
import type { WvCoWork } from "../lib/cited-online";

export type { WvRefWords } from "../lib/ref-line";
export type WvRefSize = "short" | "full";

const STYLE_ID = "wv-ref-line-style";
const CSS = `
[data-wv-ref] { min-width: 0; overflow-wrap: anywhere; }
.wv-ref-what { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
[data-wv-ref="printed"] > .wv-ref-what { -webkit-line-clamp: 3; }
[data-wv-ref="short"] > .wv-ref-what { display: block; -webkit-line-clamp: none; text-overflow: ellipsis; white-space: nowrap; }
/* A subscript does not push the lines apart; the color of a word found in a line that is cut does not show under the last one. */
.wv-ref-what :is(sub, sup) { line-height: 0; }
@media not (forced-colors) {
    .wv-ref-what :not(sub, sup) > .wv-lf-hl { --wv-hl: color-mix(in srgb, var(--color-accent, Highlight) 28%, transparent); background: linear-gradient(var(--wv-hl), var(--wv-hl)) center / 100% 1lh no-repeat; }
}
.wv-ref-title { color: var(--fill-secondary, GrayText); }
/* The "…" of a line that is cut is painted with its box's fill: the title's color. Its words keep their own: who and when, and the
   number, the row's, whatever that is (a selected one's is white). */
[data-wv-ref] > .wv-ref-what[data-wv-two] { -webkit-text-fill-color: var(--fill-secondary, GrayText); }
[data-wv-ref] > .wv-ref-what[data-wv-two] > * { -webkit-text-fill-color: currentcolor; }
.wv-ref-where { display: flex; min-width: 0; white-space: pre; color: var(--fill-secondary, GrayText); }
.wv-ref-pub { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* Slanted letters stand out of their box on both sides: room for them inside it, the line at the same place. */
.wv-ref-pub[data-journal] { font-style: italic; margin-inline-start: -2px; padding-inline: 2px 1px; }
.wv-ref-nums { flex: none; max-width: 85%; overflow: hidden; text-overflow: ellipsis; }
`;
/** The windows this build has put the sheet in: looked for once a window, not once a row. */
const styled: WeakSet<Document> = new WeakSet();
/** The sheet of these rows in `doc`. */
export function wvRefLineStyle(doc: Document): void { if (styled.has(doc)) return; wvInjectStyle(doc, STYLE_ID, CSS); styled.add(doc); }

/** The words of an item of yours, from its fields through Zotero's base ones (a chapter's book, a thesis's university). */
export function wvRefOfItem(it: Zotero.Item): WvRefWords {
    const f = (k: string, mapped = true): string => { try { return String(it.getField(k, false, mapped) || ""); } catch (e) { return ""; } };
    const title = String(it.getDisplayTitle() || "").trim() || wvStr("weavero-common-untitled");
    if (!it.isRegularItem()) return { cite: "", title, pub: "", journal: false, nums: "" };
    const journal = f("publicationTitle", false), year = wvRefYear(String(it.getField("date", true, true) || ""));
    return {
        cite: wvRefCite(f("firstCreator"), year), title,
        // Only the fields its line is made of: a list reads this for every row.
        ...wvRefWhere({ year, volume: f("volume"), issue: f("issue"), pages: f("pages"), ...(journal ? { journal } : { container: f("publicationTitle"), publisher: f("publisher"), number: f("number") }) }),
    };
}

/** When the item with this id last changed, for the signature of a row that draws its words: changed since, drawn again. */
export function wvItemSaid(id: number): string {
    try { const it = Zotero.Items.get(id); return "@" + (it ? it.dateModified : ""); } catch (e) { return "@"; }   // ignored: a library not loaded yet
}

/** Full names as Zotero's Creator column says them: one, "A and B", "A et al.". */
export function wvRefWho(names: string[]): string {
    const type = Zotero.CreatorTypes.getID("author") as number;
    const items = Zotero.Items as unknown as { getFirstCreatorFromData(itemTypeID: number, d: object[], o: { omitBidiIsolates: boolean }): string };
    return items.getFirstCreatorFromData(Zotero.ItemTypes.getID("journalArticle") as number,
        names.slice(0, 3).map((n) => ({ creatorTypeID: type, firstName: "", lastName: wvPpSplitName(n).last || n.trim() })), { omitBidiIsolates: true });
}

/** Surnames alone, said the same way. */
function wvRefWhoOf(surnames: string[]): string {
    const type = Zotero.CreatorTypes.getID("author") as number, items = Zotero.Items as unknown as { getFirstCreatorFromData(itemTypeID: number, d: object[], o: { omitBidiIsolates: boolean }): string };
    return items.getFirstCreatorFromData(Zotero.ItemTypes.getID("journalArticle") as number, surnames.slice(0, 3).map((lastName) => ({ creatorTypeID: type, firstName: "", lastName })), { omitBidiIsolates: true });
}

/** A printed reference as every row says it (lib/ref-form.ts wvRefRead). `sure`: who and when are known. `where`: where it is, or what is printed after
 *  its title; without a title, for a row of one line alone. `rest`: with no title, the printed text, without its authors when `cite` says all of
 *  them. */
export interface WvRefTextWords { cite: string; year: number; sure: boolean; title: string; where: WvRefWhere; rest: string }
export function wvRefOfText(text: string): WvRefTextWords {
    const r = wvRefRead(text), at = { cite: r.names.length ? wvRefCite(wvRefWhoOf(r.names), r.year) : r.cite, year: parseInt(r.year, 10) || 0, sure: r.sure, title: r.title };
    return r.title && r.rest ? { ...at, where: { pub: r.rest, journal: false, nums: "" }, rest: "" } : { ...at, where: r.where, rest: r.rest };
}

/** The words of a paper you do not have, as OpenAlex gave it. */
export function wvRefOfWork(w: WvCoWork): WvRefWords {
    return { cite: wvRefCite(wvRefWho(w.authors), w.year), title: w.title, ...wvRefWorkWhere(w) };
}

/** The words of one of a researcher's publications: your copy's, else OpenAlex's. */
export function wvRefOfPub(r: WvRefPub, item?: unknown): WvRefWords {
    if (item) return wvRefOfItem(item as Zotero.Item);
    const w = r.w, year = w.year ? String(w.year) : "", place = r.type === "preprint" ? "repository" : r.type && r.type !== "journalArticle" ? "other" : "";
    return { cite: wvRefCite(wvRefWho(w.authors || []), year), title: w.title || w.doi || w.id, ...wvRefWorkWhere({ year, doi: w.doi, pub: r.venue, volume: r.volume, issue: r.issue, pages: r.pages, place }) };
}
interface WvRefPub { w: { id: string; doi: string; title: string; year: number | null; authors: string[] }; type: string; venue: string; volume: string; issue: string; pages: string }

/** The title in a box wvRefDraw gave. */
export const wvRefTitle = (box: Element): HTMLElement => (box.querySelector(".wv-ref-title") || box.querySelector(".wv-ref-who")) as HTMLElement;

/** A row's words, empty, made once a window and copied for each row: eight elements made one by one took 29 µs a row, and
 *  a list draws a hundred at once (test/cited-by.spec.js "a work cited by 20,000 PDFs"). */
const blanks: WeakMap<Document, DocumentFragment> = new WeakMap();
function blank(doc: Document): DocumentFragment {
    let f = blanks.get(doc);
    if (!f) {
        wvRefLineStyle(doc);
        f = doc.createDocumentFragment();
        const box = wvHtmlEl(doc, "span", "wv-ref-what", undefined, f);
        wvHtmlEl(doc, "span", "wv-ref-who", undefined, box);
        box.append(" ");
        wvHtmlEl(doc, "span", "wv-ref-title", undefined, box);
        f.append(" ");
        const where = wvHtmlEl(doc, "span", "wv-ref-where", undefined, f);
        wvHtmlEl(doc, "span", "wv-ref-pub", undefined, where);
        wvHtmlEl(doc, "span", "wv-ref-nums", undefined, where);
        blanks.set(doc, f);
    }
    return f.cloneNode(true) as DocumentFragment;
}

/** `f` in `tx`, in place of what is there but for the marks put at the start of its first part (a retracted paper's, a
 *  preprint's), which come and go on their own (retraction.ts wvRtInto, pubver.ts wvPvInto). */
function put(tx: HTMLElement, f: DocumentFragment, size: WvRefSize | "printed", label: string): HTMLElement {
    let box = f.firstElementChild as HTMLElement;
    if (label) {
        const lab = wvHtmlEl(tx.ownerDocument, "span", "wv-refs-sec-label", label);
        box.prepend(lab, " ");
    }
    const was = tx.firstChild ? tx.querySelector(":scope > .wv-ref-what") : null;
    if (was) {
        // The same box: the answer that comes later, and what looks the marks up again, know it by itself.
        was.replaceChildren(...Array.from(was.children).filter((el) => el.matches(".wv-rt-mark, .wv-pv-mark")), ...Array.from(box.childNodes));
        was.toggleAttribute("data-wv-two", box.hasAttribute("data-wv-two"));
        box.replaceWith(was);
        box = was as HTMLElement;
    }
    tx.replaceChildren(f);
    tx.setAttribute("data-wv-ref", size);
    return box;
}

/** The paper `r` in `tx`, in place of what is there; `label`: its number in the paper that cites it, first. Returns the box
 *  of the first part, where a mark goes. */
export function wvRefDraw(tx: HTMLElement, r: WvRefWords, size: WvRefSize, label = ""): HTMLElement {
    const f = blank(tx.ownerDocument), box = f.firstElementChild as HTMLElement, who = box.firstElementChild as HTMLElement, title = box.lastElementChild as HTMLElement, where = f.lastElementChild as HTMLElement;
    // Nothing before it: the title is what the row is known by, in the text's own color.
    const at = r.cite ? title : who;
    if (r.cite) who.textContent = r.cite;
    if (r.title.includes("<")) wvTitleInto(at, r.title); else at.textContent = r.title;
    if (!r.cite || !r.title) { title.previousSibling!.remove(); title.remove(); }
    else box.setAttribute("data-wv-two", "");
    if (size === "short" || !(r.pub || r.nums)) { where.previousSibling!.remove(); where.remove(); }
    else {
        const pub = where.firstElementChild as HTMLElement, nums = where.lastElementChild as HTMLElement;
        if (r.pub) { pub.textContent = r.pub; if (r.journal) pub.setAttribute("data-journal", ""); } else pub.remove();
        if (r.nums) nums.textContent = r.nums; else nums.remove();
    }
    return put(tx, f, size, label);
}

/** The printed reference `text`, without its number `label`, in a list of a pane: who and when first when both are sure; else as printed. */
export function wvRefDrawText(tx: HTMLElement, text: string, label = ""): HTMLElement {
    const w = wvRefOfText(text);
    return w.sure ? wvRefDraw(tx, { cite: w.cite, title: w.title || w.rest, ...(w.title ? w.where : { pub: "", journal: false, nums: "" }) }, "full", label) : wvRefPrinted(tx, text, label);
}

/** Its number in the list it was read from. */
const LIST_NO = /^(?:\[\d{1,4}\]|\(\d{1,4}\)|\d{1,3}\.)\s+/;

/** The paper in one line, for every short list: who and when, then its title; none known, where it was published, in the title's
 *  place (MJT 2026-12-27, "Why no more metadata?"); neither, its entry as printed (`rest`, else `text`, asked for then only), after who
 *  and when: the line is cut, most often before its year. */
export function wvRefShort(tx: HTMLElement, w: { cite: string; year?: number; title: string; where: WvRefWhere; rest?: string }, text: () => string): HTMLElement {
    const known = !w.title && !!(w.where.pub || w.where.nums), whole = w.title || known ? "" : w.rest || text().replace(LIST_NO, ""), cite = whole ? wvRefFront(w) : w.cite;
    if (whole && !cite) return wvRefPrinted(tx, whole, "", "short");
    const box = wvRefDraw(tx, { cite, title: w.title, pub: "", journal: false, nums: "" }, "short");
    if (known || whole && whole !== cite) box.setAttribute("data-wv-two", "");
    if (known) {
        const at = wvHtmlEl(tx.ownerDocument, "span", "wv-ref-title", undefined, box);
        if (w.cite) at.before(" ");
        wvRefWhereInto(w.where, at);
    }
    else if (whole && whole !== cite) { box.append(" "); wvHtmlEl(tx.ownerDocument, "span", "wv-ref-title", whole, box); }
    return box;
}

/** Where alone, in `into`, for a row with a layout of its own (the Connections window's); empty when nothing is known. */
export function wvRefWhereEl(w: WvRefWhere, into: Element): HTMLElement {
    const doc = into.ownerDocument, el = wvHtmlEl(doc, "span", "wv-ref-where", undefined, into) as HTMLElement;
    wvRefLineStyle(doc);
    wvRefWhereInto(w, el);
    return el;
}
function wvRefWhereInto(w: WvRefWhere, el: Element): void {
    const doc = el.ownerDocument;
    if (w.pub) { const p = wvHtmlEl(doc, "span", "wv-ref-pub", w.pub, el); if (w.journal) p.setAttribute("data-journal", ""); }
    if (w.nums) wvHtmlEl(doc, "span", "wv-ref-nums", w.nums, el);
}

/** A reference as the paper prints it. */
export function wvRefPrinted(tx: HTMLElement, text: string, label = "", size: "printed" | "short" = "printed"): HTMLElement {
    const doc = tx.ownerDocument, f = doc.createDocumentFragment();
    wvRefLineStyle(doc);
    wvHtmlEl(doc, "span", "wv-ref-what", text, f);
    return put(tx, f, size, label);
}
