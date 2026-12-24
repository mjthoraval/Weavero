// What Show in Library selects for several publications of a researcher page (people-wtable.ts, issue #86;
// popwin140 cut 2). Zotero's ZoteroPane.selectItems shows ONE library (collectionTree.jsx selectItems selects the
// first item's library, then the items it holds there): the items picked are one library's. Pure:
// test/unit/people-pick.unit.ts.

/** The items to select for publications `rows` (each with its copies' item ids): the library that holds the most of
 *  them (My Library, `userLib`, on a tie; else the first met), one copy per publication there (its first). `libOf`
 *  gives an item's library (null: no such item). */
export function wvPpLibPick(rows: ReadonlyArray<{ ids: number[] | null }>, libOf: (id: number) => number | null, userLib: number): number[] {
    const per = new Map<number, number[]>();
    for (const r of rows) {
        const done = new Set<number>();
        for (const id of r.ids || []) {
            const l = libOf(id);
            if (l == null || done.has(l)) continue;
            done.add(l);
            let a = per.get(l);
            if (!a) { a = []; per.set(l, a); }
            a.push(id);
        }
    }
    let best: number | null = null;
    for (const [l, ids] of per) {
        if (best == null) { best = l; continue; }
        const n = (per.get(best) as number[]).length;
        if (ids.length > n || (ids.length === n && l === userLib)) best = l;
    }
    return best == null ? [] : (per.get(best) as number[]).slice();
}
