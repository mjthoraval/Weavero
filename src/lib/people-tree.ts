// The lineage tree of one researcher (branch peoplenet, plan approved by MJT
// 2026-11-25; design: work/people-genealogy-ui-survey-2026-11-25.md, A1): the
// person in the centre, their mentors ABOVE as generations -- PhD advisors and
// postdoc hosts alike (MJT: "A generation like PhD", not side cards) --, their
// trainees BELOW; each edge typed and dated; a "+N" handle where a card has
// mentors or trainees the tree does not show. Pure: no Zotero, no DOM; the
// graph comes from the caller (modules/people-lineage.ts: Researchers' records
// and the Academic Family Tree).
//
// Ideas, not code, from zotero-inspire's Academic Tree (fkguo/zotero-inspire,
// MPL-2.0, src/modules/inspire/academicTreeLayout.ts, read for the survey):
// generation rows, right-angled "bus" edges, co-advisors side by side over
// their student, Back / Forward, and a card per person drawn once. The layout
// here is a tidy tree in each direction from the focus (Reingold-Tilford's
// subtree widths, without its contour packing): a person reached twice is
// placed once, where the search met them first, and the other edge is drawn to
// that card.

import type { WvPpFrom } from "./people-srctip";
import { WV_LT_AFT, wvLtFromsMerge } from "./people-tree-src";
import { wvCgCsvCell } from "./citegraph-export";

/** An edge's kind: PhD (the Academic Family Tree's "grad student"), postdoc,
 *  research scientist, undergraduate research assistant, anything else. */
export type WvLtType = "phd" | "postdoc" | "research" | "ra" | "other";

export interface WvLtEdge {
    mentor: string;
    trainee: string;
    type: WvLtType;
    /** A co-advisor (Researchers' "Co-advisor" link). */
    co?: boolean;
    /** "2010", "2011–2013", "1993–", "–1995", a date ("2013-10-24"), "" when
     *  unknown (wvLtWhen reads it). */
    years?: string;
    /** A single date in `years` is the END of the link (the Academic Family
     *  Tree's `stopdate`; a thesis defence). Without it a single date of a link
     *  other than a PhD tells neither end. */
    end?: boolean;
    inst?: string;
    thesis?: string;
    /** Where the edge comes from: a Researchers record's link, or the Academic Family Tree. */
    src: "people" | "aft";
    /** A record's link: the source of its line ("wikidata", "thesesfr", "me"...; ppage140 cut 4). */
    from?: string;
    /** Every source that gives this link, with the day it was read (ltsrc140; lib/people-tree-src.ts). */
    froms?: WvPpFrom[];
}

/** What an edge's dates say (MJT 2026-11-26: "Postdoc and PhD links are not
 *  limited to a single year ... PhD has a clear graduation year, so a single
 *  year fallback is still fine ... it is less clear which year it is for a
 *  postdoc: starting or ending"):
 *  - range: both ends ("Postdoc 1993–1995"); one end twice is `end`;
 *  - end: a PhD's end, its graduation ("PhD 1960"), or both ends the same year;
 *  - from / until: one end of any other link, said which ("Postdoc from 1993",
 *    "Postdoc until 1995");
 *  - unknown: a single date whose end no source tells (a year typed on a postdoc
 *    link): written with a question mark, never as if it were known;
 *  - none: no date.
 *  `from` / `to` are dates as "YYYY", "YYYY-MM" or "YYYY-MM-DD" (the finest the
 *  source gives); an unreadable text is `unknown`, as it is. */
export interface WvLtWhen { kind: "none" | "range" | "end" | "from" | "until" | "unknown"; from: string; to: string }

/** "YYYY", "YYYY-MM" or "YYYY-MM-DD" of a date ("2005-00-00", the Academic
 *  Family Tree's year alone, is "2005"); "" when it is none. */
export function wvLtDate(s: any): string {
    const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(String(s == null ? "" : s).trim());
    if (!m || m[1] === "0000") return "";
    if (m[2] && m[2] !== "00" && m[3] && m[3] !== "00") return m[1] + "-" + m[2] + "-" + m[3];
    if (m[2] && m[2] !== "00") return m[1] + "-" + m[2];
    return m[1];
}

/** The year `yy` ("95") ends, begun at `from` ("1993"): the next one with these two figures; "" when that is a life away, or
 *  more than ten years for what can be a month ("2013–10", review350 M3). */
const endYear = (from: string, yy: string): string => {
    const y = Number(from.slice(0, 4)), e = y - (y % 100) + Number(yy), end = e < y ? e + 100 : e;
    return end - y > (Number(yy) <= 12 ? 10 : 60) ? "" : String(end);
};

