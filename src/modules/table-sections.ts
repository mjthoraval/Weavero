// The heads of a table's sections, one drawing for every table of Weavero that has some (taboneline150; MJT 2026-12-26, on the Grants of a
// researcher: "The sections currently read as title of grants. Improve the display"). On Zotero's VirtualizedTable:
//   - a band over the whole width of the rows, through every column, never striped, never filled as a selected row: one step of the fills
//     over the stripes (theirs is --fill-quinary: scss/abstracts/_mixins.scss --material-stripe), its name semibold in the primary color, its count and
//     its meaning in the secondary one, with some room over it but for the first;
//   - its twisty at the very start, its count close to the words, at the end what the section means: the first to go when there is no room;
//   - the rows under it start where its words do (INDENT), not beside them;
//   - it stays at the top while its rows scroll, by Zotero's own means (virtualized-table.jsx stickySectionHeaders, both versions).
// A click anywhere on it opens or closes the section. The keys stop on it as on a row, so that Left, Right and Enter fold it: a ring
// then, never the fill. For a screen reader it is a row of the tree that opens, with its count.
//
// A table with sections: wvSecHeadProps in its props, wvSecHeadRooms at each change of its lines, wvSecHeadDraw for a head's row, the class
// `wv-sectable` on its host. Specs: test/people-gtable.spec.js.

import { wvHtmlEl } from "../lib/dom";

/** The room over a head, in pixels. */
export const WV_SEC_GAP = 6;
/** Where a head's words start, and the rows under it: past the twisty and its gap. */
const INDENT = 20;

export const WV_SEC_CSS = `
.wv-sectable .row.wv-sechead { padding: 0; background: none; border-radius: 0; outline: none; cursor: default; }
.wv-sectable .row.wv-sechead[data-wv-sec-gap] { padding-top: ${WV_SEC_GAP}px; }
/* Its words, then what it means: that one goes to a second line, out of sight, when the two do not fit. */
.wv-sectable .wv-sechead > .wv-sechead-band { flex: 1 1 auto; display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 24px; box-sizing: border-box; min-width: 0; height: 100%; max-height: none; overflow: hidden; border-radius: 5px;
  background: var(--fill-quarternary, rgba(127,127,127,.2)); color: var(--fill-secondary, GrayText); }
.wv-sectable .wv-sechead > .wv-sechead-band > * { display: flex; align-items: center; min-width: 0; height: 100%; white-space: nowrap; }
.wv-sechead-name { flex: 0 1 auto; gap: 4px; font-weight: 600; }
.wv-sechead-name > .cell-text { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--fill-primary, CanvasText); }
.wv-sechead-n { flex: none; margin-inline-start: 2px; font-weight: normal; font-variant-numeric: tabular-nums; }
.wv-sechead-say { flex: 0 1 auto; overflow: hidden; }
.wv-sechead:hover > .wv-sechead-band { background: var(--fill-tertiary, rgba(127,127,127,.35)); }
.wv-sectable > .virtualized-table:focus-visible .wv-sechead[data-wv-sec-at] > .wv-sechead-band { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -2px; }
.wv-sechead-tw { flex: none; display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; }
.wv-sechead-tw > span { width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-8.svg") center / 8px no-repeat; -moz-context-properties: fill, stroke; fill: currentColor; stroke: currentColor; transform: rotate(-90deg); }
.wv-sechead-tw:dir(rtl) > span { transform: rotate(90deg); }
.wv-sechead-tw[data-open="true"] > span { transform: none; }
/* A row under its head: at the head's words. The room is the text's, never the cell's (another padding than its title's gives a cell
   another width, and every column after it is off: _virtualized-table.scss). */
.wv-sectable .row:not(.wv-sechead) > .cell:first-child > .cell-text, .wv-sectable .virtualized-table-header .cell:first-child > .label { padding-inline-start: ${INDENT}px; }
/* The one kept at the top: without the room over it. Its own ground is the table's, opaque. */
.wv-sectable .virtualized-table-sticky-section-header .wv-sechead { height: var(--wv-sec-h, 28px) !important; padding-top: 0; }
.wv-sectable .virtualized-table-sticky-section-header.stuck .wv-sechead > .wv-sechead-band { border-radius: 0; box-shadow: inset 0 -1px 0 var(--color-panedivider, rgba(127,127,127,.45)); }
.wv-sectable .virtualized-table-body.has-sticky-section-headers { padding-top: 0; margin-top: 4px; }
@media (forced-colors) { .wv-sectable .wv-sechead > .wv-sechead-band { background: Canvas; color: CanvasText; border-block: 1px solid CanvasText; } }
`;

