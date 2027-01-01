// The words of a link preview that act as on the page (modules/preview-live.ts): what can be reckoned without a reader.
// Pure: test/unit/preview-live.unit.ts.

/** A rectangle: x1, y1, x2, y2. */
export type WvPlBox = readonly number[];
export interface WvPlOverlay { type?: unknown; position?: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<unknown>>; nextPageRects?: ArrayLike<ArrayLike<unknown>> } | null }
export interface WvPlRegion { rect: ArrayLike<number>; color: string }

const four = (r: ArrayLike<unknown> | null | undefined): number[] | null => {
    if (!r || r.length < 4) return null;
    const a = [0, 1, 2, 3].map((i) => Number(r[i]));
    return a.every(Number.isFinite) ? [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.max(a[0], a[2]), Math.max(a[1], a[3])] : null;
};

/** The areas of page `page` that act: the boxes of its citations and internal links, each with the number of its overlay in `overlays`.
 *  The largest overlay first, so that the smallest lies on top: the one Zotero takes under the pointer (pdf-view.js _getSelectableOverlay). */
export function wvPlZones(overlays: ArrayLike<WvPlOverlay | null | undefined>, page: number): Array<{ i: number; rect: number[] }> {
    const all: Array<{ i: number; size: number; rects: number[][] }> = [];
    for (let i = 0; i < overlays.length; i++) {
        const o = overlays[i], pos = o && o.position;
        if (!o || !pos || (o.type !== "citation" && o.type !== "internal-link")) continue;
        const own = Number(pos.pageIndex), of = own === page ? pos.rects : own + 1 === page ? pos.nextPageRects : null;
        const rects = Array.from(of || [], four).filter((r): r is number[] => !!r && r[2] > r[0] && r[3] > r[1]);
        if (rects.length) all.push({ i, rects, size: rects.reduce((s, r) => s + (r[2] - r[0]) * (r[3] - r[1]), 0) });
    }
    return all.sort((a, b) => b.size - a.size).flatMap((z) => z.rects.map((rect) => ({ i: z.i, rect })));
}

/** Those of the regions `asked` whose letters pdf.js could not colour (`done`: those it did). */
export function wvPlFailed<T extends WvPlRegion>(asked: readonly T[], done: ArrayLike<WvPlRegion>): T[] {
    const had = new Set(Array.from(done, (g) => Array.from(g.rect).join()));
    return asked.filter((g) => !had.has(Array.from(g.rect).join()));
}

/** The part of the box `r` that is in `room`; null: none. */
export function wvPlCut(r: WvPlBox, room: WvPlBox): number[] | null {
    const a = four(r), b = four(room);
    if (!a || !b) return null;
    const c = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
    return c[2] > c[0] && c[3] > c[1] ? c : null;
}

/** Where the box `r` of a page falls on a picture `w` by `h` that shows the part `crop` of it, both in the units of one viewport.
 *  Null: outside the picture. */
export function wvPlOnPicture(r: WvPlBox, crop: WvPlBox, w: number, h: number): { left: number; top: number; width: number; height: number } | null {
    const kx = w / (crop[2] - crop[0]), ky = h / (crop[3] - crop[1]);
    const left = Math.max(0, (Math.min(r[0], r[2]) - crop[0]) * kx), top = Math.max(0, (Math.min(r[1], r[3]) - crop[1]) * ky);
    const right = Math.min(w, (Math.max(r[0], r[2]) - crop[0]) * kx), bottom = Math.min(h, (Math.max(r[1], r[3]) - crop[1]) * ky);
    return right > left && bottom > top ? { left, top, width: right - left, height: bottom - top } : null;
}

