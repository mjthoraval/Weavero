// Zooming the map of the Connections window and moving it around (MJT 2026-12-26: "Why I cannot zoom in?" "And move
// around?"). Pure: numbers in, numbers out, no document, no state kept.
//
// The map is drawn whole at first; a point of that drawing is a MAP point, a point of the window a SCREEN point. A view says
// where the first are among the second:   screen = map * zoom + (x, y)   , so { 1, 0, 0 } is the whole map.
// What is drawn does not grow as the distances do: a dot by the CUBE ROOT of the zoom, a word not at all. At eight times, dots are twice as
// large: two dots that touch are then four of their own widths apart, and there is room for the names between them.
// The years ("Through Time", `flat`) are zoomed along the width only: a lane keeps its height, so its dots and words their size.

/** What a map point is moved by; `zoom`: 1 for the whole. */
export interface WvCzView { zoom: number; x: number; y: number }
/** The window. `flat`: along the width only. `left`: so much of the width stays where it is, with what stands there (the names of the
 *  lanes, the papers without a year). `most`: the largest zoom (wvCzMost). */
export interface WvCzRoom { w: number; h: number; flat?: boolean; left?: number; most?: number }
export interface WvCzDot { x: number; y: number; r: number }

/** The whole map: what Fit goes to. */
export const WV_CZ_WHOLE: Readonly<WvCzView> = Object.freeze({ zoom: 1, x: 0, y: 0 });
export function wvCzIsWhole(v: WvCzView): boolean { return least(v.zoom) && Math.abs(v.x) < 0.5 && Math.abs(v.y) < 0.5; }
/** As small as the map gets. */
const least = (zoom: number): boolean => zoom <= 1.0005;
/** Can it be moved? By the years only when larger: they fill the width. */
export function wvCzMoves(v: WvCzView, room: WvCzRoom): boolean { return !room.flat || !least(v.zoom); }

const LEAST_MOST = 4, MOST_MOST = 12, NEAR_MOST = 30;
/** Neighbors this far apart (px on the screen) have a name each: reckoned with wvCmNames on dense rows. */
const APART = 64;
/** The largest zoom for `n` papers in a window: that where a paper has 240 px for itself, enough for its name and the space around
 *  it; not under 4, since papers stand in groups, nor over 12. Where some stand closer than that, `near` px on the whole map (wvCzNear),
 *  as large as parts these two enough for a name each, up to 30 (MJT 2026-12-27, "Why this maximum zoom level?"); names are as large
 *  at any zoom. */
export function wvCzMost(n: number, w: number, h: number, near = Infinity): number {
    return Math.max(LEAST_MOST, Math.min(MOST_MOST, 240 / Math.sqrt(Math.max(1, w * h) / Math.max(1, n))), Math.min(NEAR_MOST, APART / near));
}
/** How far apart the two closest of `dots` are; Infinity: no two. Two in the same place (less than 1 px) do not count, no zoom parts them. */
export function wvCzNear(dots: Array<{ x: number; y: number }>): number {
    const l = dots.slice().sort((a, b) => a.x - b.x);
    let near = Infinity;
    l.forEach((a, i) => { for (let j = i + 1; j < l.length && l[j].x - a.x < near; j++) { const d = Math.hypot(l[j].x - a.x, l[j].y - a.y); if (d >= 1 && d < near) near = d; } });
    return near;
}

/** What a dot's radius is multiplied by. */
export function wvCzDots(v: WvCzView, flat = false): number { return flat ? 1 : Math.cbrt(v.zoom); }

const within = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const leftOf = (room: WvCzRoom): number => within(room.left || 0, 0, Math.max(0, room.w - 1));
/** Does what is at `x` stand in the part at the left that stays? Without one, nothing does, a dot over the map's side neither. */
const stays = (o: number, x: number): boolean => o > 0 && x < o;

/** Where a map point is on the screen, and back. */
export function wvCzAt(v: WvCzView, room: WvCzRoom, x: number, y: number): { x: number; y: number } {
    const o = leftOf(room);
    return { x: stays(o, x) ? x : o + (x - o) * v.zoom + v.x, y: room.flat ? y : y * v.zoom + v.y };
}
export function wvCzBack(v: WvCzView, room: WvCzRoom, x: number, y: number): { x: number; y: number } {
    const o = leftOf(room);
    return { x: stays(o, x) ? x : o + (x - o - v.x) / v.zoom, y: room.flat ? y : (y - v.y) / v.zoom };
}

