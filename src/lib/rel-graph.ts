// Typed relations, phase 0: the GRAPH over stored relations (plan: the private
// work/typed-relations-plan-phase01-2026-12-08.md §5.3). Pure: no Zotero, no DOM
// (test/unit/rel-graph.unit.ts).
//
// An edge is one stored record in its canonical direction, its ends as end ids
// (lib/rel-store.ts wvTrEndId: "item:u:ABCD2345", "person:p…"). Both directions
// are read from it: the inverse is a view (wvTrViewAt), never a second record.
//
// Walks carry a visited set and a depth cap (8) so that a cycle written by hand
// in relations.json, or one put together by two computers later, can never hang
// a render. A new record of a hierarchical type is refused when it would close a
// cycle (wvTrWouldCycle).

import { wvTrType } from "./rel-vocab";

export interface WvTrEdge { type: string; from: string; to: string }

/** One relation as seen from one end: the key in that end's direction
 *  ("hasPart" at the book), the other end, and the edge it comes from. */
export interface WvTrView { key: string; other: string; inverse: boolean; edge: WvTrEdge }

export const WV_TR_DEPTH_CAP = 8;

/** Every relation of `end`, both directions read from the one stored edge. A
 *  symmetric type reads the same key from both ends; an edge from an end to
 *  itself is no relation and is skipped. Unknown types are skipped. */
export function wvTrViewAt(edges: readonly WvTrEdge[], end: string): WvTrView[] {
    const out: WvTrView[] = [];
    for (const e of edges) {
        if (e.from === e.to) continue;
        const t = wvTrType(e.type);
        if (!t) continue;
        if (e.from === end) out.push({ key: t.key, other: e.to, inverse: false, edge: e });
        else if (e.to === end) out.push({ key: t.symmetric ? t.key : t.inverse, other: e.from, inverse: !t.symmetric, edge: e });
    }
    return out;
}

/** The ends `end` points to with `type` (up: part -> whole), in edge order. */
function ups(edges: readonly WvTrEdge[], type: string, end: string): string[] {
    const out: string[] = [];
    for (const e of edges) if (e.type === type && e.from === end && e.to !== end && !out.includes(e.to)) out.push(e.to);
    return out;
}

/** The ends that point to `end` with `type` (down: whole -> parts), in edge order. */
function downs(edges: readonly WvTrEdge[], type: string, end: string): string[] {
    const out: string[] = [];
    for (const e of edges) if (e.type === type && e.to === end && e.from !== end && !out.includes(e.from)) out.push(e.from);
    return out;
}

/** The path up from `start` (chapter -> book -> series...), `start` excluded:
 *  the first `to` of each step in edge order, at most `cap` steps, stopping
 *  before a repeat (a cycle in the file). For the hover card's "Book › Chapter". */
export function wvTrPathUp(edges: readonly WvTrEdge[], type: string, start: string, cap: number = WV_TR_DEPTH_CAP): string[] {
    const path: string[] = [];
    const seen = new Set<string>([start]);
    let cur = start;
    for (let d = 0; d < cap; d++) {
        const next = ups(edges, type, cur).find((x) => !seen.has(x));
        if (next === undefined) break;
        path.push(next);
        seen.add(next);
        cur = next;
    }
    return path;
}

/** Every end above `start` (all branches), breadth first, with its depth (1 =
 *  a direct whole), `start` excluded; each end once; depth at most `cap`. */
export function wvTrAncestors(edges: readonly WvTrEdge[], type: string, start: string, cap: number = WV_TR_DEPTH_CAP): Array<{ id: string; depth: number }> {
    return walk(edges, type, start, cap, ups);
}

/** Every end below `start` (parts, their parts...), breadth first, with its
 *  depth, `start` excluded; each end once; depth at most `cap`. */
export function wvTrDescendants(edges: readonly WvTrEdge[], type: string, start: string, cap: number = WV_TR_DEPTH_CAP): Array<{ id: string; depth: number }> {
    return walk(edges, type, start, cap, downs);
}

function walk(edges: readonly WvTrEdge[], type: string, start: string, cap: number,
    step: (edges: readonly WvTrEdge[], type: string, end: string) => string[]): Array<{ id: string; depth: number }> {
    const out: Array<{ id: string; depth: number }> = [];
    const seen = new Set<string>([start]);
    let level = [start];
    for (let d = 1; d <= cap && level.length; d++) {
        const next: string[] = [];
        for (const x of level) {
            for (const y of step(edges, type, x)) {
                if (seen.has(y)) continue;
                seen.add(y);
                out.push({ id: y, depth: d });
                next.push(y);
            }
        }
        level = next;
    }
    return out;
}

/** Whether storing `from` -type-> `to` would close a cycle: an end related to
 *  itself, or, for a hierarchical type, `to` already reaching `from` going up
 *  (adding C partOf A when A partOf B partOf C). Not capped: the visited set
 *  ends the walk. A type that is not hierarchical never cycles (two people can
 *  be each other's colleague). */
export function wvTrWouldCycle(edges: readonly WvTrEdge[], type: string, from: string, to: string): boolean {
    if (from === to) return true;
    const t = wvTrType(type);
    if (!t || !t.hierarchical) return false;
    const seen = new Set<string>([to]);
    const stack = [to];
    while (stack.length) {
        const x = stack.pop()!;
        for (const y of ups(edges, type, x)) {
            if (y === from) return true;
            if (!seen.has(y)) { seen.add(y); stack.push(y); }
        }
    }
    return false;
}

