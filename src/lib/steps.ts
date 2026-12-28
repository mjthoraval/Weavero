// Work that may pause: a generator that yields where it can stop for a moment. The same code runs in one go
// (wvStepsNow) or a slice at a time, the caller letting the window breathe between two (refslices353, 2026-12-27).

export type WvSteps<T> = Generator<void, T, void>;

/** Every step of `g`, in one go. */
export function wvStepsNow<T>(g: WvSteps<T>): T {
    for (;;) { const r = g.next(); if (r.done) return r.value; }
}

/** The steps of `g`, `rest` awaited whenever `ms` have passed since the last one; undefined, the work left there, once
 *  `rest` says false. */
export async function wvStepsPaced<T>(g: WvSteps<T>, ms: number, rest: () => Promise<boolean>): Promise<T | undefined> {
    for (let t = Date.now(); ;) {
        const r = g.next();
        if (r.done) return r.value;
        if (Date.now() - t < ms) continue;
        if (!(await rest())) { g.return(undefined as T); return undefined; }
        t = Date.now();
    }
}