/** How far the map's edge may come into the window, `size` px wide: nearly to its middle, whatever the zoom, so that a paper at the edge can be
 *  looked at with space around it (MJT 2026-12-27, "In full view, I cannot drag to recenter"). By the years less, the further the larger. */
const inside = (size: number, zoom: number, flat = false): number => (flat ? size / 2 * (1 - 1 / zoom) : size * 0.49);
/** `v` within its limits: never smaller than the whole, never larger than `most`; the window's middle is always on the map. */
export function wvCzHeld(v: WvCzView, room: WvCzRoom): WvCzView {
    const to = within(v.zoom, 1, Math.max(1, room.most || MOST_MOST)), zoom = least(to) ? 1 : to;
    if (!Number.isFinite(v.zoom) || !wvCzMoves({ ...v, zoom }, room)) return { ...WV_CZ_WHOLE };
    // `+ 0`: no minus zero.
    const hold = (at: number, size: number): number => { const s = Math.max(0, size), in_ = inside(s, zoom, room.flat); return within(Number.isFinite(at) ? at : 0, s - s * zoom - in_, in_) + 0; };
    return { zoom, x: hold(v.x, room.w - leftOf(room)), y: room.flat ? 0 : hold(v.y, room.h) };
}

/** `times` larger, the map point under the screen point (`px`, `py`) staying under it; without a point, around the middle. When it gets
 *  smaller the map's edges go back to the window's, with the zoom or, near the smallest, by half a window for a notch of a mouse: a notch
 *  there puts the whole map in its place, two fingers that close a little bring it back a little. */
export function wvCzZoom(v: WvCzView, room: WvCzRoom, times: number, px?: number, py?: number): WvCzView {
    const o = leftOf(room), by = times > 0 ? times : 1, zoom = wvCzHeld({ ...v, zoom: v.zoom * by }, room).zoom, k = zoom / v.zoom;
    const x = (px === undefined ? (room.w + o) / 2 : Math.max(o, px)) - o, y = py === undefined ? room.h / 2 : py;
    const to = wvCzHeld({ zoom, x: x - (x - v.x) * k, y: y - (y - v.y) * k }, room);
    if (!(Math.min(k, by) < 1) || room.flat) return to;
    // Moved further than zooming alone goes: what is more gets less with the zoom, which has next to no way left near the smallest.
    const part = v.zoom > 1 ? (zoom - 1) / (v.zoom - 1) : 0, notches = -Math.log2(Math.min(k, by)) * 4;
    const back = (at: number, was: number, size: number): number => {
        const s = Math.max(0, size), in_ = (z: number): number => inside(s, z, true), over = Math.max(0, was - in_(v.zoom), s - s * v.zoom - in_(v.zoom) - was), most = Math.max(in_(zoom) + over * part, in_(v.zoom) + over - notches * s / 2);
        return within(at, s - s * zoom - most, most) + 0;
    };
    return { zoom, x: back(to.x, v.x, room.w - o), y: back(to.y, v.y, room.h) };
}

/** Moved by so many px of the screen. */
export function wvCzMove(v: WvCzView, room: WvCzRoom, dx: number, dy: number): WvCzView { return wvCzHeld({ zoom: v.zoom, x: v.x + dx, y: v.y + dy }, room); }

/** Moved so by the hand: the window's middle stays in the smallest box that holds `dots` (map points: the papers drawn) and the middle of the whole
 *  map, along the width and along the height each for itself. So each paper comes to the middle, an empty space of any size is crossed, and the map
 *  never goes farther than the hand (2026-12-27). A view that is outside already, after a zoom at the pointer or a filter, is not pulled in: it goes
 *  no farther out. What stays at the left (`left`) does not count. */
