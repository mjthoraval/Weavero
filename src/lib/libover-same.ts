// The same papers in another reading of the libraries. A page remembers a paper by its first item; that one changes when copies are merged, when it
// goes to the trash, or when My Library gets a copy of a group's paper. Pure.

import type { WvLoIndex } from "./libover-types";

/** The papers `ids`, each told by its first item in `from` (null: by any of its items), by their first items in `to`. One that `to` does not have keeps its own. */
export function wvLoSame(from: Pick<WvLoIndex, "ids"> | null, to: Pick<WvLoIndex, "ids">, ids: readonly number[]): number[] {
    if (!ids.length) return [];
    const want = new Set(ids), of: Map<number, number> = new Map(ids.map((id) => [id, id]));
    if (from) for (const l of from.ids) if (want.has(l[0])) for (const id of l) of.set(id, l[0]);
    const now: Map<number, number> = new Map();
    // Its own first item before another copy of it: two papers may have been one.
    for (const l of to.ids) for (const id of l) { const was = of.get(id); if (was !== undefined && (id === was || !now.has(was))) now.set(was, l[0]); }
    return Array.from(new Set(ids.map((id) => now.get(id) ?? id)));
}
