// The words of a drawn page in another colour, where the reader cannot colour letters itself (Zotero 10; a scan, some fonts on Zotero 11:
// branch z10ink369, 2026-12-30).
//
// A box over the words, blended with the page, was not enough: letters the PDF prints in blue came out violet under it, those on Zotero's
// Dark page stood on a box a little off the page's colour, and on its Sepia page they were under 4.5:1. Here the pixels of each word are read
// from the picture of the page, how much letter each holds is worked out, and the finished pixel, paper and colour mixed, is laid over it.
// Nothing is laid where there is no letter: the paper stays the page's own.
//
// - NOT SURE, THE WORD STAYS AS IT IS: a paper that is not even around it, a picture behind, letters the author coloured (a link's blue is
//   replaced), a colour that cannot be read on that paper; a picture that cannot be read.
// - One rule for the page (modules/outline-marks.ts) and the previews of links (modules/preview-live.ts).
import { wvHtmlEl } from "./dom";
import { wvCloneFor } from "./xray";

type Rgb = [number, number, number];

/** Under this the letters are hard to read (WCAG AA). */
const CONTRAST = 4.5;
/** Letters less than this from their paper (of 255) are no letters; on a paper of one colour, which has no grain, less than the second. */
const FAINT = 40, FAINT_EVEN = 24;
/** A pixel this near to the paper (of 255) is paper: a scan's grain, a picture's noise. */
const GRAIN = 14;
/** On a paper of one colour, what differs by more is a letter's edge: the screen's smoothing leaves it a faint colour of its own. */
const EVEN = 2;
/** Ink that comes in over the top or the bottom of the box, from beyond it, and ends within this part of its height is the next line's: it
 *  keeps its colour. What only reaches the edge (the dot of an i, an accent, a comma in a tight box) is the word's, and so is what goes a
 *  little over it: fewer rows beyond the box than in it (an accent drawn one pixel higher on another computer stayed black, 2026-12-31). */
const NEXT = 0.35;
/** The least of a word's box that is paper, and of its left, middle and right third. */
const PAPER = 0.35, THIRD = 0.2;
/** No stroke of a letter holds a square this large, of the word's height; a picture, a dark band do. */
const BLOCK = 0.35;
/** Letters with more than this between their strongest and their weakest channel have a colour: judged on all the ink of the word; the least of
 *  it where the strongest pixels do not seem to have one (more than the third), where they do. Measured in Zotero 10, 7 and 10 points, with
 *  coloured fringes and without: black 0 to 39 (37 is its own on the Sepia page), dark green from 59, dark brown 66, dark red 80. */
const COLOURED = 55, DOUBT = 40, SEEMS = 70;
/** Ink weaker than this part of the strongest does not count for the colour: an edge of the panel behind. */
const WEAK = 0.25;

