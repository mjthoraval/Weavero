// Where a box of words, or the card, goes beside a dot of the Connections window's map (modules/connections-round.ts). Pure: no document.

import type { WvCvBox, WvCvDot } from "./conn-view";

/** `p`: the dot; `w`, `h`: the box; `in_`: where it may be; `free`: what it never covers, the papers in the center and their names; `points`: what it
 *  covers as little as it can; `card`: the card that is up; `over`: would it lie there over the name the pointer is on? `head`: the room of `in_` above
 *  this y, the window's title and search, is the last it takes: when it would lie on `free`, the card or the dot itself everywhere under it. */
export interface WvConnBesideAsk {
    p: WvCvDot; w: number; h: number; in_: { left: number; top: number; right: number; bottom: number };
    free: WvCvBox[]; points: Array<[number, number]>; card: WvCvBox | null; over: (x: number, y: number) => boolean; head?: number;
}

/** Its left and top. Third: when it covers one of `free` wherever it goes, how wide the room beside them all is; else 0.
 *  It stands beside the dot, where it covers the fewest of `points` there. Farther off only when no place there will do (each lies on `free`, on the card
 *  or on the dot itself), and then as near as it can: a box far from its dot says nothing of whose it is (MJT 2026-12-31, "Positioning ... feel strange"). */
export function wvConnBeside({ p, w, h, in_, free, points, card: c, over, head = in_.top }: WvConnBesideAsk): [number, number, number] {
    const far = p.r + 10, meets = (b: WvCvBox, x: number, y: number): boolean => b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y;
    const ends = free.length ? [Math.min(...free.map((b) => b.x)), Math.min(...free.map((b) => b.y)), Math.max(...free.map((b) => b.x + b.w)), Math.max(...free.map((b) => b.y + b.h))] : null;
    let best: [number, number] = [in_.left + 4, in_.top + 4], least = Infinity;
    const look = (places: Array<[number, number]>, off: boolean, top: number): void => {
        for (const [x0, y0] of places) {
            const x = Math.max(in_.left + 4, Math.min(in_.right - w - 4, x0)), y = Math.max(top + 4, Math.min(in_.bottom - h - 4, y0));
            const own = (p.x + p.r > x - 2 && p.x - p.r < x + w + 2 && p.y + p.r > y - 2 && p.y - p.r < y + h + 2) || over(x, y);
            const hit = (own ? OWN : 0) + (c && meets(c, x, y) ? CARD : 0) + FREE * free.filter((b) => meets(b, x, y)).length
                + (off ? Math.hypot(Math.max(x - p.x, 0, p.x - x - w), Math.max(y - p.y, 0, p.y - y - h)) : points.filter(([a, b]) => a > x && a < x + w && b > y && b < y + h).length);
            if (hit < least) { least = hit; best = [x, y]; }
        }
    };
    // Too high for the room under it, it has all of it.
    for (const top of head > in_.top && h + 8 <= in_.bottom - head ? [head, in_.top] : [in_.top]) {
        if (least < OWN) break;
        look([[p.x - w / 2, p.y + far], [p.x - w / 2, p.y - far - h], [p.x + far, p.y - h / 2], [p.x - far - w, p.y - h / 2], [p.x + far, p.y + far], [p.x - far - w, p.y + far], [p.x + far, p.y - far - h], [p.x - far - w, p.y - far - h]], false, top);
        // As near as it can: against the dot, the map's edges, or what is in its way. Nor is it under the card that is up.
        if (least < OWN || !(ends || c)) continue;
        const by = [...free, ...(c ? [c] : [])];
        const xs = [p.x - w / 2, p.x + far, p.x - far - w, in_.left, in_.right, ...by.flatMap((b) => [b.x + b.w + 6, b.x - 6 - w])], ys = [p.y - h / 2, p.y + far, p.y - far - h, top, in_.bottom, ...by.flatMap((b) => [b.y + b.h + 6, b.y - 6 - h])];
        look(xs.flatMap((x) => ys.map((y): [number, number] => [x, y])), true, top);
    }
    return [...best, ends && least >= FREE ? Math.max(in_.right - ends[2], ends[0] - in_.left) - 10 : 0];
}
/** What a place costs that lies on the dot or the name under the pointer, on the card that is up, on a paper in the center: each more than all that
 *  counts one by one, the points of some hundred lines or the px to the dot. */
const OWN = 1e5, CARD = 1e7, FREE = 1e8;

/** Lines between papers, as small boxes along them; `at`: where a paper stands, none: it has no line. */
export function wvConnTies(ties: ReadonlyArray<{ from: string; to: string }>, at: (key: string) => { x: number; y: number } | undefined | null): WvCvBox[] {
    return ties.flatMap((t) => {
        const a = at(t.from), b = at(t.to), n = a && b ? Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8) : 0;
        return Array.from({ length: Math.max(0, n - 1) }, (_x, i) => ({ x: a!.x + (b!.x - a!.x) * (i + 1) / n - 1, y: a!.y + (b!.y - a!.y) * (i + 1) / n - 1, w: 2, h: 2 }));
    });
}
