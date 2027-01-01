// Lines that give way until they fit, measured together.
//
// Each such line tries its shapes in order and reads its widths after each: write, read, write, read. A read after a write has Gecko lay the
// window out there and then, 20 to 50 ms each beside an open PDF; the lines of one Connections section did that 7 to 12 times in a switch of
// tab (recordings of 2026-12-30). Together, all are written, then all are read: one layout for a shape, however many lines there are.
//
// Guards: test/unit/fit-once.unit.ts, test/connections-section.spec.js "drawn in one go".

/** `put(s)`: the shape `s`, of `steps`, the fullest first. `over`: it does not fit (never asked of the last). `can`: is there anything to
 *  measure, asked before a shape is put; a line without it always has. `to`: the shape that fits, told by what is laid out now that `s` is
 *  too wide, where that is sure: it is put without another layout; `s` where it is not. */
export interface WvFitSteps { steps: number; put: (s: number) => void; over: () => boolean; can?: () => boolean; to?: (s: number) => number }

interface Together { fits: Map<Element, WvFitSteps>; late: Map<Element, () => void> }
let now: Together | null = null;

/** One that fails stays as it is, and the others are done. */
const safe = (go: () => boolean | void): boolean => { try { return !!go(); } catch (e) { Zotero.logError(e as Error); return false; } };

function run(fits: WvFitSteps[]): void {
    // Written before the first read, so that one layout has them all.
    for (const f of fits) if (!f.can) safe(() => f.put(0));
    let left = fits.filter((f) => !f.can || safe(f.can));
    for (let s = 0; left.length; s++) {
        for (const f of left) if (s || f.can) safe(() => f.put(s));
        const known: Array<[WvFitSteps, number]> = [];
        left = left.filter((f) => {
            if (s + 1 >= f.steps || !safe(f.over)) return false;
            let to = s;
            if (f.to) safe(() => { to = f.to!(s); });
            if (to > s) known.push([f, to]);
            return to <= s;
        });
        // Written once all is read.
        for (const [f, to] of known) safe(() => f.put(to));
    }
}

/** Fits `el`: at once, or with the others of wvFitTogether, once, as it was asked last. */
export function wvFit(el: Element, f: WvFitSteps): void {
    if (now) now.fits.set(el, f); else run([f]);
}

/** `go`, which measures what is in `el`: at once, or after the lines of wvFitTogether, which have it laid out. */
export function wvFitLate(el: Element, go: () => void): void {
    if (now) now.late.set(el, go); else go();
}

/** What waits, now: before something that needs it done. */
export function wvFitNow(): void {
    const was = now;
    if (!was) return;
    now = null;
    try {
        run(Array.from(was.fits.values()));
        for (const go of was.late.values()) safe(go);
    }
    finally { was.fits.clear(); was.late.clear(); now = was; }
}

/** `go`, and then all that it asked to fit, together. */
export function wvFitTogether<T>(go: () => T): T {
    if (now) return go();
    now = { fits: new Map(), late: new Map() };
    try { const r = go(); wvFitNow(); return r; }
    finally { now = null; }
}
