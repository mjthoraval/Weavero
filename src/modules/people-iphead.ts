// What the head of the Researcher tab's item pane says of a publication (paperinfo141f, MJT 2026-12-23: "with the same
// header as in the library tab"): the library's own head, as the user's View As has it (Zotero's extensions.zotero
// .itemPaneHeader: the title; the title, the creators and the year; a bibliography entry in a style and a language), drawn
// again when they change it. After elements/itemPaneHeader.js and scss/elements/_itemPaneHeader.scss; the element itself
// edits the title in place and needs an item of a library.
//
// A paper your libraries do not hold has the same three heads: its data are put in an item that is never saved, and
// Zotero's citation engine reads it from there. The engine is one of ours: Zotero keeps the one of its own pane, whose
// source of items this one changes.

import { wvCslClean, wvStyleHref } from "../lib/csl-html";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvSchemaReady } from "../lib/schema-ready";
import { wvLivePlugin } from "../lib/live";
import type { WvZItem, WvPpWorkRowLike } from "./people-ipane";

const MODE = "itemPaneHeader", STYLE = "itemPaneHeader.bibEntry.style", LOCALE = "itemPaneHeader.bibEntry.locale";
/** Zotero's own settings the head follows (people.ts _wvPeopleWirePrefWatch). */
export const WV_IP_HEAD_PREFS: readonly string[] = [MODE, STYLE, LOCALE];

interface CiteSys { retrieveItem(id: unknown): object }
interface CiteEngine { sys: CiteSys; updateItems(ids: unknown[]): void }
interface CiteStyle { styleID: string; categories?: string; getCiteProc(locale: string, format: string): CiteEngine }
interface UnsavedItem extends WvZItem { itemTypeID: number; setField(f: number, v: string): void; setCreators(c: object[]): void }
interface HeadZotero {
    debug(s: string): void;
    getString(k: string): string;
    Prefs: { get(k: string): string | undefined };
    Item: new (type: string) => UnsavedItem;
    ItemTypes: { getID(t: string): number | false };
    ItemFields: { getID(f: string): number | false; getFieldIDFromTypeAndBase(type: number, f: string): number | false; isValidForType(f: number, type: number): boolean };
    CreatorTypes: { getPrimaryIDForType(type: number): number; getName(id: number): string };
    Styles: { initialized(): boolean; init(): Promise<void>; get(id: unknown): CiteStyle | false };
    Cite: { makeFormattedBibliographyOrCitationList(engine: CiteEngine, items: Array<{ id: unknown }>, format: string, citations: boolean): string };
    Utilities: { Item: { itemToCSLJSON(item: unknown): object } };
}
declare const Zotero: HeadZotero;

/** The look of _itemPaneHeader.scss, on our own classes. */
export const WV_IP_HEAD_CSS = `
.wv-pp-ip-title { font-weight: 600; line-height: 1.333; }
.wv-pp-ip-cy, .wv-pp-ip-early { color: var(--fill-secondary); }
.wv-pp-ip-title + .wv-pp-ip-cy { margin-top: calc(var(--editable-text-tight-padding-block, 2px) + 1px); }
.wv-pp-ip-bib { line-height: 1.5; }
.wv-pp-ip-bib[data-wv-loading] { color: var(--fill-secondary); }
:is(.wv-pp-ip-title, .wv-pp-ip-cy, .wv-pp-ip-early, .wv-pp-ip-bib) { padding-inline: calc(var(--editable-text-tight-padding-inline, 4px) + 1px); overflow-wrap: anywhere; user-select: text; cursor: text; }
.wv-pp-ip-bib a[href] { cursor: pointer; }
`;

/** One author as Zotero has a creator. */
export interface WvIpCreator { last: string; first: string }

/** An item that is never saved, with what is known of a paper your libraries do not hold. */
function unsavedOf(r: WvPpWorkRowLike, who: readonly WvIpCreator[]): UnsavedItem {
    const F = Zotero.ItemFields, known = r.type || r.w.type || "";
    const it = new Zotero.Item(known && Zotero.ItemTypes.getID(known) ? known : "journalArticle");
    const type = it.itemTypeID, role = Zotero.CreatorTypes.getName(Zotero.CreatorTypes.getPrimaryIDForType(type));
    const date = String((r.w as { date?: string }).date || r.w.year || "");
    for (const [f, v] of [["title", r.w.title || r.w.doi || r.w.id], ["publicationTitle", r.venue], ["volume", r.volume], ["issue", r.issue], ["pages", r.pages], ["date", date], ["DOI", r.w.doi || ""]]) {
        const own = F.getID(f), id = F.getFieldIDFromTypeAndBase(type, f) || (own && F.isValidForType(own, type) ? own : false);
        if (id && v) it.setField(id, String(v));
    }
    it.setCreators(who.map((a) => (a.first ? { creatorType: role, lastName: a.last, firstName: a.first } : { creatorType: role, name: a.last })));
    return it;
}

let mine: { of: string; engine: CiteEngine } | null = null;
/** The paper the engine is asked for, by the id it is asked with. */
let asked: { id: string; it: UnsavedItem } | null = null;