export function wvLtWhen(e: { type: WvLtType; years?: string; end?: boolean }): WvLtWhen {
    const s = String((e && e.years) || "").trim();
    const none: WvLtWhen = { kind: "none", from: "", to: "" };
    if (!s) return none;
    // A range: "A–B" (an en or em dash, "A–" or "–B" for one end), "1993-1995",
    // "A - B". A date's own hyphens ("2013-10-24") are no range.
    const m = /^(\S*)\s*[–—]\s*(\S*)$/.exec(s) || /^(\d{4})-(\d{4}|1[3-9]|[2-9]\d)$/.exec(s) || /^(\S+)\s+-\s+(\S+)$/.exec(s);
    if (m) {
        const a = wvLtDate(m[1]), b = wvLtDate(a && /^\d\d$/.test(m[2]) ? endYear(a, m[2]) : m[2]);
        if (a && b) return a === b ? { kind: "end", from: "", to: b } : { kind: "range", from: a, to: b };
        if (a) return { kind: "from", from: a, to: "" };
        if (b) return { kind: e.type === "phd" ? "end" : "until", from: "", to: b };
    }
    const one = wvLtDate(s);
    if (!one) return { kind: "unknown", from: s, to: "" };
    if (e.type === "phd") return { kind: "end", from: "", to: one };
    return e.end ? { kind: "until", from: "", to: one } : { kind: "unknown", from: one, to: "" };
}

/** Whether the line that comes down to a card already says `year` as the end of that person's PhD ("PhD 1995"): the
 *  card leaves its own out then (the master 2026-12-22 19:24: "leave the PhD year off a card when the line above it
 *  already says the same year, and only then"). A line drawn upwards (a mentor lower in the tree) is not above it. */
export function wvLtYearAbove(edges: readonly WvLtPlacedEdge[], key: string, year: string): boolean {
    return !!year && edges.some((e) => e.trainee === key && e.y1 < e.y2
        && [e as WvLtEdge, ...(e.also || [])].some((l) => l.type === "phd" && !l.co && wvLtWhen(l).to.slice(0, 4) === year));
}

/** The last year a link tells of -- the latest of its kinds (`also`), its end before its start; -Infinity: no year. */
export function wvLtLastYear(e: { type: WvLtType; years?: string; end?: boolean; also?: WvLtEdge[] }): number {
    let out = -Infinity;
    for (const x of [e, ...(e.also || [])]) {
        const w = wvLtWhen(x), m = /\d{4}/.exec(w.to || w.from);
        if (m) out = Math.max(out, Number(m[0]));
    }
    return out;
}

/** The `cap` latest of `all`, the latest first, those without a year last; and how many are left out -- never one alone: it
 *  is shown. */
export function wvLtLatest<T>(all: readonly T[], year: (t: T) => number, cap: number): { shown: T[]; left: number } {
    const n = all.length <= cap + 1 ? all.length : cap;
    const last = all.map((t, i) => ({ t, i, y: year(t) })).sort((a, b) => (a.y === b.y ? a.i - b.i : b.y - a.y)).slice(0, n);
    return { shown: last.map((x) => x.t), left: all.length - n };
}

/** Where an edge's label stands: on the end of its line that no other link shares -- under the mentor who has one student in
 *  the picture, else above the student (the master 2026-12-22 19:55: labels stacked under a mentor of several, "nothing says
 *  which label belongs to which student"). A student with one label there has every mentor's there, `named`: each says which
 *  mentor (the master 2026-12-22 20:31: "PhD 1960" under one mentor and again over the student "reads as a repeat");
 *  but a curve's, from a mentor of one: the curve reaches the student from the side, across that place. */
export interface WvLtLabelEnd { at: "mentor" | "trainee"; named: boolean }
export function wvLtLabelEnds(edges: readonly WvLtPlacedEdge[]): WvLtLabelEnd[] {
    const count = (keys: string[]) => { const m = new Map<string, number>(); for (const k of keys) m.set(k, (m.get(k) || 0) + 1); return m; };
    const students = count(edges.map((e) => e.mentor)), mentors = count(edges.map((e) => e.trainee));
    const alone = (e: WvLtPlacedEdge) => students.get(e.mentor) === 1 && (e.labelAt === "mentor" || mentors.get(e.trainee) !== 1);
    const over = new Set(edges.filter((e) => !alone(e)).map((e) => e.trainee));
    return edges.map((e) => (over.has(e.trainee) && !(alone(e) && e.y2 <= e.y1) ? { at: "trainee", named: (mentors.get(e.trainee) as number) > 1 } : { at: "mentor", named: false }));
}

/** A label's line; the gap over a card grows by one for each label more than one that stands there (wvLtLayout). */
const LABEL_LINE = 17;
/** A label to place: its edge, the end it stands at, its text, its drawn width where the caller could measure it. */
export interface WvLtLabel { edge: WvLtPlacedEdge; at: "mentor" | "trainee"; text: string; w?: number }
/** How far the drawn text reaches above and below its baseline (people-lineage.ts reads them with getBBox: the labels are in
 *  the system's font, whose metrics differ by platform). Not measured -- a tree drawn while its tab is hidden --:
 *  13 px, 2 px, and 5.9 px a character. */
