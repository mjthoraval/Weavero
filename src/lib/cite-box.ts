// A citation's box found on its page (branch citeprev, plan row AD; MJT 2026-12-02 ~22:03,
// "When clicking the link from the Cited on pp feature, the highlighted text is off").
// Pure: no Zotero, no DOM (test/unit/cite-box.unit.ts).
//
// WHY: the box Zotero's structure data STORES for a citing run (its text map: a line box and
// each character's gap and width, lib/ref-cites.ts runBoxes, the same reading as Zotero's
// decode.js) can be off along its line. Josserand 2016 p. 775, "Josserand & Thoroddsen 2016":
// stored x 202.0-333.2, the PDF's word starts at 210.7 -- 8.7 pt to the left, as if each space
// dropped before a blue year (4.4 pt each) shifted the rest of the line (measured with
// <tmp>/wv-scripts/citebox-truth.py, 2026-12-02). Zotero's own citation overlays come from
// the same text map (reader pdf-position-mapper.ts _getRunData), so they are off the same way:
// the page's characters (Zotero's page data, pdf.js's text) are what is drawn. The stored box
// stays the line to look on and the fallback.
//
// Everything is in PDF space (points, y up), as the stored boxes and Zotero's `chars` are.

/** A character as Zotero's page data gives it: its text and its box (`inlineRect`, the
 *  line's height, as Zotero's selection draws it; else `rect`). */
export interface WvCbChar {
    c?: string;
    rect?: ArrayLike<number>;
    inlineRect?: ArrayLike<number>;
}

/** A gap between two characters of a line wider than this (x the line's height) is not a word
 *  space but a column's gutter (a justified line's widest spaces stay under it). */
const GAP_K = 0.9;

/** One character, one or more units of comparison: NFKC (a ligature "ﬁ" is "fi"), every
 *  dash one "-", every quote one, old-style figures of a private font as digits (lib/ref-list.ts
 *  reads them so), no space. */
