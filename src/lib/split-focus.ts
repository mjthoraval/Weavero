// The focus in a side of a split when another window comes in front, and when Zotero is back in front.
//
// A focus landing in a side selects its tab (tab-split.ts _wvTabSplitWirePanel). A target opened beside the library is
// selected while the focus is still in the items list, until its reader has loaded. Leaving Zotero then and coming
// back gives the focus to the list again (Gecko, on the window's activation): no move into that side, and it selected
// the library in the target's place. Guard: test/split-focus-back.spec.js.
//
// Zotero gives the focus to what a tab shows a moment after its selection (reader.js focus(): once the reader is ready;
// tabs.js "refocus", in a task of its own). On a busy computer it landed in a side left meanwhile and selected it again;
// the other side's own late focus did the same, and the two sides went on changing places by themselves (2026-12-27).
// Such a focus selects nothing now, and goes back to the side selected. Guard: test/split-focus-late.spec.js.

/** Per window: what had the focus when another window came in front. */
const leftOn = new WeakMap<object, EventTarget>();

/** A side's `focusout`: `active`, whether the window is still the one in front. */
export function wvSplitFocusOut(win: object, active: boolean, target: EventTarget | null): void {
    if (active || !target) leftOn.delete(win);
    else leftOn.set(win, target);
}

/** A press or a focus in a side: true when it is only the focus coming back to where the window was left. Said once. */
export function wvSplitFocusBack(win: object, ev: { type: string; target: EventTarget | null } | undefined): boolean {
    const was = leftOn.get(win);
    leftOn.delete(win);
    return !!was && !!ev && ev.type === "focusin" && ev.target === was;
}

/** How long after a side was left a focus landing in it by itself is taken for its late one, in seconds. */
export const WV_SPLIT_LATE_S = 10;

/** A focus in a side not selected: true when nobody asked for it. A press selects its side by itself, before any focus;
 *  `byUser`: Gecko is handling a key or a press as the focus moves. `leftAt`, `now`: in seconds (tabs.js
 *  `timeUnselected`). */
export function wvSplitFocusLate(type: string | undefined, byUser: boolean, leftAt: number | undefined, now: number): boolean {
    return type === "focusin" && !byUser && typeof leftAt === "number" && now - leftAt <= WV_SPLIT_LATE_S;
}
