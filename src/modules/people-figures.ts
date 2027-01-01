// What a researcher's page says of the person's whole list. The citation figures -- h-index, i10-index, Citations -- stand on the rows of
// their sources in the card Identifiers and Profiles (MJT 2026-12-30 23:38, on the table they were at the head of the Overview: "This is
// taking too much space. Would they fit better in the left pane [...] as they only give indications without any filtering ability?"; 23:45
// "Yes" to the same rows): three columns at the card's right, named once on its title's line. Where the card is too narrow for them, and in
// the edit mode, they go under their identifier, each with its name. A source with figures and no identifier has a row for them. In the
// Overview's head stay, beside the count of publications, how many are not in OpenAlex, and under it how far the list was read.
//
// The list makes them (people.ts _wvPeopleRenderWorks: on the page, and in the Publications' own window for the page left behind) and
// gives them here, kept per main window: the Overview's block and the card are drawn again (people-pane.ts _wvPeoplePaneWorksRedraw,
// people-idlines.ts _wvPeopleIdLinesDraw), and take them back each time. The Publications' own window has its own copy, on its title's
// line or at the list's foot (people-ptools.ts). Specs: test/people-figures.spec.js, test/people-idfigs.spec.js.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvRichTipOf, type WvRichTip } from "../lib/rich-tip";
import { WV_PP_ID_KEYS, WV_PP_ID_ROWS } from "../lib/people-record";

/** `figs`: holds the sources' figures until they have their rows; `counts`: after the head's own counts; `reads`: how far the list was read. */
export interface WvPpFigs { figs: HTMLElement; counts: HTMLElement; reads: HTMLElement }
/** `rows`: the figures, one group a source, in the card; `held`: the one that had the keys when they were taken off it. */
interface Kept extends WvPpFigs { rec: string; rows: HTMLElement[]; held: string }
const kept = new WeakMap<Window, Kept>();

/** What the card needs of people-idlines.ts: the place of a source's row. */
export interface WvPpFigsHost { _wvPeopleIdLineOf(win: Window, grid: HTMLElement, key: string, order: readonly string[]): HTMLElement }

/* The card is the container (its em: a larger text has the narrow form sooner), and only with figures in it: the page's own one is as wide
   as the page, whose halves are dragged. None while the page is not on screen (lib/page-away.ts). */
const WIDE = "34em";
export const WV_PP_FIGURES_CSS = `
.wv-pp-main[data-wv-pp-mode="view"] [data-wv-pp-sec="ids"]:has(> .wv-pp-facts > .wv-pp-idfig) { container: wvids / inline-size; }
.wv-pp-figcols { display: none; }
/* "Nothing from OpenAlex" (people-srcfilter.ts) is not true over its figures. */
[data-wv-pp-sec="ids"]:has(> .wv-pp-facts > .wv-pp-idfig) > .wv-pp-srcf-none[data-wv-pp-srcf-only] { display: none; }
.wv-pp-idfig { grid-column: 2 / -1; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; margin: 0; font-size: 1em; color: var(--fill-secondary, GrayText); }
.wv-pp-idfig > .wv-pp-stat { flex-direction: row; align-items: baseline; gap: 4px; line-height: inherit; }
.wv-pp-idfig .wv-pp-stat-v { font-size: 1em; }
.wv-pp-idfig .wv-pp-stat-l { font-size: 0.92em; }
.wv-pp-idfig > :is(.wv-pp-stat-src, .wv-pp-srcoff) { display: none; }
.wv-pp-idfig[role="link"]:hover .wv-pp-stat-v { text-decoration: underline; }
@container wvids (min-width: ${WIDE}) {
  .wv-pp-facts:has(> .wv-pp-idfig) { grid-template-columns: max-content minmax(0, 1fr) repeat(3, max-content); }
  .wv-pp-facts:has(> .wv-pp-idfig) > .wv-pp-fvals:not([data-wv-pp-figd]) { grid-column: 2 / -1; }
  .wv-pp-facts > :is(.wv-pp-figcols, .wv-pp-idfig) { display: grid; grid-column: 3 / -1; grid-template-columns: subgrid; column-gap: 14px; }
  /* On the title's line, over the rows: no height of its own, the row's gap taken back; the title keeps its click and its menu. */
  .wv-pp-facts > .wv-pp-figcols { height: 0; margin-bottom: -1px; pointer-events: none; }
  .wv-pp-figcols > span { position: relative; top: calc(-7px - 1lh); font-size: 0.92em; color: var(--fill-secondary, GrayText); }
  :is(.wv-pp-figcols, .wv-pp-idfig) > * { grid-row: 1; text-align: end; }
  .wv-pp-idfig > .wv-pp-stat { display: block; }
  :is(.wv-pp-figcols, .wv-pp-idfig) > :is([data-wv-pp-figcol="h"], [data-wv-pp-stat="h"]) { grid-column: 1; }
  :is(.wv-pp-figcols, .wv-pp-idfig) > :is([data-wv-pp-figcol="i10"], [data-wv-pp-stat="i10"]) { grid-column: 2; }
  :is(.wv-pp-figcols, .wv-pp-idfig) > :is([data-wv-pp-figcol="cites"], [data-wv-pp-stat="cites"]) { grid-column: 3; }
  /* The column's heading says it; a screen reader has it on each figure. */
  .wv-pp-idfig .wv-pp-stat-l { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  /* A figure the source does not give. */
  .wv-pp-idfig:not(:has(> [data-wv-pp-stat="i10"]))::after { content: "–"; grid-row: 1; grid-column: 2; text-align: end; }
}
/* In the head as its own parts are (people-pane.ts .wv-pp-wkhead): the "·" before each. */
.wv-pp-wkhead > .wv-pp-wcounts { display: contents; }
.wv-pp-wkhead > .wv-pp-wcounts::before { content: none; }
.wv-pp-wkhead > .wv-pp-wcounts > span { min-width: 0; max-width: 100%; font-size: 1em; }
.wv-pp-wkhead > .wv-pp-wcounts > span::before { content: "·"; display: inline-block; width: 15px; text-align: center; }
/* Of the whole list: not beside the number of one part of it. */
.wv-pp-main[data-wv-pp-scoped] .wv-pp-wkhead > .wv-pp-wcounts > [data-wv-pp-nooa] { display: none; }
.wv-pp-figreads { flex: 1 0 100%; order: 1; min-width: 0; margin-bottom: 4px; font-size: 0.92em; }
.wv-pp-figreads:not(:has(> :not([hidden]))) { display: none; }
`;

