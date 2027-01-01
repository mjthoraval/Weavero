// What the Outline tab's list of sections, figures, tables and equations shows and in which order
// (modules/outline-objects.ts, modules/outline-rows.ts; branch figout, 2026-12-27). Pure
// (test/unit/olv-views.unit.ts).
//
// THE FOUR BUTTONS ARE FILTER TILES (MJT 2026-12-27 07:37, "Could you try have them work like Weavero
// filters?"; the gestures of lib/style.ts wvFilterTileRules' tiles): a click shows a kind, alone or
// with others; Alt+click hides one and shows the others; the other gesture clears the first; none on:
// everything. Sections alone is the outline itself, the state of a new user.
//
// TWO MODES (09:47, "keep the filters idea, but with 2 mode: text and graphical"), each with tiles of
// its own: the outline with one line per figure, table and equation (lib/olv-lines.ts); the pictures.
import { wvDoLabel, wvDoStands } from "./doc-objects";
import type { WvDocObject, WvDoKind } from "./doc-objects";
import type { WvDoMention } from "./doc-mentions";
import type { WvRefCite } from "./ref-cites";
import { wvTriHides } from "./tri-state";

export type WvOlvView = "section" | WvDoKind;
export const WV_OLV_VIEWS: readonly WvOlvView[] = ["section", "figure", "table", "equation"];

/** The tiles that are on: `hide` false: only these show; true: all but these. None: everything. */
export interface WvOlvPick { hide: boolean; kinds: WvOlvView[] }
type Has = (v: WvOlvView) => boolean;

const SECTIONS = (): WvOlvPick => ({ hide: false, kinds: ["section"] });

/** A mode's pick as it is kept: "figure", "section,equation", "-table", "all". What is no pick reads
 *  as `none`, Sections. */
export function wvOlvParse(v: unknown, none: WvOlvPick = SECTIONS()): WvOlvPick {
    const s = typeof v === "string" ? v : "";
    if (s === "all") return { hide: false, kinds: [] };
    const hide = s.startsWith("-"), words = s.slice(hide ? 1 : 0).split(",");
    const kinds = WV_OLV_VIEWS.filter((k) => words.includes(k));
    return kinds.length ? { hide, kinds } : none;
}
export function wvOlvText(p: WvOlvPick): string {
    return p.kinds.length ? (p.hide ? "-" : "") + p.kinds.join(",") : "all";
}

export type WvOlvMode = "text" | "graph";
/** The mode that is up, and the tiles of each. */
export interface WvOlvModes { mode: WvOlvMode; text: WvOlvPick; graph: WvOlvPick }
const FIGURES = (): WvOlvPick => ({ hide: false, kinds: ["figure"] });

/** Both modes as they are kept (weavero.outlineView): "text|section|figure", the state of a new user.
 *  A value of 1.4.0-figout.9 to 11, one pick: Sections was the outline, any other the pictures. */
export function wvOlvModesParse(v: unknown): WvOlvModes {
    const s = typeof v === "string" ? v : "", part = s.split("|");
    if (part.length > 1) return { mode: part[0] === "graph" ? "graph" : "text", text: wvOlvParse(part[1]), graph: wvOlvParse(part[2], FIGURES()) };
    const old = wvOlvParse(s);
    return wvOlvText(old) === "section" ? { mode: "text", text: old, graph: FIGURES() } : { mode: "graph", text: SECTIONS(), graph: old };
}
export function wvOlvModesText(m: WvOlvModes): string {
    return [m.mode, wvOlvText(m.text), wvOlvText(m.graph)].join("|");
}

/** What is kept for the documents to come, after the change `now` in one: its mode, always; not the tiles
 *  of a mode `apart`, which stood there for kinds that paper lacks. */
export function wvOlvKept(was: WvOlvModes, now: Partial<WvOlvModes>, apart: (m: WvOlvMode) => boolean): WvOlvModes {
    return { mode: now.mode || was.mode, text: now.text && !apart("text") ? now.text : was.text, graph: now.graph && !apart("graph") ? now.graph : was.graph };
}

/** The outline in sight, for what the user just put in it: text, as it was when its sections show
 *  there, else Sections alone. */
export function wvOlvOutlineBack(m: WvOlvModes, has: Has): WvOlvModes {
    return { mode: "text", text: wvOlvShown(m.text, has).views.includes("section") ? m.text : SECTIONS(), graph: m.graph };
}