/** A reference's text as Zotero's card spells it (reader formated-text.js), a web address of it apart. */
export function wvPlText(chars: ArrayLike<{ c?: string | null; url?: unknown; spaceAfter?: unknown; lineBreakAfter?: unknown; ignorable?: unknown }> | null | undefined): Array<{ text: string; url: string }> {
    const out: Array<{ text: string; url: string }> = [], n = chars ? chars.length : 0;
    for (let i = 0; chars && i < n; i++) {
        const ch = chars[i];
        if (!ch || ch.ignorable) continue;
        const url = typeof ch.url === "string" ? ch.url : "", last = out[out.length - 1];
        const s = (ch.c ?? "") + (ch.spaceAfter || (ch.lineBreakAfter && i !== n - 1) ? " " : "");
        if (last && last.url === url) last.text += s;
        else out.push({ text: s, url });
    }
    return out;
}

/** Zotero's own placing of a popup `w` by `h` for the words `rect` in a view `vw` by `vh` (reader view-popup.js updatePopupPosition):
 *  under them if it fits, else over, else beside; then kept in the view. */
export function wvPlPlace(rect: WvPlBox, w: number, h: number, vw: number, vh: number, pad = 10): { left: number; top: number; side: "top" | "bottom" | "left" | "right" } {
    const ax = rect[0] + (rect[2] - rect[0]) / 2, ay = rect[1] + (rect[3] - rect[1]) / 2;
    const beside = (): number => {
        const t = ay - h / 2;
        return rect[3] - rect[1] > h ? Math.min(Math.max(t, rect[1]), rect[3] - h) : t;
    };
    const aside = (toLeft: boolean): number => {
        const l = toLeft ? rect[0] - w - pad : rect[2] + pad;
        if (toLeft) return l < pad ? ax - w - pad : l;
        return l + w > vw - pad ? ax + pad : l;
    };
    let left = ax - w / 2, top: number, side: "top" | "bottom" | "left" | "right";
    if (left < 0) { side = "right"; left = aside(false); top = beside(); }
    else if (left + w > vw) { side = "left"; left = aside(true); top = beside(); }
    else if (rect[3] + h + pad < vh) { side = "bottom"; top = rect[3] + pad; }
    else if (rect[1] - pad - h > 0) { side = "top"; top = rect[1] - pad - h; }
    else {
        side = rect[0] >= vw / 2 ? "left" : "right";
        left = aside(side === "left");
        top = beside();
    }
    if (left + w > vw - pad) left = vw - w - pad;
    if (top + h > vh - pad) top = vh - h - pad;
    return { left: Math.max(pad, left), top: Math.max(pad, top), side };
}

/** Where the popup over a preview goes, never over the words it is for (MJT 2026-12-30: "the new popup appears on top of the mouse position,
 *  hiding the original content"): under them, else over them, else beside them, moved along only as far as the view needs. Where it fits
 *  nowhere, the side with the most room, in a size that fits there: all of it smaller (`shrink`, a figure; half its size at least, the rest
 *  scrolls), else cut, to be scrolled. `w`, `h`: that size; `scale`: how much smaller; `arrow`: how far from its middle the words are.
 *  `avoid`: the words of the popups below: of the sides where it fits whole, the one that hides the fewest of them.
 *  `keep`: the side it is on, with the pointer in it: it stays there, cut to the room of that side.
 *  `on`: of words on two lines (`rect`: all of them), those the arrow is at.
 *  Cut, it is under or over them: beside only where it fits whole (MJT 2026-12-30 22:19, "Still coming on top of the mouse position").
 *  The first popup, which Zotero places, goes there too: wvPlRectFor. */