export function wvCzKept(v: WvCzView, room: WvCzRoom, dots: Array<{ x: number; y: number }>, dx: number, dy: number): WvCzView {
    const o = leftOf(room), to = wvCzMove(v, room, dx, dy), all = [{ x: (room.w + o) / 2, y: room.h / 2 }, ...dots.filter((d) => !stays(o, d.x))];
    /** With a map point in the window's middle, the view is at `half - m * zoom`. */
    const hold = (at: number, was: number, half: number, m: number[]): number => { const l = m.map((n) => half - n * to.zoom); return within(at, Math.min(was, ...l), Math.max(was, ...l)) + 0; };
    return { zoom: to.zoom, x: hold(to.x, v.x, (room.w - o) / 2, all.map((d) => d.x - o)), y: room.flat ? 0 : hold(to.y, v.y, room.h / 2, all.map((d) => d.y)) };
}

/** The map point (`x`, `y`) in the middle of the window, as near as the limits let it, at the same zoom or at `zoom`. */
export function wvCzCenter(v: WvCzView, room: WvCzRoom, x: number, y: number, zoom = v.zoom): WvCzView {
    const o = leftOf(room), z = wvCzHeld({ ...v, zoom }, room).zoom;
    return wvCzHeld({ zoom: z, x: (room.w - o) / 2 - (Math.max(o, x) - o) * z, y: room.h / 2 - y * z }, room);
}

/** Moved by the least that brings a dot (a map point, its radius on the screen) into the window, `edge` px off its side; `v` itself when it
 *  is there. For a paper chosen in the list. */
export function wvCzReveal(v: WvCzView, room: WvCzRoom, d: WvCzDot, edge = 24): WvCzView {
    const o = leftOf(room), p = wvCzAt(v, room, d.x, d.y);
    const by = (at: number, lo: number, hi: number): number => { const e = Math.min(d.r + edge, (hi - lo) / 2); return at < lo + e ? lo + e - at : at > hi - e ? hi - e - at : 0; };
    const dx = stays(o, d.x) ? 0 : by(p.x, o, room.w), dy = room.flat ? 0 : by(p.y, 0, room.h);
    return dx || dy ? wvCzMove(v, room, dx, dy) : v;
}

/** The window has another size: the same zoom, and what was in its middle still there. */
export function wvCzResized(v: WvCzView, was: WvCzRoom, now: WvCzRoom): WvCzView {
    if (wvCzIsWhole(v)) return { ...WV_CZ_WHOLE };
    const o = leftOf(was), q = leftOf(now), W = Math.max(1, was.w - o), H = Math.max(1, was.h), m = wvCzBack(v, was, (was.w + o) / 2, H / 2);
    return wvCzCenter(v, now, q + (m.x - o) / W * (now.w - q), m.y / H * now.h);
}

/** The drawing itself came `k` times closer to the center, `hub` (fewer papers are on it): what was in the window's middle stays there, as
 *  large as it was, as far as the limits let it; past the whole, all of it. Only moved, nobody having zoomed: it stays as small as it is. */
export function wvCzCloser(v: WvCzView, room: WvCzRoom, hub: { x: number; y: number }, k: number): WvCzView {
    if (wvCzIsWhole(v) || !(k > 0) || k === 1) return v;
    const zoom = least(v.zoom) ? 1 : v.zoom / k;
    if (!least(v.zoom) && least(zoom)) return { ...WV_CZ_WHOLE };
    const m = wvCzBack(v, room, (room.w + leftOf(room)) / 2, room.h / 2);
    return wvCzCenter(v, room, hub.x + (m.x - hub.x) * k, room.flat ? m.y : hub.y + (m.y - hub.y) * k, zoom);
}

