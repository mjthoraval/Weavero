// The one click rule of Weavero's filter tiles, chips and pills, whatever keeps their state (two lists, two sets, a map,
// true / false / null). A value is shown only ("in"), excluded ("out") or neither (null):
//   - a click shows only it, or lets go of what it is;
//   - Alt+click excludes it, or takes the exclusion away.
// On an EXCLUDED value the two are one gesture: it comes back, the other exclusions stay, and it does not become "show
// only" (MJT 2026-12-30; before, a plain click did that). A funnel never writes this rule again: it calls one of these,
// or asks `wvTriHides` when its state has a shape of its own (years, the Outline tab's tiles). Guard: tri-state.unit.ts,
// excluded-click.spec.js.

export type WvTri = "in" | "out" | null;
/** The press: false a click, true Alt+click; "turn": the value goes to the other side (Alt+click on the pill of a picked
 *  or excluded value). */
export type WvTriHow = boolean | "turn";

/** Does the press act on the exclusion? Always, on an excluded value (`out`). */
export const wvTriHides = (out: boolean, alt: boolean): boolean => out || alt;

export function wvTriNext(was: WvTri, how: WvTriHow): WvTri {
    if (how === "turn") return was === "in" ? "out" : "in";
    if (wvTriHides(was === "out", how)) return was === "out" ? null : "out";
    return was === "in" ? null : "in";
}

/** The same for an on/off tile: true only those that have it, false only those that do not, null neither. */
export function wvTriFlag(cur: boolean | null | undefined, how: WvTriHow): boolean | null {
    const next = wvTriNext(cur === true ? "in" : cur === false ? "out" : null, how);
    return next === null ? null : next === "in";
}

/** The two lists of a filter after a press on `v`; the given ones are not changed. `alone`: one direction at a time, a
 *  value chosen clears the excluded ones and the other way round (what a row has one of: a color, a file type). */
export function wvTriLists<T>(v: T, inc: Iterable<T>, exc: Iterable<T>, how: WvTriHow, alone = false): { inc: T[]; exc: T[] } {
    const I = [...inc], E = [...exc], next = wvTriNext(I.includes(v) ? "in" : E.includes(v) ? "out" : null, how);
    const less = (l: T[], other: boolean): T[] => (alone && other ? [] : l.filter((x) => x !== v));
    return { inc: next === "in" ? [...less(I, false), v] : less(I, next === "out"), exc: next === "out" ? [...less(E, false), v] : less(E, next === "in") };
}

/** The same in two sets, changed in place. */
export function wvTriSets<T>(v: T, inc: Set<T>, exc: Set<T>, how: WvTriHow): void {
    const next = wvTriNext(inc.has(v) ? "in" : exc.has(v) ? "out" : null, how);
    inc.delete(v);
    exc.delete(v);
    if (next) (next === "in" ? inc : exc).add(v);
}

/** The same in a map of "include" / "exclude", changed in place. */
export function wvTriMap<K>(map: Map<K, string>, k: K, how: WvTriHow): void {
    const was = map.get(k), next = wvTriNext(was === "include" ? "in" : was === "exclude" ? "out" : null, how);
    if (next) map.set(k, next === "in" ? "include" : "exclude"); else map.delete(k);
}
