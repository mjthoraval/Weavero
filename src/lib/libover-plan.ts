// The Library Overview's page: how its room is shared (modules/libover-view.ts measures and places, this decides). Pure: px in, places and rows out.
//
//   the item types   beside the years wherever these are, from BESIDE px on; without that room the first of the lists
//   the lists        with the papers below, all in one row; at their right two by two, two columns from 480 px on. As many names as fit, none cut
//   the overview     over the papers and never dragged: as high as 6 to 10 names need, while PAPERS papers stay in sight under it
//
// The numbers of the two places are one table: the maintainer compares papers at the right and papers below, neither is a second choice.
// Heights are those of libover-css.ts, for words of 13 px; `k`: the size of the words by that.

import type { WvLoLayout, WvLoList } from "./libover-types";

/** What there is. `w`, `h`: the room of the overview, its padding not in `w`; `up`: that of the years, over the papers in "left"; `body`: the height
 *  of the page under its bar. `drag`: its height is the user's. `there`: the lists that have a row; `longest`: the most rows one of them has;
 *  `kinds`: there are item types, or something to complete. `cited`: it is known; `byCited`: the lists in that order; `small`: small charts are
 *  asked for. `row`: a paper's height in Zotero's table. `top`: what stands over the
 *  years, px (the line of the facts). */
export interface WvLoRoom { layout: WvLoLayout; dense: boolean; w: number; up: number; h: number; body: number; drag: boolean; k: number; row: number; there: readonly WvLoList[]; longest: number; third: "co" | "tag"; kinds: boolean; small: boolean; top?: number }
/** `over`: how high the overview is, px, null: a part of the page (WvLoLook.size). `years`: how high the years are; `kinds`: where the item types are,
 *  `types`: their rows, `wide`: how wide beside the years. `which`: the lists, `pair`: collections and tags are one list with two names, `stack`: one
 *  over the other in the last column; `rows`: of each, `half`: of those two then. `rank`, `charts`, `cited`, `pos`: what a list has room for: its
 *  places, the small charts, Cited Here; `each`: how wide a list is, for words of 13 px. `stops`: dragged up over
 *  the papers, the line leaves the lists whole with three names, or is under the years: nothing is cut between. */
export interface WvLoPlan { over: number | null; years: number; kinds: "beside" | "first" | ""; types: number; wide: number; cols: number; which: WvLoList[]; pair: WvLoList[]; stack: boolean; rows: number; half: number; rank: boolean; charts: boolean; cited: boolean; each: number; stops: readonly [number, number] | null }

/** The years need 456 px beside the narrowest item types. */
const BESIDE = 720, PAPERS = 12;
/** A row; a list's head and foot, the line of its columns; the padding of the overview; under the years; between two lists, across and down. */
const ROW = 25.025, ENDS = 48.1, CAP = 19.4, PAD = 20, UNDER = 8, ACROSS = 24, DOWN = 10;
/** The title line of the papers. */
const TITLES = 37;
/** A page lower than that (a window of 865 px) has five types and five names. */
const LOW = 760;

/** Where the line may be for a height `px` of the overview. */
export function wvLoStop(px: number, stops: WvLoPlan["stops"]): number { return !stops || px >= stops[1] ? px : stops[px * 2 > stops[0] + stops[1] ? 1 : 0]; }

/** How wide the columns of the papers are in `room` px, once the user has set the width of one: `set` is kept; those without a
 *  width, the title always among them, have what is left by their shares (`flex`), never less than `least`. */
export function wvLoWidths(cols: ReadonlyArray<{ k: string; set?: number; width?: number; flex?: number; least: number }>, room: number): Record<string, number> {
    const out: Record<string, number> = {}, free = cols.filter((c) => c.flex && !c.set);
    if (!cols.some((c) => c.set)) return out;
    const left = room - cols.reduce((a, c) => a + (c.set || (c.flex ? 0 : c.width || 0)), 0), shares = free.reduce((a, c) => a + (c.flex || 0), 0);
    for (const c of cols) if (c.set) out[c.k] = c.set; else if (c.flex) out[c.k] = Math.max(c.least, Math.floor(left * c.flex / shares));
    return out;
}

