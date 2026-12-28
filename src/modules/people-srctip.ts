// The Researchers tab's "From: ..." tooltips: lib/people-srctip.ts's rule in the interface's words (srctip140, MJT
// 2026-12-22 12:30: "Wherever possible and suitable, I should be able to see by hovering where the data is from"). The
// wording is the family tree's (people-lineage.ts, its chips), the names and the order the Data Sources page's. Shown
// through Gecko's own tooltip (`title`), which a screen reader reads as the description of what the keys reach.
// Nothing is asked online: the sources and the days are the record's and the cache's.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { WV_PP_SOURCES, WvPpLine, WvPpNameOrder, WvPpRecord, WvPpRef, WvPpSource, wvPpNameTextAs, wvPpShown } from "../lib/people-record";
import { WvPpFrom, WvPpFromWords, wvPpFromEach, wvPpFromLines, wvPpFromText, wvPpLinesOf, wvPpYearsFrom } from "../lib/people-srctip";
import { wvNetOn } from "../lib/net-gate";
import { wvNetName } from "../lib/net-sources";
import { WV_PS_LOOKUP } from "../lib/people-srcstat";
import { WV_PP_LOOK_TWO } from "../lib/people-look-two";
import { WV_PP_SRC_LINE } from "./people-pane";

declare const Zotero: { locale?: string };

/** The user's own sources: nothing outside. */
export const WV_PP_LOCAL: readonly string[] = ["radar", "items", "me"];

/** Every source of a researcher's data: WV_PP_SRC_LINE's order, then any the record's table has besides, the user's own last. */
export const wvPpSrcOrder = (): string[] => {
    const out = Object.keys(WV_PP_SRC_LINE);
    for (const k of Object.keys(WV_PP_SOURCES)) if (!out.includes(k) && !WV_PP_LOCAL.includes(k)) out.push(k);
    return out.concat(WV_PP_LOCAL);
};

/** A source's name as a value's source: "you", "your items", "alerts file", else its proper name. */
export const wvPpSrcName = (s: string): string => (s === "me" ? wvStr("weavero-people-source-me", null, null)
    : s === "items" ? wvStr("weavero-people-source-items", null, null)
        : s === "radar" ? wvStr("weavero-people-source-radar", null, null)
            : WV_PP_SRC_LINE[s] ? WV_PP_SRC_LINE[s].name : WV_PP_SOURCES[s as WvPpSource] ? WV_PP_SOURCES[s as WvPpSource].name : s);

/** `name` of source `s` as shown, marked when the user turned that service off in Settings (netset141; MJT 2026-12-23
 *  06:36, "Kept and marked": what it gave stays, the page says that it is not asked any more): "theses.fr, off" alone,
 *  "theses.fr (off)" among others. */
export const wvPpSrcMark = (s: string, name: string, alone?: boolean): string => (wvNetOn(s) ? name : wvStr("weavero-source-off", { source: name, how: alone ? "alone" : "list" }, null));

/** Beside a fact, "theses.fr, off" when every source of it is a service turned off; nothing when one still tells it. */
export function wvPpSrcOffNote(doc: Document, sources: readonly string[], parent: Element): HTMLElement | null {
    if (!sources.length || sources.some((s) => wvNetOn(s))) return null;
    const own = sources.filter((s, i) => sources.indexOf(s) === i), order = wvPpSrcOrder();
    own.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const el = wvHtmlEl(doc, "span", "wv-pp-srcoff", wvStr("weavero-source-off", { source: wvPpAndList(own.map(wvPpSrcName)), how: "alone" }, null), parent) as HTMLElement;
    el.setAttribute("data-wv-pp-srcoff", own.join(","));
    return el;
}

/** "A, B and C" in the interface's language. */
export const wvPpAndList = (names: string[]): string => {
    try { return new Intl.ListFormat(Zotero.locale || undefined, { type: "conjunction" }).format(names); } catch (e) { return names.join(", "); }
};

/** The names of the services a lookup asks, in the table's order: not the ones turned off. `one`: the look-up of one
 *  researcher, on a click, which asks two more after them (lib/people-look-two.ts). */
export const wvPpLookNames = (one = false): string[] => [...WV_PS_LOOKUP, ...(one ? WV_PP_LOOK_TWO : [])].filter((k) => wvNetOn(k)).map(wvNetName);

const WORDS: WvPpFromWords = {
    name: (s) => wvPpSrcMark(s, wvPpSrcName(s)),
    list: wvPpAndList,
    from: (sources) => wvStr("weavero-people-lt-chip-from", { sources }, null),
    read: (sources, date) => wvStr("weavero-people-from-read", { sources, date }, null),
    dated: (source, date) => wvStr("weavero-people-from-dated", { source, date }, null),
};

/** The line for sources already known (a publication's, a figure's); `name`: how a caller writes them (people-tree-src.ts). */
export const wvPpFromTip = (from: readonly WvPpFrom[], name?: (source: string) => string): string => wvPpFromText(from, name ? { ...WORDS, name } : WORDS);

/** The line for a value's own lines, and one for its years when some of those sources do not give them. */
export function wvPpFromTipOf(lines: readonly WvPpLine[], years?: string | null): string {
    const order = wvPpSrcOrder();
    const y = wvPpYearsFrom(lines, years, order);
    return [wvPpFromTip(wvPpFromLines(lines, order)), y.length ? wvStr("weavero-people-from-years", { sources: wvPpAndList(y.map((f) => WORDS.name(f.source))) }, null) : ""].filter(Boolean).join("\n");
}

/** The line for `value` of `fact`, as shown somewhere away from its row (under the name, a list's column). */
export const wvPpFromTipFor = (rec: WvPpRecord, fact: string, value: string, ref?: WvPpRef): string => wvPpFromTipOf(wvPpLinesOf(rec, fact, value, ref));

