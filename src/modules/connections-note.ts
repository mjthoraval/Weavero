// The one line that lies over a map of connections-round.ts, and where: at the top, or as near to it as it covers no dot.
import { wvCmClear, WV_CM_MID_H } from "../lib/conn-map";
import type { WvCvBox, WvCvDot } from "../lib/conn-view";

/** Places and sizes in a map `by` times larger, as in one of the first size: names of lib/conn-map.ts's height are placed there. */
export const wvConnSmall = <T extends { x: number; y: number; r?: number; w?: number; h?: number }>(o: T, by: number): T => (by === 1 ? o : { ...o, x: o.x / by, y: o.y / by, ...(o.r === undefined ? {} : { r: o.r / by }), ...(o.w === undefined ? {} : { w: o.w / by }), ...(o.h === undefined ? {} : { h: o.h / by }) });

/** `el` at its place, on none of `dots` nor on the middle's name `mid`; `k`: how many times larger what is written is. */
export function wvConnNotePut(el: HTMLElement, dots: WvCvDot[], mid: WvCvBox, k: number, box: { w: number; h: number }): WvCvBox {
    const wide = el.offsetWidth;
    // The middle's name as a row of dots.
    const name = Array.from({ length: Math.ceil(mid.w / 10) + 1 }, (_x, i) => ({ x: mid.x + Math.min(mid.w, i * 10), y: mid.y + 8 * k, r: 9 * k }));
    const best = wvCmClear({ x: box.w / 2 / k, y: 0, r: 0 }, wide / k, [...dots, ...name].map((d) => wvConnSmall(d, k)), { w: box.w / k, h: box.h / k });
    const at = { x: best.x * k, y: best.y * k, w: wide, h: WV_CM_MID_H * k };
    el.style.left = Math.round(at.x * 10) / 10 + "px";
    el.style.top = Math.round(at.y * 10) / 10 + "px";
    return at;
}