export function wvCbNorm(s: string): string {
    return String(s || "").replace(/[\uf730-\uf739\uf761-\uf77a]/g, (c) => {
        const k = c.charCodeAt(0);
        return String.fromCharCode(k >= 0xf761 ? k - 0xf761 + 97 : k - 0xf730 + 48);
    }).normalize("NFKC")
        .replace(/[‐‑‒–—―−﹣－]/g, "-")
        .replace(/[‘’‚‛′`´]/g, "'")
        .replace(/[“”„‟″]/g, "\"")
        .replace(/\s+/g, "");
}

type Box = number[];
const ovY = (a: Box, b: Box) => Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
const hY = (r: Box) => r[3] - r[1];

interface Unit { s: string; box: Box; line: number; end: boolean }

/** The units of the line `s` lies on, left to right: the runs of text of that line (cut at
 *  gaps wider than a word space, GAP_K) that the stored box overlaps -- its column's part of
 *  the line, never the next column's, which would come between a citation's two lines. */
function lineUnits(s: Box, chars: ArrayLike<WvCbChar>, line: number): Unit[] {
    const got: Array<{ s: string; box: Box }> = [];
    const n = Number(chars.length) || 0;
    let was = -2;
    for (let i = 0; i < n; i++) {
        const ch = chars[i];
        const r = ch && (ch.inlineRect || ch.rect);
        if (!r || typeof ch.c !== "string") continue;
        const box = [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])].map(Number);
        if (!box.every(Number.isFinite)) continue;
        if (ovY(box, s) < 0.5 * Math.min(hY(box), hY(s))) continue;
        const u = wvCbNorm(ch.c);
        // An accent that is a character of its own is its letter's.
        if (u && was === i - 1 && /^\p{M}+$/u.test(u)) got[got.length - 1].s = (got[got.length - 1].s + u).normalize("NFKC");
        else if (u) got.push({ s: u, box });
        else continue;
        was = i;
    }
    got.sort((a, b) => a.box[0] - b.box[0]);
    const runs: Array<typeof got> = [];
    for (const g of got) {
        const run = runs[runs.length - 1];
        const last = run && run[run.length - 1];
        if (last && g.box[0] - last.box[2] <= GAP_K * hY(s)) run.push(g);
        else runs.push([g]);
    }
    const kept = runs.filter((run) => Math.min(run[run.length - 1].box[2], s[2]) - Math.max(run[0].box[0], s[0]) > 0).flat();
    return kept.map((g, k) => ({ ...g, line, end: k === kept.length - 1 }));
}

/** Where `want` (normalised) is spelled by `units` from `at`: the units it takes, or null. A
 *  hyphen at a line's end that `want` does not hold is skipped ("Thor-" / "oddsen"). */
function spell(units: Unit[], at: number, want: string): Unit[] | null {
    const used: Unit[] = [];
    let j = 0;
    for (let i = at; j < want.length; i++) {
        const u = units[i];
        if (!u) return null;
        if (want.startsWith(u.s, j)) { used.push(u); j += u.s.length; continue; }
        // Marked with its word, as printed.
        if (u.s === "-" && u.end && i > at) { used.push(u); continue; }
        // A unit holding more than is left (a ligature at the citation's end).
        if (u.s.startsWith(want.slice(j))) { used.push(u); j = want.length; continue; }
        return null;
    }
    return used;
}

/** The boxes of the citation `text` on its page, one per line, from the page's characters:
 *  `stored` are the boxes Zotero's structure data holds for it on that page, [x1, y1, x2, y2]
 *  each, in reading order -- the lines to look on. Of the places on those lines that spell the
 *  citation, the one nearest the stored start. Null when none does (the stored boxes stay). */
export function wvCiteBoxes(text: string, stored: ArrayLike<ArrayLike<number>>, chars: ArrayLike<WvCbChar> | null | undefined): Box[] | null {
    const want = wvCbNorm(text);
    const lines: Box[] = [];
    for (let i = 0; i < (Number(stored && stored.length) || 0); i++) {
        const r = stored[i];
        const b = [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])].map(Number);
        if (b.every(Number.isFinite) && hY(b) > 0) lines.push(b);
    }
    if (!want || !lines.length || !chars || !(Number(chars.length) > 0)) return null;
    // Lines on the same height are one (two stored boxes of one line).
    const rows: Box[] = [];
    for (const b of lines) {
        const at = rows.findIndex((r) => ovY(r, b) >= 0.5 * Math.min(hY(r), hY(b)));
        if (at < 0) rows.push(b.slice());
        else rows[at] = [Math.min(rows[at][0], b[0]), Math.min(rows[at][1], b[1]), Math.max(rows[at][2], b[2]), Math.max(rows[at][3], b[3])];
    }
    const units: Unit[] = [];
    rows.forEach((r, k) => units.push(...lineUnits(r, chars, k)));
    if (!units.length) return null;
    const x0 = lines[0][0];
    let best: Unit[] | null = null, bestD = Infinity;
    for (let i = 0; i < units.length; i++) {
        if (units[i].line !== 0) break;
        if (!want.startsWith(units[i].s) && !units[i].s.startsWith(want)) continue;
        const used = spell(units, i, want);
        if (!used) continue;
        const d = Math.abs(used[0].box[0] - x0);
        if (d < bestD) { best = used; bestD = d; }
    }
    if (!best) return null;
    // One box per line, in reading order.
    const byLine = new Map<number, Box>();
    for (const u of best) {
        const b = byLine.get(u.line);
        if (!b) byLine.set(u.line, u.box.slice());
        else byLine.set(u.line, [Math.min(b[0], u.box[0]), Math.min(b[1], u.box[1]), Math.max(b[2], u.box[2]), Math.max(b[3], u.box[3])]);
    }
    return Array.from(byLine.keys()).sort((a, b) => a - b).map((k) => byLine.get(k)!);
}

/** The same for a place's boxes as lib/ref-cites.ts keeps them, [page, x1, y1, x2, y2]:
 *  each page's boxes found on that page (`charsOf(page)`, null when its text is not known),
 *  the stored ones kept for a page where the citation is not found. */
export function wvCiteRects(text: string, rects: number[][], charsOf: (page: number) => ArrayLike<WvCbChar> | null | undefined): number[][] {
    const pages: number[] = [];
    for (const r of rects) if (pages.indexOf(r[0]) < 0) pages.push(r[0]);
    // A citation across two pages: the text of each part is not known, the stored boxes stay.
    if (pages.length !== 1) return rects;
    const p = pages[0];
    let chars: ArrayLike<WvCbChar> | null | undefined = null;
    try { chars = charsOf(p); } catch (e) { chars = null; }
    const found = wvCiteBoxes(text, rects.map((r) => r.slice(1)), chars);
    return found ? found.map((b) => [p, b[0], b[1], b[2], b[3]]) : rects;
}
