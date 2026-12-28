// Which papers of the Connections window's map have their name written, how many, and which names stay (modules/connections-round.ts). Where
// beside its dot a name goes: lib/conn-map.ts, wvCmNames. Pure: no document.

import { wvCmFirst, wvCmKeep } from "./conn-map";
import type { WvCmName, WvCmPlace } from "./conn-map";

interface WvCnSpot { key: string; n: number; r: number; way: number; x: number; y: number }

/** `l`, those that matter most first, as it is, but for papers of the same number (and size): each of them the farthest from those before it and
 *  from `done`, so that their names stand all over the map (MJT 2026-12-27, "Why only the first few get a name?"). So for the first
 *  `most` of `l`; the rest as they are. */
export function wvCnSpread<T extends { n: number; r: number; x: number; y: number }>(l: T[], done: Array<{ x: number; y: number }> = [], most = 80): T[] {
    const out: T[] = [], far = (a: { x: number; y: number }, b: { x: number; y: number }): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    for (let i = 0, j = 0; i < l.length && out.length < most; i = j) {
        while (j < l.length && l[j].n === l[i].n && l[j].r === l[i].r) j++;
        const run = l.slice(i, j), before = [...done, ...out], off = run.map((s) => before.reduce((d, o) => Math.min(d, far(o, s)), Infinity));
        for (let k = 0; k < run.length && out.length < most; k++) {
            let b = 0;
            for (let m = 1; m < run.length; m++) if (off[m] > off[b]) b = m;
            const s = run[b];
            out.push(s);
            off[b] = -1;
            run.forEach((o, m) => { if (off[m] >= 0) off[m] = Math.min(off[m], far(o, s)); });
        }
    }
    const has = new Set(out);
    return [...out, ...l.filter((s) => !has.has(s))];
}

/** How many names a map has at the most: `base` when all of it is in sight; as it gets larger soon every one that has room. */
export function wvCnMost(base: number, zoom: number, flat: boolean): number { return Math.round(base * zoom ** (flat ? 2 : 3)); }

/** What is to be named. `of`: the whole map it is seen on, one object as long as only the view moves; `what()`: what tells it from another; `sight`: what
 *  is in sight, and how; `all`: the papers that may have a name; `hold`: the numbers are still coming in; `some`: only the papers lit. */
export interface WvCnAsk<T> { of: unknown; what: () => string; sight: string; all: T[]; zoom?: number; flat: boolean; hold: boolean; some: boolean; base: number }
export interface WvCnSay<T> { order: T[]; most: number; at: (key: string) => WvCmPlace | undefined; done: (names: WvCmName[]) => void }

/** The names last written with nothing pointed at, and for what. */
export class WvCnNames {
    private was: { what: string; sight: string; hold: boolean; names: Map<string, WvCmPlace | undefined> } = { what: "", sight: "", hold: false, names: new Map() };
    private map: { of: unknown; what: string } = { of: null, what: "" };

    /** Where the names stand that a map larger or moved keeps, by paper: what else is written leaves them their places. */
    there(q: { of: unknown; what: () => string; zoom?: number }): Map<string, WvCmPlace | undefined> {
        if (this.map.of !== q.of) this.map = { of: q.of, what: q.what() };
        return q.zoom && this.was.what === this.map.what ? this.was.names : new Map();
    }

    choose<T extends WvCnSpot>(q: WvCnAsk<T>): WvCnSay<T> {
        const has = this.there(q), was = this.was, what = this.map.what, first = wvCmFirst(q.all), hold = q.hold && !q.some, keep = Array.from(was.names.keys());
        // Drawn like this already: those names alone. The first time: those there are, others where they leave room. After what the reader did: anew.
        const same = hold && was.hold && was.sight === q.sight && keep.length > 0;
        // The same map, larger or moved: a name in sight stays, those that matter most before the others when there is room for fewer.
        const there = q.some ? [] : first.filter((s) => has.has(s.key));
        const few = first.length && first[0].n === first[first.length - 1].n ? first.filter((s) => s.way & 2).slice(0, 4) : [];
        const order = same || (hold && !was.hold) ? wvCmKeep(first, keep, same) : [...there, ...few.filter((s) => !there.includes(s)), ...wvCnSpread(first.filter((s) => !few.includes(s) && !there.includes(s)), [...there, ...few])];
        return {
            order, most: wvCnMost(q.base, q.zoom || 1, q.flat), at: (key) => (q.some ? undefined : has.get(key)),
            done: (names) => { if (!q.some && !same) this.was = { what, sight: q.sight, hold, names: new Map(names.map((n) => [n.key, n.at])) }; },
        };
    }
}