/** The three of them, empty, for a page of `doc`. */
export function wvPpFigsNew(doc: Document): WvPpFigs {
    return { figs: wvHtmlEl(doc, "div", "wv-pp-figs") as HTMLElement, counts: wvHtmlEl(doc, "span", "wv-pp-wcounts") as HTMLElement, reads: wvHtmlEl(doc, "div", "wv-pp-figreads") as HTMLElement };
}

const groupsOf = (figs: HTMLElement): HTMLElement[] => Array.from(figs.querySelectorAll<HTMLElement>(":scope > .wv-pp-stats"));
const partsOf = (k: Kept): HTMLElement[] => [k.counts, k.reads, ...k.rows];
const STOP = "button, [tabindex='0']";
const stopsOf = (k: Kept): HTMLElement[] => partsOf(k).flatMap((e) => [...(e.matches(STOP) ? [e] : []), ...Array.from(e.querySelectorAll<HTMLElement>(STOP))]);
/** What of `k` has the keys, by what it is: its button or its source. */
const keyOf = (e: Element): string => e.getAttribute("data-wv-pp-focus") || e.className;
const heldOf = (k: Kept, ae: Element | null): string => (ae && stopsOf(k).includes(ae as HTMLElement) ? keyOf(ae) : "");
const giveKeys = (k: Kept, held: string): void => { const to = held ? stopsOf(k).find((e) => e.isConnected && keyOf(e) === held) : null; if (to) to.focus({ preventScroll: true }); };
const sourceOf = (g: HTMLElement): string => (g.hasAttribute("data-wv-pp-metrics") ? "openalex" : g.hasAttribute("data-wv-pp-s2") ? "s2" : "scholar");

/** What the page of main window `win` says of researcher `rec`'s whole list, in the place of what it said; null: nothing known. */
export function wvPpFigsSet(win: Window, host: WvPpFigsHost, rec: string, now: WvPpFigs | null) {
    const old = kept.get(win), held = old ? heldOf(old, win.document.activeElement) : "";
    if (old) for (const e of partsOf(old)) e.remove();
    const k: Kept | null = now && { ...now, rec, rows: groupsOf(now.figs), held: "" };
    if (k) kept.set(win, k); else kept.delete(win);
    const main = ".wv-pp-main[data-wv-pp-record='" + rec + "'] ";
    if (k) for (const lib of win.document.querySelectorAll<HTMLElement>(main + ".wv-pp-upane [data-wv-pp-libitems]:not([data-wv-pp-scwait])")) wvPpFigsPlace(win, lib, rec);
    for (const grid of win.document.querySelectorAll<HTMLElement>(main + "[data-wv-pp-sec='ids'] > .wv-pp-facts")) wvPpFigsCard(win, host, grid, rec);
    if (k) giveKeys(k, held);
}

/** They stand in the Overview's block `lib` of researcher `rec`, just drawn: at its head. */
export function wvPpFigsPlace(win: Window, lib: HTMLElement, rec: string) {
    const k = kept.get(win), row = lib.querySelector<HTMLElement>(":scope > .wv-pp-wkheadrow"), head = row && row.querySelector(".wv-pp-wkhead");
    if (!k || k.rec !== rec) return;
    if (!row || !head) { lib.prepend(k.counts, k.reads); return; }
    head.appendChild(k.counts);
    row.appendChild(k.reads);
}

