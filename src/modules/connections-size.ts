// Module: the map of the Connections window while the window gets another size (connections-round.ts WvConnMap.resized): the scene it
// last stood with, at the new size (lib/conn-size.ts), and the words on it, which go along in the same frame.

import { wvCrInside, wvCrOther } from "../lib/conn-size";
import type { WvCrSize } from "../lib/conn-size";
import type { WvCmName } from "../lib/conn-map";
import type { WvCvBox, WvCvDot } from "../lib/conn-view";
import type { WvConnScene } from "./connections-round";

/** `S`, a scene for a map of the size `was`, for one of the size `now`. */
export function wvConnSceneAt(S: WvConnScene, was: WvCrSize, now: WvCrSize): WvConnScene {
    const o = wvCrOther({ hub: S.hub, X: S.X, Y: S.Y, flat: !!S.lanes, top: S.apart && S.apart.lane ? S.apart.wide : 0 }, was, now), out = new Set(S.apart ? S.apart.own : []), dx = o.hub.x - S.hub.x, dy = o.hub.y - S.hub.y;
    const lanes = S.lanes, L = lanes && {
        ...lanes, bands: lanes.bands.map((b) => ({ ...b, top: o.at(0, b.top).y, bottom: o.at(0, b.bottom).y })), years: lanes.years.map((y) => ({ ...y, x: o.at(y.x, 0).x })), now: lanes.now === null ? null : o.at(lanes.now, 0).x,
        ...(lanes.span ? { span: { ...lanes.span, at: (year: number): number => o.at(lanes.span!.at(year), 0).x } } : {}),
    };
    // Several papers in the center stay together, as large; by the years each is at its own.
    const seeds = S.seeds && {
        ...S.seeds, count: S.seeds.count && { ...S.seeds.count, box: { ...S.seeds.count.box, x: S.seeds.count.box.x + dx, y: S.seeds.count.box.y + dy } },
        all: S.seeds.all.map((s) => { const p = lanes ? o.at(s.x, s.y) : { x: s.x + dx, y: s.y + dy }; return { ...s, ...p, box: s.box && { ...s.box, x: s.box.x + p.x - s.x, y: s.box.y + p.y - s.y } }; }),
    };
    return { ...S, hub: o.hub, X: o.X, Y: o.Y, lanes: L, seeds, spots: S.spots.map((s, i) => ({ ...s, ...o.at(s.x, s.y, out.has(i)), r: Math.max(Math.min(1.6, s.r), s.r * o.r) })) };
}

/** What is written on a map as it stood at one size: the groups' words, the papers' names from their dots, the middle's name from the middle. */
export interface WvConnWritten extends WvCrSize { words: Map<number, WvCvBox>; names: Array<WvCmName & { dx: number; dy: number }>; mid: { x: number; y: number } }
export function wvConnWritten(size: WvCrSize, words: Map<number, WvCvBox> | null, names: WvCmName[], at: ReadonlyMap<string, WvCvDot>, mid: WvCvBox, hub: { x: number; y: number }): WvConnWritten {
    return { ...size, words: new Map(words || []), names: names.flatMap((n) => { const p = at.get(n.key); return p ? [{ ...n, dx: n.x - p.x, dy: n.y - p.y }] : []; }), mid: { x: mid.x - hub.x, y: mid.y - hub.y } };
}
/** The groups' words at the size `now`: with the dots of the scene `S` (at the size of `o`), or, zoomed, with the map. */
export function wvConnWordsAt(o: WvConnWritten, S: WvConnScene, zoomed: boolean, now: WvCrSize): Map<number, WvCvBox> {
    const to = zoomed ? null : wvCrOther({ hub: S.hub, X: S.X, Y: S.Y, flat: !!S.lanes, top: 0 }, o, now);
    return new Map(Array.from(o.words, ([i, b]): [number, WvCvBox] => { const x = b.x + b.w / 2, y = b.y + b.h / 2; return [i, wvCrInside(b, to ? to.at(x, y) : { x: x * now.w / o.w, y: y * now.h / o.h }, now)]; }));
}
