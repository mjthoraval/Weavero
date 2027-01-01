// A page's characters as one text, and the way back: which characters a box holds, which boxes a stretch of text has
// (moved whole out of cite-find.ts, citefind367, 2026-12-30). Pure: no Zotero, no DOM.

import type { WvCfChar } from "./cite-find";
import { wvRect4 } from "./ref-dest";

const ITALIC_FONT = /italic|oblique|CMTI|CMMI|CMSL|-It\b|Ital/i;

interface Ch {
    c: string;
    r: number[];
    fn: string;
    fs: number;
    line: number;
    /** Its index in the page's `chars`. */
    i: number;
}

export interface Stream {
    text: string;
    /** Per text character: "u" raised, "d" lowered, "i" italic, "p" plain (ref-cites' marks). */
    marks: string;
    /** Per text character: its Ch, -1 for a space the flags make. */
    pos: number[];
    chs: Ch[];
    /** Text positions that start a line, as a set and in order. */
    lineStart: Set<number>;
    starts: number[];
}

export function centre(r: number[]): number[] {
    return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
}

export function inBox(p: number[], q: number[], pad: number): boolean {
    return p[0] >= q[0] - pad && p[0] <= q[2] + pad && p[1] >= q[1] - pad && p[1] <= q[3] + pad;
}

/** A name's last accent set after the year's first digit, the space with it: "Dore2\u0301 006" (TeX-made journals;
 *  3 places in 2 of 587 papers, 2026-12-26). The accent's box, back over its letter, often reads as a line's
 *  end: spaces anywhere between. */
const YEAR_ACCENT = /(?<=\p{L}) ?([12]) ?[\u0300-\u036f] ?(\d) ?\d ?\d(?!\d)/gu;

/** Is `ch` a combining accent whose box stands on the letter at `r`? */
function accentOn(ch: WvCfChar | undefined, r: number[]): boolean {
    if (!ch || !/^[\u0300-\u036f]$/.test(String(ch.c || ""))) return false;
    const q = wvRect4(ch.rect);
    return !!q && inBox(centre(q), r, 0);
}

/** The page's characters as one text (spaces from `spaceAfter` / `lineBreakAfter`): the body's; `all`: every one;
 *  "aside": only the text beside the body (`flowClass` auxiliary). */
export function stream(chars: ArrayLike<WvCfChar>, skip?: (r: number[]) => boolean, all: boolean | "aside" = false): Stream {
    let text = "", marks = "";
    const pos: number[] = [], chs: Ch[] = [];
    const lineStart = new Set<number>();
    const starts: number[] = [];
    let line = 0, fresh = true;
    const space = () => {
        if (text && !text.endsWith(" ")) { text += " "; marks += "p"; pos.push(-1); }
    };
    const n = Number(chars && chars.length) || 0;
    for (let i = 0; i < n; i++) {
        const ch = chars[i];
        if (!ch) continue;
        const r = wvRect4(ch.rect);
        // An accent drawn after its letter, its box back on it: no line ends between the two.
        const own = !!r && accentOn(chars[i + 1], r);
        const lb = !!ch.lineBreakAfter && !own;
        const fc = String(ch.flowClass || "");
        const c = String(ch.c || "");
        if (!r || !c || (all === "aside" ? fc !== "auxiliary" : !all && (fc === "excluded" || fc === "auxiliary")) || (skip && skip(r))) {
            if (ch.spaceAfter || lb) space();
            if (lb) { line++; fresh = true; }
            continue;
        }
        if (fresh) { lineStart.add(text.length); starts.push(text.length); fresh = false; }
        const fn = String(ch.fontName || "");
        const k = chs.push({ c, r, fn, fs: Number(ch.fontSize) || r[3] - r[1], line, i }) - 1;
        // A line-end hyphen pdf.js marks ignorable joins its word: a soft hyphen in the text.
        const hyph = !!ch.ignorable && lb;
        const cc = hyph ? "­" : c;
        const mark = ch.sup ? "u" : ch.sub ? "d" : ITALIC_FONT.test(fn) ? "i" : "p";
        text += cc;
        marks += mark.repeat(cc.length);
        for (let u = 0; u < cc.length; u++) pos.push(k);
        if (hyph) { line++; fresh = true; continue; }
        if ((ch.spaceAfter && !own) || lb) { text += " "; marks += "p"; pos.push(-1); }
        if (lb) { line++; fresh = true; }
    }
    // The accent, the spaces, the year: nothing else moves, and each goes with its character.
    for (const m of text.matchAll(YEAR_ACCENT)) {
        if (m[1] === "1" ? m[2] < "5" : m[2] !== "0") continue;
        const a = m.index!, b = a + m[0].length;
        const rank = (c: string) => (c === " " ? 1 : /\d/.test(c) ? 2 : 0);
        const order = Array.from(m[0], (_c, k) => k).sort((x, y) => rank(m[0][x]) - rank(m[0][y]) || x - y);
        const turn = (s: string) => s.slice(0, a) + order.map((k) => s[a + k]).join("") + s.slice(b);
        text = turn(text);
        marks = turn(marks);
        pos.splice(a, b - a, ...order.map((k) => pos[a + k]));
        // The accent stands on its letter's line, the year may start the next one.
        const accent = chs[pos[a]], letter = chs[pos[a - 1]];
        if (accent && letter) accent.line = letter.line;
    }
    return { text, marks, pos, chs, lineStart, starts };
}

