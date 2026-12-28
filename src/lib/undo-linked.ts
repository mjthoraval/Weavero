// The linked halves of one gesture in the undo histories (modules/undo.ts). A bookmark moved
// between the library and a document is one step in each of the two lists, with one group
// number. When one half leaves a history for good, the other must not stay on offer: run
// alone, it takes the bookmark out of one list and puts it in none (rolling review I1,
// 2026-12-27; guards test/unit/undo-linked.unit.ts, test/bookmark-transfer.spec.js).

/** One list's undone steps, or its done ones, the next to run last. */
export interface WvLinkedStack<S> { scope: string; steps: S[] }

/** Take out of `steps`, from the top down: the steps `first` names, and with each the steps
 *  below it that need it gone first: those that touch an entry it touches, and so on down (the
 *  rule of _wvUndoRequiredAbove). `idsOf` null = unknown: such a step needs all that is above
 *  it, and all below need it. `above`: a step that has already left, just above these.
 *  Returns what was taken out. */
function takeOut<S>(steps: S[], first: (s: S) => boolean, idsOf: (s: S) => string[] | null, top = steps.length, above?: S): S[] {
    const out: S[] = [], touched = new Set<string>();
    let begun = false, all = false;
    const left = (ids: string[] | null) => {
        begun = true;
        if (ids) for (const x of ids) touched.add(x);
        else all = true;
    };
    if (above) left(idsOf(above));
    for (let i = Math.min(top, steps.length) - 1; i >= 0; i--) {
        const s = steps[i], hit = first(s);
        if (!hit && !begun) continue;
        const ids = idsOf(s);
        if (!hit && !all && ids && !ids.some(x => touched.has(x))) continue;
        steps.splice(i, 1);
        out.push(s);
        left(ids);
    }
    return out;
}

/** `step` failed and has left `steps`, where it was at `index`: take out the older ones that
 *  need it. Returns them. */
export function wvUndoTakeNeeding<S>(steps: S[], index: number, step: S, idsOf: (s: S) => string[] | null): S[] {
    return takeOut(steps, () => false, idsOf, index, step);
}

/** `gone` left their lists: take their other halves out of the other `stacks` (changed in
 *  place), with the steps that need those, and the other halves of these in turn. Steps of one
 *  gesture that are all in one list are no halves and stay. Returns what was taken out. */
export function wvUndoDropLinked<S extends { groupId?: string }>(stacks: Array<WvLinkedStack<S>>, gone: Array<{ scope: string; step: S }>, idsOf: (s: S) => string[] | null): S[] {
    const out: S[] = [], todo = gone.slice();
    for (let n = 0; n < todo.length; n++) {
        const { scope, step } = todo[n], g = step.groupId;
        if (!g || !stacks.some(k => k.scope !== scope && k.steps.some(s => s.groupId === g))) continue;
        for (const k of stacks) {
            for (const s of takeOut(k.steps, x => x.groupId === g, idsOf)) { out.push(s); todo.push({ scope: k.scope, step: s }); }
        }
    }
    return out;
}