const rgbOf = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const lum = (c: Rgb): number => {
    const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG's contrast of two colours. */
export function wvInkContrast(a: Rgb, b: Rgb): number {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}
/** Is it the author's colour, which stays? A link's blue does not, nor the violet the reader makes of it on a dark page. */
function authors(c: Rgb, over: number): boolean {
    const [r, g, b] = c, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    return hi - lo > over && !(b === hi && r - g < 0.75 * (hi - lo));
}

/** Of a box `w` by `h`, whose pixel in the row `r` and the column `c` is ink or not (`beyond`: how many rows are there over it, -1 and up, and
 *  under it, `h` and down): `next`, 1 for the ink of the lines above and below, on tight lines; `over`, [row, column] of the word's own ink
 *  beyond the box, where it ends within the rows that are there: what goes on past them may be another line's that touches it. */
function nextLine(w: number, h: number, ink: (r: number, c: number) => boolean, beyond: readonly number[]): { next: Uint8Array; over: Array<[number, number]> } {
    const seen = new Uint8Array(w * h), out = new Uint8Array(w * h), over: Array<[number, number]> = [];
    for (const edge of [0, h - 1]) for (let c = 0; c < w; c++) {
        const start = edge * w + c;
        if (seen[start] || !ink(edge, c)) continue;
        const piece = [start];
        let top = edge, end = edge, on = false;
        seen[start] = 1;
        for (let k = 0; k < piece.length; k++) {
            const n = piece[k], r = Math.floor(n / w), q = n % w;
            top = Math.min(top, r); end = Math.max(end, r);
            if (r === edge && !on) for (let b = Math.max(0, q - 1); b <= Math.min(w - 1, q + 1); b++) if (ink(edge ? h : -1, b)) on = true;
            for (let a = Math.max(0, r - 1); a <= Math.min(h - 1, r + 1); a++) for (let b = Math.max(0, q - 1); b <= Math.min(w - 1, q + 1); b++) {
                const m = a * w + b;
                if (!seen[m] && ink(a, b)) { seen[m] = 1; piece.push(m); }
            }
        }
        if (!on) continue;
        // How many rows it goes on beyond the box; as far as can be seen: from the next line.
        const own: Array<[number, number]> = [];
        let past = 0, row = new Set(piece.filter((n) => Math.floor(n / w) === edge).map((n) => n % w));
        for (const there = beyond[edge ? 1 : 0]; past < there; past++) {
            const r = edge ? h + past : -1 - past, more = new Set<number>();
            for (const q of row) for (let b = Math.max(0, q - 1); b <= Math.min(w - 1, q + 1); b++) if (ink(r, b)) more.add(b);
            for (const b of more) for (const m of [b - 1, b + 1]) if (m >= 0 && m < w && ink(r, m)) more.add(m);   // along the row
            if (!more.size) break;
            for (const b of more) own.push([r, b]);
            row = more;
        }
        if (end - top + 1 <= NEXT * h && past >= Math.min(end - top + 1, beyond[edge ? 1 : 0])) for (const n of piece) out[n] = 1;
        else if (past < beyond[edge ? 1 : 0]) over.push(...own);
    }
    return { next: out, over };
}

/** `c` under the tint Zotero 11 lays over a link whose letters it could not colour (reader page.js _pushOverlays: #76c6ff, "lighten" at .4 on a
 *  dark page, "multiply" at .1 on a light one). */
export function wvInkTinted(c: readonly number[], dark: boolean): Rgb {
    const tint = [118, 198, 255];
    return c.map((v, i) => (dark ? 0.6 * v + 0.4 * Math.max(v, tint[i]) : v * (0.9 + 0.1 * tint[i] / 255))) as Rgb;
}

/** The part [x, y, w, h] of the RGBA picture `px`, `W` wide, becomes what is to be laid over it for its letters to be `ink` ("#rrggbb"):
 *  finished pixels where there is letter, transparent ones elsewhere. The first of `inks` that can be read on the word's own paper is taken:
 *  a picture keeps its light paper on a dark page. `seen`: a colour as what lies over the page shows it. `beyond`: how many rows
 *  `px` holds above the box, and below; they are the word's too: what of it goes over the box (the tip of an accent, 2027-01-01) gets its
 *  colour, the rest of them is blank. `beside`: the paper right beside a letter is laid too, as it is: a picture that is shown a little
 *  larger or smaller mixes each pixel with the next, and the page's dark letter would come through there. False: the word is to stay as it
 *  is (the part is then blank). */
export function wvLetterInk(px: Uint8ClampedArray, W: number, [x, y, w, h]: readonly number[], inks: readonly string[], seen: (c: Rgb) => Rgb = (c) => c, beyond: readonly number[] = [0, 0], beside = false): boolean {
    const each = (f: (i: number, col: number, n: number) => void) => { for (let r = y, n = 0; r < y + h; r++) for (let c = 0; c < w; c++) f((r * W + x + c) * 4, c, n++); };
    const outside = (f: (i: number, r: number, c: number) => void) => { for (let r = -beyond[0]; r < h + beyond[1]; r++) if (r < 0 || r >= h) for (let c = 0; c < w; c++) f(((y + r) * W + x + c) * 4, r, c); };
    const no = (): false => { each((i) => { px[i + 3] = 0; }); outside((i) => { px[i + 3] = 0; }); return false; };
    // The paper: the commonest colour; where none is common enough, with a scan's grain taken together.
    const one = new Map<number, number>();
    each((i) => { const k = (px[i] << 16) + (px[i + 1] << 8) + px[i + 2]; one.set(k, (one.get(k) || 0) + 1); });
    let top = 0, times = 0;
    for (const [k, n] of one) if (n > times) { top = k; times = n; }
    const even = times >= PAPER * w * h, count = new Map<number, number[]>();
    if (even) count.set(0, [1, top >> 16, (top >> 8) & 255, top & 255]);
    else each((i) => {
        const k = (px[i] >> 4) * 256 + (px[i + 1] >> 4) * 16 + (px[i + 2] >> 4), c = count.get(k);
        if (c) { c[0]++; c[1] += px[i]; c[2] += px[i + 1]; c[3] += px[i + 2]; }
        else count.set(k, [1, px[i], px[i + 1], px[i + 2]]);
    });
    let most = [0, 0, 0, 0];
    for (const c of count.values()) if (c[0] > most[0]) most = c;
    if (!most[0]) return no();
    const p = [most[1], most[2], most[3]].map((v) => v / most[0]) as Rgb, far = (i: number) => Math.max(Math.abs(px[i] - p[0]), Math.abs(px[i + 1] - p[1]), Math.abs(px[i + 2] - p[2]));
    const thirds = [0, 0, 0], of = [0, 0, 0];
    let deep = 0;
    each((i, c) => { const d = far(i), t = Math.min(2, Math.floor(3 * c / w)); of[t]++; if (d <= GRAIN) thirds[t]++; if (d > deep) deep = d; });
    if (deep < (even ? FAINT_EVEN : FAINT) || thirds[0] + thirds[1] + thirds[2] < PAPER * w * h || thirds.some((n, i) => n < THIRD * of[i])) return no();
    const side = new Uint16Array(w + 1), thick = Math.max(5, BLOCK * h);
    for (let r = y, block = false; r < y + h; r++) {
        for (let c = 1, before = 0; c <= w; c++) {
            const up = side[c];
            side[c] = far((r * W + x + c - 1) * 4) > deep / 2 ? 1 + Math.min(up, side[c - 1], before) : 0;
            before = up;
            if (side[c] > thick) block = true;
        }
        if (block) return no();
    }
    // The letters' own colour: what is farthest from the paper. And that of all their ink: a screen that smooths small letters with coloured
    // fringes makes the strongest pixels of black ones brown (102, 58, 31 on a pale blue panel, 2026-12-31), those of dark green ones grey; over
    // the whole word the fringes make up for each other. Where most of the ink does (letters of several colours), nothing is learned from it.
    const sum = [0, 0, 0, 0], ink = [0, 0, 0, 0];
    each((i) => {
        const f = far(i);
        if (f >= 0.85 * deep) { sum[0]++; sum[1] += px[i]; sum[2] += px[i + 1]; sum[3] += px[i + 2]; }
        if (f > WEAK * deep) { ink[0] += f; for (let k = 0; k < 3; k++) ink[k + 1] += px[i + k] - p[k]; }
    });
    const strong = [sum[1], sum[2], sum[3]].map((v) => v / sum[0]) as Rgb, lead = Math.max(...ink.slice(1).map(Math.abs)), seems = authors(strong, SEEMS);
    const whole = lead > ink[0] / 3 ? p.map((v, k) => v + ink[k + 1] / lead * deep) as Rgb : strong, own = seems ? whole : strong;
    const to = inks.map(rgbOf).find((c) => wvInkContrast(c, p) >= CONTRAST && wvInkContrast(seen(c), seen(p)) >= CONTRAST), least = even ? EVEN : GRAIN;
    if (authors(whole, seems ? DOUBT : COLOURED) || !to) return no();
    const d = own.map((v, k) => v - p[k]), long = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    const { next, over } = nextLine(w, h, (r, c) => r >= -beyond[0] && r < h + beyond[1] && far(((y + r) * W + x + c) * 4) > least, beyond);
    const lay = (i: number) => {
        const t = Math.min(1, Math.max(0, ((px[i] - p[0]) * d[0] + (px[i + 1] - p[1]) * d[1] + (px[i + 2] - p[2]) * d[2]) / long));
        for (let k = 0; k < 3; k++) px[i + k] = Math.round(p[k] + t * (to[k] - p[k]));
        px[i + 3] = 255;
    };
    each((i, _c, n) => { if (next[n] || far(i) <= least) px[i + 3] = 0; else lay(i); });
    const its = new Set(over.map(([r, c]) => r * w + c));
    outside((i, r, c) => { if (its.has(r * w + c)) lay(i); else px[i + 3] = 0; });
    if (beside) {
        const at = (r: number, c: number) => ((y + r) * W + x + c) * 4, from = -beyond[0], to = h + beyond[1], more: number[] = [];
        for (let r = from; r < to; r++) for (let c = 0; c < w; c++) {
            if (px[at(r, c) + 3] || far(at(r, c)) > least) continue;   // a letter; the next line's, which may be laid by another word
            let near = false;
            for (let a = Math.max(from, r - 1); a <= Math.min(to - 1, r + 1) && !near; a++) for (let b = Math.max(0, c - 1); b <= Math.min(w - 1, c + 1); b++) if (px[at(a, b) + 3]) { near = true; break; }
            if (near) more.push(at(r, c) + 3);
        }
        for (const i of more) px[i] = 255;
    }
    return true;
}

/** A picture words are read from: its own size in pixels, and the place it takes in the host (left, top, width, height, of 1); `seen`: wvLetterInk's. */
export interface WvInkSource { from: CanvasImageSource; W: number; H: number; at: readonly number[]; seen?: (c: Rgb) => Rgb }
/** A word: its place in the host (left, top, right, bottom, of 1) and its colours, the one of the page's theme first; `i`: its number, kept on what is laid (data-wv-i). */
export interface WvInkWord { box: readonly number[]; inks: readonly string[]; i?: number }

/** The most one such picture may hold, in bytes (2027-01-01): a 4K screen's is about 43 MB. */
const INK_SHEET_MAX = 64 * 1024 * 1024;
/** A clear picture exactly over `pic`, one the reader places by parts of the page (its style): the same pixels in the same box, so that the
 *  screen rounds and stretches both alike. Each word as an element of its own was rounded by itself, up to a pixel from the page's letters,
 *  which then showed at its edges (2027-01-01). Null where it cannot be made, or would hold more than `max` bytes: the words are then laid
 *  one by one. */
export function wvInkSheet(pic: HTMLCanvasElement, max = INK_SHEET_MAX): HTMLCanvasElement | null {
    const { left, top, width, height } = pic.style;
    if (!left || !top || !width || !height || pic.width * pic.height * 4 > max) return null;
    const c = wvHtmlEl(pic.ownerDocument, "canvas") as HTMLCanvasElement;
    c.width = pic.width; c.height = pic.height;
    if (!c.width || !c.height || !c.getContext("2d")) return null;
    c.style.cssText = "position:absolute;display:block;margin:0;left:" + left + ";top:" + top + ";width:" + width + ";height:" + height + ";";
    return c;
}

/** Lays the letters of `words` in `host`, which stands over the picture `src`, or on `sheet` (wvInkSheet's, of that picture); all are read at
 *  once, through one small canvas. Those it laid. */
export function wvLetterInkLay(host: HTMLElement, src: WvInkSource, words: readonly WvInkWord[], sheet: HTMLCanvasElement | null = null): WvInkWord[] {
    const Cu = Components.utils, doc = host.ownerDocument, { W, H, at } = src, from = Cu.unwaiveXrays(src.from) as CanvasImageSource, parts: Array<{ x: number; y: number; w: number; h: number; top: number; up: number; down: number; inks: readonly string[]; i?: number; word: WvInkWord }> = [];
    let high = 0;
    for (const word of words) {
        const { box: b, inks, i } = word;
        const px = (v: number, i: number) => (v - at[i]) / at[i + 2] * (i ? H : W);
        const x = Math.max(0, Math.floor(px(b[0], 0))), y = Math.max(0, Math.floor(px(b[1], 1))), w = Math.min(W, Math.ceil(px(b[2], 0))) - x, h = Math.min(H, Math.ceil(px(b[3], 1))) - y;
        // With some rows above it and below, where the picture has them (wvLetterInk's `beyond`): half of what a small piece may hold in it.
        const more = Math.ceil(NEXT * h / 2) + 1, up = Math.min(y, more), down = Math.max(0, Math.min(H - y - h, more));
        if (w > 1 && h > 1) { parts.push({ x, y, w, h, top: high + up, up, down, inks, i, word }); high += up + h + down; }
    }
    if (!parts.length) return [];
    const all = wvHtmlEl(doc, "canvas") as HTMLCanvasElement;
    try {
        all.width = Math.max(...parts.map((p) => p.w));
        all.height = high;
        const g = all.getContext("2d", { willReadFrequently: true });
        if (!g) return [];
        for (const p of parts) g.drawImage(from, p.x, p.y - p.up, p.w, p.up + p.h + p.down, 0, p.top - p.up, p.w, p.up + p.h + p.down);
        // Worked on this side: a page's array is slow through its wrapper.
        const img = g.getImageData(0, 0, all.width, high), data = Cu.waiveXrays(img).data, mine = wvCloneFor(data, {}) as Uint8ClampedArray;
        const laid = parts.filter((p) => wvLetterInk(mine, all.width, [0, p.top, p.w, p.h], p.inks, src.seen, [p.up, p.down], !!sheet));
        if (!laid.length) return [];
        data.set(wvCloneFor(mine, doc.defaultView));
        g.putImageData(img, 0, 0);
        /** Is something laid in that row of `p`, of those read? */
        const any = (p: { top: number; w: number }, r: number) => { for (let c = 0, i = (p.top + r) * all.width * 4 + 3; c < p.w; c++, i += 4) if (mine[i]) return true; return false; };
        const over = sheet && sheet.getContext("2d");
        for (const p of laid) {
            // The rows beyond the box only where the word has something there.
            while (p.up && !any(p, -p.up)) p.up--;
            while (p.down && !any(p, p.h + p.down - 1)) p.down--;
            const y = p.y - p.up, h = p.up + p.h + p.down;
            if (over) { over.drawImage(all, 0, p.top - p.up, p.w, h, p.x, y, p.w, h); continue; }
            const c = wvHtmlEl(doc, "canvas") as HTMLCanvasElement;
            c.width = p.w; c.height = h;
            if (p.i !== undefined) c.setAttribute("data-wv-i", String(p.i));
            const to = c.getContext("2d");
            if (!to) continue;
            to.drawImage(all, 0, p.top - p.up, p.w, h, 0, 0, p.w, h);
            const pc = (v: number) => 100 * v + "%";
            // On the picture's own pixels.
            c.style.cssText = "position:absolute;display:block;margin:0;left:" + pc(at[0] + p.x / W * at[2]) + ";top:" + pc(at[1] + y / H * at[3]) + ";width:" + pc(p.w / W * at[2]) + ";height:" + pc(h / H * at[3]) + ";";
            host.append(c);
        }
        return laid.map((p) => p.word);
    }
    finally { all.width = 0; all.height = 0; }   // its memory, now
}
