// The geometry of the picture shown beside "Cited on p. 775" (modules/cite-preview.ts; branch
// citeprev, MJT 2026-12-02, design B): which part of the page is drawn, which boxes are tinted,
// and where the picture goes. Pure: no Zotero, no DOM (test/unit/cite-preview.unit.ts).
//
// Everything is in VIEW space: the page as the reader shows it at scale 1 (points, y down), so a
// page with a /Rotate reads as it is displayed. wvCpToView takes a PDF rect there.

/** [x1, y1, x2, y2], x1 <= x2, y1 <= y2, y down. */
export type WvCpBox = number[];

/** One character of the page's text as Zotero's pdf.js gives it, in view space. */
export interface WvCpChar {
    rect: WvCpBox;
    /** Font size (points). */
    fs: number;
    /** Text direction as seen: 0 left to right, 90 / 180 / 270 turned. */
    rot: number;
    /** Last character of its line. */
    end: boolean;
}
/** A run of text on one line, cut where a gap is too wide for a word space. */
export interface WvCpSeg {
    rect: WvCpBox;
    fs: number;
    rot: number;
}
export interface WvCpCrop {
    /** What is drawn: the column's whole width, about WV_CP_LINES lines each way. */
    crop: WvCpBox;
    /** The citations inside it, the first one first. */
    tints: WvCpBox[];
    /** The centre of the pointed citation. */
    at: [number, number];
}

/** Lines shown above and below the citation ("about 4 lines", MJT). */
export const WV_CP_LINES = 4;
/** A gap between two characters of a line wider than this (x font size) is a column's gutter or
 *  a tab, not a word space (a justified line's spaces stay under it). */
const SEG_GAP = 1.6;
/** White kept at the sides of the column, at most (points): never into the next column. */
const PAD_X = 8;