/** The figures of researcher `rec` on the rows of `grid`, the list of their card Identifiers and Profiles, just drawn. */
export function wvPpFigsCard(win: Window, host: WvPpFigsHost, grid: HTMLElement, rec: string) {
    const k = kept.get(win), doc = grid.ownerDocument, sec = grid.parentElement;
    for (const el of Array.from(grid.querySelectorAll(":scope > :is(.wv-pp-figcols, .wv-pp-idfig, [data-wv-pp-figonly])"))) el.remove();
    for (const el of Array.from(grid.querySelectorAll("[data-wv-pp-figd]"))) el.removeAttribute("data-wv-pp-figd");
    if (!k || k.rec !== rec || !k.rows.length) {
        // They were all the card had: no title over nothing.
        if (sec && !grid.firstChild && !sec.hasAttribute("data-wv-pp-srcf-none") && !sec.closest("[data-wv-pp-mode='edit']")) sec.hidden = true;
        return;
    }
    // Semantic Scholar's own row, when it has one, was drawn at its place; else after the identity keys'.
    const order = [...WV_PP_ID_KEYS, "s2", ...WV_PP_ID_ROWS.filter((r) => !(WV_PP_ID_KEYS as readonly string[]).includes(r))];
    for (const g of k.rows) {
        const key = sourceOf(g);
        let vals = grid.querySelector<HTMLElement>(":scope > [data-wv-pp-fact='" + key + "']");
        if (!vals) {
            vals = host._wvPeopleIdLineOf(win, grid, key, order);
            vals.setAttribute("data-wv-pp-fact", key);
            for (const el of [vals.previousElementSibling, vals]) el?.setAttribute("data-wv-pp-figonly", "true");
        }
        vals.setAttribute("data-wv-pp-figd", "true");
        g.classList.add("wv-pp-idfig");
        vals.after(g);
    }
    // Their names, once, over the columns: for the eye, each figure has its own for a screen reader.
    const cols = wvHtmlEl(doc, "div", "wv-pp-figcols") as HTMLElement;
    cols.setAttribute("aria-hidden", "true");
    for (const c of ["h", "i10", "cites"]) (wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-stat-" + c, null, null), cols) as HTMLElement).setAttribute("data-wv-pp-figcol", c);
    grid.prepend(cols);
    if (sec) sec.hidden = false;
}

/** The figures `now`, about to be made anew, off their rows (people.ts: more of the list was read). */
export function wvPpFigsTake(win: Window, now: WvPpFigs) {
    const k = kept.get(win);
    if (!k || k.figs !== now.figs) return;
    k.held = heldOf(k, win.document.activeElement);
    k.figs.append(...k.rows);
}
/** And on them again. */
export function wvPpFigsBack(win: Window, host: WvPpFigsHost, now: WvPpFigs) {
    const k = kept.get(win);
    if (!k || k.figs !== now.figs) return;
    k.rows = groupsOf(k.figs);
    for (const grid of win.document.querySelectorAll<HTMLElement>(".wv-pp-main[data-wv-pp-record='" + k.rec + "'] [data-wv-pp-sec='ids'] > .wv-pp-facts")) wvPpFigsCard(win, host, grid, k.rec);
    giveKeys(k, k.held);
}

/** Whether the page shows a part of the works: the figures, of all of them, say so in their tooltip then. */
const wvPpFigsCareer = (el: Element): string => (el.closest(".wv-pp-main[data-wv-pp-scoped]") ? wvStr("weavero-people-scope-career", null, null) : "");

/** A figure's tooltip, with "Whole career" while a part of the works is chosen. */
export function wvPpFigsRichTip(el: Element): WvRichTip | null {
    const t = wvRichTipOf(el), c = t && wvPpFigsCareer(el);
    return t && c ? { ...t, notes: [c, ...(t.notes || [])] } : t;
}
/** The same in the plain tooltip of a source's figures `grp` (Semantic Scholar's, Google Scholar's). */
export function wvPpFigsTip(grp: HTMLElement): HTMLElement {
    let own: string | null = null;
    const tip = () => { own ??= grp.title; grp.title = [own, wvPpFigsCareer(grp)].filter(Boolean).join("\n"); };
    for (const e of ["mouseenter", "focus"]) grp.addEventListener(e, tip);
    return grp;
}
/** OpenAlex's figures `grp` on its row: what a screen reader has (`said`: h, i10, citations), and the link to its page if there is one. */
export function wvPpFigsLink(grp: HTMLElement, [h, i10, cites]: string[], url: string | null | undefined) {
    grp.setAttribute("aria-label", wvStr("weavero-people-oa-figures", { h, i10, cites }, null));
    if (!url) return;
    const open = () => { wvLivePlugin()?._launchURL(url); };
    for (const [k, v] of [["role", "link"], ["tabindex", "0"], ["data-wv-pp-focus", "fig-openalex"], ["data-wv-pp-href", url]]) grp.setAttribute(k, v);
    grp.addEventListener("click", open);
    grp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); open(); } });
}

/** Before the block is emptied: what puts the keys back on the one of them that has them. */
export function wvPpFigsHold(win: Window): () => void {
    const k = kept.get(win), ae = win.document.activeElement as HTMLElement | null, on = k && ae && stopsOf(k).includes(ae) ? ae : null;
    return () => { if (on && on.isConnected) on.focus({ preventScroll: true }); };
}