// ---- The order of a whole's parts (Contents, plan §6.4)

/** A part as the order reads it: Zotero's fields, as strings (absent = ""). */
export interface WvTrPart { id: string; pages?: string; volume?: string; date?: string; title?: string }

const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };

/** A Roman numeral's value (i..mmmcmxcix, either case), or NaN when the text is
 *  not one written the standard way ("iiii", "vx" are not). */
export function wvTrRoman(s: string): number {
    const t = String(s || "").trim().toLowerCase();
    if (!t || !/^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/.test(t)) return NaN;
    let n = 0;
    for (let i = 0; i < t.length; i++) {
        const v = ROMAN[t[i]], w = i + 1 < t.length ? ROMAN[t[i + 1]] : 0;
        n += v < w ? -v : v;
    }
    return n;
}

/** The first page of a `pages` value, as an order key: front matter in Roman
 *  numerals ("xii-xx") before the body (`roman: true` sorts first), the body by
 *  the first run of digits ("123-145" -> 123, "e123" -> 123, "S12" -> 12). A
 *  page of an appendix ("C-1", "C-3–C-15") carries its letter: after the body.
 *  Null when there is no page to read. */
export function wvTrFirstPage(pages: string | undefined): { roman: boolean; n: number; appendix?: string } | null {
    // One letter and a hyphen. Not I, V, X: "x-12" is front matter up to page 12, "V-3–V-9" pages of volume V.
    const app = /^([a-hj-uwyz])[-‐‑](\d+)(?:\s*[-‐‑‒–—]+\s*\1[-‐‑]\d+)?\s*(?:[,;]|$)/i.exec(String(pages || "").trim());
    if (app) return { roman: false, n: Number(app[2]), appendix: app[1].toUpperCase() };
    // "II-1013–II-1016": the volume's numeral printed with each page.
    const vol = /^([ivxlcdm]+)[-‐‑](\d+)\s*[-‐‑‒–—]+\s*\1[-‐‑]\d+$/i.exec(String(pages || "").trim());
    if (vol) return { roman: false, n: Number(vol[2]) };
    const first = String(pages || "").trim().split(/\s*[-‐‑‒–—,;]\s*/)[0] || "";
    if (!first) return null;
    const r = wvTrRoman(first);
    if (!isNaN(r)) return { roman: true, n: r };
    const m = /\d+/.exec(first);
    return m ? { roman: false, n: Number(m[0]) } : null;
}

/** A volume as a number ("2", "II", "Vol. II", "vol. 3" -> 3), or NaN. */
export function wvTrVolumeNumber(v: string | undefined): number {
    const s = String(v || "").trim().replace(/^(?:vol(?:ume)?|v|tome|t|band|bd)(?:\.\s*|\s+)(?=[ivxlcdm]+$)/i, "");
    if (!s) return NaN;
    const r = wvTrRoman(s);
    if (!isNaN(r)) return r;
    const m = /\d+/.exec(s);
    return m ? Number(m[0]) : NaN;
}

/** A date's sortable start ("2019-05-00 2019 May" Zotero's multi date, "2019-05",
 *  "2019"): "YYYY[-MM[-DD]]" with a zero month or day dropped, or "". */
function dateKey(d: string | undefined): string {
    const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(String(d || "").trim());
    if (!m) return "";
    let k = m[1];
    if (m[2] && m[2] !== "00") {
        k += "-" + m[2];
        if (m[3] && m[3] !== "00") k += "-" + m[3];
    }
    return k;
}

/** Order a whole's parts (MJT 2026-12-08, "Can you make the sorting of book
 *  chapters?": volume, first page, date, title, id): by volume first (numeric;
 *  parts without one after those with one) -- a volume's pages start again at
 *  1, so page alone put volume 2's first chapter among volume 1's -- then by
 *  first page (Roman front matter first, then the body, then the appendices "A-1"; without a page after
 *  with), then date (without after with), then title through `collate` (the UI
 *  locale's collation, passed in), then id, so the order is total and the same
 *  on every run. Returns a new array. */
export function wvTrOrderParts<T extends WvTrPart>(parts: readonly T[], collate?: (a: string, b: string) => number): T[] {
    const col = collate || ((a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0));
    const keyed = parts.map((p) => ({ p, page: wvTrFirstPage(p.pages), vol: wvTrVolumeNumber(p.volume), date: dateKey(p.date) }));
    keyed.sort((a, b) => {
        const av = !isNaN(a.vol), bv = !isNaN(b.vol);
        if (av !== bv) return av ? -1 : 1;
        if (av && bv && a.vol !== b.vol) return a.vol - b.vol;
        if (a.page && !b.page) return -1;
        if (!a.page && b.page) return 1;
        if (a.page && b.page) {
            if (a.page.roman !== b.page.roman) return a.page.roman ? -1 : 1;
            const al = a.page.appendix || "", bl = b.page.appendix || "";
            if (al !== bl) return al < bl ? -1 : 1;   // the body ("") first, then the appendices by letter
            if (a.page.n !== b.page.n) return a.page.n - b.page.n;
        }
        if (!!a.date !== !!b.date) return a.date ? -1 : 1;
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        const t = col(String(a.p.title || ""), String(b.p.title || ""));
        if (t) return t;
        return a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0;
    });
    return keyed.map((k) => k.p);
}
