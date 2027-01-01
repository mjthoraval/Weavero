// The frame of a page of three parts (MJT 2026-12-29 23:13, "fixed facts in the top left pane, filters in the top right and items list at the
// bottom", with the list at the right as a choice; drawing A, "Yes" 2026-12-30 00:07):
//
//   below   facts | filters        right   facts | filters | list
//           ------------------                             | ----
//           list     | item pane                           | item pane
//
// Where each part is, the least and the usual size of each, what a line that moves may do, what is folded. It knows no page: the Library Overview
// uses it (modules/libover-view.ts); the Researchers page has the same three parts and could. The item pane has its place here before the first
// page gives it one (`pane` null: the list alone).
//
// Pure: px in, the tracks of two CSS grids out. The body is a `.wv-pf`, its children are told by `data-wv-pf`: facts, fsplit (the line beside
// them), main (the filters), row or col (the line between filters and list), side (list and item pane, a `.wv-pf-side` with list, psplit, pane; psplit is
// two lines, one that moves sideways and one up and down: the one that serves is there).
// `k`: the size of the words by 13 px.

export type WvPfPlace = "below" | "right";
export interface WvPfWant {
    /** Where the user asked for the list; the room there is, px; the size of the words. */
    place: WvPfPlace; w: number; h: number; k: number;
    /** `open`: what the user chose for this place, null for nothing; `start`: with nothing chosen they are open where they have room; `wide`: how wide
     *  they were made, px, 0 for their usual width. */
    facts: { open: boolean | null; start: boolean; wide: number };
    /** The part of the room beside (below: over) the list that the filters were given, 0 for the usual one; `usual`: the page's own usual one. */
    part: number; usual?: number;
    /** The item pane, folded or not, how wide and how high it was made, px, 0 for the usual; null: the page has none. */
    pane: { shut: boolean; wide: number; high: number } | null;
}
/** `place`: where the list is; `facts`: a pane, or one line over the filters; `can`: there is room to open them; `wide`: how wide they are.
 *  `pane`: where the item pane is; `moves`: its line does; `shut`: it is folded. `body`, `side`: the grids. `part`: what the variable of the filters' part is without a hand on it. */
export interface WvPf { place: WvPfPlace; facts: "pane" | "line"; can: boolean; wide: number; pane: "beside" | "under" | ""; moves: boolean; shut: boolean; part: string; body: WvPfGrid; side: WvPfGrid }
export interface WvPfGrid { cols: string; rows: string; areas: string }

/** Under NARROW the list is always below and the facts are a line; under SLIM the item pane is under the list, and does not fold. From WIDE on the
 *  facts are wider, and open beside a list at the right too. */
const NARROW = 860, SLIM = 760, WIDE = 1500;
const FACTS = { wide: 334, usual: 306, least: 260, most: 0.5 };
/** The gaps the lines between two columns are in; four lists side by side need so much (lib/libover-plan.ts). */
const GAP = 16, GAP_SIDE = 9, GAP_PANE = 14, FILTERS = 818;
/** The filters' part: over the list; at its left, beside the facts and without them, and then never under two columns while there is room. */
const PART = { below: 0.6, right: 0.47, alone: 0.48, columns: 520, most: 0.585 }, LEAST = 0.2, MOST = 0.8;
// `leastHigh`: its icons one over the other, four sections and the toggle: 6 + 28 + 6 + 1 + 6 + 4 x 28 + 3 x 6 = 177. `slim`: under the list of a slim page, and never more than half of what they share.
const PANE = { wide: 340, least: 260, rail: 37, list: 320, high: 220, low: 192, short: 800, slim: 164, leastHigh: 178, mostHigh: 0.7 };

const px = (v: number): string => Math.round(v) + "px", FR = "minmax(0, 1fr)", VAR = "var(--wv-pf-part)";
const between = (v: number, lo: number, hi: number): number => Math.min(Math.max(lo, hi), Math.max(lo, v));

/** The filters' part `v` as CSS: of the height below; at the right of the width that the facts leave. */
export const wvPfPart = (v: number, place: WvPfPlace, facts: WvPf["facts"]): string => (place === "right" && facts === "pane" ? "calc((100% - var(--wv-pf-facts) - " + GAP + "px) * " + v.toFixed(4) + ")" : (v * 100).toFixed(2) + "%");
/** The same back from where a pointer is: `at` px from the start of the body, `size` px of it. */
export function wvPfPartAt(at: number, size: number, f: Pick<WvPf, "place" | "facts" | "wide">): number {
    const off = f.place === "right" && f.facts === "pane" ? f.wide + GAP : 0;
    return size > off ? between((at - off) / (size - off), LEAST, MOST) : LEAST;
}
/** From where the facts are to where the line beside them is, px. */
export const WV_PF_FACTS_LINE = GAP / 2;
/** The same from the line beside the item pane to the pane. */
export const WV_PF_PANE_LINE = GAP_PANE / 2;
/** Is a page `w` px wide too narrow for a list at the right and for a pane of facts? */
export const wvPfNarrow = (w: number): boolean => w < NARROW;
/** How wide the facts may be in a page `w` px wide. */
export const wvPfFacts = (v: number, w: number, k: number): number => Math.round(between(v, FACTS.least * k, w * FACTS.most));
/** How wide the item pane may be beside the list, how high under it. */
export const wvPfPaneWide = (v: number, w: number, k: number): number => Math.round(between(v, PANE.least * k, w - PANE.list * k - GAP_PANE));
export const wvPfPaneHigh = (v: number, h: number): number => Math.round(between(v, PANE.leastHigh, h * PANE.mostHigh));

