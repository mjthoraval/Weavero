// lib/jump-room -- the room a jump adds under a list (modules/jump-room.ts), in px. Pure.
// Guard: test/unit/jump-room.unit.ts.

/** The room under a list `base` px high that lets a view `view` px high stand at `top`. Rounded up:
 *  a scroll box's sizes are whole px, so a room short of a fraction would leave the row that much low. */
export function wvJrNeed(top: number, view: number, base: number): number {
    const n = top + view - base;
    return Number.isFinite(n) && n > 0 ? Math.ceil(n) : 0;
}

/** The room after a scroll by hand: what is still needed, never more than there was. */
export function wvJrMelt(room: number, need: number): number {
    return Math.max(0, Math.min(room, need));
}

/** After the items list of a jump has loaded: the row at the top put there once more? Only when the tree changed under
 *  it (`rebuilt`: other rows; `from` / `to`: its index then and now), never over the user's own scroll. */
export function wvJrAgain(o: { rebuilt: boolean; from: number; to: number; scrolled: boolean }): boolean {
    if (o.to < 0) return false;
    return o.rebuilt || (o.from !== o.to && !o.scrolled);
}

/** What the items view under a held copy says at one look (jump-room.ts _wvJrStill). `load`: the promise of its last load,
 *  another object for each (itemTree.jsx `_itemTreeLoadingDeferred`); `loading`: not kept yet; `says`: Zotero's message is on
 *  show; `apart`: the view is of another place than the tree's row. */
export interface WvJrSeen { apart: boolean; load: object | null | undefined; loading: boolean; says: boolean }

/** Are the two panes under a held copy still of two places? After two quick clicks Zotero loads the first place, and at the
 *  start of the second it says that one's name with the first one's list still drawn, until its "Loading items…" is: the
 *  message is drawn after the load has begun, and before it, for a feed, the columns are read (collectionViewItemTree.jsx
 *  setCollectionTreeRows). So, once seen apart, they are together only when a message is there, or the list of a load begun
 *  since; and then for good, until seen apart again. Asked at each look: one for each hold. */
export class WvJrTwo {
    private last: object | null = null;

    stay(s: WvJrSeen): boolean {
        if (s.apart) { this.last = s.load || null; return true; }
        if (this.last && (s.says || (!s.loading && s.load !== this.last))) this.last = null;
        return !!this.last;
    }
}
