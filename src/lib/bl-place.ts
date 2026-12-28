// Where the files, notes and annotations that links know sit: under which item, in the bin or not. The counts of links
// and backlinks take them in under their item (modules/backlinks.ts _wvBlTargetsUnder, _wvLkSourcesUnder), so one put
// in the bin, put back or moved changes them though no link changed (review of 26 Dec 2026, J17).

export interface WvBlKnown {
    byTarget: Map<string, unknown>;
    bySource: Map<number, unknown>;
    outBySource: Map<number, unknown>;
    extBySource: Map<number, unknown>;
    /** The place last seen of each. */
    places?: Map<number, string>;
}

export interface WvBlPlaced {
    id: number; key: string; libraryID: number; deleted: boolean; parentItemID: number | false | undefined;
    isRegularItem(): boolean; isFileAttachment(): boolean; getAnnotations(includeTrashed?: boolean): WvBlPlaced[];
}

/** Whether a link leads to `item` or is written in it. */
function known(ix: WvBlKnown, item: WvBlPlaced): boolean {
    return ix.byTarget.has(item.libraryID + "/" + item.key) || ix.bySource.has(item.id) || ix.outBySource.has(item.id) || ix.extBySource.has(item.id);
}

/** Whether `item`, just saved, sits elsewhere than when last seen, and the counts must follow: only for one that links
 *  know, itself or an annotation in it. Not seen before: yes, once. */
export function wvBlMoved(ix: WvBlKnown, item: WvBlPlaced): boolean {
    if (item.isRegularItem()) return false;
    if (!known(ix, item) && !(item.isFileAttachment() && item.getAnnotations(true).some((a) => known(ix, a)))) return false;
    const places = ix.places || (ix.places = new Map<number, string>()), now = (item.parentItemID || "") + (item.deleted ? " bin" : "");
    if (places.get(item.id) === now) return false;
    places.set(item.id, now);
    return true;
}