/** What a paper that `has` some of the kinds shows of a pick: the kinds in sight, and the pick its
 *  tiles show. A kind it lacks is passed over; a pick that leaves nothing of what it has shows Sections
 *  (`fell`), in the graphical mode every kind that has a picture (its tables, for want of figures);
 *  unless the user hid every kind of a paper that has some: no kind in sight. */
export function wvOlvShown(p: WvOlvPick, has: Has, mode: WvOlvMode = "text"): { views: WvOlvView[]; pick: WvOlvPick; fell: boolean } {
    const there = (v: WvOlvView) => v === "section" || has(v);
    const views = WV_OLV_VIEWS.filter((v) => there(v) && (!p.kinds.length || p.kinds.includes(v) !== p.hide));
    const some = WV_OLV_VIEWS.filter((v) => v !== "section" && has(v));
    if (!views.length && !(p.hide && some.length)) {
        const pick = mode === "graph" && some.length ? { hide: false, kinds: some } : SECTIONS();
        return { views: pick.kinds, pick, fell: true };
    }
    return { views, pick: { hide: p.hide, kinds: p.kinds.filter(there) }, fell: false };
}

/** The pick after a click on the tile `v` (`alt`: an Alt+click); on a hidden one either brings it back (lib/tri-state.ts). */
export function wvOlvToggle(p: WvOlvPick, v: WvOlvView, alt: boolean, has: Has, mode: WvOlvMode = "text"): WvOlvPick {
    const there = (k: WvOlvView) => k === "section" || has(k);
    // From what the tiles show, and the kinds the paper lacks with them.
    const s = wvOlvShown(p, has, mode), now = s.fell ? s.pick : p;
    const hide = wvTriHides(now.hide && now.kinds.includes(v), alt);
    const old = now.hide === hide ? now.kinds : [];
    const kinds = WV_OLV_VIEWS.filter((k) => (k === v ? !old.includes(k) : old.includes(k)));
    // The last tile in sight switched off: everything, whatever greyed one was on.
    return kinds.some(there) ? { hide, kinds } : { hide: false, kinds: [] };
}

/** The sizes of the pictures Ctrl+scroll goes through (MJT 2026-12-27 14:28), per cent of the usual one. */
export const WV_OLV_SIZES: readonly number[] = [50, 65, 80, 100, 125, 150, 200, 250, 300];
/** The size as it is kept (weavero.outlineFigureSize); what is none reads as the usual one. */
export function wvOlvSize(v: unknown): number {
    return WV_OLV_SIZES.includes(Number(v)) ? Number(v) : 100;
}
/** The sizes after `now`, nearest first: the larger ones, or the smaller. */
export function wvOlvSizesOn(now: number, larger: boolean): number[] {
    return larger ? WV_OLV_SIZES.filter((s) => s > now) : WV_OLV_SIZES.filter((s) => s < now).reverse();
}

/** What a wheel event with Ctrl asks for: 1 larger, -1 smaller, 0 not yet. A notch of a wheel is a step; a
 *  touchpad (two fingers that spread come so) counts px, `left` over from the events before. */
export function wvOlvWheel(e: { deltaMode: number; deltaY: number }, left: number): { way: number; left: number } {
    const line = e.deltaMode !== 0, y = e.deltaY;   // the mode first: Gecko may give px to who asks for them first
    if (line) return { way: y < 0 ? 1 : y > 0 ? -1 : 0, left: 0 };
    const sum = left * y < 0 ? y : left + y;
    return Math.abs(sum) < 40 ? { way: 0, left: sum } : { way: sum < 0 ? 1 : -1, left: 0 };
}

/** The columns of a list `width` px wide: one in a sidebar as people have it, then as many as leave
 *  each about 300 px, four at most. With pictures of another `size`, as many as leave room for them, six at most
 *  for smaller ones; a number that divides the grid's twelve. */
export function wvOlvCols(width: number, size = 100): number {
    const w = width * 100 / size;
    if (w < 440) return 1;
    const n = Math.min(size < 100 ? 6 : 4, Math.max(2, Math.floor(w / 300)));
    return n === 5 ? 4 : n;
}
/** How many share the line of a row that has `run` side by side: the columns, fewer when they are fewer. */
export function wvOlvShareOf(cols: number, run: number): number {
    const n = Math.min(cols, run || 1);
    return n === 5 ? 6 : n;
}