export interface WvLtLabelMetrics { top: number; bottom: number }
/** The label's start and baseline; `left`: it ends at its line, so a text drawn in another font is held by its end; `over`: a line still runs behind it, so it is drawn on the canvas's own ground. */
export interface WvLtLabelSpot { x: number; y: number; w: number; left: boolean; over: boolean }
const labelHeights = (m?: WvLtLabelMetrics | null) => ({ top: m && m.top > 0 ? m.top : 13, bottom: m && m.bottom >= 0 ? m.bottom : 2 });
interface Box { x0: number; x1: number; y0: number; y1: number }
const meets = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** An edge's line as thin boxes: down, across, down; or the curve to a card that is not lower, in short steps. */
function edgeBoxes(e: WvLtPlacedEdge, gy: number): Box[] {
    const line = (xa: number, ya: number, xb: number, yb: number): Box => ({ x0: Math.min(xa, xb) - 1, x1: Math.max(xa, xb) + 1, y0: Math.min(ya, yb) - 1, y1: Math.max(ya, yb) + 1 });
    if (e.y2 > e.y1) return [line(e.x1, e.y1, e.x1, e.ym), line(e.x1, e.ym, e.x2, e.ym), line(e.x2, e.ym, e.x2, e.y2)];
    const at = (t: number, a: number, b: number, c: number, d: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
    const pt = (t: number): [number, number] => [at(t, e.x1, e.x1, e.x2, e.x2), at(t, e.y1, e.y1 + gy, e.y2 - gy, e.y2)];
    const out: Box[] = [];
    for (let i = 0; i < 64; i++) { const a = pt(i / 64), b = pt((i + 1) / 64); out.push(line(a[0], a[1], b[0], b[1])); }
    return out;
}

/** The edges' labels, each beside its own end of the line: right of it, else left, between the card and the crossing line (one
 *  over another where several stand over one card), else beyond that line; the first place where it covers no card, no "+N", no other label and no line. None free: the
 *  first, going away from the card, without a card or a label, and `over` where a line runs behind it. (MJT 2026-11-26:
 *  labels were drawn on top of each other; the master 2026-12-22 19:55: crossed by the lines, one under a card.) */
export function wvLtPlaceLabels(items: readonly WvLtLabel[], lay: Pick<WvLtLayout, "nodes" | "edges">, size: { w: number; gy: number }, m?: WvLtLabelMetrics | null): WvLtLabelSpot[] {
    const { top, bottom } = labelHeights(m);
    const cards: Box[] = [];
    for (const n of lay.nodes) {
        cards.push({ x0: n.x, x1: n.x + size.w, y0: n.y, y1: n.y + n.h });
        // The "+N" at the card's end corner (people-lineage.ts .wv-pp-lt-more), at most three digits.
        if (n.gen <= 0 && n.hidUp) cards.push({ x0: n.x + size.w - 48, x1: n.x + size.w - 6, y0: n.y - 21, y1: n.y - 3 });
        if (n.gen >= 0 && n.hidDown) cards.push({ x0: n.x + size.w - 48, x1: n.x + size.w - 6, y0: n.y + n.h + 3, y1: n.y + n.h + 21 });
    }
    const lines = lay.edges.flatMap((e) => edgeBoxes(e, size.gy));
    const labels: Box[] = [];
    return items.map(({ edge: e, at, text, w: drawn }) => {
        const w = drawn && drawn > 0 ? drawn : Math.max(1, text.length) * 5.9;
        const box = (x: number, y: number): Box => ({ x0: x, x1: x + w, y0: y - top, y1: y + bottom });
        const x = at === "mentor" ? e.x1 : e.x2, dir = at === "mentor" ? 1 : -1;
        const near = at === "mentor" ? e.y1 + 13 : e.y2 - 6;
        const beyond = at === "mentor" ? near + size.gy / 2 : (e.y2 > e.y1 ? e.ym : e.y2 - size.gy / 2) - bottom - 3;
        const sides = [x + 5, x - 5 - w];
        const rows = [near];
        if (at === "trainee") for (let y = near - LABEL_LINE; y - top > e.ym; y -= LABEL_LINE) rows.push(y);
        const spots = [...sides.flatMap((sx) => rows.map((y) => ({ x: sx, y }))), ...sides.map((sx) => ({ x: sx, y: beyond }))];
        const clear = (s: { x: number; y: number }) => { const b = box(s.x, s.y); return !cards.some((c) => meets(b, c)) && !labels.some((c) => meets(b, c)); };
        const crossed = (s: { x: number; y: number }) => { const b = box(s.x, s.y); return lines.some((l) => meets(b, l)); };
        let at1 = spots.find((s) => clear(s) && !crossed(s)) || spots.find(clear);
        for (let n = 1; !at1 && n <= 12; n++) at1 = sides.map((sx) => ({ x: sx, y: near + dir * n * (top + bottom) })).find(clear);
        const spot = at1 || spots[0];
        labels.push(box(spot.x, spot.y));
        return { x: spot.x, y: spot.y, w, left: spot.x < x, over: crossed(spot) };
    });
}

/** What the drawing covers: the cards, and the labels that go past them (a label at the outer side of the last card is often
 *  wider than the half card beside its line: cut in the exported picture, and not counted by Fit). */
export function wvLtBounds(lay: Pick<WvLtLayout, "minX" | "minY" | "maxX" | "maxY">, spots: readonly WvLtLabelSpot[], m?: WvLtLabelMetrics | null): Pick<WvLtLayout, "minX" | "minY" | "maxX" | "maxY"> {
    const { top, bottom } = labelHeights(m);
    return {
        minX: Math.min(lay.minX, ...spots.map((s) => s.x)), maxX: Math.max(lay.maxX, ...spots.map((s) => s.x + s.w)),
        minY: Math.min(lay.minY, ...spots.map((s) => s.y - top)), maxY: Math.max(lay.maxY, ...spots.map((s) => s.y + bottom)),
    };
}

/** What the layout reads of the people: their mentor and trainee edges, and
 *  how many more of each the source counts without listing them (the
 *  Academic Family Tree extract's outer ring). */
export interface WvLtGraph {
    mentorsOf(key: string): WvLtEdge[];
    traineesOf(key: string): WvLtEdge[];
    moreMentors?(key: string): number;
    moreTrainees?(key: string): number;
}

export interface WvLtOpts {
    /** Generations above and below the focus (MJT 2026-11-25: 3 and 2). */
    up: number;
    down: number;
    /** Cards whose "+N" was clicked: all their mentors (above the focus) or
     *  trainees (below) shown, one generation past the depth too. */
    open?: Iterable<string>;
    /** At most this many mentors per card above, trainees per card below; the
     *  rest counts in "+N". */
    capUp?: number;
    capDown?: number;
    /** Card size and gaps (px). The height one for all, or each card's own: a generation is then as high as its highest. */
    w: number;
    h: number | ((key: string) => number);
    gx: number;
    gy: number;
}

export interface WvLtNode {
    key: string;
    /** 0 the focus, -1 its mentors, 1 its trainees... */
    gen: number;
    /** Top-left corner. */
    x: number;
    y: number;
    /** Its height, its generation's. */
    h: number;
    /** The card it was reached from (null: the focus). */
    via: string | null;
    /** Mentors (above the focus) / trainees (below) this card has and the tree does not show. */
    hidUp: number;
    hidDown: number;
}

export interface WvLtPlacedEdge extends WvLtEdge {
    /** The mentor's bottom centre, the trainee's top centre, the bus's height. */
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    ym: number;
    /** Where its label goes: under the mentor (edges above the focus: several
     *  mentors meet on one trainee) or over the trainee (edges below). */
    labelAt: "mentor" | "trainee";
    /** The other links between the same two people (a PhD, then a postdoc with
     *  the same mentor): one path, one label that names them all. */
    also?: WvLtEdge[];
    /** Every source of the links this path stands for, once each: "aft" for the Academic Family Tree, else the
     *  record line's own (`from`; "people" when unknown) -- a person both sources know is one path (ppage140 cut 4,
     *  MJT 2026-12-20 22:34: "I feel that they should be consolidated"). */
    srcs?: string[];
    /** ... with the day each was read, for the tooltips (`froms` stays this kind of link's own: the CSV's row). */
    all?: WvPpFrom[];
}

export interface WvLtLayout {
    nodes: WvLtNode[];
    edges: WvLtPlacedEdge[];
    /** Bounding box of the cards. */
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

/** Hard bound on the generations, whatever "+N" clicks asked for. */
export const WV_LT_MAX_GEN = 10;
const TYPE_RANK: Record<WvLtType, number> = { phd: 0, postdoc: 1, research: 2, ra: 3, other: 4 };

/** The Academic Family Tree's relation code as an edge kind (its README: 0
 *  undergraduate RA, 1 grad student, 2 postdoc, 3 research scientist, 4
 *  collaboration -- not a mentor relation, never an edge here; 5-7 undocumented). */
export function wvLtRelType(rel: number): WvLtType {
    switch (Number(rel)) {
        case 0: return "ra";
        case 1: return "phd";
        case 2: return "postdoc";
        case 3: return "research";
    }
    return "other";
}

const firstYear = (y?: string): number => { const m = /\d{4}/.exec(String(y || "")); return m ? Number(m[0]) : 9999; };

/** One edge per (other person, kind): a co-advisor link and the same
 *  person's PhD edge from the tree are one; a PhD (or a co-advisor link) and a
 *  postdoc, or work supervised before or after, with the same person are two. The first keeps its place; a later one fills what it lacks. */
export function wvLtDedupe(edges: WvLtEdge[], side: "mentor" | "trainee"): WvLtEdge[] {
    const out: WvLtEdge[] = [];
    const apart = (e: WvLtEdge) => e.type === "postdoc" || e.type === "ra" || e.type === "research";
    for (const e of edges || []) {
        if (!e || !e[side]) continue;
        const twin = out.find((o) => o[side] === e[side] && (o.type === e.type || ((o.co || e.co) && !apart(o) && !apart(e))));
        if (!twin) { out.push(Object.assign({}, e)); continue; }
        if (e.froms) twin.froms = wvLtFromsMerge(twin.froms, e.froms);
        // The dates that say more: a range over one end; one end with what it is.
        const tw = wvLtWhen(twin), ew = wvLtWhen(e);
        if (!twin.years && e.years || (tw.kind !== "range" && ew.kind === "range") || (tw.kind === "unknown" && ew.kind !== "none" && ew.kind !== "unknown")) {
            twin.years = e.years;
            twin.end = e.end;
        }
        if (!twin.inst && e.inst) twin.inst = e.inst;
        if (!twin.thesis && e.thesis) twin.thesis = e.thesis;
        if (twin.co && !e.co && e.type === "phd") twin.co = false;
    }
    return out;
}

/** The order of a card's mentors: PhD first, then postdoc..., then by year. */
const mentorOrder = (a: WvLtEdge, b: WvLtEdge) => (TYPE_RANK[a.type] - TYPE_RANK[b.type]) || ((a.co ? 1 : 0) - (b.co ? 1 : 0))
    || (firstYear(a.years) - firstYear(b.years)) || (a.mentor < b.mentor ? -1 : a.mentor > b.mentor ? 1 : 0);
/** ... of its trainees: by year, then PhD first. */
const traineeOrder = (a: WvLtEdge, b: WvLtEdge) => (firstYear(a.years) - firstYear(b.years)) || (TYPE_RANK[a.type] - TYPE_RANK[b.type])
    || (a.trainee < b.trainee ? -1 : a.trainee > b.trainee ? 1 : 0);

/** Each card above the focus by the branch it belongs to: the focus's own
 *  mentor it was reached through (0, 1, ... in the row's order), so each
 *  advisor's line can take its colour (the Nodus study's idea 8, MJT
 *  2026-11-26: "one colour per advisor's branch when there are co-advisors").
 *  Empty with fewer than two mentors: one line needs no colours. */
export function wvLtBranches(lay: WvLtLayout, focus: string): Map<string, number> {
    const out = new Map<string, number>();
    const byKey = new Map(lay.nodes.map((n) => [n.key, n]));
    const roots = lay.nodes.filter((n) => n.gen === -1).sort((a, b) => a.x - b.x);
    if (roots.length < 2) return out;
    roots.forEach((r, i) => out.set(r.key, i));
    for (const n of lay.nodes) {
        if (n.gen >= -1 || out.has(n.key)) continue;
        let k: string | null = n.key;
        const seen = new Set<string>();
        while (k && !out.has(k) && !seen.has(k)) {
            seen.add(k);
            const nn = byKey.get(k);
            k = nn ? nn.via : null;
            if (k === focus) { k = null; break; }
        }
        if (k && out.has(k)) out.set(n.key, out.get(k) as number);
    }
    return out;
}

/** The focus's academic siblings (idea 8): for each PhD advisor (co-advisors
 *  too), the advisor's other PhD students, by year then name; at most `cap`
 *  each, `more` the rest. */
export function wvLtSiblings(graph: WvLtGraph, focus: string, cap = 12): Array<{ mentor: string; siblings: string[]; more: number }> {
    const out: Array<{ mentor: string; siblings: string[]; more: number }> = [];
    const mentors = wvLtDedupe(graph.mentorsOf(focus), "mentor").filter((e) => e.type === "phd").sort(mentorOrder);
    for (const m of mentors) {
        const sibs = wvLtDedupe(graph.traineesOf(m.mentor), "trainee").filter((e) => e.type === "phd" && e.trainee !== focus).sort(traineeOrder).map((e) => e.trainee);
        if (!sibs.length) continue;
        out.push({ mentor: m.mentor, siblings: sibs.slice(0, cap), more: Math.max(0, sibs.length - cap) });
    }
    return out;
}

/** The tree around `focus`: which cards, at which generation, where; the
 *  edges between the cards shown; each card's hidden counts. */
export function wvLtLayout(graph: WvLtGraph, focus: string, opts: WvLtOpts): WvLtLayout {
    const open = new Set<string>(opts.open || []);
    const up = Math.max(0, Math.min(WV_LT_MAX_GEN, Math.floor(opts.up)));
    const down = Math.max(0, Math.min(WV_LT_MAX_GEN, Math.floor(opts.down)));
    const capUp = opts.capUp && opts.capUp > 0 ? opts.capUp : Infinity;
    const capDown = opts.capDown && opts.capDown > 0 ? opts.capDown : Infinity;
    type P = { key: string; gen: number; via: string | null; kids: string[] };
    const placed = new Map<string, P>();
    placed.set(focus, { key: focus, gen: 0, via: null, kids: [] });
    const mentorsMemo = new Map<string, WvLtEdge[]>();
    const traineesMemo = new Map<string, WvLtEdge[]>();
    const mentorsOf = (k: string) => {
        if (!mentorsMemo.has(k)) mentorsMemo.set(k, wvLtDedupe((graph.mentorsOf(k) || []).filter((e) => e.mentor !== k), "mentor").sort(mentorOrder));
        return mentorsMemo.get(k) as WvLtEdge[];
    };
    const traineesOf = (k: string) => {
        if (!traineesMemo.has(k)) traineesMemo.set(k, wvLtDedupe((graph.traineesOf(k) || []).filter((e) => e.trainee !== k), "trainee").sort(traineeOrder));
        return traineesMemo.get(k) as WvLtEdge[];
    };
    // Breadth first, one generation at a time, each direction on its own: a
    // person is placed where the search meets them first.
    const grow = (dir: -1 | 1, depth: number, cap: number) => {
        let front = [focus];
        for (let g = 1; front.length && g <= WV_LT_MAX_GEN; g++) {
            const next: string[] = [];
            for (const k of front) {
                const isOpen = open.has(k);
                if (g > depth && !isOpen) continue;
                const p = placed.get(k) as P;
                const list = dir < 0 ? mentorsOf(k) : traineesOf(k);
                let shown = 0;
                const max = isOpen ? Infinity : cap;
                for (const e of list) {
                    const other = dir < 0 ? e.mentor : e.trainee;
                    if (placed.has(other)) continue;
                    if (shown >= max) break;
                    placed.set(other, { key: other, gen: dir * g, via: k, kids: [] });
                    p.kids.push(other);
                    next.push(other);
                    shown++;
                }
            }
            front = next;
        }
    };
    grow(-1, up, capUp);
    // The trainees' side keeps its own kids lists apart from the mentors' side
    // (the focus has both).
    const upKids = (placed.get(focus) as P).kids;
    (placed.get(focus) as P).kids = [];
    grow(1, down, capDown);
    const downKids = (placed.get(focus) as P).kids;
    // Subtree widths, then each child span centred on its parent.
    const unit = opts.w + opts.gx;
    const kidsOf = (k: string, dir: -1 | 1): string[] => (k === focus ? (dir < 0 ? upKids : downKids) : (placed.get(k) as P).kids);
    const width = new Map<string, number>();
    const measure = (k: string, dir: -1 | 1): number => {
        const ks = kidsOf(k, dir);
        let s = 0;
        for (const c of ks) s += measure(c, dir);
        const w = Math.max(unit, s);
        width.set(dir + ":" + k, w);
        return w;
    };
    const cx = new Map<string, number>();
    const assign = (k: string, centre: number, dir: -1 | 1) => {
        if (k !== focus || dir < 0) cx.set(k, centre);
        const ks = kidsOf(k, dir);
        let total = 0;
        for (const c of ks) total += width.get(dir + ":" + c) as number;
        let left = centre - total / 2;
        for (const c of ks) {
            const w = width.get(dir + ":" + c) as number;
            assign(c, left + w / 2, dir);
            left += w;
        }
    };
    measure(focus, -1);
    measure(focus, 1);
    assign(focus, 0, -1);
    assign(focus, 0, 1);
    const rows = new Map<number, number>();
    for (const p of placed.values()) rows.set(p.gen, Math.max(rows.get(p.gen) || 0, typeof opts.h === "number" ? opts.h : opts.h(p.key)));
    const rowOf = (g: number) => rows.get(g) as number;
    // `more`: what the gap over a row has besides opts.gy, for its labels.
    const topsOf = (more: Map<number, number>) => {
        const tops = new Map<number, number>([[0, 0]]), gap = (g: number) => opts.gy + (more.get(g) || 0);
        for (let g = 1; rows.has(g); g++) tops.set(g, (tops.get(g - 1) as number) + rowOf(g - 1) + gap(g));
        for (let g = -1; rows.has(g); g--) tops.set(g, (tops.get(g + 1) as number) - gap(g + 1) - rowOf(g));
        return tops;
    };
    const tops = topsOf(new Map());
    const nodes: WvLtNode[] = [];
    const byKey = new Map<string, WvLtNode>();
    for (const p of placed.values()) {
        const n: WvLtNode = { key: p.key, gen: p.gen, x: (cx.get(p.key) as number) - opts.w / 2, y: tops.get(p.gen) as number, h: rowOf(p.gen), via: p.via, hidUp: 0, hidDown: 0 };
        nodes.push(n);
        byKey.set(p.key, n);
    }
    // Every edge between two cards on screen, once; then what each card hides.
    const edges: WvLtPlacedEdge[] = [];
    const seen = new Map<string, WvLtPlacedEdge>();
    const addEdge = (e: WvLtEdge) => {
        const m = byKey.get(e.mentor), t = byKey.get(e.trainee);
        if (!m || !t) return;
        const id = e.mentor + "\u0001" + e.trainee;
        const was = seen.get(id);
        const sks = e.froms ? e.froms.map((f) => (f.source === WV_LT_AFT ? "aft" : f.source)) : [e.src === "aft" ? "aft" : (e.from || "people")];
        if (was) {
            for (const sk of sks) if (!(was.srcs || []).includes(sk)) (was.srcs = was.srcs || []).push(sk);
            was.all = wvLtFromsMerge(was.all, e.froms);
            // Another kind of link between the two (a postdoc after the PhD): the
            // same path, its label added to the first one's.
            if (was.type !== e.type && !(was.also || []).some((a) => a.type === e.type)) (was.also = was.also || []).push(Object.assign({}, e));
            return;
        }
        const x1 = m.x + opts.w / 2, y1 = m.y + m.h, x2 = t.x + opts.w / 2, y2 = t.y;
        const pe: WvLtPlacedEdge = Object.assign({}, e, { x1, y1, x2, y2, ym: y2 - opts.gy / 2, labelAt: (t.gen <= 0 ? "mentor" : "trainee") as "mentor" | "trainee", srcs: sks, all: e.froms || [] });
        seen.set(id, pe);
        edges.push(pe);
    };
    // Both sides of every card: a cross edge (the focus's advisor who also
    // co-advised its student) is drawn too.
    for (const n of nodes) {
        for (const e of mentorsOf(n.key)) addEdge(e);
        for (const e of traineesOf(n.key)) addEdge(e);
    }
    // Several labels over one card: each has a line of its own under the crossing line.
    const over = new Map<string, number>(), more = new Map<number, number>();
    wvLtLabelEnds(edges).forEach((l, i) => { if (l.at === "trainee") over.set(edges[i].trainee, (over.get(edges[i].trainee) || 0) + 1); });
    for (const [k, n] of over) { const g = (byKey.get(k) as WvLtNode).gen; if (n > 1) more.set(g, Math.max(more.get(g) || 0, (n - 1) * LABEL_LINE)); }
    if (more.size) {
        const at = topsOf(more);
        for (const n of nodes) n.y = at.get(n.gen) as number;
        for (const e of edges) {
            const m = byKey.get(e.mentor) as WvLtNode, t = byKey.get(e.trainee) as WvLtNode;
            e.y1 = m.y + m.h; e.y2 = t.y; e.ym = t.y - opts.gy / 2 - (more.get(t.gen) || 0);
        }
    }
    for (const n of nodes) {
        if (n.gen <= 0) {
            const ms = mentorsOf(n.key);
            const shown = new Set(ms.filter((e) => byKey.has(e.mentor)).map((e) => e.mentor)).size;
            const all = new Set(ms.map((e) => e.mentor)).size + Math.max(0, (graph.moreMentors ? graph.moreMentors(n.key) : 0) || 0);
            n.hidUp = Math.max(0, all - shown);
        }
        if (n.gen >= 0) {
            const ts = traineesOf(n.key);
            const shown = new Set(ts.filter((e) => byKey.has(e.trainee)).map((e) => e.trainee)).size;
            const all = new Set(ts.map((e) => e.trainee)).size + Math.max(0, (graph.moreTrainees ? graph.moreTrainees(n.key) : 0) || 0);
            n.hidDown = Math.max(0, all - shown);
        }
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
        minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + opts.w); maxY = Math.max(maxY, n.y + n.h);
    }
    return { nodes, edges, minX, minY, maxX, maxY };
}

// ---- the "Suggested links" pictures ----------------------------------------------
//
// One small picture per researcher on the Suggested links screen (MJT
// 2026-12-02: "Make the suggested links into a more intuitive graphical
// design"; modules/people.ts _wvPeopleRenderQueue): the people a source
// suggested as mentors in rows ABOVE the researcher, the suggested trainees in
// rows BELOW, the peers (same lab, linked to) beside. The tree's own cards and
// edges; what differs from wvLtLayout is the width: a picture lives in a column
// of a given width, so a row holds what fits and the rest wraps -- one
// generation may take several rows.

/** Where a card stands: a mentor above the researcher, a trainee below, a
 *  peer (neither) beside. */
export type WvSlBand = "up" | "side" | "down";

export interface WvSlOpts {
    /** The room the picture has (px). */
    width: number;
    /** A card's width, and the least it shrinks to in a room narrower than one card. */
    w: number;
    minW: number;
    /** A card's height: one for all, or each card's own at the width the cards get; a row is as high as its highest. */
    h: number | ((key: string, w: number) => number);
    gx: number;
    gy: number;
    /** The margin kept free at each side of the cards; the left one holds the
     *  rail the wrapped rows hang on. */
    rail: number;
    /** At most this many cards in a row, however wide the room. */
    maxCols: number;
    /** Room kept over the first row when it is the researcher's own and holds
     *  peers: their labels are written above them. */
    label: number;
}

export interface WvSlCard {
    key: string;
    band: WvSlBand | "self";
    /** The row, from the top. */
    row: number;
    /** Top-left corner. */
    x: number;
    y: number;
    /** Its height, its row's. */
    h: number;
}

export interface WvSlEdge {
    /** The card the edge joins to the researcher. */
    key: string;
    band: WvSlBand;
    /** The path, mentor to trainee as the tree draws it (M, V and H steps). */
    d: string;
    /** Where its label starts (its baseline). */
    lx: number;
    ly: number;
    /** "direct": a row next to the researcher's, the tree's bus; "rail": a
     *  further row, by the margin; "beside": a peer in the researcher's row. */
    via: "direct" | "rail" | "beside";
}

export interface WvSlLayout {
    cols: number;
    /** The cards' width (opts.w, less in a narrow room). */
    w: number;
    /** The picture's size: the room, or the floor a narrower room cannot go under. */
    width: number;
    height: number;
    cards: WvSlCard[];
    edges: WvSlEdge[];
}

/** One researcher (`self`) and the cards around them, in the order given per
 *  side. Rows are centred on one axis, so the researchers of every picture of
 *  a column stand under each other. An edge above or below never runs through
 *  a card: a row next to the researcher joins by the bus between the two rows;
 *  a further row runs its bus to the rail in the left margin, which no card
 *  enters. The one exception: a peer beside the researcher joins by a straight
 *  line from the researcher's end, which runs BEHIND the peers before it (the
 *  cards paint over it; review 2026-12-02 -- drawn, the piece between two peers
 *  reads as a link between them; a short bus above the row is the way out). */
export function wvLtSuggestLayout(self: string, cards: Array<{ key: string; band: WvSlBand }>, opts: WvSlOpts): WvSlLayout {
    const rail = Math.max(0, opts.rail), gx = Math.max(0, opts.gx), gy = Math.max(0, opts.gy);
    const room = Math.max(0, Math.floor(opts.width));
    const w = Math.max(Math.min(opts.w, opts.minW), Math.min(opts.w, room - 2 * rail));
    const width = Math.max(room, w + 2 * rail);
    const cap = opts.maxCols > 0 ? Math.floor(opts.maxCols) : Infinity;
    const cols = Math.max(1, Math.min(cap, Math.floor((width - 2 * rail + gx) / (w + gx))));
    const of = (band: WvSlBand) => (cards || []).filter((c) => c && c.band === band).map((c) => c.key);
    const chunk = (keys: string[], band: WvSlBand) => {
        const out: Array<{ band: WvSlBand | "self"; keys: string[] }> = [];
        for (let i = 0; i < keys.length; i += cols) out.push({ band, keys: keys.slice(i, i + cols) });
        return out;
    };
    const side = of("side");
    const beside = side.slice(0, cols - 1);
    const rows = [...chunk(of("up"), "up"), { band: "self" as const, keys: [self, ...beside] }, ...chunk(side.slice(cols - 1), "side"), ...chunk(of("down"), "down")];
    const selfRow = rows.findIndex((r) => r.band === "self");
    const top = selfRow === 0 && beside.length ? Math.max(0, opts.label) : 0;
    const placed: WvSlCard[] = [];
    let y = top;
    rows.forEach((r, i) => {
        const h = Math.max(0, ...r.keys.map((k) => (typeof opts.h === "number" ? opts.h : opts.h(k, w))));
        const x0 = Math.round((width - (r.keys.length * w + (r.keys.length - 1) * gx)) / 2);
        r.keys.forEach((key, j) => {
            const band = r.band !== "self" ? r.band : j === 0 ? "self" : "side";
            placed.push({ key, band, row: i, x: x0 + j * (w + gx), y, h });
        });
        y += h + gy;
    });
    const me = placed[placed.findIndex((c) => c.band === "self")];
    const fx = me.x + w / 2, fTop = me.y, fBot = me.y + me.h, railX = rail / 2;
    const edges: WvSlEdge[] = [];
    for (const c of placed) {
        if (c.band === "self") continue;
        const cx = c.x + w / 2;
        const next = Math.abs(c.row - selfRow) === 1;
        if (c.row === selfRow) {
            edges.push({ key: c.key, band: c.band, via: "beside", d: "M" + (me.x + w) + " " + (me.y + me.h / 2) + " H" + c.x, lx: c.x + 5, ly: c.y - 6 });
        }
        else if (c.row < selfRow) {
            const d = next ? "M" + cx + " " + (c.y + c.h) + " V" + (fTop - gy / 2) + " H" + fx + " V" + fTop
                : "M" + cx + " " + (c.y + c.h) + " V" + (c.y + c.h + gy / 2) + " H" + railX + " V" + (fTop - gy / 2) + " H" + fx + " V" + fTop;
            edges.push({ key: c.key, band: c.band, via: next ? "direct" : "rail", d, lx: cx + 5, ly: c.y + c.h + 13 });
        }
        else {
            const d = next ? "M" + fx + " " + fBot + " V" + (c.y - gy / 2) + " H" + cx + " V" + c.y
                : "M" + fx + " " + fBot + " V" + (fBot + gy / 2) + " H" + railX + " V" + (c.y - gy / 2) + " H" + cx + " V" + c.y;
            edges.push({ key: c.key, band: c.band, via: next ? "direct" : "rail", d, lx: cx + 5, ly: c.y - 6 });
        }
    }
    return { cols, w, width, height: y - gy, cards: placed, edges };
}

/** A tree's history of focus cards (Back / Forward / Home). */
export interface WvLtHistory { list: string[]; at: number }

export function wvLtHistNew(home: string): WvLtHistory { return { list: [home], at: 0 }; }

/** A new focus: what was ahead of the current one is dropped, as a browser's
 *  history does. The same focus again changes nothing. */
export function wvLtHistGo(h: WvLtHistory, key: string): WvLtHistory {
    if (h.list[h.at] === key) return h;
    const list = h.list.slice(0, h.at + 1);
    list.push(key);
    return { list, at: list.length - 1 };
}

export function wvLtHistMove(h: WvLtHistory, step: -1 | 1): WvLtHistory {
    const at = Math.max(0, Math.min(h.list.length - 1, h.at + step));
    return { list: h.list, at };
}

/** `key` gone from the history: `to` in its place, or its steps left out (the focus then the step before it); the same
 *  focus twice in a row is one step. null when nothing is left. */
export function wvLtHistGone(h: WvLtHistory, key: string, to: string | null): WvLtHistory | null {
    const list: string[] = [];
    let at = 0;
    h.list.forEach((k, i) => {
        const now = k === key ? to : k;
        if (now && list[list.length - 1] !== now) list.push(now);
        if (i === h.at) at = Math.max(0, list.length - 1);
    });
    return list.length ? { list, at } : null;
}

/** The tree as CSV, one row per edge, for a spreadsheet (UTF-8, RFC 4180
 *  quoting, a text never a formula: wvCgCsvCell). `who(key)`: a card's name, institution and tree id. */
export function wvLtCsv(layout: WvLtLayout, who: (key: string) => { name: string; inst: string; aft: string }, from: (e: WvLtEdge) => { source: string; read: string }): string {
    const gen = new Map(layout.nodes.map((n) => [n.key, n.gen]));
    const rows = [["mentor", "mentor_institution", "mentor_generation", "mentor_aft_pid", "trainee", "trainee_institution", "trainee_generation", "trainee_aft_pid",
        "relation", "years", "institution", "thesis", "source", "source_read"]];
    // Every link, the ones that share a path with another (`also`) too.
    for (const pe of layout.edges) {
        for (const e of [pe, ...(pe.also || [])]) {
            const m = who(e.mentor), t = who(e.trainee), f = from(e);
            rows.push([m.name, m.inst, String(gen.get(e.mentor)), m.aft, t.name, t.inst, String(gen.get(e.trainee)), t.aft,
                e.co ? "coadvisor" : e.type, e.years || "", e.inst || "", e.thesis || "", f.source, f.read]);
        }
    }
    return rows.map((r) => r.map(wvCgCsvCell).join(",")).join("\r\n") + "\r\n";
}
