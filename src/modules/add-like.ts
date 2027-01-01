// A paper that is in the library already, without its DOI (addsure149; addcmp147's fault 5: it got a second copy). When the DOI finds
// nothing in the target library, the reference's text is given to the References list's own matcher (lib/ref-match.ts); an item it
// finds there that has no DOI stops the Add, and the popup asks: Show It, or Add Anyway. Nothing is merged, and nothing is written
// into the older item. Only a reference has such a text; a paper added from the Researchers page has its DOI alone. That it is there "already"
// is said only when its title, its people, its year and where it was printed all agree (lib/ref-sure.ts); else that it may be.
// Guards: test/add-missing.spec.js, test/unit/add-like.unit.ts.

import { wvRefIndexGet, wvRefMatch, wvRefYears, type WvRefIndex } from "../lib/ref-match";
import { wvRefSure } from "../lib/ref-sure";
import { wvRefDoiUrl } from "../lib/ref-web";
import { wvHtmlEl, wvTitlePlain } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import type { WvAmItem } from "./add-missing";

/** The older item, and whether it is certain: by its title, by no other work's, and by the rest of the reference. */
export interface WvAmLike { id: number; title: string; sure: boolean }

type Pane = { selectItem(id: number): Promise<unknown> };
declare const Zotero: { ItemTypes: { getName(id: number): string }; Items: { get(id: number): WvAmItem | false | null | undefined }; getActiveZoteroPane(): Pane | null; launchURL(url: string): void; logError(e: unknown): void };

/** What is read of the older item: a base field's own name in its type too. */
interface Older { itemTypeID: number; getField(field: string, unformatted?: boolean, includeBase?: boolean): string | number; getCreators(): Array<{ firstName?: string; lastName?: string; creatorTypeID?: number }> }
/** Zotero's types by Crossref's names; of any other, nothing is certain. */
const KINDS: Record<string, string> = { journalArticle: "journal-article", conferencePaper: "proceedings-article", bookSection: "book-chapter", book: "book", thesis: "dissertation", preprint: "posted-content", report: "report" };

/** Does the whole of the reference `text` say that it is `it`: title, people, year and place? */
export function wvAmSurely(text: string, it: Older): boolean {
    const of = (f: string): string => String(it.getField(f, true, true) || ""), all = it.getCreators(), year = /\d{4}/.exec(of("date"));
    if (!year || !wvRefYears(text).includes(year[0])) return false;
    return wvRefSure(text, {
        type: KINDS[Zotero.ItemTypes.getName(it.itemTypeID)] || "other", title: [of("title")], volume: of("volume"), issue: of("issue"), page: of("pages"), publisher: of("publisher"),
        author: all.filter((c) => c.creatorTypeID === all[0].creatorTypeID).map((c) => ({ given: c.firstName || "", family: c.lastName || "" })),
        "container-title": [of("publicationTitle")].filter((s) => !!s), "short-container-title": [of("journalAbbreviation")].filter((s) => !!s),
    }).sure === "sure";
}

/** The item of library `lib` without a DOI that the reference `text` names, or null. `dois`: taken out of the text, which would find
 *  the paper in another library by them, and stop there. */
export async function wvAmFindLike(index: Promise<unknown>, load: (id: number) => Promise<WvAmItem | null>, lib: number, text: string, dois: readonly string[]): Promise<WvAmLike | null> {
    try {
        const ix = await index as WvRefIndex | null;
        if (!ix || !text) return null;
        let t = text;
        // Each time it is printed: "doi:10.1/x https://doi.org/10.1/x".
        for (const d of dois) if (d) t = t.replace(new RegExp(d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "");
        const m = wvRefMatch(ix, t);
        // `book`: the book a cited chapter is in, not the paper.
        if (!m || m.book) return null;
        for (const id of m.ids.concat(m.ambiguous || [])) {
            const r = wvRefIndexGet(ix, id);
            if (!r || r.lib !== lib || r.dois.length) continue;
            const it = await load(id);
            if (it && !it.deleted && it.isRegularItem() && !it.getField("DOI")) return { id, title: wvTitlePlain(String(it.getDisplayTitle() || "")), sure: m.how === "title" && !m.ambiguous && m.ids.includes(id) && wvAmSurely(t, it as unknown as Older) };
        }
    }
    catch (e) { Zotero.logError(e); }
    return null;
}

/** Crossref's nearest paper, which may be another one than the reference's: what it is, its DOI. */
export interface WvAmMaybe { maybe: string; doi: string }

/** What the paper's line says of `like`, and, once the others are done (`ask`), its two buttons. */
export function wvAmLikeLine(doc: Document & { createXULElement(n: string): Element }, text: Element, like: WvAmLike | WvAmMaybe, ask: boolean, win: Window, anyway: () => void) {
    wvHtmlEl(doc, "div", "wv-am-note", "maybe" in like ? wvStr("weavero-addmiss-maybe", { paper: like.maybe }, null) : wvStr(like.sure ? "weavero-addmiss-like" : "weavero-addmiss-like-maybe", { title: like.title }, null), text);
    if (!ask) return;
    const row = wvHtmlEl(doc, "div", "wv-am-acts", undefined, text);
    const put = (what: string, id: string, go: () => void) => {
        const b = doc.createXULElement("button");
        b.setAttribute("data-wv-am", what);
        b.setAttribute("label", wvStr(id, null, null));
        b.addEventListener("command", go);
        row.appendChild(b);
    };
    put("show", "weavero-addmiss-like-show", () => {
        if ("maybe" in like) { Zotero.launchURL(wvRefDoiUrl(like.doi)); return; }
        const it = Zotero.Items.get(like.id), zp = (win as Window & { ZoteroPane?: Pane }).ZoteroPane || Zotero.getActiveZoteroPane();
        if (it && !it.deleted && zp) zp.selectItem(like.id).catch((e: unknown) => Zotero.logError(e));
    });
    put("anyway", "weavero-addmiss-like-anyway", anyway);
}