/** Several kinds as ONE list, in the document's order: page, then what spans the page before and after
 *  its two columns, then the column, then from the top. `middle`: where a page's columns part, null
 *  for one. Each list keeps its own order. */
export function wvOlvMerge(lists: ReadonlyArray<readonly WvDocObject[]>, middle: (page: number) => number | null): WvDocObject[] {
    const some = lists.filter((l) => l.length);
    if (some.length < 2) return some.length ? some[0].slice() : [];
    const at = new Map(some.flat().map((o) => { const s = wvDoStands(o); return [o, { page: s.page, r: s.rect }] as const; }));
    const col = (page: number, r: ArrayLike<number>): number => {
        const mid = middle(page);
        return mid === null || (r[0] < mid - 0.08 * mid && r[2] > mid + 0.08 * mid) ? 0 : (r[0] + r[2]) / 2 < mid ? 1 : 2;
    };
    const over = new Map<number, number[]>();
    for (const { page, r } of at.values()) {
        if (middle(page) !== null && !col(page, r)) over.set(page, (over.get(page) || []).concat((r[1] + r[3]) / 2));
    }
    const keys = new Map(some.flat().map((o) => {
        const { page, r } = at.get(o) as { page: number; r: ArrayLike<number> }, y = (r[1] + r[3]) / 2, c = col(page, r);
        const above = (over.get(page) || []).filter((v) => v > y).length;
        return [o, [page, 2 * above + (c ? 0 : 1), c, -r[3]]] as const;
    }));
    const first = (a: WvDocObject, b: WvDocObject): boolean => {
        const x = keys.get(a) as readonly number[], z = keys.get(b) as readonly number[], i = x.findIndex((v, k) => v !== z[k]);
        return i < 0 || x[i] < z[i];
    };
    const left = some.map((l) => l.slice()), out: WvDocObject[] = [];
    while (left.some((l) => l.length)) {
        const best = left.filter((l) => l.length).reduce((a, b) => (first(a[0], b[0]) ? a : b));
        out.push(best.shift() as WvDocObject);
    }
    return out;
}

/** A line of the list: a section's row, a section's light heading, an entry. `i`: its place among the
 *  outline's entries, or among the items. `dim`: there only for what is under it. */
export interface WvOlvLine { what: "section" | "head" | "item"; i: number; dim?: true }

/** The lines of a list. `under`: the outline's entry each item stands under (-1: none). `sections`: the
 *  outline's entries, each a line of its own, with their level and whether the search finds them; null
 *  for the light headings alone, of the sections that hold something. */
export function wvOlvLines(under: readonly number[], sections: ReadonlyArray<{ level: number; hit: boolean }> | null): WvOlvLine[] {
    const out: WvOlvLine[] = [];
    if (!sections) {
        under.forEach((s, i) => {
            if (s >= 0 && s !== (i ? under[i - 1] : -1)) out.push({ what: "head", i: s });
            out.push({ what: "item", i });
        });
        return out;
    }
    const of = new Map<number, number[]>();
    under.forEach((s, i) => { of.set(s, (of.get(s) || []).concat(i)); });
    const own = sections.map((s, i) => s.hit || of.has(i)), keep = own.slice();
    // What holds a section that stays, stays (the outline's own search does the same).
    let need = 0;
    for (let i = sections.length - 1; i >= 0; i--) {
        if (sections[i].level < need) { keep[i] = true; need = sections[i].level; }
        else if (keep[i]) need = Math.max(need, sections[i].level);
    }
    const items = (s: number) => { for (const i of of.get(s) || []) out.push({ what: "item", i }); };
    items(-1);
    sections.forEach((_s, i) => {
        if (keep[i]) out.push(own[i] ? { what: "section", i } : { what: "section", i, dim: true });
        items(i);
    });
    return out;
}

/** Which line of a list stands for what was in sight in another one, by their places in the whole of the
 *  document (`ranks`: of the lines there; `at`: its own). Itself; else for a section the first thing after
 *  it, its own figures; for a figure what is before it, its section. -1: an empty list. */
export function wvOlvNear(ranks: readonly number[], at: number, section: boolean): number {
    let before = -1, after = -1;
    for (let i = 0; i < ranks.length; i++) {
        if (ranks[i] === at) return i;
        if (ranks[i] < at) { if (before < 0 || ranks[i] > ranks[before]) before = i; }
        else if (after < 0 || ranks[i] < ranks[after]) after = i;
    }
    return section ? (after < 0 ? before : after) : before < 0 ? after : before;
}

