// Where a box of words, or the card, goes beside a dot of the Connections window's map (modules/connections-round.ts). Pure: no document.

import type { WvCvBox, WvCvDot } from "./conn-view";

/** `p`: the dot; `w`, `h`: the box; `in_`: where it may be; `free`: what it never covers, the papers in the center and their names; `points`: what it
 *  covers as little as it can; `card`: the card that is up; `over`: would it lie there over the name the pointer is on? */
export interface WvConnBesideAsk {
    p: WvCvDot; w: number; h: number; in_: { left: number; top: number; right: number; bottom: number };
    free: WvCvBox[]; points: Array<[number, number]>; card: WvCvBox | null; over: (x: number, y: number) => boolean;
}

/** Its left and top. Third: when it covers one of `free` wherever it goes, how wide the room beside them all is; else 0. */
export function wvConnBeside({ p, w, h, in_, free, points, card: c, over }: WvConnBesideAsk): [number, number, number] {
    const far = p.r + 10, meets = (b: WvCvBox, x: number, y: number): boolean => b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y;
    const ends = free.length ? [Math.min(...free.map((b) => b.x)), Math.min(...free.map((b) => b.y)), Math.max(...free.map((b) => b.x + b.w)), Math.max(...free.map((b) => b.y + b.h))] : null;
    const past: Array<[number, number]> = ends ? [[ends[2] + 6, p.y - h / 2], [ends[0] - 6 - w, p.y - h / 2], [p.x - w / 2, ends[3] + 6], [p.x - w / 2, ends[1] - 6 - h], ...[in_.left, in_.right].flatMap((x): Array<[number, number]> => [[x, p.y - h / 2], [x, in_.top], [x, in_.bottom]]), [p.x - w / 2, in_.top], [p.x - w / 2, in_.bottom]] : [];
    // Nor is it under the card that is up.
    if (c) past.push([c.x - w - 6, p.y - h / 2], [c.x + c.w + 6, p.y - h / 2], [p.x - w / 2, c.y - h - 6], [p.x - w / 2, c.y + c.h + 6]);
    let best: [number, number] = [in_.left + 4, in_.top + 4], least = Infinity;
    for (const [x0, y0] of [[p.x - w / 2, p.y + far], [p.x - w / 2, p.y - far - h], [p.x + far, p.y - h / 2], [p.x - far - w, p.y - h / 2], [p.x + far, p.y + far], [p.x - far - w, p.y + far], [p.x + far, p.y - far - h], [p.x - far - w, p.y - far - h], ...past]) {
        const x = Math.max(in_.left + 4, Math.min(in_.right - w - 4, x0)), y = Math.max(in_.top + 4, Math.min(in_.bottom - h - 4, y0));
        const own = (p.x + p.r > x - 2 && p.x - p.r < x + w + 2 && p.y + p.r > y - 2 && p.y - p.r < y + h + 2) || over(x, y);
        const hit = (own ? 1000 : 0) + (c && meets(c, x, y) ? 1e5 : 0) + 1e6 * free.filter((b) => meets(b, x, y)).length + points.filter(([a, b]) => a > x && a < x + w && b > y && b < y + h).length;
        if (hit < least) { least = hit; best = [x, y]; }
    }
    return [...best, ends && least >= 1e6 ? Math.max(in_.right - ends[2], ends[0] - in_.left) - 10 : 0];
}

/** Lines between papers, as small boxes along them; `at`: where a paper stands, none: it has no line. */
export function wvConnTies(ties: ReadonlyArray<{ from: string; to: string }>, at: (key: string) => { x: number; y: number } | undefined | null): WvCvBox[] {
    return ties.flatMap((t) => {
        const a = at(t.from), b = at(t.to), n = a && b ? Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8) : 0;
        return Array.from({ length: Math.max(0, n - 1) }, (_x, i) => ({ x: a!.x + (b!.x - a!.x) * (i + 1) / n - 1, y: a!.y + (b!.y - a!.y) * (i + 1) / n - 1, w: 2, h: 2 }));
    });
}