/** On the way from one view to another, `t` from 0 to 1: as many times larger in each part of the way, straight to it. */
export function wvCzBetween(a: WvCzView, b: WvCzView, t: number): WvCzView {
    const u = within(t, 0, 1);
    if (u === 1) return { ...b };
    const zoom = a.zoom * Math.pow(b.zoom / a.zoom, u), part = Math.abs(b.zoom - a.zoom) < 1e-6 ? u : (zoom - a.zoom) / (b.zoom - a.zoom);
    return { zoom, x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

// ---- the wheel ------------------------------------------------------------------------

/** What a wheel event has. `deltaMode`: 0 px, 1 lines, 2 pages. */
export interface WvCzWheel { deltaX: number; deltaY: number; deltaMode: number; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean }
/** One notch of a mouse is 3 lines, or about 100 px: they are one here, and a page is two of it. */
const LINE_PX = 100 / 3, PAGE_PX = 200;
/** Four notches make the map twice as large; one event never more than 1.5 times (a wheel that spins freely). */
const TWICE_PX = 400, ONE_EVENT = Math.log2(1.5);

/** What a wheel event asks for: `times` larger, or moved by (`dx`, `dy`). The wheel zooms. With Shift, or sideways, it moves along
 *  the width. Two fingers that spread on a trackpad come as a wheel with Ctrl in px, whatever the keyboard: 100 px is e times, so the
 *  map follows the fingers. */
export function wvCzWheel(e: WvCzWheel): { times: number; dx: number; dy: number } {
    const unit = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? PAGE_PX : 1, x = e.deltaX * unit || 0, y = e.deltaY * unit || 0;
    const key = !!e.ctrlKey || !!e.metaKey;
    // Some systems turn a wheel with Shift sideways themselves.
    if (!key && (e.shiftKey || Math.abs(x) > Math.abs(y))) return { times: 1, dx: -(x || y), dy: 0 };
    const twice = e.ctrlKey && !e.deltaMode ? y / (100 * Math.LN2) : y / TWICE_PX;
    // `0 -`: no minus zero.
    return { times: Math.pow(2, within(0 - twice, -ONE_EVENT, ONE_EVENT)), dx: 0, dy: 0 };
}

// ---- what is seen -----------------------------------------------------------------------

/** The dots as they stand on the screen, their size with them. */
export function wvCzPlaced<T extends WvCzDot>(v: WvCzView, room: WvCzRoom, dots: T[]): T[] {
    const k = wvCzDots(v, room.flat);
    return dots.map((d) => ({ ...d, ...wvCzAt(v, room, d.x, d.y), r: d.r * k }));
}

/** The places in `dots` (map points) of those of which something is in the window, or within `edge` px of it. */
export function wvCzSeen(v: WvCzView, room: WvCzRoom, dots: WvCzDot[], edge = 0): number[] {
    const out: number[] = [], k = wvCzDots(v, room.flat), o = leftOf(room);
    for (let i = 0; i < dots.length; i++) {
        const d = dots[i], p = wvCzAt(v, room, d.x, d.y), r = d.r * k + edge;
        // What stays at the left is always seen; what moves goes under it.
        if ((stays(o, d.x) || p.x + r > o) && p.x + r > 0 && p.x - r < room.w && p.y + r > 0 && p.y - r < room.h) out.push(i);
    }
    return out;
}

/** The center (a map point, its radius on the screen) when nothing of it is in the window: `turn`, the direction it is in from the window's
 *  middle (radians, 0 to the right, down is positive); (`x`, `y`), where an arrow to it stands, `edge` px inside the window's side;
 *  `far`, px from there to it. Null when it is seen. */
export function wvCzAway(v: WvCzView, room: WvCzRoom, hub: WvCzDot, edge = 18): { turn: number; x: number; y: number; far: number } | null {
    const o = leftOf(room), p = wvCzAt(v, room, hub.x, hub.y);
    if (stays(o, hub.x) || (p.x + hub.r > o && p.x - hub.r < room.w && p.y + hub.r > 0 && p.y - hub.r < room.h)) return null;
    const mx = (room.w + o) / 2, my = room.h / 2, dx = p.x - mx, dy = p.y - my, X = Math.max(1, (room.w - o) / 2 - edge), Y = Math.max(1, my - edge);
    const k = Math.min(X / Math.max(1e-9, Math.abs(dx)), Y / Math.max(1e-9, Math.abs(dy))), x = mx + dx * k, y = my + dy * k;
    return { turn: Math.atan2(dy, dx), x, y, far: Math.hypot(p.x - x, p.y - y) };
}

/** Every how many years one is written, when a year is `px` wide on the screen: the closest that leaves `least` px for each. */
export function wvCzYearStep(px: number, least = 44): number {
    for (const n of [1, 2, 5, 10, 20, 50]) if (n * px >= least) return n;
    return 100;
}