export function wvLoPlan(r: WvLoRoom): WvLoPlan {
    if (r.top) {
        const { top } = r, p = wvLoPlan({ ...r, top: 0, h: r.h - top, body: r.body - top });
        return { ...p, over: p.over === null ? null : p.over + top, stops: p.stops && [p.stops[0] + top, p.stops[1] + top] };
    }
    const { k, dense, layout } = r, w = r.w / k, below = layout === "above", low = r.body < LOW * k;
    const kinds = !r.kinds ? "" : r.up / k >= BESIDE ? "beside" as const : "first" as const, first = kinds === "first" ? 1 : 0;
    const fit = Math.max(1, Math.floor((w + ACROSS) / (220 + ACROSS))), third = r.there.filter((l) => l === "co" || l === "tag"), main = r.there.filter((l) => l === "au" || l === "jo");
    // One row of four from a page of 860 px on, the narrowest that has the papers where they were asked for.
    const most = below && w >= 800 ? 4 : dense ? Math.min(fit, first ? 2 : 3) : w >= 1400 ? 4 : w >= (layout === "left" ? 664 : 480) ? 2 : 1;
    const pair = third.length === 2 && dense && most < 4 && (most === 1 || (below && most === 3)) ? third : [];
    const which = [...main, ...(pair.length ? [third.includes(r.third) ? r.third : third[0]] : third)], stack = dense && !below && most === 3 && third.length === 2;
    const boxes = which.length + first - (stack ? 1 : 0), cols = Math.max(1, Math.min(most, boxes)), lines = Math.max(1, Math.ceil(boxes / cols)), each = (w - ACROSS * (cols - 1)) / cols;
    const head = ENDS + (dense ? 0 : CAP);
    const typesFor = (n: number, beside: number): number => (kinds === "first" ? Math.max(low ? 5 : 7, dense ? n : n + 1) : beside);
    /** The overview with `n` names in each list and the years `y` high: its rows, then the first of them higher for the item types. */
    const high = (n: number, y: number): number => PAD + k * (y + lines * (head + n * ROW) + (first ? Math.max(0, ENDS + typesFor(n, 0) * ROW - head - n * ROW) : 0)) + (y ? UNDER : 0) + DOWN * (lines - 1);
    const inTop = layout !== "left", least = below || low || (layout === "left" && !first) ? 5 : 6, max = Math.max(1, Math.min(dense ? 40 : 20, r.longest || 1));
    const fits = (room: number, from: number, to: number, y: number): number => { let n = Math.max(from, to); while (n > from && high(n, y) > room + 0.5) n--; return n; };
    const blockOf = (types: number): number => ENDS + types * ROW;
    let types = low ? 5 : 7, over: number | null = null, n: number;
    if (below && !r.drag && w >= 800) {
        const left = r.body - 1 - TITLES * k - PAPERS * r.row, y = blockOf(types);
        n = low ? Math.min(5, max) : fits(left, Math.min(6, max), Math.min(10, max), y);
        over = Math.min(Math.ceil(high(n, y)), Math.floor(r.body * 0.8));
    }
    else {
        const y = (): number => (!inTop ? 0 : first ? 150 : blockOf(types)), floor = Math.min(below && r.drag ? 3 : least, max);
        n = fits(r.h, floor, max, y());
        // Dragged up, or a low window: the types give two rows before the names go.
        if (types > 5 && !first && inTop && (n < Math.min(5, max) || high(n, y()) > r.h)) { types = 5; n = fits(r.h, floor, max, y()); }
    }
    // Compact leaves the years as they are in All in View.
    const spare = first && inTop && dense ? wvLoPlan({ ...r, dense: false }).years / k - 150 : (r.h - high(n, 150)) / k, years = first && inTop ? Math.max(150, Math.min(215, 150 + spare)) : first ? 183 : blockOf(types);
    const half = stack ? Math.max(5, Math.floor((n * ROW - ENDS - DOWN / k) / 2 / ROW)) : n;
    const stops = below && w >= 800 && kinds !== "first" ? [Math.ceil(PAD - 5 + k * blockOf(5)), Math.ceil(high(Math.min(3, max), blockOf(5)))] as const : null;
    return {
        over, each: Math.floor(each), stops, years: Math.floor(years * k), kinds, types: typesFor(n, types), cols, which, pair, stack, rows: n, half,
        wide: Math.floor(below && cols === 4 && which.length === 4 ? each * k : (r.up / k >= 1000 ? 300 : r.up / k >= 850 ? 262 : 240) * k),
        rank: !dense && each >= 380, charts: r.small && each >= (dense ? 240 : 320), cited: !dense && each >= 320,
    };
}