const median = (a: number[]): number => {
    const s = a.slice().sort((x, y) => x - y);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const union = (a: WvCpBox, b: WvCpBox): WvCpBox => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const w = (r: WvCpBox) => r[2] - r[0];
const h = (r: WvCpBox) => r[3] - r[1];
const cy = (r: WvCpBox) => (r[1] + r[3]) / 2;
const ovX = (a: WvCpBox, b: WvCpBox) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
const ovY = (a: WvCpBox, b: WvCpBox) => Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
/** The shared width, as a part of the narrower of the two. */
const shareX = (a: WvCpBox, b: WvCpBox) => ovX(a, b) / Math.max(0.01, Math.min(w(a), w(b)));
const sameRow = (a: WvCpBox, b: WvCpBox) => ovY(a, b) >= 0.5 * Math.min(h(a), h(b));

/** A PDF rect in view space; `t` is the page's viewport transform at scale 1 (six numbers). */
export function wvCpToView(r: ArrayLike<number>, t: ArrayLike<number>): WvCpBox {
    const px = (x: number, y: number) => t[0] * x + t[2] * y + t[4];
    const py = (x: number, y: number) => t[1] * x + t[3] * y + t[5];
    const x1 = px(r[0], r[1]), y1 = py(r[0], r[1]), x2 = px(r[2], r[3]), y2 = py(r[2], r[3]);
    return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
}

/** A character's direction as seen: Zotero's `rotation` (counter-clockwise on the PDF page) and
 *  the page's own turn together. */
export function wvCpRot(rot: number, t: ArrayLike<number>): number {
    const q = (((Math.round((rot || 0) / 90) % 4) + 4) % 4);
    const dx = [1, 0, -1, 0][q], dy = [0, 1, 0, -1][q];
    const vx = t[0] * dx + t[2] * dy, vy = t[1] * dx + t[3] * dy;
    if (Math.abs(vx) >= Math.abs(vy)) return vx >= 0 ? 0 : 180;
    return vy >= 0 ? 90 : 270;
}

/** The page's text as segments: each line, cut at its wide gaps (SEG_GAP). */
export function wvCpSegs(chars: WvCpChar[]): WvCpSeg[] {
    const out: WvCpSeg[] = [];
    let cur: WvCpSeg | null = null;
    let last: WvCpChar | null = null;
    for (const c of chars) {
        const gap = cur && last && cur.rot === c.rot && (c.rot === 0 || c.rot === 180)
            ? Math.max(c.rect[0] - last.rect[2], last.rect[0] - c.rect[2]) : 0;
        if (cur && (c.rot !== cur.rot || gap > SEG_GAP * Math.max(c.fs, cur.fs, 1))) { out.push(cur); cur = null; }
        if (cur) {
            cur.rect = union(cur.rect, c.rect);
            cur.fs = Math.max(cur.fs, c.fs);
        }
        else cur = { rect: c.rect.slice(), fs: c.fs, rot: c.rot };
        last = c;
        if (c.end) { out.push(cur); cur = null; last = null; }
    }
    if (cur) out.push(cur);
    return out;
}

/** Segments side by side on one line joined: the rows of a column, top down. */
function rowsOf(segs: WvCpSeg[]): WvCpBox[] {
    const rows: WvCpBox[] = [];
    for (const s of segs.slice().sort((a, b) => cy(a.rect) - cy(b.rect))) {
        const at = rows.findIndex((r) => sameRow(r, s.rect));
        if (at < 0) rows.push(s.rect.slice());
        else rows[at] = union(rows[at], s.rect);
    }
    return rows.sort((a, b) => cy(a) - cy(b));
}

/** The rows of text touching `s` above and below without a gap (a paragraph, as far as `max`
 *  rows each way), `s`'s own row among them. Lines of another column never join: they share no
 *  width with `s`. */
function blockOf(segs: WvCpSeg[], s: WvCpSeg, max: number): WvCpBox[] {
    const near = rowsOf(segs.filter((x) => shareX(x.rect, s.rect) >= 0.3));
    const own = near.findIndex((r) => sameRow(r, s.rect));
    if (own < 0) return [s.rect.slice()];
    const out = [near[own]];
    const limit = 1.0 * h(s.rect);
    for (let i = own - 1, prev = near[own]; i >= 0 && own - i <= max; i--) {
        if (prev[1] - near[i][3] > limit) break;
        out.unshift(near[i]);
        prev = near[i];
    }
    for (let i = own + 1, prev = near[own]; i < near.length && i - own <= max; i++) {
        if (near[i][1] - prev[3] > limit) break;
        out.push(near[i]);
        prev = near[i];
    }
    return out;
}

/** The left and right edges of the column `s` is in: its paragraph's, then the other lines of
 *  the column nearby (an indented list's or a one-line paragraph's column is wider than they
 *  are). A line much wider than the paragraph's -- a title, an abstract or a caption across two
 *  columns -- is not the column's. */
function columnOf(segs: WvCpSeg[], s: WvCpSeg): [number, number] {
    let rows = blockOf(segs, s, 5);
    if (rows.length < 3) {
        const all = rowsOf(segs.filter((x) => shareX(x.rect, s.rect) >= 0.5))
            .sort((a, b) => Math.abs(cy(a) - cy(s.rect)) - Math.abs(cy(b) - cy(s.rect)));
        rows = all.slice(0, 7);
        if (!rows.length) rows = [s.rect.slice()];
    }
    // The usual width, a little above the middle one: a list whose long and short lines alternate
    // has more short ones than long.
    const W = rows.map(w).sort((a, b) => a - b)[Math.floor(0.6 * rows.length)];
    // The next columns' edges: a line reaching past one -- a wide equation or a table's cell
    // between the column's rows -- is not the column's (cp2col layouts EQ2, TB, 2026-12-04).
    const fs = Math.max(s.fs, 1);
    const nextR = nextEdge(segs, rows, median(rows.map((r) => r[2])), 1, fs);
    const nextL = nextEdge(segs, rows, median(rows.map((r) => r[0])), -1, fs);
    const past = (r: WvCpBox) => (nextR !== null && r[2] > nextR + 0.5) || (nextL !== null && r[0] < nextL - 0.5);
    let L = s.rect[0], R = s.rect[2];
    for (const r of rows) if (w(r) <= 1.25 * W && !past(r)) { L = Math.min(L, r[0]); R = Math.max(R, r[2]); }
    const L0 = L, R0 = R, reach = 3 * fs;
    const tall = 14 * Math.max(h(s.rect), 1);
    const nearby = segs.filter((x) => Math.abs(cy(x.rect) - cy(s.rect)) <= tall);
    // Where the gutter on the left begins: the end of the furthest line there (a ragged column's
    // longest, not its usual one).
    const gutterL = Math.max(-Infinity, ...nearby.filter((x) => w(x.rect) > 3 * fs && x.rect[2] < L0 - 0.5).map((x) => x.rect[2]));
    for (const x of nearby) {
        const r = x.rect;
        if (past(r)) continue;
        if (hangsLeft(segs, r, L0, gutterL, fs)) { L = Math.min(L, r[0]); continue; }
        if (w(r) > 1.15 * (R0 - L0) || ovX(r, [L0, 0, R0, 0]) < 0.6 * w(r)) continue;
        if (r[0] < L0 - reach || r[2] > R0 + reach) continue;
        L = Math.min(L, r[0]);
        R = Math.max(R, r[2]);
    }
    return overLooseGaps(segs, s, L, R);
}

/** Where the next column begins beside the column whose rows are `rows`: past `from` (the
 *  rows' usual edge) on the right (`side` 1, its left edge) or on the left (-1, its right edge),
 *  when most of the rows agree. A gutter is at the same place on every row, a loose word gap
 *  at another on each, so it gives none. Pieces of 3 font sizes or less (a label, a number)
 *  make no column. Null when there is none. */
function nextEdge(segs: WvCpSeg[], rows: WvCpBox[], from: number, side: 1 | -1, fs: number): number | null {
    if (rows.length < 3) return null;
    const wide = segs.filter((x) => w(x.rect) > 3 * fs);
    const at: number[] = [];
    for (const r of rows) {
        const on = wide.filter((x) => sameRow(x.rect, r));
        const xs = side > 0 ? on.map((x) => x.rect[0]).filter((v) => v > from + 0.5) : on.map((x) => x.rect[2]).filter((v) => v < from - 0.5);
        if (xs.length) at.push(side > 0 ? Math.min(...xs) : Math.max(...xs));
    }
    // Agreeing within a font size: a column whose lines begin at two places (a hanging indent,
    // alternate rows at 316 and 320) has its edge at the nearer one.
    let best: number[] = [];
    for (const v of at) {
        const k = at.filter((u) => Math.abs(u - v) <= fs);
        if (k.length > best.length) best = k;
    }
    if (best.length < 0.6 * rows.length) return null;
    return side > 0 ? Math.min(...best) : Math.max(...best);
}

/** A reference list's label hanging left of its column, in the gutter: a short piece close to
 *  `L` (a word gap at most), on the row of a line that starts at `L`, and wholly past
 *  `gutterL`, where the furthest line on the left ends. A piece of the column before -- an
 *  equation's number, a table's number cell, a figure's tick label -- does not stand past
 *  that column's longest line (review of the HL fix, 2026-12-04: ragged and loose columns). */
function hangsLeft(segs: WvCpSeg[], r: WvCpBox, L: number, gutterL: number, fs: number): boolean {
    if (w(r) > 3 * fs || r[2] > L + 0.5 || r[2] < L - SEG_GAP * fs) return false;
    if (r[0] <= gutterL + 0.5) return false;
    return segs.some((q) => q.rect !== r && sameRow(q.rect, r) && q.rect[0] >= L - 0.5 && q.rect[0] <= L + fs);
}

/** A column whose justified words stand far apart has its lines cut in several segments, as a
 *  gutter cuts them (a Physical Review list: Riboux & Gordillo 2014). The cuts are at other
 *  places on each line, a gutter at the same on all: a gap belongs to the column, which goes on
 *  over it, when a line near `s` covers it and that line is itself cut at a loose gap of its
 *  own (another piece beside it on its row, within a loose gap: `reach`). A line alone on its
 *  row -- a copyright or footer line, a page number, a caption's last line -- says nothing:
 *  centred under both columns it covers the gutter, and counting it widened the column over the
 *  other one (Chen 2013 p. 3, MJT 2026-12-04). Nor does one whose other piece stands far off on
 *  its row -- a page-wide equation and its number at the margin, a centred footer and the page
 *  number or the journal's name on its baseline: that is no word gap, and it joined the two
 *  columns too (review of 711d526d, 2026-12-04). Each line counts once, however many of the
 *  gap's points it covers. Lines of half the text's width or more say nothing either (they
 *  cross the gutter too). */
function overLooseGaps(segs: WvCpSeg[], s: WvCpSeg, L: number, R: number): [number, number] {
    const textW = Math.max(...segs.map((x) => x.rect[2])) - Math.min(...segs.map((x) => x.rect[0]));
    const near = segs.map((x) => x.rect).filter((r) => Math.abs(cy(r) - cy(s.rect)) <= 9 * Math.max(h(s.rect), 1) && w(r) <= 0.55 * textW);
    const reach = 3 * Math.max(s.fs, 1);
    for (let turn = 0; turn < 12; turn++) {
        const right = near.filter((r) => r[0] > R - 0.5 && r[0] <= R + reach).sort((a, b) => a[0] - b[0])[0];
        const left = near.filter((r) => r[2] < L + 0.5 && r[2] >= L - reach).sort((a, b) => b[2] - a[2])[0];
        const across = (x: number) => near.filter((r) => r[0] < x - 1 && r[2] > x + 1);
        const cut = (r: WvCpBox) => near.some((q) => q !== r && sameRow(q, r) && ovX(q, r) <= 0 && -ovX(q, r) <= reach);
        const r2 = right ? Array.from(new Set(across((R + right[0]) / 2).concat(across(R + 0.01)))).filter(cut) : [];
        const l2 = left ? Array.from(new Set(across((L + left[2]) / 2).concat(across(L - 0.01)))).filter(cut) : [];
        const R1 = r2.length >= 1 ? Math.max(R, right[2], ...r2.map((r) => r[2])) : R;
        const L1 = l2.length >= 1 ? Math.min(L, left[0], ...l2.map((r) => r[0])) : L;
        if (R1 === R && L1 === L) break;
        R = R1;
        L = L1;
    }
    return [L, R];
}

/** Is the middle of `r` inside `box`? */
const inside = (r: WvCpBox, box: WvCpBox) => {
    const x = (r[0] + r[2]) / 2, y = cy(r);
    return x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
};

/** What to draw of a page for the citation `target` (its boxes, in reading order): the whole
 *  width of its column, WV_CP_LINES lines above and below, whole lines only. `others`: the
 *  entry's other citations on the page, tinted too when they fall inside. `page`: its size. */
export function wvCpCrop(allSegs: WvCpSeg[], target: WvCpBox[], others: WvCpBox[], page: [number, number]): WvCpCrop | null {
    const t0 = target[0];
    if (!t0 || !(w(t0) >= 0) || !(h(t0) >= 0)) return null;
    const segs = allSegs.filter((s) => s.rot === 0 && w(s.rect) > 0.5 && h(s.rect) > 0.5);
    let s: WvCpSeg | null = null, best = 0;
    for (const x of segs) {
        const a = Math.max(0, ovX(x.rect, t0)) * Math.max(0, ovY(x.rect, t0));
        if (a > best && sameRow(x.rect, t0)) { best = a; s = x; }
    }
    let L: number, R: number, pitch: number, rows: WvCpBox[] = [];
    if (s) {
        [L, R] = columnOf(segs, s);
        const S = s;
        const inCol = segs.filter((x) => ovX(x.rect, [L, 0, R, 0]) >= 0.5 * Math.min(w(x.rect), R - L));
        rows = rowsOf(inCol);
        const block = blockOf(segs, S, 5);
        const steps: number[] = [];
        for (let i = 1; i < block.length; i++) steps.push(cy(block[i]) - cy(block[i - 1]));
        const lh = Math.max(h(S.rect), 1);
        pitch = Math.min(2.2 * lh, Math.max(0.9 * lh, steps.length ? median(steps) : 1.25 * lh));
    }
    else {
        // No text of the page at the citation (a sideways table): the page's text width.
        const wide = allSegs.map((x) => x.rect);
        L = wide.length ? Math.min(...wide.map((r) => r[0])) : 0.08 * page[0];
        R = wide.length ? Math.max(...wide.map((r) => r[2])) : 0.92 * page[0];
        pitch = 14;
    }
    L = Math.min(L, t0[0]);
    R = Math.max(R, t0[2]);
    // The citation's lines in this column: its first, then those right under it (a citation
    // going on in the next column is drawn up to its column's end).
    let top = t0, bottom = t0;
    const mine: WvCpBox[] = [t0];
    for (const r of target.slice(1)) {
        if (ovX(r, [L, 0, R, 0]) < 0.5 * w(r)) continue;
        if (cy(r) < cy(bottom) - 0.3 * pitch || cy(r) - cy(bottom) > 2.5 * pitch) continue;
        mine.push(r);
        if (cy(r) > cy(bottom)) bottom = r;
    }
    const reach = (WV_CP_LINES + 0.4) * pitch;
    const kept = rows.filter((r) => cy(r) >= cy(top) - reach && cy(r) <= cy(bottom) + reach);
    let y1: number, y2: number;
    if (kept.length) {
        y1 = Math.min(top[1], kept[0][1]);
        y2 = Math.max(bottom[3], kept[kept.length - 1][3]);
        const above = rows.filter((r) => cy(r) < cy(kept[0])).pop();
        const below = rows.find((r) => cy(r) > cy(kept[kept.length - 1]));
        y1 -= above ? Math.max(0, Math.min(0.35 * pitch, (y1 - above[3]) / 2)) : 0.35 * pitch;
        y2 += below ? Math.max(0, Math.min(0.35 * pitch, (below[1] - y2) / 2)) : 0.35 * pitch;
    }
    else {
        y1 = top[1] - WV_CP_LINES * pitch;
        y2 = bottom[3] + WV_CP_LINES * pitch;
    }
    // The sides: white, half the way to the next text at most.
    let padL = PAD_X, padR = PAD_X;
    for (const x of segs) {
        if (ovY(x.rect, [0, y1, 0, y2]) <= 0) continue;
        if (x.rect[2] <= L + 0.5) padL = Math.min(padL, (L - x.rect[2]) / 2);
        if (x.rect[0] >= R - 0.5) padR = Math.min(padR, (x.rect[0] - R) / 2);
    }
    const crop = [Math.max(0, L - Math.max(0, padL)), Math.max(0, y1), Math.min(page[0], R + Math.max(0, padR)), Math.min(page[1], y2)];
    if (w(crop) < 1 || h(crop) < 1) return null;
    const tints: WvCpBox[] = mine.slice();
    const seen = new Set(tints.map(String));
    for (const r of target.concat(others)) {
        if (seen.has(String(r)) || !inside(r, crop)) continue;
        seen.add(String(r));
        tints.push(r);
    }
    return { crop, tints, at: [(t0[0] + t0[2]) / 2, (cy(top) + cy(bottom)) / 2] };
}

/** The band of the page drawn for `crop` at `scale` (canvas px per point), [top, bottom) in
 *  the page's pixels, `pageH` its height there: the crop's lines and a pixel more each way
 *  (the crop's rounding), never past the page. The band is the page's whole width. */
export function wvCpBand(crop: WvCpBox, scale: number, pageH: number): [number, number] {
    const H = Math.max(1, Math.ceil(pageH));
    const top = Math.max(0, Math.min(H - 1, Math.floor(crop[1] * scale) - 1));
    const bottom = Math.max(top + 1, Math.min(H, Math.ceil(crop[3] * scale) + 1));
    return [top, bottom];
}

/** The picture's scale (CSS px per point): the size the page has on the screen, kept readable
 *  and within `maxW` x `maxH` -- never under MIN_SCALE for that, the picture is then cut
 *  (wvCpPlace). */
const MIN_SCALE = 1.1, MAX_SCALE = 2;
export function wvCpScale(onScreen: number, crop: WvCpBox, maxW: number, maxH: number): number {
    const z = Math.min(MAX_SCALE, Math.max(1.25, onScreen > 0 ? onScreen : 1.25));
    return Math.max(MIN_SCALE, Math.min(z, maxW / Math.max(1, w(crop)), maxH / Math.max(1, h(crop))));
}

export interface WvCpPlaceAt {
    x: number;
    y: number;
    w: number;
    h: number;
    side: "right" | "left" | "below" | "above";
}
/** Between the picture and what it stands beside. */
const GAP = 8;
/** A picture cut at its sides (around the citation) is shown only when this much is left. */
export const WV_CP_MIN = 240;

/** Where a picture of `size` goes: inside `view`, beside one of `avoid` and never over it, at the
 *  height of `focus`. The boxes of `avoid` in turn (the pane, then the row): the first side with
 *  room for the whole picture -- the end side, the start side, below, above. With none, the side
 *  with the most room, the picture cut at its sides. Null when not even WV_CP_MIN fits. `never`: boxes
 *  it covers no part of, whatever it stands beside -- a menu's popups, which the system draws over
 *  the window: a picture there would be behind them (MJT 2026-12-26 23:01); just past one of them
 *  is tried before the picture is cut. */
export function wvCpPlace(size: { w: number; h: number }, avoid: WvCpBox[], focus: [number, number], view: WvCpBox, rtl: boolean, never: WvCpBox[] = []): WvCpPlaceAt | null {
    const free = (p: WvCpPlaceAt | null) => (p && never.every((b) => p.x >= b[2] || p.x + p.w <= b[0] || p.y >= b[3] || p.y + p.h <= b[1]) ? p : null);
    const ph = Math.min(size.h, h(view));
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
    const sides: Array<WvCpPlaceAt["side"]> = rtl ? ["left", "right", "below", "above"] : ["right", "left", "below", "above"];
    const tryAt = (a: WvCpBox, side: WvCpPlaceAt["side"], pw: number): WvCpPlaceAt | null => {
        if (side === "right" || side === "left") {
            const room = side === "right" ? view[2] - a[2] - GAP : a[0] - GAP - view[0];
            if (room < pw) return null;
            return { side, w: pw, h: ph, x: side === "right" ? Math.max(view[0], a[2] + GAP) : Math.min(view[2], a[0] - GAP) - Math.min(pw, w(view)),
                y: clamp(focus[1] - ph / 2, view[1], view[3] - ph) };
        }
        const room = side === "below" ? view[3] - a[3] - GAP : a[1] - GAP - view[1];
        if (room < ph || w(view) < pw) return null;
        return { side, w: pw, h: ph, x: clamp(focus[0] - pw / 2, view[0], view[2] - pw),
            y: side === "below" ? Math.max(view[1], a[3] + GAP) : Math.min(view[3], a[1] - GAP) - ph };
    };
    /** `p` moved along its side, just past one of `never`: the nearest place to where it was. */
    const past = (p: WvCpPlaceAt | null): WvCpPlaceAt | null => {
        if (!p) return null;
        const flank = p.side === "right" || p.side === "left";
        const moved = never.flatMap((b) => (flank ? [{ ...p, y: b[3] + GAP }, { ...p, y: b[1] - GAP - p.h }] : [{ ...p, x: b[2] + GAP }, { ...p, x: b[0] - GAP - p.w }]))
            .filter((q) => q.x >= view[0] && q.y >= view[1] && q.x + q.w <= view[2] && q.y + q.h <= view[3] && free(q));
        const far = (q: WvCpPlaceAt) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
        return moved.sort((q, r) => far(q) - far(r))[0] || null;
    };
    for (const fit of [free, past]) for (const a of avoid) for (const side of sides) { const p = fit(tryAt(a, side, size.w)); if (p) return p; }
    let best: WvCpPlaceAt | null = null;
    for (const a of avoid) {
        for (const side of sides) {
            const room = side === "right" ? view[2] - a[2] - GAP : side === "left" ? a[0] - GAP - view[0] : w(view);
            const pw = Math.floor(Math.min(size.w, room));
            if (pw < Math.min(WV_CP_MIN, size.w)) continue;
            const at = tryAt(a, side, pw), p = free(at) || past(at);
            if (p && (!best || p.w > best.w)) best = p;
        }
    }
    return best;
}

/** A gutter is white over the whole band, and at least this wide (points): a loose line's word
 *  gaps are not at the same place on nine lines. */
const INK_GUTTER = 8;
/** A narrower column (points) is none: a table's cell, a list's label. */
const INK_MIN_COL = 110;

/** What to show of a band of a page known only by its pixels (no text of the page: the library's
 *  picture, modules/cite-preview.ts _wvCpLibPicture): the column of the citation `t`, whole
 *  lines. `ink[y * W + x]` is 1 on a dark pixel; `t` and the result are pixels of the band,
 *  `perPt` its pixels per point. */
export function wvCpInkCrop(ink: ArrayLike<number>, W: number, H: number, t: WvCpBox, perPt: number): WvCpBox {
    const lim = (v: number, hi: number) => Math.max(0, Math.min(hi, Math.round(v)));
    const cols = new Uint8Array(W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink[y * W + x]) cols[x] = 1;
    const gutter = INK_GUTTER * perPt, side = 4 * perPt;
    /** The column's edge from `x` outwards: where the first white strip as wide as a gutter begins. */
    const edge = (x: number, step: 1 | -1): number => {
        let last = x;
        for (let i = x; i >= 0 && i < W; i += step) {
            if (cols[i]) last = i;
            else if (Math.abs(i - last) >= gutter) break;
        }
        return last;
    };
    let L = edge(lim(t[0], W - 1), -1), R = edge(lim(t[2], W - 1), 1);
    if (R - L < INK_MIN_COL * perPt) {
        for (let x = 0; x < W; x++) if (cols[x]) { L = Math.min(L, x); break; }
        for (let x = W - 1; x >= 0; x--) if (cols[x]) { R = Math.max(R, x); break; }
    }
    const row = (y: number) => { for (let x = L; x <= R; x++) if (ink[y * W + x]) return true; return false; };
    // A line cut by the band's edge goes: in to the first white row.
    let top = 0, bottom = H;
    const t1 = lim(t[1], H), t2 = lim(t[3], H);
    while (top < t1 && row(top)) top++;
    while (bottom > t2 && row(bottom - 1)) bottom--;
    if (top >= t1) top = 0;
    if (bottom <= t2) bottom = H;
    return [lim(Math.min(L, t[0]) - side, W), top, lim(Math.max(R, t[2]) + side, W), bottom];
}