/** The engine of `style` in `locale`, its items Zotero's, but for the paper `asked`. */
function engineOf(style: CiteStyle, locale: string): CiteEngine {
    const of = style.styleID + "|" + locale;
    if (mine && mine.of === of) return mine.engine;
    const engine = style.getCiteProc(locale, "html"), sys = engine.sys, theirs = sys.retrieveItem.bind(sys);
    sys.retrieveItem = (id: unknown) => {
        if (!asked || id !== asked.id) return theirs(id);
        return Object.assign(Zotero.Utilities.Item.itemToCSLJSON(asked.it), { id });
    };
    mine = { of, engine };
    return engine;
}

/** The bibliography entry of `it` in `into`; false where Zotero has none to show (the style is gone). */
function entryInto(into: HTMLElement, it: WvZItem, unsaved: UnsavedItem | null): boolean {
    const style = Zotero.Styles.get(Zotero.Prefs.get(STYLE));
    if (!style) return false;
    const engine = engineOf(style, Zotero.Prefs.get(LOCALE) || "");
    asked = unsaved ? { id: "wv-paper", it: unsaved } : null;
    let html = "";
    try {
        // Without this an item changed since would keep its entry (itemPaneHeader.js).
        engine.updateItems([]);
        html = Zotero.Cite.makeFormattedBibliographyOrCitationList(engine, [{ id: asked ? asked.id : it.id }], "html", false);
    }
    finally { asked = null; }
    const doc = into.ownerDocument.implementation.createHTMLDocument("");
    doc.body.innerHTML = html;
    // Only what a citation style writes goes into the window's document, as in the reference card.
    wvCslClean(doc.body);
    into.append(...Array.from(doc.body.childNodes));
    const body = into.querySelector<HTMLElement>(".csl-bib-body");
    if (!body) { into.textContent = ""; return false; }
    // The style's indents and line height, and a numeric style's number: as Zotero's head does.
    for (const p of ["margin-left", "margin-right", "text-indent", "line-height"]) body.style.removeProperty(p);
    const n = style.categories === "numeric" ? body.querySelector(".csl-entry > .csl-left-margin:first-child") : null;
    if (n) {
        const next = n.nextElementSibling;
        if (next && next.classList.contains("csl-right-inline")) { next.classList.remove("csl-right-inline"); next.removeAttribute("style"); }
        n.remove();
    }
    return true;
}

/** Zotero's styles were waited for in vain (they wait for its start-up update, which may never end): until they come, the
 *  title, the creators and the year, and why. Guard: test/people-ipane-form.spec.js. */
let late = false;

/** The head of the paper `r` in `box`, as View As has it: `item`, its copy in your libraries, or `who`, its authors as they are
 *  known. `titleInto` draws a title with its own markup; `again` is called once Zotero has read its styles. */
export function wvIpHeadDraw(box: HTMLElement, r: WvPpWorkRowLike, item: WvZItem | null, who: readonly WvIpCreator[], titleInto: (el: HTMLElement) => void, again: () => void) {
    const doc = box.ownerDocument, unsaved = item ? null : unsavedOf(r, who), it = item || (unsaved as UnsavedItem);
    let mode = Zotero.Prefs.get(MODE) || "title", early = false;
    box.textContent = "";
    if (mode === "bibEntry") {
        const el: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-bib", undefined, box);
        if (!Zotero.Styles.initialized()) {
            const styles = Zotero.Styles.init(), err = (e: unknown) => Zotero.debug("[Weavero] people item pane styles err: " + (e instanceof Error ? e.message : "?"));
            if (late) { el.remove(); mode = "titleCreatorYear"; early = true; }
            else {
                el.textContent = Zotero.getString("general.loading");
                el.setAttribute("data-wv-loading", "true");
                wvSchemaReady(styles).then((ok) => { if (!ok) { late = true; again(); } }).catch(err);
            }
            styles.then(() => { late = false; again(); }).catch(err);
        }
        else {
            let ok = false;
            try { ok = entryInto(el, it, unsaved); }
            catch (e) { mine = null; Zotero.debug("[Weavero] people item pane entry err: " + (e instanceof Error ? e.message : "?")); }
            // Zotero falls back on this too.
            if (!ok) { el.remove(); mode = "titleCreatorYear"; }
            else el.addEventListener("click", (e: MouseEvent) => {
                const a = e.target instanceof (doc.defaultView as Window & typeof globalThis).Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
                if (!a) return;
                e.preventDefault();
                const lp = wvLivePlugin() as unknown as { _launchURL(url: string, libraryID: number | null): void } | null;
                if (e.button === 0 && lp) lp._launchURL(wvStyleHref((a.getAttribute("href") || "").trim()), item ? item.libraryID : null);
            });
        }
    }
    box.setAttribute("data-wv-view", mode);
    if (mode === "bibEntry") return;
    const t: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ip-title", undefined, box);
    t.setAttribute("role", "heading");
    t.setAttribute("aria-level", "2");
    titleInto(t);
    if (mode !== "titleCreatorYear") return;
    const by = String(it.getField("firstCreator") || ""), year = String(it.getField("year") || "");
    const line = (by + (year ? " (" + year + ")" : "")).trim();
    if (line) wvHtmlEl(doc, "div", "wv-pp-ip-cy", line, box);
    if (early) wvHtmlEl(doc, "div", "wv-pp-ip-early", wvStr("weavero-people-ip-early", null, null), box);
}