export function wvPlPlaceClear(rect: WvPlBox, w: number, h: number, vw: number, vh: number, shrink: boolean, avoid: readonly WvPlBox[] = [], keep: string | null = null, on: WvPlBox = rect, pad = 10): ReturnType<typeof wvPlPlace> & { arrow: number; w: number; h: number; scale: number } {
    const wide = vw - 2 * pad, high = vh - 2 * pad;
    const sides: Array<["bottom" | "top" | "right" | "left", number, number]> = [["bottom", wide, high - rect[3]], ["top", wide, rect[1] - 2 * pad], ["right", wide - rect[2], high], ["left", rect[0] - 2 * pad, high]];
    // 1: whole. The first of the best.
    const fit = ([, W, H]: (typeof sides)[number]) => (W <= 0 || H <= 0 ? 0 : shrink ? Math.min(1, W / w, H / h) : Math.min(1, W / w) * Math.min(1, H / h));
    const kept = sides.find((s) => s[0] === keep);
    if (kept && fit(kept)) return placedAt(kept, shrink ? Math.max(0.5, fit(kept)) : 1);
    const column = sides.slice(0, 2).filter(fit), best = (column.length ? column : sides).reduce((a, b) => (fit(b) > fit(a) + 1e-9 ? b : a));
    if (!fit(best)) return { ...wvPlPlace(rect, w, h, vw, vh, pad), arrow: 0, w, h, scale: 1 };   // the words fill the view
    const whole = sides.filter((s) => fit(s) > 1 - 1e-9).map((s) => placedAt(s, 1));
    const hides = (p: { left: number; top: number; w: number; h: number }) => avoid.filter((r) => p.left < r[2] && p.left + p.w > r[0] && p.top < r[3] && p.top + p.h > r[1]).length;
    return whole.length ? whole.reduce((a, b) => (hides(b) < hides(a) ? b : a)) : placedAt(best, shrink ? Math.max(0.5, fit(best)) : 1);

    function placedAt([side, W, H]: (typeof sides)[number], scale: number): ReturnType<typeof wvPlPlaceClear> {
        const w2 = Math.floor(Math.min(w * scale, W) + 1e-6), h2 = Math.floor(Math.min(h * scale, H) + 1e-6);
        const ax = (on[0] + on[2]) / 2, ay = (rect[1] + rect[3]) / 2, end = Math.max(0, w2 / 2 - 16);
        const along = Math.max(pad, Math.min(ax - w2 / 2, vw - w2 - pad)), down = Math.max(pad, Math.min(ay - h2 / 2, vh - h2 - pad));
        const more = { arrow: Math.min(Math.max(ax - along - w2 / 2, -end), end), w: w2, h: h2, scale };
        if (side === "bottom") return { left: along, top: rect[3] + pad, side, ...more };
        if (side === "top") return { left: along, top: rect[1] - pad - h2, side, ...more };
        return { left: side === "right" ? rect[2] + pad : rect[0] - pad - w2, top: down, side, ...more, arrow: 0 };
    }
}

/** The words of a link that a popup stands clear of: the line `i` of `lines` (the one under the pointer), and those that follow it closely. A link
 *  broken from the foot of a column to the head of the next, or over two pages, has its parts far from each other: one box round all of them
 *  left no room for a preview. */
export function wvPlWords(lines: readonly WvPlBox[], i: number): number[] {
    let box = Array.from(lines[i]);
    const near = (a: WvPlBox, b: WvPlBox) => Math.max(a[1] - b[3], b[1] - a[3]) < Math.min(a[3] - a[1], b[3] - b[1]);
    for (const step of [-1, 1]) for (let k = i + step; k >= 0 && k < lines.length && near(lines[k], lines[k - step]); k += step) box = [Math.min(box[0], lines[k][0]), Math.min(box[1], lines[k][1]), Math.max(box[2], lines[k][2]), Math.max(box[3], lines[k][3])];
    return box;
}

/** Where Zotero is told the words `rect` are for its own rule (wvPlPlace) to put a popup at `at`, once, in a view `vw` by `vh`: far off to one
 *  side for one beside them; down to the foot of the view for one over them; else moved along. */
export function wvPlRectFor(at: { left: number; top: number; w: number; h: number; side: string }, rect: WvPlBox, vw: number, vh: number, pad = 10): number[] {
    const x = at.left + at.w / 2, y = at.top + at.h / 2;
    if (at.side === "right") return [-4 * vw, y, at.left - pad, y];
    if (at.side === "left") return [at.left + at.w + pad, y, 4 * vw, y];
    return [x, rect[1], x, at.side === "top" ? Math.max(rect[3], vh) : rect[3]];
}
