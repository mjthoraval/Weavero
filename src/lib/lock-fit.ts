// The one fit of locked parts, pure (no DOM): the item pane's locked sections (pane-lock.ts
// `_wvPaneLockPlace`) and the collections column's locked tabs (left-tabs lock plan 2026-12-06,
// step 1: "one fit, shared"). Heights in, heights out; the caller reads the DOM first and writes
// the results last (src-ts-dom.md, reads before writes). Guard: test/unit/lock-fit.unit.ts.

/** One locked part as the fit sees it: `want` its remembered height; `closed` its header's
 *  height when it is closed or folded (it then keeps that height and is counted first). */
export interface WvLockFitPart {
    want: number;
    closed?: number | null;
}

export interface WvLockFitInput {
    /** The container's height. */
    container: number;
    /** The room kept for the part that scrolls or switches (pane-lock PL_ROOM). */
    room: number;
    /** The least height of an open part, while there is room for it (pane-lock PL_MIN_H). */
    floor: number;
    parts: WvLockFitPart[];
    /** The index of the part being dragged, if any, and the height the pointer asks for it. */
    dragged?: number | null;
    dragH?: number | null;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Each part's height, in the parts' order. The open parts take their remembered heights; when
 *  they do not fit in the container less `room` (the closed ones' headers counted first), they
 *  shrink in proportion, each to the floor at least -- the floor itself shrinks to an equal share
 *  when even the floors do not fit. A dragged open part follows the pointer, between the floor and
 *  what leaves the others their floor; the others share the rest in proportion. */
export function wvLockFit(input: WvLockFitInput): number[] {
    const parts = Array.isArray(input.parts) ? input.parts : [];
    const out: number[] = parts.map(() => 0);
    const open: number[] = [];
    let closedSum = 0;
    parts.forEach((p, i) => {
        if (p && p.closed != null && Number.isFinite(p.closed)) {
            out[i] = num(p.closed);
            closedSum += out[i];
        }
        else open.push(i);
    });
    const avail = Math.max(0, num(input.container) - num(input.room) - closedSum);
    const floor = open.length ? Math.max(0, Math.min(num(input.floor), avail / open.length)) : 0;
    const want = (i: number) => Math.max(0, num(parts[i] && parts[i].want));
    const fit = (list: number[], room: number) => {
        let sum = 0;
        for (const i of list) sum += want(i);
        const k = sum > room && sum > 0 ? Math.max(0, room) / sum : 1;
        for (const i of list) out[i] = Math.round(Math.max(floor, want(i) * k));
    };
    const d = typeof input.dragged === "number" && open.includes(input.dragged) && num(input.dragH) > 0 ? input.dragged : null;
    if (d !== null) {
        const others = open.filter((i) => i !== d);
        const hd = Math.round(Math.max(floor, Math.min(num(input.dragH), avail - floor * others.length)));
        out[d] = hd;
        fit(others, avail - hd);
    }
    else fit(open, avail);
    return out;
}

/** Where each part sits in a container of height `ch`: the top parts stacked from the top in
 *  their order, the bottom ones from the bottom (the last one lowest). `above` / `below` are the
 *  two groups' totals (pane-lock writes `above` as the scroller's inset). */
export function wvLockPlace(ch: number, parts: Array<{ h: number; top: boolean }>): {
    places: Array<{ top: number; bottom: number }>;
    above: number;
    below: number;
} {
    const places: Array<{ top: number; bottom: number }> = parts.map(() => ({ top: 0, bottom: 0 }));
    let below = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
        if (parts[i].top) continue;
        const h = num(parts[i].h);
        const top = ch - below - h;
        places[i] = { top, bottom: ch - top - h };
        below += h;
    }
    let above = 0;
    for (let i = 0; i < parts.length; i++) {
        if (!parts[i].top) continue;
        const h = num(parts[i].h);
        places[i] = { top: above, bottom: ch - above - h };
        above += h;
    }
    return { places, above, below };
}
