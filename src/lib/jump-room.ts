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