/** The line holding text position `t`: [its start, the next line's start). */
export function lineOf(st: Stream, t: number): [number, number] {
    let lo = 0, hi = st.starts.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (st.starts[m] <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    if (k < 0) return [0, st.starts.length ? st.starts[0] : st.text.length];
    return [st.starts[k], k + 1 < st.starts.length ? st.starts[k + 1] : st.text.length];
}

/** Does the line starting at `s` go on from the line above it: a body line wrapped before
 *  "Figure 3. The drop then..." (its line above ends inside a sentence -- a small letter, a
 *  comma -- and is as wide, close above it, over the same column)? Not a caption then, but a
 *  reference at a line's start (review 2026-12-04: a fake caption made the real one's number
 *  ambiguous, or the only target). `han`: a line starting with a Chinese word. */
export function wrapped(st: Stream, s: number, han = false): boolean {
    const k = st.starts.indexOf(s);
    if (k <= 0) return false;
    const p = st.starts[k - 1];
    const above = st.text.slice(p, s).trimEnd();
    if (!(han ? /[\p{Script=Han},，、;；(（]$/u : /[\p{Ll},;]$/u).test(above)) return false;
    const e = k + 1 < st.starts.length ? st.starts[k + 1] : st.text.length;
    const ra = rectsOf(st, p, s), rb = rectsOf(st, s, e);
    if (ra.length !== 1 || !rb.length) return false;
    const a = ra[0], b = rb[0];
    const wa = a[2] - a[0], wb = b[2] - b[0];
    const fs = Math.max(1, b[3] - b[1]);
    const overlap = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    return a[1] - b[3] < 1.2 * fs && a[1] > b[1] && overlap > 0.5 * Math.min(wa, wb) && wa >= 0.6 * wb;
}

/** [a, b) without its spaces at either end. */
export function trim(st: Stream, a: number, b: number): number[] {
    while (a < b && /\s/.test(st.text[a])) a++;
    while (b > a && /\s/.test(st.text[b - 1])) b--;
    return [a, b];
}

/** The area of [a, b): one rect per line, in reading order. */
export function rectsOf(st: Stream, a: number, b: number): number[][] {
    const lines = new Map<number, number[]>();
    for (let t = a; t < b; t++) {
        const k = st.pos[t];
        if (k < 0) continue;
        const ch = st.chs[k];
        if (!/\S/.test(ch.c)) continue;
        const u = lines.get(ch.line);
        lines.set(ch.line, u ? [Math.min(u[0], ch.r[0]), Math.min(u[1], ch.r[1]), Math.max(u[2], ch.r[2]), Math.max(u[3], ch.r[3])] : ch.r.slice());
    }
    return Array.from(lines.values());
}

export function textOf(st: Stream, a: number, b: number): string {
    return st.text.slice(a, b).replace(/­/g, "-");
}

export function charIndexOf(st: Stream, a: number, b: number): number {
    for (let t = a; t < b; t++) if (st.pos[t] >= 0) return st.chs[st.pos[t]].i;
    return -1;
}

/** Each character's middle, and the box about the middles of each line of the text, [a, b) its positions. */
interface Middles { x: Float64Array; y: Float64Array; lines: Array<{ a: number; b: number; x0: number; y0: number; x1: number; y1: number }> }
const middlesOf: WeakMap<Stream, Middles> = new WeakMap();
/** Made at a stream's first question and kept with it: nothing changes a stream once it is made. */
function middles(st: Stream): Middles {
    const had = middlesOf.get(st);
    if (had) return had;
    const n = st.chs.length, m: Middles = { x: new Float64Array(n), y: new Float64Array(n), lines: [] };
    st.chs.forEach((ch, k) => { [m.x[k], m.y[k]] = centre(ch.r); });
    let own: Middles["lines"][number] | null = null, line = -1;
    for (let t = 0; t < st.pos.length; t++) {
        const k = st.pos[t];
        if (k < 0) continue;
        const x = m.x[k], y = m.y[k];
        if (!own || st.chs[k].line !== line) { m.lines.push(own = { a: t, b: t + 1, x0: x, y0: y, x1: x, y1: y }); line = st.chs[k].line; continue; }
        own.b = t + 1;
        if (x < own.x0) own.x0 = x;
        if (x > own.x1) own.x1 = x;
        if (y < own.y0) own.y0 = y;
        if (y > own.y1) own.y1 = y;
    }
    middlesOf.set(st, m);
    return m;
}

/** Text positions whose character's middle lies in one of `rects`, in order. Only the lines a box touches are gone through: every link of
 *  a page asks, several times, and each question read the whole page (part of 387 ms after a tab switch, 2026-12-30). */
export function under(st: Stream, rects: number[][]): number[] {
    const out: number[] = [];
    if (!rects.length) return out;
    const { x, y, lines } = middles(st);
    for (const l of lines) {
        const near = rects.filter((q) => l.x1 >= q[0] - 0.5 && l.x0 <= q[2] + 0.5 && l.y1 >= q[1] - 0.5 && l.y0 <= q[3] + 0.5);
        if (!near.length) continue;
        for (let t = l.a; t < l.b; t++) {
            const k = st.pos[t];
            if (k >= 0 && near.some((q) => inBox([x[k], y[k]], q, 0.5))) out.push(t);
        }
    }
    return out;
}

/** Two areas cross: more than a point across, half the lower one's height. Neighbours on a
 *  line touch by a fraction of a point (kerning); they do not cross. */
export function crosses(a: number[], b: number[]): boolean {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    return w > 1 && h > 0.5 * Math.min(a[3] - a[1], b[3] - b[1]);
}

export function rects4(rs: ArrayLike<ArrayLike<number>> | null | undefined): number[][] {
    const out: number[][] = [];
    const n = rs ? Number(rs.length) || 0 : 0;
    for (let i = 0; i < n; i++) { const r = wvRect4(rs![i]); if (r) out.push(r); }
    return out;
}
