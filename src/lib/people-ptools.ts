// What a line of tabs has room for beside them (taboneline150; MJT 2026-12-26, on the line under the tabs of the Grants, which held a
// search field and a funnel alone: "A lot of empty space. Optimize"): the tools of the tab shown stand at its right end, what the list
// says of itself in the free middle. Widths as measured, never a fixed limit: the names of the tabs are longer in some languages.
// Pure: no Zotero, no DOM (modules/people-ptools.ts measures and draws).

/** The widths, in pixels. `room`: what the tabs leave, their own gap taken off; `gap`: between two things; `info`: what the list says
 *  of itself, whole, `short` without the words its tooltips say too (0: it says nothing); `tiles`: the filter tiles, in their order;
 *  `field`: the search field at the least it is useful, `mag`: its magnifier alone (both 0: no search); `rest`: the other tools.
 *  `on`: which tiles are chosen: a filter that is on never goes out of sight. `spare`: what the list says is read elsewhere too: it
 *  goes rather than take a line. */
export interface WvPtRoom { room: number; gap: number; info: number; short: number; tiles: readonly number[]; on?: readonly boolean[]; spare?: boolean; field: number; mag: number; rest: number }

/** `field`: the search field, else its magnifier. `info`: how the list's own words stand: whole or short on the line, at the list's
 *  "foot", "" when there are none or they go: never between the search field and the column headings (ptoolsline360). `tiles`: how many of the tiles, from the first, with the chosen ones after them. `line`: no room even so, the tools go under the
 *  tabs, whole; the tabs never give way to them. `wrap`: not one row there either. */
export interface WvPtFit { field: boolean; info: "whole" | "short" | "foot" | ""; tiles: number; line: boolean; wrap?: boolean }

/** What gives way, in this order: the words the tooltips have too, the search field to its magnifier, what the list says to the
 *  list's foot (the field comes back when that is enough), the tiles from the last, then all of it. */
export function wvPtFit(o: WvPtRoom): WvPtFit {
    const all = o.tiles.length;
    const need = (info: number, field: number, k: number): number => {
        const parts = [info, ...o.tiles.filter((_x, i) => i < k || !!(o.on && o.on[i])), field, o.rest].filter((x) => x > 0);
        return parts.reduce((a, b) => a + b, 0) + o.gap * Math.max(0, parts.length - 1);
    };
    const fits = (info: number, field: number, k: number): boolean => need(info, field, k) <= o.room;
    if (o.info > 0) {
        if (fits(o.info, o.field, all)) return { field: true, info: "whole", tiles: all, line: false };
        if (fits(o.short, o.field, all)) return { field: true, info: "short", tiles: all, line: false };
        if (o.field && !o.spare && fits(o.short, o.mag, all)) return { field: false, info: "short", tiles: all, line: false };
    }
    const info = o.info > 0 && !o.spare ? "foot" : "";
    if (fits(0, o.field, all)) return { field: true, info, tiles: all, line: false };
    if (o.field) for (let k = all; k >= 0; k--) if (fits(0, o.mag, k)) return { field: false, info, tiles: k, line: false };
    return { field: true, info, tiles: all, line: true };
}

/** Under the tabs, on `width` pixels of their own: one row there too when it can be, by the same order; else all of it, on more rows. */
export function wvPtUnder(o: WvPtRoom, width: number): WvPtFit {
    const f = wvPtFit({ ...o, room: width });
    // Two rows are needed: then nothing is folded or left out. What the list says is at its foot already when the tools, whole,
    // are one row without it.
    return f.line || (f.info === "foot" && !f.field) ? { field: true, info: o.info > 0 && !o.spare ? "foot" : "", tiles: o.tiles.length, line: true, wrap: true } : { ...f, line: true };
}
