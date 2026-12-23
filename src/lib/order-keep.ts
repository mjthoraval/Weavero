// A manual order edited through a list that shows only part of it: a filter
// or a search hides rows, and the order stored must keep the hidden ones where
// they were. Pure; tests: test/unit/order-keep.unit.ts.

/** The whole order as the list shows it: `base` (every key, in the order in
 *  force) with the `visible` keys in the order the list has them. A hidden key
 *  keeps its slot; a visible key `base` does not know goes right after the
 *  visible one before it (first when there is none). No key twice. */
export function wvOrderWhole(base: string[], visible: string[]): string[] {
    const shown = [...new Set(visible)];
    const all = [...new Set(base)];
    const known = new Set(all);
    const inBase = shown.filter((k) => known.has(k));
    const isShown = new Set(shown);
    let next = 0;
    const out = all.map((k) => (isShown.has(k) ? inBase[next++] : k));
    shown.forEach((k, i) => {
        if (!known.has(k)) out.splice(i ? out.indexOf(shown[i - 1]) + 1 : 0, 0, k);
    });
    return out;
}

/** `order` with `key` moved right before or right after `target`. Unchanged
 *  when either is not in it, or they are the same. */
export function wvOrderMove(order: string[], key: string, target: string, before: boolean): string[] {
    if (key === target || !order.includes(key) || !order.includes(target)) return order.slice();
    const out = order.filter((k) => k !== key);
    out.splice(out.indexOf(target) + (before ? 0 : 1), 0, key);
    return out;
}