export function wvPfFrame(o: WvPfWant): WvPf {
    const { w, h, k } = o, narrow = w < NARROW, place = narrow ? "below" : o.place, can = !narrow;
    const usualWide = (w >= WIDE * k ? FACTS.wide : FACTS.usual) * k, wide = wvPfFacts(o.facts.wide || usualWide, w, k);
    // They start open where the filters keep their four lists in one row (below), or in a wide page (at the right); by hand wherever they can. Made wider by hand, they
    // do not fold for it.
    const room = place === "below" ? w - usualWide - GAP >= FILTERS * k : w >= WIDE * k, facts = can && (o.facts.open ?? (o.facts.start && room)) ? "pane" as const : "line" as const, open = facts === "pane";
    const pane = !o.pane ? "" as const : place === "right" || w <= SLIM ? "under" as const : "beside" as const, slim = pane === "under" && place === "below", shut = !!o.pane && o.pane.shut && !slim;
    const usual = o.usual || (place === "below" ? PART.below : open ? PART.right : 0);
    const part = o.part || usual ? wvPfPart(between(o.part || usual, LEAST, MOST), place, facts) : "max(" + PART.alone * 100 + "%, min(" + px(PART.columns * k) + ", " + PART.most * 100 + "%))";
    const lead = open ? "var(--wv-pf-facts) " + GAP + "px " : "";
    const body = place === "below"
        ? { cols: lead + FR, rows: "minmax(0, " + VAR + ") 1px " + FR, areas: open ? '"facts fsplit main" "row row row" "side side side"' : '"main" "row" "side"' }
        : { cols: lead + "minmax(0, " + VAR + ") " + GAP_SIDE + "px " + FR, rows: FR, areas: open ? '"facts fsplit main col side"' : '"main col side"' };
    let side: WvPfGrid = { cols: FR, rows: FR, areas: '"list"' };
    if (o.pane && pane === "beside") side = shut ? { cols: FR + " " + px(PANE.rail * k), rows: FR, areas: '"list pane"' } : { cols: FR + " " + GAP_PANE + "px " + px(wvPfPaneWide(o.pane.wide || PANE.wide * k, w, k)), rows: FR, areas: '"list psplit pane"' };
    if (o.pane && pane === "under") side = { cols: FR, rows: FR + " 1px " + (slim ? "minmax(0, min(" + px(PANE.slim * k) + ", 50%))" : px(shut ? PANE.rail * k : wvPfPaneHigh(o.pane.high || (h < PANE.short * k ? PANE.low : PANE.high) * k, h))), areas: '"list" "psplit" "pane"' };
    return { place, facts, can, wide, pane, moves: !!pane && !shut && !slim, shut, part, body, side };
}

/** The frame put on its two boxes. `part`: false leaves the filters' part to who holds it (a line being dragged, a height counted by the page). */
export function wvPfPut(body: HTMLElement, side: HTMLElement, f: WvPf, part = true): void {
    const put = (el: HTMLElement, g: WvPfGrid): void => { Object.assign(el.style, { gridTemplateColumns: g.cols, gridTemplateRows: g.rows, gridTemplateAreas: g.areas }); };
    body.dataset.wvPfPlace = f.place;
    body.dataset.wvPfFacts = f.facts;
    side.dataset.wvPfPane = f.pane || "none";
    side.toggleAttribute("data-wv-pf-still", !f.moves);
    side.toggleAttribute("data-wv-pf-shut", f.shut);
    body.style.setProperty("--wv-pf-facts", px(f.wide));
    if (part) body.style.setProperty("--wv-pf-part", f.part);
    put(body, f.body);
    put(side, f.side);
}

const PARTS = ["facts", "fsplit", "main", "row", "col", "side", "list", "psplit", "pane"];
export const WV_PF_CSS = `
.wv-pf, .wv-pf-side { display: grid; min-width: 0; min-height: 0; }
${PARTS.map((p) => `[data-wv-pf="${p}"] { grid-area: ${p}; min-width: 0; min-height: 0; }`).join("\n")}
.wv-pf[data-wv-pf-facts="line"] > :is([data-wv-pf="facts"], [data-wv-pf="fsplit"]), .wv-pf[data-wv-pf-place="below"] > [data-wv-pf="col"], .wv-pf[data-wv-pf-place="right"] > [data-wv-pf="row"] { display: none; }
.wv-pf-side[data-wv-pf-pane="none"] > :is([data-wv-pf="psplit"], [data-wv-pf="pane"]), .wv-pf-side[data-wv-pf-still] > [data-wv-pf="psplit"],
.wv-pf-side[data-wv-pf-pane="beside"] > [data-wv-pf="psplit"][data-wv-split-dir="row"], .wv-pf-side[data-wv-pf-pane="under"] > [data-wv-pf="psplit"]:not([data-wv-split-dir="row"]) { display: none; }
`;