/** `tip` on a text that is no link nor button (a heading, a count, the years of a place): the keyboard stops on it too, and a
 *  screen reader says the text, then the tooltip. */
export function wvPpTipStop(el: HTMLElement, tip: string, heading?: boolean) {
    el.classList.add("wv-pp-tipstop");
    el.setAttribute("title", tip);
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", heading ? "heading" : "note");
    if (heading) el.setAttribute("aria-level", "3");
    el.setAttribute("aria-label", el.textContent || "");
}

/** What the user typed: a name, an event, a contact detail, a custom field. */
export const wvPpFromTipMe = (): string => wvPpFromTip([{ source: "me", date: "" }]);

/** OpenAlex's own, read on `date` (a publication, a figure). */
export const wvPpFromTipOa = (date: string): string => wvPpFromTip([{ source: "openalex", date: String(date || "").slice(0, 10) }]);

/** Several values under one tooltip (lib wvPpFromEach), as its text. */
export const wvPpFromTipEach = (values: Array<{ text: string; from: string }>, list: boolean): string => wvPpFromEach(values, list).join("\n");

/** The line under a researcher's name, on the page and in the side pane: the position and the institution shown, each
 *  saying where it comes from. null: neither is known. */
export function wvPpSubLine(doc: Document, rec: WvPpRecord, parent: Element): HTMLElement | null {
    const parts = ["position", "institution"].map((fact) => ({ fact, value: String((wvPpShown(rec, fact)[0] || { value: "" }).value || "") })).filter((p) => p.value);
    if (!parts.length) return null;
    const line = wvHtmlEl(doc, "div", "wv-pp-hsub", undefined, parent);
    parts.forEach((p, i) => {
        if (i) line.append(" · ");
        const s = wvHtmlEl(doc, "span", undefined, p.value, line);
        s.setAttribute("data-wv-pp-sub", p.fact);
        const from = wvPpFromTipFor(rec, p.fact, p.value);
        if (from) s.setAttribute("title", from);
    });
    return line;
}

/** The Researchers list's columns that show a value of the record, and its fact. */
const COL_FACTS: Record<string, string> = { institution: "institution", country: "country", phd: "phd.year" };

/** The line for a cell of the Researchers list: "" for a column that shows no value of a source (the papers counted in
 *  the user's libraries, the tags) or that says its sources itself (Sources disagree). */
export function wvPpFromTipCol(rec: WvPpRecord, col: string, order: WvPpNameOrder): string {
    if (col === "name") return rec.nameBy === "me" ? wvPpFromTipMe() : "";
    if (col === "advisor") {
        return wvPpFromTipEach(["link.advisor", "link.coadvisor"].flatMap((f) => wvPpShown(rec, f)
            .map((s) => ({ text: wvPpNameTextAs(s.value, order) || s.value, from: wvPpFromTipFor(rec, f, s.value, s.ref) }))), false);
    }
    const fact = COL_FACTS[col];
    const s = fact ? wvPpShown(rec, fact)[0] : undefined;
    return s ? wvPpFromTipFor(rec, fact, s.value) : "";
}

/** Words of its own for a text in a table's row, kept where wvPpCellTips finds them: Zotero's table takes the `title` of
 *  a text away under the pointer. */
export function wvPpOwnTip(el: Element, words: string) {
    el.setAttribute("title", words);
    el.setAttribute("data-wv-pp-tip", words);
}

/** The tooltips of the cells of a table on Zotero's VirtualizedTable, written under the pointer, before Gecko's tooltip
 *  rises, never while a row is drawn. `host`: the box React draws the table in, its root made already: the table's own
 *  mouseover (virtualized-table.jsx _handleMouseOver) then ran first, and wrote the whole text of a cut cell as the
 *  `title` of the element under the pointer, or took that `title` away. So the tooltip goes on that same element: the
 *  whole text when it is cut, then the element's own words (wvPpOwnTip), else `tipOf` its cell. */
export function wvPpCellTips(host: Element, tipOf: (cell: Element, el: Element) => string) {
    host.addEventListener("mouseover", (e) => {
        const el = e.target as HTMLElement | null;
        const cell = el && el.closest ? el.closest("[data-wv-pp-col]") : null;
        if (!el || !cell || !cell.textContent) return;
        const text = el.querySelector<HTMLElement>(".cell-text") || el;
        const words = !!text.firstChild && text.firstChild.nodeType === 3;
        // An icon, a box, the mark: Zotero leaves their own tooltip.
        if (el !== cell && !words) return;
        const tip = el.getAttribute("data-wv-pp-tip") || tipOf(cell, el);
        if (!tip) return;
        const cut = words && text.offsetWidth < text.scrollWidth ? String(text.textContent) : "";
        el.setAttribute("title", [cut, tip].filter(Boolean).join("\n"));
    });
}

/** The tooltips of a VirtualizedTable's column titles: `tipOf` a column's key, under the title itself when it is cut.
 *  Written under the pointer, after Zotero's own mouseover (wvPpCellTips' reason). */
export function wvPpHeadTips(host: Element, tipOf: (col: string) => string, cols: readonly string[]) {
    host.addEventListener("mouseover", (e) => {
        const el = e.target as HTMLElement | null;
        const cell = el && el.closest ? el.closest(".virtualized-table-header .cell") : null;
        if (!el || !cell) return;
        const key = cols.find((k) => cell.classList.contains(k)), tip = key ? tipOf(key) : "";
        if (!tip) return;
        const label = cell.querySelector<HTMLElement>(".label");
        const cut = label && label.offsetWidth < label.scrollWidth ? String(label.textContent) : "";
        el.setAttribute("title", [cut, tip].filter(Boolean).join("\n"));
    });
}
