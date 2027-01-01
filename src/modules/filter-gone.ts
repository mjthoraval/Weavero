// The collections and saved searches of a filter that are gone, taken out of it (filter.ts _wvFilterDropGone, for every window).
// Only what is known to be gone goes: in the trash, or an id Zotero does not know. Guard: test/filter-source-gone.spec.js.
type Lists = { [list: string]: unknown };

/** Zotero's get() gives false for an id it does not know, and throws for one it knows and has not loaded yet (a library not read since
 *  the start; xpcom/data/dataObjects.js): that one stays. */
const known = (there: (id: number) => boolean) => (id: number): boolean => {
    try { return there(id); }
    catch (e) { if ((e as Error).name !== "UnloadedDataException") Zotero.logError(e as Error); return true; }
};
const coll = known((id) => {
    let c = Zotero.Collections.get(id);
    // In a collection that is in the trash: out of sight with it.
    while (c && !c.deleted && c.parentID) c = Zotero.Collections.get(c.parentID);
    return !!c && !c.deleted;
});
const search = known((id) => { const s = Zotero.Searches.get(id); return !!s && !s.deleted; });

/** Takes them out of the filter state `st`; true when there was one. */
export function wvFilterStateGone(st: Lists | null | undefined): boolean {
    if (!st) return false;
    let gone = false;
    for (const [k, there] of [["collections", coll], ["collectionsExclude", coll], ["savedSearches", search], ["savedSearchesExclude", search]] as const) {
        const l = st[k] as number[] | undefined, left = l && l.filter(there);
        if (l && left && left.length < l.length) { st[k] = left; gone = true; }
    }
    return gone;
}