/** The table's props for its sections; `isHead`: the line at an index is a section's head. */
export const wvSecHeadProps = (isHead: (i: number) => boolean): Record<string, unknown> => ({ stickySectionHeaders: true, isSectionHeader: isHead });

interface ShWindow { scrollOffset?: number; targetElement?: HTMLElement | null }
interface ShTree { _rowHeight?: number; _jsWindow?: ShWindow | null; updateCustomRowHeights?(rows: Array<[number, number]>): void }

/** The room over the heads at `heads` (their indices, ascending) given to the table `tree` in `host`; how much it adds to its height. */
export function wvSecHeadRooms(host: HTMLElement, tree: ShTree | null, heads: readonly number[]): number {
    const after = heads.filter((i) => i > 0), h = Number(tree && tree._rowHeight) || 0;
    if (h) host.style.setProperty("--wv-sec-h", h + "px");
    const rows = after.map((i): [number, number] => [i, h + WV_SEC_GAP]);
    if (tree && h && typeof tree.updateCustomRowHeights === "function") {
        const w = tree._jsWindow, at = (w && w.scrollOffset) || 0;
        // Twice: WindowedList.update takes the list's height from the rooms it had before (windowed-list.js).
        for (let k = 0; k < 2; k++) tree.updateCustomRowHeights(rows);
        // It also takes its place from the element's, which is 0 after another tab was shown: the one it had is put back.
        const el = w && w.targetElement;
        if (w && el && at && el.scrollTop !== at) { el.scrollTop = at; w.scrollOffset = el.getClientRects().length ? el.scrollTop : at; }
    }
    return after.length * WV_SEC_GAP;
}

/** The head at line `index` drawn in its row `row`: its name, its count, what it means; `at`: the keys are on it. */
export function wvSecHeadDraw(row: HTMLElement, index: number, o: { name: string; n: number; say: string; tip: string; open: boolean; at: boolean; toggle: () => void }) {
    const doc = row.ownerDocument;
    row.classList.add("wv-sechead");
    row.classList.remove("selected");
    row.toggleAttribute("data-wv-sec-gap", index > 0);
    row.toggleAttribute("data-wv-sec-at", o.at);
    row.setAttribute("aria-expanded", o.open ? "true" : "false");
    row.setAttribute("title", o.tip);
    const band = wvHtmlEl(doc, "span", "cell wv-sechead-band", undefined, row) as HTMLElement, name = wvHtmlEl(doc, "span", "wv-sechead-name", undefined, band);
    const tw = wvHtmlEl(doc, "span", "wv-sechead-tw", undefined, name);
    wvHtmlEl(doc, "span", undefined, undefined, tw);
    tw.setAttribute("data-open", o.open ? "true" : "false");
    wvHtmlEl(doc, "span", "cell-text", o.name, name);
    wvHtmlEl(doc, "span", "wv-sechead-n", String(o.n), name);
    wvHtmlEl(doc, "span", "wv-sechead-say", o.say, band);
    // The table takes a press for a row's selection, a double one for its opening: a head's is its own.
    for (const type of ["mousedown", "mouseup", "dblclick"]) band.addEventListener(type, (e) => e.stopPropagation());
    band.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) o.toggle(); });
}

/** A row that may have been a head before it is drawn as another line. */
export function wvSecHeadClear(row: HTMLElement) {
    row.classList.remove("wv-sechead");
    for (const a of ["data-wv-sec-gap", "data-wv-sec-at", "aria-expanded", "title"]) row.removeAttribute(a);
}
