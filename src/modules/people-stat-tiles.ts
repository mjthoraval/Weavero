// The tiles of a researcher's citation figures: a source's group, with h-index, i10-index and Citations (people.ts _wvPeopleStatTiles).
// On the page they stand on their source's row (people-figures.ts), in the Publications' own window on its title's line. From people.ts.
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvPpFigsTip } from "./people-figures";
import { wvPpSrcOffNote } from "./people-srctip";

const uiLocale = (): string => { try { return String(Zotero.locale || "en-US"); } catch (e) { return "en-US"; } };

/** A figure of the researcher's, in full and as its tile has it. */
export const statWords = {
    full: (n: number): string => { try { return new Intl.NumberFormat(uiLocale()).format(n); } catch (e) { return String(n); } },
    compact: (n: number): string => {
        if (n < 10000) return statWords.full(n);
        try { return new Intl.NumberFormat(uiLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(n); } catch (e) { return statWords.full(n); }
    },
};
/** One figure over its name in the group `grp`. */
export function statTile(grp: HTMLElement, k: "h" | "i10" | "cites", v: number, more = ""): HTMLElement {
    const doc = grp.ownerDocument, t: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-stat", undefined, grp);
    t.setAttribute("data-wv-pp-stat", k);
    wvHtmlEl(doc, "div", "wv-pp-stat-v", statWords.compact(v) + more, t);
    const l = wvHtmlEl(doc, "div", "wv-pp-stat-l", wvStr("weavero-people-stat-" + k, null, null), t);
    if (grp.closest(".wv-pp-figs")) t.insertBefore(l, t.firstChild);   // on its source's row the name first, for a screen reader too
    return t;
}
/** "From <source> · <date>" in the group `grp`, the date apart: the Publications' own window's. */
export const statSrc = (grp: HTMLElement, source: "openalex" | "s2" | "scholar", date: string): HTMLElement => {
    const words = wvStr("weavero-people-stat-src", { from: source, works: 0, date }, null);
    const at = words.lastIndexOf("·"), el: HTMLElement = wvHtmlEl(grp.ownerDocument, "span", "wv-pp-stat-src", at < 0 ? words : words.slice(0, at).trimEnd(), grp);
    if (at >= 0) wvHtmlEl(grp.ownerDocument, "span", "wv-pp-stat-date", "\u00a0· " + words.slice(at + 1).trimStart(), el);
    return el;
};
/** Another source's figures after OpenAlex's in `host`, in the same form; `name` says them to a screen reader. The group is
 *  one link: its address and its tooltip are the caller's. */
export function statOther(host: HTMLElement, source: "s2" | "scholar", figs: Array<["h" | "i10" | "cites", unknown]>, date: string, name: string): HTMLElement {
    const doc = host.ownerDocument, grp: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-metrics wv-pp-stats " + (source === "s2" ? "wv-pp-s2" : "wv-pp-gs"), undefined, host);
    grp.setAttribute("role", "link");
    grp.setAttribute("tabindex", "0");
    grp.setAttribute("data-wv-pp-focus", "fig-" + source);
    grp.setAttribute("aria-label", name);
    for (const [k, v] of figs) if (typeof v === "number") statTile(grp, k, v);
    if (host.classList.contains("wv-pp-figs")) return wvPpFigsTip(grp);
    statSrc(grp, source, date);
    wvPpSrcOffNote(doc, [source], grp);
    return grp;
}