/** For each line of a list, how many `side` by side ones follow each other where it stands, itself with
 *  them; 0 for one that is not. */
export function wvOlvRuns(side: readonly boolean[]): number[] {
    const out = side.map(() => 0);
    for (let i = 0, end = 0; i < side.length; i = end + 1) {
        for (end = i; side[end]; end++);
        out.fill(end - i, i, end);
    }
    return out;
}

/** A caption as its row shows it: from its start, without the label the row has already. */
export function wvOlvCaption(o: Pick<WvDocObject, "kind" | "caption" | "title">): string {
    if (o.kind === "equation") return "";
    const l = wvDoLabel(o.caption);
    return (l ? o.caption.slice(l.len) : o.title).replace(/^[\s.:|,–—•·-]+/u, "");
}

/** The mentions of an entry as the places of a reference's list are (modules/cites-list.ts), so that the
 *  same popup and the same picture show them. `label`: a page's label. */
export function wvOlvPlaces(refs: readonly WvDoMention[], label: (page: number) => string): WvRefCite[] {
    return refs.map(({ page, text, at, boxes }) => ({ page, label: label(page), rects: boxes, pre: text.slice(0, at[0]), cite: text.slice(...at), post: text.slice(at[1]) }));
}

/** Where the pages are scrolled to for something from `top` to `bottom` in them, in a view `room` high: its top a quarter
 *  down, as every jump of the outline, but as much further as shows the whole of it; its top at the view's when the view is too
 *  small for it (MJT 2026-12-27 14:41: a figure's lower part and its caption were out of sight). `edge`: left free around it. */
export function wvOlvWhole(top: number, bottom: number, room: number, edge = 8): number {
    return Math.max(0, bottom - top + 2 * edge > room ? top - edge : Math.max(top - room / 4, bottom + edge - room));
}

/** Where the pages are scrolled to sideways for something from `left` to `right` in them, in a view `room` wide that stands at
 *  `now`: as it is while all of it is in sight; else with it in the middle, or from its left when it is wider than the view. */
export function wvOlvAside(left: number, right: number, now: number, room: number, edge = 8): number {
    if (left - edge >= now && right + edge <= now + room) return now;
    return Math.max(0, right - left + 2 * edge > room ? left - edge : (left + right - room) / 2);
}

/** A mention's sentence for two short lines: cut before the mention when it comes late. */
export function wvOlvSnip(text: string, at: readonly [number, number], lead = 36): { before: string; hit: string; after: string } {
    let from = 0;
    if (at[0] > lead) {
        from = at[0] - lead;
        const gap = text.indexOf(" ", from);
        if (gap >= 0 && gap < at[0] - 1) from = gap + 1;
    }
    return { before: (from ? "…" : "") + text.slice(from, at[0]), hit: text.slice(at[0], at[1]), after: text.slice(at[1]) };
}

/** Where an arrow key goes from the row `i` of rows drawn in columns (their boxes on the screen): up
 *  and down by visual row, to the one that starts nearest; left and right along it. -1: nothing there.
 *  `rtl`: a row starts at its right. */
export function wvOlvStep(boxes: ReadonlyArray<{ left: number; right: number; top: number }>, i: number, key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight", rtl = false): number {
    const me = boxes[i], start = (b: { left: number; right: number }) => (rtl ? b.right : b.left);
    if (!me) return -1;
    let best = -1;
    const nearer = (a: number, b: number) => { if (best < 0 || a < b) return true; return false; };
    if (key === "ArrowLeft" || key === "ArrowRight") {
        const way = key === "ArrowRight" ? 1 : -1;
        boxes.forEach((b, k) => {
            const d = (b.left - me.left) * way;
            if (Math.abs(b.top - me.top) < 2 && d > 1 && nearer(d, best < 0 ? 0 : (boxes[best].left - me.left) * way)) best = k;
        });
        return best;
    }
    const way = key === "ArrowDown" ? 1 : -1;
    const far = boxes.map((b) => (b.top - me.top) * way).filter((d) => d >= 2);
    if (!far.length) return -1;
    const next = Math.min(...far);
    boxes.forEach((b, k) => {
        if (Math.abs((b.top - me.top) * way - next) < 2 && nearer(Math.abs(start(b) - start(me)), best < 0 ? 0 : Math.abs(start(boxes[best]) - start(me)))) best = k;
    });
    return best;
}
